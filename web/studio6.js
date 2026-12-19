'use strict';
const Studio6=(()=>{
 const catalog={
  'Overview':'Start with your data and latest totals',
  'RetailBench AI':'Ask questions about your table and compare groups',
  'Auto analysis':'Explore any dataset, columns, trends and relationships',
  'Pie charts':'See category shares and download pie or donut charts',
  'SQL trials':'Compare queries on 72 generated cases',
  'Decision lab':'Practice retail decisions and compare markets',
  'Model arena':'Score parsers and review model performance',
  'Benchmarks':'Generate questions and answer keys',
  'Forecast lab':'Backtest next-week estimates',
  'Sales drivers':'Explain a change in revenue',
  'Store planner':'Explore prices, baskets and stock',
  'Customers':'Explore retention and value',
  'Geography':'Map country totals',
  'Experiments':'Compare groups with a statistical test',
  'Ask data':'Build and pin an analysis',
  'SQL studio':'Run a query on the active table',
  'Quality':'Inspect missing fields and duplicates',
  'Import':'Load a local dataset',
  'Projects':'Save or restore a version'
 };
 const sections={'SQL trials':'Evaluation','Forecast lab':'Retail analytics','Ask data':'Workspace'};
 const glyphs=Object.fromEntries(pages.map((p,i)=>[p,icons[i]]));
 glyphs['RetailBench AI']='M4 4h16v12H9l-5 4zM12 6v8M8 10h8';
 glyphs['Auto analysis']='M3 20h18M5 16V9h3v7M11 16V4h3v12M17 16v-5h3v5';
 glyphs['Pie charts']='M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8Z';
 glyphs['SQL trials']='M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM13 17l3 3 5-6';
 glyphs['Forecast lab']='M3 4v16h18M6 14l4-5 4 4M16 11l1-1M19 8l2-2';
 pages.splice(0,pages.length,...Object.keys(catalog));
 function slug(page){return page==='RetailBench AI'?'ai-assistant':page.toLowerCase().replaceAll(' ','-')}
 function route(){return pages.find(p=>slug(p)===location.hash.slice(1))||'Overview'}
 function active(page){
  const hash='#'+slug(page);
  if(location.hash!==hash)try{history.replaceState(null,'',hash)}catch{}
  document.title=page+' · RetailBench';
  el('nav').querySelectorAll('button').forEach((b,i)=>{
   b.classList.toggle('active',pages[i]===page);
   if(pages[i]===page){b.setAttribute('aria-current','page');b.scrollIntoView({block:'nearest',inline:'nearest'})}
   else b.removeAttribute('aria-current');
  });
 }
 function start(){
  el('nav').innerHTML=pages.map(p=>`${sections[p]?'<div class="small">'+sections[p]+'</div>':''}<button onclick="go('${p}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[p]}"/></svg>${p}</button>`).join('');
  addEventListener('hashchange',()=>{if(route()!==current)go(route())});
  addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
    e.preventDefault();openSearch()
   }
  });
 }
 function search(){
  const term=el('quick-search').value.trim().toLowerCase();
  const matches=pages.filter(p=>(p+' '+catalog[p]).toLowerCase().includes(term));
  el('quick-list').innerHTML=matches.map(p=>`<button onclick="el('quick').close();go('${p}')"><b>${p}</b><small>${catalog[p]}</small></button>`).join('')||'<p>No matching pages.</p>';
 }
 function openSearch(){
  el('quick').showModal();el('quick-search').value='';search();el('quick-search').focus();
  el('quick-search').onkeydown=e=>{if(e.key==='Enter')el('quick-list').querySelector('button')?.click()};
 }
 return {start,active,route,search,openSearch};
})();
const baseOverview=views.Overview;
views.Overview=()=>{
 baseOverview();
 el('app').insertAdjacentHTML('afterbegin',`<section class="rb-feature hero6">
  <div class="hero-copy"><small>RETAILBENCH 6.4 &nbsp; / &nbsp; SQL TRIALS</small>
  <h2>Can a better score hide a worse decision?</h2>
  <p>Compare two sets of queries on 72 synthetic cases. Inspect the rows behind each gain and regression.</p>
  <div class="actions">${btn('Ask AI',"go('RetailBench AI')")}${btn('Open SQL trials →',"go('SQL trials')")}${btn('Analyze your data',"go('Import')")}</div></div>
  <div class="hero-mini"><div class="row"><b>Demo · exact matches</b><span>Seed 791</span></div>
  ${[['A',24],['B',45]].map(([k,n])=>`<div class="hero-line"><b>${k}</b><div><i style="width:${100*n/72}%"></i></div><span>${n} / 72</span></div>`).join('')}
  <div class="hero-note">14 decisions went from right to wrong.</div></div></section>`);
};

