'use strict';
// Share one initialization across simultaneous requests. No SQL runtime on the landing page.
let sqlReady;
async function ensureSQL(){
 if(SQL)return SQL;
 if(!sqlReady)sqlReady=(async()=>{
  if(typeof WebAssembly!=='undefined'){
   try{
    await fetchJS('sql-wasm.js');
    return await initSqlJs({locateFile:name=>'lib/'+name});
   }catch{ /* Use the JS build when hosting prohibits WASM. */ }
  }
  await fetchJS('sql-asm.js');
  return initSqlJs();
 })();
 try{SQL=await sqlReady;return SQL}catch(e){sqlReady=null;throw e}
}
const resources=new Map();
function once(key,load){
 if(!resources.has(key))resources.set(key,load().catch(e=>{resources.delete(key);throw e}));
 return resources.get(key);
}
function resourceJSON(file){
 return once(file,async()=>{
  const r=await fetch(file);
  if(!r.ok)throw Error('Could not load '+file);
  return r.json()
 });
}
function pageResources(page){
 const pending=[];
 if(!SQL&&(['Decision lab','Ask data','SQL studio','Quality','Benchmarks','Model arena','Geography'].includes(page)||(page==='Overview'&&pin.length)))pending.push(ensureSQL());
 if(page==='Experiments'&&!window.jStat)pending.push(once('jstat',()=>fetchJS('jstat.min.js')));
 if(page==='Model arena'&&privateMode&&!modelStats)pending.push(resourceJSON('audit.json').then(stats=>modelStats=stats));
 return pending;
}
