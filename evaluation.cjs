const assert=require('node:assert/strict'),C=require('./web/engine.js'),B=require('./web/bridge.js'),K=require('./web/cases.js');
(async()=>{
 const SQL=await require('sql.js/dist/sql-asm.js')();
 for(const c of K.cases){
  assert.notEqual(K.decision(c,0),K.decision(c,1));
  for(const [i,t] of c.tables.entries()){
   const {db}=C.prepare(SQL,t);
   const score=q=>K.check(c,i,db.exec(q)[0].values);
   assert.equal(score(c.answer).pass,true,c.id+' reference '+i);
   assert.equal(score(c.starter).pass,i===0,c.id+' starter '+i);
   assert.equal(K.check(c,i,[[c.metric(t)],[0]]).pass,false);
   assert.equal(K.check(c,i,[[String(c.metric(t))]]).pass,false);
   db.close();
  }
 }
 console.log('6 decision reversals, 18 SQL references and 18 starter outcomes verified.');
 const line=(d,Product,Units,Sales,Country='UK')=>({Date:'2025-01-'+d,Product,Units,Sales,Country});
 const rows=[line('01','A',2,20),line('07','B',3,60),line('08','A',3,36),line('14','C',5,50),line('15','C',1,200),line('12','C',0,60),line('04','C',2,1,'IT'),line('32','C',1,1)];
 const x=B.calculate(rows,'2025-01-14',7,'UK');
 assert.deepEqual(x.effects,[10,6,50,-60]);assert.equal(x.delta,6);
 assert.deepEqual(x.days,[2,2]);assert.equal(x.invalidDates,1);assert.equal(x.excluded,1);
 assert.deepEqual(x.periods,['2025-01-01 – 2025-01-07','2025-01-08 – 2025-01-14']);
 assert.throws(()=>B.calculate(rows,'bad',7));
 assert.deepEqual(B.calculate([],'2025-01-14',7).days,[0,0]);
 const sample=require('papaparse').parse(require('fs').readFileSync('web/sample.csv','utf8'),{header:true,skipEmptyLines:true}).data;
 const M=require('./web/pairs.js'),db=C.prepare(SQL,sample);
 const markets=M.compute(db);
 const threshold=(markets[0].mean+markets[1].mean)/2;
 const [a,b]=M.match(markets,threshold);
 assert(a.mean<threshold&&b.mean>=threshold);assert.equal(M.match(markets,0)[0],undefined);
 assert.throws(()=>M.match(markets,NaN));db.db.close();
 console.log('Validated paired decisions against '+markets.length+' market aggregates.');
 const end=sample.map(r=>r.Date).sort().at(-1);
 for(const n of [7,14,28,30,90]){
  const result=B.calculate(sample,end,n);
  for(const x of result.items)assert(Math.abs(x.delta-x.parts.reduce((s,v)=>s+v,0))<.005);
 }
 console.log('Sales decomposition verified across five calendar windows and edge cases.');
})();
