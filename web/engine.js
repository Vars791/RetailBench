'use strict';
const Core=(()=>{
const clean=v=>v==null||String(v).trim()===''?null:v;
const number=v=>clean(v)!==null&&Number.isFinite(Number(v))?Number(v):null;
const sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>a.length?sum(a)/a.length:null;
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const iso=x=>/^\d{4}-\d\d-\d\d/.test(x)&&Number.isFinite(Date.parse(x));
function profile(data){
 if(!data.length||data.length>100000)throw Error('Use 1–100,000 data rows.');
 const names=Object.keys(data[0]);
 if(!names.length||names.length>80||names.some(n=>!n.trim()||n.length>100||['__proto__','constructor','prototype','rowid','oid','_rowid_'].includes(n.toLowerCase())||/[\x00-\x1f]/.test(n))||new Set(names.map(x=>x.toLowerCase())).size!==names.length)throw Error('Use 1–80 distinct, simple column names.');
 return names.map(name=>{
 const a=data.map(r=>clean(r[name])).filter(v=>v!==null);
 const type=!a.length?'empty':a.every(v=>number(v)!==null&&!/^0\d+$/.test(String(v).trim()))?'numeric':a.every(v=>iso(String(v)))?'date':'text';
 const values=type==='numeric'?a.map(Number):a.map(String);
 return {name,type,distinct:new Set(values).size,missing:data.length-a.length,min:type==='numeric'?values.reduce((a,b)=>Math.min(a,b)):null,max:type==='numeric'?values.reduce((a,b)=>Math.max(a,b)):null,average:type==='numeric'?mean(values):null}
 })
}
const terms={sum:['total','sum','combined','altogether','add up'],avg:['average','mean','typical','avg'],max:['maximum','highest','largest','biggest','peak','max'],min:['minimum','lowest','smallest','least','min'],missing:['missing','empty','null','blank','absent'],distinct:['unique','distinct','different'],count:['how many','count','number of','rows','records']};
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function plan(question,profile,model='rules'){
 const q=' '+norm(question)+' ';
 const found=profile.filter(c=>q.includes(' '+norm(c.name)+' ')).sort((a,b)=>b.name.length-a.name.length);
 let column=found[0]?.name;
 if(!column&&/\brevenue\b/.test(q))column=profile.find(c=>/^sales$/i.test(c.name))?.name;
 const by=found.find(c=>q.includes(' by '+norm(c.name)+' ')||q.includes(' per '+norm(c.name)+' '))?.name;
 if(by===column)column=found.find(c=>c.name!==by)?.name;
 const words=q.trim().split(' ');
 let ranked=Object.entries(terms).map(([op,aliases])=>{
 let score=aliases.reduce((s,k)=>s+(q.includes(' '+k+' ')?1:0),0);
 if(model==='cosine'){
 let a=aliases.join(' ').split(' ');score=a.filter(w=>words.includes(w)).length/Math.sqrt(a.length*words.length)
 }else if(model==='bayes'){
 let a=aliases.join(' ').split(' ');score=words.reduce((n,w)=>n+Math.log(1+a.filter(t=>t===w).length*50/(a.length+50)),0)
 }
 return {op,score}
 }).sort((a,b)=>b.score-a.score);
 let op=ranked[0].score?ranked[0].op:null;
 if(!op&&column&&by)op='sum';
 if(!op||(!column&&op!=='count'))throw Error('Name a metric and operation, e.g. “average Sales by Country”.');
 if(/\b(where|between|before|after|excluding|except|since|yesterday|why|forecast|without|during|only|greater|less|over|under|from|for|in|last|this|top)\b/.test(q))throw Error('Use an unfiltered aggregation or use SQL for time periods, filters and complex questions.');
 if(found.some(c=>c.name!==column&&c.name!==by))throw Error('Choose one measure and one optional grouping column.');
 return {op,column:column||profile[0].name,by}
}
function query(p,profile){
 const c=profile.find(x=>x.name===p.column);
 if(!c||p.by&&!profile.some(x=>x.name===p.by))throw Error('Column absent from schema.');
 if(['sum','avg','max','min'].includes(p.op)&&c.type!=='numeric')throw Error('Choose a numeric measure.');
 const k=quote(c.name),agg={sum:'SUM('+k+')',min:'MIN('+k+')',max:'MAX('+k+')',avg:'AVG('+k+')',distinct:'COUNT(DISTINCT '+k+')',count:'COUNT(*)',missing:'COUNT(*)-COUNT('+k+')'}[p.op];
 if(typeof agg!=='string')throw Error('Unsupported operation');
 return 'SELECT '+(p.by?quote(p.by)+' AS category, ':'')+agg+' AS result FROM data'+(p.by?' GROUP BY 1 ORDER BY 2 DESC,1':'')
}
function calc(op,values){
 let a=values.filter(x=>clean(x)!==null);
 if(op==='count')return values.length;
 if(op==='missing')return values.length-a.length;
 if(op==='distinct')return new Set(a).size;
 if(!a.length)return null;
 return op==='sum'?sum(a):op==='avg'?mean(a):a.reduce((s,v)=>op==='min'?Math.min(s,v):Math.max(s,v))
}
function prepare(SQL,input){
 const cols=profile(input),rows=input.map(r=>cols.map(c=>{
  const v=clean(r[c.name]);
  return v===null?null:c.type==='numeric'?Number(v):String(v);
 }));
 const verified=new Map();
 let database,closed=false,repeated;
 function getDB(){
  if(closed)throw Error('Dataset was replaced.');
  if(database)return database;
  const driver=typeof SQL==='function'?SQL():SQL;
  if(!driver)throw Error('SQL is still loading.');
  const db=new driver.Database();
  try{
   db.run('CREATE TABLE data ('+cols.map(c=>quote(c.name)+(c.type==='numeric'?' REAL':' TEXT')).join(',')+')');
   db.run('BEGIN');
   const stmt=db.prepare('INSERT INTO data VALUES ('+cols.map(()=>'?').join(',')+')');
   try{for(const r of rows)stmt.run(r)}finally{stmt.free()}
   db.run('COMMIT');db.run('PRAGMA query_only=ON');
   database=db;
   return database;
  }catch(e){db.close();throw e}
 }
 function run(p){
  if(closed)throw Error('Dataset was replaced.');
  const sql=query(p,cols);
  if(verified.has(sql))return verified.get(sql);
  const a=getDB().exec(sql)[0].values;
  const i=cols.findIndex(c=>c.name===p.column),j=cols.findIndex(c=>c.name===p.by);
  const equal=(v,x)=>v===x||v!=null&&x!=null&&Math.abs(x-v)<=1e-7*Math.max(1,Math.abs(v));
  let ok;
  if(j<0){
   const c=cols[i];
   // Reuse independent statistics computed from the input before SQL was loaded.
   const known={count:rows.length,missing:c.missing,distinct:c.distinct,min:c.min,max:c.max,avg:c.average};
   const v=p.op==='sum'?calc('sum',rows.map(r=>r[i])):known[p.op];
   ok=a.length===1&&equal(v,a[0][0]);
  }else{
   const groups=new Map();
   for(const r of rows){const k=r[j];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r[i])}
   ok=a.length===groups.size&&a.every(r=>groups.has(r[0])&&equal(calc(p.op,groups.get(r[0])),r[1]));
  }
  if(!ok)throw Error('SQL disagrees with independent row computation.');
  const result={sql,values:a};
  if(a.length<=256){
   for(const row of a)Object.freeze(row);
   Object.freeze(a);Object.freeze(result);
   if(verified.size>=256)verified.delete(verified.keys().next().value);
   verified.set(sql,result);
  }
  return result;
 }
 function close(){if(closed)return;closed=true;verified.clear();database?.close();database=null}
 return {rows,cols,get db(){return getDB()},run,close,
  get duplicate(){
   if(repeated===undefined){
    const keys=new Set();
    for(const row of rows)keys.add(JSON.stringify(row));
    repeated=rows.length-keys.size;
   }
   return repeated;
  }
 };
}
function benchmarks(s,{lazy=false}={}){
 let jobs=[],dims=s.cols.filter(c=>c.type==='text'&&c.distinct>1&&c.distinct<=30);
 function add(c,op,q,by){
 const p={op,column:c.name,by};
 const job={id:'T'+String(jobs.length+1).padStart(3,'0'),level:by?'Advanced':['distinct','missing','avg'].includes(op)?'Intermediate':'Beginner',question:q,plan:p,sql:query(p,s.cols)};
 if(lazy)Object.defineProperty(job,'expected',{enumerable:true,get:()=>s.run(p).values});
 else job.expected=s.run(p).values;
 jobs.push(job);
 }
 add(s.cols[0],'count','How many rows are there?');
 for(let c of s.cols.slice(0,24)){
 add(c,'missing','Missing '+c.name+'?');
 add(c,'distinct','Distinct '+c.name+'?');
 if(c.type==='numeric'){
 for(let [op,label] of [['sum','total'],['avg','average'],['min','lowest'],['max','highest']])add(c,op,'What is the '+label+' '+c.name+'?');
 for(let d of dims.slice(0,2))add(c,'sum','Total '+c.name+' by '+d.name+'?',d.name)
 }}
 return jobs
}
function baskets(data){
 let orders=new Map(),freq=new Map(),pairs=new Map();
 for(let r of data){if(r.OrderID==null||!r.Product)continue;let id=r.OrderID;if(!orders.has(id))orders.set(id,new Set());orders.get(id).add(String(r.Product))}
 for(let b of orders.values()){for(let v of b)freq.set(v,(freq.get(v)||0)+1)}
 let best=new Set([...freq].sort((a,b)=>b[1]-a[1]).slice(0,60).map(x=>x[0]));
 for(let b of orders.values()){
 let items=[...b].filter(x=>best.has(x)).sort();
 items.forEach((a,i)=>items.slice(i+1).forEach(v=>{let k=JSON.stringify([a,v]);pairs.set(k,1+(pairs.get(k)||0))}))
 }
 return [...pairs].filter(x=>x[1]>=3).map(([k,n])=>{let [a,b]=JSON.parse(k);return [a,b,n,n/orders.size,n/freq.get(a),n*orders.size/(freq.get(a)*freq.get(b))]}).sort((a,b)=>b[5]-a[5])
}
function welch(a,b,j){
 if(Math.min(a.length,b.length)<2)throw Error('Each group needs two or more independent observations.');
 const va=j.variance(a,true)/a.length,vb=j.variance(b,true)/b.length,se=Math.sqrt(va+vb);
 if(!se)throw Error('No sample variation.');
 let df=(va+vb)**2/(va**2/(a.length-1)+vb**2/(b.length-1)),diff=mean(b)-mean(a),crit=j.studentt.inv(.975,df);
 return {diff,p:2*j.studentt.cdf(-Math.abs(diff/se),df),lo:diff-crit*se,hi:diff+crit*se}
}
return {clean,number,mean,sum,profile,prepare,benchmarks,plan,query,calc,baskets,welch}
})();
if(typeof module!=='undefined')module.exports=Core;
