'use strict';
pages.splice(1,0,'Decision lab','Sales drivers');
icons.splice(1,0,'M3 4h18v16H3zM3 10h18M9 10v10M12 15l2 2 4-4','M3 3v18h18M6 14l4-5 4 4 6-8M15 5h5v5');
const Lab=(()=>{
 const cases=Casebook.cases,key='rb-decision-5';
 let index=0,record={},drafts={},runId=0;
 try{record=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const state=c=>record[c.id]||{};
 const passed=c=>state(c).checks?.every(x=>x.pass)&&state(c).choice===Casebook.decision(c,1);
 const score=()=>cases.filter(passed).length;
 const duration=h=>h<24?h+'h':h/24+'d';
 const fmtCase=(c,x)=>c.unit==='$'?'$'+fmt(x):fmt(x)+c.unit;
 function save(){
  try{localStorage.setItem(key,JSON.stringify(record))}catch{notice('Progress is available in this tab only.',true)}
 }
 function render(){
  runId++;
  const c=cases[index],r=state(c);
  el('crumb').textContent='Interview practice  /  Synthetic examples';
  el('actions').innerHTML=btn('Compare active markets','PairLab.render()','primary')+btn('Download evidence','Lab.exportLog()')+btn('Reset progress','Lab.reset()');
  el('app').innerHTML=`
   <section class="rb-top"><div class="row"><h2>${score()} of 6 solved</h2><small>One decision and three correct SQL results per case</small></div>
   <div class="casebar">${cases.map((item,i)=>`<button class="${i===index?'chosen':''}" aria-pressed="${index===i}" onclick="Lab.select(${i})"><small>${passed(item)?'✓ SOLVED':'0'+(i+1)+' / '+duration(item.ttl)}</small>${item.name}</button>`).join('')}</div>
   <details><summary>How to design a benchmark</summary><p>Ask data owners which questions they stopped asking and why. Sort test questions by how quickly answers become outdated. Pair real datasets that lead to opposite business advice after checking definitions and reuse permissions. Here the pairs are synthetic, and refresh intervals are illustrative.</p>
   ${table(['Review within','Owner','Question area'],[...cases].sort((a,b)=>a.ttl-b.ttl).map(x=>[duration(x.ttl),x.owner,x.name]))}</details></section>
   <div class="rb-grid"><section class="lead"><span class="tag">${c.owner} · review within ${duration(c.ttl)}</span>
   <h2>${c.prompt}</h2><p>Choose the action for B. The starter query can mislead you even though it passes A.</p>
   <div class="actions">${c.actions.map((a,i)=>`<button aria-pressed="${r.choice===i}" onclick="Lab.pick(${i})">${r.choice===i?'✓ ':''}${a}</button>`).join('')}</div>
   <div id="rb-choice" aria-live="polite"></div></section>
   <section><div class="row"><h2>Source rows</h2><select aria-label="View sample rows" id="rb-table" onchange="Lab.rows()"><option value="1">B · Challenge</option><option value="0">A · Baseline</option><option value="2">C · Retest</option></select></div><div id="rb-rows"></div><p class="hint">SQLite table <b>data</b> · fixed practice data, independent of imports. A dash indicates NULL.</p></section></div>
   <section><div class="row"><h2>Repair the query</h2><small>Return one number · tolerance ±0.000001</small></div>
   <textarea id="rb-query" maxlength="4000" rows="3" aria-label="Practice SQL" spellcheck="false" oninput="Lab.edit(this.value)">${esc(drafts[c.id]??r.sql??c.starter)}</textarea>
   <div class="actions">${btn('Run on all 3 samples','Lab.run()','primary')}${btn('Starter SQL','Lab.fill(false)')}${btn('Load solution','Lab.fill(true)')}</div>
   <div id="rb-check" aria-live="polite"></div></section>`;
  rows();feedback();
 }
 function rows(){
  const c=cases[index];
  el('rb-rows').innerHTML=table(c.fields,c.samples[+el('rb-table').value]);
 }
 function feedback(){
  const c=cases[index],r=state(c),right=Casebook.decision(c,1);
  el('rb-choice').innerHTML=r.choice==null?'':`<p>${r.choice===right?'Correct.':'Review the decision.'} ${c.why}</p>`;
  const out=el('rb-check');
  if(r.sql!==el('rb-query').value||!r.checks){out.textContent='';return}
  out.innerHTML=`<div class="rb-results">${r.checks.map(({expected,pass,value},i)=>`<div><small>${'ABC'[i]} / ${['Baseline','Challenge','Retest'][i]}</small><h2 class="${pass?'':'error'}">${pass?'✓ Match':'× Mismatch'}</h2><div>Query · ${Number.isFinite(value)?fmtCase(c,value):'Expected one number'}</div><div>Reference · ${fmtCase(c,expected)}</div><b>${c.actions[Casebook.decision(c,i)]}</b></div>`).join('')}</div>
  <div class="row pad"><div><b>${passed(c)?'Case solved':r.checks.filter(x=>x.pass).length+' of 3 SQL checks passed'}</b><p>${c.why} ${r.assisted?'Solution viewed.':''}</p></div>${btn('Next case →','Lab.select('+(index+1)%cases.length+')')}</div>`;
 }
 function edit(q){runId++;drafts[cases[index].id]=q;feedback()}
 function fill(solution){
  const c=cases[index];
  if(solution){record[c.id]={...state(c),assisted:true};save()}
  edit(el('rb-query').value=solution?c.answer:c.starter);
  el('rb-query').focus();
 }
 function pick(choice){
  const c=cases[index];record[c.id]={...state(c),choice};save();render();
 }
 function test(t,q){
  return new Promise((resolve,reject)=>{
   const {db}=Core.prepare(SQL,t),bytes=db.export();db.close();
   const w=new Worker('worker.js');
   const stop=()=>{clearTimeout(timer);w.terminate()};
   const timer=setTimeout(()=>{stop();reject(Error('Query timed out. Simplify the SQL.'))},6000);
   w.onerror=()=>{stop();reject(Error('SQL worker unavailable.'))};
   w.onmessage=({data})=>{stop();data.error?reject(Error(data.error)):resolve(data.rows)};
   w.postMessage({bytes,q},[bytes.buffer]);
  });
 }
 async function run(){
  const id=++runId,c=cases[index],q=el('rb-query').value,out=el('rb-check');
  out.innerHTML='<p>Testing three independent tables…</p>';
  try{
   const checks=await Promise.all(c.tables.map(async(t,i)=>Casebook.check(c,i,await test(t,q))));
   if(id!==runId||!out.isConnected)return;
   record[c.id]={...state(c),sql:q,checks,at:new Date().toISOString()};
   save();render();el('rb-check').scrollIntoView({block:'nearest'});
  }catch(e){if(id===runId)out.textContent=e.message}
 }
 function exportLog(){
  asCSV('decision-lab.csv',cases.flatMap(c=>c.tables.map((t,i)=>{
   const r=state(c),x=r.checks?.[i];
   return {case:c.name,source:'Synthetic practice v5',question:c.prompt,review_hours:c.ttl,sample:'ABC'[i],unit:c.unit,threshold:c.threshold,reference:c.metric(t),action:c.actions[Casebook.decision(c,i)],choice_for_B:c.actions[r.choice]||'',last_executed_sql:r.sql||'',result:x?.value,match:x?.pass,solved:!!passed(c),solution_viewed:!!r.assisted,run_utc:r.at||'',explanation_for_B:c.why};
  })));
 }
 function reset(){if(confirm('Clear all six practice results on this device?')){record={};drafts={};save();select(0)}}
 function select(i){index=i;go('Decision lab')}
 return {render,select,pick,rows,fill,run,edit,reset,exportLog,score};
})();
views['Decision lab']=Lab.render;

const PairLab=(()=>{
 let markets=[],cutoff,identity,pair;
 function render(){
  el('crumb').textContent='Benchmark design  /  Active dataset';
  el('title').textContent='Market pairs';
  el('actions').innerHTML=btn('Back to practice',"go('Decision lab')");
  const root=el('app');
  try{markets=MarketPairs.compute(S)}catch(e){root.innerHTML='<section>'+esc(e.message)+'</section>';return}
  const other=markets.find(x=>Math.abs(x.mean-markets[0].mean)>.02);
  if(!other){root.innerHTML='<section>Use at least two markets with five orders each and distinct average order values more than 0.02 apart.</section>';return}
  if(identity!==version){cutoff=Number(((markets[0].mean+other.mean)/2).toFixed(2));identity=version}
  root.innerHTML=`<section><div class="row"><h2>Would both markets qualify for free shipping?</h2><span class="tag">SQL + row checks</span></div>
  <p>${esc(source)} · ${esc(currency)} · ${markets.length} eligible markets. Apply the same minimum average order value to two market subsets of one dataset. The initial threshold is the midpoint of two observed averages, chosen to illustrate a reversal. It is not a profitability estimate.</p>
  <div class="actions"><label for="pair-cut">Minimum order average</label><input id="pair-cut" type="number" min="0" step="0.01" value="${cutoff}" oninput="PairLab.compare()">${btn('Download pair','PairLab.download()','primary')}</div></section>
  <div id="pair-result" aria-live="polite"></div>
  <section><h2>Selection and reference</h2><p>Within each market, divide eligible sales by distinct order IDs. Exclude missing IDs, missing markets, missing sales and negative lines. Use at least five orders per market. Take the market with the most orders on each side of the threshold. Compare in a single currency with consistent order IDs. These are descriptive results from the available records.</p>
  <details><summary>Inspect the SQL</summary><pre>${esc(MarketPairs.query)}</pre></details>
  ${table(['Market','Orders','Lines','Order average','Line average'],markets.slice(0,100).map(x=>[x.name,x.orders,x.lines,fmt(x.mean,4),fmt(x.line,4)]))}
  <small>Showing up to 100 markets by order count.</small></section>`;
  compare();
 }
 function compare(){
  const field=el('pair-cut'),out=el('pair-result');
  cutoff=field.valueAsNumber;pair=null;
  if(!field.checkValidity()||!Number.isFinite(cutoff)){out.innerHTML='<p>Enter a nonnegative amount with up to two decimals.</p>';return}
  const rows=MarketPairs.match(markets,cutoff);
  if(rows.includes(undefined)){
   const means=markets.map(x=>x.mean);
   out.innerHTML='<section>All markets fall on one side. Try a threshold above '+fmt(Math.min(...means),4)+' and at most '+fmt(Math.max(...means),4)+'.</section>';return
  }
  pair=rows;
  out.innerHTML='<div class="two">'+rows.map((x,i)=>`<section class="${i?'lead':''}"><span class="tag">${i?'Qualifies':'Below minimum'}</span><h2 class="pad">${esc(x.name)}</h2><div class="big">${fmt(x.mean,4)}</div>
  <p>${fmt(x.sales)} in sales ÷ ${fmt(x.orders)} orders</p>
  <strong>Using lines instead gives ${fmt(x.line,4)}.</strong><p>${(x.line>=cutoff)!==(x.mean>=cutoff)?'This mistake reverses the recommendation.':'The recommendation survives this calculation error.'}</p></section>`).join('')+'</div>';
 }
 function download(){
  if(!pair)return notice('Choose a threshold with markets on both sides.',true);
  asCSV('paired-markets-'+version+'.csv',pair.map(x=>({source,version,currency,market:x.name,threshold:cutoff,orders:x.orders,lines:x.lines,eligible_sales:x.sales,order_average:x.mean,line_average:x.line,qualifies:x.mean>=cutoff,incorrect_line_rule:x.line>=cutoff,sql:MarketPairs.query})));
 }
 return {render,compare,download};
})();
