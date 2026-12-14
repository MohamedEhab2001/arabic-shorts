"""Browser and FFmpeg integration checks. No voice calls or committed fixtures."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

import shorts

ROOT = shorts.ROOT


def frames(video):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(video), "-vf", "scale=108:192",
                                   "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    return np.frombuffer(raw, dtype=np.uint8).reshape(-1, 192, 108, 3).astype(float)


class Capture(unittest.TestCase):
    def test_episode_covers(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in ("ecuador", "cairo-name"):
                folder, ep = shorts.load_episode(ROOT / "episodes" / name)
                poster = shorts.covers.render(folder, ep, Path(tmp), name)
                with Image.open(poster) as image:
                    self.assertEqual(image.format, "JPEG")
                    self.assertEqual(image.size, (1080, 1920))
                    image.verify()

    def test_audio_mix_and_ordered_parallel_frames(self):
        e = shorts.load_episode(ROOT / "episodes/misr")[1]
        e.update(id="test", scenes=e["scenes"][:1], drift=0)
        e["youtube"]["thumbnail_at"] = 1
        e["scenes"][0]["say"] = e["scenes"][0]["caption"] = {"egy": "مصر ولا إيجيبت؟"}
        # A deterministic voice substitute exercises word timing, music ducking and the mux.
        signal = .35 * np.sin(np.arange(shorts.SR) * (2 * np.pi * 360 / shorts.SR))
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "scene_audio", return_value=[signal]):
            out = Path(tmp)
            work = out / "work_egy"
            with patch.object(shorts, "render_paths", return_value=(out, work, "test_egy")):
                shorts.build_variant(".", e, "egy", False, "mock", 3, workers=2, provider="gemini")
                shorts.publish_files(".", e, "egy")
            meta = json.loads((out / "test_egy.youtube.json").read_text())
            self.assertIn("مصر", (out / meta["subtitles"]).read_text())
            with Image.open(out / meta["thumbnail"]) as image:
                self.assertEqual(image.size, (1080, 1920))
            video = out / meta["video"]
            streams = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams",
                                                          "-of", "json", str(video)]))["streams"]
            self.assertEqual([s["codec_name"] for s in streams], ["h264", "aac"])
            self.assertEqual(streams[1]["channels"], 2)
            self.assertEqual(streams[1]["disposition"]["default"], 1)
            timeline = work / "timeline.json"
            self.assertIn("data-a", timeline.read_text())
            single = out / "serial.mp4"
            subprocess.run(["node", str(ROOT / "engine/capture.js"), str(timeline), str(single),
                            "--fps", "3", "--voice", str(work / "voice.wav")], check=True)
            a, b = frames(video), frames(single)
            self.assertEqual(len(a), 8)
            self.assertGreater(np.abs(a[0]-a[-1]).mean(), 5)
            self.assertLess(np.abs(a-b).mean(axis=(1, 2, 3)).max(), 1.0)

    def test_globe_photo_and_cast(self):
        cave = shorts.load_episode(ROOT / "episodes/swimmers-cave")[1]
        misr = shorts.load_episode(ROOT / "episodes/misr")[1]
        shots = [cave["scenes"][0], misr["scenes"][2], misr["scenes"][3]]
        for i, scene in enumerate(shots):
            scene.update(start=i*4, end=(i+1)*4)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            timeline = out / "timeline.json"
            timeline.write_text(json.dumps(dict(duration=12, scenes=shots, cast=misr["cast"],
                terrain=["global", "egypt"], photos=json.loads((ROOT/"assets/photos/index.json").read_text()))))
            subprocess.run(["node", str(ROOT / "engine/capture.js"), str(timeline), str(out / "unused.mp4"),
                            "--stills", "2,6,10", "--stills-dir", tmp], check=True)
            for time in (2, 6, 10):
                with Image.open(out / f"still_{time}.00.png") as image:
                    self.assertEqual(image.size, (1080, 1920))
                    self.assertGreater(np.asarray(image.resize((54, 96))).std(), 15)

    def test_episode_animation_seeks_and_composites(self):
        from tools.episode_animation import source_for
        folder, episode = shorts.load_episode(ROOT / "episodes/panama-locks")
        shots = [episode["scenes"][3], episode["scenes"][-1]]
        for i, scene in enumerate(shots):
            scene.update(start=i*4, end=(i+1)*4)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            timeline = out / "timeline.json"
            timeline.write_text(json.dumps(dict(duration=8, scenes=shots,
                animation=source_for(folder, episode))))
            cmd = ["node", str(ROOT / "engine/capture.js"), str(timeline), str(out/"unused.mp4"),
                   "--stills-dir", tmp, "--stills"]
            subprocess.run(cmd + ["0,3,6"], check=True)
            def pixels(t):
                with Image.open(out / f"still_{t}.00.png") as image:
                    return np.array(image.convert("RGB").resize((108, 192)), dtype=float)
            early, late, overlay = map(pixels, (0, 3, 6))
            self.assertGreater(np.abs(early[55:115]-late[55:115]).mean(), 12)
            self.assertGreater(overlay[90:114].std(), 20)
            subprocess.run(cmd + ["6,3"], check=True)
            # Allow subpixel antialiasing differences between Chromium processes.
            self.assertLess(np.abs(late - pixels(3)).mean(), 0.25)

    def test_non_map_canvas_and_custom_thumbnail(self):
        folder, ep = shorts.load_episode(ROOT / "channels/demo/examples/intro")
        self.assertTrue(shorts.check_cmd(folder, ep, False, True))
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            with patch.object(shorts, "render_paths", return_value=(out, out / "work", "demo")):
                shorts.build_variant(folder, ep, "egy", True, "unused", 2)
                shorts.publish_files(folder, ep, "egy", True)
            timeline = json.loads((out / "work/timeline.json").read_text())
            self.assertEqual(timeline["style"], "canvas-demo")
            self.assertNotIn("terrain", timeline)
            self.assertNotIn("voices", timeline)
            with Image.open(out / "demo.thumbnail.png") as image:
                self.assertEqual(image.getpixel((700, 960))[:3], (68, 255, 186))
            video = frames(out / "demo.mp4")
            self.assertGreater(video[-1, 96, 70, 1] - video[0, 96, 70, 1], 100)

    def test_registry_on_both_styles_with_nonsequential_seeks(self):
        from tools import components
        for style in ("animated-maps", "canvas-demo"):
            with self.subTest(style=style), tempfile.TemporaryDirectory() as tmp:
                out = Path(tmp)
                scene = dict(id="demo", start=0, end=4, view="map", captions=[], elements=[])
                for idx, name in enumerate(components.CATALOG):
                    layer = components.definition(name)["examples"][0]
                    layer.update(x=540, y=200 + idx * 280, enter=list(components.ENTRANCES)[idx % 5])
                    if name == "water.fill":
                        layer.update(y=340, x=300, enter="none")
                        layer["props"].update(width=350, height=300)
                    scene["elements"].append(layer)
                components.compile_scenes([scene], True)
                timeline = out / "timeline.json"
                timeline.write_text(json.dumps(dict(duration=4, style=style, theme={"background": "#111827"},
                                                    scenes=[scene])))
                cmd = ["node", str(ROOT / "engine/capture.js"), str(timeline), str(out / "video.mp4"),
                       "--stills-dir", tmp, "--stills"]
                subprocess.run(cmd + ["3,0"], check=True)
                with Image.open(out / "still_3.00.png") as late, Image.open(out / "still_0.00.png") as early:
                    self.assertEqual(late.size, (1080, 1920))
                    # The water surface crosses the centre of the tank.
                    self.assertGreater(np.asarray(late)[340, 300, 2], np.asarray(early)[340, 300, 2] + 50)
