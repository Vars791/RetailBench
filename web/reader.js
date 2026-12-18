'use strict';
const Reader=(()=>{
 const blank=v=>v==null||typeof v==='string'&&v.trim()==='';
 const idLike=name=>/(^|[\s._-])(id|code|identifier|phone|mobile|zip|postcode|postal|pin|sku|isbn|ssn|roll(\s?no)?|serial|index)([\s._-]|$)/i.test(name.replace(/([a-z])([A-Z])/g,'$1 $2'))||/ID$/.test(name);
 function names(header,notes){
  if(!header.length||header.length>80)throw Error('Use 1–80 columns.');
  const used=new Set();
  return header.map((v,i)=>{
   const start=String(v??'').trim(),base=start.replace(/[\x00-\x1f]/g,' ').slice(0,94)||'Column '+(i+1);
   let name=base,n=1;
   while(used.has(name.toLowerCase())||/^(?:__proto__|constructor|prototype|rowid|oid|_rowid_)$/i.test(name))name=base+'_'+(++n);
   used.add(name.toLowerCase());
   if(name!==start)notes.push('Column '+(i+1)+' labeled “'+name+'”.');
   return name;
  });
 }
 function matrix(rows,notes=[]){
  const start=rows.findIndex(row=>row.some(v=>!blank(v)));
  if(start<0)throw Error('The table is empty.');
  const head=names(rows[start],notes),out=[];
  for(let i=start+1;i<rows.length;i++){
   const r=rows[i];if(!r.some(v=>!blank(v)))continue;
   if(r.length>head.length&&r.slice(head.length).some(v=>!blank(v)))throw Error('Row '+(i+1)+' has extra values. Check delimiters and quoting.');
   const record={};
   for(let j=0;j<head.length;j++)record[head[j]]=r[j]??null;
   out.push(record);
   if(out.length>100000)throw Error('Use at most 100,000 data rows.');
  }
  if(!out.length)throw Error('Add a header and at least one data row.');
  return {rows:out,notes};
 }
 function records(items){
  if(!Array.isArray(items)||items.length===0||items.length>100000)throw Error('Use a JSON array of 1–100,000 flat records.');
  const keys=new Set();
  for(const row of items){
   if(!row||Array.isArray(row)||typeof row!=='object')throw Error('Each JSON row must be an object.');
   for(const name of Object.keys(row)){
    if(row[name]!=null&&typeof row[name]==='object')throw Error('Nested JSON found in '+name+'. Use a flat table.');
    keys.add(name);
    if(keys.size>80)throw Error('Use at most 80 columns.');
   }
  }
  const notes=[],raw=[...keys],head=names(raw,notes);
  return {notes,rows:items.map(row=>{
   const result={};
   for(let i=0;i<head.length;i++)result[head[i]]=Object.hasOwn(row,raw[i])?row[raw[i]]:null;
   return result;
  })};
 }
 function parse(text,ext,parser){
  text=text.replace(/^\uFEFF/,'');
  if(!text.trim()||text.includes('\u0000'))throw Error('Provide a nonempty UTF-8 text table or an Excel workbook.');
  if(ext==='json'||ext==='auto'&&text.trimStart().startsWith('['))return records(JSON.parse(text));
  if(['jsonl','ndjson'].includes(ext)||ext==='auto'&&text.trimStart().startsWith('{'))return records(text.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x)));
  const parsed=parser.parse(text,{delimiter:ext==='tsv'?'\t':'',skipEmptyLines:'greedy',delimitersToGuess:[',','\t',';','|']});
  if(parsed.errors.some(x=>x.type==='Quotes'))throw Error('Check unmatched quote marks in the table.');
  return matrix(parsed.data);
 }
 function worksheet(sheet){
  if(!sheet?.rowCount||!sheet.columnCount)throw Error('This sheet is empty.');
  if(sheet.rowCount>100001||sheet.columnCount>80)throw Error('Use at most 100,000 rows plus headers and 80 columns.');
  let skipped=0;
  const rows=[];
  sheet.eachRow(row=>rows.push(Array.from({length:sheet.columnCount},(_,i)=>{
   const cell=row.getCell(i+1);
   let v=cell.value;
   if(v&&typeof v==='object'&&('formula' in v||'sharedFormula' in v)){
    v=cell.result;
    if(v==null){skipped++;v=null}
   }
   if(v instanceof Date)return v.toISOString().slice(0,10);
   if(v&&typeof v==='object')return cell.text;
   if(typeof v==='number'&&/^0{2,}$/.test(cell.numFmt)&&Number.isInteger(v))return String(v).padStart(cell.numFmt.length,'0');
   return v??null;
  })));
  return matrix(rows,skipped?[skipped+' formulas had no saved result and were read as blank.']:[]);
 }
 // Normalize only consistently formatted columns when explicitly selected.
 function formatNumbers(result){
  const {rows,notes}=result;
  for(const name of Object.keys(rows[0])){
   if(idLike(name))continue;
   const values=[];let ok=true,changed=false,unit=null;
   for(const r of rows){
    const raw=r[name];
    if(blank(raw)){values.push(null);continue}
    const m=String(raw).trim().match(/^([-+]?)([$€£₹]?)\s*(-?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(%)?$/);
    if(!m||m[1]&&m[3]||m[2]&&m[6]||/^0\d/.test(m[4])){ok=false;break}
    const symbol=m[2]||m[6]||'';
    if(unit!==null&&unit!==symbol){ok=false;break}
    unit=symbol;
    changed||=!!unit||m[4].includes(',');
    const v=Number((m[1]||m[3])+m[4].replaceAll(',','')+(m[5]||''));
    if(!Number.isFinite(v)){ok=false;break}
    values.push(v);
   }
   if(ok&&changed){
    rows.forEach((r,i)=>r[name]=values[i]);
    notes.push('Converted '+name+' to numbers'+(unit==='%'?' in percentage points':unit?' in '+unit:'')+'.');
   }
  }
  return result;
 }
 return {parse,worksheet,formatNumbers,idLike};
})();
if(typeof module!=='undefined')module.exports=Reader;
