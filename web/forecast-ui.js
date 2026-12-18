'use strict';
const Outlook=(()=>{
 let key,market,stamp,result;
 const span=rows=>rows[0].day+' – '+rows.at(-1).day;
 function chart(r){
  const a=[...r.test,...r.future],n=r.test.length;
  const lo=Math.min(0,...a.map(x=>Math.min(x.y??Infinity,x.lo)));
  const hi=Math.max(0,...a.map(x=>Math.max(x.y??-Infinity,x.hi)));
  const x=i=>75+i*680/(a.length-1),y=v=>222-192*(v-lo)/(hi-lo||1);
  const path=(p,field)=>p.map((d,i)=>x(i)+','+y(d[field])).join(' ');
  const split=x(n-.5);
  return `<svg viewBox="0 0 800 270" role="img" aria-label="Observed and predicted daily totals through ${r.test.at(-1).day}, then seven future estimates with an error band" class="forecast-chart">
    <rect x="${split}" y="8" width="${780-split}" height="215" rx="6" fill="var(--tint)"/>
    <text x="${(split+780)/2}" y="23" text-anchor="middle" fill="var(--deep)" font-size="12">NEXT 7</text>
    ${[0,1,2,3,4].map(i=>`<path d="M75 ${30+i*48}H774" stroke="var(--edge)" stroke-dasharray="5 4"/><text x="65" y="${35+i*48}" text-anchor="end" fill="var(--dim)" font-size="14">${compact(hi-(hi-lo||1)*i/4)}</text>`).join('')}
    <polygon points="${path(a,'hi')} ${path(a,'lo').split(' ').reverse().join(' ')}" fill="var(--bar)" opacity=".13"/>
    <polyline points="${path(r.test,'y')}" stroke="var(--ink)" stroke-width="2.8" fill="none"/>
    <polyline points="${path(a,'value')}" stroke="var(--bar)" stroke-width="2.8" fill="none" stroke-dasharray="6 4"/>
    ${a.map((row,i)=>`<circle cx="${x(i)}" cy="${y(row.value)}" r="4" fill="var(--bar)"><title>${row.day} · Estimate ${fmt(row.value)} · Observed ${fmt(row.y)}</title></circle>`).join('')}
    ${[0,Math.floor(n/2),n-1,a.length-1].map(i=>`<text x="${x(i)}" y="251" font-size="14" text-anchor="middle" fill="var(--dim)">${a[i].day.slice(5)}</text>`).join('')}
   </svg>`;
 }
 function render(){
  if(unavailable(['Date']))return;
  const measures=numeric().filter(c=>/^(sales|units|revenue|profit|quantity|amount|demand|volume|orders|total)$/i.test(c));
  if(!measures.length){el('app').innerHTML='<section>Choose a dataset with Date and an additive measure such as Sales or Units.</section>';return}
  if(stamp!==version){stamp=version;key=measures.includes('Sales')?'Sales':measures[0];market=''}
  const countries=colNames().includes('Country')?values('Country').map(String).sort():[];
  el('actions').innerHTML=btn('Export backtest','Outlook.download()');
  el('app').innerHTML=`<section class="row fc-controls"><div><h2>How well did the forecasts perform?</h2><small>Three methods · seven days at a time · up to 210 calendar days</small></div>
   <div class="actions"><select aria-label="Forecast measure" id="fc-key" onchange="Outlook.update()">${opts(measures,key)}</select><select id="fc-country" aria-label="Forecast country" onchange="Outlook.update()"><option value="">All markets</option>${opts(countries,market)}</select></div></section>
   <div id="fc-out" aria-live="polite"></div>`;
  update();
 }
 function update(){
  result=null;notice();key=el('fc-key').value;market=el('fc-country').value;
  const box=el('fc-out');
  try{
   const {points,excluded}=Forecast.daily(data,key,market),missing=points.filter(x=>x.missing).length;
   const r=Forecast.run(points),score=r.scores[r.best],recent=points.slice(-7).reduce((s,x)=>s+x.y,0);
   result=r;
   const benchmark=r.scores[0].test.mae;
   const comparison=r.best===0?'Last week’s pattern had the lowest validation error or tied for first.':benchmark?'On the final test, average daily error was '+pct(Math.abs(score.test.mae-benchmark)/benchmark)+(score.test.mae>benchmark?' higher':' lower')+' than repeating last week.':'Last week’s pattern had zero test error.';
   box.innerHTML=`<div class="tiles">${tile('Next 7 · '+key,fmt(r.total),span(r.future))}${tile('Previous 7',fmt(recent),span(points.slice(-7)))}${tile('Daily test error',fmt(score.test.mae),'Mean absolute error')}${tile('Band coverage',pct(r.coverage),r.test.length+' test days')}</div>
   ${missing||excluded?`<div class="info"><b>Check date coverage</b> · ${missing} of ${points.length} days lack records and are treated as zero. ${excluded} invalid lines were excluded across the selected market. A closed day and a missing upload look the same. Verify this assumption before planning.</div>`:''}
   <div class="cols"><section><div class="row"><h2>${esc(key)} by day</h2><span class="tag">${score.name}</span></div>
    <div class="tr-legend"><span>━ Observed</span><span style="color:var(--deep)">┄ Forecast</span><span>Shading · historical error band</span></div>
    ${chart(r)}
    <small>Test period ${span(r.test)}. Estimates use data available through the preceding seven-day block. See daily figures below.</small></section>
    <section class="lead"><span class="tag">Selected on earlier weeks</span><h2>${score.name}</h2>
    <p>${comparison}</p><p>Daily ${esc(key.toLowerCase())} estimates averaged ${fmt(Math.abs(score.test.bias))} ${score.test.bias>=0?'above':'below'} observed totals.</p>
    <small>Each band extends ±${fmt(r.radius)} from the daily estimate, based on the 80th percentile of earlier absolute errors. Coverage can change.</small></section></div>
   <section><h2>Model comparison</h2><p>Selection used ${r.valid.length/7} earlier weeks (${span(r.valid)}). The last ${r.test.length/7} weeks were held back for scoring.</p>
    ${table(['Method','Selection MAE','Test MAE','Test WAPE','Test bias / day'],r.scores.map((x,i)=>[(i===r.best?'✓ ':'')+x.name,fmt(x.valid.mae),fmt(x.test.mae),pct(x.test.wape),fmt(x.test.bias)]))}
    <details class="pad"><summary>How the backtest works</summary><p>Each method predicts a weekday from that same weekday one week ago, or from its mean or median over four prior weeks. Each origin produces seven predictions before observing that week. Afterward the history advances by seven days. The method with the lowest validation mean absolute error (MAE) stays fixed for the final test and future forecast. Ties favor the first listed method.</p><p>Weighted absolute percentage error (WAPE) divides total absolute error by total absolute observed values. A dash means the denominator is zero. Positive bias means overprediction. Bands are descriptive, may extend below zero and carry no coverage guarantee. No holidays, promotions or stockouts are modeled.</p></details>
   </section><section><h2>Next seven days</h2>${table(['Date','Point estimate','Lower band','Upper band'],r.future.map(x=>[x.day,fmt(x.value),fmt(x.lo),fmt(x.hi)]))}
   <details class="pad"><summary>Daily test results</summary>${table(['Through','Date','Observed','Estimate','Error','Missing day'],r.test.map(x=>[x.origin,x.day,fmt(x.y),fmt(x.value),fmt(x.value-x.y),x.missing?'Yes':'No']))}</details></section>`;
  }catch(e){box.innerHTML='<section>'+esc(e.message)+'</section>'}
 }
 function download(){
  if(!result)return notice('Select enough data to produce a forecast.',true);
  const r=result;
  asCSV('forecast-'+version+'.csv',['valid','test','future'].flatMap(split=>r[split].map(d=>({
   version,market:market||'All',measure:key,split,through:d.origin,date:d.day,observed:d.y,zero_filled:d.missing,
   last_week:d.pred[0],mean_4:d.pred[1],median_4:d.pred[2],selected:Forecast.methods[r.best],estimate:d.value,lower:d.lo,upper:d.hi
  }))));
 }
 return {render,update,download};
})();
views['Forecast lab']=Outlook.render;
