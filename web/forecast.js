'use strict';
const Forecast=(()=>{
 const step=86400000;
 const methods=['Last week','4-week mean','4-week median'];
 const sum=v=>v.reduce((a,b)=>a+b,0);
 const iso=d=>new Date(d).toISOString().slice(0,10);
 const quantile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.ceil(v.length*p)-1];
 function daily(rows,key,market=''){
  const totals=new Map();
  let excluded=0;
  for(const row of rows){
   if(market&&String(row.Country)!==market)continue;
   const s=String(row.Date).slice(0,10),d=Date.parse(s),raw=row[key],value=Number(raw);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(d)||iso(d)!==s||raw==null||String(raw).trim()===''||!Number.isFinite(value)){
    excluded++;continue;
   }
   totals.set(d,(totals.get(d)??0)+value);
  }
  if(!totals.size)throw Error('No eligible dates and numeric values in this selection.');
  const dates=[...totals.keys()].sort((a,b)=>a-b);
  const last=dates.at(-1),first=Math.max(dates[0],last-209*step),points=[];
  for(let d=first;d<=last;d+=step){
   const y=totals.get(d)??0;
   if(!Number.isFinite(y))throw Error('Reduce the magnitude of values to avoid overflow.');
   points.push({day:iso(d),y,missing:!totals.has(d)});
  }
  return {points,excluded};
 }
 function predict(series,origin){
  if(origin<28||origin>series.length)throw Error('Four previous weeks are required.');
  return Array.from({length:7},(_,i)=>{
   const v=[1,2,3,4].map(w=>series[origin+i-w*7].y);
   const sorted=v.slice().sort((a,b)=>a-b);
   return [v[0],sum(v)/4,(sorted[1]+sorted[2])/2];
  });
 }
 function metric(rows,m){
  const error=rows.map(x=>x.pred[m]-x.y),absolute=error.map(Math.abs),scale=sum(rows.map(x=>Math.abs(x.y)));
  return {mae:sum(absolute)/rows.length,bias:sum(error)/rows.length,wape:scale?sum(absolute)/scale:null};
 }
 function run(points){
  const folds=Math.floor((points.length-28)/7);
  if(folds<6)throw Error('Choose a series spanning at least 70 calendar days for validation and testing.');
  const testWeeks=Math.max(2,Math.floor(folds/4)),first=points.length-folds*7;
  const valid=[],test=[];
  for(let i=first;i<points.length;i+=7){
   const forecast=predict(points,i);
   const set=i<points.length-testWeeks*7?valid:test;
   forecast.forEach((pred,j)=>set.push({...points[i+j],origin:points[i-1].day,pred}));
  }
  const scores=methods.map((name,i)=>({name,valid:metric(valid,i),test:metric(test,i)}));
  let best=0;
  for(let i=1;i<methods.length;i++)if(scores[i].valid.mae<scores[best].valid.mae)best=i;
  const radius=quantile(valid.map(x=>Math.abs(x.y-x.pred[best])),.8);
  const coverage=test.filter(x=>Math.abs(x.y-x.pred[best])<=radius).length/test.length;
  const end=points.at(-1).day;
  const future=predict(points,points.length).map((pred,j)=>({day:iso(Date.parse(end)+(j+1)*step),origin:end,pred,y:null}));
  const series=[...valid,...test,...future];
  for(const row of series){
   row.value=row.pred[best];row.lo=row.value-radius;row.hi=row.value+radius;
   if(![row.value,row.lo,row.hi,...row.pred].every(Number.isFinite))throw Error('Values are outside forecast range.');
  }
  const total=sum(future.map(x=>x.value));
  return {scores,valid,test,best,radius,coverage,future,total};
 }
 return {methods,daily,predict,metric,run};
})();
if(typeof module!=='undefined')module.exports=Forecast;
