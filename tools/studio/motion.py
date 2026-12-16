"""Check planned collisions between screen-space targets and hand positions."""
from math import dist
from . import number


def contacts(home, data):
    tolerance = number(data.get("tolerance", 3))
    misses = []
    for sample in data["samples"]:
        points = [[number(v, -1e6, 1e6) for v in sample[k]] for k in ("hand", "target")]
        if any(len(p) != 2 for p in points):
            raise ValueError("Two coordinates required")
        delta = dist(*points)
        if delta > tolerance:
            misses.append({"frame": number(sample["frame"]), "distance": delta})
    if not data["samples"]:
        raise ValueError("Missing motion samples")
    return dict(checked=len(data["samples"]), misses=misses)


ACTIONS = {"contacts": contacts}
