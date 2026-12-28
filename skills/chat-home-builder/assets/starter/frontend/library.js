'use strict';
// Build rich content as DOM nodes. Message text never becomes markup or remote media.
window.chatLibrary=function({node,button,show,content,panel,current,jump,change,toast,tools,describe,resource,stamp,problem}) {
  const rows=()=>current().messages;
  const dayKey=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');};
  function inline(host,text) {
    const tokens=/(\*\*[^*\n]+\*\*|~~[^~\n]+~~|`[^`\n]+`|\[[^\]\n]{1,300}\]\(https?:\/\/[^\s)]+\))/gi;
    for (const part of text.split(tokens)) {
      if (!part) continue;
      if (/^\*\*[^*]+\*\*$/.test(part)) host.append(node('strong',part.slice(2,-2)));
      else if (/^~~[^~]+~~$/.test(part)) host.append(node('del',part.slice(2,-2)));
      else if (/^`[^`]+`$/.test(part)) host.append(node('code',part.slice(1,-1)));
      else if (/^\[.*\]\(https?:\/\/[^\s)]+\)$/i.test(part)) {
        const split=part.indexOf('](');
        const a=node('a',part.slice(1,split));
        a.href=part.slice(split+2,-1);a.target='_blank';a.rel='noopener noreferrer';
        a.title=a.href;host.append(a);
      } else host.append(part);
    }
  }
  function rich(host,text) {
    const lines=text.split(/\r?\n/);
    const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
    const plain=[];
    const flush=()=>{if(plain.length){inline(host,plain.join('\n'));plain.length=0;}};
    for(let i=0;i<lines.length;i++) {
      const line=lines[i], fence=line.match(/^ *(```|~~~)(.*)$/);
      const heading=line.match(/^(#{1,6})\s+(.+)$/);
      if(fence) {
        flush();
        const code=[];
        while(++i<lines.length && lines[i].trim()!==fence[1]) code.push(lines[i]);
        const block=node('pre');block.append(node('code',code.join('\n')));host.append(block);
      } else if(line.includes('|') && lines[i+1]?.includes('|') && cells(lines[i+1]).every(v=>/^:?-{3,}:?$/.test(v))) {
        flush();
        const box=node('div',undefined,'table-wrap'),table=node('table');
        const row=(s,tag)=>{
          const tr=node('tr');
          for(const v of cells(s)){const cell=node(tag);inline(cell,v);tr.append(cell);}
          table.append(tr);
        };
        row(line,'th');i++;
        while(lines[i+1]?.includes('|'))row(lines[++i],'td');
        box.append(table);host.append(box);
      } else if(heading || /^> /.test(line) || /^[-*] /.test(line)) {
        flush();
        const el=node(heading?'strong':line.startsWith('>')?'blockquote':'div',undefined,heading?'md-heading':'md-line');
        inline(el,heading?heading[2]:(line.startsWith('>')?'':'• ')+line.slice(2));host.append(el);
      } else plain.push(line);
    }
    flush();
  }
  function search() {
    show('查找聊天记录',true);
    const all=rows().slice().reverse(), query=node('input'),results=node('div');
    query.type='search';query.placeholder='搜索当前会话';query.setAttribute('aria-label',query.placeholder);
    const calendar=node('section',undefined,'calendar'),amount=node('small');
    calendar.hidden=true;
    let date='',month=new Date(),limit=40;
    month.setDate(1);
    const nav=node('div',undefined,'tool-line'),clear=button('全部日期',()=>{date='';refresh();});
    const dates=button('按日期查找',()=>{calendar.hidden=!calendar.hidden;if(!calendar.hidden)draw();});
    nav.append(dates,clear);content.append(query,nav,calendar,amount,results);
    function draw(){
      const year=month.getFullYear(),num=month.getMonth(),head=node('div',undefined,'tool-line');
      const shift=n=>{month.setMonth(num+n);draw();};
      head.append(button('‹',()=>shift(-1)),node('strong',year+' 年 '+(num+1)+' 月'),button('›',()=>shift(1)));
      const grid=node('div',undefined,'days');
      for(const d of '一二三四五六日')grid.append(node('small',d));
      for(let k=0;k<(month.getDay()+6)%7;k++)grid.append(node('span'));
      const counts=new Map();
      for(const m of filtered()) {const key=dayKey(m.time);counts.set(key,(counts.get(key)||0)+1);}
      for(let k=1;k<=new Date(year,num+1,0).getDate();k++) {
        const key=dayKey(new Date(year,num,k));
        const day=button(k,()=>{date=key;refresh();});
        day.disabled=!counts.has(key);day.setAttribute('aria-pressed',date===key);
        day.setAttribute('aria-label',key+' · '+(counts.get(key)||0)+' 条');
        grid.append(day);
      }
      calendar.replaceChildren(head,grid);
    }
    function filtered(){
      const term=query.value.trim().toLowerCase();
      return all.filter(m=>[describe(m),m.transcript,m.name,m.meaning].some(v=>v?.toLowerCase().includes(term)));
    }
    function refresh(more=false){
      if(!more)limit=40;
      if(!calendar.hidden)draw();
      const matches=filtered().filter(m=>!date || dayKey(m.time)===date);
      amount.textContent=(date||'本机当前会话')+' · '+matches.length+' 条';
      clear.hidden=!date;
      const entries=matches.slice(0,limit).map(m=>{
        const entry=button('',()=>jump(m.id),'result');
        entry.append(node('small',stamp(m.time)+' · '+(m.role==='user'?'我':current().name)),
          node('p',(m.transcript||describe(m)).slice(0,200)));
        return entry;
      });
      if(matches.length>limit)entries.push(button('继续查找更早的记录',()=>{limit+=40;refresh(true);}));
      if(!matches.length)entries.push(node('p','未找到匹配的消息','empty'));
      results.replaceChildren(...entries);
    }
    query.oninput=()=>refresh();refresh();query.focus();
  }
  function archive() {
    const chat=current();
    show('小录',true);
    const query=node('input'),list=node('div');
    query.type='search';query.placeholder='搜索小录';
    content.append(query,list);
    function draw() {
      const term=query.value.trim().toLowerCase(),seen=new Set(),entries=[];
      for(const item of [...(chat.snippets||[])].reverse()) {
        item.items.forEach(m=>seen.add(m.id));
        if(!item.items.some(m=>m.label.toLowerCase().includes(term)))continue;
        const entry=button('',()=>detail(item),'result snippet');
        const img=node('img');img.src=resource(item);img.alt='聊天片段';img.loading='lazy';
        const info=node('div');
        info.append(node('small',stamp(item.time)+' · '+item.items.length+' 条'),node('p',item.items.map(m=>m.label).join(' / ').slice(0,110)));
        entry.append(img,info);entries.push(entry);
      }
      for(const m of [...chat.messages].reverse()) {
        if(!m.saved || seen.has(m.id) || !describe(m).toLowerCase().includes(term))continue;
        const entry=button('',()=>jump(m.id),'result');
        entry.append(node('small',stamp(m.time)+' · 收藏'),node('p',describe(m).slice(0,120)));entries.push(entry);
      }
      list.replaceChildren(...(entries.length?entries:[node('p',term?'未找到匹配的小录':'长按气泡选择「多选」，将聊天片段收入小录。','empty')]));
    }
    function detail(item) {
      show('小录详情',true);
      const img=node('img',undefined,'full');img.src=resource(item);img.alt='已保存的长图';
      const enlarge=button('',()=>img.classList.toggle('zoomed'),'snippet-picture');enlarge.append(img);
      content.append(button('‹ 全部小录',archive),node('small',stamp(item.time)+' · '+item.items.length+' 条消息'),enlarge,
        tools.download(item.blob,'保存长图','chat-'+item.id+'.png'));
      for(const m of item.items)content.append(button(m.label.slice(0,100),()=>jump(m.id),'result'));
      content.append(button('移出这篇小录',async()=>{
        if(!confirm('移出这篇小录？聊天原文仍会保留。'))return;
        try{
          await change(chat.id,c=>removeSnippets(c,[item.id]));
          if(current().id===chat.id)archive();
        }catch(e){problem(e);}
      },'danger'));
    }
    query.oninput=draw;draw();
  }
  function removeSnippets(c,ids) {
    const removed=new Set(c.snippets.filter(s=>ids.includes(s.id)).flatMap(s=>s.items.map(i=>i.id)));
    c.snippets=c.snippets.filter(s=>!ids.includes(s.id));
    for(const s of c.snippets)for(const m of s.items)removed.delete(m.id);
    c.messages=c.messages.map(m=>removed.has(m.id)?{...m,saved:false}:m);
  }
  return {search,archive,removeSnippets,rich};
};
