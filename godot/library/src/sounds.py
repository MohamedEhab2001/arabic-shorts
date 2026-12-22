from scipy import signal
from scipy.io import wavfile
import numpy as np,json,hashlib
from pathlib import Path
rng=np.random.default_rng(1499)
R=48000
path=Path("Core/Sound")
meta={k:"Project" for k in ["tick","pop","ding","whoosh"]}
def start(group):
 global g
 g=group
def emit(id,*pieces):
 n=max(round(t*R)+len(x) for t,x in pieces)
 a=np.zeros(n+160)
 for t,x in pieces:
  j=round(t*R);a[j:j+len(x)]+=x
 a=signal.sosfilt(signal.butter(2,38,fs=R,btype='highpass',output='sos'),a)
 a[-144:]*=np.linspace(1,0,144)
 a*=min(.73/np.max(abs(a)),.129/np.sqrt(np.mean(a*a)))
 assert id not in meta
 meta[id]=g
 wavfile.write(path/(id+'.wav'),R,(32767*a).astype('<i2'))
def time(d):return np.arange(round(d*R))/R
def tone(f,d=.3,end=None,dec=4,attack=.002,mod=0,rate=6):
 t=time(d)
 if end is None:end=f
 hz=f+(end-f)*t/d+mod*np.sin(2*np.pi*rate*t)
 return np.sin(2*np.pi*np.cumsum(hz)/R)*np.minimum(t/attack,1)*np.exp(-dec*t/d)*np.clip((d-t)/.016,0,1)
def noise(d,lo,hi,dec=5,at=.001):
 t=time(d);x=signal.sosfilt(signal.butter(3,[lo,hi],fs=R,btype='bandpass',output='sos'),rng.normal(size=len(t)))
 return x/(x.std()+1e-9)*np.minimum(t/at,1)*np.exp(-dec*t/d)*np.clip((d-t)/.02,0,1)
def hit(f,d=.32,metal=False):
 return sum(s*tone(f*j,d,dec=5+j) for j,s in ([(1,1),(1.47,.54),(2.71,.37),(4.13,.26)] if metal else [(1,1),(2.28,.38),(3.11,.2)]))+.18*noise(d,400,4900,24)
def air(d,l,h):return noise(d,l,h,.1,.012)*np.sin(np.linspace(0,np.pi,int(round(d*R))))**2
start('Interface')
for id,notes,space,d in [('confirm',[780,1170],.072,.18),('cancel',[550,372],.09,.17),('alarm',[932,932,932],.24,.163),('unlock',[660,830,990,1320],.06,.32),('message',[987,1480,1174],.08,.39),('incoming',[740,880,740,880,740,880],.12,.16),('loading',[390,440,490,530,610],.14,.11),('wrong_code',[164,123,164],.09,.15),('scanner',[2300],.03,.14),('timer',[1200,1200,1200,1800],.32,.087),('battery_low',[622,311,155],.22,.21),('power_on',[262,523,784,1046],.075,.7)]:
 emit(id,*[(i*space,tone(f,d,dec=1.6)+.13*tone(2*f,d)) for i,f in enumerate(notes)])
start('Foley')
for id,f,d,m in [('door_knock',171,.19,0),('table_tap',341,.13,0),('cup_set',948,.29,1),('key_drop',1670,.44,1),('coin',2130,.76,1),('pan_hit',401,.82,1),('glass_clink',1450,1.24,1),('bell',792,1.8,1),('basket_thump',105,.37,0),('wood_block',578,.21,0),('pipe',615,.54,1),('tray_drop',263,.78,1)]:
 strikes={'door_knock':[0,.18,.39],'key_drop':[0,.058,.13,.176],'tray_drop':[0,.12,.18,.22,.25],'coin':[0,.142,.214,.255,.28,.3],'pipe':[0,.09],'bell':[0,.36]}.get(id,[0])
 emit(id,*[(t,hit(f*(1+.012*i),d,m)*(.71**i)) for i,t in enumerate(strikes)])
start('Footsteps')
for id,dt,n,f,l,h,mix in [('tile_step',.49,1,151,900,5400,.19),('boots',.46,4,102,220,1640,.25),('sneakers',.38,4,178,480,3200,.37),('run',.21,7,112,670,3800,.32),('tiptoe',.72,3,298,710,2100,.12),('sand',.57,3,83,1640,7100,.87),('gravel',.51,4,131,1390,6300,.72),('stairs',.333,5,218,420,2500,.2),('stomp',.62,1,70,111,1200,.36),('jump_land',.061,2,94,360,2400,.43),('stumble',.142,3,147,670,4800,.34),('heels',.37,5,420,1340,8300,.18)]:
 parts=[]
 for i in range(n):
  t=i*dt+rng.uniform(0,.02)
  parts.extend([(t,hit(f*(1+.07*(i%2)),.18)*(.9-.13*(i%2))),(t+.03,noise(.227,l,h,4,.028)*mix),(t+.086,.28*hit(f*.76,.12))])
  if id=='gravel':parts.extend((t+rng.random()*.14,.27*hit(rng.uniform(510,2400),.04)) for j in range(12))
 emit(id,*parts)
