"""Resolve opt-in visual entrances against existing caption timings."""
import unicodedata


def token(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold())
                   if c.isalnum())


def index(scene, variant, cue):
    text = (scene.get("caption") or {}).get(variant) or (scene.get("say") or {}).get(variant, "")
    words = [token(w) for w in text.split()]
    key = token(cue) if isinstance(cue, str) and len(cue.split()) == 1 else ""
    if not key or words.count(key) != 1:
        raise ValueError(f"{scene['id']}: onWord needs one unique caption word in {variant}: {cue!r}")
    return words.index(key)


def apply(scene, variant, starts, duration):
    layers = []
    for layer in scene["elements"]:
        if "onWord" in layer:
            pos = index(scene, variant, layer["onWord"])
            entrance = starts[pos] / duration
            if not 0 <= entrance < layer.get("out", 1):
                raise ValueError(f"{scene['id']}: onWord falls outside element interval")
            layer = {**layer, "in": entrance}
            del layer["onWord"]
        layers.append(layer)
    return layers
