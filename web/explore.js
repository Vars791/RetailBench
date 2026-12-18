'use strict';
const Explore=(()=>{
 const reader=typeof require==='function'?require('./reader.js'):Reader;
 function quantile(a,p){
  const f=(a.length-1)*p,i=Math.floor(f);
  return a[i]+(a[Math.ceil(f)]-a[i])*(f-i);
 }
 function numeric(a){
  if(!a.length)return null;
  a.sort((x,y)=>x-y);
  const q1=quantile(a,.25),median=quantile(a,.5),q3=quantile(a,.75),iqr=q3-q1;
  const low=q1-1.5*iqr,high=q3+1.5*iqr;
  let avg=0,n=0,ss=0,outliers=0;
  const min=a[0],max=a.at(-1),k=min===max?1:Math.min(10,Math.ceil(Math.sqrt(a.length)));
  const width=(max-min)/k,bins=Array(k).fill(0);
  for(const v of a){
   const delta=v-avg;avg+=delta/++n;ss+=delta*(v-avg);
   if(a.length>=4&&(v<low||v>high))outliers++;
   bins[width?Math.min(k-1,Math.floor((v-min)/width)):0]++;
  }
  return {n,avg,median,q1,q3,min,max,sd:n>1?Math.sqrt(Math.max(0,ss/(n-1))):null,outliers:n>=4?outliers:null,low,high,bins,width};
 }
 function roles(s){
  return s.cols.map((c,i)=>{
   let role=c.type==='text'?'Category':c.type==='date'?'Date':c.type==='numeric'?'Number':'Empty';
   if(role!=='Empty'&&role!=='Date'&&reader.idLike(c.name))role='Identifier';
   if(role==='Category'&&c.distinct>100&&c.distinct>.9*(s.rows.length-c.missing))role='Free text';
   return {...c,i,role};
  });
 }
 function defaults(fields,totalRows){
  const repeated=x=>x.distinct<totalRows-x.missing;
  const numbers=fields.filter(x=>x.role==='Number'),cats=fields.filter(x=>x.role==='Category'&&x.distinct>1);
  const selected=numbers.find(x=>/^(sales|revenue|score|marks|salary|amount|value|income|price)$/i.test(x.name))||numbers.find(x=>x.distinct>1)||numbers[0];
  const group=cats.find(x=>x.distinct<=20&&repeated(x))||cats[0]||fields.find(x=>x.role==='Date')||fields.find(x=>x.role!=='Empty'&&x.i!==selected?.i);
  return {measure:selected?.i??-1,by:group?.i??-1,date:fields.find(x=>x.role==='Date')?.i??-1};
 }
 function aggregate(rows,by,metric,operation){
  const groups=new Map();
  for(const row of rows){
   const k=row[by],value=metric<0?1:row[metric];
   if(!groups.has(k))groups.set(k,{key:k,n:0,sum:0,rows:0});
   const group=groups.get(k);
   group.rows++;if(value!=null){group.sum+=value;group.n++}
  }
  return [...groups.values()].map(g=>({...g,value:operation==='Count'?g.rows:g.n===0?null:operation==='Sum'?g.sum:g.sum/g.n}))
    .sort((a,b)=>b.value==null?(a.value==null?0:-1):a.value==null?1:b.value-a.value||b.n-a.n);
 }
 function pearson(rows,i,j){
  let n=0,a=0,b=0,xx=0,yy=0,xy=0;
  for(const row of rows){
   const x=row[i],y=row[j];if(x==null||y==null)continue;
   const dx=x-a,dy=y-b;
   a+=dx/++n;b+=dy/n;
   xx+=dx*(x-a);yy+=dy*(y-b);xy+=dx*(y-b);
  }
  const r=xy/Math.sqrt(xx*yy);
  return n<3||!Number.isFinite(r)?null:{n,r:Math.max(-1,Math.min(1,r))};
 }
 function analyze(s){
  const fields=roles(s),preferred=defaults(fields,s.rows.length),memo=new Map();
  const cached=(key,fn)=>{
   if(!memo.has(key)){if(memo.size>=8)memo.delete(memo.keys().next().value);memo.set(key,fn())}
   return memo.get(key);
  };
  function stats(i){
   return cached('metric'+i,()=>{
    const values=[];
    for(const r of s.rows)if(r[i]!=null)values.push(r[i]);
    return numeric(values);
   });
  }
  function links(i){
   return cached('links'+i,()=>fields.filter(c=>c.i!==i&&c.role==='Number')
    .map(c=>({name:c.name,relation:pearson(s.rows,i,c.i)})).filter(x=>x.relation)
    .sort((a,b)=>Math.abs(b.relation.r)-Math.abs(a.relation.r)));
  }
  function daily(i,date,op){
   if(date===-1)return [];
   return cached([i,date,op].join('/'),()=>{
    const dates=new Map();
    for(const row of s.rows){
     const key=row[date]?.slice(0,10),value=i<0||op==='Count'?1:row[i];
     if(!key||value==null)continue;
     if(!dates.has(key))dates.set(key,[0,0]);
     const pair=dates.get(key);pair[0]+=value;pair[1]++;
    }
    return [...dates].map(([k,[v,n]])=>[k,op==='Mean'?v/n:v]).sort(([a],[b])=>a.localeCompare(b));
   });
  }
  return {fields,preferred,stats,links,daily};
 }
 return {numeric,roles,defaults,aggregate,pearson,analyze};
})();
if(typeof module!=='undefined')module.exports=Explore;
