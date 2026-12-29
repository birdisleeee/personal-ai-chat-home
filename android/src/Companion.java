package org.chathome.mobile;

import android.app.job.*;
import android.content.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import org.json.*;
import static org.chathome.mobile.Home.*;

// All state changes run under Home.lock. Network calls always run outside it.
final class Companion {
    static final List<String> operations=Arrays.asList("configureCompanion","companionState","cancelFollow","ackFollow","followInbox");
    private static final ExecutorService translator=Executors.newFixedThreadPool(2);
    private static final ExecutorService observer=Executors.newSingleThreadExecutor();
    private static final String CFG="companion", INDEX="followIndex";
    private final Home home;
    private final Context context;
    private static JSONObject prompts;
    Companion(Home h,Context c){home=h;context=c;}

    private JSONObject rules() throws Exception {
        synchronized(lock){
            if(prompts==null){
                try(Reader reader=new InputStreamReader(context.getAssets().open("prompts.json"),"UTF-8")){
                    StringBuilder text=new StringBuilder();char[] data=new char[4096];int n;
                    while((n=reader.read(data))!=-1)text.append(data,0,n);
                    prompts=new JSONObject(text.toString());
                }
            }
            return prompts;
        }
    }
    private JSONObject options() throws Exception {
        JSONObject o=home.get(CFG);
        if(!o.has("route"))o.put("route","current").put("summary",false).put("follow",false).put("recall",false).put("prompt","");
        return o;
    }
    JSONObject exposed() throws Exception {
        JSONObject o=options();
        if(o.optBoolean("follow") && context.getSystemService(JobScheduler.class).getPendingJob(42)==null) schedule(true);
        o.put("hasKey",!o.optString("key").isEmpty());o.remove("key");
        return o.put("defaultPrompt",rules().getString("summary"));
    }
    private String stateKey(String chat) throws Exception {return CFG+":"+home.get("config").getString("channel")+":"+chat;}
    private JSONObject state(String chat) throws Exception {
        return new JSONObject(home.storage.getString(stateKey(chat),"{\"summaries\":[],\"plans\":[],\"inbox\":[],\"status\":\"\"}"));
    }
    private JSONObject index() throws Exception {return new JSONObject(home.storage.getString(INDEX,"{}"));}
    private void schedule(boolean on){
        JobScheduler js=context.getSystemService(JobScheduler.class);
        if(!on){js.cancel(42);return;}
        JobInfo job=new JobInfo.Builder(42,new ComponentName(context,FollowJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setPeriodic(15*60*1000L).build();
        require(js.schedule(job)==JobScheduler.RESULT_SUCCESS,"schedule");
    }
    private void stop() throws Exception {
        schedule(false);
        Iterator<String> keys=index().keys();
        while(keys.hasNext()){
            String chat=keys.next();
            JSONObject s=state(chat);
            home.save(stateKey(chat),s.put("plans",new JSONArray()).put("inbox",new JSONArray())
                .put("status","").put("recent","").put("epoch",id()));
        }
        home.save(INDEX,new JSONObject());
    }
    void reset() throws Exception {
        stop();home.storage.edit().remove(CFG).commit();
    }
    private JSONObject configure(JSONObject p,JSONObject cfg) throws Exception {
        JSONObject o=options();require(o.getString("rev").equals(p.getString("version")),"stale");
        boolean tracking=o.getBoolean("follow"),summary=o.getBoolean("summary");
        for(String f:Arrays.asList("follow","summary","recall"))if(p.has(f))o.put(f,p.getBoolean(f));
        require(!cfg.getString("mode").equals("local")||!(o.getBoolean("follow")||o.getBoolean("recall")||o.getBoolean("summary")),"disabled");
        if(p.has("route")){
            String route=p.getString("route"),prompt=p.getString("prompt").trim();
            require(Arrays.asList("current","api","webhook").contains(route)&&prompt.length()<=12000,"format");
            JSONObject dest=endpoint(p.put("mode",route.equals("current")?"local":route),o);
            for(String f:Arrays.asList("mode","model","url","key","channel"))o.put(f,dest.get(f));
            o.put("route",route).put("prompt",prompt);
        }
        if(p.has("route")||summary!=o.getBoolean("summary"))o.put("summaryEpoch",id());
        if(tracking!=o.getBoolean("follow")){
            o.put("followEpoch",id());stop();if(!tracking)schedule(true);
        }
        home.save(CFG,o.put("rev",id()));
        return exposed();
    }
    JSONObject dispatch(String op,JSONObject p,JSONObject cfg) throws Exception {
        if(op.equals("configureCompanion"))return configure(p,cfg);
        if(op.equals("followInbox")){
            JSONArray chats=new JSONArray();
            if(options().getBoolean("follow")){
                Iterator<String> keys=index().keys();
                while(keys.hasNext()){
                    String key=keys.next();
                    if(state(key).getJSONArray("inbox").length()>0)chats.put(key);
                }
            }
            return new JSONObject().put("chats",chats);
        }
        String chat=p.getString("chat");
        require(chat.matches("[A-Za-z0-9_-]{1,100}"),"id");
        JSONObject s=state(chat),o=options();
        if(op.equals("ackFollow")||op.equals("cancelFollow")){
            boolean cancel=op.equals("cancelFollow");
            JSONArray items=s.getJSONArray(cancel?"plans":"inbox");
            for(int i=items.length()-1;i>=0;i--)if(p.getString("id").equals(items.getJSONObject(i).optString("id")))items.remove(i);
            if(cancel){
                s.put("epoch",id()).put("cancel",id()).put("status","");
                if(items.length()==0)s.put("recent","");
            }
            home.save(stateKey(chat),s);
        }
        JSONArray notes=s.getJSONArray("summaries");
        for(int i=0;i<notes.length();i++){
            JSONObject row=notes.getJSONObject(i);
            if(row.optString("state").equals("pending")&&(!row.optString("epoch").equals(o.optString("summaryEpoch")) ||
                System.currentTimeMillis()-row.optLong("time")>90000))row.put("state","failed");
        }
        if(!o.getBoolean("summary"))s.put("summaries",new JSONArray());
        if(!o.getBoolean("follow"))s.put("plans",new JSONArray()).put("inbox",new JSONArray()).put("status","");
        if(s.optString("status").equals("observing")&&System.currentTimeMillis()-s.optLong("changed")>90000)s.put("status","error");
        s.remove("recent");return s;
    }
    JSONObject check(JSONObject p) throws Exception {
        JSONObject o=options();
        if(p.has("memories")){
            JSONArray items=p.getJSONArray("memories");
            require(o.getBoolean("recall")&&o.getString("rev").equals(p.optString("companionRev"))&&items.length()<=3,"stale");
            for(int i=0;i<items.length();i++)require(items.getString(i).length()<=480,"length");
        }
        p.remove("companionRev");
        return o;
    }
    private boolean enabled(JSONObject cfg,JSONObject o,String flag) throws Exception {
        JSONObject live=options();
        return cfg.getString("channel").equals(home.get("config").getString("channel")) &&
            o.optBoolean(flag)&&live.optBoolean(flag)&&live.optString(flag+"Epoch").equals(o.optString(flag+"Epoch"));
    }
    private static String text(Object v){return v instanceof String?((String)v).trim():"";}
    static String notes(JSONObject out){
        JSONArray choices=out.optJSONArray("choices");
        JSONObject m=choices!=null&&choices.optJSONObject(0)!=null?choices.optJSONObject(0).optJSONObject("message"):out.optJSONObject("message");
        if(m==null)m=out;
        JSONObject reasoning=m.optJSONObject("reasoning");
        for(Object v:new Object[]{m.opt("reasoning_summary"),m.opt("thinking_summary"),reasoning==null?null:reasoning.opt("summary"),
            out.opt("reasoning_summary"),out.opt("thinking_summary"),m.opt("reasoning_content"),m.opt("thinking"),m.opt("reasoning")}){
            String a=text(v);
            if(v instanceof JSONArray){
                JSONArray list=(JSONArray)v;StringBuilder b=new StringBuilder();
                for(int i=0;i<list.length();i++){
                    Object part=list.opt(i);
                    String value=text(part instanceof JSONObject?((JSONObject)part).opt("text"):part);
                    if(!value.isEmpty())b.append(value).append("\n\n");
                }
                a=b.toString().trim();
            }
            if(!a.isEmpty())return a;
        }
        return "";
    }
    static Object separate(Object value,JSONObject meta) throws Exception {
        if(value instanceof JSONArray){
            JSONArray parts=(JSONArray)value,out=new JSONArray();
            for(int i=0;i<parts.length();i++){
                JSONObject item=parts.optJSONObject(i);
                if(item!=null && "text".equals(item.optString("kind")) && item.opt("text") instanceof String){
                    String body=(String)separate(item.getString("text"),meta);
                    if(body.trim().isEmpty())continue;
                    item.put("text",body);
                }
                out.put(parts.get(i));
            }
            return out;
        }
        if(!(value instanceof String))return value;
        String text=(String)value;
        while(text.trim().regionMatches(true,0,"<think>",0,7)){
            Matcher m=Pattern.compile("(?is)^\\s*<think>(.*?)</think>\\s*").matcher(text);
            require(m.find(),"reply");
            if(meta.optString("notes").isEmpty())meta.put("notes",m.group(1).trim());
            text=text.substring(m.end());
        }
        return text;
    }
    private String ask(JSONObject cfg,String type,String instruction,String material) throws Exception {
        JSONArray history=new JSONArray().put(new JSONObject().put("role","system").put("content",instruction))
            .put(new JSONObject().put("role","user").put("content",material));
        JSONObject p=new JSONObject().put("type",type).put("instruction",instruction).put("text",material).put("history",history);
        String answer=text(separate(home.invoke(cfg,p),new JSONObject()));
        require(!answer.isEmpty()&&answer.length()<=24000,"format");return answer;
    }
    private JSONObject decide(JSONObject cfg,String type,JSONObject material) {
        try{
            String answer=ask(cfg,"followup."+type,rules().getString(type),material.put("now",new Date().toString()).toString());
            return new JSONObject(answer.replaceFirst("(?i)^```(?:json)?\\s*","").replaceFirst("\\s*```$",""));
        }catch(Exception ignored){return new JSONObject();}
    }
    private long due(JSONObject v){
        return System.currentTimeMillis()+60000L*Math.max(1,Math.min(43200,v.optInt("minutes",120)));
    }
    void after(JSONObject cfg,JSONObject o,JSONObject p,String notes) throws Exception {
        String chat=p.getString("conversationId"),turn=p.getString("clientInputId");
        synchronized(lock){
            if(enabled(cfg,o,"summary")){
                JSONObject s=state(chat);
                JSONArray old=s.getJSONArray("summaries"),list=new JSONArray();
                JSONObject item=new JSONObject().put("id",turn).put("time",System.currentTimeMillis())
                    .put("epoch",o.optString("summaryEpoch")).put("state",notes.isEmpty()?"missing":"pending");
                list.put(item);
                for(int i=0;i<Math.min(old.length(),31);i++)list.put(old.get(i));
                home.save(stateKey(chat),s.put("summaries",list));
                if(!notes.isEmpty())translator.execute(()->{
                    try {translate(cfg,o,chat,turn,notes);} catch(Exception ignored){}
                });
            }
            if(enabled(cfg,o,"follow")){
                JSONObject s=state(chat);
                String epoch=id(),cancel=s.optString("cancel"),input=p.optString("text");
                String excerpt=input.substring(Math.max(0,input.length()-2400));
                home.save(INDEX,index().put(chat,true));
                home.save(stateKey(chat),s.put("epoch",epoch).put("status","observing").put("changed",System.currentTimeMillis()));
                observer.execute(()->{
                    try {observe(cfg,o,chat,excerpt,epoch,cancel);}catch(Exception ignored){}
                });
            }
        }
    }
    private void translate(JSONObject cfg,JSONObject o,String chat,String turn,String notes) throws Exception {
        synchronized(lock){if(!enabled(cfg,o,"summary"))return;}
        String answer="";
        try{
            require(notes.length()<=100000,"length");
            answer=ask(o.getString("route").equals("current")?cfg:o,"summary.rewrite",
                o.getString("prompt").isEmpty()?rules().getString("summary"):o.getString("prompt"),notes);
        }catch(Exception ignored){}
        synchronized(lock){
            if(!enabled(cfg,o,"summary"))return;
            JSONObject s=state(chat); JSONArray list=s.getJSONArray("summaries");
            for(int i=0;i<list.length();i++){
                JSONObject row=list.getJSONObject(i);
                if(turn.equals(row.getString("id"))){
                    row.put("state",answer.isEmpty()?"failed":"ready");if(!answer.isEmpty())row.put("text",answer);
                    home.save(stateKey(chat),s);break;
                }
            }
        }
    }
    private void observe(JSONObject cfg,JSONObject o,String chat,String input,String epoch,String cancel) throws Exception {
        JSONArray plans;
        synchronized(lock){if(!enabled(cfg,o,"follow"))return;plans=state(chat).getJSONArray("plans");}
        JSONObject v=decide(cfg,"observe",new JSONObject().put("message",input).put("plans",plans));
        synchronized(lock){
            if(!enabled(cfg,o,"follow"))return;
            JSONObject s=state(chat);
            if(!cancel.equals(s.optString("cancel")))return;
            plans=s.getJSONArray("plans");
            String topic=text(v.opt("topic")),action=v.optString("action"),key=v.optString("id");
            topic=topic.substring(0,Math.min(300,topic.length()));
            int match=-1;
            for(int i=0;i<plans.length();i++){
                JSONObject item=plans.getJSONObject(i);
                if(key.isEmpty()?topic.equals(item.getString("topic")):key.equals(item.getString("id")))match=i;
            }
            boolean ok=true;
            if(action.equals("wait")&&match>=0){
                JSONObject item=plans.getJSONObject(match).put("due",due(v));
                if(!topic.isEmpty())item.put("topic",topic);
            }else if(action.equals("wait")&&key.isEmpty()&&!topic.isEmpty()&&plans.length()<8)
                plans.put(new JSONObject().put("id",id()).put("topic",topic).put("due",due(v)));
            else if(action.equals("close")&&match>=0)plans.remove(match);
            else if(!action.equals("keep"))ok=false;
            if(epoch.equals(s.optString("epoch")))s.put("status",ok?"":"error");
            home.save(stateKey(chat),s.put("recent",plans.length()>0?input:""));
        }
    }
    private static boolean reviewing;
    void tick() throws Exception {
        synchronized(lock){if(reviewing)return;reviewing=true;}
        try{
            JSONObject o,cfg,idx;
            synchronized(lock){
                o=options();if(!o.optBoolean("follow"))return;cfg=home.get("config");idx=index();
            }
            Iterator<String> keys=idx.keys();
            while(keys.hasNext())review(cfg,o,keys.next());
        }finally{synchronized(lock){reviewing=false;}}
    }
    private void review(JSONObject cfg,JSONObject o,String chat) throws Exception {
        JSONObject plan=null;String epoch,recent;
        synchronized(lock){
            if(!enabled(cfg,o,"follow"))return;
            JSONObject s=state(chat);
            long now=System.currentTimeMillis();
            if("observing".equals(s.optString("status")) && now-s.optLong("changed")<90000)return;
            JSONArray plans=s.getJSONArray("plans");
            for(int i=0;i<plans.length();i++){
                JSONObject t=plans.getJSONObject(i);
                if(t.getLong("due")<=now&&(plan==null||t.getLong("due")<plan.getLong("due")))plan=t;
            }
            if(plan==null)return;
            epoch=s.getString("epoch");recent=s.optString("recent");
        }
        JSONObject v=decide(cfg,"review",new JSONObject().put("recent",recent).put("plan",plan));
        synchronized(lock){
            if(!enabled(cfg,o,"follow"))return;
            JSONObject s=state(chat);
            if(!epoch.equals(s.optString("epoch")))return;
            JSONArray plans=s.getJSONArray("plans"),inbox=s.getJSONArray("inbox");
            String action=v.optString("action"),msg=text(v.opt("text"));
            for(int i=0;i<plans.length();i++){
                JSONObject item=plans.getJSONObject(i);
                if(!item.getString("id").equals(plan.getString("id"))||item.getLong("due")!=plan.getLong("due"))continue;
                if("send".equals(action)&&!msg.isEmpty()&&msg.length()<=2000&&inbox.length()<16){
                    inbox.put(new JSONObject().put("id",id()).put("text",msg).put("time",System.currentTimeMillis()));
                    plans.remove(i);
                }else if("wait".equals(action))item.put("due",due(v));
                else if("close".equals(action))plans.remove(i);
                else {item.put("due",System.currentTimeMillis()+3600000L);s.put("status","error");}
                if(plans.length()==0)s.put("recent","");
                home.save(stateKey(chat),s);break;
            }
        }
    }
}
