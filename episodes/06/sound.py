"""Rebuild a 45-second mix from private voice recordings and Core/Sound."""
from pathlib import Path
import json,numpy as np,subprocess
from scipy.io.wavfile import write
R=48000
audio=np.zeros(45*R)
def wave(p,speed=1.):
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-ar',str(R),'-ac','1','-af','atempo='+str(speed),'-f','f32le','-']),dtype='<f4').copy()
def put(t,a):
    j=round(R*t)
    a=a[:len(audio)-j]
    a[:120]*=np.linspace(0,1,120)
    a[-270:]*=np.linspace(1,0,270)
    audio[j:j+len(a)]+=a
intervals=[(.03,4.17),(4.22,7.28),(7.34,9.94),(10.94,12.49),(12.87,15.45),(17.,18.87),(19.57,20.67),(22.13,24.09),(24.16,25.85),(25.89,26.96),(28.14,28.84),(30.38,31.38),(33.39,36.17),(36.23,38.4),(38.66,39.99),(15.94,16.97)]
roles='NHBDHFHH DHHHHDDH'.replace(' ','')
sheet=[]
for i,(l,r) in enumerate(intervals):
    p=Path("speech/%02d-Mostafa.wav"%i) if roles[i] in "NH" else next(Path("speech").glob("%02d-*.wav"%i))
    def trim(a):
        m=np.where(abs(a)>.011)[0]
        return a[max(0,m[0]-1900):m[-1]+2800]
    a=trim(wave(p))
    v=max(1,len(a)/R/(r-l))
    if v>1:a=trim(wave(p,v))
    a=a[:round((r-l)*R)]
    a*=.155/a.std()
    t=r-len(a)/R if i in (4,6,9,10,11,14) else l
    put(t,a)
    sheet.append([round(t,4),round(t+len(a)/R,4),roles[i],[round(float(min(1.,np.std(a[z:z+2000])/.223)),3) for z in range(0,len(a),2000)]])
    print(i,round(v,2),sheet[-1][:3])
Path('timeline.json').write_text(json.dumps(sheet))
def fx(t,name,gain):
    a=wave('prod/Core/Sound/'+name+'.wav')
    put(t,a*gain/max(.002,np.max(abs(a))))
for t,name,vol in [(0,'pop',.083),(.27,'squeak',.11),(1.68,'swipe',.12),(3.47,'stumble',.18),(3.84,'jump_land',.23),(3.74,'magic_dust',.148),(3.94,'whoosh',.10),(8.92,'key_drop',.12),(9.51,'magic_dust',.15),(9.77,'bell',.26),(10.3,'unlock',.23),(10.52,'boots',.16),(11.43,'heels',.1),(12.62,'confusion',.066),(15.57,'slide',.21),(18.91,'idea',.14),(19.15,'ding',.12),(22.21,'magic_dust',.13),(23.91,'cloth',.11),(27.,'stretch',.17),(29.1,'splash',.18),(31.51,'motor',.22),(32.12,'fountain',.101),(32.81,'cartoon_brake',.16),(33.58,'cloth',.17),(37.06,'cloth',.081),(40.12,'rattle',.27),(40.43,'rumble',.43),(40.78,'wind',.23),(41.27,'portal',.21),(42.04,'basket_thump',.29),(42.76,'magic_dust',.22),(43.77,'swipe',.174),(44.43,'glug',.24)]:fx(t,name,vol)
for t in [3.08,15.46,20.79,21.24,21.69,26.94,28.91,31.41,40.78,41.54]:
    fx(t,'basket_thump',.295)
    fx(t+.065,'whoosh',.146)
    if 20<t<22:fx(t+.12,'pop',.186)
    else:fx(t,'rumble',.11)
audio=np.tanh(audio*1.14)*.918
audio[-4400:]*=np.linspace(1,0,4400)
write('linked.wav',R,(audio*32767).astype('<i2'))
