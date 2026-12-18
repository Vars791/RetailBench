importScripts('lib/sql-asm.js');
self.onmessage=async({data:{bytes,q}})=>{
try{
if(!/^\s*(select|with)\b/i.test(q)||q.trim().replace(/;$/,'').includes(';')||/\b(attach|load_extension|randomblob|zeroblob|printf|format)\b/i.test(q))throw Error('Provide one SELECT or WITH statement.');
let SQL=await initSqlJs(),db=new SQL.Database(bytes);db.run('PRAGMA query_only=ON');
let s=db.prepare(q),columns=s.getColumnNames(),rows=[];
while(rows.length<101&&s.step())rows.push(s.get());
postMessage({columns,rows});s.free();db.close()
}catch(e){postMessage({error:e.message})}
};
