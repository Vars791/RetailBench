'use strict';
const el=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=2)=>x==null||!Number.isFinite(x)?'—':x.toLocaleString('en-US',{maximumFractionDigits:d}), pct=x=>Number.isFinite(x)?fmt(x*100,1)+'%':'—',compact=x=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(x);
const table=(cols,rows)=>'<div class="scroll"><table><thead><tr>'+cols.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td title="'+esc(v)+'">'+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const tile=(a,b,c='')=>'<section><small>'+esc(a)+'</small><div class="big">'+esc(b)+'</div><small>'+esc(c)+'</small></section>';
const opts=(a,v)=>a.map(x=>'<option '+(v===x?'selected ':'')+'value="'+esc(x)+'">'+esc(x)+'</option>').join('');
const btn=(title,fn,cl='')=>'<button class="'+cl+'" onclick="'+fn+'">'+esc(title)+'</button>';
const field=(label,id,type,value)=>'<div class="field"><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" type="'+type+'" value="'+esc(value)+'"></div>';
const choose=(label,id,a,v)=>'<div class="field"><label for="'+id+'">'+esc(label)+'</label><select id="'+id+'">'+opts(a,v)+'</select></div>';
function bars(rows,format=fmt){const max=Math.max(.00001,...rows.map(x=>Math.abs(x[1])));return rows.map(([n,v])=>'<div class="row mini"><span>'+esc(n)+'</span><b>'+esc(format(v))+'</b></div><div class="track"><div class="bar '+(v<0?'negative':'')+'" style="width:'+100*Math.abs(v)/max+'%"></div></div>').join('')}
const icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 4h18v13H9l-6 4zM7 9h10M7 13h6','M5 3h14v18H5zM8 8h8M8 12h5M8 16h7','M2 19h20M5 16V9h3v7M11 16V4h3v12M17 16v-5h3v5','M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0','M3 12l5 5L21 4M4 4h7M20 12v8H4','M2 20h20M4 16l6-7 4 4 7-10M15 3h6v6','M3 8h18l-3-5H6zM5 8v13h14V8M9 21v-7h6v7','M5 20v-3a7 5 0 0 1 14 0v3M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0','M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20q9-10 0-20','M3 20h18M12 16V3m-6 6 6-6 6 6','M3 5h7l3 3h8v12H3z'];
const pages=['Overview','Ask data','Benchmarks','Model arena','SQL studio','Quality','Experiments','Store planner','Customers','Geography','Import','Projects'];
let SQL,S,data=[],source='',measure='',dimension='',timeCol='',current='',jobs=[],pin=[],historyLog=[],apiInfo=null,modelStats=null,privateMode=false,version='',currency='',generation=0;
let activeRun=0;
const colNames=()=>S.cols.map(c=>c.name),numeric=()=>S.cols.filter(c=>c.type==='numeric').map(c=>c.name),dims=()=>S.cols.filter(c=>c.distinct<200&&c.type!=='empty').map(c=>c.name);
const views={};
function notice(s='',err=false){el('notice').textContent=s;el('notice').className=err?'error':''}
function theme(){document.body.classList.toggle('dark');el('theme').textContent=document.body.classList.contains('dark')?'Light mode':'Dark mode';localStorage.setItem('rbTheme',document.body.className)}
function go(page){
 if(!S&&!['Import','SQL trials'].includes(page))return sample(page);
 if(!S)el('source').textContent=page==='Import'?'Ready for your data':'Synthetic SQL trials';
 if(current==='Import')Intake.reset();
 if(current==='RetailBench AI')Analyst.cancel();
 if(current==='SQL trials')TrialUI.cancel();
 current=page;activeRun++;notice();el('app').replaceChildren();el('actions').replaceChildren();el('crumb').textContent=privateMode?'Private workspace  /  06':'Analytics studio  /  06';el('title').textContent=page;
 Studio6.active(page);window.scrollTo(0,0);
 const token=activeRun,needs=pageResources(page);
 const run=()=>{if(token===activeRun)try{views[page]()}catch(e){notice(e.message,true)}};
 if(!needs.length)return run();
 el('app').innerHTML='<section role="status">Loading analysis tools…</section>';
 return Promise.all(needs).then(run).catch(e=>{if(token===activeRun){el('app').replaceChildren();notice(e.message,true)}})
}
function safe(fn){try{return fn()}catch(e){notice(e.message,true)}}
let overviewCache;
function overviewStats(){
 if(overviewCache?.s===S&&overviewCache.measure===measure&&overviewCache.dimension===dimension&&overviewCache.timeCol===timeCol)return overviewCache;
 const values=new Map(),groups=new Map();
 const m=colNames().indexOf(measure),d=colNames().indexOf(dimension),t=colNames().indexOf(timeCol);
 let total=m===-1?S.rows.length:0;
 if(m>=0)for(const row of S.rows){
  const v=row[m];if(v==null)continue;
  total+=v;
  if(d>=0)groups.set(row[d],(groups.get(row[d])??0)+v);
  if(t>=0&&row[t]!=null){
   const date=row[t].slice(0,10);
   values.set(date,(values.get(date)??0)+v);
  }
 }
 const dates=[...values].sort(([a],[b])=>a.localeCompare(b));
 const sorted=[...groups].sort(([a,x],[b,y])=>y-x||(a===b?0:a==null?-1:b==null?1:a<b?-1:1));
 let change=null;
 if(dates.length>=14){
  const last=dates.slice(-14),indices=new Map(last.map(([day],i)=>[day,i<7?0:1]));
  const tot=[0,0],movements=new Map();
  for(const row of S.rows){
   const i=indices.get(row[t]?.slice(0,10));if(i===undefined)continue;
   const k=d<0?'All':row[d],v=row[m]??0;
   if(!movements.has(k))movements.set(k,[0,0]);
   movements.get(k)[i]+=v;tot[i]+=v;
  }
  const deltas=[...movements].map(([k,[a,b]])=>[k,b-a]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
  change={tot,deltas,diff:tot[1]-tot[0],range:[0,7].map(i=>last[i][0]+' – '+last[i+6][0]).join(' vs ')};
 }
 return overviewCache={s:S,measure,dimension,timeCol,dates,sorted,total,change};
}
function sliceTime(){return overviewStats().dates}
function topGroups(){return overviewStats().sorted}
function changes(){return overviewStats().change}
function plot(a){
 if(!a.length)return '<p>No date series available.</p>';
 const series=a.slice(-365),v=series.map(x=>x[1]),high=Math.max(...v),low=Math.min(0,...v),range=high-low||1;
 let path=series.map((r,i)=>[65+610*i/Math.max(1,series.length-1),218-(r[1]-low)/range*188]);
 return '<svg viewBox="0 0 700 259" class="chart" role="img" aria-label="Daily totals, most recent 365 observed days"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--bar)" stop-opacity=".36"/><stop offset="1" stop-color="var(--bar)" stop-opacity=".02"/></linearGradient></defs>'+[0,1,2,3,4].map(i=>'<path d="M65 '+(30+i*47)+'h610" stroke="var(--edge)" stroke-dasharray="4 4"/><text x="55" y="'+(35+i*47)+'" text-anchor="end" font-size="13" fill="var(--dim)">'+compact(high-i*range/4)+'</text>').join('')+'<path d="M'+path.join(' L')+' L'+path.at(-1)[0]+' 218 L65 218Z" fill="url(#fade)"/><path d="M'+path.join(' L')+'" stroke="var(--bar)" stroke-width="2.6" fill="none"/>'+path.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="var(--bar)" opacity=".15"><title>'+esc(series[i][0])+' · '+fmt(v[i])+'</title></circle>').join('')+[...new Set([0,Math.floor(series.length/2),series.length-1])].map(i=>'<text x="'+path[i][0]+'" y="249" font-size="13" fill="var(--dim)" text-anchor="'+(i===0?'start':i===series.length-1?'end':'middle')+'">'+esc(series[i][0])+'</text>').join('')+'</svg>'
}
function summary(){
 let c=changes(),top=topGroups()[0];
 return (c?'Over the latest seven observed dates, '+measure+' changed by '+fmt(c.diff)+' versus the previous seven. '+c.deltas[0][0]+' had the largest absolute contribution ('+fmt(c.deltas[0][1])+'). ':'')+(top?'The largest '+measure+' total was '+fmt(top[1])+' for '+top[0]+'. ':'')+'Repeated rows · '+S.duplicate+'.'
}
views.Overview=()=>{
 const a=sliceTime(),group=topGroups(),c=changes(),missing=Core.sum(S.cols.map(x=>x.missing)),complete=1-missing/data.length/S.cols.length;
 el('title').textContent='Performance overview';
 el('actions').innerHTML='<select id="pickMeasure" aria-label="Measure" onchange="measure=this.value;go(current)">'+opts(numeric(),measure)+'</select><select aria-label="Group" onchange="dimension=this.value;go(current)">'+opts(dims(),dimension)+'</select>';
 el('app').innerHTML='<div class="tiles">'+tile('Total '+(measure||'rows'),measure?compact(overviewStats().total):fmt(data.length),currency||'Dataset units')+tile('Records',fmt(data.length),S.cols.length+' columns')+tile('Complete cells',pct(complete),fmt(missing)+' blanks')+tile('Benchmark tasks',jobs.length,'Checked on demand')+'</div><div class="cols"><section><div class="row"><h2>'+esc(measure||'Data')+' over time</h2><span class="tag">'+(timeCol?'Daily totals':'Snapshot')+'</span></div>'+plot(a)+'<div class="hint">'+(c?esc(c.range)+' · latest two windows of 7 observed dates':'Choose data with ISO dates to see a trend.')+'</div></section><section><div class="row"><h2>Totals by '+esc(dimension||'group')+'</h2><span class="tag">'+esc(measure)+'</span></div><div class="pad">'+(group.length?bars(group.slice(0,6),compact):'Select a numeric measure and a category.')+'</div></section></div><div class="two"><section class="lead"><span class="tag">Executive brief</span><h2>'+esc(c?(c.diff>=0?'Growth':'Decline')+' of '+fmt(Math.abs(c.diff)):'Dataset review')+'</h2><p>'+esc(summary())+'</p>'+btn('Ask a question →',"go('Ask data')")+'</section><section><h2>Change by '+esc(dimension||'group')+'</h2><p>Contributions to the change in totals. This breakdown cannot establish cause.</p>'+(c?bars(c.deltas.slice(0,4)):'Use at least 14 distinct dates.')+'</section></div><div class="two">'+pin.map((x,i)=>'<section><div class="row"><h2>'+esc(x.q)+'</h2>'+btn('Remove','pin.splice('+i+',1);go(current)')+'</div>'+displayResult(x.p)+'</section>').join('')+'</div><section><div class="row"><h2>Data preview</h2>'+btn('Pin an analysis',"go('Ask data')")+'</div>'+table(colNames(),S.rows.slice(0,8))+'</section>'
};
function displayResult(p){
 let r=S.run(p);return (p.by?bars(r.values.filter(x=>x[1]!=null).slice(0,8)):'<div class="big">'+fmt(r.values[0][0])+'</div>')+'<span class="tag">SQL and rows agree</span><pre>'+esc(r.sql)+'</pre>'
}
let latest=null;
function answer(){
 safe(()=>{
 const q=el('ask').value.trim();
 if(/^why |^what changed/i.test(q)){el('reply').innerHTML='<section><h2>Change breakdown</h2><p>'+esc(summary())+'</p>Uses the overview metric and grouping. These are arithmetic contributions only.</section>';return}
 const p=Core.plan(q,S.cols),r=S.run(p);
 latest={p,q};historyLog.unshift({q,p,value:r.values[0].at(-1),when:new Date().toISOString()});historyLog=historyLog.slice(0,40);
 let i=colNames().indexOf(p.column),j=colNames().indexOf(p.by);
 const evidence=[];
 for(let index=0;index<S.rows.length&&evidence.length<8;index++){
  const row=S.rows[index];
  if((!p.by||row[j]===r.values[0][0])&&(p.op==='missing'?row[i]===null:p.op==='count'||row[i]!==null))evidence.push([index+1,...row]);
 }
 el('reply').innerHTML='<section><div class="row"><h2>'+esc(q)+'</h2>'+btn('Pin to overview',"pin.push(latest);go('Overview')")+'</div>'+displayResult(p)+(p.by?table([p.by,p.op],r.values):'')+'<details><summary>Evidence · input rows for the first result</summary>'+table(['Row',...colNames()],evidence)+'</details></section>';notice();recent()
 })
}
function recent(){el('recent').innerHTML=historyLog.map((r,i)=>'<p>'+btn(r.q,'el(\'ask\').value=historyLog['+i+'].q;answer()')+'</p>').join('')}
views['Ask data']=()=>{
 const col=measure||colNames()[0],examples=[measure?'Total '+col:'Distinct '+col,measure&&dimension?'Average '+col+' by '+dimension:'Missing '+col,'What changed?'];
 el('app').innerHTML='<section><h2>Ask a question about this dataset</h2><p>Local language rules support totals, averages, counts, distinct values, missing values, min, max and grouping. Use exact column names. “What changed?” follows the overview.</p><form class="actions" onsubmit="event.preventDefault();answer()"><input id="ask" required maxlength="400" aria-label="Question" placeholder="Type your question"><button class="primary">Run analysis →</button></form><div id="examples" class="actions pad"></div><details><summary>Available columns</summary>'+esc(colNames().join(' · '))+'</details></section><div id="reply"></div><section><h2>Recent questions</h2><div id="recent"></div></section>';
 for(let q of examples){let b=document.createElement('button');b.textContent=q;b.onclick=()=>{el('ask').value=q;answer()};el('examples').append(b)}recent()
};
views.Quality=()=>{
 let n=S.cols.length*data.length,missing=Core.sum(S.cols.map(c=>c.missing)),s=1-missing/n,d=1-S.duplicate/data.length;
 el('app').innerHTML='<div class="tiles">'+tile('Health score',pct((s+d)/2),'Mean of completeness and uniqueness')+tile('Missing cells',fmt(missing),fmt(n)+' cells')+tile('Repeated rows',fmt(S.duplicate),'Exact normalized rows')+tile('Blank columns',S.cols.filter(c=>c.type==='empty').length,'No values')+'</div><section><h2>Column checks</h2>'+table(['Column','Type','Unique','Missing','Min','Max','Average'],S.cols.map(c=>[c.name,c.type,c.distinct,c.missing,fmt(c.min),fmt(c.max),fmt(c.average)]))+'</section><section><h2>Review a numerical claim</h2><p>Select a benchmark, enter a reported number and verify the result against its query. Unrelated causal explanations require human review.</p><select id="claimQ" aria-label="Claim">'+opts(jobs.filter(t=>!t.plan.by).map(t=>t.id+' · '+t.question))+'</select><div class="actions pad"><input type="number" step="any" id="claim" placeholder="Reported value">'+btn('Check claim','claimCheck()')+'</div><div id="finding"></div></section>'
};
function claimCheck(){
 const t=jobs.find(t=>el('claimQ').value.startsWith(t.id)),x=el('claim').valueAsNumber,y=t.expected[0][0];el('finding').innerHTML='<p>'+(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=(['missing','count','distinct'].includes(t.plan.op)?0:.01000001)?'Supported by this calculation.':'Unsupported or incomplete. Expected '+fmt(y))+'</p><pre>'+esc(t.sql)+'</pre>'
}
