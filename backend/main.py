"""Optional authenticated project store and server-side provider adapter."""
import os,json,hashlib,secrets,time,threading,re,sqlite3
from pathlib import Path
from contextlib import contextmanager,asynccontextmanager
from collections import defaultdict,deque
from fastapi import FastAPI,HTTPException,Request,Depends
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel,Field
import httpx
DSN=os.getenv('DATABASE_URL','')
ROOT=Path(os.getenv('STUDIO_ROOT','web'))
start=time.monotonic()
lock=threading.Lock()
attempts=defaultdict(deque)
totals={'requests':0,'errors':0,'generation_calls':0,'tokens':0}
@contextmanager
def db():
    if DSN:
        import psycopg
        con=psycopg.connect(DSN,connect_timeout=5)
    else:con=sqlite3.connect(os.getenv('SQLITE_PATH','studio.sqlite'),timeout=10)
    try:
        with con:
            yield lambda sql,args=():con.execute(sql.replace('?','%s') if DSN else sql,args)
    finally:con.close()
@asynccontextmanager
async def lifespan(app):
    with db() as q:
        q('CREATE TABLE IF NOT EXISTS people (username TEXT PRIMARY KEY,salt TEXT,proof TEXT)')
        q('CREATE TABLE IF NOT EXISTS tokens (digest TEXT PRIMARY KEY,username TEXT,expires BIGINT)')
        q('CREATE TABLE IF NOT EXISTS snapshots (username TEXT,title TEXT,rev INTEGER,stamp BIGINT,body TEXT,PRIMARY KEY(username,title,rev))')
    yield
app=FastAPI(lifespan=lifespan,docs_url=None,redoc_url=None)
@app.middleware('http')
async def track(request:Request,call):
    totals['requests']+=1
    if request.headers.get('content-length','0').isdigit() and int(request.headers.get('content-length','0'))>3000000:
        from fastapi.responses import JSONResponse
        return JSONResponse({'detail':'Request too large'},413)
    resp=await call(request)
    if resp.status_code>=400:totals['errors']+=1
    if request.url.path.startswith('/api/'):resp.headers['Cache-Control']='no-store'
    resp.headers['X-Content-Type-Options']='nosniff'
    return resp
def throttle(key,n):
    now=time.monotonic()
    with lock:
        a=attempts[key]
        while a and a[0]<now-60:a.popleft()
        if len(a)>=n:raise HTTPException(429,'Try again in a minute')
        a.append(now)
def digest(token):return hashlib.sha256(token.encode()).hexdigest()
def auth(request:Request):
    token=request.headers.get('authorization','').removeprefix('Bearer ')
    with db() as q:row=q('SELECT username FROM tokens WHERE digest=? AND expires>?',(digest(token),int(time.time()))).fetchone()
    if not row:raise HTTPException(401,'Sign in again')
    return row[0]
class Identity(BaseModel):
    name:str=Field(pattern=r'^[a-zA-Z0-9_-]{3,36}$')
    password:str=Field(min_length=12,max_length=128)
    register:bool=False
    invite:str=Field(default='',max_length=200)
@app.post('/api/session')
def session(x:Identity,request:Request):
    throttle('login:'+request.client.host,12)
    username=x.name.lower()
    with db() as q:
        row=q('SELECT salt,proof FROM people WHERE username=?',(username,)).fetchone()
        salt=row[0] if row else secrets.token_hex(16)
        proof=hashlib.scrypt(x.password.encode(),salt=bytes.fromhex(salt),n=2**15,r=8,p=1,maxmem=64*1024*1024).hex()
        if x.register:
            code=os.getenv('REGISTRATION_CODE','')
            if not code or not secrets.compare_digest(x.invite.encode(),code.encode()):raise HTTPException(403,'Registration requires a valid owner invite')
            if row:raise HTTPException(409,'Name already registered')
            q('INSERT INTO people VALUES (?,?,?)',(username,salt,proof))
        elif not row or not secrets.compare_digest(row[1],proof):raise HTTPException(401,'Invalid credentials')
        token=secrets.token_urlsafe(36)
        q('DELETE FROM tokens WHERE expires<=?',(int(time.time()),))
        q('INSERT INTO tokens VALUES (?,?,?)',(digest(token),username,int(time.time())+28800))
    return {'token':token,'username':username}
