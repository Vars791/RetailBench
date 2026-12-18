'use strict';
// Restrict both implementations to exactly the same eligible lines.
const MarketPairs=(()=>{
 const query=`SELECT Country, COUNT(DISTINCT OrderID) AS orders,
       COUNT(*) AS lines, SUM(Sales) AS sales,
       SUM(Sales) / COUNT(DISTINCT OrderID) AS order_mean,
       AVG(Sales) AS line_mean
FROM data
WHERE Country IS NOT NULL AND OrderID IS NOT NULL AND Sales >= 0
GROUP BY Country
HAVING COUNT(DISTINCT OrderID) >= 5`;
 function compute(s){
  const names=s.cols.map(x=>x.name);
  const [ci,oi,si]=['Country','OrderID','Sales'].map(x=>names.indexOf(x));
  if(ci<0||oi<0||si<0||s.cols[si].type!=='numeric')throw Error('Use Country, OrderID and numeric Sales to compare markets.');
  const map=new Map();
  for(const r of s.rows){
   const c=r[ci],o=r[oi],v=r[si];
   if(c===null||o===null||v===null||v<0)continue;
   if(!map.has(c))map.set(c,{orders:new Set(),sales:0,lines:0});
   const x=map.get(c);x.orders.add(o);x.sales+=v;x.lines++;
  }
  const rows=s.db.exec(query)[0]?.values||[];
  if(rows.length!==[...map.values()].filter(x=>x.orders.size>=5).length)throw Error('Market coverage did not reconcile.');
  const close=(x,y)=>Number.isFinite(x)&&Math.abs(x-y)<1e-6;
  return rows.map(([name,orders,lines,sales,mean,line])=>{
   const x=map.get(name);
   if(!x||x.orders.size!==orders||x.lines!==lines||!close(x.sales,sales)||!close(x.sales/orders,mean)||!close(x.sales/lines,line))
    throw Error('The row and SQL references disagree.');
   return {name,orders,lines,sales,mean,line};
  }).sort((a,b)=>b.orders-a.orders||a.mean-b.mean);
 }
 function match(rows,threshold){
  if(!Number.isFinite(threshold)||threshold<0)throw Error('Choose a nonnegative threshold.');
  return [rows.find(x=>x.mean<threshold),rows.find(x=>x.mean>=threshold)];
 }
 return {query,compute,match};
})();
if(typeof module!=='undefined')module.exports=MarketPairs;
