const assert=require('node:assert/strict'),F=require('fs'),C=require('./web/engine.js'),Papa=require('papaparse'),j=require('jstat').jStat;
(async()=>{
 const SQL=await require('sql.js/dist/sql-asm.js')();
 const sample=Papa.parse(F.readFileSync('web/sample.csv','utf8'),{header:true,skipEmptyLines:true}).data;
 const s=C.prepare(SQL,sample);
 const t=C.benchmarks(s);
 assert(t.length>15);
 for(let q of t){let p=C.plan(q.question,s.cols);assert.deepEqual(s.run(p).values,q.expected,q.question)}
 assert.throws(()=>C.plan('Total Sales for Germany',s.cols));
 assert.throws(()=>C.query({op:'sum',column:'invented'},s.cols));
 let raw=[{id:'A',amount:'20.5'},{id:'B',amount:0},{id:'B',amount:''}];
 let x=C.prepare(SQL,raw);
 assert.equal(x.run({op:'missing',column:'amount'}).values[0][0],1);
 assert.equal(x.run({op:'avg',column:'amount'}).values[0][0],10.25);
 assert.equal(x.run({op:'sum',column:'amount',by:'id'}).values[0][1],20.5);
 assert.equal(C.welch([1,2,3],[2,3,4],j).diff,1);
 assert(C.baskets(sample).length>0);
 console.log('Passed',t.length,'generated reference and plan checks, missing values, groups, duplicates, A/B and basket checks.');
})().catch(e=>{console.error(e);process.exit(1)})
