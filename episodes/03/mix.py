"""Rebuild the timed soundtrack from private Orus WAVs, only when explicitly requested."""
from orus import HERE, STORY, generate
from array import array
import math, random, subprocess, wave
R=24000
out=HERE/'renders'
def build():
    tracks=generate(out/'voice')
    audio=array('f',[0])*(99*R)
    def put(t,data,gain):
        first=round(t*R)
        for j,v in enumerate(data):
            if first+j>=len(audio):break
            audio[first+j]+=v*gain
    for path,(start,end,_),delay,tempo in zip(tracks,STORY,[.06,.18,.32,.33,.48,.44,.08,.13,.01,.20],[.92,.84,.88,.88,.86,.85,.96,.96,1.034,.87]):
        with wave.open(str(path)) as w:tempo=max(tempo,w.getnframes()/w.getframerate()/(end-start-delay-.15))
        raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',path,'-af',f'highpass=f=74,atempo={tempo},acompressor=threshold=0.15:ratio=2:attack=7:release=120','-ac','1','-ar',str(R),'-f','s16le','-'])
        samples=array('h',raw)
        assert len(samples)<(end-start-delay)*R
        put(start+delay,samples,.86/max(map(abs,samples)))
    rng=random.Random(53)
    def sound(t,f,d,g,noise=0,slide=0,attack=.004):
        def values():
            for i in range(int(R*d)):
                x=i/R
                yield min(1,x/attack)*math.exp(-5*x/d)*((1-noise)*math.sin(math.tau*x*(f+slide*x*.5))+noise*rng.uniform(-1,1))
        put(t,values(),g)
    for t in [0,1.25,2.78,4.93,10.4,11.36,29.5,56.5,64.45,73.55,76.5,79.75,82.55,89.42,97.46]:
        sound(t,1090,.44,.095,.06,420)
        sound(t,220,.34,.19,.06,-370)
    for start,count,dt in [(0,16,.33),(6,11,.33),(10,3,.48),(40,8,.36),(60,20,.227),(77,14,.30)]:
        for j in range(count):
            sound(start+j*dt,93+22*(j%2),.19,.139,.16,-104)
    for t in [13.02,13.44,20.44,20.6,26.7,27.,38.25,40.4,57.71,72.98,80.95,94.08]:
        sound(t,880,1,.066,.025)
        sound(t,1316,1,.048)
    for t in [14.2,17.66,22.5,30,46.4,49.24,54.55,59.73,63.44,78.25,81.62,92.6]:
        sound(t,136,.78,.132,.34,-154,.13)
    for t in [46.31,46.39,78.45,82.22,96.04]:
        sound(t,171,1.01,.26,.25,-188)
    for t in [48.8,49.1,53.3,80.66]:sound(t,245,1.3,.147,.04,8,.09)
    for n in range(122):
        sound(40+n*.36,80,1.56,.038,.87,-36,.32)
    for n in range(19):
        sound(77.28+n*.245,185,.135,.085,.48,-69)
    for n in range(13):
        sound(94.98+n*.293,355,.125,.074,.85)
    with wave.open(str(out/'mix.wav'),'wb') as w:
        w.setparams((1,2,R,0,'NONE','NONE'))
        w.writeframes(array('h',(int(32000*math.tanh(x*1.51)) for x in audio)).tobytes())
if __name__=='__main__':build()
