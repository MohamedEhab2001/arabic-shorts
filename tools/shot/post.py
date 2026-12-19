"""Optional shot post-processing. All pixel operations take explicit passes and time."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageChops, ImageDraw, ImageOps

def mask(size, value=0):
    return Image.new('L',size,value)

def blur(img,r):
    return img.filter(ImageFilter.GaussianBlur(r))

def check(size,*images):
    if any(i.size!=size for i in images):
        raise ValueError("Pass size mismatch")

def rgb(a):
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))

class Stack:
    """Back to front, straight alpha, sRGB plates. Depth in metres, velocity in pixels/frame."""
    def __init__(self, background, depth=100.):
        self.size=background.size
        self.image=background.convert('RGB')
        self.layers={'background':self.image.copy()}
        self.masks={}
        self.depth=np.full(self.size[::-1],depth,'f')
        self.motion=np.zeros(self.size[::-1]+(2,),'f')
        if not np.isfinite(self.depth).all() or np.min(self.depth)<=0:
            raise ValueError('Invalid initial depth')

    def add(self,name,plate,depth,velocity=(0,0)):
        if not name or name in self.layers or plate.mode!='RGBA':
            raise ValueError('Expected a unique RGBA layer')
        check(self.size,plate)
        z=np.broadcast_to(np.asarray(depth,'f'),self.depth.shape)
        v=np.broadcast_to(np.asarray(velocity,'f'),self.motion.shape)
        if np.min(z)<=0 or not np.isfinite(z).all() or not np.isfinite(v).all():
            raise ValueError('Invalid pass data')
        a=np.asarray(plate.getchannel('A'))
        visible=np.where(z<=self.depth,a,0).astype('uint8')
        alpha=Image.fromarray(visible)
        self.image.paste(plate,(0,0),alpha)
        for key,m in self.masks.items():
            self.masks[key]=ImageChops.multiply(m,ImageOps.invert(alpha))
        self.masks[name]=alpha
        self.layers[name]=plate.copy()
        solid=visible>=128
        self.depth[solid]=z[solid]
        self.motion[solid]=v[solid]
        return self

    def save(self,path):
        data={f'layer_{k}':np.asarray(v) for k,v in self.layers.items()}
        data.update({f'mask_{k}':np.asarray(v) for k,v in self.masks.items()})
        np.savez_compressed(path,**data,depth=self.depth,motion=self.motion,beauty=np.asarray(self.image))

def blendmask(a,b):
    check(a.size,b)
    return ImageChops.multiply(a.convert('L'),b.convert('L'))

def weight(m,factor):
    return m.point(lambda x:x*factor)

def amount(x,limit=1):
    if not 0<=x<=limit:
        raise ValueError('Out of range')
    return x

def wrap(background,actor,strength=.55,protection=None,shade=None):
    """Reflected sky and ground color, edge spill and optional light visibility."""
    check(background.size,actor)
    amount(strength)
    alpha=actor.getchannel('A')
    out=actor.convert('RGB')
    w,h=out.size
    light=blur(background.convert('RGB'),max(w,h)*.06)
    edge=ImageChops.subtract(alpha,blur(alpha,max(.8,h*.012)))
    if protection is not None:
        edge=blendmask(edge,ImageOps.invert(protection))
    floor=Image.linear_gradient('L').resize(out.size)
    spill=ImageChops.add(weight(floor,.18),weight(edge,1.45))
    spill=weight(spill,strength)
    if protection is not None:
        spill=blendmask(spill,ImageOps.invert(protection))
    out=Image.composite(light,out,spill)
    if shade is not None:
        check(out.size,shade)
        dim=ImageChops.multiply(out,Image.new('RGB',out.size,(152,170,199)))
        out=Image.composite(dim,out,weight(ImageOps.invert(shade),strength))
    out=Image.composite(out,actor.convert("RGB"),alpha)
    out.putalpha(alpha)
    return out

def shadow(image,caster,receiver,offset=(3,5),radius=4,opacity=.48,gap=0):
    """Receiver-only ambient contact. The occluder always stays in front."""
    check(image.size,caster,receiver)
    if gap<0 or radius<0:
        raise ValueError('Negative gap or radius')
    m=mask(image.size)
    m.paste(caster,tuple(map(round,offset)))
    m=blendmask(blur(m,radius+gap*.36),receiver)
    m=blendmask(m,ImageOps.invert(caster))
    m=weight(m,amount(opacity)*math.exp(-gap/max(1,radius*3)))
    return Image.composite(ImageChops.multiply(image,Image.new('RGB',image.size,(62,42,56))),image,m)

def feet(image,supports):
    """Supports are projected sole centres, horizontal radii and air gaps in pixels."""
    layer=mask(image.size)
    d=ImageDraw.Draw(layer)
    for x,y,r,gap in supports:
        if r<=0 or gap<0:
            raise ValueError('Invalid foot')
        a=r+gap*.26
        d.ellipse((x-a,y-a*.145,x+a,y+a*.145),fill=int(138*math.exp(-gap/r)))
    return Image.composite(Image.new('RGB',image.size,(44,22,26)),image,blur(layer,max(1,image.height*.005)))

def atmosphere(image,t,kind,*,origin=(.5,.7),strength=1.,seed=7,visible=None,depth=None):
    """Deterministic time-sampled optical effects, normalized emitter positions."""
    amount(strength)
    w,h=image.size
    x,y=origin[0]*w,origin[1]*h
    rng=np.random.default_rng(seed)
    layer=Image.new('RGB',(w,h))
    d=ImageDraw.Draw(layer)
    if kind=='haze':
        if depth is None or depth.shape!=(h,w) or not np.isfinite(depth).all() or depth.min()<0:
            raise ValueError('Expected metric depth')
        alpha=rgb(170*(1-np.exp(-depth*.055)))
        out=Image.composite(Image.new('RGB',image.size,(232,201,163)),image,alpha)
    elif kind=='shafts':
        for i in range(13):
            u=x+rng.uniform(-.1,.1)*w
            dx=rng.uniform(.18,.35)*w
            b=rng.uniform(.005,.06)*w
            val=int(rng.uniform(30,114))
            d.polygon([(u,y),(u+b,y),(u+b+dx,h),(u+dx-b,h)],(val,int(val*.76),int(val*.39)))
        layer=blur(layer,h*.014)
        out=ImageChops.screen(image,layer)
    elif kind=='water':
        for i in range(520):
            u,v,phase=rng.random(3)
            a=(.5+.5*math.sin(phase*19+4*t+v*55))**3
            px=w*(u+.008*math.sin(t*2+v*44))
            py=y+(h-y)*v
            d.line((px,py,px+w*(.002+.028*a),py),(int(129*a),int(152*a),int(161*a)),max(1,round(h*.003)))
        out=ImageChops.screen(image,blur(layer,.55))
    elif kind=='flame':
        for j in range(3):
            length=h*(.094-j*.014)*(.9+.12*math.sin(t*14+j))
            r=h*(.041-j*.011)
            sway=.34*r*math.sin(t*11+seed+j)
            d.polygon([(x-r,y),(x-r*.79,y-.43*length),(x+sway,y-length),
                       (x+r*.64,y-.62*length),(x+r,y)],[(220,60,9),(255,143,11),(255,231,121)][j])
        out=ImageChops.screen(image,ImageChops.add(blur(layer,1),blur(layer,h*.043),.91))
    elif kind in ('dust','puff','smoke','sparks'):
        cloud=mask(image.size)
        brush=ImageDraw.Draw(cloud)
        for i in range(185 if kind=='dust' else 60):
            u,v,q,s=rng.random(4)
            age=(q+t*(.34+.6*s))%1
            r=h*(.001+.0027*s)
            if kind=='dust':
                px=w*((u+t*.04*s)%1)
                py=h*((v-t*.075*s)%1)
            elif kind=='puff':
                px=x-w*(.024*u+age*.14*s)
                py=y-h*(v*.095*age)
                r=h*(.006+.038*age)
            else:
                px=x+h*((u-.5)*.16*age+.026*math.sin(5*age+t))
                py=y-h*(.12+.32*v)*age
                if kind=='smoke':
                    r=h*(.012+.043*age)
            brush.ellipse((px-r,py-r,px+r,py+r),fill=int((74 if kind in ('puff','smoke') else 238)*math.sin(math.pi*age)))
        haze=kind in ('smoke','puff')
        tint={'smoke':(151,139,140),'puff':(222,166,99),'sparks':(255,163,44),'dust':(255,228,151)}[kind]
        out=Image.composite(Image.new('RGB',image.size,tint),image,blur(cloud,h*(.018 if haze else .001)))
    else:
        raise ValueError('Unknown atmosphere')
    if visible is not None:
        check(image.size,visible)
        out=Image.composite(out,image,visible)
    return Image.blend(image,out,strength)

def emission(image,source,*,tint=(255,185,62),intensity=1.,receiver=None,visibility=None):
    """Separate luminous surface, optical bleed and diffuse spill."""
    check(image.size,source)
    amount(intensity,5)
    emitter=source if visibility is None else blendmask(source,visibility)
    w,h=image.size
    r=max(1,h*.008)
    field=weight(emitter,.62*intensity)
    for radius,gain in [(r,1.1),(r*3,1.72),(r*9,1.6)]:
        field=ImageChops.add(field,weight(blur(emitter,radius),gain*intensity))
    if receiver is not None:
        reflected=blur(emitter.filter(ImageFilter.MaxFilter(7)),r*14)
        field=ImageChops.add(field,blendmask(weight(reflected,5.6*intensity),receiver))
    color=ImageOps.colorize(field,(0,0,0),tint)
    return ImageChops.screen(image,color)

def shutter(image,vectors,*,protect=None,depth=None,angle=180,samples=7):
    """Screen-space exposure using pixels per frame and clamped boundaries."""
    amount(angle,360)
    if not isinstance(samples,int) or not 2<=samples<=32:
        raise ValueError('Invalid exposure samples')
    h,w=image.height,image.width
    v=np.broadcast_to(np.asarray(vectors,'f'),(h,w,2))
    if not np.isfinite(v).all():
        raise ValueError('Invalid motion')
    if depth is not None and (depth.shape!=(h,w) or not np.isfinite(depth).all() or depth.min()<=0):
        raise ValueError('Invalid depth')
    if protect is not None:
        check(image.size,protect)
    if not angle or not np.any(v):
        return image.copy()
    a=np.asarray(image)
    out=a.copy()
    rows,cols=np.nonzero(np.max(np.abs(v),axis=2)*angle>=360)
    if protect is not None:
        keep=np.asarray(protect)[rows,cols]<255
        rows,cols=rows[keep],cols[keep]
    for start in range(0,len(rows),80000):
        y=rows[start:start+80000]
        x=cols[start:start+80000]
        d=v[y,x]*angle/360
        total=a[y,x].astype('f')
        count=np.ones(len(x),'f')
        for u in np.linspace(-.5,.5,samples):
            if abs(u)<1e-8:
                continue
            px=np.clip(np.rint(x+d[:,0]*u).astype(int),0,w-1)
            py=np.clip(np.rint(y+d[:,1]*u).astype(int),0,h-1)
            valid=np.ones(len(x),bool)
            if depth is not None:
                valid&=np.abs(depth[py,px]-depth[y,x])<=.065*depth[y,x]
            if protect is not None:
                valid&=np.asarray(protect)[py,px]<128
            total+=a[py,px]*valid[:,None]
            count+=valid
        out[y,x]=np.rint(total/count[:,None])
    result=Image.fromarray(out)
    return Image.composite(image,result,protect) if protect is not None else result

# contrast, saturation, shadow offsets, highlight offsets
LOOKS={
    'golden':(1.10,1.07,(-8,1,11),(14,7,-12)),
    'comedy':(.96,1.14,(13,6,2),(11,9,3)),
    'desert':(1.08,.88,(13,0,-6),(17,10,-17)),
    'mystery':(1.15,.74,(-8,4,20),(-22,-7,1)),
    'moonlight':(1.03,.67,(-10,2,22),(-58,-30,3)),
    'drama':(1.24,.91,(-9,-7,5),(4,-4,-11)),
    'magic':(1.09,1.15,(6,-5,18),(-8,4,17)),
    'natural':(1.,1.,(0,0,0),(0,0,0))
}

def grade(image,look='natural',strength=1.,protect=None):
    amount(strength)
    contrast,saturation,low,high=LOOKS[look]
    a=image.convert('RGB')
    if look=='natural' or not strength:
        return a.copy()
    from PIL.ImageEnhance import Color
    table=[]
    for lo,hi in zip(low,high):
        for x in range(256):
            t=x/255
            v=x+(contrast-1)*(x-118)*4*t*(1-t)+lo*(1-t)+hi*t
            table.append(round(max(0,min(255,v))))
    out=Image.blend(a,Color(a.point(table)).enhance(saturation),strength)
    if protect is not None:
        check(a.size,protect)
        out=Image.composite(a,out,protect)
    return out

def finish(image,*,size=None,seed=17,grain=.018,paint=.22,vignette=.22,protect=None):
    """Resolve supersampled art before applying fixed paper texture. Never retrace contours."""
    source=image.convert('RGB')
    if size is not None:
        source=source.resize(size,Image.Resampling.LANCZOS)
        if protect is not None:
            protect=protect.resize(size)
    w,h=source.size
    out=source
    if paint:
        soft=blur(source,.86)
        out=Image.blend(source,soft,amount(paint))
    if grain:
        rng=np.random.default_rng(seed)
        paper=rgb(rng.normal(128,31,(h,w)))
        wash=rgb(rng.normal(128,47,(max(2,h//4),max(2,w//15)))).resize((w,h),Image.Resampling.BICUBIC)
        texture=Image.blend(paper,wash,.37)
        texture=texture.point(lambda x:128+amount(grain)*4*(x-128))
        out=ImageChops.add(out,texture.convert('RGB'),offset=-128)
    if vignette:
        falloff=Image.radial_gradient('L').resize((w,h))
        out=ImageChops.multiply(out,falloff.point(lambda x:255-amount(vignette)*x*x/255).convert('RGB'))
    return out if protect is None else Image.composite(source,out,protect)

def stabilize(current,previous,stationary,*,cut=False,threshold=22):
    """Only blend pixels declared stationary and consistent with a neighboring frame."""
    if cut or previous is None:
        return current.copy()
    check(current.size,previous,stationary)
    delta=ImageChops.difference(current,previous).convert('L')
    safe=blendmask(stationary,delta.point(lambda x:180 if x<=threshold else 0))
    return Image.composite(previous,current,safe)
