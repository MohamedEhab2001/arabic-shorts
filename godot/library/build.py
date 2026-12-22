"""Assemble Tota Core locally. Source motions and generated assets stay out of git."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SRC = HERE / "src"
PIN = "09a07f54f3bbb58797325f009282d0b2048a2871"
URL = f"https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/{PIN}/data"
ZIP_SHA = "8794785aa1deb26c8ebdb0936a62f699be5bcc6cf0403f6a08a8b1d49899635c"
GODOT = os.getenv("GODOT_BIN", "godot").strip('"')

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def run_godot(folder, importing=False, marker="CORE_OK 275"):
    cmd = [GODOT, "--headless", "--path", str(folder)]
    if importing:
        cmd.append("--import")
    result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            timeout=180, encoding="utf-8", errors="replace")
    log = result.stdout
    if result.returncode or "ERROR:" in log or (not importing and marker not in log):
        raise RuntimeError(log[-3500:])
    if not importing:
        print(log.strip())

def motion_data(stage, rows, source):
    import numpy as np
    sys.path.insert(0, str(SRC))
    from bake import bake
    clips = stage / "pack"
    clips.mkdir()
    listing = []
    for row in rows:
        if row["source"] != "CMU":
            continue
        item = {"id":row["id"], "tracks":[]}
        for take in row["cmu"]:
            name = take["take"]
            filename = name + ".bvh"
            rel = name.split("_")[0].zfill(3) + "/" + filename
            if source:
                f = source / filename
                raw = (f if f.exists() else source / rel).read_bytes()
            else:
                for attempt in range(3):
                    try:
                        with urllib.request.urlopen(URL + "/" + rel, timeout=45) as r:
                            raw = r.read(12_000_000)
                        break
                    except OSError:
                        if attempt == 2:
                            raise
            if hashlib.sha256(raw).hexdigest() != take["sha256_bvh"]:
                raise ValueError("Unexpected source " + name)
            file = clips / filename
            file.write_bytes(raw)
            n = int(raw.split(b"Frames:")[1].splitlines()[0])
            pose = bake(str(clips/name), np.arange(1,n,5))
            if len(pose) != row["frames"] or not np.isfinite(pose).all():
                raise ValueError("Invalid take " + name)
            file.unlink()
            (clips/(name+".json")).write_text(json.dumps({"pose":pose}),encoding="utf-8")
            item["tracks"].append({"file":name+".json"})
        listing.append(item)
    (clips/"catalog.json").write_text(json.dumps(listing),encoding="utf-8")
    print("Validated", sum(len(x["tracks"]) for x in listing), "source tracks")

def generate(work, source):
    rows = read(HERE/"catalog.json")
    core = work/"Core"
    stage = work/"stage"
    stage.mkdir()
    for sub in {r["group"] for r in rows} | {"Rigs"}:
        (core/sub).mkdir(parents=True)
    for name, path in read(SRC/"files.json").items():
        shutil.copyfile(ROOT/path, stage/name)
    shutil.copyfile(ROOT/"godot/shared/OFL.txt",core/"OFL.txt")
    shutil.copyfile(HERE/"GUIDE.md",core/"README.md")
    shutil.copyfile(SRC/"art.gd.txt",stage/"main.gd")
    shutil.copyfile(SRC/"props.json",stage/"specs.json")
    for name in ("project.godot","main.tscn"):
        shutil.copyfile(HERE/name,stage/name)
    motion_data(stage,rows,source)
    run_godot(stage,True)
    run_godot(stage,marker="BAKED")
    for script in ["scenes.py","sounds.py"]:
        subprocess.run([sys.executable,"-X","utf8",str(SRC/script)],cwd=work,check=True)
    import numpy as np
    import wave
    sys.path.insert(0,str(ROOT/"tools"))
    import sound
    for name,data in {"whoosh":sound.whoosh(np.random.default_rng(1)), "tick":sound.tick_sfx(),
                      "ding":sound.ding_sfx(), "pop":sound.pop_sfx()}.items():
        with wave.open(str(core/"Sound"/(name+".wav")),"wb") as w:
            w.setparams((1,2,48000,0,"NONE","NONE"))
            w.writeframes((data*32767).astype("<i2").tobytes())
    for row in rows:
        row["sha256"] = hashlib.sha256((work/row["path"]).read_bytes()).hexdigest()
    (core/"catalog.json").write_text(json.dumps(rows,indent=2,ensure_ascii=False),encoding="utf-8")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    opt = parser.add_mutually_exclusive_group()
    opt.add_argument("--archive",type=Path,help="Private Tota-Core-275.zip, no downloads")
    opt.add_argument("--bvh",type=Path,help="Local directory of original source recordings")
    opt.add_argument("--check",action="store_true",help="Recheck an existing build")
    args = parser.parse_args()
    if args.check:
        run_godot(HERE,True)
        run_godot(HERE)
        return
    if (HERE/"Core").exists():
        sys.exit("Core already exists. Use --check, or move it aside before rebuilding.")
    with tempfile.TemporaryDirectory(prefix="build-",dir=HERE) as temp:
        work = Path(temp)
        if args.archive:
            if hashlib.sha256(args.archive.read_bytes()).hexdigest() != ZIP_SHA:
                sys.exit("Expected the original Tota-Core-275.zip")
            with zipfile.ZipFile(args.archive) as z:
                z.extractall(work)
        else:
            generate(work,args.bvh)
        for name in ("project.godot","main.tscn","main.gd"):
            shutil.copyfile(HERE/name,work/name)
        shutil.rmtree(work/"stage",ignore_errors=True)
        run_godot(work,True)
        run_godot(work)
        for f in (work/"Core").rglob("*.import"):
            f.unlink()
        (work/"Core").rename(HERE/"Core")
    run_godot(HERE,True)
    run_godot(HERE)

if __name__ == "__main__":
    main()
