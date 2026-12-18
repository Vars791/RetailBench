"""Build the browser-only demo with synthetic rows and the standalone SQL lab."""
import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path
from make_data import synthetic_rows

web = Path("web")
if json.loads((web / "edition.json").read_text()).get("private") is not False:
    raise RuntimeError("The public build requires the synthetic edition.")
rows = synthetic_rows()
with (web / "sample.csv").open("w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
for script in ("generate.py", "tasks.py", "public.py"):
    subprocess.run([sys.executable, script], check=True)
shutil.copyfile("dist/index.html", web / "lab.html")
shutil.copyfile("dist/RetailBench-Demo.zip", web / "RetailBench-Demo.zip")
