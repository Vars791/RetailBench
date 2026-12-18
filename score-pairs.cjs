'use strict';
// node score-pairs.cjs [replay.json] > report.json
// node score-pairs.cjs SEED set-a.json set-b.json > report.json
const fs=require('node:fs');
const {isMainThread,Worker,workerData,parentPort}=require('node:worker_threads');
const T=require('./web/trials.js');
function load(file){
 if(fs.statSync(file).size>800000)throw Error('JSON file exceeds 800 KB.');
 return JSON.parse(fs.readFileSync(file,'utf8'));
}
function config(args){
 if(!args.length)return {seed:791,a:T.preset('starter'),b:T.preset('variant')};
 if(args.length===3)return {seed:Number(args[0]),a:T.validate(load(args[1])),b:T.validate(load(args[2]))};
 if(args.length!==1)throw Error('Use a replay file or SEED set-a.json set-b.json.');
 const r=load(args[0]);
 if(r.revision!==T.revision)throw Error('Incompatible replay file.');
 return {seed:r.seed,a:T.validate(r.a),b:T.validate(r.b)};
}
if(isMainThread){
 try{
  const worker=new Worker(__filename,{workerData:config(process.argv.slice(2))});
  const timer=setTimeout(()=>{worker.terminate();console.error('Comparison exceeded 20 seconds.');process.exitCode=1},20000);
  worker.on('message',result=>{
   clearTimeout(timer);
   const exact=T.stats(result.checks),decision=T.stats(result.checks,'decision');
   process.stdout.write(JSON.stringify({...result,exact,decision},null,2)+'\n');
  });
  worker.on('error',e=>{clearTimeout(timer);console.error(e.message);process.exitCode=1});
 }catch(e){console.error(e.message);process.exitCode=1}
}else{
 require('sql.js/dist/sql-asm.js')().then(SQL=>parentPort.postMessage(T.run(SQL,workerData)));
}
