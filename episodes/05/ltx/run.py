"""Windows bootstrap for the three local tests. No paid services, no global pip installs."""
import argparse,getpass,hashlib,json,os,shutil,subprocess,sys,tempfile,time,urllib.request,venv,zipfile
from pathlib import Path
from refs import HERE,EP,SHOTS,render
from graph import FILES,PROFILES
VERSION='0.49.0'
BASE=Path(os.environ.get('TOTA_HOME') or EP.parents[2]/'.tota-ltx').expanduser().resolve()
ROOT=BASE/('ComfyUI-'+VERSION)
VENV=BASE/'py312'
PY=VENV/'Scripts/python.exe'
OUTPUT=EP/'renders'/'LTX'
REPO='Lightricks/LTX-2.5'
GB=1024**3

def disk(n):
    free=shutil.disk_usage(BASE).free/GB
    if free<n:raise SystemExit(f'Free {n:.1f} GiB required on {BASE.drive} (available: {free:.1f}). Set TOTA_HOME to a folder on a larger SSD.')

def fetch_zip(url,dst,member=None):
    print('Downloading',url,flush=True)
    with tempfile.TemporaryDirectory(dir=BASE) as tmp:
        file=Path(tmp)/'archive.zip'
        with urllib.request.urlopen(url,timeout=150) as src,file.open('wb') as out:shutil.copyfileobj(src,out)
        with zipfile.ZipFile(file) as z:
            if member:
                with z.open(member) as src,(Path(tmp)/member).open('wb') as out:shutil.copyfileobj(src,out)
                (Path(tmp)/member).replace(dst)
            else:
                z.extractall(tmp)
                tree=next(p for p in Path(tmp).iterdir() if p.is_dir() and (p/'main.py').exists())
                if VERSION not in (tree/'comfyui_version.py').read_text():raise RuntimeError('Unexpected ComfyUI version')
                tree.rename(dst)

def godot():
    for candidate in (os.getenv('GODOT_BIN','').strip('"'),shutil.which('godot'),r'E:\Godot\Godot_v4.8-stable_win64_console.exe',BASE/'godot.exe'):
        if candidate and Path(candidate).is_file() and subprocess.check_output([candidate,'--version']).startswith(b'4.8.'):
            return candidate
    fetch_zip('https://github.com/godotengine/godot/releases/download/4.8-stable/Godot_v4.8-stable_win64.exe.zip',BASE/'godot.exe','Godot_v4.8-stable_win64.exe')
    return BASE/'godot.exe'

def install(*args):
    subprocess.run([PY,'-m','pip','install','--disable-pip-version-check','--retries','5','--timeout','180','--no-cache-dir',*args],check=True)

def bootstrap():
    if os.name!='nt':raise SystemExit('Use Windows and Python 3.12.')
    if sys.version_info[:2]!=(3,12):raise SystemExit('Run with py -3.12 episodes/05/ltx/run.py')
    if '--refs-only' not in sys.argv and not shutil.which('nvidia-smi'):raise SystemExit('NVIDIA driver not found. Install the current NVIDIA Studio driver first.')
    if not PY.exists():
        disk(4)
        venv.create(VENV,with_pip=True)
    if not (VENV/'hub.ready').exists():
        install('--upgrade','pip','huggingface-hub>=1.0,<2','imageio-ffmpeg==0.6.0','Pillow>=10.1')
        (VENV/'hub.ready').touch()
    return subprocess.call([PY,'-u',Path(__file__).resolve(),*sys.argv[1:]])

def lookup(gpu,profile):
    raw=subprocess.check_output(['nvidia-smi','--query-gpu=name,memory.total,driver_version','--format=csv,noheader,nounits'],text=True)
    name,mb,driver=raw.splitlines()[gpu].rsplit(',',2)
    mb=int(mb)
    print(f'GPU {gpu}: {name}, {mb} MiB, driver {driver}')
    if mb<5500:raise SystemExit('This particular workflow needs at least 6 GB VRAM. No model files downloaded.')
    return ('normal' if mb>=11500 else 'lite' if mb>=7600 else 'tiny') if profile=='auto' else profile

