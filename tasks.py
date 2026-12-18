import sqlite3,json,csv
db=sqlite3.connect('output/retail.db')
rows=[]
def add(source,q,unit,sql,note):
    k=len(rows)%20
    v=db.execute(sql).fetchone()[0]
    assert v is not None
    rows.append(dict(id=f'RB{len(rows)+1:03}',family=k+1,level=['Beginner','Intermediate','Advanced','Expert'][sum(k>=x for x in (4,10,16))],source=source,question=q,unit=unit,answer=round(v,2),sql=sql,note=note))
for n,state in enumerate(['SP','RJ','MG','BA','PR']):
    m=f'2018-0{n+2}'
    u=f'2011-0{n+2}'
    prev=f'2018-0{n+1}'
    s=n+1
    def O(q,t,x,h):add('Brazil demo',q,t,x,h)
    def U(q,t,x,h):add('UK demo',q,t,x,h)
    def W(q,t,x,h):add('Store demo',q,t,x,h)
    a=f" from orders where status='delivered' and month='{m}'"
    b=f" from invoices where month='{u}'"
    c=f" from weekly where store={s}"
    e=f" from orders where state='{state}' and status='delivered'"
    O(f'How many delivered orders were purchased in {m}?','count','select count(*)'+a,'Use purchase month and count orders once.')
    U(f'What was signed transaction value in {u}, including adjustments?','GBP','select sum(net)'+b,'Negative quantities reduce value.')
    W(f'What was store {s}’s highest weekly sales value over the full sample?','USD','select max(sales)'+c,'Use one store and one week.')
    O(f'How many distinct buyers received delivered orders in {state} across all months?','count','select count(distinct buyer)'+e,'A buyer can have several orders.')
    O(f'For delivered purchases in {m}, what percentage arrived after the promised calendar day? Exclude missing dates.','%','select 100*avg(late)'+a,'Same-day deliveries are on time. Null flags are excluded.')
    O(f'In {state}, what was average merchandise value per delivered order, excluding freight?','BRL','select avg(goods)'+e,'The order is the denominator, even for multiple items.')
    U(f'What percentage of all transaction lines in {u} lacked a customer ID?','%','select 100.0*sum(lines*missing)/sum(lines)'+b,'Weight each invoice group by line count.')
    W(f'For store {s}, how much higher were mean holiday weekly sales than mean ordinary weekly sales? Use all weeks.','USD','select avg(case when holiday=1 then sales end)-avg(case when holiday=0 then sales end)'+c,'Subtract ordinary from holiday. A difference does not establish cause.')
    O(f'What percentage of delivered orders in {state} used multiple payment records?','%','select 100.0*sum(case when payments>1 then 1 else 0 end)/count(*)'+e,'Payment records differ from installment count.')
    U(f'For {u}, how much did positive non-cancellation gross sales exceed signed net value?','GBP','select sum(gross)-sum(net)'+b,'The gap can include other adjustments besides cancellations.')
    O(f'How much did delivered merchandise value grow from {prev} to {m}, as a percentage of the earlier month?','%',f"select 100.0*(sum(case when month='{m}' then goods end)/sum(case when month='{prev}' then goods end)-1) from orders where status='delivered'",'Use the earlier month as denominator and exclude freight.')
    O(f'How many buyers had their first observed delivered purchase in {m} and another delivered purchase on a later day within 30 days inclusive?','count',f"""with f as (select buyer,min(day) d from orders where status='delivered' group by buyer)
select count(distinct buyer) from f join orders using(buyer) where substr(d,1,7)='{m}' and status='delivered' and day>d and day<=date(d,'+30 days')""",'Count buyers once. First observed purchase may differ from lifetime first purchase.')
    W(f'For store {s} in the holdout, what is mean absolute error of the previous-week sales forecast?','USD',f'select avg(abs(sales-lag)) from holdout where store={s}','Take absolute values before averaging.')
    U(f'In {u}, what percentage of positive non-cancellation gross sales came from outside the United Kingdom?','%','select 100.0*sum(case when Country != "United Kingdom" then gross else 0 end)/sum(gross)'+b,'Use gross for both numerator and denominator.')
    O(f'In {state}, how much would summing each delivered order’s paid total once per item overstate payments? Include orders with both measures.','BRL','select sum((units-1)*paid)'+e+' and units is not null and paid is not null','A one-to-many join duplicates the order total.')
    W(f'For store {s}, how many weeks exceeded sales exactly 52 weeks earlier by more than 10%? Exclude unmatched weeks.','count','select count(*)'+c+' and sales>1.10*annual','Use a 52-row lag on a complete weekly series.')
    O(f'For {m} delivered purchases, how many percentage points does weighting by item count change the late rate? Report weighted minus unweighted, using known dates and item counts.','pp','select 100*(sum(late*units)/sum(units)-avg(late))'+a+' and late is not null and units is not null','Compare the same eligible orders under both weighting rules.')
    W(f'For store {s}, by what percentage did the weighted forecast reduce holdout MAE relative to the lag forecast? Negative means worse.','%',f'select 100*(1-avg(abs(sales-forecast))/avg(abs(sales-lag))) from holdout where store={s}','Compare both methods on exactly the same test weeks.')
    U(f'For {u}, compute the percentage-point change in UK share of net value if missing customer IDs are excluded. Report filtered minus original.','pp',"""select 100*(sum(case when missing=0 and Country='United Kingdom' then net else 0 end)/sum(case when missing=0 then net end)-sum(case when Country='United Kingdom' then net else 0 end)/sum(net))"""+b,'Recalculate both numerator and denominator after filtering.')
    O(f'For {m} vs {prev}, apply the expansion rule. Return 1 if delivered merchandise value grew AND the known-date late rate did not rise, −1 if value fell, otherwise 0.','code',f"""with t as (select month,sum(goods) v,avg(late) l from orders where status='delivered' group by month)
select case when x.v>y.v and x.l<=y.l then 1 when x.v<y.v then -1 else 0 end from t x,t y where x.month='{m}' and y.month='{prev}'""",'A sales increase alone cannot trigger expansion under this hypothetical policy.')
assert len({r['question'] for r in rows})==100
json.dump(rows,open('output/key.json','w'),ensure_ascii=False,indent=2)
with open('output/questions.csv','w',encoding='utf-8',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=['id','family','level','source','question','unit'],extrasaction='ignore')
    writer.writeheader()
    writer.writerows(rows)
with open('output/submission.csv','w',encoding='utf-8',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['id','answer'])
    writer.writerows((r['id'],'') for r in rows)
open('output/reference.sql','w').write('\n\n'.join('-- '+r['id']+' '+r['question']+'\n'+r['sql']+';' for r in rows))
