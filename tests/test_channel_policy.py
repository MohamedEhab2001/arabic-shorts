import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from tools.production import policy, guard, prepare, produce
from tools.shot.rig import example, model, require_features


class PolicyTest(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        roots = patch('tools.channels.data_root',return_value=self.root)
        roots.start()
        self.addCleanup(roots.stop)
        for k, kind, extra in [('a','cinematic',{}),('b','maps',{}),('c','explainer',{'style':'ink-pop'})]:
            path = self.root/'channels'/k
            path.mkdir(parents=True)
            (path/'production.json').write_text(json.dumps(dict(channel=k,profile=kind,**extra)))

    def test_layer_order(self):
        self.assertEqual(policy('a',{'look':'desert'},{'look':'magic'})['look'],'magic')
        self.assertEqual(policy('a')['look'],'golden')

    def test_isolation(self):
        before = [policy(k) for k in ('b','c')]
        policy('a',{'daylight':'night'})['look']='comedy'
        self.assertEqual(before,[policy(k) for k in ('b','c')])
        self.assertNotIn('look',policy('b'))
        self.assertIsNone(policy('other'))

    def test_guard(self):
        for k,style in [('b','animated-maps'),('c','ink-pop')]:
            guard({'channel':k},style)
            with self.assertRaises(ValueError):
                guard({'channel':k},'cartoon-world-3d')
        with self.assertRaises(ValueError):
            guard({'channel':'a'},'animated-maps')
        guard({'channel':'other'},'ink-pop')

    def test_two_cinematic_channels_share_no_mutable_values(self):
        sibling = self.root/'channels'/'d'
        sibling.mkdir()
        (sibling/'production.json').write_text(json.dumps(dict(channel='d',profile='cinematic')))
        policy('a')['format'][0] = 2
        self.assertEqual(policy('a')['format'],[1080,1920,30])
        self.assertEqual(policy('d')['format'],[1080,1920,30])

    def test_locked(self):
        for key in ['strict','channel','profile','format','style','backend']:
            with self.assertRaises(ValueError):
                policy('a',{}, {key:False})

    def test_namespace(self):
        with self.assertRaises(ValueError):
            policy('../a')
        home = self.root/'channels'
        with self.assertRaises(ValueError):
            produce('a',home/'b/scene.json',home/'a/out.mp4')
        with self.assertRaises(ValueError):
            produce('a',home/'a/scene.json',home/'c/out.mp4')

    def test_missing_rig(self):
        data = dict(width=1080,height=1920,fps=30,actors={'role':{}},
                    clips=[dict(players=[dict(actor='role')])])
        with self.assertRaisesRegex(ValueError,'character package'):
            prepare(data,policy('a'))

    def test_automatic_features(self):
        player=dict(actor='lead',action='walk',x=200,y=900,scale=1)
        data=dict(version=1,width=1080,height=1920,fps=30,duration=1,
                  actors={'lead':model(example())},clips=[dict(start=0,end=1,players=[player])])
        prepare(data,policy('a'))
        self.assertTrue(player['lockFeet'])
        self.assertIn('performance',player)
        self.assertEqual(data['post']['look'],'golden')
        self.assertEqual(data['lights']['illustration']['daylight'],'morning')
        data['fps']=12
        with self.assertRaises(ValueError):
            prepare(data,policy('a'))

    def test_static_head(self):
        actor=model(example())
        actor['rig']['views']['front']['layers']={'head':{}}
        data=dict(actors={'lead':actor},clips=[dict(players=[dict(actor='lead',speaker='lead')])])
        with self.assertRaisesRegex(ValueError,'static head'):
            require_features(data)

    def test_changed_profile_in_same_process(self):
        p = self.root/'channels/a/production.json'
        old = policy('a')
        other = policy('b')
        p.write_text(json.dumps(dict(channel='a', profile='cinematic',daylight='night')))
        self.assertEqual(policy('a')['daylight'],'night')
        self.assertEqual(old['daylight'],'morning')
        self.assertEqual(other,policy('b'))

    def test_distribution_has_stage_and_no_accounts(self):
        from tools.product import files
        paths = set(files())
        self.assertTrue({'tools/production.py', 'tools/shot/stage.mjs',
                         'docs/CHANNEL-PRODUCTION.md'} <= paths)
        self.assertFalse(any(p.startswith('channels/') for p in paths))
