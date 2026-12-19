'use strict';
const LocalChat=(()=>{
 const num=x=>x==null||!Number.isFinite(x)?'no numeric result':x.toLocaleString('en-US',{maximumFractionDigits:4});
 const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 // A small multinomial naive Bayes classifier routes paraphrases to local analyses.
 // Its examples contain no customer data. SQL and row checks compute all answers.
 const examples={
  overview:['summarize this dataset','summary of the table','give an overview','describe the data','quick overview of the file','summarise my dataset','what does the data show','key insights and highlights'],
  quality:['check data quality','are any values missing','show nulls or blanks','missing values and repeated rows','find duplicate records','which columns have the most blanks','what data quality issues should i check first','duplicates','missing','data quality report'],
  count:['row count','how many records are there','number of rows','total rows','count records','how big is the table','how many entries','count','rows']
 };
 const vocab=new Set(),classes=Object.entries(examples).map(([intent,phrases])=>{
  let n=0;const freq=new Map();
  for(const p of phrases)for(const w of p.split(' ')){freq.set(w,(freq.get(w)||0)+1);vocab.add(w);n++}
  return {intent,freq,n};
 });
 function intent(text){
  const words=norm(text).split(' ').filter(w=>vocab.has(w));
  if(!words.length)return null;
  const scores=classes.map(c=>({intent:c.intent,score:words.reduce((s,w)=>s+Math.log(((c.freq.get(w)||0)+.3)/(c.n+.3*vocab.size)),0)})).sort((a,b)=>b.score-a.score);
  return scores[0].score-scores[1].score>.42?scores[0].intent:null;
 }
 const labels={sum:'Total',avg:'Average',max:'Maximum',min:'Minimum',missing:'Blanks in',distinct:'Distinct values in'};
 function answer(raw,state,m,g,previous=null){
  const fields=state.cols,rows=state.rows.length,selected=fields[m];
  const q=norm(raw).replace(/^(?:(?:please|can you|could you|tell me|give me|show me|show|what is|what are|the) )+/,'');
  const missing=fields.reduce((n,f)=>n+f.missing,0);
  const help={text:'I couldn’t match that to a calculation. Try “summarize”, “missing values” or '+(selected?'“average '+selected.name+'”':'“row count”')+'. For filters and date ranges, use SQL studio.',help:true};
  const resolve=s=>{
   const hits=fields.filter(f=>norm(f.name)===s);
   return hits.length===1?hits[0]:null;
  };
  const profile=f=>f.name+' ranges from '+num(f.min)+' to '+num(f.max)+', with an average of '+num(f.average)+' across '+num(rows-f.missing)+' nonblank values.';
  if(/^(hi|hello|hey|help|what can you do)$/.test(q))return {text:'I can summarize this table, check for missing values and compare groups. Choose a question below or type a calculation using a column name.'};
  if(selected&&q==='explain the range and average of '+norm(selected.name))return {text:profile(selected)};
  const follow=q.match(/^(?:now |and )?(?:break (?:it|that) down )?(?:by|per) (.+)$/);
  if(follow){
   const field=resolve(follow[1]);
   if(!field||!previous)return help;
   return compute({...previous,by:field.name});
  }
  if(previous&&/^(overall|without grouping)$/.test(q))return compute({...previous,by:undefined});
  const rank=q.match(/^which (.+?) (?:has|had|have|recorded|generated) (?:the )?(highest|lowest|most|least|largest|smallest) (.+)$/);
  if(rank){
   const field=resolve(rank[1])||resolve(rank[1].replace(/ group$/,''));
   const count=/^(rows|records|row count|entries)$/.test(rank[3]);
   const target=resolve(rank[3].replace(/^(total|average|mean|sum of) /,''));
   if(!field||!count&&target?.type!=='numeric')return help;
   return compute({column:count?fields[0].name:target.name,op:count?'count':/^(average|mean) /.test(rank[3])?'avg':'sum',by:field.name},/^(lowest|least|smallest)$/.test(rank[2]));
  }
  // Only classify standalone requests. Never silently ignore a filter or a column.
  const simple=q.split(' ').every(w=>vocab.has(w)||['my','me','us','all','your','basic','brief','please','provide','some','dataset','there','a','about','this','is','in','three','points','on','our','any','me','how','do','we','have'].includes(w));
  const kind=simple?intent(q):null;
  if(kind==='overview')return {text:num(rows)+' rows across '+fields.length+' columns.\n'+num(missing)+' blank cells and '+num(state.duplicate)+' repeated rows.\n'+
    (selected?profile(selected):'There are '+fields.filter(f=>f.type==='numeric').length+' numeric columns.')};
  if(kind==='quality'){
   const ranked=fields.filter(f=>f.missing).sort((a,b)=>b.missing-a.missing).slice(0,4);
   return {text:num(missing)+' blank cells and '+num(state.duplicate)+' repeated rows.'+
   (ranked.length?'\nMost blanks by column\n'+ranked.map(f=>f.name+' — '+num(f.missing)+' ('+num(100*f.missing/rows)+'%)').join('\n'):'')+
   (state.duplicate?'\nCheck whether repeated rows are valid events before removing them.':'')};
  }
  if(kind==='count')return compute({op:'count',column:fields[0].name});
  let request=q.replace(/^compare /,'').replace(/^row count /,'count ');
  const top=request.match(/^(top|bottom) (\d+) (.+?) by (.+)$/);
  if(top){
   const cat=resolve(top[3]),n=Number(top[2]),col=resolve(top[4].replace(/^(total|average|mean) /,''));
   if(!cat||col?.type!=='numeric'||n<1||n>20)return help;
   return compute({op:/^(average|mean) /.test(top[4])?'avg':'sum',column:col.name,by:cat.name},top[1]==='bottom',n);
  }
  const parts=request.split(/\s+(?:by|per)\s+/);
  if(parts.length>2)return help;
  const by=parts[1]?resolve(parts[1]):null;
  if(parts[1]&&!by)return help;
  const match=parts[0].match(/^(total|sum|mean|avg|average|max|maximum|highest|min|minimum|lowest|unique|distinct|missing|count|rows)(?: of)?(?: (.+))?$/);
  const word=match?.[1]||(by?'sum':'');
  if(!word)return help;
  const op=({total:'sum',mean:'avg',average:'avg',maximum:'max',highest:'max',minimum:'min',lowest:'min',unique:'distinct',rows:'count'})[word]||word;
  if(op==='count')return match?.[2]?help:compute({op,column:fields[0].name,by:by?.name});
  const col=match?(match[2]?resolve(match[2]):selected):resolve(parts[0]);
  if(!col||(!['distinct','missing'].includes(op)&&col.type!=='numeric'))return help;
  return compute({op,column:col.name,by:by?.name});
  function compute(plan,low=false,limit=8){
   const label=plan.op==='count'?'Row count':labels[plan.op]+' '+plan.column;
   const {values,sql}=state.run(plan);
   if(!plan.by)return {text:label+' — '+num(values[0][0])+'.',plan,sql};
   const usable=values.filter(r=>Number.isFinite(r[1]));
   if(!usable.length)return {text:'There are no numeric results for these groups.',sql};
   if(low)usable.reverse();
   const shown=usable.slice(0,limit).map(([key,value])=>({name:key==null?'(Missing)':String(key),value}));
   const first=shown[0],tied=usable.filter(r=>r[1]===first.value).length;
   const text=first.name+' '+(tied>1?'ties with '+(tied-1)+' other group'+(tied===2?'':'s')+' for':'has')+' the '+(low?'lowest':'highest')+' '+label+' at '+num(first.value)+'.';
   return {text,plan,sql,shown,caption:label+' by '+plan.by+' · '+shown.length+' of '+values.length+' groups'+(low?' · lowest first':'')};
  }
 }
 return {answer,intent,num};
})();
if(typeof module!=='undefined')module.exports=LocalChat;
