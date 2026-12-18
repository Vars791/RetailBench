import os,tempfile,secrets
from fastapi.testclient import TestClient
with tempfile.TemporaryDirectory() as p:
    os.environ['REGISTRATION_CODE']=secrets.token_urlsafe(24)
    os.environ['SQLITE_PATH']=p+'/db'
    if os.getenv('TEST_PG'):
        import pgserver
        from pathlib import Path
        datadir=Path(p)/'dbdir'
        datadir.mkdir()
        server=pgserver.get_server(datadir)
        os.environ['DATABASE_URL']=server.get_uri()
    from backend.main import app
    with TestClient(app) as c:
        print(c.get('/api/health').json())
        assert c.get('/api/projects').status_code==401
        def login(n):
            form=dict(name=n,password=secrets.token_urlsafe(18),register=True,invite=os.environ['REGISTRATION_CODE'])
            res=c.post('/api/session',json=form)
            assert res.status_code==200,res.text
            return dict(Authorization='Bearer '+res.json()['token'])
        h=login('alpha')
        other=login('bravo')
        for rev in (1,2):
            assert c.post('/api/projects',json={'title':'demo','body':'{"x":1}'},headers=h).json()['version']==rev
        assert len(c.get('/api/projects',headers=h).json())==2
        assert c.get('/api/version?title=demo&rev=1',headers=other).status_code==404
        assert c.get('/api/version?title=demo&rev=2',headers=h).json()['x']==1
        assert c.delete('/api/session',headers=h).status_code==200
        assert c.get('/api/projects',headers=h).status_code==401
        print('Access controls, versioning and revocation passed')
    if os.getenv('TEST_PG'):server.cleanup()
