import unittest
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from tools.shot import post as p

class Tests(unittest.TestCase):
    def setUp(self):
        self.bg=Image.new('RGB',(96,64),(68,85,123))
        self.fg=Image.new('RGBA',self.bg.size)
        ImageDraw.Draw(self.fg).rectangle((32,10,62,54),fill=(190,138,92,255))
        self.m=self.fg.getchannel('A')

    def test_01(self):
        s=p.Stack(self.bg).add('figure',self.fg,3,(2,1))
        self.assertEqual(s.image.getpixel((34,18)),(190,138,92))
        self.assertEqual(s.layers['background'].tobytes(),self.bg.tobytes())
        s.add('prop',Image.new('RGBA',self.bg.size,'red'),5)
        self.assertEqual(s.masks['prop'].getpixel((34,18)),0)
        with tempfile.TemporaryDirectory() as d:
            s.save(Path(d)/'x.npz')
            with np.load(Path(d)/'x.npz') as a:
                self.assertEqual(a['depth'][18,34],3)
                self.assertEqual(a['motion'][18,34].tolist(),[2,1])
        with self.assertRaises(ValueError):s.add('figure',self.fg,1)

    def test_02(self):
        f=p.wrap(self.bg,self.fg)
        self.assertEqual(f.getchannel('A').tobytes(),self.m.tobytes())
        self.assertNotEqual(f.tobytes(),self.fg.tobytes())
        self.assertEqual(p.wrap(self.bg,self.fg,protection=self.m).tobytes(),self.fg.tobytes())
        self.assertEqual(p.wrap(self.bg,self.fg,0).tobytes(),self.fg.tobytes())

    def test_03(self):
        dst=p.mask(self.bg.size,255)
        v=p.shadow(self.bg,self.m,dst)
        self.assertEqual(v.getpixel((50,40)),self.bg.getpixel((50,40)))
        self.assertLess(v.getpixel((50,56))[1],self.bg.getpixel((50,56))[1])
        self.assertEqual(p.shadow(self.bg,self.m,p.mask(self.bg.size)).tobytes(),self.bg.tobytes())
        floor=lambda z:p.feet(self.bg,[(50,52,12,z)]).getpixel((50,52))[1]
        self.assertLess(floor(0),floor(22))

    def test_04(self):
        for name in ('dust','puff','smoke','sparks','water','flame','shafts','haze'):
            def frame(t,m=None):
                return p.atmosphere(self.bg,t,name,depth=np.full((64,96),12.),visible=m).tobytes()
            a=frame(.25)
            self.assertNotEqual(a,self.bg.tobytes())
            self.assertEqual(frame(.1,p.mask(self.bg.size)),self.bg.tobytes())
            if name not in ('shafts','haze'):
                self.assertNotEqual(a,frame(.5))
            self.assertEqual(a,frame(.25))

    def test_05(self):
        black=p.mask(self.bg.size)
        self.assertEqual(p.emission(self.bg,self.m,visibility=black).tobytes(),self.bg.tobytes())
        self.assertEqual(p.emission(self.bg,self.m,intensity=0).tobytes(),self.bg.tobytes())
        self.assertGreater(p.emission(self.bg,self.m).getpixel((64,25))[0],68)

    def test_06(self):
        base=p.Stack(self.bg).add('a',self.fg,2)
        out=p.shutter(base.image,(23,0))
        self.assertNotEqual(out.tobytes(),base.image.tobytes())
        for kw in [{'depth':base.depth},{'protect':self.m},{'angle':0}]:
            self.assertEqual(p.shutter(base.image,(23,0),**kw).tobytes(),base.image.tobytes())
        self.assertEqual(out.getpixel((67,10)),out.getpixel((67,11)))

    def test_07(self):
        self.assertEqual(len({p.grade(self.bg,k).tobytes() for k in p.LOOKS}),8)
        self.assertEqual(p.grade(self.bg).tobytes(),self.bg.tobytes())
        for k in p.LOOKS:
            self.assertEqual(p.grade(self.bg,k,protect=self.m).getpixel((43,21)),self.bg.getpixel((43,21)))

    def test_08(self):
        target=p.finish(self.bg,protect=self.m)
        self.assertEqual(target.tobytes(),p.finish(self.bg,protect=self.m).tobytes())
        self.assertEqual(target.getpixel((40,20)),self.bg.getpixel((40,20)))
        self.assertEqual(p.finish(self.bg,size=(48,32)).size,(48,32))
        x=Image.new('RGB',self.bg.size,(78,91,129))
        self.assertEqual(p.stabilize(x,self.bg,self.m,cut=True).tobytes(),x.tobytes())
        self.assertLess(p.stabilize(x,self.bg,self.m).getpixel((36,15))[0],78)

    def test_09(self):
        from tools.shot.post_audio import mix,SR
        a=np.sin(2*np.pi*240*np.arange(SR)/SR)
        cue={'signal':a,'pan':-1}
        l=mix(SR,effects=[cue])
        self.assertEqual(float(abs(l[:,1]).max()),0)
        s=mix(SR,voices=[cue],effects=[dict(signal=a*.12,pan=1)])
        self.assertLess(np.std(s[5000:,1]),.03)
        self.assertTrue(np.max(abs(mix(SR,[cue]*10,[cue]*8,room='hall')))<.85)
        self.assertTrue(np.all(mix(SR)==0))
        with self.assertRaises(ValueError):mix(1,effects=[dict(signal=a,pan=4)])

    def test_10(self):
        from tools.shot.master import cached_layer,encode
        with tempfile.TemporaryDirectory() as root:
            def get(k,fn):return cached_layer(root,{'revision':k},fn)
            get(1,lambda:self.fg)
            self.assertEqual(get(1,lambda:None).tobytes(),self.fg.tobytes())
            next(Path(root).glob('*.png')).write_bytes(b'bad')
            self.assertEqual(get(1,lambda:self.bg).mode,'RGB')
            self.assertEqual(get(2,lambda:self.fg).mode,'RGBA')
            self.bg.save(Path(root)/'000001.png')
            with self.assertRaises(ValueError):encode(root,'unused.mp4')
