import pandas as pd, json,sys
def score(sub):
    key=pd.DataFrame(json.load(open('output/key.json')))
    if sub.id.duplicated().any() or not sub.id.isin(key.id).all(): raise ValueError('Duplicate or unknown question ID')
    t=key[['id','level','source','unit','answer']].merge(sub[['id','answer']].rename(columns={'answer':'submitted'}),how='left')
    x=pd.to_numeric(t.submitted,errors='coerce')
    t['correct']=(x-t.answer).abs()<=t.unit.isin(['count','code']).map({True:0,False:0.010000001})
    return t
if __name__=='__main__':
    t=score(pd.read_csv(sys.argv[1]))
    t.to_csv('output/results.csv',index=False)
    print(t.correct.sum(),'/ 100')
    print(t.groupby('level').correct.agg(['sum','size']))
