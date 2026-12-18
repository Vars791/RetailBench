import base64,gzip,json
from pathlib import Path
def editor():
    js=Path('editor.js').read_text(encoding='utf8')
    for token,path in [('LIBRARYBASE64','vendor/sql-asm.js'),('DATABASEBASE64','output/retail.db')]:
        b=Path(path).read_bytes()
        js=js.replace(token,base64.b64encode(gzip.compress(b,mtime=0) if path.endswith('.db') else b).decode())
    return Path('editor.html').read_text(encoding='utf8'),Path('editor.css').read_text(),js
