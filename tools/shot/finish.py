"""Shared delivery pass: color, original timed captions, brand and audio."""
from functools import lru_cache
import json
import math
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, features


class Composite:
    def __init__(self, shot):
        self.w, self.h = w, h = shot['width'], shot['height']
        self.view = shot.get('view', [w,h])
        lights = shot.get('lights', {})
        self.prelit = 'illustration' in lights
        if self.prelit:
            return
        angle = math.radians(lights.get('angle', 47))
        y, x = np.ogrid[:h, :w]
        x, y = (x.astype('f')+.5)/w, (y.astype('f')+.5)/h
        q = (x-.48)*math.sin(angle)-(y-.42)*math.cos(angle)*h/w
        sun = (.5+.5*np.tanh((.23-np.abs(q))*15)).astype('f')
        self.vignette = np.clip(1.06-.54*(x-.47)**2-.59*(y-.44)**2,.62,1)[:,:,None]
        self.mist = ((sun*.084+.052*np.exp(-((q-.29)*28)**2))*(1-y))[:,:,None]
        self.tint = np.float32([.66,.67,.81])+sun[:,:,None]*np.float32([.48,.34,.04])
        self.key = max(0,lights.get('key',1))
        self.slope = math.cos(angle)
        self.rim = max(0,lights.get('rim',1))
        self.edge = round(math.cos(angle)*w*.011), round(math.sin(angle)*w*.011)
        self.dust = np.random.default_rng(47).uniform(0,1,(125,4))

    def frame(self, folder, row):
        name = f"{row['frame']:06d}.png"
        bg = Image.open(folder/'background'/name).convert('RGB')
        fg = Image.open(folder/'lit'/name).convert('RGBA')
        cam = row['camera']
        players = row['players']
        zoom = max([self.half_height(p,cam) for p in players], default=0)
        focus = min(1,max(0,(zoom-1)/.54))
        bg = bg.filter(ImageFilter.GaussianBlur(self.w*(.001+.026*focus)))
        mask = fg.getchannel('A')
        if self.prelit:
            bg.paste(fg, mask=mask)
            air = Image.open(folder/'air'/name).convert('RGB')
            return ImageChops.screen(bg, air)
        if players:
            # Project the silhouette onto the floor only for subjects with visible feet.
            foot = max((p['y']-cam['y'])*cam['zoom']*self.h/self.view[1]+self.h/2 for p in players)
            if 0 < foot < self.h:
                skew = 3.2*self.slope
                cast = mask.transform(bg.size,Image.Transform.AFFINE,
                                      (1,-skew,skew*foot,0,-4,5*foot),Image.Resampling.BILINEAR)
                shade = cast.filter(ImageFilter.GaussianBlur(max(1,self.w*.008)))
                bg.paste((28,15,13), mask=shade.point(lambda n: n*.51))
        a = np.asarray(mask,dtype='f')[:,:,None] / 255
        back = np.asarray(bg,dtype='f')*np.float32([.77,.75,.84])+np.float32([1,4,13])
        front = np.asarray(fg,dtype='f')[:,:,:3]*self.tint+np.float32([3,4,9])
        # A grazing light follows the silhouette. Pad the crop so the picture
        # boundary cannot introduce a bright line on a partially visible actor.
        dx,dy = self.edge
        shifted = np.roll(a,(dy,dx),axis=(0,1))
        edge = np.maximum(0,a-shifted)
        if dx>0:
            edge[:,:dx] = 0
        elif dx<0:
            edge[:,dx:] = 0
        if dy>0:
            edge[:dy] = 0
        elif dy<0:
            edge[dy:] = 0
        front += edge*np.float32([85,48,16])*self.rim
        rgb = (back+(front-back)*a)*self.vignette
        rgb += self.mist*np.float32([255,175,74])*(1-.66*a)*self.key
        t = row['time']
        for u,v,speed,phase in self.dust:
            x = int(((u+.018*speed*t+.005*math.sin(t+phase*6))%1)*self.w)
            y = int(((v-.032*speed*t)%1)*self.h)
            strength = float(self.mist[y,x,0]) * (1-float(a[y,x,0]))
            if strength>0:
                rgb[y:y+2,x:x+2] += np.float32([950,790,500])*strength*self.key
        return Image.fromarray(np.clip(rgb,0,255).astype('uint8'))

    def half_height(self, player, camera):
        return (player['y']-player['points']['chest'][1])*camera['zoom']*2/self.view[1]


