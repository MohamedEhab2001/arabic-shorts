import unittest
from tools.shot import rig


class Contract(unittest.TestCase):
    def test_valid(self):
        rig.SCHEMA.check_schema(rig.SCHEMA.schema)
        rig.validate(rig.example())

    def test_rejections(self):
        for group, field, value in [('skeleton','arm',0), ('skeleton','shin',float('inf')),
                                    ('character','version',4),('character','id','../'),
                                    ('appearance','parts',['leg']),('views','back',{'yaw':45}),
                                    ('hands','lengths',[[3,2,1]]),('appearance','palette',{})]:
            bundle = rig.example()
            bundle[group][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                rig.validate(bundle)


class Packages(unittest.TestCase):
    def test_substitute_and_validate(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as d:
            root = Path(d).resolve()
            for name in ('a','b'):
                rig.create(root/name,rig.example(name))
            self.assertEqual(rig.read(root/'a'),rig.example('a'))
            with self.assertRaises(FileExistsError):
                rig.create(root/'a',rig.example('a'))
            for edit,expected in [([], 'a'), (['lead='+str(root/'b')],'b')]:
                shot = dict(actors={'lead':{'package':'a'}})
                rig.resolve_roles(shot,root,edit)
                self.assertEqual(shot['actors']['lead']['id'],expected)
            for edit in [['missing=x'], ['lead=a','lead=b'], []]:
                with self.assertRaises(ValueError):
                    rig.resolve_roles(dict(actors={'lead':{'package':'../a'}}),root,edit)


class Motion(unittest.TestCase):
    def test_rig(self):
        import subprocess
        subprocess.run(['node', 'tests/rig.mjs'], check=True, cwd=rig.Path(__file__).resolve().parents[1])


class Artwork(unittest.TestCase):
    def test_paired_ink_and_color(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from PIL import Image
        with TemporaryDirectory() as d:
            root = Path(d)/'sample'
            b = rig.example()
            b['views']['front']['layers']={'head': dict(color='assets/f.png',line='assets/g.png',width=24,pivot=[3,4])}
            rig.create(root,b)
            def png(name,k):
                Image.new('RGBA',(k,k),'green').save(root/'assets'/name)
            png('f.png',8)
            png('g.png',16)
            with self.assertRaises(ValueError):
                rig.read(root)
            png('g.png',8)
            self.assertEqual(len(rig.read(root)['images']),2)
            self.assertRaises(ValueError,rig.local,root,'../elsewhere.png')


class Preflight(unittest.TestCase):
    def test_lock_and_drift(self):
        from pathlib import Path
        from types import SimpleNamespace
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as d:
            root = Path(d)/'sample'
            rig.create(root,rig.example())
            cmd = SimpleNamespace(operation='lock',directory=root)
            self.assertTrue(rig.run(cmd)['locked'])
            with self.assertRaises(FileExistsError):
                rig.run(cmd)
            path = root/'appearance.json'
            path.write_text(path.read_text().replace('#166866','#776655'))
            with self.assertRaisesRegex(ValueError,'lock'):
                rig.read(root)

    def test_incompatible_role(self):
        b = rig.example()
        b['character']['capabilities'] = ['walk']
        with self.assertRaisesRegex(ValueError,'run'):
            rig.require_features(dict(actors={'a':rig.model(b)},
                                      clips=[dict(players=[dict(actor='a',action='travel')])]))
        for section,key in [('hands','poses'),('expressions','mouths')]:
            b=rig.example()
            b[section][key].pop()
            with self.assertRaises(ValueError):
                rig.validate(b)
