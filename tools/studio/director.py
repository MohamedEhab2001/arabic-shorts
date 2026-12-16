"""Plan explicit evidence, visual beats and narration against an editorial budget."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
from tools.channels import slug
from . import number, text
from .strategy import current
from .paper import document


def opening(data):
    choices = {}
    for candidate in data["hooks"]:
        line = text(candidate["line"])
        if line in choices:
            raise ValueError("Duplicate hook")
        choices[line] = candidate
    if len(choices) < 3:
        raise ValueError("Compare three distinct openings")
    selected = data.get("selected")
    if selected is None:
        # Author ratings, stable input order for ties. No fabricated performance scores.
        selected = max(choices, key=lambda k: number(choices[k]["rating"], 0, 5))
    if selected not in choices:
        raise ValueError("Select a supplied opening")
    return dict(choices[selected], id="hook", line=selected, role="hook",
                camera="close", seconds=data["hookSeconds"])


def visuals(home, beat, duration):
    if sum(key in beat for key in ("objects", "document", "simulation")) > 1:
        raise ValueError("Choose one visual per beat")
    scene = deepcopy(beat.get("scene", {}))
    if not isinstance(scene, dict):
        raise ValueError("Invalid scene")
    if "document" in beat:
        scene.update(document(home, beat["document"]))
    elif "simulation" in beat:
        if beat["simulation"].get("kind") in ("flight", "orbit", "flood"):
            scene.update(mode="simulation", simulation=beat["simulation"])
        else:
            scene.update(mode="physics", physics=beat["simulation"])
    elif "objects" in beat:
        scene.update(mode="stage", stage={"objects": beat["objects"],
                                         "camera": beat.get("track", {})})
    elif "world" in scene:
        scene.setdefault("mode", "world")
    elif "diagram" in scene:
        scene.setdefault("mode", "figure")
    elif not scene.get("elements") and not scene.get("mode"):
        scene.update(mode="card")
    scene.setdefault("headline", text(beat["line"]))
    scene.setdefault("elements", [])
    if beat.get("sound"):
        event = beat["sound"]
        if isinstance(event, str):
            event = {"kind": event, "at": 0}
        scene.setdefault("sounds", []).append(event)
    for cue in scene.get("sounds", []):
        if cue["kind"] not in ("pop", "tick", "ding") or number(cue["at"]) >= duration:
            raise ValueError("Invalid scene cue")
        number(cue.get("gain", 1), 0, 2)
    return scene


def preflight(scenes, shots):
    tasks = [dict(scene=scene, seconds=shot["end"] - shot["start"])
             for scene, shot in zip(scenes, shots) if scene.get("mode") in ("stage", "physics", "simulation")]
    if not tasks:
        return
    if sum(task["seconds"] for task in tasks) > 600:
        raise ValueError("Split simulations and assemblies into shorter chapters")
    script = Path(__file__).with_name("preflight.mjs")
    try:
        proc = subprocess.run(["node", str(script)], input=json.dumps(tasks, allow_nan=False),
                              capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired as exc:
        raise ValueError("Scene validation timed out") from exc
    if proc.returncode:
        raise ValueError(proc.stderr.strip()[:400])


def choose_visual(beat, previous, allowed):
    """Prefer a new composition, then the strongest author rating. Never change evidence."""
    if "options" not in beat:
        return beat
    if any(key in beat for key in ("objects", "document", "simulation", "scene")):
        raise ValueError("Ambiguous visual selection")
    choices = []
    for option in beat["options"]:
        if set(option) - {"image", "objects", "track", "document", "simulation", "scene", "rating", "camera"}:
            raise ValueError("Options can only change visuals")
        image = text(option["image"])
        candidate = {**beat, **option}
        if "objects" in option:
            mode = "stage"
        elif "document" in option:
            mode = "paper"
        elif "simulation" in option:
            kind = option["simulation"].get("kind")
            mode = "simulation" if kind in ("flight", "orbit", "flood") else "physics"
        else:
            scene = option.get("scene", {})
            default = "world" if "world" in scene else "figure" if "diagram" in scene else "card"
            mode = scene.get("mode", default)
        if allowed is None or mode in allowed:
            choices.append(((image != previous, number(option.get("rating", 0), 0, 5)), candidate))
    if not choices:
        raise ValueError("No compatible visuals")
    return max(choices, key=lambda pair: pair[0])[1]


def direct(home, data):
    profile = current(home)
    if "modes" in data and not isinstance(data["modes"], list):
        raise ValueError("Expected mode list")
    if data["pillar"] not in profile["pillars"] or set(data.get("tags", [])) & set(profile["exclusions"]):
        raise ValueError("Outside editorial scope")
    variant = slug(data["variant"])
    first = opening(data)
    pace = number(data.get("wordsPerSecond", 3), .1, 15)
    shots, scenes, issues, sources = [], [], [], {}
    cursor = 0
    paid = False
    for beat in [first, *data["beats"]]:
        beat = choose_visual(beat, shots[-1]["image"] if shots else None, data.get("modes"))
        key, line = slug(beat["id"]), text(beat["line"])
        if any(s["id"] == key for s in shots):
            raise ValueError("Duplicate beat")
        estimate = len(line.split()) / pace
        duration = number(beat.get("seconds", max(1, estimate)), .1)
        if estimate > duration * 1.15:
            issues.append(dict(id=key, reason="narration", suggestedSeconds=round(estimate, 2)))
        role = text(beat["role"])
        scene = visuals(home, beat, duration)
        if "modes" in data and scene.get("mode", "card") not in data["modes"]:
            raise ValueError("Mode outside production brief")
        default_camera = "wide" if shots and shots[-1]["camera"] == "close" else "close"
        if data.get("autoCamera"):
            if role in ("proof", "payoff") or scene.get("mode") == "paper":
                default_camera = "close"
            elif scene.get("mode") in ("simulation", "physics", "stage", "world"):
                default_camera = "wide"
        camera = text(beat.get("camera", default_camera))
        if scene.get("mode") == "stage" and camera in ("wide", "close"):
            track = scene["stage"].setdefault("camera", {})
            track.setdefault("dolly", [[0, 0], [duration, 180 if camera == "close" else -120]])
        shot = dict(id=key, start=cursor, end=cursor+duration, role=role, camera=camera,
                    image=text(beat["image"]), mode=scene.get("mode"), cues=scene.get("sounds", []))
        if role == "proof":
            source = text(beat.get("source", scene.get("paper", {}).get("source", "")))
            if scene.get("paper", {}).get("source", source) != source:
                raise ValueError("Document source mismatch")
            sources[key] = shot["source"] = source
        if role == "payoff":
            refs = beat.get("proofIds", list(sources))
            if not isinstance(refs, list) or not refs or any(ref not in sources for ref in refs):
                raise ValueError("Payoff requires earlier evidence")
            shot["proofIds"] = refs
            paid = True
        if duration > number(data.get("maxHold", 6), .1):
            issues.append(dict(id=key, reason="long hold", suggestedCuts=round(duration / data.get("maxHold", 6))))
        if shots and shots[-1]["image"] == shot["image"]:
            issues.append(dict(id=key, reason="repeated visual"))
        shots.append(shot)
        scenes.append(dict(scene, id=key, say={variant: line}))
        cursor += duration
    if not paid:
        raise ValueError("Missing payoff")
    if "maxSeconds" in data and cursor > number(data["maxSeconds"], .1):
        raise ValueError("Over duration budget")
    if data.get("loop") and shots[-1]["image"] != shots[0]["image"]:
        issues.append(dict(id=shots[-1]["id"], reason="loop mismatch", target=shots[0]["image"]))
    preflight(scenes, shots)
    episode = dict(id=slug(data["id"]), title=text(data["title"]), channel=home.parent.name,
                   variants={variant: {}}, scenes=scenes)
    return dict(episode=episode, shots=shots, estimatedSeconds=cursor, review=issues,
                selected=first["line"], sources=sources, storyRules=profile["storyRules"],
                audience=profile["audience"], promise=profile["promise"], revision=profile["revision"])


ACTIONS = {"direct": direct}
