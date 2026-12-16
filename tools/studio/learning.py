"""Locate retention changes and compare paired treatments at equal ages."""
from statistics import median
from . import number, text
from .metrics import report, FIELDS, WINDOWS


def drops(home, data):
    scenes = data["timeline"]["scenes"]
    points = data["curve"]
    found = []
    previous = None
    for point in points:
        t, value = number(point["second"]), number(point["percent"])
        scene = next((s for s in scenes if s["start"] <= t < s["end"]), None)
        if scene is None and t == scenes[-1]["end"]:
            scene = scenes[-1]
        if scene is None or (previous and t <= previous[0]):
            raise ValueError("Check curve order and timeline")
        if previous and previous[1] > value:
            cap = next((c for c in scene.get("captions", []) if c["start"] <= t < c["end"]), {})
            found.append(dict(start=previous[0], end=t, scene=scene["id"], caption=cap.get("text"),
                              points=previous[1]-value))
        previous = t, value
    return sorted(found, key=lambda row: -row["points"])


def compare(home, data):
    key = text(data["metric"])
    if key not in FIELDS or data["hours"] not in WINDOWS:
        raise ValueError("Unknown metric or window")
    posts = report(home, {"platform": data["platform"]})
    used, deltas, missing = set(), [], []
    for a, b in data["pairs"]:
        if a == b or a in used or b in used:
            raise ValueError("Use disjoint pairs")
        used.update([a,b])
        rows = [posts.get(p, {}).get(str(data["hours"])) for p in (a,b)]
        if any(not row or row["metrics"].get(key) is None for row in rows):
            missing.append([a,b])
        else:
            deltas.append(rows[1]["metrics"][key] - rows[0]["metrics"][key])
    return dict(differences=deltas, medianChange=median(deltas) if deltas else None,
                positive=sum(d>0 for d in deltas), missing=missing, hypothesis=text(data["hypothesis"]))


def forecast(home, data):
    posts = report(home, data)
    result = {}
    for post, windows in posts.items():
        first, last = windows["6"], windows["24"]
        if not first or first["metrics"].get("views") is None:
            continue
        peers = [w["24"]["metrics"]["views"] for w in posts.values() if w["24"]
                 and w["24"]["observed"] < first["observed"]
                 and w["24"].get("format") == first.get("format")
                 and w["24"]["metrics"].get("views") is not None]
        result[post] = dict(heuristic=2.5*first["metrics"]["views"],
                            baseline=median(peers) if peers else None,
                            actual=last["metrics"].get("views") if last else None)
    return result


ACTIONS = {"drops":drops, "compare":compare, "forecast":forecast}
