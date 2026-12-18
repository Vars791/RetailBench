async function loadData(d,name,unit){
 if(!Array.isArray(d)||!d.length||d.some(r=>!r||Array.isArray(r)||typeof r!=='object'||Object.values(r).some(v=>v!==null&&typeof v==='object')))throw Error('Use flat records.');
 const epoch=++generation,serialized=JSON.stringify(d);
 if(serialized.length>24000000)throw Error('Expanded data exceeds the local limit.');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized));
 if(epoch!==generation)return;
 let next=Core.prepare(SQL,d),tasks=Core.benchmarks(next);
 if(S)S.db.close();S=next;data=d;source=name;currency=unit;jobs=tasks;pin=[];historyLog=[];results=[];
 version=Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,12);
 measure=numeric().find(c=>/^(sales|revenue|amount|total)$/i.test(c))||numeric()[0]||'';
 dimension=dims().find(c=>/^(product|country|category|region)$/i.test(c))||dims()[0]||'';
 timeCol=S.cols.find(c=>c.type==='date')?.name;
 el('source').textContent=source+' · '+version.slice(0,6);
}
async function sample(){
 try{
 notice('Loading local tables…');const r=await fetch('sample.csv');if(!r.ok)throw Error('Could not open sample.');
 await loadData(csv(await r.text()),privateMode?'UK retail · Q1 2011':'Synthetic retail · 2025',privateMode?'GBP · positive purchases':'USD · simulated');
 go('Overview')
 }catch(e){notice(e.message,true)}
}
(async()=>{
 document.body.className=localStorage.getItem('rbTheme')==='dark'?'dark':'';el('theme').textContent=document.body.className?'Light mode':'Dark mode';
 el('nav').innerHTML=pages.map((p,i)=>'<button onclick="go(\''+p+'\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+p+'</button>').join('');
 try{const cfg=await fetch('edition.json').then(r=>r.json());privateMode=cfg.private;
 if(privateMode)modelStats=await fetch('audit.json').then(r=>r.json());
 SQL=await initSqlJs();await sample();
 }catch(e){notice(e.message,true)}
 try{let r=await fetch('/api/health');if(r.ok&&(r.headers.get('content-type')||'').includes('json'))apiInfo=await r.json()}catch{}
})();
