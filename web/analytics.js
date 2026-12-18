'use strict';
function unavailable(fields){const missing=fields.filter(f=>!colNames().includes(f));if(missing.length){el('app').innerHTML='<section><h2>Columns needed for this analysis</h2><p>'+esc(missing.join(', '))+'</p>Map your fields in Import or load the included sample. '+btn('Import',"go(\'Import\')")+'</section>';return true}}
function groupBy(items,fn){let m=new Map();for(let x of items){const k=fn(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m}
const values=k=>[...new Set(data.map(r=>r[k]).filter(x=>Core.clean(x)!=null))];
const total=(a,k)=>Core.sum(a.map(r=>Core.number(r[k])||0));
views.Experiments=()=>{
 const groups=S.cols.filter(c=>c.distinct===2).map(x=>x.name);
 el('app').innerHTML='<section><h2>Compare two groups</h2><p>Two-sided Welch test for independent samples. A difference is not evidence of a treatment effect without random assignment.</p>'+(groups.length&&measure?'<div class="three">'+choose('Group','abGroup',groups,'Group')+choose('Outcome','abMetric',numeric(),measure)+choose('Observation','abObs',['Each row',...colNames()],'OrderID')+'</div>'+btn('Calculate difference','safe(experiment)','primary')+'<div id="abResult"></div>':'Choose a dataset with a two-value category and a numeric measure.')+'</section><section><h2>Price sensitivity</h2><p>Log–log slope of daily units sold against average selling price for one product. This observational estimate excludes zero-sale days and may reflect promotions or seasonality.</p><div id="elastic"></div></section>';
 if(el('abGroup'))safe(experiment);
 if(['Product','Price','Date','Units'].every(k=>colNames().includes(k))){
 el('elastic').innerHTML=choose('Product','elasticItem',values('Product').slice(0,1000))+ '<div id="elasticResult"></div>';el('elasticItem').onchange=elastic;elastic()
 }else el('elastic').textContent='Requires Product, Price, Date and Units.'
};
function experiment(){
 const g=el('abGroup').value,k=el('abMetric').value,id=el('abObs').value;
 const rows=data.filter(r=>Core.number(r[k])!=null&&Core.clean(r[g])!=null&&(id==='Each row'||Core.clean(r[id])!=null)),a=[...groupBy(rows,r=>String(r[g]))].sort((a,b)=>a[0].localeCompare(b[0]));
 el('abResult').replaceChildren();
 if(a.length!==2)throw Error('Both groups need valid numbers.');
 if(id!=='Each row'&&[...groupBy(rows,r=>r[id]).values()].some(x=>new Set(x.map(r=>r[g])).size>1))throw Error('An observation belongs to both groups. Choose another unit.');
 const vs=a.map(([,r])=>id==='Each row'?r.map(t=>Number(t[k])):[...groupBy(r,t=>t[id]).values()].map(x=>total(x,k)));
 const v=Core.welch(...vs,jStat);
 el('abResult').innerHTML='<p>Mean difference ('+esc(a[1][0])+' minus '+esc(a[0][0])+') <b>'+fmt(v.diff)+'</b> · 95% interval ['+fmt(v.lo)+', '+fmt(v.hi)+'] · p '+fmt(v.p,6)+'</p>'+table(['Group','Units','Mean of totals'],a.map(([name],i)=>[name,vs[i].length,fmt(Core.mean(vs[i]))]));notice()
}
function elastic(){
 let rows=data.filter(x=>x.Product===el('elasticItem').value&&x.Units>0&&x.Price>0),pairs=[...groupBy(rows,r=>r.Date).values()].map(a=>{let n=total(a,'Units');return [Math.log(Core.sum(a.map(x=>x.Price*x.Units))/n),Math.log(n)]});
 let mx=Core.mean(pairs.map(x=>x[0])),my=Core.mean(pairs.map(x=>x[1])),den=Core.sum(pairs.map(x=>(x[0]-mx)**2));
 el('elasticResult').textContent=pairs.length<5||den<1e-7?'Insufficient days or price variation.':'Estimated elasticity '+fmt(Core.sum(pairs.map(x=>(x[0]-mx)*(x[1]-my)))/den)+' across '+pairs.length+' observed dates.'
}
function scenario(){
 let [price,cost,units,change,eta,stock,lead,safety,extra]=['price','cost','units','priceMove','eta','stock','lead','buffer','extra'].map(k=>el(k).valueAsNumber);
 if(![price,cost,units,change,eta,stock,lead,safety,extra].every(Number.isFinite)||price<=0||Math.min(cost,units,stock,lead,safety,extra)<0||change<=-100||Math.abs(eta)>10||change>1000){el('simResult').textContent='Check values. Use a positive price, a change above −100% and nonnegative costs and quantities.';return}
 const newP=price*(1+change/100),daily=units*Math.pow(newP/price,eta),margin=(newP-cost)*daily*30-extra,base=(price-cost)*units*30;
 el('simResult').innerHTML='<div class="tiles">'+tile('Daily units',fmt(daily),'At the adjusted price')+tile('30-day revenue',fmt(newP*daily*30),'Before expenses')+tile('Contribution',fmt(margin),fmt(margin-base)+' vs baseline')+tile('Order now',fmt(Math.max(0,Math.ceil((lead+safety)*daily-stock))),'Units to reach target')+'</div><p>Replenishment covers lead time plus buffer days, less inventory on hand. No pending shipments, backorders or supplier constraints are included.</p>'
}
views['Store planner']=()=>{
 if(unavailable(['Product','Units','Price','Date']))return;
 el('app').innerHTML='<section><div class="row"><h2>Pricing and replenishment</h2><select id="item" aria-label="Product">'+opts(values('Product').slice(0,1500))+'</select></div><p>Adjust assumptions to see the forecast change. Cost defaults to 60% of price. Stock, lead time and elasticity are editable scenarios.</p><div id="form"></div><div id="simResult"></div></section><section><h2>Frequently bought together</h2><p>Top 60 products by order count, at least three shared orders. Confidence is the share of orders containing A that also contain B. Lift above 1 indicates positive association.</p><div id="pairs"></div></section>';
 el('item').onchange=product;product();
 if(colNames().includes('OrderID')){
 const pairs=Core.baskets(data);
 el('pairs').innerHTML=(pairs.length?'<p>Try displaying <b>'+esc(pairs[0][1])+'</b> alongside '+esc(pairs[0][0])+'. Test incremental sales before rolling out.</p>':'')+table(['A','B','Orders','Support','Confidence','Lift'],pairs.slice(0,50).map(([a,b,n,s,c,l])=>[a,b,n,pct(s),pct(c),fmt(l)]))
 }else el('pairs').textContent='Include OrderID to identify baskets.'
};
function product(){
 let rows=data.filter(x=>String(x.Product)===el('item').value&&x.Units>0&&x.Price>0),days=values('Date').map(d=>Date.parse(d)).filter(Number.isFinite),n=total(rows,'Units');
 if(!days.length||!n){el('form').textContent='Provide valid dates, positive units and prices.';el('simResult').replaceChildren();return}
 let u=n/(1+(Math.max(...days)-Math.min(...days))/86400000),p=Core.sum(rows.map(r=>r.Units*r.Price))/n;
 let inputs=[['Price','price',p.toFixed(2)],['Cost per unit','cost',(.6*p).toFixed(2)],['Units per calendar day','units',u.toFixed(3)],['Price change %','priceMove',5],['Assumed elasticity','eta',-1.2],['Units on hand','stock',10],['Lead days','lead',7],['Buffer days','buffer',3],['Extra 30-day costs','extra',0]];
 el('form').innerHTML='<div class="three">'+inputs.map(([n,k,v])=>field(n,k,'number',v)).join('')+'</div>';el('form').oninput=scenario;scenario()
}
function clv(){
 let margin=el('margin').valueAsNumber/100,ret=el('retain').valueAsNumber/100,rate=el('discount').valueAsNumber/100;
 if(![margin,ret,rate].every(Number.isFinite)||Math.min(margin,ret,rate)<0||Math.max(margin,ret)>1||rate>1){el('buyers').textContent='Use rates from 0 to 100%.';return}
 let periods=Array.from({length:36},(_,i)=>Math.pow(ret,i+1)/Math.pow(1+rate,(i+1)/12)),mo=Math.max(1,new Set(data.map(r=>String(r.Date).slice(0,7))).size);
 let actual=colNames().includes('Profit');
 let a=[...groupBy(data.filter(x=>x.Buyer!=null),r=>r.Buyer)].map(([k,r])=>{let sales=total(r,'Sales'),profit=actual?total(r,'Profit'):sales*margin;return [k,sales,profit,profit/mo*Core.sum(periods)]}).sort((a,b)=>b[3]-a[3]);
 el('buyers').innerHTML='<p>'+fmt(a.length)+' buyers · '+mo+' observed months. '+(actual?'Uses recorded Profit. The margin control is ignored.':'Profit uses the assumed margin.')+' Future contribution uses the monthly average across the dataset window and constant retention. No acquisition costs are deducted.</p>'+table(['Buyer','Sales','Contribution','36-month discounted estimate'],a.slice(0,100).map(([k,...r])=>[k,...r.map(x=>fmt(x))]))
}
views.Customers=async()=>{
 el('app').innerHTML='<section><h2>Customer value scenario</h2><p>Estimate 36 months of future contribution. Change the assumptions to see how sensitive the estimate is to retention and discounting.</p><div id="assume" class="three">'+field('Margin %','margin','number',30)+field('Monthly retention %','retain','number',90)+field('Annual discount %','discount','number',10)+'</div><div id="buyers"></div></section><section><div class="row"><h2>Why this spending forecast?</h2><span class="tag">Tree SHAP · fixed example</span></div><div id="shap"></div></section>';
 if(['Buyer','Date','Sales'].every(x=>colNames().includes(x))){clv();el('assume').oninput=clv}else el('buyers').textContent='Requires Buyer, Date and Sales.'
 let exp=await fetch('explain.json').then(r=>r.json());if(!el('shap'))return;
 el('shap').innerHTML='<p>'+esc(exp.label)+' · '+fmt(exp.n)+' training buyers. These examples come from the included model and stay fixed when you upload a new file.</p><select id="exBuyer" aria-label="Example buyer">'+opts(exp.pred.map((_,i)=>'Example '+(i+1)))+'</select><div class="pad" id="attrib"></div>';
 (el('exBuyer').onchange=()=>{let i=el('exBuyer').selectedIndex;el('attrib').innerHTML='<p>Base '+fmt(exp.base)+' → predicted '+fmt(exp.pred[i])+'. Contributions add to the prediction, subject to rounding. They describe model behavior, not causal effects.</p>'+bars(exp.features.map((x,j)=>[x,exp.values[i][j]]))})()
};
views.Geography=async()=>{
 if(unavailable(['Country'])||!measure)return;
 let a=S.run({op:'sum',column:measure,by:'Country'}).values.filter(r=>r[1]!=null);
 let paths=await fetch('world.json').then(r=>r.json());if(current!=='Geography')return;
 const aliases={'USA':'United States of America','United States':'United States of America','UK':'United Kingdom','EIRE':'Ireland'};
 let vals=new Map();for(let [k,v] of a){let n=aliases[k]||k;vals.set(n,(vals.get(n)||0)+v)}
 let max=Math.max(1,...a.map(r=>Math.abs(r[1])));
 el('app').innerHTML='<section><div class="row"><h2>'+esc(measure)+' by country</h2><span id="geoName" class="tag">Choose a country</span></div><svg class="map wide" viewBox="0 0 960 455" aria-label="Country totals">'+paths.map(([k,path],i)=>'<path data-i="'+i+'" d="'+path+'" fill="'+(vals.has(k)?vals.get(k)>=0?'#078471':'#c76d46':'#b1beb9')+'" opacity="'+(vals.has(k)?.32+.68*Math.sqrt(Math.abs(vals.get(k))/max):.32)+'" stroke="white" stroke-width=".45"><title>'+esc(k)+' · '+fmt(vals.get(k))+'</title></path>').join('')+'</svg><p>Teal shows positive totals, orange shows negative totals. Darker colors indicate larger magnitudes. Unmatched regions remain in the table.</p>'+table(['Country',measure],a.map(([k,v])=>[k,fmt(v)]))+'</section>';
 for(let p of document.querySelectorAll('.map path'))p.onclick=p.onmouseenter=()=>{let n=paths[+p.dataset.i][0];el('geoName').textContent=n+' · '+fmt(vals.get(n))}
};
