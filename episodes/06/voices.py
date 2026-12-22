import sys,os,json,zipfile,io
from pathlib import Path
from protect import wrap
home=Path(__file__).resolve().parent
sys.path.insert(0,str(home))
import record
record.STORY=json.loads((home/'lines.json').read_text(encoding="utf8"))
cache=Path(os.environ["RUNNER_TEMP"])/"voice"
ids=list(range(len(record.STORY)))
if os.getenv("LINES"):ids=[int(i) for i in os.environ["LINES"].split()]
for i in ids:
    os.environ["PICKUPS"]=str(i)
    try:
        record.generate(cache)
    except (Exception,SystemExit) as exc:
        print("No take",i,type(exc).__name__,flush=True)
    if cache.exists() and list(cache.glob("*.wav")):
        data=io.BytesIO()
        with zipfile.ZipFile(data,"w",8) as z:
            for f in cache.glob("*.wav"):z.write(f,f.name)
        Path("dialogue.enc").write_bytes(wrap(data.getvalue()))
print("Recorded",len(list(cache.glob("*.wav"))),flush=True)

assert all(list(cache.glob(f"{i:02}-*.wav")) for i in ids)
