"""Synthetic sales generator and optional local explanations."""
import random,math,json,datetime as dt
from pathlib import Path
def synthetic_rows():
    rng=random.Random(745)
    catalog=[('Trail shoes',105),('Water bottle',25),('Day pack',75),('Rain jacket',130),('Socks',14),('Cap',19),('Trekking poles',65),('Headlamp',32)]
    countries=['India','United States of America','Germany','Canada','Brazil','Australia','France','Japan','United Kingdom','South Africa']
    rows=[]
    for n in range(2400):
        day=dt.date(2025,1,1)+dt.timedelta(days=n//10)
        buyer=rng.randrange(1,801)
        country=countries[buyer%10]
        group='A' if n%2==0 else 'B'
        items=rng.sample(range(8),rng.choices([1,2,3],[4,4,2])[0])
        if 0 in items and 4 not in items and rng.random()<.58:items.append(4)
        for i in items:
            product,base=catalog[i]
            price=round(base*rng.choice([.8,.9,1.0,1.0,1.1]),2)
            units=1+int(rng.random()<.2+.07*(group=='B'))+int(rng.random()<.22*(price<base))
            rows.append(dict(Date=str(day),Country=country,Product=product,Buyer='C'+str(buyer),OrderID='T'+str(n),Group=group,Units=units,Price=price,Sales=round(units*price,2),Profit=round(units*(price-base*.58),2)))
    return rows
def synthetic():
    import pandas as pd
    return pd.DataFrame(synthetic_rows())
def explain(x,y,hold):
    import numpy as np,shap
    from sklearn.ensemble import RandomForestRegressor
    model=RandomForestRegressor(n_estimators=60,max_depth=6,min_samples_leaf=6,random_state=17).fit(x,y)
    view=hold.iloc[:60]
    exp=shap.TreeExplainer(model)(view)
    assert np.allclose(exp.base_values.ravel()+exp.values.sum(1),model.predict(view))
    return dict(features=list(x.columns),values=exp.values.round(4).tolist(),base=float(exp.base_values.ravel()[0]),pred=model.predict(view).round(2).tolist(),n=len(x))
def demo():
    import pandas as pd
    d=synthetic()
    d.to_csv('web/sample.csv',index=False)
    def snap(offset):
        cutoff=pd.Timestamp('2025-01-01')+pd.Timedelta(days=offset)
        dates=pd.to_datetime(d.Date)
        past=d[(dates<cutoff)&(dates>=cutoff-pd.Timedelta(days=60))]
        future=d[(dates>=cutoff)&(dates<cutoff+pd.Timedelta(days=60))]
        x=past.groupby('Buyer').agg(days=('Date','max'),orders=('OrderID','nunique'),spend=('Sales','sum'))
        x.days=(cutoff-pd.to_datetime(x.days)).dt.days
        return x,future.groupby('Buyer').Sales.sum().reindex(x.index,fill_value=0)
    x,y=snap(60)
    explanation=explain(x,y,snap(180)[0])
    explanation.update(label='Simulated 60-day spend · USD',source='Synthetic sales')
    Path('web/explain.json').write_text(json.dumps(explanation))
if __name__=='__main__':demo()
