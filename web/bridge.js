'use strict';
const Bridge=(()=>{
 const day=86400000;
 function date(v){
  const s=String(v).slice(0,10),t=Date.parse(s);
  return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t:null;
 }
 function calculate(rows,end,n,country=''){
  const last=date(end);
  if(last===null||![7,14,28,30,90].includes(n))throw Error('Choose a valid end date and window.');
  const start=last-(2*n-1)*day,mid=last-(n-1)*day;
  const seen=[new Set(),new Set()],map=new Map(),totals=[0,0];
  let excluded=0,invalidDates=0,used=0;
  const num=x=>x==null||String(x).trim()===''?NaN:Number(x);
  for(const r of rows){
   if(country&&String(r.Country)!==country)continue;
   const d=date(r.Date);
   if(d===null){invalidDates++;continue}
   if(d<start||d>last)continue;
   const i=d<mid?0:1,k=String(r.Product??'').trim(),u=num(r.Units),s=num(r.Sales);
   if(!k||!Number.isFinite(s)||!Number.isFinite(u)||u<=0||s<0){excluded++;continue}
   used++;seen[i].add(d);totals[i]+=s;
   if(!map.has(k))map.set(k,[[0,0],[0,0]]);
   const v=map.get(k)[i];v[0]+=u;v[1]+=s;
  }
  const effects=[0,0,0,0];
  const items=[...map].map(([name,[[u,a],[v,b]]])=>{
   const priceA=u?a/u:null,priceB=v?b/v:null;
   const parts=u&&v?[(v-u)*priceA,v*(priceB-priceA),0,0]:[0,0,!u?b:0,!v?-a:0];
   parts.forEach((x,i)=>effects[i]+=x);
   return {name,a,b,u,v,priceA,priceB,parts,delta:b-a};
  }).sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta)||x.name.localeCompare(y.name));
  const delta=totals[1]-totals[0],residual=delta-effects.reduce((a,b)=>a+b,0);
  if(!Number.isFinite(residual)||Math.abs(residual)>.005)throw Error('Totals do not reconcile to within half a cent. Check numeric precision.');
  const iso=t=>new Date(t).toISOString().slice(0,10);
  return {items,delta,totals,effects,used,excluded,invalidDates,days:seen.map(s=>s.size),periods:[[start,mid-day],[mid,last]].map(pair=>pair.map(iso).join(' – '))};
 }
 return {calculate,date};
})();
if(typeof module!=='undefined')module.exports=Bridge;
