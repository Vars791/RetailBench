'use strict';
// Test definitions are portable between a browser worker and Node.
const Trials=(()=>{
 const book=typeof require==='function'?require('./cases.js'):Casebook;
 const core=typeof require==='function'?require('./engine.js'):Core;
 const groups=['Simple','Mixed rows','At threshold','Stress'];
 const revision='rb-sql-6.0';
 const variants=[
  'SELECT SUM(Sales) / COUNT(DISTINCT OrderID)\nFROM data WHERE Sales > 0',
  'SELECT SUM(OnHand - Reserved) FROM data',
  'SELECT ABS(SUM(Amount)) FROM data',
  "SELECT SUM(Units) FROM data\nWHERE Sold BETWEEN '2025-01-01' AND '2025-01-31'\n  AND Logged < '2025-01-31'",
  'SELECT ROUND(100.0 * SUM(Buyers) / SUM(Visitors)) FROM data',
  "SELECT COUNT(DISTINCT COALESCE(Buyer, 'Guest')) FROM data"
 ];
 const issues=[
  'A zero-value order still counts. Each distinct order belongs in the denominator once.',
  'Only unreserved units are available. Subtract reservations across all bins.',
  'Keep the sign of every posting, even when refunds exceed sales.',
  'Apply the January sales window and include postings through the end of January 31.',
  'Weight channels by visitor count and retain the unrounded percentage.',
  'Ignore anonymous receipts and count each known buyer once.'
 ];
 const tasks=book.cases.map((c,i)=>({...c,variant:variants[i],issue:issues[i],prompt:c.prompt.replace(' in sample B','').replace(' in B','').replace('sample B','this dataset')}));
 function preset(which){
  return Object.fromEntries(tasks.map(t=>[t.id,t[which]]));
 }
 function validate(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==tasks.length||
    tasks.some(t=>!Object.hasOwn(input,t.id)||typeof input[t.id]!=='string'||!input[t.id].trim()||input[t.id].length>4000))
    throw Error('Provide the six named SQL strings, each 1–4,000 characters long.');
  return Object.fromEntries(tasks.map(t=>[t.id,input[t.id].trim()]));
 }
 function suite(seed){
  if(!Number.isInteger(seed)||seed<1||seed>2147483646)throw Error('Use a whole-number seed between 1 and 2147483646.');
  let state=seed;
  const pick=n=>{state=state*16807%2147483647;return Math.floor(state*n/2147483647)};
  function build(id,g,k){
   const n=pick(20)+1, v=pick(50)+1, a=pick(39)+1;
   switch(id){
    case 'order':{
     const x=pick(85)+1,y=pick(85)+1;
     return [
      [['A',x],['B',y],['C',a]],
      [['A',n],['A',v],['B',x],['C',y],['C',n]],
      [['A',x],['A',120-x],['B',0]],
      [['A',x],['B',y],['C',0],['A',x+60],['D',0],['B',n]]
     ][g];
    }
    case 'stock': return [
     [['N',n,0],['S',v,0]],
     [['N',20+n,20],['S',v,v-1]],
     [['N',20-n+v,v],['S',n+a,a]],
     [['N',v,v],['S',n,n],['W',a+1,a]]
    ][g];
    case 'returns': return [
     [['Sale',v+80],['Sale',a+70]],
     [['Sale',200+n],['Refund',-n-v],['Sale',k]],
     [['Sale',200+v],['Refund',-v]],
     [['Sale',v],['Refund',-v-200-n],['Refund',-a]]
    ][g];
    case 'cutoff':{
     const jan='2025-01-',start=jan+'0'+(k+1),feb='2025-02-0'+(1+k);
     return [
      [[start,jan+'03',v+50],[jan+'20',jan+'22',a]],
      [[jan+'05',jan+'05',100-n],[jan+'25',feb,50+v],['2024-12-29',jan+'01',n]],
      [[start,start,100-v],[jan+'30',jan+'31',v]],
      [[jan+'07',jan+'15',n],[jan+'31',jan+'31',100-n+a],[jan+'28',feb,v],[feb,feb,n]]
     ][g];
    }
    case 'rate': return [
     [['Email',100,n],['Web',100,2*(1+pick(7))+(n%2)]],
     [['Email',10,3],['Web',990,91+k]],
     [['Email',10*n,n],['Web',10*v,v]],
     [['Email',10,0],['Web',990,96+k],['App',1000,100]]
    ][g];
    case 'buyers':{
     const ids=Array.from({length:2+pick(4)},(_,i)=>'U'+(n+i));
     return [ids,[ids[0],ids[0],ids[1],ids[1]],['A'+v,'B'+v,'A'+v,null,'C'+v],[null,null,'X'+v,'Y'+a,'Y'+a]][g].map((b,i)=>['R'+k+'-'+i,b]);
    }
   }
  }
  const cases=[];
  for(const t of tasks)for(let g=0;g<4;g++)for(let k=0;k<3;k++){
   const raw=build(t.id,g,k);
   for(let i=raw.length-1;i>0;i--){let j=pick(i+1);[raw[i],raw[j]]=[raw[j],raw[i]]}
   if(t.id==='order'||t.id==='stock')for(const r of raw)r[0]+=String(k+1);
   const rows=raw.map(r=>Object.fromEntries(t.fields.map((name,i)=>[name,r[i]])));
   cases.push({id:t.id+'-'+(g*3+k+1),task:t.id,group:groups[g],rows});
  }
  return cases;
 }
 function evaluate(db,q,target,threshold){
  let stmt;
  const err=(outcome,detail)=>({outcome,detail,value:null,exact:false,decision:false});
  try{
   if(!/^\s*(select|with)\b/i.test(q)||q.trim().replace(/;$/,'').includes(';')||/\b(attach|pragma|load_extension|randomblob|zeroblob|printf|format|writefile|readfile)\b/i.test(q))
    return err('Rejected','Use a single read-only SELECT or WITH statement.');
   stmt=db.prepare(q);
   if(stmt.getColumnNames().length!==1||!stmt.step())return err('Shape','Return one row and one column.');
   const value=stmt.get()[0];
   if(stmt.step())return err('Shape','More than one row returned.');
   if(!Number.isFinite(value))return err('Type','Expected a finite number.');
   const exact=Math.abs(value-target)<=1e-6,decision=(value>=threshold)===(target>=threshold);
   return {value,exact,decision,outcome:!decision?'Decision flip':exact?'Match':'Wrong value'};
  }catch(e){return err('SQL error',String(e.message).slice(0,180))}
  finally{if(stmt)stmt.free()}
 }
 function run(SQL,config,progress=()=>{}){
  const a=validate(config.a),b=validate(config.b),seed=config.seed,tests=suite(seed);
  const checks=tests.map((test,i)=>{
   const t=tasks.find(x=>x.id===test.task),target=t.metric(test.rows);
   const {db}=core.prepare(SQL,test.rows);
   try{
    const ref=evaluate(db,t.answer,target,t.threshold);
    if(!ref.exact||!ref.decision||!Number.isFinite(target))throw Error('Reference disagreement on '+test.id);
    const result={...test,target,threshold:t.threshold,a:evaluate(db,a[t.id],target,t.threshold),b:evaluate(db,b[t.id],target,t.threshold)};
    if(i%6===5)progress(i+1);
    return result;
   }finally{db.close()}
  });
  return {revision,seed,a,b,checks};
 }
 function stats(rows,metric='exact'){
  const count=fn=>rows.filter(fn).length;
  const a=count(r=>r.a[metric]),b=count(r=>r.b[metric]);
  const wins=count(r=>!r.a[metric]&&r.b[metric]),losses=count(r=>r.a[metric]&&!r.b[metric]);
  return {n:rows.length,a,b,wins,losses,both:b-wins,neither:rows.length-a-wins};
 }
 return {revision,tasks,preset,validate,groups,suite,evaluate,run,stats};
})();
if(typeof module!=='undefined')module.exports=Trials;
