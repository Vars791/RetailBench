'use strict';
const Auto=(()=>{
 let state,selection,profile,groups=[];
 const format=v=>fmt(v,4);
 function picker(id,label,fields,selected,empty){
  return `<div><label for="${id}">${label}</label><select id="${id}" onchange="Auto.update()">${empty?'<option value="-1">'+empty+'</option>':''}${fields.map(f=>`<option value="${f.i}" ${selected===f.i?'selected':''}>${esc(f.name)}</option>`).join('')}</select></div>`;
 }
 function render(){
  if(state!==S){
   state=S;profile=Explore.analyze(S);selection={...profile.preferred,op:profile.preferred.measure<0?'Count':'Mean'};
  }
  const fields=profile.fields,metrics=fields.filter(x=>x.type==='numeric'),dates=fields.filter(x=>x.type==='date');
  const missing=Core.sum(fields.map(x=>x.missing)),percent=1-missing/(fields.length*S.rows.length);
  el('actions').innerHTML=btn('Column profile CSV','Auto.exportProfile()')+btn('Save report','Auto.report()','primary');
  el('app').innerHTML=`<section class="inspect-head"><div class="row"><div><span class="tag">Active table</span><h2>${esc(source)}</h2></div><div class="actions">${btn('Analyze another file',"go('Import')")}${btn('Ask data',"go('Ask data')")}${btn('Ask AI',"go('RetailBench AI')","primary")}</div></div>
   ${S.notes?.length?'<p>'+esc(S.notes.join(' '))+'</p>':''}
   <div class="inspect-controls">
    ${picker('ins-m','Measure',metrics,selection.measure,'Row count')}
    <div><label for="ins-op">Calculation</label><select id="ins-op" onchange="Auto.update()">${opts(['Mean','Sum','Count'],selection.op)}</select></div>
    ${picker('ins-group','Compare by',fields.filter(x=>x.type!=='empty'),selection.by,'No grouping')}
    ${dates.length?picker('ins-date','Timeline',dates,selection.date,'No timeline'):''}
   </div><small>Count includes every row. Mean and sum use nonblank numeric values. Select another field to explore it.</small></section>
   <div id="ins-report"><div class="tiles">${tile('Rows',fmt(data.length),fields.length+' columns')}${tile('Complete cells',pct(percent),fmt(missing)+(missing===1?' blank':' blanks'))}${tile('Repeated rows',fmt(S.duplicate),'After type detection')}${tile('Measures',fields.filter(x=>x.role==='Number').length,dates.length+(dates.length===1?' ISO date column':' ISO date columns'))}</div>
   <div id="ins-output" aria-live="polite"></div>
   <section><h2>Column profile</h2><p>Field roles are inferred. ID-like headers are excluded from automatic averages. Review labels before interpreting results.</p>
   ${table(['Column','Suggested role','SQL input','Distinct','Missing','Missing %','Min','Mean','Max'],fields.map(f=>[f.name,f.role,f.type,fmt(f.distinct),fmt(f.missing),pct(f.missing/data.length),format(f.min),format(f.average),format(f.max)]))}</section></div>
   <section><h2>Data preview</h2><p>First ${Math.min(10,data.length)} rows after import.</p>${table(colNames(),S.rows.slice(0,10))}</section>`;
  update();
 }
 function update(){
  const m=+el('ins-m').value,g=+el('ins-group').value,d=el('ins-date')?+el('ins-date').value:-1,opField=el('ins-op');
  if(m<0)opField.value='Count';
  else if(selection.measure<0)opField.value='Mean';
  opField.disabled=m<0;
  const op=opField.value;
  selection={measure:m,by:g,date:d,op};
  const fields=profile.fields,col=fields[m],group=fields[g],label=op==='Count'?'Row count':op+' of '+col.name;
  const a=m<0?null:profile.stats(m);
  groups=g<0?[]:Explore.aggregate(S.rows,g,m,op);
  const top=groups.filter(x=>x.value!=null).slice(0,8),key=v=>v==null?'(Missing)':String(v);
  const daily=profile.daily(m,d,op),links=m<0?[]:profile.links(m);
  const findings=[];
  if(a) findings.push('The median for “'+col.name+'” is '+format(a.median)+' across '+fmt(a.n)+(a.n===1?' recorded value. ':' recorded values. ')+(a.outliers==null?'At least four values are needed for the outlier check.':a.outliers===0?'No potential outliers were flagged.':fmt(a.outliers)+(a.outliers===1?' value falls':' values fall')+' outside the IQR limits.'));
  if(top.length){
   const lead=top[0],name=key(lead.key),n=op==='Count'?lead.rows:lead.n;
   const used=fmt(n)+(n===1?' row':' rows');
   if(top.length===1)findings.push('Only one group has a result. It includes '+used+'.');
   else if(top[1]?.value===lead.value)findings.push('The top groups are tied at '+format(lead.value)+'.');
   else if(op==='Count')findings.push('“'+name+'” is the largest group with '+used+'.');
   else findings.push('“'+name+'” ranks first at '+format(lead.value)+' based on '+used+'.'+(n===1?' A single row may be unrepresentative.':''));
  }
  const gap=fields.reduce((a,b)=>a.missing>=b.missing?a:b);
  if(gap.missing)findings.push('“'+gap.name+'” is missing in '+pct(gap.missing/data.length)+' of rows. Check these gaps before comparing groups.');
  if(!findings.length)findings.push('This table has '+fmt(data.length)+' rows. Select a field above to compare record counts.');
  let body=`<section class="lead ins-summary"><span class="tag">What stands out</span><h2>${esc(label)}${group?' by '+esc(group.name):''}</h2>${findings.map(x=>'<p>'+esc(x)+'</p>').join('')}</section>`;
  if(group||a)body+='<section id="pie-block"></section>';
  const parts=[];
  if(a){
   const max=Math.max(...a.bins);
   const bins=a.bins.map((n,i)=>{
    const start=format(a.min+i*a.width),end=format(a.min+(i+1)*a.width);
    const tip=start+' to '+end+' · '+fmt(n)+' rows';
    return `<div title="${tip}" aria-label="${tip}"><small>${compact(n)}</small><i style="height:${Math.max(1,100*n/max)}px"></i></div>`;
   }).join('');
   parts.push(`<section><h2>${esc(col.name)} distribution</h2><div class="ins-hist">${bins}</div>
    <div class="row"><small>${format(a.min)}</small><small>${format(a.max)}</small></div>
    ${table(['Mean','Median','Std. dev.','Q1','Q3'],[[a.avg,a.median,a.sd,a.q1,a.q3].map(format)])}
    <p class="hint">Equal-width bins and sample standard deviation. ${a.outliers==null?'':('Potential outliers fall below '+format(a.low)+' or above '+format(a.high)+' using 1.5 × IQR. All values are retained.')}</p></section>`);
  }
  if(group){
   parts.push(`<section><div class="row"><h2>${esc(label)} by ${esc(group.name)}</h2>${btn('Groups CSV','Auto.exportGroups()')}</div><p>Top ${top.length} of ${fmt(groups.length)} groups, including missing labels.</p>${bars(top.map(v=>[key(v.key),v.value]),format)}<details><summary>Contributing rows</summary>${table([group.name,label,'Used','Total rows'],top.map(x=>[key(x.key),format(x.value),op==='Count'?x.rows:x.n,x.rows]))}</details></section>`);
  }
  if(parts.length)body+=(parts.length===2?'<div class="two">':'<div>')+parts.join('')+'</div>';
  if(daily.length>1)body+=`<section><h2>Daily ${esc(label.toLowerCase())} · ${esc(fields[d].name)}</h2>${plot(daily)}<small>Up to 365 observed dates. Blank dates are excluded. Gaps are not filled.</small></section>`;
  if(links.length)body+=`<section><h2>Relationships with ${esc(col.name)}</h2><p>Pearson correlation using rows where both values exist. At least three pairs and variation in both fields are required. An association alone cannot establish cause.</p>${table(['Other measure','Correlation','Paired rows'],links.slice(0,8).map(x=>[x.name,fmt(x.relation.r,3),fmt(x.relation.n)]))}</section>`;
  el('ins-output').innerHTML=body;
  if(group||a)PieView.embed(groups,m,g,op,a);
 }
 function exportProfile(){asCSV('profile-'+version+'.csv',profile.fields.map(({i,...col})=>({...col,rows:data.length,missing_pct:col.missing*100/data.length})))}
 function exportGroups(){asCSV('groups-'+version+'.csv',groups.map(x=>({group:colNames()[selection.by],label:x.key,measure:colNames()[selection.measure]||'Rows',operation:selection.op,value:x.value,used:selection.op==='Count'?x.rows:x.n,rows:x.rows})))}
 function report(){
  const copy=el('ins-report').cloneNode(true);
  PieView.clean(copy);
  copy.querySelectorAll('button').forEach(b=>b.remove());
  copy.querySelectorAll('details').forEach(d=>d.open=true);
  const css=Array.from(document.styleSheets).map(sheet=>{try{return Array.from(sheet.cssRules).map(r=>r.cssText).join('\n')}catch{return ''}}).join('\n');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Data analysis</title><style>${css}body{max-width:1240px;margin:auto;padding:3%}.scroll{max-height:none}td{white-space:normal;overflow-wrap:anywhere}</style></head><body><h1>${esc(source)}</h1><p>RetailBench · ${version} · ${new Date().toISOString().slice(0,10)}</p><p>${esc((S.notes||[]).join(' '))}</p>${copy.innerHTML}</body></html>`;
  saveFile('analysis-'+version+'.html',html,'text/html;charset=utf-8');
 }
 return {render,update,report,exportProfile,exportGroups,clear(){state=profile=null;groups=[]}};
})();
views['Auto analysis']=Auto.render;
