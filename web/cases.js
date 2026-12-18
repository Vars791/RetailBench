'use strict';
// All Decision lab tables are authored examples. Each row function is independent of SQL.
const Casebook=(()=>{
 const sum=a=>a.reduce((n,x)=>n+x,0);
 const cases=[
 {id:'order',name:'Free shipping',ttl:24,owner:'Merchandising',
  prompt:'Does average order value reach $60 in sample B? Each row is one line of an order.',
  unit:'$',threshold:60,actions:['Offer shipping','Hold offer'],
  fields:['OrderID','Sales'],samples:[
   [['A',32],['B',48]],
   [['A',30],['A',40],['B',60],['C',40],['C',40]],
   [['X',90],['X',10],['X',20],['Y',0]]],
  starter:'SELECT AVG(Sales) FROM data',
  answer:'SELECT SUM(Sales) / COUNT(DISTINCT OrderID)\nFROM data',
  metric:r=>sum(r.map(x=>x.Sales))/new Set(r.map(x=>x.OrderID)).size,
  why:'One basket can have several lines. Dividing $210 by five lines yields $42. Dividing by three orders yields $70.'},
 {id:'stock',name:'Reorder point',ttl:1,owner:'Inventory',
  prompt:'Can the store promise 20 units in sample B? Subtract all reserved units from on-hand stock across bins.',
  unit:' units',threshold:20,actions:['Accept order','Decline order'],
  fields:['Bin','OnHand','Reserved'],samples:[
   [['East',12,0],['West',11,0]],[['East',15,9],['West',14,5]],[['East',30,3],['West',5,0]]],
  starter:'SELECT SUM(OnHand) FROM data',
  answer:'SELECT SUM(OnHand - Reserved) FROM data',
  metric:r=>sum(r.map(x=>x.OnHand-x.Reserved)),
  why:'Existing reservations already claim 14 of the 29 units. Offering 20 would oversell by five.'},
 {id:'returns',name:'Returns & incentives',ttl:72,owner:'Finance',
  prompt:'Does sample B clear the $200 net sales target? Refunds are recorded as negative amounts.',
  threshold:200,unit:'$',actions:['Pay bonus','Withhold bonus'],fields:['Entry','Amount'],samples:[
   [['Sale',125],['Sale',110]],[['Sale',160],['Sale',90],['Refund',-75]],[['Sale',320],['Refund',-120]]],
  starter:'SELECT SUM(Amount) FROM data WHERE Amount > 0',
  answer:'SELECT SUM(Amount) FROM data',
  metric:r=>sum(r.map(x=>x.Amount)),
  why:'The $75 refund reduces gross sales of $250 to $175. Filtering negative entries rewards sales that did not stick.'},
 {id:'cutoff',name:'Late arrivals',ttl:6,owner:'Operations',
  prompt:'By the end of January 31, 2025, were at least 100 units of January demand known in B? Both dates are UTC calendar days.',
  threshold:100,unit:' units',actions:['Add a shift','Keep roster'],fields:['Sold','Logged','Units'],samples:[
   [['2025-01-01','2025-01-02',110]],[['2025-01-09','2025-01-10',80],['2025-01-31','2025-02-01',40]],
   [['2024-12-30','2025-01-02',100],['2025-01-31','2025-01-31',101],['2025-01-15','2025-02-04',13],['2025-02-01','2025-02-01',30]]],
  starter:"SELECT SUM(Units) FROM data\nWHERE Sold BETWEEN '2025-01-01' AND '2025-01-31'",
  answer:"SELECT SUM(Units) FROM data\nWHERE Sold BETWEEN '2025-01-01' AND '2025-01-31'\n  AND Logged <= '2025-01-31'",
  metric:r=>sum(r.filter(x=>x.Sold.startsWith('2025-01')&&x.Logged<'2025-02-01').map(x=>x.Units)),
  why:'The 40 units sold on January 31 appeared in the system the next day. Including them leaks future information into the decision.'},
 {id:'rate',name:'Campaign conversion',ttl:168,owner:'Growth',
  prompt:'Did at least 10% of all visitors buy in sample B? Channels have disjoint visitors. Return percentage points, so 10 means 10%.',
  threshold:10,unit:'%',actions:['Scale campaign','Pause expansion'],fields:['Channel','Visitors','Buyers'],samples:[
   [['Email',100,15],['Search',100,11]],[['Email',10,4],['Search',990,46]],[['Email',5,0],['Search',195,22]]],
  starter:'SELECT AVG(100.0 * Buyers / Visitors) FROM data',
  answer:'SELECT 100.0 * SUM(Buyers) / SUM(Visitors) FROM data',
  metric:r=>100*sum(r.map(x=>x.Buyers))/sum(r.map(x=>x.Visitors)),
  why:'A ten-person email group has little weight in a pool of 1,000 visitors. Fifty buyers imply a 5% conversion rate.'},
 {id:'buyers',name:'Loyalty launch',ttl:720,owner:'Retention',
  prompt:'Does sample B have at least three distinct known buyers? A missing ID cannot be attributed to a buyer.',
  threshold:3,unit:' buyers',actions:['Open cohort','Wait for more'],fields:['Receipt','Buyer'],samples:[
   [['R1','A'],['R2','B'],['R3','C']],[['R4','D'],['R5','D'],['R6',null],['R7','E']],
   [['R8',null],['R9','D'],['R10','E'],['R11','F'],['R12','G']]],
  starter:'SELECT COUNT(*) FROM data',
  answer:'SELECT COUNT(DISTINCT Buyer) FROM data',
  metric:r=>new Set(r.map(x=>x.Buyer).filter(x=>x!=null)).size,
  why:'Four receipts represent two identified buyers. The second purchase by D and the anonymous receipt add no known buyer.'}
 ];
 for(const c of cases)c.tables=c.samples.map(rows=>rows.map(row=>Object.fromEntries(c.fields.map((key,i)=>[key,row[i]]))));
 function check(c,i,rows){
  const expected=c.metric(c.tables[i]);
  const value=rows?.length===1&&rows[0].length===1?rows[0][0]:null;
  return {expected,value,pass:Number.isFinite(value)&&Math.abs(value-expected)<=1e-6};
 }
 function decision(c,i){return c.metric(c.tables[i])>=c.threshold?0:1}
 return {cases,check,decision};
})();
if(typeof module!=='undefined')module.exports=Casebook;
