"""Assemble dialogue from original episode audio and encrypted pickups, at 24 fps."""
from pathlib import Path
import numpy as np,json,sys,subprocess
from scipy.io.wavfile import read,write
from scipy.signal import resample_poly
R=48000
s=R//24
def wav(f):
    r,y=read(f)
    y=y.astype(float)/32768
    if y.ndim>1:y=y.mean(1)
    return resample_poly(y,R,r) if r!=R else y
old=wav('old.wav')
cut=json.load(open('repo/episodes/05/cut.json'))
say=['بصّ، دي خريطة جدّي!|العلامة دي تحت سلّم بيتك!','وفضلنا نحفر لحد ما|الكوريك خبط في حاجة.','إنت افتح، وأنا هسند السلّم.','طب طلّعني أشوف مصر|بقت عاملة إزاي!','طب وإنت يا زياد؟','أنا؟! أنا هفضل هنا|أحرس الدهب!','دهب إيه؟','أهو لمّا نلاقيه.','استنّى كده!|هو الواد بركة لسه فاتح؟','سبع تلاف؟!|رجّعني تاني يا ابني!','أخيرًا! لقيتوا دهب؟']
roles='ZNZTHZHZTTZ'
takes=[]
for i in range(11):
    a=wav(next(Path('newvoice').glob('%02d-*'%i)))
    start=[0,0,0,0,0,0,.215,.204,.172,.211,0][i]
    end=[4.18,2.7,1.75,2.17,.79,2.37,1.09,1.32,3.18,2.67,2.33][i]
    a=a[round(start*R):round(end*R)]
    a*=.145/a.std()
    takes.append(a)
audio=np.zeros(R*115)
tl=[];subs=[];clock=0
def put(t,a):
    a=a.copy()
    a[:160]*=np.linspace(0,1,160)
    a[-330:]*=np.linspace(1,0,330)
    audio[round(t*R):round(t*R)+len(a)]+=a
def fx(t,name,gain):
    a=wav('prod/Core/Sound/'+name+'.wav')
    put(clock/24+t,a*gain/max(.001,np.max(abs(a))))
def seg(id,n,offset=-1,line=None,delay=.12):
    global clock
    data=dict(id=id,start=clock,n=n,old=offset)
    t=clock/24
    if offset>=0:
        put(t,old[offset*s:(offset+n)*s])
        for l,r,txt,who in cut['subs']:
            a=max(l,offset/24);b=min(r,(offset+n)/24)
            if b-a>.05:subs.append([a+t-offset/24,b+t-offset/24,txt,who])
    if line!=None:
        a=takes[line]
        assert delay+len(a)/R<=n/24+.005,(id,n)
        put(t+delay,a)
        vals=[np.std(a[j:j+s]) for j in range(0,len(a),s)]
        data.update(mouth=np.clip(np.array(vals)/.201,.015,1).round(3).tolist(),role=roles[line],delay=delay)
        words=say[line].split('|')
        fraction={0:.47,1:.55,3:.61,5:.59,8:.37,9:.40}.get(line,.5)
        for j,txt in enumerate(words):
            subs.append([t+delay+(0 if j==0 else fraction*len(a)/R),t+delay+len(a)/R*(1 if j==len(words)-1 else fraction),txt,roles[line]])
    tl.append(data)
    clock+=n
def original(id,first,last):seg(id,round(24*last)-round(24*first),round(24*first))
original('open',0,3.1017)
fx(0,'swipe',.09)
original('cafe',3.1017,8.4501)
fx(.03,'page_turn',.2)
fx(1.8,'table_tap',.13)
seg('map',108,line=0,delay=.16)
original('plan',8.4501,14.7327)
fx(0,'whoosh',.14)
fx(.37,'sand',.19)
for t in [.63,1.45,2.28]:fx(t,'basket_thump',.26)
fx(2.35,'pipe',.32);fx(2.45,'rumble',.11);fx(3.12,'gravel',.17)
seg('dig',93,line=1,delay=.32)
fx(.02,'magic_dust',.098)
seg('find',54,line=2,delay=.19)
fx(.04,'latch',.15);fx(.20,'slide',.23);fx(.57,'whoosh',.14)
seg('lid',24)
original('tomb',14.7327,25.6253)
seg('ask',60,line=3)
seg('where',25,line=4)
fx(.3,'cloth',.10)
seg('guard',64,line=5)
seg('what',26,line=6,delay=.06)
seg('when',37,line=7,delay=.1)
fx(.03,'stairs',.14);fx(1.1,'street_air',.053)
seg('exit',51)
original('walk',25.6253,38.2162)
fx(.15,'sneakers',.102)
seg('recognize',82,line=8,delay=.17)
fx(.02,'bell',.087)
seg('enter',21)
original('shop',38.2162,58.9535)
fx(.05,'stomp',.12)
seg('rent',68,line=9)
fx(.04,'run',.159);fx(.76,'swipe',.14);fx(1.2,'jump_land',.14)
seg('back',44)
fx(.03,'gravel',.12)
seg('wait',63,line=10)
original('end',58.9535,65)
audio=audio[:clock*s]
audio=np.tanh(audio*1.18)*.97
write('mix.wav',R,(audio*32767).astype('<i2'))
def stamp(t):
    ms=round(t*1000)
    return '%02d:%02d:%02d,%03d'%(ms//3600000,(ms//60000)%60,(ms//1000)%60,ms%1000)
Path('episode.srt').write_text(''.join(f'{i+1}\n{stamp(a)} --> {stamp(b)}\n{w}\n\n' for i,(a,b,w,_) in enumerate(subs)))
Path('timeline.json').write_text(json.dumps(dict(frames=clock,shots=tl,subs=subs),ensure_ascii=False))
print(clock,clock/24,[(i['id'],i['start']) for i in tl])
