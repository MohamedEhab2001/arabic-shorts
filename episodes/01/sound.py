"""Build dialogue, phonetic mouth tracks and a clock-shop soundscape."""
from array import array
import hashlib, json, math, os, random, shutil, subprocess, sys, urllib.request, wave, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
out=here/'renders'
rate=24000
seconds=54

def download(url,file,sha):
    if not file.exists() or hashlib.sha256(file.read_bytes()).hexdigest()!=sha:
        print('Downloading',file.name,flush=True)
        temp=file.with_suffix('.download')
        urllib.request.urlretrieve(url,temp)
        if hashlib.sha256(temp.read_bytes()).hexdigest()!=sha:
            raise RuntimeError('Unexpected checksum for '+file.name)
        temp.replace(file)

def synth(lines):
    url='https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.onnx'
    download(url,out/'k.onnx','4b8adef5312e5fce20abb2b10a2426f423b83a662e1dbb32aa12127a4af38bca')
    download(url+'.json',out/'k.onnx.json','09f4f2134f392f7bd006708252bead7e0b836c51d368df0133dbd0f8efce3f22')
    env=out/'tts'
    py=env/('Scripts/python.exe' if os.name=='nt' else 'bin/python')
    if not py.exists():
        subprocess.run([sys.executable,'-m','venv',env],check=True)
    if not (env/'installed-1.9.2').exists():
        subprocess.run([py,'-m','pip','install','piper-tts==1.9.2'],check=True)
        (env/'installed-1.9.2').touch()
    (out/'takes.json').write_text(json.dumps(lines),encoding='utf8')
    subprocess.run([py,here/'voice.py',out/'takes.json'],check=True)

def rhubarb():
    name='Rhubarb-Lip-Sync-1.14.0-Windows'
    for path in [os.getenv('RHUBARB_BIN','rhubarb'),here.parents[1]/'godot/hoba/renders'/name/'rhubarb.exe',out/name/'rhubarb.exe']:
        if shutil.which(str(path)): return str(path)
    if os.name!='nt': sys.exit('Set RHUBARB_BIN to the Rhubarb executable')
    z=out/(name+'.zip')
    download('https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/'+z.name,z,
             '62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3')
    with zipfile.ZipFile(z) as src: src.extractall(out)
    return str(out/name/'rhubarb.exe')

def build():
    lines=json.loads((here/'dialogue.json').read_text(encoding='utf8'))
    tool=rhubarb()
    takes=[]
    pending=[]
    for i,(_,_,_,_,text) in enumerate(lines,1):
        path=here/'voices'/('%02d.wav'%i)
        if not path.exists():
            path=out/(hashlib.sha256(text.encode()).hexdigest()+'.wav')
            if not path.exists(): pending.append(text)
        takes.append(path)
    if pending: synth(pending)
    mix=array('f',[0])*(seconds*rate)
    def add(start,samples,volume):
        offset=round(start*rate)
        for j,x in enumerate(samples):
            if offset+j>=len(mix): break
            mix[offset+j]+=x*volume
    def pcm(src,filters):
        cmd=['ffmpeg','-loglevel','error','-i',src,'-af',filters,'-ar',str(rate),'-ac','1','-f','s16le','-']
        return array('h',subprocess.check_output(cmd))
    for i,(line,path) in enumerate(zip(lines,takes),1):
        start,end,actor,caption,_=line
        pitch=(1.065 if actor=='H' else .875) if path.parent==out else 1
        raw=pcm(path,'aresample=24000,asetrate='+str(round(rate*pitch)))
        peak=max(map(abs,raw),default=0)
        if peak<20: raise ValueError('Empty line '+str(i))
        a=next(j for j,x in enumerate(raw) if abs(x)>peak*.025)
        b=next(j for j,x in enumerate(reversed(raw)) if abs(x)>peak*.025)
        raw=raw[max(0,a-960):len(raw)-max(0,b-1200)]
        def save(file,samples):
            with wave.open(str(file),'wb') as stream:
                stream.setparams((1,2,rate,0,'NONE','NONE'))
                stream.writeframes(samples.tobytes())
        wav=out/('%02d.wav'%i)
        save(wav,raw)
        speed=max(.86 if path.parent==out else 1.,len(raw)/rate/(end-start-.085))
        data=pcm(wav,'atempo=%.5f,highpass=f=75'%speed)
        if len(data)>round((end-start)*rate):
            data=pcm(wav,'atempo=%.5f,highpass=f=75'%(speed*1.08))
            if len(data)>round((end-start)*rate): raise ValueError('Line overrun '+str(i))
        save(wav,data)
        add(start,data,.74/max(map(abs,data)))
        cache=out/(hashlib.sha256(data.tobytes()).hexdigest()+'.json')
        if not cache.exists():
            result=subprocess.check_output([tool,'-r','phonetic','-f','json',wav],stderr=subprocess.DEVNULL)
            cache.write_text(json.dumps(json.loads(result)['mouthCues']))
        line[4]=json.loads(cache.read_text())
        if not any(c['value']!='X' for c in line[4]): raise ValueError('Missing mouth shapes '+str(i))
        print('Take %02d %.2fs tempo %.2f'%(i,len(data)/rate,speed),flush=True)
    rng=random.Random(81)
    def fx(t,d,f,v,noise=0,slide=0,reverse=False):
        def samples():
            for j in range(int(d*rate)):
                u=j/rate
                x=d-u if reverse else u
                yield min(1,x*600)*math.exp(-6*x/d)*((1-noise)*math.sin(math.tau*x*(f+slide*x/2))+noise*rng.uniform(-1,1))
        add(t,samples(),v)
    for j in range(108):
        t=j*.5
        if 24.6<t<27.5 or 31.55<t<36.25: continue
        fx(t,.095,940 if j%2 else 1320,.067,.44)
    for t in [1.20,1.64,2.08,2.52,2.96,3.40]:
        fx(t,.22,92,.13,.14,-180)
    for t in [0,2.65,24.72,31.55,36.24,47.25,53.27]:
        fx(t,.8,121,.22,.09,-106)
        for f in (910,1370,2275): fx(t,1.24,f,.066)
    for t in [27.54,28.39,29.24,30.09,30.94,31.79]:
        for dt in [0,.18]:
            for f in [695,880]: fx(t+dt,.34,f,.095)
    for t in [24.8,31.65]:
        for j in range(26):
            fx(t+j*.085,.088,500+j*89,.09,.26,reverse=t<30)
    fx(24.63,2.81,96,.31,.31,370,True)
    fx(31.55,2.3,93,.24,.22,-28)
    for i in range(5): fx(33.8+i*.48,.35,135,.20,.13)
    for j in range(7): fx(47.23+.165*j,.12,481+80*j,.14,.44)
    save(out/'mix.wav',array('h',(int(31800*math.tanh(x*1.42)) for x in mix)))
    return lines
