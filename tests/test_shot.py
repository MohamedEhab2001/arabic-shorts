from pathlib import Path
import unittest

from tools.shot import Request, TIERS, dispatch


class Interface(unittest.TestCase):
    def test_same_contract(self):
        for mode in TIERS:
            req = Request(Path('shot.json'), Path('out.mp4'), mode)
            self.assertIs(dispatch(req, {mode: lambda r: r}), req)
        with self.assertRaises(RuntimeError):
            dispatch(req, {})
        with self.assertRaises(ValueError):
            dispatch(Request(req.source, req.output, 'magic'), {})


def scene():
    model = dict(id='a', floor=410, hip=24, span=49, height=1, thigh=115,
                 shin=114, arm=98, fore=96)
    player = dict(actor='a', x=128, y=230, scale=.3, action='walk')
    return dict(version=1, width=256, height=256, fps=10, duration=1,
                actors={'a': model}, clips=[dict(start=0, end=1, players=[player])])


class Manifest(unittest.TestCase):
    def test_contract(self):
        from tools.shot.manifest import validate
        self.assertEqual(validate(scene()), scene())
        for change in [dict(width=21), dict(fps=0), dict(duration=2),
                       dict(actors={}), dict(version=2), dict(clips=[]),
                       dict(captions=True), dict(height=float('nan'))]:
            with self.assertRaises(ValueError):
                validate(scene() | change)

    def test_ownership(self):
        from tools.shot.manifest import validate
        data = scene()
        data['objects'] = {'p': {}}
        g = dict(actor='a', side=-1)
        prop = dict(owner='a', id='p', x=101, y=31, grips=[g])
        data['clips'][0]['props'] = [prop]
        validate(data)
        prop['grips'].append(g)
        with self.assertRaises(ValueError):
            validate(data)


class Sampler(unittest.TestCase):
    def test_seek(self):
        import json
        import subprocess
        from tools.shot.manifest import HERE
        program = """
          import {sampler} from './export.mjs'
          import assert from 'node:assert/strict'
          const data=JSON.parse(process.argv[1])
          data.clips[0].camera={zoom:[[0,1],[.8,2]]}
          const sample=sampler(data)
          const last=sample(9)
          assert.equal(last.camera.zoom,2)
          assert.equal(sample(4).camera.zoom,1.5)
          assert.equal(Object.keys(last.players[0].points).length,53)
          assert.notDeepEqual(sample(0).players[0].points,last.players[0].points)
          assert.deepEqual(last,sample(9))
          assert.throws(()=>sample(10))
          assert.throws(()=>sample(-1))
        """
        subprocess.run(['node', '--input-type=module', '-e', program, json.dumps(scene())],
                       cwd=HERE, check=True)


class BindingGeometry(unittest.TestCase):
    def test_occluded_guide_does_not_leak(self):
        import numpy as np
        from tools.shot.binding import sculpt
        depth = np.ones((13, 13))
        depth[6, 5] = 0
        sculpt(depth, np.arange(13), np.arange(13), [(6, 6, 10, 4)])
        self.assertEqual(depth[6, 5], 0)
        self.assertEqual(depth[0, 0], 1)
        self.assertGreater(depth[6, 6], 1)


class Cache(unittest.TestCase):
    def test_restore(self):
        from tools.shot.cache import store, restore, fingerprint
        from tempfile import TemporaryDirectory
        from dataclasses import replace
        with TemporaryDirectory() as d:
            base = Path(d)
            source, movie = base/'s.json', base/'s.mp4'
            art = base/'private.mjs'
            art.write_bytes(b'v1')
            source.write_bytes(b'{}')
            movie.write_bytes(b'test')
            req = Request(source, movie, art=art)
            key = fingerprint(req, {}, {})
            target = base/'copy.mp4'
            self.assertIsNone(restore(base, key, target))
            store(base, key, movie, {'frames': 3})
            self.assertEqual(restore(base, key, target), {'frames': 3})
            self.assertEqual(target.read_bytes(), b'test')
            (base/(key+'.mp4')).write_bytes(b'corrupt')
            self.assertIsNone(restore(base, key, target))
            self.assertFalse(target.exists())
            self.assertNotEqual(key, fingerprint(replace(req, backend='advanced'), {}, {}))
            self.assertNotEqual(key, fingerprint(req, {}, {'engine':'2'}))
            art.write_bytes(b'v2')
            self.assertNotEqual(key, fingerprint(req, {}, {}))


class Fallback(unittest.TestCase):
    def test_missing_devices_and_strict(self):
        from tools.shot.backends import resolve
        from dataclasses import replace
        req = Request(Path('shot.json'), Path('out.mp4'), 'auto')
        seen = []
        def inspect(mode):
            seen.append(mode)
            if mode != 'light':
                raise RuntimeError('No device')
            return {}
        def execute(r, versions):
            return {'ok': True}
        report = resolve(req, execute, inspect)
        self.assertEqual(report['backend'], 'light')
        self.assertEqual(seen, ['cinematic', 'advanced', 'light'])
        seen.clear()
        resolve(replace(req, backend='light'), execute, inspect)
        self.assertEqual(seen, ['light'])
        with self.assertRaises(RuntimeError):
            resolve(replace(req, strict=True), execute, inspect)

    def test_runtime_failure(self):
        from tools.shot.backends import resolve
        def execute(r, versions):
            if r.backend == 'cinematic':
                raise RuntimeError('Device lost')
            return {}
        report = resolve(Request(Path('a'), Path('b'), 'cinematic'), execute, lambda _: {})
        self.assertEqual(report['backend'], 'advanced')
        self.assertIn('Device lost', report['fallback'][0]['reason'])


class Delivery(unittest.TestCase):
    def test_camera_cutaway_and_subject(self):
        import tempfile
        from PIL import Image
        from tools.shot.finish import Composite
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            for layer, rgba in [('background', (8, 18, 26, 255)), ('lit', (0, 0, 0, 0))]:
                (work/layer).mkdir()
                Image.new('RGBA', (256,256), rgba).save(work/layer/'000000.png')
            row = dict(frame=0, time=0, camera=dict(y=128,zoom=1), players=[])
            comp = Composite(scene())
            cut = comp.frame(work, row)
            self.assertEqual(cut.tobytes(), comp.frame(work, row).tobytes())
            Image.new('RGBA', (256,256), (210,180,160,255)).save(work/'lit'/'000000.png')
            row['players'] = [{'y':232,'points':{'chest':[128,25,0]}}]
            self.assertGreater(comp.frame(work, row).getpixel((128,128))[0], 160)
