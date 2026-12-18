'use strict';
const TrialUI=(()=>{
 let saved=null,metric='exact',pos=0,task=0,draft,worker,timer,filter='all',hasOpened=false;
 const demo=()=>({seed:791,a:Trials.preset('starter'),b:Trials.preset('variant')});
 const trace=x=>x.a[metric]?(x.b[metric]?'both':'loss'):(x.b[metric]?'win':'miss');
 const label={both:'Both pass',win:'B gains',loss:'B regresses',miss:'Both miss'};
 const matched=x=>filter==='all'||trace(x)===filter;
 const dl=(name,obj)=>saveFile(name,JSON.stringify(obj,null,2),'application/json');
 const tags=()=>Object.entries(label).map(([k,v])=>`<span><i class="sq ${k}"></i>${v}</span>`).join('');
 function render(){
  el('crumb').textContent='Benchmark evaluation  /  Synthetic cases';
  el('actions').innerHTML=btn('Download brief','TrialUI.brief()')+btn('Configure SQL','TrialUI.edit()','primary');
  if(saved){screen();return}
  if(!hasOpened){hasOpened=true;run(demo())}else if(!worker)edit();
 }
 function cancel(){
  clearTimeout(timer);
  if(worker){worker.terminate();worker=null}
 }
 function run(config){
  cancel();notice();
  let done=0;
  try{
   Trials.validate(config.a);Trials.validate(config.b);Trials.suite(config.seed);
   worker=new Worker('trial-worker.js');
  }catch(e){notice(e.message,true);return}
  const ref=worker;
  el('actions').innerHTML='';
  el('app').innerHTML=`<section><h2>Scoring both SQL sets</h2><p id="trial-step" role="status">Preparing 72 independent databases…</p><progress id="trial-progress" max="72" value="0"></progress> ${btn('Cancel','TrialUI.edit()')}</section>`;
  function fail(message){
   if(worker!==ref)return;
   cancel();if(current!=='SQL trials')return;
   edit();notice(message,true);
  }
  timer=setTimeout(()=>fail('Time limit exceeded after '+done+' cases. Simplify the SQL and try again.'),20000);
  ref.onerror=()=>fail('SQL worker unavailable. Use the hosted studio or a local HTTP server.');
  ref.onmessage=({data})=>{
   if(worker!==ref)return;
   if(data.error)return fail(data.error);
   if(data.progress){
    done=data.progress;
    if(el('trial-step')){el('trial-step').textContent=done+' of 72 checked';el('trial-progress').value=done}
    return;
   }
   cancel();saved=data.report;draft=null;filter='all';
   pos=Math.max(0,saved.checks.findIndex(x=>trace(x)==='loss'));
   if(current==='SQL trials')render();
  };
  ref.postMessage(config);
 }
 function presetName(set){
  for(const [key,name] of [['starter','Starter'],['variant','Partial fix'],['answer','Reference']])
   if(Trials.tasks.every(t=>set[t.id].trim()===t[key].trim()))return name;
  return 'Custom SQL';
 }
 function screen(){
  const r=saved,s=Trials.stats(r.checks,metric),n=s.n;
  const score=metric==='exact'?'numeric matches':'correct decisions';
  const pair=(v,k)=>`<div class="tr-score"><div><small>Set ${k.toUpperCase()} · ${presetName(r[k])}</small><strong>${pct(v/n)} <span>${v} / ${n}</span></strong></div><div class="tr-meter"><i style="width:${100*v/n}%"></i></div></div>`;
  const other=Trials.stats(r.checks,metric==='exact'?'decision':'exact');
  const cols=Trials.groups.map(g=>'<span>'+g+'</span>').join('');
  el('app').innerHTML=`<section class="tr-board"><div class="row"><div><small>${n} paired tests · seed ${r.seed}</small><h2>${s.b===s.a?'A and B tie':(s.b>s.a?'B leads':'A leads')+' by '+Math.abs(s.b-s.a)} on ${score}</h2></div>
   <div class="switch">${['exact','decision'].map((x,i)=>`<button aria-pressed="${x===metric}" onclick="TrialUI.mode('${x}')">${i?'Decision':'Exact value'}</button>`).join('')}</div></div>
   <div class="tr-scores">${pair(s.a,'a')}${pair(s.b,'b')}<div class="tr-split"><div><b>+${s.wins}</b>gains</div><div><b>${s.losses?'−'+s.losses:0}</b>regressions</div></div></div>
   <div class="row"><span>${metric==='exact'?'Correct decisions':'Numeric matches'} · A ${other.a}/${n} &nbsp; B ${other.b}/${n}</span>${btn('New seed','TrialUI.random()')} </div>
   </section><section><div class="row"><div><h2>Where do the queries disagree?</h2><small>Select any square to inspect its source rows and SQL.</small></div>
   <select id="tr-filter" aria-label="Filter results" onchange="TrialUI.narrow(this.value)">${Object.entries({all:'All checks',...label}).map(([k,v])=>`<option value="${k}" ${filter===k?'selected':''}>${v}</option>`).join('')}</select></div>
   <div class="tr-scroll"><div class="tr-grid"><div class="tr-group"><b>Case family</b>${cols}</div>${Trials.tasks.map((t,i)=>{
    const list=r.checks.slice(i*12,i*12+12);
    return `<div class="tr-line"><b>${t.name}</b>${list.map((x,j)=>`<button id="cell-${12*i+j}" class="tr-cell ${trace(x)}" ${matched(x)?'':'disabled'} aria-pressed="${pos===12*i+j}" aria-label="${t.name} ${j+1}, ${label[trace(x)]}" title="${x.id} · ${label[trace(x)]}" onclick="TrialUI.inspect(${12*i+j})">${({both:'✓',miss:'×',win:'+',loss:'−'})[trace(x)]}</button>`).join('')}</div>`
   }).join('')}</div></div><div class="tr-legend">${tags()}</div></section>
   <div id="tr-detail" aria-live="polite"></div>
   <section><div class="row"><h2>Reproduce this run</h2><div class="actions">${btn('Audit CSV','TrialUI.csv()')}${btn('Replay JSON','TrialUI.replay()')}</div></div>
   <p>Both SQL sets run on identical generated rows, separate from your active dataset. Each reference is checked in SQLite and JavaScript. An exact match requires one finite number within ±0.000001. A decision uses the unrounded number and an inclusive threshold. Errors fail both checks. A gain means B passes where A failed. A regression is the reverse.</p>
   <small>Six question families share templates. This is an open, reproducible practice suite with scripted examples. The scores describe these cases only. A decimal just below a threshold may be within numeric tolerance while still reversing the decision. No external model runs here. Replay files include the SQL you entered.</small></section>`;
  detail();
 }
 function detail(){
  if(pos<0){el('tr-detail').innerHTML='<section>No cases match this filter. Choose another view.</section>';return}
  const x=saved.checks[pos],t=Trials.tasks.find(t=>t.id===x.task);
  const show=v=>v==null?'—':(t.unit==='$'?'$':'')+fmt(v,8)+(t.unit==='$'?'':t.unit);
  const action=v=>v==null?'No decision':t.actions[v>=t.threshold?0:1];
  const box=k=>`<section><div class="row"><h2>Set ${k.toUpperCase()} · ${show(x[k].value)}</h2><span class="tag ${x[k][metric]?'':'error'}">${esc(x[k].outcome)}</span></div><p>${esc(x[k].detail||action(x[k].value))}</p><pre>${esc(saved[k][t.id])}</pre></section>`;
  el('tr-detail').innerHTML=`<section class="tr-detail"><div class="row"><span class="tag">${x.id} · ${x.group} · ${label[trace(x)]}</span>
   <div class="actions">${btn('← Previous','TrialUI.move(-1)')}${btn('Next →','TrialUI.move(1)')}${btn('Edit this pair','TrialUI.edit('+Math.floor(pos/12)+')','primary')}</div></div>
   <div class="tr-evidence"><div><h2>${t.prompt}</h2><p>Reference <b>${show(x.target)} · ${action(x.target)}</b></p><small>${t.issue}</small>
   <details><summary>Reference SQL</summary><pre>${esc(t.answer)}</pre></details></div>
   <div>${table(t.fields,x.rows.map(row=>t.fields.map(f=>row[f])))}</div></div></section>
   <div class="two">${box('a')}${box('b')}</div>`;
 }
 function inspect(i){
  el('cell-'+pos)?.setAttribute('aria-pressed','false');pos=i;
  el('cell-'+pos)?.setAttribute('aria-pressed','true');detail();
  const dest=el('tr-detail');
  if(dest.getBoundingClientRect().top>innerHeight-160)dest.scrollIntoView({block:'start'});
 }
 function move(d){
  for(let i=1;i<=72;i++){const j=(pos+i*d+72)%72;if(matched(saved.checks[j]))return inspect(j)}
 }
 function narrow(v){filter=v;pos=saved.checks.findIndex(matched);screen()}
 function mode(x){metric=x;filter='all';if(pos<0)pos=0;screen()}
 function random(){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]%2147483646+1;
  run({seed,a:saved.a,b:saved.b});
 }
 function edit(i=0){
  cancel();notice();
  if(!draft)draft=saved?{seed:saved.seed,a:{...saved.a},b:{...saved.b}}:demo();
  task=i;
  el('actions').innerHTML=btn('Download brief','TrialUI.brief()')+(saved?btn('Back to scores','TrialUI.render()'):'');
  el('app').innerHTML=`<section class="tr-form"><div class="row"><h2>Configure a paired comparison</h2>${btn('Restore demo','TrialUI.restore()')}</div>
   <p>Enter one SQL answer per question in each set. Use table <b>data</b>. Return a single number. The selected question changes which query you edit. Run evaluates all six questions. Only synthetic rows are sent to the local SQL worker.</p>
   <div class="actions"><div><label for="tr-seed">Seed</label><input type="number" min="1" max="2147483646" id="tr-seed" value="${Number.isInteger(draft.seed)?draft.seed:''}" oninput="TrialUI.seed(this.valueAsNumber)"></div>
   <div><label for="tr-task">Question</label><select id="tr-task" onchange="TrialUI.task(+this.value)">${Trials.tasks.map((t,j)=>`<option value="${j}" ${task===j?'selected':''}>${j+1} · ${t.name}</option>`).join('')}</select></div>
   ${btn('Run 72 pairs →','TrialUI.start()','primary')}</div><div id="tr-prompt"></div></section>
   <div class="two">${['a','b'].map(k=>`<section><div class="row"><h2>Set ${k.toUpperCase()}</h2><select aria-label="Replace all queries in ${k.toUpperCase()}" onchange="TrialUI.replace('${k}',this.value);this.value=''"><option value="">Replace all six…</option><option value="starter">Starter</option><option value="variant">Partial fix</option><option value="answer">Reference</option></select></div>
   <textarea maxlength="4000" id="tr-${k}" aria-label="SQL set ${k.toUpperCase()}" spellcheck="false" oninput="TrialUI.change('${k}',this.value)"></textarea>
   <div class="actions"><button onclick="TrialUI.one('${k}')">Use reference here</button><button onclick="TrialUI.out('${k}')">Save set</button></div>
   <label for="tr-file-${k}">Load six SQL answers from JSON</label><input id="tr-file-${k}" type="file" accept=".json" onchange="TrialUI.load(this,'${k}')"></section>`).join('')}</div>
   <section><h2>Replay a previous comparison</h2><p>Load a Replay JSON file to restore both sets and the seed. Review the queries before pressing Run. Replaying recalculates every result.</p>
   <input aria-label="Replay file" type="file" accept=".json" onchange="TrialUI.load(this,'replay')"></section>`;
  chooseTask(i);window.scrollTo(0,0);
 }
 function chooseTask(i){
  task=i;const t=Trials.tasks[task];
  el('tr-prompt').innerHTML=`<h2 class="pad">${t.prompt}</h2><small>Columns · ${t.fields.join(', ')} &nbsp; / &nbsp; Review within ${t.ttl} hours</small>`;
  for(const k of ['a','b'])el('tr-'+k).value=draft[k][t.id];
 }
 async function load(input,k){
  const file=input.files[0];if(!file)return;
  try{
   if(file.size>800000)throw Error('Use a JSON file under 800 KB.');
   const value=JSON.parse(await file.text());
   if(!input.isConnected)return;
   if(k==='replay'){
    if(value.revision!==Trials.revision)throw Error('Use a RetailBench 6 replay file.');
    Trials.suite(value.seed);
    draft={seed:value.seed,a:Trials.validate(value.a),b:Trials.validate(value.b)};
   }else draft[k]=Trials.validate(value);
   edit(task);notice('Loaded. Review the SQL before running.');
  }catch(e){notice(e.message,true)}
  input.value='';
 }
 function csv(){
  asCSV('sql-pairs-'+saved.seed+'.csv',saved.checks.map(x=>({
   revision:saved.revision,seed:saved.seed,id:x.id,group:x.group,threshold:x.threshold,reference:x.target,
   a_sql:saved.a[x.task],a_value:x.a.value,a_status:x.a.outcome,a_error:x.a.detail,a_exact:x.a.exact,a_decision:x.a.decision,
   b_sql:saved.b[x.task],b_value:x.b.value,b_status:x.b.outcome,b_error:x.b.detail,b_exact:x.b.exact,b_decision:x.b.decision
  })));
 }
 function brief(){
  dl('sql-brief.json',{revision:Trials.revision,format:'Use SQLite. Return one number per question. Table data contains these columns. Upload the answers object only, with each empty string filled with SQL.',questions:Trials.tasks.map(t=>({id:t.id,question:t.prompt,columns:t.fields,unit:t.unit,threshold:t.threshold,review_hours:t.ttl})),answers:Object.fromEntries(Trials.tasks.map(t=>[t.id,'']))});
 }
 return {render,edit,inspect,move,narrow,mode,csv,random,brief,load,cancel,
  start:()=>run(draft),seed:n=>draft.seed=n,task:chooseTask,
  change:(k,q)=>draft[k][Trials.tasks[task].id]=q,
  replace:(k,p)=>{if(p){draft[k]=Trials.preset(p);chooseTask(task)}},
  one:k=>{const t=Trials.tasks[task];draft[k][t.id]=t.answer;chooseTask(task)},
  restore:()=>{draft=demo();edit()},out:k=>dl('queries-'+k+'.json',draft[k]),
  replay:()=>dl('replay-'+saved.seed+'.json',saved)};
})();
views['SQL trials']=TrialUI.render;
