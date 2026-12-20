"""Build dialogue, phonetic mouth tracks and a clock-shop soundscape."""
from array import array
import hashlib, json, math, os, random, shutil, subprocess, sys, urllib.request, wave, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
out=here/'renders'
rate=24000
seconds=40

def download(url,file,sha):
    previous=here.parent/'01/renders'/file.name
    if not file.exists() and previous.is_file() and hashlib.sha256(previous.read_bytes()).hexdigest()==sha:
        shutil.copyfile(previous,file)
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
    for path in [os.getenv('RHUBARB_BIN','rhubarb'),here.parents[1]/'godot/hoba/renders'/name/'rhubarb.exe',here.parent/'01/renders'/name/'rhubarb.exe',out/name/'rhubarb.exe']:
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
        pitch=(.92 if i==8 else 1.065 if actor=='H' else .875) if path.parent==out else 1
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
    for j in range(80):
        t=j*.5
        if not 13.80<t<28.86:fx(t,.12,1060 if j%2 else 1400,.054,.43)
    for t in [.88,1.01,4.93,5.36,6.13,9.17,10.51,10.88,11.26,11.64,12.43,12.9,13.33,21.21,23.42,24.15,25.06,27.98,35.31,35.77,37.62]:
        fx(t,.18,118 if t in [.88,37.62] else 318,.16,.39,-210)
    for t in [.85,1.16,10.81,15.22,15.72,16.18,21.12,23.48,24.08,25.03,27.91,35.49,37.49]:
        fx(t-.14,.26,310,.095,.8,-550,True)
    for t in [13.80,28.86,39.76]:
        fx(t,.15,139,.28,.32)
        fx(t+.044,.1,1680,.19,.37)
    fx(13.82,.59,730,.115,.09,-1130)
    fx(28.89,.41,160,.14,.12,1610)
    for t in [11.46,11.72,12.08]:
        fx(t,.31,1030 if t==11.72 else 890,.067,.025,330)
    for j in range(12):fx(21.94+.016*j,.052,420,.14,.93)
    for t in [22.28,22.59,22.87,32.17,32.28]:
        fx(t,.21,154,.12,.22,-340)
    for t in [23.76,24.34,25.12,28.12,37.27,38.05]:
        fx(t,.37,1720,.075,.07)
    for j in range(9):
        fx(37.59+j*.245,.19,95,.18,.23,-130)
        fx(37.93+j*.26,.15,79,.14,.17,-90)
    save(out/'mix.wav',array('h',(int(31800*math.tanh(x*1.42)) for x in mix)))
    return lines
