"""Run with the private 23-second MP3. Keep only the other cast WAVs in speech/."""
import numpy as np, subprocess,sys
from scipy.io.wavfile import write
from pathlib import Path
R=48000
s=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',sys.argv[1],'-ar',str(R),'-ac','1','-f','f32le','-']),dtype='<f4')
assert abs(len(s)/R-23.066)<.05
for i,pairs in {0:[(0,1.369),(1.49,3.025),(3.22,3.876),(4.08,5.25)],1:[(5.4,6.64),(6.83,9.21)],4:[(9.26,11.78)],15:[(11.89,13.29)],6:[(13.36,14.48)],7:[(14.54,16.7)],9:[(16.72,17.95)],10:[(17.95,18.69)],11:[(18.69,19.82)],12:[(19.84,23.06)]}.items():
 a=np.concatenate([s[round(l*R):round(r*R)] for l,r in pairs])
 write('speech/%02d-Mostafa.wav'%i,R,a)
