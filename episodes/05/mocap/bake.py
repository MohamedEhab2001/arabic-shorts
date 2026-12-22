import io
import json
import numpy as np
from scipy.spatial.transform import Rotation

def fk(id):
    s = open(id + '.bvh').read()
    data = np.loadtxt(io.StringIO(s.split('Frame Time:')[1].split('\n', 1)[1]))
    d = {}
    m = {}
    stack = []
    k = 0
    for l in s.split('MOTION')[0].splitlines():
        w = l.split()
        if not w:
            continue
        if w[0] in ['JOINT', 'ROOT', 'End']:
            stack.append(w[1])
        if w[0] == '}':
            stack.pop()
        if w[0] == 'OFFSET':
            off = np.array(w[1:], float)
        if w[0] == 'CHANNELS':
            name = stack[-1]
            n = int(w[1])
            r = Rotation.from_euler(''.join((x[0] for x in w[-3:])), data[:, k + n - 3:k + n], degrees=True)
            if k == 0:
                d[name] = data[:, :3]
                m[name] = r
            else:
                p = stack[-2]
                d[name] = d[p] + m[p].apply(off)
                m[name] = m[p] * r
            k += n
    return d

def tracks(id):
    d = fk(id)
    v = d['LeftUpLeg'] - d['RightUpLeg']
    a = np.arctan2(-v[:, 2], v[:, 0])
    dr = Rotation.from_euler('Y', -a[:, None])
    return (d, a, {k: dr.apply(x - d['Hips']) for k, x in d.items()})

# Run from a directory containing the five BVH files. Only needed to re-bake.
from pathlib import Path
from scipy.ndimage import gaussian_filter1d
def bake(id,frames,period=None):
    d,a,v=tracks(id)
    shoulder=v['LeftArm']-v['RightArm']
    turn=np.arctan2(-shoulder[:,2],shoulder[:,0])
    roll=np.arctan2(shoulder[:,1],shoulder[:,0])
    lean=np.arctan2(v['Neck'][:,2],v['Neck'][:,1])
    rows=[lean,turn,roll,d['Hips'][:,1]]
    for side in ('Right','Left'):
        foot=d[side+'Foot']
        height=foot[:,1]-np.percentile(foot[1:,1],29)
        stride=v[side+'Foot'][:,2]-v[side+'UpLeg'][:,2]
        rows.extend([height,stride])
        for child,parent in [('ForeArm','Arm'),('Hand','ForeArm')]:
            vec=v[side+child]-v[side+parent]
            vec/=np.linalg.norm(vec,axis=1)[:,None]
            rows.extend(vec.T)
    mat=np.stack(rows,1)
    mat[0]=mat[1]
    mat=gaussian_filter1d(mat,2,axis=0)
    mat[:,3]-=np.median(mat[frames.astype(int),3])
    def at(t):
        return np.stack([np.interp(t,np.arange(len(col)),col) for col in mat.T],1)
    out=at(frames)
    if period:
        # Blend into the next recorded stride over the last 12 source frames.
        w=np.clip((frames-frames.min()-period+12)/12,0,1)[:,None]
        out=out*(1-w)+at(frames-period)*w
    return out.round(4).tolist()
data={
 'walk':bake('07_01',50+(np.arange(96)*129/27)%129,129),
 'stroll':bake('07_04',128+((np.arange(96)+10)*173/29)%173,173),
 'flinch':bake('79_73',np.interp(np.arange(72),[0,23,31,43,54,71],[222,327,423,486,600,738])),
 'meetA':bake('18_01',np.interp(np.arange(72),[0,25,51,71],[4,120,169,85])),
 'meetB':bake('19_01',np.interp(np.arange(72),[0,25,51,71],[4,120,169,85]))
}
# Correct each measured stance for the shorter leg and constant street speed.
# Preserve swing shape and shoulder performance. Holds are in 24 fps shot frames.
for key,cycle,contacts in [('walk',27,[15,2]),('stroll',29,[21,7])]:
    span=cycle//2-1
    for j,first in zip([4,12],contacts):
        for i,row in enumerate(data[key]):
            f=(i-first)%cycle
            def blend(x):
                x=np.clip(x,0,1)
                return x*x*(3-2*x)
            if f<=span:
                row[j+1]=round((span/2-f)*.80/(24*.039),5)
                row[j]=0.
            else:
                left=f-span
                right=cycle-f
                w=blend(min(left,right)/4)
                edge=-(span/2+left) if left<=right else span/2+right
                row[j+1]=round(row[j+1]*.88*w+(1-w)*edge*.80/(24*.039),5)
                row[j]=round(max(row[j],.24+.14*min(3,left,right)),4)
Path(__file__).with_name('motion.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf-8')
