import subprocess
import unittest


class CharacterLighting(unittest.TestCase):
    def test_illustrated_lighting(self):
        subprocess.run(['node', 'tests/lighting.mjs'], check=True, timeout=30)

    def test_opt_in_and_tracks(self):
        from tools.shot.manifest import validate
        model = dict(id='a', floor=410, hip=24, span=49, height=1, thigh=115,
                     shin=114, arm=98, fore=96)
        shot = dict(version=1, width=256, height=256, fps=10, duration=1,
                    actors={'a':model}, clips=[dict(start=0, end=1, players=[
                        dict(actor='a', x=128, y=230, scale=.3, action='walk')])])
        good = dict(shadow=[.4,.6,.88], bands=[dict(center=.1, width=.4, window=True)],
                    tracks=dict(azimuth=[[0,0],[1,360]]))
        validate(shot | dict(lights=dict(illustration=good)))
        for invalid in [dict(dust=701), dict(line=1.1), dict(shadow=[1,.2]),
                        dict(bands=[dict(width=-1, center=0)]), dict(unknown=1),
                        dict(tracks=dict(rim=[[1,1],[1,0]])), dict(tracks=dict(fill=[[0,-1]]))]:
            with self.assertRaises(ValueError):
                validate(shot | dict(lights=dict(illustration=invalid)))

    def test_customer_archive_can_light_a_drawing(self):
        import tempfile
        import zipfile
        from tools.product import export

        script = """
          import {lightLayer} from './sdk/lighting/index.mjs'
          const image = {width: 2, height: 1,
            data: new Uint8ClampedArray([128,128,128,255,0,0,0,0])}
          lightLayer(image, [], {key:0, fill:.4, rim:0})
          if (image.data[0]>=128 || image.data[3]!==255 || image.data[7]!==0)
            throw Error('Unexpected light or alpha in exported package')
        """
        with tempfile.TemporaryDirectory() as root:
            with zipfile.ZipFile(export()['archive']) as archive:
                archive.extractall(root)
            subprocess.run(['node', '--input-type=module', '-e', script],
                           cwd=root, check=True, timeout=30)
