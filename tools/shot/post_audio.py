"""Offline stereo dialogue and effects. Input is mono float at the engine sample rate."""
import numpy as np
from ..studio.mixer import envelope
from ..sound import SR

ROOMS={'open':(), 'small':((.033,.14),(.065,.07)), 'hall':((.046,.21),(.089,.14),(.14,.09),(.23,.05))}

def mix(samples,voices=(),effects=(),*,room='open',ceiling=-1.5,duck=True):
    if not isinstance(samples,int) or samples<=0 or not -30<=ceiling<=0:
        raise ValueError('Invalid mix format')
    reflections=ROOMS[room]
    def bus(rows,speech):
        array=np.zeros((samples,2),'f')
        for row in rows:
            x=np.asarray(row['signal'],dtype='f')
            at=round(row.get('time',0)*SR)
            dial=row.get('pan',0)
            pan=np.asarray(dial,'f')
            if x.ndim!=1 or not len(x) or not 0<=at<samples or not np.isfinite(x).all():
                raise ValueError('Invalid track')
            if not np.isfinite(pan).all() or np.max(np.abs(pan))>1:
                raise ValueError('Invalid pan')
            angle=(np.broadcast_to(pan,x.shape)+1)*np.pi/4
            db=row.get('db',0)
            if not -96<=db<=12:
                raise ValueError('Gain out of range')
            if speech:
                x=x-x.mean()
                active=x[np.abs(x)>.008]
                if len(active):
                    x=x*min(4,.14/np.sqrt(np.mean(active**2)))
            stereo=x[:,None]*np.stack((np.cos(angle),np.sin(angle)),axis=1)*10**(db/20)
            n=min(samples-at,len(x))
            array[at:at+n]+=stereo[:n]
        return array
    voice=bus(voices,True)
    fx=bus(effects,False)
    gain=envelope(np.max(np.abs(voice),axis=1)) if duck else np.ones(samples)
    dry=voice+fx*gain[:,None]
    out=dry.copy()
    for seconds,level in reflections:
        lag=round(seconds*SR)
        if lag<samples:
            out[lag:]+=dry[:-lag,::-1]*level
    peak=float(np.max(np.abs(out)))
    out*=min(1,10**(ceiling/20)/max(peak,1e-9))
    return out.astype('f')
