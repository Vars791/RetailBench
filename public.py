from embed import *
if not Path('vendor/sql-asm.js').exists():
    Path('vendor/sql-asm.js').write_bytes(Path('node_modules/sql.js/dist/sql-asm.js').read_bytes())
import sqlite3,zipfile
db=sqlite3.connect('output/retail.db')
rows=db.execute("select month,count(*),sum(goods),avg(late)*100 from orders where status='delivered' group by month order by month").fetchall()
assert len(rows)==8
tasks=json.loads(Path('output/key.json').read_text(encoding='utf8'))
assert len(tasks)==100
for t in tasks:assert round(db.execute(t['sql']).fetchone()[0],2)==t['answer']
html,css,js=editor()
page=Path('public.html').read_text(encoding='utf8')
for k,v in {'EDITORHTML':html,'EDITORCSS':css,'EDITORJS':js,'BENCHQUESTIONS':json.dumps(tasks),'MONTHSJSON':json.dumps(rows)}.items():page=page.replace(k,v)
dest=Path('dist');dest.mkdir(exist_ok=True)
(dest/'index.html').write_text(page,encoding='utf8')
with zipfile.ZipFile(dest/'RetailBench-Demo.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
    for file in ['public.html','public.py','generate.py','tasks.py','editor.css','editor.html','editor.js','embed.py','score.py','README.md','vendor/LICENSE','vendor/sql-asm.js','output/questions.csv','output/submission.csv','output/reference.sql','output/retail.db','output/key.json','dist/index.html']:
        z.write(file,'RetailBench-Demo/'+file)
