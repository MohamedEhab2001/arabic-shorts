"""Single catalog for discovery, JSON Schema and timeline defaults."""
import difflib
import json
import math
import re

DRAFT = "https://json-schema.org/draft/2020-12/schema"
ENTRANCES = {
    "none": "Visible immediately", "fade": "Fade in", "slideUp": "Rise and fade in",
    "pop": "Spring into place", "float": "Continuous vertical bobbing",
}
EASING = ["linear", "power2.out", "sine.inOut", "expo.out"]


def number(low, high, default):
    return {"type": "number", "minimum": low, "maximum": high, "default": default}


LEVEL = {"from": number(0, 1, .2), "to": number(0, 1, .8)}
SIZE = number(16, 240, 90)
WIDTH = number(64, 1080, 820)
COLOR = {"type": "string", "pattern": "^#[a-fA-F0-9]{6}$", "description": "Defaults to brand accent"}
CATALOG = {
    "water.fill": (
        "Animated water surface with foam and reflections", "wave liquid tank sea مياه ماء بحر موج",
        {**LEVEL, "width": WIDTH, "height": number(64, 1920, 520)},
        {"from": .1, "to": .85, "color": "#007ca9"}),
    "indicator.level": (
        "Vertical level gauge with a percentage", "water meter height منسوب مياه مستوى نسبة",
        {**LEVEL, "width": number(12, 300, 48), "height": number(64, 1600, 520)},
        {"from": .1, "to": .85}),
    "text.title": (
        "Single line headline", "text heading caption label عنوان نص كتابة",
        {"text": {"type": "string", "minLength": 1, "maxLength": 96, "pattern": r"\S"},
         "size": SIZE, "width": WIDTH}, {"text": "حكاية في دقيقة"}),
    "number.counter": (
        "Count between two numbers with an optional suffix", "count up statistics رقم أرقام عداد إحصائيات",
        {"from": number(-1e12, 1e12, 0), "to": number(-1e12, 1e12, 100),
         "size": SIZE, "suffix": {"type": "string", "maxLength": 24, "default": ""}},
        {"to": 26, "suffix": " متر"}),
    "progress.bar": (
        "Horizontal progress bar", "time loading شريط تقدم وقت",
        {"width": WIDTH, "height": number(4, 160, 26)}, {"width": 780}),
    "marker.pulse": (
        "Pulsing point in screen coordinates", "pin location highlight dot marker موقع نقطة دبوس",
        {"radius": number(2, 200, 24), "frequency": number(.1, 5, 1)}, {"radius": 30}),
}


def catalog():
    from tools.extensions import discover
    items = dict(CATALOG)
    for name, item in discover("component", "animation").items():
        items["ext."+name] = (item["description"], item["kind"],
                              {"size": number(1, 1920, 240), "data":{"type":"object","default":{}}}, {})
    return items


def definition(name):
    items = catalog()
    if name not in items:
        match = difflib.get_close_matches(str(name), items, n=1)
        raise ValueError(f"Unknown component {name!r}" + (f". Try {match[0]}" if match else ""))
    summary, _, props, sample = items[name]
    fields = {"type": {"const": "component"}, "name": {"const": name},
              "x": number(0, 1080, 540), "y": number(0, 1920, 960),
              "onWord": {"type": "string", "pattern": r"^\S+$"},
              "in": number(0, 1, 0), "out": number(0, 1, 1),
              "enter": {"enum": list(ENTRANCES), "default": "none"},
              "ease": {"enum": EASING, "default": "expo.out" if name == "number.counter" else "linear"},
              "props": {"type": "object", "properties": {**props, "color": COLOR},
                        "required": [key for key, field in props.items() if "default" not in field],
                        "additionalProperties": False}}
    example = {"type": "component", "name": name, "props": sample}
    return {"title": name, "description": summary, "type": "object", "properties": fields,
            "required": ["type", "name", "props"], "additionalProperties": False, "examples": [example]}


def schema():
    return {"$schema": DRAFT, "oneOf": [definition(name) for name in catalog()]}


def defaults(values, fields):
    return {**{key: spec["default"] for key, spec in fields.items() if "default" in spec}, **values}


def compile_layer(layer):
    from jsonschema import Draft202012Validator
    if not isinstance(layer, dict) or not isinstance(layer.get("name"), str):
        raise ValueError("Expected a component object with a name")
    spec = definition(layer["name"])
    error = next(Draft202012Validator(spec).iter_errors(layer), None)
    if error:
        raise ValueError(f"{error.json_path}: {error.message}")
    fields = spec["properties"]
    if "onWord" in layer and "in" in layer:
        raise ValueError("Choose onWord or in")
    result = defaults(layer, fields)
    result["props"] = defaults(layer["props"], fields["props"]["properties"])
    for obj in (result, result["props"]):
        if any(isinstance(v, float) and not math.isfinite(v) for v in obj.values()):
            raise ValueError("Expected finite values")
    if result["in"] >= result["out"]:
        raise ValueError("Expected in < out")
    return result


def compile_scenes(scenes, supported):
    for scene in scenes:
        for index, layer in enumerate(scene.get("elements", [])):
            if layer.get("type") != "component":
                continue
            try:
                if not supported:
                    raise ValueError("This style does not support components")
                scene["elements"][index] = compile_layer(layer)
            except ValueError as exc:
                raise ValueError(f"scene {scene['id']} elements[{index}]: {exc}") from exc


def search(query):
    terms = set(re.findall(r"\w+", query.casefold())) - {"animation", "animated", "component", "حركة"}
    results = []
    for name, (summary, tags, _, _) in catalog().items():
        haystack = f"{name} {summary} {tags}".casefold()
        score = sum(term in haystack for term in terms)
        if score or not terms:
            results.append((score, name, summary))
    return [{"name": n, "description": d} for _, n, d in sorted(results, key=lambda r: (-r[0], r[1]))]


def register(sub):
    cmd = sub.add_parser("components", help="query the component registry (JSON output)")
    actions = cmd.add_subparsers(dest="action", required=True)
    for action in ("list", "schema", "animations"):
        actions.add_parser(action)
    actions.add_parser("search").add_argument("query")
    actions.add_parser("describe").add_argument("name")
    actions.add_parser("validate").add_argument("file")


def run(args):
    if args.action == "schema":
        result = schema()
    elif args.action == "animations":
        result = {"enter": ENTRANCES, "ease": EASING}
    elif args.action == "describe":
        result = definition(args.name)
    elif args.action == "validate":
        with open(args.file, encoding="utf-8") as f:
            result = {"valid": True, "layer": compile_layer(json.load(f))}
    else:
        result = search(getattr(args, "query", ""))
    print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