def weights(profile,verify):
    from huggingface_hub import get_token,hf_hub_download,hf_hub_url,get_hf_file_metadata
    from huggingface_hub.errors import HfHubHTTPError
    folder=ROOT/'models'
    manifest=BASE/('weights-'+VERSION+'.json')
    saved=json.loads(manifest.read_text()) if manifest.exists() else {}
    def valid(name):
        file=folder/name
        record=saved.get(name)
        if not record or not file.is_file() or file.stat().st_size!=record['size']:return False
        if not verify and file.stat().st_mtime_ns==record.get('mtime'):return True
        with file.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()==record['sha']
    todo=[name for k,name in FILES.items() if (k!='up' or profile=='normal') and not valid(name)]
    if not todo:return
    token=get_token()
    print('Model access: https://huggingface.co/'+REPO)
    print('Accept the model terms in your browser first. Read token: https://huggingface.co/settings/tokens')
    if not token:
        if not sys.stdin.isatty():raise SystemExit('Set HF_TOKEN locally or use an interactive console.')
        token=getpass.getpass('Hugging Face read token (hidden, this run only): ').strip()
    if not token:raise SystemExit('No read token supplied.')
    meta={}
    rev=next((r['rev'] for r in saved.values()),'main')
    for name in todo:
        try:
            m=get_hf_file_metadata(hf_hub_url(REPO,name,revision=rev),token=token,timeout=40)
        except HfHubHTTPError as e:
            if e.response.status_code in (401,403):
                raise SystemExit('Hugging Face access denied. Accept LTX-2.5 terms and enable gated public repository read access on your token. Then rerun.')
            raise SystemExit(f'Cannot access {REPO}/{name}: HTTP {e.response.status_code}')
        if not m.size or not m.commit_hash or len(m.etag or '')!=64:raise RuntimeError('Missing weight integrity information for '+name)
        rev=m.commit_hash
        meta[name]=m
    total=sum(m.size for m in meta.values())/GB
    print(f'Weights to check/download: {total:.1f} GiB. Existing completed downloads are reused.')
    disk(total+(3 if (ROOT/'torch.ready').exists() else 16))
    for name,m in meta.items():
        print('Model:',name)
        dest=folder/name
        for attempt in range(3):
            try:
                hf_hub_download(repo_id=REPO,filename=name,revision=rev,local_dir=folder,token=token,force_download=dest.exists())
                break
            except Exception:
                if attempt==2:raise SystemExit('Model download failed: '+name+'. Check connectivity and rerun to resume.')
                time.sleep(5)
        with dest.open('rb') as f:sha=hashlib.file_digest(f,'sha256').hexdigest()
        if sha!=m.etag.lower():raise SystemExit('Model hash mismatch: '+name+'. Rerun to download again.')
        saved[name]=dict(size=m.size,sha=sha,rev=rev,mtime=dest.stat().st_mtime_ns)
        tmp=manifest.with_suffix('.tmp')
        tmp.write_text(json.dumps(saved,indent=2))
        tmp.replace(manifest)

def setup(profile,verify):
    if not ROOT.exists():
        fetch_zip(f'https://github.com/Comfy-Org/ComfyUI/archive/refs/tags/v{VERSION}.zip',ROOT)
    weights(profile,verify)
    if not (ROOT/'torch.ready').exists():
        disk(13)
        install('torch==2.11.0','torchvision==0.26.0','torchaudio==2.11.0','--index-url','https://download.pytorch.org/whl/cu128')
        (ROOT/'torch.ready').touch()
    if not (ROOT/'deps.ready').exists():
        install('-r',str(ROOT/'requirements.txt'),'huggingface-hub>=1.0,<2','imageio-ffmpeg==0.6.0','Pillow>=10.1')
        (ROOT/'deps.ready').touch()
    subprocess.run([PY,'-c',"import torch; print(torch.cuda.get_device_name(0)); torch.ones(1,device='cuda')"],check=True)
    import psutil
    if psutil.virtual_memory().total<30*GB:print('WARNING: 32 GB RAM or more recommended. Close memory-heavy apps. Offloading may be very slow.')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--profile',choices=['auto',*PROFILES],default='auto')
    parser.add_argument('--gpu',type=int,default=0)
    parser.add_argument('--verify',action='store_true')
    parser.add_argument('--redo',action='store_true')
    parser.add_argument('--refs-only',action='store_true')
    a=parser.parse_args()
    BASE.mkdir(exist_ok=True,parents=True)
    print('Installation folder:',BASE,flush=True)
    if sys.prefix.lower()!=str(VENV).lower():return bootstrap()
    OUTPUT.mkdir(parents=True,exist_ok=True)
    profile='tiny' if a.refs_only else lookup(a.gpu,a.profile)
    os.environ['CUDA_VISIBLE_DEVICES']=str(a.gpu)
    print('Profile:',profile,PROFILES[profile][:2])
    if not a.refs_only:setup(profile,a.verify)
    from movie import run_tests
    disk(2)
    render(godot(),BASE)
    try:
        run_tests(BASE,ROOT,OUTPUT,profile,a.redo,a.refs_only)
    except (RuntimeError,OSError) as exc:
        log=BASE/'comfy.log'
        report=str(exc)
        if log.exists():report+=' '+log.read_text(encoding='utf-8',errors='replace')[-5000:]
        memory=any(x in report.lower() for x in ['out of memory','outofmemory','insufficient memory','cuda error: memory allocation'])
        if a.refs_only or a.profile!='auto' or not memory or profile=='tiny':raise
        lower='lite' if profile=='normal' else 'tiny'
        if log.exists():shutil.copyfile(log,BASE/'before-retry.log')
        print('Memory pressure; restarting once in',lower,'mode')
        run_tests(BASE,ROOT,OUTPUT,lower,False,False)

if __name__=='__main__':sys.exit(main())

