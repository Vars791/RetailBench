async function loadData(d,name,unit,notes=[],valid=()=>true,demo=false){
 if(!Array.isArray(d)||!d.length||d.some(r=>!r||Array.isArray(r)||typeof r!=='object'||Object.values(r).some(v=>v!==null&&typeof v==='object')))throw Error('Use flat records.');
 const epoch=++generation,serialized=JSON.stringify(d);
 if(serialized.length>24000000)throw Error('Expanded data exceeds the local limit.');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized));
 if(epoch!==generation||!valid())return false;
 let next=Core.prepare(()=>SQL,d),tasks=Core.benchmarks(next,{lazy:true});
 if(S)S.close();Analyst.reset();next.demo=demo;Auto.clear();PieView.clear();next.notes=notes;overviewCache=null;latest=null;S=next;data=d;source=name;currency=unit;jobs=tasks;pin=[];historyLog=[];results=[];
 version=Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,12);
 measure=numeric().find(c=>/^(sales|revenue|amount|total)$/i.test(c))||numeric()[0]||'';
 dimension=dims().find(c=>/^(product|country|category|region)$/i.test(c))||dims()[0]||'';
 timeCol=S.cols.find(c=>c.type==='date')?.name;
 el('all-exports').disabled=false;
 el('source').textContent=source+' · '+version.slice(0,6);
 return true;
}
async function sample(page='Overview'){
 const token=++activeRun,previous=generation;
 if(current==='Import')Intake.reset();
 try{
  notice('Loading local tables…');
  const [cfg,r]=await Promise.all([resourceJSON('edition.json'),fetch('sample.csv')]);
  privateMode=cfg.private;
  if(!r.ok)throw Error('Could not open sample.');
  const text=await r.text();
  if(token!==activeRun||previous!==generation)return;
  if(await loadData(csv(text),privateMode?'UK retail · Q1 2011':'Synthetic retail · 2025',privateMode?'GBP · positive purchases':'USD · simulated',[],()=>token===activeRun,!privateMode))go(page);
 }catch(e){if(token===activeRun)notice(e.message,true)}
}
(async()=>{
 document.body.className=localStorage.getItem('rbTheme')==='dark'?'dark':'';el('theme').textContent=document.body.className?'Light mode':'Dark mode';
 Studio6.start();
 const first=Studio6.route();
 if(first==='Import'||first==='SQL trials'){
  go(first);
  try{privateMode=(await resourceJSON('edition.json')).private}catch(e){notice(e.message,true)}
 }else await sample(first);
 try{let r=await fetch('/api/health');if(r.ok&&(r.headers.get('content-type')||'').includes('json'))apiInfo=await r.json()}catch{}
})();
