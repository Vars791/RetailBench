'use strict';
const Analyst=(()=>{
 let fields=[],m=-1,g=-1,history=[],draft='',busy=false,epoch=0;
 const mark='<svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36"><rect width="36" height="36" rx="11" fill="#103e39"/><path d="M9 25v-7m6 7V13m6 12V19" stroke="#b7ed73" stroke-width="3" stroke-linecap="round"/><path fill="#b7ed73" d="M25 5l1.7 5.3L32 12l-5.3 1.7L25 19l-1.7-5.3L18 12l5.3-1.7Z"/></svg>';
 function cancel(){epoch++;busy=false}
 function reset(){cancel();fields=[];history=[];draft=''}
 const latest=()=>history.at(-1)?.result.plan;
 function chart(r){
  if(!r.shown)return '';
  const max=Math.max(...r.shown.map(row=>Math.abs(row.value)))||1;
  return '<div class="ai-chart"><small>'+esc(r.caption)+'</small>'+r.shown.map(d=>`<div class="ai-bar"><span>${esc(d.name)}</span><div class="track"><div class="bar ${d.value<0?'negative':''}" style="width:${100*Math.abs(d.value)/max}%"></div></div><b>${esc(LocalChat.num(d.value))}</b></div>`).join('')+'</div>';
 }
 function draw(){
  const node=el('ai-thread');
  node.innerHTML=history.map(({question,result:r})=>`<article class="ai-user">${esc(question)}</article>
    <article class="ai-reply"><strong>${mark}RetailBench AI</strong><div class="ai-text">${esc(r.text)}</div>${chart(r)}
    ${r.sql?'<details><summary>View SQL calculation</summary><pre>'+esc(r.sql)+'</pre></details>':''}
    ${r.help?btn('Open SQL studio',"go('SQL studio')"):''}</article>`).join('')+
   (busy?'<article class="ai-user">'+esc(draft)+'</article><p>Checking the table…</p>':'');
  el('ai-start').hidden=!!(history.length||busy);
  node.hidden=!history.length&&!busy;
  node.scrollTop=node.scrollHeight;
  for(const id of ['ai-m','ai-g','ai-input'])el(id).disabled=busy;
  el('ai-input').value=draft;
  el('ai-submit').disabled=busy||!draft.trim();
  hints();
 }
 function hints(){
  const host=el('ai-hints'),measure=fields[m]?.name,group=fields[g]?.name;
  host.replaceChildren();
  if(busy)return;
  const prompts=['Summarize this dataset','Check data quality'];
  if(group)prompts.splice(1,0,'Which '+group+' has the highest '+(measure?'total '+measure:'row count')+'?');
  else prompts.splice(1,0,measure?'Average '+measure:'Row count');
  if(latest()){
   const other=fields.find(f=>f.role==='Category'&&f.name!==latest().by&&f.name!==latest().column);
   if(other)prompts.unshift('By '+other.name);
   if(latest().by)prompts.unshift('Overall');
  }
  for(const question of prompts.slice(0,history.length?3:4)){
   const b=document.createElement('button');b.type='button';b.textContent=question;
   b.onclick=()=>{draft=question;ask()};host.append(b);
  }
 }
 function update(){
  m=Number(el('ai-m').value);g=Number(el('ai-g').value);
  const col=fields[m];
  el('ai-local').innerHTML=[['Rows',fmt(S.rows.length)],['Columns',fields.length],['Repeated rows',fmt(S.duplicate)],...(col?[['Average '+col.name,LocalChat.num(col.average)]]:[])].map(([key,v])=>'<div><small>'+esc(key)+'</small><b>'+esc(v)+'</b></div>').join('');
  const example=col?'Total '+col.name+(g>=0?' by '+fields[g].name:''):g>=0?'Count by '+fields[g].name:'How many rows are there?';
  el('ai-input').placeholder='Try “'+example+'”';
  hints();
 }
 async function ask(){
  if(!draft.trim()||busy)return;
  const token=++epoch,question=draft.trim();
  busy=true;draw();
  try{
   await ensureSQL();
   if(token!==epoch)return;
   const result=LocalChat.answer(question,S,m,g,latest());
   history.push({question,result});history=history.slice(-12);draft='';
  }catch{
   if(token===epoch)history.push({question,result:{text:'I couldn’t verify this calculation. Check the selected fields or try the SQL editor.',help:true}});
  }finally{
   if(token===epoch){busy=false;draw();el('ai-input').focus({preventScroll:true})}
  }
 }
 function render(){
  if(!fields.length){
   fields=Explore.roles(S);
   m=fields.find(f=>f.role==='Number'&&/^(sales|revenue|amount|total)$/i.test(f.name))?.i??fields.find(f=>f.role==='Number')?.i??-1;
   g=fields.find(f=>f.role==='Category'&&f.distinct>1&&f.distinct<=30)?.i??-1;
  }
  const choices=(filter,chosen)=>fields.filter(filter).map(f=>'<option value="'+f.i+'" '+(f.i===chosen?'selected':'')+'>'+esc(f.name)+'</option>').join('');
  el('actions').innerHTML='<button id="ai-reset">New chat</button>'+btn('Change data',"go('Import')");
  el('app').innerHTML=`<div class="ai-layout">
   <section class="ai-panel">
    <div class="row"><small class="tag">Data assistant</small><small><span class="dot"></span>Runs in your browser</small></div>
    <div id="ai-start">${mark}<h2>What would you like to know?</h2><p>Choose a question or ask about a column in your table.</p></div>
    <div id="ai-thread" role="log" aria-label="Chat history" aria-live="polite"></div>
    <div id="ai-hints"></div>
    <form id="ai-form">
     <textarea id="ai-input" aria-label="Ask RetailBench AI" maxlength="750" rows="2" required></textarea>
     <div class="row"><small>Enter to send · Shift + Enter for a new line</small><button type="submit" class="primary" id="ai-submit" disabled>Ask ↑</button></div>
    </form>
   </section>
   <section class="ai-context">
    <small class="tag">Active table</small><h2>${esc(source)}</h2><div id="ai-local"></div>
    <label for="ai-m">Measure</label><select id="ai-m"><option value="-1">Row count</option>${choices(f=>f.role==='Number',m)}</select>
    <label for="ai-g">Compare by</label><select id="ai-g"><option value="-1">No grouping</option>${choices(f=>f.role==='Category'||f.role==='Date',g)}</select>
    <small>These choices update the suggested questions.</small>
    <details><summary>How answers work</summary><p>A small language classifier recognizes common requests. RetailBench calculates statistics locally and checks SQL results against the rows. It can compare groups and summarize data, but it cannot establish causes.</p></details>
   </section></div>`;
  el('ai-input').oninput=e=>{draft=e.target.value;el('ai-submit').disabled=!draft.trim()};
  el('ai-input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask()}};
  el('ai-form').onsubmit=e=>{e.preventDefault();ask()};
  el('ai-reset').onclick=()=>{cancel();history=[];draft='';draw();el('ai-input').focus()};
  el('ai-m').onchange=el('ai-g').onchange=update;
  update();draw();
 }
 return {render,cancel,reset};
})();
views['RetailBench AI']=Analyst.render;
