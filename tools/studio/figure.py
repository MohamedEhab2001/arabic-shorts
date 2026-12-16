"""Thin converging lens, all distances in the same unit."""
from . import number


def lens(home, data):
    f = number(data["focus"], .0001)
    d = number(data["distance"], .0001)
    if d == f:
        return {"image": None, "type": "at infinity"}
    position = f*d/(d-f)
    return dict(image=position, magnification=-position/d, type="real" if d>f else "virtual")


ACTIONS = {"lens": lens}
