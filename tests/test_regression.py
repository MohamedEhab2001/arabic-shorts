import tempfile
import unittest
from pathlib import Path
from PIL import Image
from tools import regression as reg


class Regression(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.src, self.ref = self.root/'input', self.root/'ref'
        self.src.mkdir()
        self.path = self.src/'frame.png'
        self.frame = Image.new('RGBA', (80, 60), 'orange')
        self.frame.save(self.path)

    def test_reference(self):
        reg.snapshot(self.src, self.ref)
        self.assertIsNone(reg.references(self.ref)['reviewer'])
        with self.assertRaises(FileExistsError):
            reg.snapshot(self.src, self.ref)
        (self.ref/'frame.png').write_bytes(b'changed')
        with self.assertRaises(ValueError):
            reg.references(self.ref)

    def test_detection(self):
        reg.snapshot(self.src, self.ref, "test fixture")
        run = lambda: reg.compare(self.ref, self.src, self.root/'out')
        self.assertEqual(run()['status'], 'PASS')
        self.frame.putpixel((42, 22), (0, 0, 0, 255))
        self.frame.save(self.path)
        self.assertEqual(run()['issues'][0]['box'], [42, 22, 42, 22])
        self.path.unlink()
        self.assertEqual(run()['issues'][0]['reason'], 'missing')

    def test_gate(self):
        reg.snapshot(self.src, self.ref)
        output = self.root/'output'
        result = reg.compare(self.ref, self.src, output)
        self.assertEqual(reg.dashboard(output, {'visual':result}), 'REVIEW')
        self.assertEqual(reg.dashboard(output, {'visual':result, 'pose':{'status':'FAIL'}}), 'FAIL')
        with self.assertRaises(ValueError):
            reg.dashboard(output, {})

    def test_motion(self):
        import subprocess
        subprocess.run(['node', 'tests/stress.mjs'], check=True)

    def test_cli(self):
        import json
        import sys
        from unittest.mock import patch
        reg.snapshot(self.src, self.ref, 'fixture')
        report = self.root/'rig.json'
        def run(issues):
            report.write_text(json.dumps(dict(id='alternate', checked=80, issues=issues)))
            with patch.object(sys,'argv',['check.py','check',str(self.ref),str(self.src),
                                          str(self.root/'report'),'--rig',str(report)]):
                return reg.main()
        self.assertEqual(run([]),0)
        self.assertEqual(run([dict(code='digits', frame=14)]),1)
        for x,y in ((12,12),(27,43),(54,44)):
            self.frame.putpixel((x,y),(0,0,0,255))
        self.frame.save(self.path)
        self.assertEqual(run([]),1)
