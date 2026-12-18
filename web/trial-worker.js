'use strict';
importScripts('lib/sql-asm.js','engine.js','cases.js','trials.js');
onmessage=async({data})=>{
 try{
  const sql=await initSqlJs();
  const report=Trials.run(sql,data,progress=>postMessage({progress}));
  postMessage({report});
 }catch(e){postMessage({error:e.message})}
};
