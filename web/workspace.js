'use strict';
const fetchJS=file=>new Promise((res,rej)=>{let script=document.createElement('script');script.src='lib/'+file;script.onload=res;script.onerror=()=>rej(Error('Cannot load export library'));document.head.append(script)});
const excel=async()=>{if(!window.ExcelJS)await fetchJS('exceljs.min.js')};
const saveFile=(file,bytes,type='text/csv')=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
const asCSV=(name,rows)=>saveFile(name,Papa.unparse(rows,{escapeFormulae:true}));
function reports(){el('modal').showModal()}
async function exportQuestions(){await ensureSQL();asCSV('questions-key.csv',jobs.map(t=>({version,id:t.id,level:t.level,question:t.question,sql:t.sql,answer:JSON.stringify(t.expected)})))}
function exportData(){asCSV('data.csv',data)}
async function exportBook(){
 await Promise.all([excel(),ensureSQL()]);let wb=new ExcelJS.Workbook();
 for(let [name,cols,rows] of [['Profile',Object.keys(S.cols[0]),S.cols.map(x=>Object.values(x))],['Benchmark',['ID','Level','Question','SQL','Answer'],jobs.map(t=>[t.id,t.level,t.question,t.sql,JSON.stringify(t.expected)])],['Contributions',['Segment','Change'],changes()?.deltas||[]],['Questions asked',['Time','Question','Value'],historyLog.map(x=>[x.when,x.q,x.value])],['Records',colNames(),S.rows]]){
 let ws=wb.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});ws.addRow(cols);ws.addRows(rows);ws.columns.forEach(c=>c.width=name==='Benchmark'?35:21);ws.getRow(1).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF123C3C'}};c.font={bold:true,color:{argb:'FFFFFFFF'}}});ws.autoFilter={from:{row:1,column:1},to:{row:1,column:cols.length}}
 }
 saveFile('RetailBench.xlsx',await wb.xlsx.writeBuffer(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
async function exportPDF(){
 if(!window.jspdf)await fetchJS('jspdf.umd.min.js');const doc=new jspdf.jsPDF(),g=topGroups();
 doc.setFillColor('#123a39');doc.rect(0,0,210,46,'F');doc.setTextColor('#bbef7b');doc.setFontSize(10);doc.text('RETAILBENCH   /   AKULA VARSHITH',17,16);doc.setFontSize(22);doc.setTextColor('#ffffff');doc.text('Executive overview',17,33);
 let y=59;
 function write(t,size=11){doc.setFontSize(size);doc.setTextColor('#163438');for(let l of doc.splitTextToSize(String(t).replace(/[^\x20-\x7E]/g,' '),174)){if(y>275){doc.addPage();y=20}doc.text(l,17,y);y+=size*.49+1}y+=4}
 write(source+'   /   '+version);write(fmt(data.length)+' records   |   '+S.cols.length+' columns   |   '+jobs.length+' benchmark tasks',13);
 write(summary());write('Leading groups by '+(measure||'selected measure'),15);
 for(let [k,v] of g.slice(0,6))write(k+'   '+fmt(v));
 write('Data quality',15);write(Core.sum(S.cols.map(c=>c.missing))+' empty cells. '+S.duplicate+' repeated rows. Check the business key before deduplicating.');
 write('Method',15);write('Totals use all observed rows. Changes compare the latest seven observed dates to the prior seven. Contributions show arithmetic differences and do not prove causes. The report uses a local template.');
 for(let h of historyLog.slice(0,5))write(h.q+'   First result '+fmt(h.value));
 doc.save('RetailBench.pdf')
}
function csv(text){return Reader.parse(text,'csv',Papa).rows}
const Intake=(()=>{
 let epoch=0;
 const max=10000000;
 function reset(){epoch++}
 function fail(e){notice(e.message,true);if(el('import-message'))el('import-message').textContent=e.message}
 function begin(){
  const token=++epoch;
  notice('Reading locally…');
  el('sheet-pick').replaceChildren();el('import-message').textContent='Reading locally…';
  return token;
 }
 async function analyze(parsed,name,token){
  if(token!==epoch||current!=='Import')return;
  if(el('convert-numbers').checked)Reader.formatNumbers(parsed);
  const ok=await loadData(parsed.rows,name,'',parsed.notes,()=>token===epoch&&current==='Import');
  if(ok&&epoch===token){go('Auto analysis');notice('Analyzed '+fmt(data.length)+' rows in this browser.')}
 }
 async function upload(file){
  if(!file||!el('sheet-pick'))return;
  const token=begin();
  try{
   if(file.size>max)throw Error('File exceeds 10 MB.');
   const ext=file.name.split('.').at(-1).toLowerCase();
   if(ext==='xlsx'){
    await excel();
    const wb=new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    if(token!==epoch||current!=='Import')return;
    const sheets=wb.worksheets.filter(sheet=>sheet.rowCount>0);
    const use=i=>analyze(Reader.worksheet(sheets[i]),file.name+' · '+sheets[i].name,token);
    if(sheets.length<=1){await use(0);return}
    const panel=el('sheet-pick');
    panel.innerHTML=`<label for="sheet-no">Sheet</label><select id="sheet-no">${sheets.map((sheet,i)=>`<option value="${i}">${esc(sheet.name)} · ${sheet.rowCount} rows</option>`).join('')}</select><button class="primary">Analyze sheet →</button>`;
    panel.querySelector('button').onclick=async()=>{try{await use(+el('sheet-no').value)}catch(e){fail(e)}};
    notice();el('import-message').textContent='Choose a worksheet below.';return;
   }
   if(!['csv','tsv','txt','json','jsonl','ndjson'].includes(ext))throw Error('Choose a CSV, TSV, TXT, XLSX, JSON, JSONL or NDJSON file.');
   const text=await file.text();
   if(epoch===token)await analyze(Reader.parse(text,ext,Papa),file.name,token);
  }catch(e){if(token===epoch)fail(e)}
 }
 async function paste(){
  const token=begin();
  try{
   const text=el('paste-table').value;
   if(new Blob([text]).size>max)throw Error('Paste up to 10 MB.');
   await analyze(Reader.parse(text,'auto',Papa),'Pasted table',token);
  }catch(e){if(token===epoch)fail(e)}
 }
 function example(){
  el('paste-table').value='Student ID,Department,Test date,Study hours,Score\n001,Design,2026-01-01,3,72\n002,Science,2026-01-01,5,88\n003,Arts,2026-01-02,4,76\n004,Science,2026-01-02,2,66\n005,Arts,2026-01-03,6,91\n006,Design,2026-01-03,,74\n007,Design,2026-01-04,4,81\n008,Science,2026-01-04,7,95\n009,Arts,2026-01-05,2,65\n010,Design,2026-01-05,3,73';
 }
 return {upload,paste,example,reset};
})();
views.Import=()=>{
 el('title').textContent='Analyze a dataset';
 el('app').innerHTML=`<section><h2>Use a table from any field</h2>
  <p>Choose a file or paste a table with column names in the first row. Analysis starts automatically after upload. Retail column names are optional.</p>
  <div class="two"><div class="drop" id="drop"><h2>Drop a file here</h2><p>CSV, TSV, TXT, Excel (.xlsx), JSON, JSONL or NDJSON</p>
   <input aria-label="Choose data file" type="file" accept=".csv,.tsv,.txt,.json,.xlsx,.jsonl,.ndjson" onchange="Intake.upload(this.files[0]);this.value=''">
   <p class="hint">10 MB · 100,000 rows · 80 columns</p></div>
   <div><div class="row"><h3>Paste from a spreadsheet</h3>${btn('Try student data','Intake.example()')}</div>
   <textarea id="paste-table" aria-label="Paste a table" placeholder="Department,Hours,Score&#10;Design,3,72&#10;Science,5,88" spellcheck="false"></textarea>
   ${btn('Analyze pasted data →','Intake.paste()','primary')}</div></div>
  <div id="import-message" role="status"></div><div class="actions" id="sheet-pick"></div>
  <div class="pad"><label class="convert-option"><input type="checkbox" id="convert-numbers"> Convert consistent currency, percentage and thousands formatting</label>
  <p class="hint">Optional conversion uses a decimal point, comma thousands separators and percentage points (25% becomes 25). Use ISO dates for timelines. JSON must contain flat records. Files are processed locally. Server saving is optional in the self-hosted edition.</p></div>
  <div class="actions">${S?btn('Analyze active table',"go('Auto analysis')"):''}${btn(S?'Restore included sample':'Use retail sample','sample()')}</div></section>
  <section><details><summary>Optional retail column mapping</summary><p>Assign columns from the active table to enable the store-specific tools.</p><div class="three" id="mappings"></div>${btn('Apply column mapping','remap()','primary')}</details></section>`;
 const roles=['Date','Country','Product','OrderID','Units','Price','Buyer','Sales','Profit','Group'];
 if(!S)el('mappings').closest('section').remove();
 else el('mappings').innerHTML=roles.map(k=>choose(k,'role'+k,['',...colNames()],colNames().find(c=>c.toLowerCase()===k.toLowerCase())||'')).join('');
 el('drop').ondragover=e=>e.preventDefault();el('drop').ondrop=e=>{e.preventDefault();Intake.upload(e.dataTransfer.files[0])};
};
async function remap(){
 try{let pairs=[...el('mappings').querySelectorAll('select')].filter(x=>x.value).map(x=>[x.value,x.id.slice(4)]),m=new Map(pairs);
 if(m.size!==pairs.length||new Set(colNames().map(k=>m.get(k)||k)).size!==S.cols.length)throw Error('Assign different source columns to each role.');
 await loadData(data.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[m.get(k)||k,v]))),source+' · mapped',currency);go('Overview')
 }catch(e){notice(e.message,true)}
}
views.Benchmarks=()=>{
 el('app').innerHTML='<section><div class="row"><h2>'+jobs.length+' generated tasks</h2>'+btn('Download key','exportQuestions()')+'</div><p>Each import regenerates questions from up to 24 columns and two low-cardinality groupings. Each answer is checked in SQL and JavaScript when you open it or export the key. The historical 100-question exercise remains in the original lab.</p><div class="actions"><select id="level" onchange="jobList()" aria-label="Difficulty">'+opts(['All','Beginner','Intermediate','Advanced'])+'</select>'+btn('Export blind set',"asCSV(\'questions.csv\',jobs.map(t=>({id:t.id,level:t.level,question:t.question})))")+'</div><div class="hint" id="fresh"></div><div id="jobs"></div></section>';jobList()
};
function jobList(){
 const a=jobs.filter(t=>el('level').value==='All'||el('level').value===t.level);
 el('fresh').textContent=version+' · '+a.length+' tasks · '+freshness();
 el('jobs').innerHTML=a.map(t=>'<details data-task="'+t.id+'"><summary>'+t.id+' · '+esc(t.question)+'</summary><div></div></details>').join('');
 for(const item of el('jobs').children)item.ontoggle=()=>{
  if(!item.open||!item.isConnected||item.lastElementChild.childElementCount)return;
  const t=jobs.find(x=>x.id===item.dataset.task);
  safe(()=>item.lastElementChild.innerHTML='<p>'+t.level+' · '+esc(t.plan.op)+' over '+esc(t.plan.column)+'</p><pre>'+esc(t.sql)+'</pre>'+table(t.plan.by?[t.plan.by,'Answer']:['Answer'],t.expected)+btn('Edit SQL',"openTask('"+t.id+"')"));
 };
}
function freshness(){
 let dates=sliceTime();if(!dates.length)return 'Undated snapshot · refresh manually';
 let last=dates.at(-1)[0],age=Math.floor((Date.now()-Date.parse(last))/86400000);
 return 'Latest record '+last+' · '+(age>30?'historical, refresh before operational use':age<0?'future dates present':'within 30 days')
}
function openTask(id){go('SQL studio');el('task').value=id;setSQL()}
function setSQL(){let t=jobs.find(j=>j.id===el('task').value);el('sqlText').value=t?t.sql:'SELECT * FROM data LIMIT 10';el('sqlOut').replaceChildren()}
views['SQL studio']=()=>{
 el('app').innerHTML='<section><div class="row"><h2>Query the active dataset</h2><a href="lab.html">Original lab ↗</a></div><p>SQLite · table <b>data</b> · first 100 result rows. A task comparison uses the same column and row order as the reference.</p><details><summary>Column dictionary</summary>'+table(['Name','Type'],S.cols.map(c=>[c.name,c.type]))+'</details><select aria-label="Benchmark SQL" class="wide" id="task" onchange="setSQL()"><option value="">Free query</option>'+jobs.map(t=>'<option value="'+t.id+'">'+t.id+' · '+esc(t.question)+'</option>').join('')+'</select><textarea class="pad" id="sqlText" maxlength="5000" spellcheck="false" aria-label="SQL"></textarea><div class="actions">'+btn('Run SQL','sqlRun()','primary')+btn('Reset','setSQL()')+'</div><div id="sqlOut"></div></section>';setSQL()
};
function sqlRun(){
 let q=el('sqlText').value,box=el('sqlOut'),id=el('task').value;
 let w=new Worker('worker.js'),stop=()=>{clearTimeout(timer);w.terminate()},timer=setTimeout(()=>{stop();box.textContent='Query timed out. Reduce the dataset or simplify the query.'},12000);
 box.textContent='Running…';w.onerror=()=>{stop();box.textContent='Worker failed. Use a local HTTP server or the hosted studio.'};
 w.onmessage=e=>{stop();let {error,columns,rows}=e.data;if(error){box.textContent=error;return}
 let t=jobs.find(x=>x.id===id),ok=t&&same(rows,t.expected);
 box.innerHTML='<p>'+(t?ok?'Matches the reference result.':'Different result. Check column names, units, grouping and filters.':rows.length>100?'First 100 rows shown.':rows.length+' rows.')+'</p>'+table(columns,rows.slice(0,100))};
 let bytes=S.db.export();w.postMessage({bytes,q},[bytes.buffer])
}
function same(a,b){return a.length===b.length&&a.every((r,i)=>r.length===b[i].length&&r.every((v,j)=>v===b[i][j]||typeof v==='number'&&typeof b[i][j]==='number'&&Math.abs(v-b[i][j])<=.000001*Math.max(1,Math.abs(b[i][j]))))}
let token='',account='',results=[];
async function api(route,method='GET',body){
 const r=await fetch('/api/'+route,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw Error((await r.json()).detail||'Backend unavailable');return r.json()
}
function localProjects(){
 try{return JSON.parse(localStorage.getItem('studio4versions')||'[]')}catch{return []}
}
function snapshot(){
 return {source,currency,data,notes:S.notes,historyLog,pin,measure,dimension,version,saved:new Date().toISOString()}
}
async function storeProject(remote=false){
 try{
 let title=el('projectTitle').value.trim();if(!title)throw Error('Enter a project name.');
 let b=snapshot();
 if(remote){await api('projects','POST',{title,body:JSON.stringify(b)})}
 else{
 let list=localProjects(),rev=1+Math.max(0,...list.filter(v=>v.title===title).map(x=>x.rev));
 list.unshift({title,rev,b});localStorage.setItem('studio4versions',JSON.stringify(list))
 }
 go('Projects');notice('Saved a new version.')
 }catch(e){notice(e.name==='QuotaExceededError'?'This dataset exceeds browser storage. Export a project JSON instead.':String(e.message),true)}
}
async function restore(b){
 if(!b||!Array.isArray(b.data)||typeof b.source!=='string')throw Error('Invalid project');
 await loadData(b.data,b.source,String(b.currency||''),Array.isArray(b.notes)?b.notes.map(String):[]);
 if(numeric().includes(b.measure))measure=b.measure;if(dims().includes(b.dimension))dimension=b.dimension;
 historyLog=Array.isArray(b.historyLog)?b.historyLog.filter(x=>x&&typeof x.q==='string').slice(0,40):[];
 pin=Array.isArray(b.pin)?b.pin.filter(x=>{try{Core.query(x.p,S.cols);return typeof x.q==='string'}catch{return false}}).slice(0,24):[];
 go('Overview')
}
async function sessionAction(signup){
 try{
 const r=await api('session','POST',{name:el('username').value,password:el('pwd').value,invite:el('invite').value,register:signup});
 token=r.token;account=r.username;go('Projects')
 }catch(e){notice(String(e.message),true)}
}
async function logOut(){try{await api('session','DELETE')}finally{token='';account='';go('Projects')}}
views.Projects=async()=>{
 el('app').innerHTML='<section><h2>Project versions</h2><p>Save a snapshot with its dataset, pinned charts and question history. Local versions are stored in this browser and may be visible to other users of the same browser profile.</p><div class="actions"><input id="projectTitle" aria-label="Project title" maxlength="80" value="'+esc(source)+'">'+btn('Save locally','storeProject()','primary')+btn('Export JSON',"saveFile(\'project.json\',JSON.stringify(snapshot()),\'application/json\')")+'</div><p>Restore an exported project</p><input type="file" accept=".json" aria-label="Project JSON" id="restore"><div id="projects"></div></section><section id="account"></section>';
 el('restore').onchange=async e=>{try{await restore(JSON.parse(await e.target.files[0].text()))}catch(err){notice(err.message,true)}};
 for(let [i,x] of localProjects().entries()){
 const row=document.createElement('p');row.textContent=x.title+' · v'+x.rev+' · '+x.b.saved.slice(0,10)+' ';
 let button=document.createElement('button');button.textContent='Restore';button.onclick=()=>restore(x.b);
 let del=document.createElement('button');del.textContent='Remove';del.onclick=()=>{if(confirm('Remove this local version?')){let a=localProjects();a.splice(i,1);localStorage.setItem('studio4versions',JSON.stringify(a));go('Projects')}};row.append(button,del);el('projects').append(row)
 }
 let panel=el('account');
 if(!apiInfo){panel.innerHTML='<h2>Browser workspace</h2><p>This hosted edition uses local storage. The separate FastAPI edition supports accounts, PostgreSQL, private version history and configured language models.</p><a href="https://github.com/Vars791/RetailBench">Backend setup on GitHub ↗</a>';return}
 if(!token){panel.innerHTML='<h2>Server account</h2><div class="three">'+field('Username','username','text','')+field('Password · 12 or more characters','pwd','password','')+field('Owner invite for sign-up','invite','password','')+'</div><div class="actions">'+btn('Sign in','sessionAction(false)')+btn('Register','sessionAction(true)')+'</div>';return}
 panel.innerHTML='<div class="row"><h2>'+esc(account)+' · '+esc(apiInfo.storage)+'</h2>'+btn('Sign out','logOut()')+'</div><p>Server saves include all rows. Use only your own authorized server.</p>'+btn('Save to server','storeProject(true)');
 const all=await api('projects');
 for(let [name,rev] of all){let b=document.createElement('button');b.textContent='Restore '+name+' v'+rev;b.onclick=async()=>restore(await api('version?title='+encodeURIComponent(name)+'&rev='+rev));panel.append(document.createElement('br'),b)}
 let stats=document.createElement('pre');stats.textContent=JSON.stringify(await api('metrics'),null,2);panel.append(stats)
};
views['Model arena']=()=>{
 let provider=token&&apiInfo?.models?.length;
 el('app').innerHTML='<section><h2>Live benchmark · active dataset</h2><p>Compare a keyword parser, cosine matching and a token-frequency classifier on generated questions. These lightweight baselines use the same vocabulary as the generator. Their scores measure template handling, not general AI performance.</p><div class="actions">'+btn('Run three baselines','arena(false)','primary')+btn('Download results','exportArena()')+'</div><div id="activeBoard"></div></section>'+
 '<section><h2>Language models</h2>'+(provider?'<p>Send 5 scalar questions and column names per configured model. No records are sent. Provider charges may apply. Confirm by clicking Run providers.</p>'+field('Estimated blended USD per million tokens','priceToken','number',0)+btn('Run providers','arena(true)'):'<p>Run the FastAPI edition and sign in to enable provider requests. Model arena runs locally on this site. The separate AI assistant can send a summary when you choose Ask GPT.</p>')+'</section><section id="historic"></section>';
 if(results.length)showArena();
 if(privateMode&&modelStats){
 el('historic').innerHTML='<h2>Historical text-to-SQL runs</h2><p>These 100 tasks use the private retail snapshot. A second database checks whether a matching query generalizes to new values. Original and revised prompts are separate experiments.</p>'+table(['Run','Tasks','Usable','Correct','Both','Mean seconds'],modelStats.summary)+'<p>These are single CPU runs with concurrent workloads. Timing is approximate. Model weights, prompt length and output limits affect the comparison.</p><div class="actions">'+btn('Export full audit',"asCSV(\'audit.csv\',modelStats.audit)")+'<a href="lab.html">Inspect original pilot ↗</a></div>'+table(['Model','Error category','Count'],modelStats.errors)+'<h2 class="pad">Schema repair</h2><p>A separate pass substitutes the declared table when a query names a missing table. These results never overwrite the original scores.</p>'+table(['Run','Original','After repair'],modelStats.repairs)
 }else el('historic').innerHTML='<h2>How scoring works</h2><p>Every baseline must reproduce the reference output. The audit records missing fields, incorrect plans and numeric mismatches. The source data stays in the browser unless you explicitly save a server version.</p>'
};
function exportArena(){if(!results.length)return notice('Run the benchmark first.');asCSV('model-results.csv',results)}
function showArena(){
 const groups=groupBy(results,r=>r.model);
 let a=[...groups].map(([name,rows])=>[name,rows.length,rows.filter(r=>r.correct).length,fmt(total(rows,'ms')/rows.length,3),total(rows,'repairs'),total(rows,'tokens')||'—',total(rows,'usd')?fmt(total(rows,'usd'),6):'—']);
 el('activeBoard').innerHTML=table(['Model','Tasks','Correct','Mean ms','Repairs','Tokens','Est. USD'],a)+table(['Model','Task','Outcome','Plan'],results.map(r=>[r.model,r.id,r.outcome,r.plan]))
}
async function arena(remote){
 const run=++activeRun,models=remote?apiInfo.models:['rules','cosine','bayes'],tasks=remote?jobs.filter(t=>!t.plan.by).slice(0,5):jobs;
 if(!el('activeBoard'))return;
 el('activeBoard').textContent='Running…';results=[];
 for(let model of models)for(let t of tasks){
 if(run!==activeRun)return;
 let a=performance.now(),p,correct=false,outcome='',repairs=0,tokens=0,usd=0;
 try{
 if(remote){p=await api('predict','POST',{question:t.question,model,columns:colNames()});if(run!==activeRun)return;tokens=p.tokens;usd=tokens*Math.max(0,el('priceToken').valueAsNumber||0)/1e6}
 else p=Core.plan(t.question,S.cols,model);
 let r;
 try{r=S.run(p)}catch(e){if(remote)throw e;repairs++;p=Core.plan(t.question,S.cols);r=S.run(p)}
 const shape=p.op===t.plan.op&&(p.column===t.plan.column||p.op==='count')&&p.by===t.plan.by;
 correct=shape&&same(r.values,t.expected);outcome=correct?'Match':shape?'Value mismatch':'Incorrect operation or column'
 }catch(e){outcome=e.message}
 if(run!==activeRun)return;
 results.push({version,model,id:t.id,correct,outcome,plan:JSON.stringify(p||{}),ms:performance.now()-a,repairs,tokens,usd});
 if(remote||results.length%10===0){el('activeBoard').textContent='Scored '+results.length+' of '+(tasks.length*models.length);await new Promise(resolve=>setTimeout(resolve,0))}
 }showArena()
}
