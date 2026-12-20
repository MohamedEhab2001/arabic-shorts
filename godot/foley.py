import sys,os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,'..')
from tools.sound import SR,whoosh
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write
import numpy as np
r=np.random.default_rng(576)
def air(sec,l,h):
 a=sosfilt(butter(2,[l,h],fs=SR,btype='bandpass',output='sos'),r.standard_normal(round(SR*sec)))
 return a/np.std(a)
def put(t,x,g=1):
 k=round(t*SR);n=min(len(out)-k,len(x))
 out[k:k+n]+=x[:n]*g
def tap(t,h,g,fall=25):
 z=np.arange(round(SR*.5))/SR
 x=np.exp(-z*fall)*(np.sin(6.283*h*z)+.35*np.sin(6.283*h*1.58*z)+.21*air(.5,h*.5,h*3))
 put(t,x,g);put(t+.046,x,g*.16)
out=.013*air(20,80,280)+.0028*air(20,740,3610)
for q in [0.12,2.18,6.18,16.4,18.82]:
 for i in range(3):
  z=np.arange(8640)/SR
  put(q+i*.223,.021*np.sin(z*6.283*(2100+160*i+301*np.sin(z*28)))*np.sin(3.14*z/.18)**2)
for t in [.63,1.31,2.52,3.52]:tap(t,1240,.056,13)
for t in [3.95,4.9,5.55,6.3,7.04,12.66,13.3,14.2,14.98,15.65,16.25,16.96,17.76,18.4]:
 tap(t,93,.16);tap(t+.055,172,.071)
put(10.78,whoosh(r,.42),.41)
tap(11.31,134,.46)
for q in [11.34,11.38,11.48,11.52,11.63,11.68,11.83,12,12.13,12.34]:
 tap(q,r.uniform(325,850),.28*np.exp(-1.8*(q-11.34)),29)
tap(12.74,157,.175)
out*=np.minimum(1,np.linspace(0,72,len(out)))*np.minimum(1,np.linspace(40,0,len(out)))
write('sound.wav',SR,(np.tanh(out*1.9)*31200).astype(np.int16))
