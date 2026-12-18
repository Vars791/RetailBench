'use strict';
const Drivers=(()=>{
 const names=['Unit volume','Realized price','Only in current','Only in prior'];
 const signed=v=>(v>0?'+':'')+fmt(v);
 let result,filter,selectedVersion;
 function render(){
  if(unavailable(['Date','Product','Units','Sales']))return;
  const dates=[...new Set(data.map(r=>Bridge.date(r.Date)).filter(x=>x!==null))].sort((a,b)=>a-b);
  if(!dates.length){el('app').innerHTML='<section>Use ISO dates such as 2025-01-31.</section>';return}
  const countries=colNames().includes('Country')?values('Country').map(String).sort():[];
  const iso=t=>new Date(t).toISOString().slice(0,10);
  if(selectedVersion!==version){
   selectedVersion=version;filter={country:'',n:dates.at(-1)-dates[0]>=55*86400000?28:7,end:iso(dates.at(-1))};
  }
  el('actions').innerHTML=btn('Export breakdown','Drivers.download()');
  el('app').innerHTML=`<section class="rb-top"><div class="actions">
   <div><label for="dr-n">Compare periods</label><select id="dr-n">${[7,14,28,30,90].map(n=>`<option value="${n}" ${n===filter.n?'selected':''}>${n} days vs prior ${n}</option>`).join('')}</select></div>
   <div><label for="dr-end">Through</label><input type="date" id="dr-end" value="${filter.end}" min="${iso(dates[0])}" max="${iso(dates.at(-1))}"></div>
   <div><label for="dr-where">Market</label><select id="dr-where"><option value="">All markets</option>${opts(countries,filter.country)}</select></div>
   ${btn('Apply filters','Drivers.apply()','primary')}</div></section><div id="dr-results" aria-live="polite"></div>`;
  for(const field of ['dr-end','dr-where','dr-n'])el(field).onchange=apply;
  apply();
 }
 function apply(){
  result=null;
  const root=el('dr-results');root.replaceChildren();notice();
  const end=el('dr-end');
  if(!end.value||!end.checkValidity()){end.reportValidity();return}
  filter={n:+el('dr-n').value,country:el('dr-where').value,end:end.value};
  try{result=Bridge.calculate(data,filter.end,filter.n,filter.country)}catch(e){notice(e.message,true);return}
  const {totals,periods,delta,effects,items,days,excluded,invalidDates,used}=result;
  const coverage=`<p class="hint">${fmt(used)} eligible lines · ${fmt(excluded)} excluded within these windows · ${fmt(invalidDates)} invalid dates in selected market. ${esc(currency)}</p>`;
  if(!days[0]||!days[1]){
   root.innerHTML='<section><h2>One period has no eligible sales.</h2><p>'+periods.join(' vs ')+'. Try a different end date, market or shorter window.</p>'+coverage+'</section>';return;
  }
  const max=Math.max(...effects.map(Math.abs),0.000001);
  const plot=effects.map((v,i)=>`<div class="rb-diverge"><span>${names[i]}</span><div><i style="width:${Math.abs(v)/max*50}%;${v<0?'right:50%;background:#df8a60':'left:50%'}"></i></div><b>${signed(v)}</b></div>`).join('');
  root.innerHTML=`
   <div class="tiles">${tile('Prior sales',fmt(totals[0]),periods[0])}${tile('Current sales',fmt(totals[1]),periods[1])}${tile('Net change',signed(delta),totals[0]?pct(delta/totals[0]):'Zero prior sales')}${tile('Days with sales',days.join(' → '),'Of '+filter.n+' calendar days each')}</div>
   ${days.some(v=>v<filter.n)?'<p class="info">Some days have no eligible transactions. Missing data and zero sales look the same. Check coverage before making a decision.</p>':''}
   <div class="rb-grid"><section><div class="row"><h2>What changed?</h2><span class="tag">Reconciled</span></div><p>Each bar shows a contribution to the change in sales.</p>${plot}
   <details class="pad"><summary>Calculation and exclusions</summary><p>For each product in both periods, volume equals the change in units times prior revenue per unit. Price equals the change in revenue per unit times current units. The full sales of products seen in only one period are added or subtracted separately.</p><p>Only named products with positive units and nonnegative sales qualify. Refund lines are excluded. Calendar windows include their end dates. Product names are treated as identifiers. Realized prices can reflect discounts and mix. These are accounting effects, not proof of causality.</p></details>${coverage}</section>
   <section class="lead"><span class="tag">Largest absolute movement</span><h2>${esc(items[0].name)}</h2>
   <div class="big">${signed(items[0].delta)}</div><p>${fmt(items[0].u)} → ${fmt(items[0].v)} units sold. ${items[0].u&&items[0].v?'Revenue per unit moved from '+fmt(items[0].priceA)+' to '+fmt(items[0].priceB)+'.':'Only one period had purchases. Verify availability and product naming.'}</p>
   <p>Check inventory, discounts and coverage before changing prices.</p>${btn('Explore store scenarios',"go('Store planner')")}</section></div>
   <section><div class="row"><h2>Product contributions</h2><input type="search" aria-label="Filter products" placeholder="Find a product" id="dr-search" oninput="Drivers.list()"></div><div id="dr-table"></div></section>`;
  list();
 }
 function list(){
  const q=el('dr-search').value.toLowerCase(),items=result.items.filter(x=>x.name.toLowerCase().includes(q));
  el('dr-table').innerHTML='<p>Showing '+Math.min(items.length,100)+' of '+items.length+' matching products by absolute change. The export includes all products in the selected market.</p>'+table(['Product','Prior','Current','Change',...names],items.slice(0,100).map(r=>[r.name,fmt(r.a),fmt(r.b),signed(r.delta),...r.parts.map(signed)]));
 }
 function download(){
  if(!result||result.days.includes(0))return notice('Choose two periods with sales.',true);
  asCSV('sales-drivers-'+version+'.csv',result.items.map(r=>({version,market:filter.country||'All',prior:result.periods[0],current:result.periods[1],prior_days:result.days[0],current_days:result.days[1],product:r.name,prior_units:r.u,current_units:r.v,prior_sales:r.a,current_sales:r.b,change:r.delta,volume:r.parts[0],price:r.parts[1],current_only:r.parts[2],prior_only:r.parts[3]})));
 }
 return {render,apply,list,download};
})();
views['Sales drivers']=Drivers.render;
const baseOverview=views.Overview;
views.Overview=()=>{
 baseOverview();
 el('app').insertAdjacentHTML('afterbegin',`<section class="rb-feature"><div><small>RETAILBENCH 5.0 &nbsp; / &nbsp; DECISION LAB</small><h2>Would you trust a query that passed once?</h2><p>Test six retail decisions against changing data. ${Lab.score()} of 6 solved.</p></div>
 <div class="actions">${btn('Start practice →',"go('Decision lab')")}${btn('Explore sales drivers',"go('Sales drivers')")}</div></section>`);
};
