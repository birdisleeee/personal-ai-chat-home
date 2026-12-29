package org.chathome.mobile;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import android.view.*;
import android.Manifest;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public final class Main extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private final ExecutorService workers=Executors.newFixedThreadPool(3);
    private WebView web;
    private Home home;
    private ValueCallback<Uri[]> chooser;
    private PermissionRequest mic;
    private volatile int page;
    public void onCreate(Bundle saved) {
        super.onCreate(saved);
        home=new Home(this);
        web=new WebView(this);
        android.widget.FrameLayout shell=new android.widget.FrameLayout(this);
        shell.addView(web);
        setContentView(shell);
        if (Build.VERSION.SDK_INT>=30) {
            shell.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime()|WindowInsets.Type.displayCutout());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
            getWindow().setDecorFitsSystemWindows(false);
        }
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        shell.requestApplyInsets();
        web.setWebViewClient(new WebViewClient() {
            public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){page++;}
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) {
                return !ORIGIN.equals(r.getUrl().toString());
            }
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r) {
                String url=r.getUrl().toString(),name=url.equals(ORIGIN)?"index.html":url.startsWith(ORIGIN)?url.substring(ORIGIN.length()):"";
                if (Arrays.asList("index.html","config.js","store.js","extras.js","voice.js","bubbles.js","library.js","appearance.js","media.js","delivery.js","companion.js","mobile.js","mobile.css","app.js","style.css").contains(name)) {
                    String type=name.endsWith(".html")?"text/html":name.endsWith(".css")?"text/css":"text/javascript";
                    try {
                        HashMap<String,String> h=new HashMap<>();
                        h.put("Content-Security-Policy","default-src 'self'; img-src blob: data:; media-src blob:; style-src 'self' 'unsafe-inline'; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
                        h.put("Cache-Control","no-store");
                        return new WebResourceResponse(type,"utf-8",200,"OK",h,getAssets().open(name));
                    } catch (IOException ignored) {}
                }
                return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params) {
                if (chooser!=null) chooser.onReceiveValue(null);
                chooser=cb;
                try {
                    boolean photos=false;
                    if(params!=null && params.getAcceptTypes()!=null) for(String type:params.getAcceptTypes()) if(type!=null && type.startsWith("image/")) photos=true;
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(photos?"image/*":"*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                            params!=null && params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),10);
                } catch(Exception e) {chooser=null;cb.onReceiveValue(null);}
                return true;
            }
            public void onPermissionRequest(PermissionRequest r) {
                if (mic!=null || !ORIGIN.equals(r.getOrigin().toString()+"/") && !ORIGIN.equals(r.getOrigin().toString())
                    || !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {r.deny();return;}
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)
                    r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else {mic=r;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},11);}
            }
            public void onPermissionRequestCanceled(PermissionRequest r) {if(mic==r)mic=null;}
        });
        web.addJavascriptInterface(new Bridge(),"AndroidHome");
        web.loadUrl(ORIGIN);
    }
    public void onRequestPermissionsResult(int code,String[] permissions,int[] grants) {
        super.onRequestPermissionsResult(code,permissions,grants);
        if (code==11 && mic!=null) {
            if (grants.length>0 && grants[0]==PackageManager.PERMISSION_GRANTED)
                mic.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else mic.deny();
            mic=null;
        }
    }
    protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if (code==10 && chooser!=null) {
            ArrayList<Uri> picked=new ArrayList<>();
            if(result==RESULT_OK && data!=null) {
                ClipData clips=data.getClipData();
                if(clips!=null) {
                    for(int i=0;i<clips.getItemCount();i++) {
                        Uri uri=clips.getItemAt(i).getUri();
                        if(uri!=null && "content".equals(uri.getScheme())) picked.add(uri);
                    }
                } else if(data.getData()!=null && "content".equals(data.getData().getScheme())) picked.add(data.getData());
            }
            chooser.onReceiveValue(picked.isEmpty()?null:picked.toArray(new Uri[0]));
            chooser=null;
        }
    }
    private void exportFile(String value,String name) throws Exception {
        String prefix="data:application/octet-stream;base64,";
        if(!value.startsWith(prefix) || value.length()>36*1024*1024) throw new IOException();
        byte[] bytes=Base64.decode(value.substring(prefix.length()),Base64.DEFAULT);
        if(bytes.length==0 || bytes.length>25*1024*1024) throw new IOException();
        String safe=name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]","_").trim();
        if(safe.isEmpty() || safe.equals(".") || safe.equals("..")) safe="attachment";
        ContentValues row=new ContentValues();
        row.put(MediaStore.Downloads.DISPLAY_NAME,safe);
        row.put(MediaStore.Downloads.MIME_TYPE,"application/octet-stream");
        row.put(MediaStore.Downloads.RELATIVE_PATH,"Download/Chat Home");
        row.put(MediaStore.Downloads.IS_PENDING,1);
        ContentResolver r=getContentResolver();
        Uri dest=r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,row);
        if(dest==null)throw new IOException();
        try{
            try(OutputStream out=r.openOutputStream(dest)){out.write(bytes);}
            row.clear();row.put(MediaStore.Downloads.IS_PENDING,0);
            if(r.update(dest,row,null,null)!=1)throw new IOException();
        }catch(Exception e){r.delete(dest,null,null);throw e;}
    }
    private void exportImage(String value) throws Exception {
        int comma=value.indexOf(',');
        if (comma<0 || !value.substring(0,comma).matches("data:image/(png|jpeg|webp|gif);base64")) throw new IOException();
        String type=value.substring(5,comma-7);
        byte[] bytes=Base64.decode(value.substring(comma+1),Base64.DEFAULT);
        ContentValues row=new ContentValues();
        row.put(MediaStore.Images.Media.DISPLAY_NAME,"Chat-"+System.currentTimeMillis()+"."+type.substring(6));
        row.put(MediaStore.Images.Media.MIME_TYPE,type);
        row.put(MediaStore.Images.Media.RELATIVE_PATH,"Pictures/Chat Home");
        row.put(MediaStore.Images.Media.IS_PENDING,1);
        ContentResolver r=getContentResolver();
        Uri dest=r.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,row);
        if(dest==null) throw new IOException();
        try {
            try(OutputStream out=r.openOutputStream(dest)) {out.write(bytes);}
            row.clear();row.put(MediaStore.Images.Media.IS_PENDING,0);
            if(r.update(dest,row,null,null)!=1) throw new IOException();
        } catch(Exception e) {r.delete(dest,null,null);throw e;}
    }
    public final class Bridge {
        @JavascriptInterface public void call(int id,String raw) {
            int generation=page;
            workers.execute(()->{
                String answer;
                try {
                    JSONObject p=new JSONObject(raw);
                    if ("export".equals(p.getString("op"))) {exportImage(p.getString("value"));answer="{}";}
                    else if("exportFile".equals(p.getString("op"))) {exportFile(p.getString("value"),p.getString("name"));answer="{}";}
                    else answer=home.dispatch(p).toString();
                } catch(Exception e) {
                    String msg=String.valueOf(e.getMessage());
                    if (!msg.matches("key|model|garden|stale|url|busy|empty|format|length|HTTP [0-9]{3}")) msg="failed";
                    answer="{\"error\":\""+msg+"\"}";
                }
                final String code="window.homeResponse("+id+",JSON.parse("+JSONObject.quote(answer)+"))";
                runOnUiThread(()->{if(web!=null && generation==page) web.evaluateJavascript(code,null);});
            });
        }
    }
    public void onBackPressed() {
        web.evaluateJavascript("(function(){var a=document.querySelector('#chat-appearance-overlay[open]');if(a){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));return true;}var d=document.querySelector('.crop-dialog[open]')||document.querySelector('dialog[open]');if(d){d.close();return true;}return false;})()",
          r->{if(!"true".equals(r))moveTaskToBack(true);});
    }
    protected void onDestroy() {
        workers.shutdown();
        web.removeJavascriptInterface("AndroidHome");
        web.destroy();web=null;
        super.onDestroy();
    }
}
