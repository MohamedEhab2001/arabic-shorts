from pathlib import Path
import json, subprocess, tempfile, unittest
from unittest.mock import patch
from tools.production import produce
from tools.shot.rig import create,example

class StageTest(unittest.TestCase):
    def test_shot_and_missing_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp).resolve()
            ch=root/'channels/probe'
            ch.mkdir(parents=True)
            (root/'assets').mkdir()
            subprocess.run(['node','tools/environment/example.mjs',root/'assets/set.json'],check=True)
            create(ch/'rig',example())
            config=dict(profile='cinematic',channel='probe',format=[180,320,10])
            scene=dict(channel='probe',set='set.json',
                       marks=[dict(id='a',at=[0,0,0],size=1.8,eyes=1.56)],
                       beats=[dict(action='action',speaker='a',frames=2)])
            shot=dict(version=1,width=180,height=320,fps=10,duration=.2,actors={'a':{'package':'rig'}},
                      clips=[dict(start=0,end=.2,players=[dict(actor='a',x=0,y=0,scale=1,action='walk')])])
            for name,obj in [('production',config),('scene',scene),('shot',shot)]:
                (ch/(name+'.json')).write_text(json.dumps(obj))
            with patch('tools.channels.data_root',return_value=root):
                with patch('tools.production.command',return_value=''):
                    with self.assertRaisesRegex(ValueError,"quality.json"):
                        produce('probe',ch/'scene.json',ch/'failed.mp4')
                self.assertFalse((ch/'failed.mp4').exists())
                result=produce('probe',ch/'scene.json',ch/'take.mp4')
                self.assertEqual(result['stage']['plates'],2)
                self.assertEqual(result['quality']['checks']['hands'],4)
                self.assertEqual(result['encoded'],2)
