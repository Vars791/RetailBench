"""Create an independent artificial dataset. No external inputs."""
import random,sqlite3,datetime as dt,math
from pathlib import Path
Path('output').mkdir(exist_ok=True)
rng=random.Random(20261218)
db=sqlite3.connect('output/retail.db')
db.executescript('''
drop table if exists orders;
drop table if exists invoices;
drop table if exists weekly;
drop table if exists holdout;
create table orders(state text,day text,month text,buyer int,status text,goods real,freight real,units int,paid real,payments int,late int);
create table invoices(month text,Country text,cancel int,missing int,net real,gross real,lines int);
create table weekly(store int,day text,sales real,holiday int,lag real,annual real);
create table holdout(store int,day text,sales real,holiday int,lag real,annual real,forecast real);
''')
for i in range(240):
    day=(dt.date(2018,1,1)+dt.timedelta(i)).isoformat()
    for _ in range(rng.randrange(14,42)):
        s=rng.choice(['SP','RJ','MG','BA','PR'])
        buyer=rng.randint(1,3900)
        status=rng.choices(['delivered','canceled'],weights=[95,5])[0]
        qty=rng.choice([1,1,1,2,3])
        value=round(rng.uniform(25,168)*qty,2)
        fee=round(rng.uniform(5,25),2)
        late=int(rng.random()<[.06,.07,.17,.04,.05,.11,.10,.08][int(day[5:7])-1]) if status=='delivered' else None
        db.execute('insert into orders values(?,?,?,?,?,?,?,?,?,?,?)',(s,day,day[:7],buyer,status,value,fee,qty,value+fee,rng.choice([1,1,1,2]),late))
    for _ in range(22):
        country=rng.choice(['United Kingdom']*6+['France','Germany'])
        cancel=int(rng.random()<.09)
        price=round(rng.uniform(5,350),2)
        db.execute('insert into invoices values(?,?,?,?,?,?,?)',('2011'+day[4:7],country,cancel,int(rng.random()<.25),-price if cancel else price,0 if cancel else price,rng.randint(1,9)))
for s in range(1,11):
    history=[]
    for i in range(120):
        holiday=int(i%52 in (3,43,48))
        sales=round((300000+50000*s)*(1+.15*math.sin(i*.12)+.25*holiday+rng.uniform(-.10,.10)),2)
        row=(s,(dt.date(2010,1,1)+dt.timedelta(weeks=i)).isoformat(),sales,holiday,history[-1] if i else None,history[-52] if i>=52 else None)
        db.execute('insert into weekly values(?,?,?,?,?,?)',row)
        if i>=103:
            db.execute('insert into holdout values(?,?,?,?,?,?,?)',row+(round(.7*history[-52]+.3*history[-1],2),))
        history.append(sales)
db.commit()
db.execute('vacuum')
