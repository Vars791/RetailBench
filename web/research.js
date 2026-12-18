'use strict';
const Archive=(()=>{
 let pairs=[],selected=[],pos=0;
 const status=(x,y)=>x.both?(y.both?'Both pass':'A only'):(y.both?'B only':'Both miss');
 function render(){
  const names=modelStats.summary.map(x=>x[0]),qs=Object.values(modelStats.keys);
  const menu=(label,id,items,v)=>choose(label,id,items,v);
  const root=el('app');
  el('actions').innerHTML=btn('Export pairs','Archive.download()')+btn('Back to arena',"go('Model arena')");
  el('title').textContent='Archived model comparison';
  el('crumb').textContent='Private research  /  Historical results';
  root.innerHTML=`<section><h2>Which answers held up on a second dataset?</h2>
   <p>These archived runs used the same 100 questions across 20 question families. A query must pass the original and synthetic datasets to earn a pass here. This page uses the archived data even after importing another file.</p>
   <div class="actions archive-filters">
    ${menu('Run A','ar-a',names,names[2])}${menu('Run B','ar-b',names,names[3])}
    ${menu('Source','ar-source',['All sources',...new Set(qs.map(x=>x.source))],'All sources')}
    ${menu('Difficulty','ar-level',['All levels',...new Set(qs.map(x=>x.level))],'All levels')}
   </div><div id="ar-score"></div></section>
   <section><div class="row"><h2>Task evidence</h2><select aria-label="Outcome" id="ar-filter">${opts(['All outcomes','Failed retest','A only','B only','Both pass','Both miss'],'Failed retest')}</select></div><div id="ar-list" class="ar-list"></div><div id="ar-detail" aria-live="polite"></div></section>
   <section><h2>What the scores mean</h2><p>Historical SQL produced one numeric cell, rounded to two decimals. Counts and decision codes must match exactly. Other values allow a difference of 0.01. Retests ran only after an original match. No model calls take place on this page.</p><small>These single runs differ in model size or prompting. The benchmark includes variants of the same questions. Treat differences as descriptive. The optional schema repair is excluded here.</small></section>`;
  for(let id of ['ar-a','ar-b','ar-source','ar-level','ar-filter'])el(id).onchange=refresh;
  refresh();
 }
 function refresh(){
  const a=el('ar-a').value,b=el('ar-b').value,source=el('ar-source').value,level=el('ar-level').value,filter=el('ar-filter').value;
  const byRun=k=>new Map(modelStats.audit.filter(x=>x.name===k).map(x=>[x.id,x]));
  const A=byRun(a),B=byRun(b);
  pairs=Object.values(modelStats.keys).filter(q=>(source==='All sources'||source===q.source)&&(level==='All levels'||level===q.level)).map(q=>{
   const x=A.get(q.id),y=B.get(q.id);
   return {q,x,y,outcome:status(x,y),failed:[x,y].some(r=>r.correct&&!r.both)};
  });
  const count=pred=>pairs.filter(pred).length;
  const score=k=>count(p=>p[k].both)+' / '+pairs.length;
  el('ar-score').innerHTML=`${a===b?'<div class="info">Both selectors show the same run.</div>':''}<div class="tiles">
   ${tile('A · both datasets',score('x'),count(p=>p.x.correct)+' original matches')}
   ${tile('B · both datasets',score('y'),count(p=>p.y.correct)+' original matches')}
   ${tile('B only / A only',count(p=>p.outcome==='B only')+' / '+count(p=>p.outcome==='A only'),'Paired changes')}
   ${tile('Failed retest',count(p=>p.failed),'Tasks in either run')}</div><small>Scores include all outcomes for the chosen source and difficulty. The outcome filter changes the evidence list and CSV.</small>`;
  selected=pairs.filter(p=>filter==='All outcomes'||(filter==='Failed retest'?p.failed:p.outcome===filter));
  show(0);
 }
 function show(i){
  pos=i;
  el('ar-list').innerHTML=selected.map((p,j)=>`<button aria-pressed="${j===pos}" onclick="Archive.show(${j})">${esc(p.q.id)}</button>`).join('');
  const out=el('ar-detail');
  if(!selected.length){out.innerHTML='<p>No matching tasks. Try All outcomes.</p>';return}
  const {q,x,y,outcome}=selected[i];
  function card(r,k){
   return `<section><small>${k} · ${esc(r.name)}</small><h2>${esc(r.status)}${r.correct?(r.both?' · Retest passed':' · Retest failed'):''}</h2>
    <p>Original · ${fmt(r.value)} &nbsp; / &nbsp; Retest · ${r.correct?fmt(r.second):'Skipped'}</p>
    ${r.error||r.secondError?'<p class="error">'+esc(r.error||r.secondError)+'</p>':''}
    <pre>${esc(r.sql||'No SQL returned')}</pre></section>`;
  }
  out.innerHTML=`<span class="tag">${esc(q.id+' · '+q.source+' · '+q.level+' · '+outcome)}</span>
   <h2 class="pad">${esc(q.question)}</h2>
   <p>Reference · ${fmt(q.answer)} on the original data, ${fmt(q.second)} on the retest. ${esc(q.note)}</p>
   <div class="two">${card(x,'A')}${card(y,'B')}</div><h3>Reference SQL</h3><pre>${esc(q.sql)}</pre>`;
 }
 function download(){
  if(!selected.length)return notice('Choose an outcome with at least one task.',true);
  asCSV('archive-comparison.csv',selected.map(({q,x,y,outcome})=>({
   id:q.id,question:q.question,source:q.source,level:q.level,reference:q.answer,second_reference:q.second,outcome,
   a:x.name,a_value:x.value,a_retest:x.second,a_status:x.status,a_pass:x.both,a_sql:x.sql,
   b:y.name,b_value:y.value,b_retest:y.second,b_status:y.status,b_pass:y.both,b_sql:y.sql,reference_sql:q.sql
  })));
 }
 return {render,show,download};
})();
const modelHome=views['Model arena'];
views['Model arena']=()=>{
 modelHome();
 if(privateMode&&modelStats?.keys)el('app').insertAdjacentHTML('afterbegin',`<section class="row"><div><h2>Compare archived models</h2><small>4 runs · 100 matched questions · two datasets</small></div>${btn('Inspect retests','Archive.render()','primary')}</section>`);
};
