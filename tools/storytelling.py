"""Opt-in visual direction. Keep scene order, speech and caption times intact."""
import json
from pathlib import Path

CATALOG = {
    "hooks": {"none": "Original opening", "mystery-reveal": "Reveal the scene from the corners",
              "punch-in": "Start close and settle on the full scene"},
    "stories": {"question-discovery-answer": ["question", "discovery", "answer"],
                "myth-proof-truth": ["myth", "proof", "truth"],
                "before-after": ["before", "change", "after"]},
    "transitions": {"none": "Original cut", "zoom": "Subtle push at the cut",
                    "reveal": "Brand-colour edge wipe", "highlight": "Accent the frame edges"},
    "thumbnails": {"original": "Keep the current thumbnail", "banner": "Two lines over the chosen frame",
                   "card": "Two lines on a dark rounded panel"},
}
PACE = {"calm": 4, "balanced": 3, "dynamic": 2.5}
OPTIONS = {"hook": CATALOG["hooks"], "story": CATALOG["stories"], "pacing": PACE,
           "transition": CATALOG["transitions"], "loop": ("none", "seamless"),
           "interrupts": ("none", "auto"), "thumbnail": CATALOG["thumbnails"]}


def validate(ep):
    config = ep.get("storytelling", {})
    if not isinstance(config, dict):
        raise ValueError("storytelling must be an object")
    for key, value in config.items():
        if key == "lines":
            if (not isinstance(value, list) or len(value) != 2 or
                    not all(isinstance(x, str) and x.strip() and len(x) <= 28
                            and len(x.splitlines()) == 1 and x == x.strip() for x in value)):
                raise ValueError("storytelling.lines needs two short trimmed lines")
        elif key not in OPTIONS or not isinstance(value, str) or value not in OPTIONS[key]:
            raise ValueError(f"Invalid storytelling.{key}")
    if ("lines" in config) != (config.get("thumbnail", "original") != "original"):
        raise ValueError("Pair storytelling.lines with a banner or card thumbnail")
    for scene in ep["scenes"]:
        if "storyCut" in scene and (not isinstance(scene["storyCut"], str)
                                    or scene["storyCut"] not in CATALOG["transitions"]):
            raise ValueError("Invalid scene.storyCut")
    return config


def beats(name, size):
    start, middle, end = CATALOG["stories"][name]
    return [start if i == 0 else end if i == size-1 else middle for i in range(size)]


def audit(scenes, seconds):
    warnings = []
    previous = None
    for sc in scenes:
        reasons = []
        if sc["end"] - sc["start"] > seconds * 2:
            reasons.append("long-scene")
        visual = {k: v for k, v in sc.items() if k not in
                  ("id", "start", "end", "captions", "caption", "say", "word_times", "storyCut")}
        if visual == previous:
            reasons.append("repeated-layout")
        previous = visual
        if "captions" in sc:
            cursor = sc["start"]
            for cap in sc["captions"]:
                if cap["start"] - cursor > 1:
                    reasons.append("caption-gap")
                    break
                cursor = cap["end"]
            if sc["end"] - cursor > 1 and sc is not scenes[-1] and "caption-gap" not in reasons:
                reasons.append("caption-gap")
        if reasons:
            warnings.append({"scene": sc["id"], "review": reasons})
    return warnings


def compile_plan(ep, timeline):
    cfg = validate(ep)
    if not cfg:
        return None
    scenes = timeline["scenes"]
    interval = PACE[cfg.get("pacing", "balanced")]
    roles = beats(cfg["story"], len(scenes)) if "story" in cfg else []
    cuts = []
    for i, sc in enumerate(scenes):
        default = cfg.get("transition", "none")
        if roles and "transition" not in cfg:
            default = "reveal" if i == len(scenes)-1 else "highlight"
        cut = sc.get("storyCut", default) if i else "none"
        pulses = []
        if cfg.get("interrupts") == "auto" and sc.get("storyCut") != "none":
            # Align visual beats with actual caption changes when nearby.
            target = sc["start"] + interval
            stop = sc["end"] - .75
            while target < stop:
                nearby = [c["start"] for c in sc["captions"]
                          if abs(c["start"] - target) <= .4 and c["start"] < stop]
                point = min(nearby, key=lambda x: abs(x-target), default=target)
                pulses.append(round(point, 3))
                target = point + interval
        cuts.append({"cut": cut, "pulses": pulses})
    result = dict(cfg, cuts=cuts, beats=roles)
    if cfg.get("loop") == "seamless":
        last = scenes[-1]
        tail = last["end"] - max((c["end"] for c in last["captions"]), default=last["start"])
        if tail < .5:
            raise ValueError("Seamless loop needs 0.5s after the last caption. Extend the tail or omit loop.")
    timeline["storytelling"] = result
    return {"warnings": audit(scenes, interval), "beats": roles,
            "pulses": sum(len(c["pulses"]) for c in cuts)}


def register(sub):
    for group in CATALOG:
        p = sub.add_parser(group)
        p.add_argument("action", choices=["list", "describe"])
        p.add_argument("name", nargs="?", choices=list(CATALOG[group]))
    p = sub.add_parser("suggest")
    p.add_argument("--script", required=True, type=Path)
    p = sub.add_parser("retention")
    p.add_argument("action", choices=["check"])
    p.add_argument("timeline", type=Path)
    p = sub.add_parser("savings")
    p.add_argument("action", choices=["report"])
    p.add_argument("episode")
    p.add_argument("--channel")
    p.add_argument("--variant", default="egy")
    p.add_argument("--placeholder", action="store_true")


def query(a):
    if a.cmd in CATALOG:
        group = CATALOG[a.cmd]
        if a.action == "list":
            return list(group)
        if not a.name:
            raise ValueError("Specify a preset name")
        return {a.name: group[a.name]}
    if a.cmd == "retention":
        tl = json.loads(a.timeline.read_text(encoding="utf-8"))
        interval = PACE[tl.get("storytelling", {}).get("pacing", "balanced")]
        return {"warnings": audit(tl["scenes"], interval)}
    ep = json.loads(a.script.read_text(encoding="utf-8"))
    scenes = ep.get("scenes") or ep.get("lite")
    if not isinstance(scenes, list) or not scenes:
        raise ValueError("Expected scenes or lite in the script")
    question = any(c in str(scenes[0].get("say", "")) + ep.get("title", "") for c in "?؟")
    story = "question-discovery-answer" if question else "before-after"
    return {"storytelling": {"hook": "mystery-reveal" if question else "punch-in",
            "story": story, "interrupts": "auto", "pacing": "balanced"},
            "outline": CATALOG["stories"][story], "scenes": len(scenes)}
