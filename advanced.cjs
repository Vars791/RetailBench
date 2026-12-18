'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const T=require('./web/trials'),F=require('./web/forecast'),C=require('./web/engine');
(async()=>{
 const SQL=await require('sql.js/dist/sql-asm.js')();
 const a=T.preset('starter'),b=T.preset('variant'),ref=T.preset('answer');
 const demo=T.run(SQL,{seed:791,a,b});
 assert.equal(new Set(demo.checks.map(x=>JSON.stringify(x.rows))).size,72);
 assert.deepEqual(T.stats(demo.checks),{a:24,b:45,n:72,wins:24,losses:3,both:21,neither:24});
 assert.deepEqual(T.stats(demo.checks,'decision'),{a:46,b:53,n:72,wins:21,losses:14,both:32,neither:5});
 const x=demo.checks.find(x=>x.id==='cutoff-7');
 assert.deepEqual([x.target,x.a.value,x.b.value],[100,100,86]);
 assert.deepEqual(T.suite(1),T.suite(1));assert.notDeepEqual(T.suite(1),T.suite(2));
 for(const seed of [1,2,7,12,50,791,10007,2147483646]){
  const r=T.run(SQL,{seed,a:ref,b:ref});
  assert.equal(r.checks.length,72);
  assert(r.checks.every(row=>row.a.exact&&row.a.decision&&row.b.exact&&row.b.decision));
  assert.equal(r.checks.filter(row=>row.group==='At threshold'&&row.target===row.threshold).length,18);
 }
 for(const seed of [0,'','1',1.3,2147483647,Infinity])assert.throws(()=>T.suite(seed));
 for(const set of [{},null,{...a,rate:' '},{...a,bogus:'query'}])assert.throws(()=>T.validate(set));
 const {db}=C.prepare(SQL,[{x:1},{x:2}]);
 const grade=q=>T.evaluate(db,q,3,3);
 for(const [q,status] of [
  ['DELETE FROM data','Rejected'],['SELECT 1; SELECT 2','Rejected'],['SELECT x FROM data','Shape'],
  ['SELECT NULL','Type'],["SELECT '3'",'Type'],['SELECT nope FROM data','SQL error'],['SELECT 3.5','Wrong value'],
  ['SELECT 2','Decision flip'],['SELECT SUM(x) FROM data','Match']
 ])assert.equal(grade(q).outcome,status);
 const near=grade('SELECT 2.9999999');assert(near.exact&&!near.decision);
 db.close();
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'rb6-'));
 try{
  const file=path.join(scratch,'demo.json');
  fs.writeFileSync(file,JSON.stringify({...demo,checks:[]}));
  const replay=JSON.parse(execFileSync(process.execPath,['score-pairs.cjs',file]));
  assert.deepEqual(replay.checks,demo.checks);
 }finally{fs.rmSync(scratch,{recursive:true,force:true})}
 console.log('Paired scoring passed for eight seeds (576 reference cases), malformed results and independent CLI replay.');
 const day=i=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10);
 const rows=Array.from({length:225},(_,i)=>({Date:day(i),Sales:i%7+1,Country:'India'}));
 const {points}=F.daily(rows,'Sales');
 assert.equal(points.length,210);
 const regular=F.run(points);
 assert.equal(regular.best,0);assert.equal(regular.total,28);
 assert.equal(regular.test.length,42);assert.equal(regular.scores[0].test.mae,0);
 assert.equal(regular.coverage,1);
 assert.equal(regular.future[0].day,day(225));
 const gap=F.daily([rows[0],rows[2],{Date:day(1),Sales:'',Country:'India'},{Date:'2025-02-30',Sales:2,Country:'India'},{Date:day(1),Sales:100,Country:'UK'}],'Sales','India');
 assert.equal(gap.excluded,2);assert.deepEqual(gap.points[1],{day:day(1),y:0,missing:true});
 assert.throws(()=>F.run(points.slice(0,69)));
 assert.equal(F.run(points.slice(0,70)).test.length,14);
 assert.equal(F.run(points.map(x=>({...x,y:0}))).scores[0].test.wape,null);
 const shock=points.map(x=>({...x,y:x.day>=regular.test[0].day?900:x.y}));
 const changed=F.run(shock);
 assert.equal(changed.best,regular.best);assert.equal(changed.radius,regular.radius);
 assert.deepEqual(changed.valid,regular.valid);
 assert.deepEqual(changed.test.slice(0,7).map(x=>x.pred),regular.test.slice(0,7).map(x=>x.pred));
 assert.equal(changed.test[7].pred[0],900);
 assert.equal(changed.test[7].pred[1],(900+3*regular.test[7].y)/4);
 assert(changed.scores[0].test.mae>0);
 console.log('Forecast tests passed for calendar gaps, origin boundaries, holdout isolation, zero demand and future dates.');
})().catch(e=>{console.error(e);process.exitCode=1});
