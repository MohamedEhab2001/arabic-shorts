"""Build episode-specific posters independently of narration and video capture."""
import json
from pathlib import Path
import subprocess
import tempfile

from tools import channels

ROOT = Path(__file__).resolve().parents[1]


def render(ep_dir, ep, folder, stem):
    spec = ep.get("cover")
    if spec is None:
        return None
    lines = spec.get("lines") if isinstance(spec, dict) else None
    if (not isinstance(lines, list) or len(lines) != 2 or
            not all(isinstance(s, str) and s.strip() and "\n" not in s for s in lines)):
        raise ValueError("cover.lines needs two short, nonempty strings")
    if not (Path(ep_dir) / "cover.webp").is_file():
        raise ValueError("Add cover.webp beside episode.json")
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"{stem}.cover.jpg"
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        draft = Path(tmp) / target.name
        subprocess.run(["node", str(ROOT / "engine/cover.js"), str(ep_dir), str(draft),
                        json.dumps(lines, ensure_ascii=False), json.dumps(channels.settings(ep)["brand"])], check=True)
        draft.replace(target)
    return target
