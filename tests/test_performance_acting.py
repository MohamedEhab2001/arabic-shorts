import subprocess
import unittest


class CharacterPerformance(unittest.TestCase):
    def test_performance(self):
        subprocess.run(['node', 'tests/performance-acting.mjs'], check=True, timeout=40)

    def test_opt_in_schema(self):
        from tools.shot.manifest import validate
        model = dict(id='a', floor=410, hip=24, span=49, height=1, thigh=115,
                     shin=114, arm=98, fore=96)
        player = dict(actor='a', x=128, y=230, scale=.3, action='walk')
        clip = dict(start=0, end=1, cadence='twos', players=[player])
        shot = dict(version=1, width=256, height=256, fps=10, duration=1,
                    actors={'a':model}, clips=[clip])
        player['performance'] = dict(profile=dict(courage=.8), kind='walk')
        validate(shot)
        for bad in [dict(target=[1]), dict(profile=dict(courage=5)), dict(style='bad')]:
            player['performance'] = bad
            with self.assertRaises(ValueError):
                validate(shot)

    def test_customer_archive(self):
        import tempfile
        import zipfile
        from tools.product import export

        script = """
          import {perform} from './sdk/performance/index.mjs'
          import {sampler} from './tools/shot/export.mjs'
          if (typeof sampler !== 'function' || typeof perform !== 'function') throw Error('Missing actor SDK')
        """
        with tempfile.TemporaryDirectory() as root:
            with zipfile.ZipFile(export()['archive']) as archive:
                archive.extractall(root)
            subprocess.run(['node', '--input-type=module', '-e', script],
                           cwd=root, check=True, timeout=30)
