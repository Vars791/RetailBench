'use strict';
const PieView=(()=>{
 let chart,settings,standalone,choice=null,pinned=-1;
 const num=v=>v!==0&&Math.abs(v)<.0001?v.toExponential(2):fmt(v,4);
 const optsFor=(a,value)=>a.map(([n,label])=>`<option value="${n}" ${value===n?'selected':''}>${esc(label)}</option>`).join('');
 function controls(){
  const {m,mode,hole,limit}=settings;
  const options=[['rows','Row count']];
  if(m>=0)options.push(['sum','Sum of '+S.cols[m].name]);
  return `<div class="pie-tools" data-interactive>
   ${standalone||m<0?'':`<div><label for="pie-mode">Slice size</label><select id="pie-mode" onchange="PieView.change()">${optsFor(options,mode)}</select></div>`}
   <div><label for="pie-max">Max slices</label><select id="pie-max" onchange="PieView.change()">${optsFor([4,7,10].map(n=>[n,n]),limit)}</select></div>
   <div class="switch pie-switch"><button aria-pressed="${!hole}" onclick="PieView.style(false)">Pie</button><button aria-pressed="${hole}" onclick="PieView.style(true)">Donut</button></div></div>`;
 }
 function chartSVG(r,hole){
  const shapes=r.items.map((p,i)=>{
   const label=p.name+' · '+num(p.value)+' · '+Pie.percent(p.share);
   const [x,y]=Pie.point((p.start+p.end)/2,hole?121:103);
   return `<g data-part="${i}" class="pc-piece"><title>${esc(label)}</title>
    <path fill-rule="evenodd" fill="${p.color}" d="${Pie.shape(p,hole)}"/>
    ${p.share>=.068?`<text x="${x}" y="${y+4.5}" font-size="13" fill="${p.text}">${esc(Pie.percent(p.share))}</text>`:''}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="pc-plot" viewBox="0 0 340 340" role="img" aria-label="${esc(r.title)}" text-anchor="middle">${shapes}
   ${hole?`<text x="170" y="161" class="pc-total-label">TOTAL</text><text x="170" y="193" class="pc-total">${esc(compact(r.total))}</text>`:''}</svg>`;
 }
 function draw(){
  const {groups,mode,limit,m,by,hole}=settings;
  const host=el('pie-block');
  if(!host)return;
  pinned=-1;
  chart=Pie.parts(groups,mode,limit);
  if(!chart){host.innerHTML='<p>Select a column with data to show shares.</p>';return}
  const r=chart;
  r.title=(r.mode==='rows'?'Row count':'Total '+S.cols[m].name)+' by '+by;
  r.hole=hole;
  const notes=[];
  if(r.reason)notes.push(r.reason+' Showing row counts instead.');
  if(r.mode==='sum'&&r.blanks)notes.push(fmt(r.blanks)+' blank measure values excluded.');
  if(r.omitted)notes.push(fmt(r.omitted)+' groups with zero or missing totals have no slice.');
  const other=r.items.find(p=>p.other);
  if(other)notes.push('Other combines the '+fmt(other.other)+' smallest groups.');
  if(r.items.length===1)notes.push('Only one group contributes to this total.');
  r.note=notes.join(' ');
  const rows=r.items.map((p,i)=>`<div class="pc-row" data-part="${i}" role="button" tabindex="0" aria-pressed="false" title="${esc(p.name)}">
    <span class="pc-key" style="background:${p.color}"></span><span class="pc-name">${esc(p.name)}</span><span>${num(p.value)}</span><b>${esc(Pie.percent(p.share))}</b></div>`).join('');
  host.innerHTML=`<div class="row pc-header"><div><small class="tag">Share of total</small><h2>${esc(r.title)}</h2></div>${controls()}</div>
   ${r.note?'<p class="hint">'+esc(r.note)+'</p>':''}
   <div class="pc-main"><div class="pc-chart">${chartSVG(r,hole)}</div>
   <div class="pc-right"><div class="pc-head"><span>Category</span><span>Value</span><span>Share</span></div>${rows}
   <div class="pc-sum"><span>Total</span><b>${num(r.total)}</b><b>100%</b></div></div></div>
   <div class="row pc-footer" data-interactive><span id="pie-readout" role="status"></span><div class="actions">${btn('Slices CSV','PieView.csv()')}${btn('Download PNG','PieView.png()','primary')}</div></div>`;
  host.querySelectorAll('[data-part]').forEach(node=>{
   const i=Number(node.dataset.part);
   node.onmouseenter=()=>highlight(i);
   node.onmouseleave=()=>highlight(pinned);
   node.onfocus=()=>highlight(i);
   node.onblur=()=>highlight(pinned);
   node.onclick=()=>{pinned=pinned===i?-1:i;highlight(pinned)};
   node.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click()}
    if(e.key==='Escape'){pinned=-1;highlight(-1)}
   };
  });
  highlight(-1);
 }
 function highlight(i){
  const item=chart.items[i];
  el('pie-block').querySelectorAll('[data-part]').forEach(node=>{
   const index=Number(node.dataset.part);
   node.classList.toggle('pc-muted',!!item&&i!==index);
   node.classList.toggle('pc-on',i===index);
   if(node.hasAttribute('role'))node.setAttribute('aria-pressed',String(index===pinned));
  });
  el('pie-readout').textContent=item?item.name+' · '+num(item.value)+' ('+Pie.percent(item.share)+')':'Select a slice or category to highlight it.';
 }
 function change(){
  settings.mode=el('pie-mode')?.value??settings.mode;settings.limit=+el('pie-max').value;
  if(standalone){choice.mode=settings.mode;choice.limit=settings.limit}
  draw();
 }
 function style(hole){settings.hole=hole;if(standalone)choice.hole=hole;draw()}
 function embed(groups,m,g,op,stats){
  standalone=false;
  const by=g>=0?S.cols[g].name:m>=0?S.cols[m].name+' range':'';
  if(g<0&&stats){
   // Use the same bins as the distribution, joining adjacent bins for a compact chart.
   const next=[],step=Math.ceil(stats.bins.length/5);
   for(let i=0;i<stats.bins.length;i+=step){
    const rows=Core.sum(stats.bins.slice(i,i+step));
    if(!rows)continue;
    const low=stats.min+i*stats.width,end=i+step>=stats.bins.length;
    const high=end?stats.max:low+step*stats.width;
    next.push({key:low===high?num(low):num(low)+(end?' – ':' to < ')+num(high),rows,n:rows,sum:rows});
   }
   groups=next;m=-1;
  }
  if(!groups.length)return;
  settings={groups,by,m,mode:m>=0&&op==='Sum'?'sum':'rows',limit:7,hole:false};
  draw();
 }
 function render(){
  standalone=true;
  const cols=Explore.roles(S),available=cols.filter(c=>c.type!=='empty');
  if(!available.length){el('app').innerHTML='<section>No populated columns. Load a table with at least one nonblank field.</section>';return}
  if(!choice||choice.version!==version){
   const best=Explore.defaults(cols,S.rows.length);
   const preferred=cols.find(c=>c.role==='Number'&&/^(sales|revenue|amount|total)$/i.test(c.name))?.i??best.measure;
   const m=preferred>=0&&/^(sales|units|revenue|amount|quantity|total)$/i.test(cols[preferred].name)?preferred:-1;
   choice={version,g:best.by>=0?best.by:available[0].i,m,mode:m>=0?'sum':'rows',hole:false,limit:7};
  }
  const fields=available.map(c=>[c.i,c.name]),numbers=cols.filter(c=>c.type==='numeric').map(c=>[c.i,'Sum of '+c.name]);
  el('actions').innerHTML=btn('Analyze another file',"go('Import')",'primary');
  el('app').innerHTML=`<section class="pc-filters"><div class="pie-tools">
    <div><label for="pie-cat">Category</label><select id="pie-cat" onchange="PieView.redraw(false)">${optsFor(fields,choice.g)}</select></div>
    ${numbers.length?`<div><label for="pie-field">Slice size</label><select id="pie-field" onchange="PieView.redraw(true)">${optsFor([[-1,'Row count'],...numbers],choice.m)}</select></div>`:''}
    <div class="pc-context"><b>${fmt(S.rows.length)} rows</b><small>${esc(source)}</small></div>
   </div></section><section id="pie-block"></section>
   <section><div class="row"><h2>All categories</h2>${btn('Full CSV','PieView.all()')}</div><div id="pie-data"></div></section>`;
  redraw(false);
 }
 function redraw(replaceMode){
  choice.g=+el('pie-cat').value;choice.m=el('pie-field')?+el('pie-field').value:-1;
  if(replaceMode)choice.mode=choice.m<0?'rows':'sum';
  const {g,m}=choice,groups=Explore.aggregate(S.rows,g,m,m<0?'Count':'Sum');
  settings={...choice,groups,by:S.cols[g].name};
  draw();
  el('pie-data').innerHTML='<p>First '+Math.min(groups.length,100)+' of '+fmt(groups.length)+' groups. The CSV includes every group before combining small slices.</p>'+
   table([settings.by,'Rows',...(m>=0?['Sum of '+S.cols[m].name,'Missing values']:[])],groups.slice(0,100).map(x=>[x.key??'(Missing)',fmt(x.rows),...(m>=0?[num(x.value),x.rows-x.n]:[])]));
 }
 function csv(){
  asCSV('slices-'+version+'.csv',chart.items.map(p=>({chart:chart.title,category:p.name,value:p.value,share_percent:p.share*100,total:chart.total,groups:p.other||1,rows:p.rows})));
 }
 function all(){
  asCSV('all-categories-'+version+'.csv',settings.groups.map(x=>({category:settings.by,label:x.key,rows:x.rows,measure:settings.m>=0?S.cols[settings.m].name:'Rows',value:x.value,missing:x.rows-x.n})));
 }
 function png(){
  const r=chart,canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.width=2160;canvas.height=1360;c.scale(2,2);
  c.fillStyle='#ffffff';c.fillRect(0,0,1080,680);
  function text(str,x,y,size,color='#17383a',weight=500,align='left',max=970){
   c.font=weight+' '+size+'px system-ui, sans-serif';c.fillStyle=color;c.textAlign=align;
   c.fillText(String(str),x,y,max);
  }
  text('RETAILBENCH   /   SHARE OF TOTAL',45,48,14,'#087865',700);
  text(r.title,45,92,30,'#112e31',700);
  c.save();c.translate(36,142);c.scale(1.29,1.29);
  for(const p of r.items){
   const path=new Path2D(Pie.shape(p,r.hole));
   c.fillStyle=p.color;c.fill(path,'evenodd');c.strokeStyle='#ffffff';c.lineWidth=1.5;c.stroke(path);
   if(p.share>=.068){
    const [x,y]=Pie.point((p.start+p.end)/2,r.hole?121:103);
    text(Pie.percent(p.share),x,y+4,12,p.text,700,'center');
   }
  }
  if(r.hole){text('TOTAL',170,159,12,'#496564',600,'center');text(compact(r.total),170,186,20,'#183d39',700,'center',137)}
  c.restore();
  const start=362-(r.items.length-1)*20;
  for(const [i,p] of r.items.entries()){
   const y=start+i*40;c.fillStyle=p.color;c.fillRect(516,y-13,15,15);
   text(p.name,544,y,16,'#17383a',600,'left',262);
   text(num(p.value),936,y,16,'#496564',500,'right',115);
   text(Pie.percent(p.share),1034,y,16,'#17383a',700,'right',86);
  }
  text('Total   '+num(r.total),516,start+r.items.length*40+7,18,'#087865',700);
  text(r.note||'Shares are rounded for display.',45,645,14,'#496564');
  canvas.toBlob(blob=>{if(blob)saveFile('pie-chart-'+version+'.png',blob,'image/png');else notice('Chart export failed.',true)},'image/png');
 }
 function clean(copy){
  copy.querySelectorAll('[data-interactive]').forEach(n=>n.remove());
  copy.querySelectorAll('[data-part]').forEach(n=>{
   n.classList.remove('pc-muted','pc-on');
   for(const a of ['role','tabindex','aria-pressed','data-part'])n.removeAttribute(a);
  });
 }
 return {render,redraw,embed,change,style,png,csv,all,clean,clear(){settings=chart=choice=null}};
})();
views['Pie charts']=PieView.render;