class Overlay:
    def __init__(self, shot, root):
        self.shot = shot
        self.font = str(root/shot['font']) if 'font' in shot else 'DejaVuSans.ttf'
        self.logo = None
        if shot.get('logo'):
            self.logo = Image.open(root/shot['logo']).convert('RGBA')
            self.logo.thumbnail((round(.17*shot['width']),round(.1*shot['height'])), Image.Resampling.LANCZOS)

    @lru_cache(maxsize=16)
    def face(self, size):
        return ImageFont.truetype(self.font, max(1,size))

    def apply(self, img, row):
        w,h = img.size
        vw,vh = self.shot.get('view',(w,h))
        g = ImageDraw.Draw(img,'RGBA')
        if self.logo:
            img.paste(self.logo,(round(w*.04),round(h*.04)),self.logo)
        for label in self.shot.get('labels',[]):
            if label.get('start',0)<=row['time']<label.get('end',self.shot['duration']):
                g.text((w*label['x']/vw,h*label['y']/vh),label['text'],font=self.face(round(h*label['size']/vh)),
                       anchor='mm',fill=label.get('color','white'))
        text = row['caption']
        if text and self.shot.get('captions'):
            if any('\u0600' <= ch <= '\u06ff' for ch in text) and not features.check('raqm'):
                raise ValueError('Arabic captions require Pillow with RAQM')
            size = max(10,round(min(w,h)*.059))
            while size>8 and g.textlength(text,font=self.face(size))>.86*w:
                size -= 1
            at = (w/2,h*.904)
            font = self.face(size)
            l,t,r,b = g.textbbox(at,text,font=font,anchor='mm')
            g.rounded_rectangle((l-size*.58,t-size*.32,r+size*.58,b+size*.32),
                                radius=size*.39,fill=(9,31,34,219))
            g.text(at,text,anchor='mm',font=font,fill='#fff1cf')


def apply_post(frame, options):
    from .post import grade, finish
    if "look" in options:
        frame = grade(frame, options["look"], options.get("strength", 1))
    return finish(frame, **{k: options.get(k, 0) for k in ("grain", "paint", "vignette")})


def encode(req, data, folder, output):
    w,h,fps = (data[k] for k in ('width','height','fps'))
    comp = Composite(data) if req.backend=='cinematic' else None
    overlay = Overlay(data,req.source.resolve().parent)
    args = ['ffmpeg','-v','error','-nostdin','-y','-f','rawvideo','-pixel_format','rgb24',
            '-video_size',f'{w}x{h}','-framerate',str(fps),'-i','pipe:0']
    if data.get('audio'):
        args += ['-i',str(req.source.resolve().parent/data['audio']),'-map','0:v:0','-map','1:a:0',
                 '-af','apad','-c:a','aac','-b:a','192k','-ar','48000']
    args += ['-t',str(data['duration']),'-c:v','libx264','-threads','3','-crf','16',
             '-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',str(output)]
    with tempfile.TemporaryFile() as log, subprocess.Popen(args,stdin=subprocess.PIPE,stderr=log) as ff:
        try:
            with ff.stdin, (folder/'timeline.jsonl').open(encoding='utf8') as stream:
                total = 0
                for line in stream:
                    row = json.loads(line)
                    name = f"{total:06d}.png"
                    frame = comp.frame(folder,row) if comp else Image.open(folder/'frames'/name).convert('RGB')
                    if row['frame']!=total or frame.size!=(w,h):
                        raise ValueError('Frame sequence or dimensions mismatch')
                    if data.get("post"):
                        frame = apply_post(frame, data["post"])
                    overlay.apply(frame,row)
                    ff.stdin.write(frame.tobytes())
                    total += 1
                if total != round(data['duration']*fps):
                    raise ValueError('Incomplete shot')
        except BrokenPipeError:
            pass
        if ff.wait():
            log.seek(0)
            raise ValueError(log.read().decode('utf8','replace')[-1500:])
