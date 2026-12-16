"""Map-only preparation and editorial checks. Loaded only for this style."""
import json
import re
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]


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


def credits(ep):
    sources = dict.fromkeys(sc.get("mapPalette", {}).get("raster", {}).get("credit")
                            for sc in ep.get("scenes", []))
    return [s for s in sources if s] + ["Map data: Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com."]


def trailing_credits(ep):
    return []


def check(folder, ep, fix, strict, originality):
    # Legacy checkers import their sibling modules by name.
    tools = str(ROOT / "tools")
    if tools not in sys.path:
        sys.path.insert(0, tools)
    from tools import episode_check
    return episode_check.report(folder, ep, fix=fix, strict=strict, originality=originality)


MOVES = {"push": (1.8, 1), "pull": (1, 1.8), "hold": (1, 1)}


def looks():
    return json.loads(Path(__file__).with_name("looks.json").read_text(encoding="utf8"))


def capabilities():
    return {"style": "animated-maps", "mapLook": ["classic", *looks()],
            "moves": list(MOVES), "coordinates": "[longitude, latitude]",
            "example": {"view": "map", "mapLook": "night",
                        "mapFocus": {"at": [46.6753, 24.7136], "label": "الرياض",
                                     "country": "SAU", "width": 18, "move": "push",
                                     "onWord": "الرياض"}}}


def contains(geometry, at):
    """Screen out misplaced pins against the same simplified polygons we draw."""
    x, y = at

    def inside(ring):
        hit = False
        for (a, b), (c, d) in zip(ring, ring[1:]):
            if (b > y) != (d > y) and x < a + (y - b) * (c - a) / (d - b):
                hit = not hit
        return hit

    polygons = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        polygons = [polygons]
    return any(inside(outer) and not any(map(inside, holes)) for outer, *holes in polygons)


def expand_maps(ep, profile):
    """Compile only requested map assets to existing camera keys and layers."""
    if "mapLook" not in profile and not any("mapFocus" in s or "mapLook" in s for s in ep["scenes"]):
        return
    catalog = looks()
    default = profile.get("mapLook", "classic")
    if default not in ("classic", *catalog):
        raise ValueError(f"Unknown mapLook {default!r}")
    codes = None
    for scene in ep["scenes"]:
        if scene.get("view") != "map":
            if "mapFocus" in scene or "mapLook" in scene:
                raise ValueError("mapFocus and mapLook require view=map")
            continue
        look = scene.get("mapLook", default)
        if look not in ("classic", *catalog):
            raise ValueError(f"Unknown mapLook {look!r}")
        palette = catalog.get(look, {})
        if look in ("satellite", "terrain"):
            tile = scene.get("mapRaster", ep.get("mapRaster", profile.get("mapRaster")))
            if not isinstance(tile, dict):
                raise ValueError("mapRaster requires file, EPSG:3857 bbox and credit")
            bounds = tile.get("bbox")
            if not (isinstance(bounds, list) and len(bounds) == 4
                    and all(type(v) in (int, float) and abs(v) <= 20037508.35 for v in bounds)
                    and bounds[0] < bounds[2] and bounds[1] < bounds[3]):
                raise ValueError("Invalid mapRaster bbox in Web Mercator metres")
            name = tile.get("file")
            if not isinstance(name, str) or not re.fullmatch(r"[a-zA-Z0-9_-]+\.(jpg|png|webp)", name):
                raise ValueError("Invalid raster filename under assets/geo")
            if not (ROOT / "assets/geo" / name).is_file():
                raise ValueError(f"Missing map raster assets/geo/{name}")
            if not isinstance(tile.get("credit"), str) or not tile["credit"].strip():
                raise ValueError("Missing raster credit")
            palette = {**palette, "raster": tile}
        if palette:
            scene["mapPalette"] = palette
        if "mapFocus" not in scene:
            continue
        focus = scene.pop("mapFocus")
        if not isinstance(focus, dict) or set(focus) - {"at", "label", "country", "width", "move", "onWord"}:
            raise ValueError("Invalid mapFocus options")
        at, label = focus.get("at"), focus.get("label")
        if not (isinstance(at, list) and len(at) == 2 and
                all(type(n) in (int, float) and -limit <= n <= limit
                    for n, limit in zip(at, (180, 85)))):
            raise ValueError("Expected mapFocus.at [longitude, latitude] in projection bounds")
        if not isinstance(label, str) or not label.strip() or any(c in label for c in "<>"):
            raise ValueError("Expected plain mapFocus.label")
        width, move = focus.get("width", 12), focus.get("move", "push")
        if type(width) not in (int, float) or not .1 <= width <= 180 or not isinstance(move, str) or move not in MOVES:
            raise ValueError("Invalid mapFocus width or move")
        if "camera" in scene:
            raise ValueError("Choose mapFocus or explicit camera keys")
        scene["camera"] = [{"center": at, "width": width * scale, "t": t}
                           for t, scale in enumerate(MOVES[move])]
        cue = {"onWord": focus["onWord"]} if "onWord" in focus else {}
        if "country" in focus:
            if codes is None:
                data = json.loads((ROOT / "assets/geo/countries50.geojson").read_text(encoding="utf8"))
                codes = {f["properties"]["iso"]: f["geometry"] for f in data["features"]}
            iso = focus["country"]
            if not isinstance(iso, str) or iso not in codes:
                raise ValueError(f"Unknown mapFocus country: {iso!r}")
            if not contains(codes[iso], at):
                raise ValueError(f"{scene['id']}: {at} outside {iso} on the bundled map. Check coordinates and coastlines.")
            scene["elements"].append({"type": "highlight", "iso": [iso],
                                      "color": palette.get("focus", "#ffcd4b"), **cue})
        scene["elements"].append({"type": "pin", "at": at, "text": label,
                                  "color": palette.get("marker", "#e94b4b"), **cue})
