function dbWorker(){
 onmessage=async ({data:{engine,payload,query,base}})=>{
  try{
   // Prefer the site's WASM build to avoid asm.js stack overflow in browser workers.
   // Retain the embedded engine for the standalone offline download.
   let SQL;
   if (base && typeof WebAssembly !== 'undefined') {
     try {
       importScripts(base+'sql-wasm.js');
       SQL=await initSqlJs({locateFile:file=>base+file});
     } catch { /* No hosted assets available. */ }
   }
   if (!SQL) {
     importScripts(engine);
     SQL=await initSqlJs();
   }
   const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
   const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const db=new SQL.Database(new Uint8Array(raw));
   db.run('PRAGMA query_only=ON');
   if(!/^\s*(SELECT|WITH)\b/i.test(query)||query.replace(/;\s*$/,'').includes(';')||/\b(randomblob|zeroblob|load_extension|attach|printf|format)\b/i.test(query))throw Error('Use a single read-only SELECT or WITH query.');
   const stmt=db.prepare(query),cols=stmt.getColumnNames(),data=[];
   while(data.length<101&&stmt.step())data.push(stmt.get());
   stmt.free();db.close();postMessage({cols,data});
  }catch(e){postMessage({error:e.message})}
 };
}
const engineURL=URL.createObjectURL(new Blob([Uint8Array.from(atob('LIBRARYBASE64'),c=>c.charCodeAt(0))],{type:'text/javascript'}));
const workerURL=URL.createObjectURL(new Blob(['('+dbWorker.toString()+')()'],{type:'text/javascript'}));
function runSQL(){
 const box=document.getElementById('result'),status=document.getElementById('statusSQL'),btn=document.getElementById('runSQL');
 const w=new Worker(workerURL),task=tasks[document.getElementById('sqlPick').selectedIndex];
 box.replaceChildren();status.textContent='Running locally…';btn.disabled=true;
 function finish(s){clearTimeout(timer);w.terminate();btn.disabled=false;status.textContent=s}
 const timer=setTimeout(()=>finish('Time limit reached. Try a smaller query.'),12000);
 w.onerror=()=>finish('The SQL worker could not load. Open the offline HTML in a recent browser.');
 w.onmessage=({data:{cols,data,error}})=>{
   if(error){finish(error);return}
   const table=document.createElement('table');
   for(const [i,row] of [cols,...data.slice(0,100)].entries()){const tr=table.insertRow();for(const v of row){let td=document.createElement(i?'td':'th');td.textContent=String(v??'NULL');tr.append(td)}}
   box.append(table);
   const n=data[0]?.[0],one=data.length===1&&cols.length===1&&typeof n==='number';
   finish(one?(Math.abs(n-task.answer)<=(['count','code'].includes(task.unit)?0:.010000001)?'Matches the reference value.':'Different from the reference. Check your filters and units.'):(data.length>100?'Showing the first 100 rows.':data.length+' rows. Return one numeric cell to compare.'));
 };
 w.postMessage({engine:engineURL,base:location.protocol==='https:'?location.origin+'/lib/':null,payload:'DATABASEBASE64',query:document.getElementById('query').value});
}
function chooseTask(){
 const task=tasks[document.getElementById('sqlPick').selectedIndex];
 document.getElementById('sqlQuestion').textContent=task.question;
 document.getElementById('query').value='SELECT * FROM '+(task.sql.includes('invoices')?'invoices':task.sql.includes('holdout')?'holdout':task.sql.includes('weekly')?'weekly':'orders')+' LIMIT 5';
 document.getElementById('sqlReference').textContent=task.sql+';\n\n'+task.answer+' '+task.unit+' · '+task.note;
 document.getElementById('referenceBox').open=false;
 document.getElementById('statusSQL').textContent='';
 document.getElementById('result').replaceChildren();
}
tasks.forEach(t=>document.getElementById('sqlPick').add(new Option(t.id+' · '+t.level+' · '+t.source,t.id)));
chooseTask();
