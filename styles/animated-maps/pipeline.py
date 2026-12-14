"""Map-only preparation and editorial checks. Loaded only for this style."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]


def globe(ep):
    return any(scene.get("view") == "globe" for scene in ep["scenes"])


def prepare(ep, profile, timeline):
    scenes = timeline["scenes"]
    labels = profile.get("series", {})
    series = ep.get("series") or {}
    if series.get("number"):
        badge = {"type": "badge", "text": f"{labels.get('number', '#')} {series['number']}"}
        scenes[0]["elements"] = scenes[0]["elements"] + [badge]
    if series.get("next"):
        card = {"type": "next", "label": labels.get("next", "Next"),
                "text": series["next"], "in": series.get("next_in", .35)}
        scenes[-1]["elements"] = scenes[-1]["elements"] + [card]
    if globe(ep):
        from tools import terrain
        timeline["terrain"] = terrain.ensure(ep)


def credits(ep):
    return ["Map data: Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com."]


def trailing_credits(ep):
    return [(ROOT / "assets/terrain/CREDITS.txt").read_text().strip()] if globe(ep) else []


def check(folder, ep, fix, strict, originality):
    # Legacy checkers import their sibling modules by name.
    tools = str(ROOT / "tools")
    if tools not in sys.path:
        sys.path.insert(0, tools)
    from tools import episode_check
    return episode_check.report(folder, ep, fix=fix, strict=strict, originality=originality)
