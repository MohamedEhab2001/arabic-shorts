"""Compile an editorial brief to a normal episode and an AI-independent shot list."""
from tools.channels import slug
from . import number, text
from .strategy import current


def direct(home, data):
    profile = current(home)
    if data["pillar"] not in profile["pillars"]:
        raise ValueError("Unknown pillar")
    variant = slug(data["variant"])
    hooks = {text(h["line"]): text(h["image"]) for h in data["hooks"]}
    if len(hooks) < 3:
        raise ValueError("Compare three distinct openings")
    chosen = text(data["selected"])
    first = dict(id="hook", line=chosen, image=hooks[chosen], role="hook",
                 camera="close", seconds=data["hookSeconds"])
    shots, scenes, ids = [], [], set()
    cursor = 0
    for beat in [first, *data["beats"]]:
        key = slug(beat["id"])
        if key in ids:
            raise ValueError("Duplicate beat")
        ids.add(key)
        end = cursor + number(beat["seconds"], 0.1)
        shot = {k: text(beat[k]) for k in ("image", "camera", "role")}
        if shot["role"] == "proof":
            shot["source"] = text(beat["source"])
        shots.append(dict(shot, id=key, start=cursor, end=end, sound=beat.get("sound")))
        scene = dict(beat.get("scene", {}))
        scene.setdefault("elements", [])
        scenes.append(dict(scene, id=key, say={variant: text(beat["line"])}))
        cursor = end
    roles = [s["role"] for s in shots]
    if roles.index("proof") >= roles.index("payoff"):
        raise ValueError("Evidence must precede payoff")
    episode = dict(id=slug(data["id"]), title=text(data["title"]), channel=home.parent.name,
                   variants={variant: {}}, scenes=scenes)
    return dict(episode=episode, shots=shots, estimatedSeconds=cursor,
                audience=profile["audience"], promise=profile["promise"], revision=profile["revision"])


ACTIONS = {"direct": direct}