@app.delete('/api/session')
def logout(request:Request,user=Depends(auth)):
    with db() as q:q('DELETE FROM tokens WHERE digest=?',(digest(request.headers['authorization'].removeprefix('Bearer ')),))
    return {'signed_out':True}
class Save(BaseModel):
    title:str=Field(min_length=1,max_length=80)
    body:str=Field(max_length=2000000)
@app.post('/api/projects')
def save(x:Save,user=Depends(auth)):
    throttle('save:'+user,20)
    try:json.loads(x.body)
    except ValueError:raise HTTPException(400,'Provide JSON')
    with db() as q:
        if DSN:q('SELECT username FROM people WHERE username=? FOR UPDATE',(user,))
        else:q('BEGIN IMMEDIATE')
        rev=q('SELECT COALESCE(MAX(rev),0)+1 FROM snapshots WHERE username=? AND title=?',(user,x.title)).fetchone()[0]
        q('INSERT INTO snapshots VALUES (?,?,?,?,?)',(user,x.title,rev,int(time.time()),x.body))
    return {'version':rev}
@app.get('/api/projects')
def projects(user=Depends(auth)):
    with db() as q:return q('SELECT title,rev,stamp FROM snapshots WHERE username=? ORDER BY stamp DESC,rev DESC',(user,)).fetchall()
@app.get('/api/version')
def version(title:str,rev:int,user=Depends(auth)):
    with db() as q:r=q('SELECT body FROM snapshots WHERE username=? AND title=? AND rev=?',(user,title,rev)).fetchone()
    if not r:raise HTTPException(404,'Unknown version')
    return json.loads(r[0])
models=[s.strip() for s in os.getenv('MODELS','').split(',') if s.strip()][:5]
@app.get('/api/health')
def health():
    with db() as q:q('SELECT 1')
    return dict(ready=True,models=models,storage='PostgreSQL' if DSN else 'SQLite')
@app.get('/api/metrics')
def metrics(user=Depends(auth)):return dict(**totals,uptime=int(time.monotonic()-start))
class Prompt(BaseModel):
    question:str=Field(max_length=400)
    columns:list[str]=Field(min_length=1,max_length=80)
    model:str
@app.post('/api/predict')
async def predict(x:Prompt,user=Depends(auth)):
    if x.model not in models or any(len(c)>100 for c in x.columns):raise HTTPException(400,'Unknown model or columns')
    throttle('ai:'+user,15)
    url=os.getenv('MODEL_URL','http://127.0.0.1:11434/v1/chat/completions')
    if not url.startswith(('https://','http://127.0.0.1:','http://localhost:')):raise HTTPException(400,'Configure HTTPS or local inference')
    key=os.getenv('MODEL_KEY','')
    headers={'Authorization':'Bearer '+key} if key else {}
    payload=dict(model=x.model,temperature=0,max_tokens=120,messages=[dict(role='system',content='Return only JSON with op in sum,avg,min,max,count,distinct,missing and column equal to one supplied column name. Never output SQL.'),dict(role='user',content=json.dumps({'columns':x.columns,'question':x.question}))])
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            r=await client.post(url,headers=headers,json=payload)
            r.raise_for_status()
            data=r.json()
        plan=json.loads(data['choices'][0]['message']['content'])
        if plan['column'] not in x.columns or plan['op'] not in ('sum','avg','min','max','count','distinct','missing'):raise ValueError()
        tokens=int(data.get('usage',{}).get('total_tokens',0))
        totals['generation_calls']+=1
        totals['tokens']+=tokens
        return dict(op=plan['op'],column=plan['column'],tokens=tokens)
    except Exception:raise HTTPException(502,'No valid plan from that provider')
app.mount('/',StaticFiles(directory=ROOT,html=True),name='web')
