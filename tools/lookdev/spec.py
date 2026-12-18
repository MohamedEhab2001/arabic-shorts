"""Portable validation for a lighting study in linear color and Z-up scene units."""
import json
import math
from pathlib import Path

LIGHTS = ("key", "fill", "rim", "bounce")


def fields(item, names, where):
    if not isinstance(item, dict) or set(item) != set(names):
        raise ValueError(f"Expected {', '.join(names)} in {where}")


def scalar(x, lo, hi, field):
    if type(x) not in (int, float) or not lo <= x <= hi or not math.isfinite(x):
        raise ValueError(f"{field} must be finite and within [{lo}, {hi}]")


def triple(x, lo, hi, field):
    if not isinstance(x, list) or len(x) != 3:
        raise ValueError(f"{field} needs three values")
    for value in x:
        scalar(value, lo, hi, field)


def validate(doc):
    fields(doc, ("version", *LIGHTS, "fog", "grade"), "look")
    if type(doc["version"]) is not int or doc["version"] != 1:
        raise ValueError("Unsupported look version")
    for name in LIGHTS:
        light = doc[name]
        fields(light, ("direction", "color", "energy", "angleDegrees"), name)
        triple(light["direction"], -1, 1, name + ".direction")
        if math.hypot(*light["direction"]) < 1e-6:
            raise ValueError(f"{name} needs a direction")
        triple(light["color"], 0, 1, name + ".color")
        scalar(light["energy"], 0, 100, name + ".energy")
        scalar(light["angleDegrees"], 0, 180, name + ".angleDegrees")
    fog = doc["fog"]
    fields(fog, ("density", "color", "center", "size"), "fog")
    scalar(fog["density"], 0, 1, "fog.density")
    triple(fog["color"], 0, 1, "fog.color")
    triple(fog["center"], -1e5, 1e5, "fog.center")
    triple(fog["size"], 1e-4, 1e5, "fog.size")
    grade = doc["grade"]
    fields(grade, ("exposure", "transform"), "grade")
    scalar(grade["exposure"], -10, 10, "grade.exposure")
    if grade["transform"] not in ("AgX", "Standard"):
        raise ValueError("Unsupported view transform")
    return doc


def read_look(path):
    return validate(json.loads(Path(path).read_text(encoding="utf-8")))
