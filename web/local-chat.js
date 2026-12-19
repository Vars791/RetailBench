'use strict';
const LocalChat=(()=>{
 const num=x=>x==null||!Number.isFinite(x)?'no numeric result':x.toLocaleString('en-US',{maximumFractionDigits:4});
 const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function answer(raw,state,m,g){
  const fields=state.cols,q=norm(raw).replace(/^(please |what is (the )?|show (me )?(the )?|give me (the )?)/,'');
  const rows=state.rows.length,missing=fields.reduce((n,f)=>n+f.missing,0);
  const selected=fields[m],group=fields[g];
  const help='I can calculate simple statistics locally. Try “row count”, “summarize” or “average” followed by a numeric column name. For more complex questions, review the summary and use Copy prompt with ChatGPT.';
  const profile=f=>f.name+' ranges from '+num(f.min)+' to '+num(f.max)+', with a mean of '+num(f.average)+' across '+num(rows-f.missing)+' nonblank values.';
  if(/^(summari[sz]e( this dataset( in three points)?)?|summary|overview|describe (this )?(data|dataset))$/.test(q)){
   return '1. '+num(rows)+' rows across '+fields.length+' columns.\n2. '+num(missing)+' blank cells and '+num(state.duplicate)+' repeated rows.\n3. '+
    (selected?profile(selected):'There are '+fields.filter(f=>f.type==='numeric').length+' numeric columns.');
  }
  if(/^((what )?data quality issues should i check first|quality|data quality|missing( values)?|which columns have the most blanks|blanks|nulls|duplicates|repeated rows)$/.test(q)){
   const ranked=fields.filter(f=>f.missing).sort((a,b)=>b.missing-a.missing).slice(0,4);
   return num(missing)+' blank cells and '+num(state.duplicate)+' repeated rows.'+
   (ranked.length?'\nMost blanks by column\n'+ranked.map(f=>f.name+' — '+num(f.missing)+' ('+num(100*f.missing/rows)+'%)').join('\n'):'')+
   (state.duplicate?'\nCheck whether repeated rows are valid events before removing them.':'');
  }
  if(/^(how many (rows|records)( are there)?|rows|row count|count rows|count|number of rows|total rows)$/.test(q))return num(rows)+' rows.';
  if(selected&&q==='explain the range and average of '+norm(selected.name))return profile(selected);
  if(group&&q==='which '+norm(group.name)+' group has the highest '+(selected?'total '+norm(selected.name):'row count')){
   return compute({op:selected?'sum':'count',column:selected?.name||fields[0].name,by:group.name});
  }
  const match=q.match(/^(total|sum|mean|avg|average|max|maximum|highest|min|minimum|lowest|unique|distinct|missing|count|rows)(?: of)?(?: (.+))?$/u);
  if(!match)return help;
  const op=({total:'sum',mean:'avg',average:'avg',maximum:'max',highest:'max',minimum:'min',lowest:'min',unique:'distinct',rows:'count'})[match[1]]||match[1];
  const parts=(match[2]||'').split(/\s+(?:by|per)\s+/);
  const resolve=s=>{const a=fields.filter(f=>norm(f.name)===s);return a.length===1?a[0]:null};
  if(parts.length>2)return help;
  let col=parts[0]?resolve(parts[0]):selected,by=parts[1]?resolve(parts[1]):null;
  if(op==='count'&&/^(by|per) /.test(parts[0])){by=resolve(parts[0].slice(parts[0].indexOf(' ')+1));if(!by)return help;col=fields[0]}
  if(!col||(parts[1]&&!by))return help;
  if(op==='count'&&!by)return help;
  return compute({op,column:col.name,by:by?.name});
  function compute(plan){
   const label=plan.op==='count'?'Row count':({sum:'Total',avg:'Average',max:'Maximum',min:'Minimum',missing:'Blanks in',distinct:'Distinct values in'}[plan.op]+' '+plan.column);
   const {values}=state.run(plan);
   if(!plan.by)return label+' — '+num(values[0][0])+'.';
   const top=values.slice(0,8);
   return label+' by '+plan.by+' · '+top.length+' of '+num(values.length)+' groups, highest first\n'+top.map(([k,v])=>(k==null?'(Missing)':String(k).slice(0,100))+' — '+num(v)).join('\n');
  }
 }
 return {answer};
})();
if(typeof module!=='undefined')module.exports=LocalChat;
