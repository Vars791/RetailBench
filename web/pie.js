'use strict';
// A chart describes shares of one additive total. Input groups come from Explore.aggregate.
const Pie=(()=>{
 const colors=['#087865','#4267bd','#f5ac50','#8655a2','#c34a5a','#2f899e','#a9cd56','#b15b28','#416b36','#d981ac'];
 const ink=['white','white','#242e34','white','white','white','#18292d','white','white','#18292d'];
 function parts(groups,requested='rows',limit=7){
  if(!Number.isInteger(limit)||limit<2||limit>10)throw Error('Choose between 2 and 10 slices.');
  if(!groups.length)return null;
  let reason='',total=0,all=0,known=0,negative=false;
  for(const g of groups){
   all+=g.rows;known+=g.n;total+=g.sum;
   if(g.sum<0)negative=true;
  }
  if(requested==='sum'){
   if(negative)reason='A category has a negative total.';
   else if(!Number.isFinite(total))reason='The total exceeds the chart range.';
   else if(total<=0)reason='There is no positive total.';
  }
  const mode=requested==='sum'&&!reason?'sum':'rows';
  if(mode==='rows')total=all;
  if(!Number.isFinite(total)||total<=0)return null;
  // Keep only the largest slices. The rest of the total belongs in one combined slice.
  const top=[];
  let positive=0,tail=0,tailRows=0;
  for(const g of groups){
   const v=g[mode];if(!(v>0))continue;
   positive++;
   const item={name:g.key==null?'(Missing)':String(g.key),value:v,rows:g.rows,missing:g.key==null};
   let i=top.length;
   while(i&&top[i-1].value<v)i--;
   top.splice(i,0,item);
   if(top.length>limit){const cut=top.pop();tail+=cut.value;tailRows+=cut.rows}
  }
  if(positive>limit){
   const last=top.pop(),other=positive-limit+1;
   top.push({name:'Other ('+other+' groups)',other,value:last.value+tail,rows:last.rows+tailRows});
  }
  const seen=new Set();
  let offset=0;
  const items=top.map((a,i)=>{
   let name=a.name;
   while(seen.has(name))name+=' · '+(i+1);
   seen.add(name);
   const start=offset,share=a.value/total;
   offset+=share;
   return {...a,name,start,end:i===top.length-1?1:Math.min(offset,1),share,
    color:a.other?'#758597':colors[i],text:a.other?'white':ink[i]};
  });
  return {mode,reason,total,items,omitted:groups.length-positive,blanks:all-known,all};
 }
 function percent(x){
  if(x>0&&x<.0005)return '<0.1%';
  if(x<1&&x>=.9995)return '>99.9%';
  return (100*x).toFixed(1).replace(/\.0$/,'')+'%';
 }
 function point(f,r){
  return [170+r*Math.sin(2*Math.PI*f),170-r*Math.cos(2*Math.PI*f)];
 }
 function shape(item,hole){
  const {start,end}=item;
  const big=end-start>.5?1:0;
  const pt=(f,r)=>point(f,r).join(' ');
  if(start===0&&end===1){
   const full=r=>`M170 ${170-r}a${r} ${r} 0 1 1 0 ${2*r}a${r} ${r} 0 1 1 0 ${-2*r}Z`;
   return full(155)+(hole?full(88):'');
  }
  return `M${pt(start,155)} A155 155 0 ${big} 1 ${pt(end,155)} `+
   (hole?`L${pt(end,88)} A88 88 0 ${big} 0 ${pt(start,88)} Z`:'L170 170Z');
 }
 return {parts,percent,shape,point};
})();
if(typeof module!=='undefined')module.exports=Pie;
