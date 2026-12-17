"""A separate style can consume the profile without loading any production rig."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from tools import project


class Calibration(unittest.TestCase):
    def test_extension_calibration(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = project.initialize(Path(tmp) / "independent")
            ext = home / "extensions/minimal"
            ext.mkdir()
            (ext / "style.json").write_text('{"api":1}')
            (ext / "render.html").write_text("""
              <canvas id="stage" width="1080" height="1920"></canvas>
              <script type="module" src="/engine/runtime.mjs"></script>""")
            (ext / "renderer.mjs").write_text("""
              export function setup(state) {
                const tier=state.timeline.performance.name;
                if (tier==='ultra') throw Error('Unsupported tier');
                state.actorStage={device:{tier,kind:'software'}};
              }
              export function renderFrame({stage,seconds}){
                const c=stage.getContext('2d');
                c.fillStyle=seconds>0?'blue':'red';
                c.fillRect(0,0,1080,1920);
              }
            """)
            timeline = home / "test.json"
            timeline.write_text(json.dumps(dict(style="minimal", performanceApi=1, duration=.1,
                extensions=[dict(kind="style", id="minimal")], scenes=[dict(start=0, end=.1, elements=[])])))
            output = home / "out/selection"
            run = subprocess.run([sys.executable, "-m", "tools.calibrate", str(timeline), str(output),
                                  "--workers", "1", "--samples", "5", "--budget-ms", "30000",
                                  "--render", "best"], cwd=project.ENGINE, timeout=150, text=True,
                                 capture_output=True, env=dict(os.environ, SHORTS_PROJECT=str(home)))
            self.assertEqual(run.returncode, 0, run.stderr[-1000:])
            result = json.loads((output / "selection.json").read_text())
            self.assertEqual(result["selected"], "cinematic")
            self.assertTrue(result["probes"][-1]["failed"])
            report = json.loads((output / "cinematic-w1.json").read_text())
            self.assertEqual(len(report["sampleMs"]), 3)
            self.assertEqual(report["encoder"], "libx264")