start('Movement')
for id,d,l,h,n in [('cloth',.38,450,3100,2),('page_turn',.24,1700,7500,1),('paper_crumple',.085,1800,8500,10),('swipe',.185,850,6500,1),('spin',.24,300,1500,5),('zip',.36,1150,4200,1),('brush',.34,1800,5100,4),('sweep',.71,320,4700,3),('fast_pass',.48,90,940,1),('gust',1.8,100,610,2),('curtain',.68,530,2560,2),('slide',.63,220,920,1)]:
 parts=[]
 for j in range(n):
  x=air(d,l,h)
  if id in ['zip','curtain','slide']:x*=1+np.sin(2*np.pi*time(d)*{'zip':121,'curtain':17,'slide':46}[id])*.81
  if id=='fast_pass':x+=.46*tone(460,d,82,1,d*.42)
  parts.extend([(j*d*.91,x),(j*d*.91+.11*d,.55*air(d*.76,l*1.6,h*1.36))])
 if id=='page_turn':parts.append((.208,.42*noise(.09,870,5800)))
 emit(id,*parts)
start('Comic')
for id,f,end,d,mod,rate in [('boing',525,164,.73,95,12),('squeak',800,1720,.17,191,9),('drop',1430,118,.7,21,6),('idea',661,1990,.25,5,3),('confusion',315,550,.59,84,4),('siren',650,730,1.2,268,2),('stretch',103,457,.72,34,15),('wobble',330,222,.68,135,9),('cartoon_brake',1622,550,.46,105,17),('tiny_jump',438,1210,.135,45,11),('sad_trombone',324,136,1.1,9,6),('spring',192,520,.5,89,21)]:
 emit(id,(0,tone(f,d,end,.95,.013,mod,rate)+.23*tone(f*2,d,2*end,2,.015,mod*2,rate)),(.085,.19*tone(f,d,end,2,.02,mod,rate)))
start('Water')
for id,n,dt,f in [('drip',1,0,720),('double_drip',2,.254,854),('leak',4,.52,531),('bubble',1,0,303),('bubbles',10,.068,440),('glug',4,.177,212),('pour',32,.041,684),('splash',15,.016,912),('fountain',48,.038,1025),('rain',108,.019,1240),('sink',36,.024,555),('puddle',7,.014,465)]:
 parts=[]
 for i in range(n):
  freq=f*rng.uniform(.71,1.38)
  parts.append((i*dt+rng.uniform(0,dt*.52),tone(freq,.16,3.7*freq,7,.005)*rng.uniform(.32,1)))
 if n>6:parts.append((0,air(max(.38,dt*n),180 if n<20 else 930,8600)*(.87 if id in ['rain','splash','puddle'] else .33)))
 emit(id,*parts)
start('Machines')
for id,n,gap,base in [('key_press',1,0,620),('typing',15,.089,470),('mouse_click',2,.056,1380),('switch',1,0,301),('shutter',3,.063,770),('lock',3,.116,344),('clock_ticks',4,.5,1080),('ratchet',11,.045,1520),('typewriter',8,.13,212),('latch',2,.15,237),('rattle',11,.079,1750),('printer',22,.041,860)]:
 parts=[]
 for j in range(n):
  t=j*gap+(rng.uniform(0,.044) if id in ['typing','typewriter','rattle'] else 0)
  parts.extend([(t,hit(base*rng.uniform(.89,1.14),.079,id in ['latch','lock','rattle'])),(t+.018,noise(.061,1570,6540)*.46)])
 if id=='typewriter':parts.append((1.08,hit(1524,.7,True)))
 if id=='printer':parts.append((0,tone(202,.9,320,.6,.12,53,3)))
 emit(id,*parts)
start('Atmosphere')
for id,lo,hi,d,f,v in [('fan',92,493,3,97,4),('motor',56,250,2,112,12),('street_air',112,1400,4,0,.48),('distant_train',64,1100,3,187,.51),('wind',120,850,4,0,.72),('room',64,690,3,51,.09),('storm',45,273,3,0,2),('ocean',182,2300,4,0,.31),('suspense',55,365,3,87,.74),('portal',510,3900,2,335,5),('rumble',54,147,2,65,11),('magic_dust',1900,9700,2,0,8)]:
 t=time(d);env=np.sin(np.pi*t/d)**.55
 x=noise(d,lo,hi,0,.05)*(.69+.27*np.sin(2*np.pi*v*t))
 if f:x+=.48*tone(f,d,f*(1.74 if id in ['motor','portal'] else .96),.2,.3,4,v)
 parts=[(0,env*x)]
 if id=='magic_dust':parts.extend((rng.uniform(.05,1.5),hit(rng.choice([880,1320,1760,2349,2637]),.72,True)) for _ in range(20))
 if id=='storm':parts.append((.38,2*noise(2.45,45,310,4,.08)))
 emit(id,*parts)
assert len(meta)==100
json.dump(meta,open('sounds.json','w'))
