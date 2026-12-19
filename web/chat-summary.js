'use strict';
const ChatSummary=(()=>{
 const round=v=>Number.isFinite(v)?Number(v.toPrecision(12)):null;
 function build(state,fields,m,g,aggregate){
  // Only selected summaries leave the browser. No sample records, source names or files.
  const d={rows:state.rows.length,columns:fields.length,repeated:state.duplicate,fields:[],groups:[]};
  const order=[...new Set([m,g,...fields.map(f=>f.i)])].filter(i=>i>=0).slice(0,24);
  for(const i of order){
   const f=fields[i],item={name:f.name,role:f.role,missing:f.missing,distinct:f.distinct};
   if(f.role==='Number'){
    const sum=state.rows.reduce((n,row)=>n+(row[i]??0),0);
    Object.assign(item,{min:round(f.min),max:round(f.max),mean:round(f.average),sum:round(sum)});
   }
   d.fields.push(item);
  }
  if(g>=0){
   const groups=aggregate(state.rows,g,m,m<0?'Count':'Sum');
   d.by=fields[g].name;d.measure=m<0?'Row count':fields[m].name;d.groupCount=groups.length;
   d.groups=groups.slice(0,12).map(a=>({
    label:a.key==null?'(Missing)':String(a.key).slice(0,100)||'(Blank)',
    rows:a.rows,valid:a.n,sum:a.n?round(a.sum):null,mean:m>=0&&a.n?round(a.sum/a.n):null
   }));
  }
  return d;
 }
 return {build};
})();
if(typeof module!=='undefined')module.exports=ChatSummary;
