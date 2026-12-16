import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest


class StudioFrames(unittest.TestCase):
    def frames(self, scenes):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            path = base / "timeline.json"
            data = [dict(s, id=str(i), start=i, end=i+1, captions=[]) for i,s in enumerate(scenes)]
            path.write_text(json.dumps(dict(style="mixed-scene", scenes=data, duration=len(data))))
            times = [f"{i+.35:.2f}" for i in range(len(scenes))]
            def render(order):
                subprocess.run(["node", "engine/capture.js", str(path), str(base/"v.mp4"),
                                "--stills", ",".join(order)],check=True)
                return [hashlib.sha256((base/f"still_{stamp}.png").read_bytes()).hexdigest() for stamp in times]
            frames = render(times)
            self.assertEqual(len(set(frames)), len(times))
            self.assertEqual(frames,render(reversed(times)))

    def test_mix(self):
        self.frames([dict(mode="world",world=dict(shot="compare",camera=dict(dolly=[[0,0],[1,130]]))),
                     dict(mode="card",headline="ضوء")])

    def test_paper(self):
        self.frames([dict(mode="paper",paper=dict(title="رحلة الاسم",fact="من مدينة إلى بلد",source="معاينة")),
                     dict(mode="paper",paper=dict(title="تجربة",fact="المشهد الثاني",source="مثال"))])

    def test_figure(self):
        self.frames([dict(mode="figure",diagram="lift"),dict(mode="figure",diagram="lens")])

    def test_assemblies_and_impacts(self):
        ball=dict(x=200,y=700,r=60,vx=440)
        ring=dict(id="wheel",shape="ring",rotation=[0,[[0,0],[1,2]]])
        self.frames([dict(mode="stage", stage=dict(objects=[ring])),
                     dict(mode="physics", physics=dict(bodies=[ball]))])

    def test_document_layouts(self):
        info=dict(date="2001",source="notebook",fact="trial")
        doc=dict(info,disclosure="mock",title="demo")
        self.frames([dict(mode="paper",paper=dict(doc,layout="file")),
                     dict(mode="paper",paper=dict(doc,layout="timeline",events=[info,dict(info,date="2002")]))])
