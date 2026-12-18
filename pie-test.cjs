'use strict';
const assert=require('node:assert/strict');
const P=require('./web/pie'), E=require('./web/explore');
const grouped=rows=>E.aggregate(rows,0,1,'Mean');
const g=grouped([['West',10],['East',20],['West',null],[null,10]]);
const sum=P.parts(g,'sum');
assert.equal(sum.total,40);
assert.equal(sum.blanks,1);
assert.equal(sum.items.find(x=>x.name==='East').share,.5);
assert.equal(sum.items.find(x=>x.name==='(Missing)').share,.25);
assert.equal(P.parts(g).items.find(x=>x.name==='West').share,.5);
for(const v of [[-2,4],[0,0],[null,null],[1e308,1e308]]){
 const result=P.parts(grouped(v.map((x,i)=>[i,x])),'sum');
 assert.equal(result.mode,'rows');
 assert.ok(result.reason);
 assert.equal(result.total,2);
}
const many=P.parts(grouped(Array.from({length:10},(_,i)=>[i,i+1])),'sum',4);
assert.equal(many.total,55);
assert.deepEqual(many.items.map(x=>x.value),[10,9,8,28]);
assert.equal(many.items.at(-1).other,7);
const only=P.parts(grouped([['A',3],['B',0]]),'sum');
assert.equal(only.omitted,1);
assert.equal(only.items.length,1);
assert.equal(P.shape(only.items[0],false).split('a').length,3);
assert.equal(P.shape(only.items[0],true).split('a').length,5);
assert.equal(P.parts([]),null);
assert.equal(P.percent(.00001),'<0.1%');
assert.equal(P.percent(.99999),'>99.9%');
assert.throws(()=>P.parts(g,'sum',0));
for(const n of [1,4,7,8,10,11,120,50000]){
 const data=Array.from({length:n},(_,i)=>({key:i,rows:1+i%6,sum:1+(53*i)%227,n:1}));
 for(const mode of ['sum','rows'])for(const limit of [4,7,10]){
  const {items,total}=P.parts(data,mode,limit);
  assert.equal(total,data.reduce((v,x)=>v+x[mode],0));
  assert.equal(items.length,Math.min(n,limit));
  assert.equal(items.reduce((v,x)=>v+x.value,0),total);
  assert.ok(Math.abs(items.reduce((v,x)=>v+x.share,0)-1)<1e-12);
  assert.equal(items.at(-1).end,1);
  for(const x of items)assert.doesNotMatch(P.shape(x,true),/Infinity|NaN/);
 }
}
console.log('Pie charts passed counts, sums, missing data, fallback, SVG and grouping through 50,000 categories.');
