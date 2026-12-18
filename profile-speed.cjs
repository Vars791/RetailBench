'use strict';
// Profile calculation only. No file I/O, DOM layout, network, crypto digest or SQL runtime initialization is timed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const Papa=require('papaparse');
const [, , prior, input='web/sample.csv', samples='5']=process.argv;
const rounds=Number(samples);
if(!prior||!Number.isSafeInteger(rounds)||rounds<1)throw Error('Use node profile-speed.cjs /path/to/v6/web [sample.csv] [rounds]');
const text=fs.readFileSync(input,'utf8');
function makeRunner(dir,sql,fast){
 const root=path.resolve(dir);
 const code=fs.readFileSync(path.join(root,'ui.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'workspace.js'),'utf8');
 const core=require(path.join(root,'engine.js')),reader=fast?require('./web/reader'):null;
 const run=Function('Core','Papa','Reader','document','fast',code+`
 return function benchmark(db){
 const mark=()=>performance.now(),start=mark();
 data=csv(document.raw);S=Core.prepare(db,data);jobs=Core.benchmarks(S,{lazy:true});
 measure='Sales';dimension='Country';timeCol='Date';
 views.Overview();
 const dashboard=mark();
 const answers=jobs.map(q=>q.expected);
 const first=mark();
 const repeat=jobs.map(q=>S.run(q.plan).values);
 const last=mark();
 const n=data.length,duplicates=S.duplicate;
 if(fast)S.close();else S.db.close();
 return {n,duplicates,answers,repeat,overview:dashboard-start,all:first-start,repeatTime:last-first};
 }`);
 const fake={getElementById:()=>({}),raw:text};
 const execute=run(core,Papa,reader,fake,fast);
 return ()=>execute(sql);
}
const median=values=>{const a=values.sort((a,b)=>a-b),i=Math.floor(a.length/2);return Math.round((a[i]+a[a.length-i-1])*50)/100};
(async()=>{
 const legacy=await require('sql.js/dist/sql-asm.js')(),modern=await require('sql.js/dist/sql-wasm.js')();
 const old=makeRunner(prior,legacy,false),now=makeRunner('web',modern,true);
 const timings={before:[],after:[]};
 for(let i=0;i<=rounds;i++){
  let a,b;
  if(i%2===0){a=old();b=now()}else{b=now();a=old()}
  assert.equal(a.n,b.n);assert.equal(a.duplicates,b.duplicates);
  assert.deepEqual(a.answers,b.answers);assert.deepEqual(b.answers,b.repeat);assert.deepEqual(a.answers,a.repeat);
  if(i>0){timings.before.push(a);timings.after.push(b)}
 }
 const stages=['overview','all','repeatTime'];
 const result={node:process.version,rounds,rows:timings.after[0].n,keys:timings.after[0].answers.length};
 for(const key of stages)result[key]=Object.fromEntries(Object.entries(timings).map(([side,runs])=>[side,median(runs.map(a=>a[key]))]));
 console.log(JSON.stringify(result));
})().catch(err=>{console.error(err);process.exitCode=1});
