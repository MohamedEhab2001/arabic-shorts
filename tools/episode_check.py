"""Check an episode against the library before anything is voiced or rendered.

  python3 shorts.py check episodes/<id>          # report
  python3 shorts.py check episodes/<id> --fix    # also add missing flags from the flag-icons package (MIT)

What it checks:
  * every scene says what kind of shot it is ("view": "globe", "map" or "scene"), and a globe scene says how its
    camera moves (fly_to, hop, orbit or camera keys)
  * every asset the story names exists: flags, countries to highlight, route paths, illustrated scenes, sets,
    characters (cast), poses, props, head wear and outfit types of episode-only characters, terrain textures
  * the facts are sourced ("sources": claims with URLs) and the YouTube title is there and short enough

Missing flags can be added automatically. Missing characters, sets, poses, props and scenes cannot: they are drawn
in code, in the library's style (docs/CHARACTERS.md), then committed so later episodes reuse them.
"""
import json, shutil, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIEWS = {"custom": "episode animation", "globe": "3D globe", "map": "flat map", "scene": "drawn scene", "photo": "real photo"}
GLOBE_MOVES = ("fly_to", "hop", "orbit", "camera")
KNOWN_TYPES = {"component", "custom", "headline", "badge", "next", "highlight", "route", "arrow", "pin", "label", "year", "tag", "stat", "counter", "title", "follow", "flags", "pie", "illus", "photo"}
FLAG_SRC = ROOT / "node_modules" / "flag-icons" / "flags" / "4x3"


def library():
    out = subprocess.run(["node", str(ROOT / "tools" / "library.js")], check=True, capture_output=True, text=True).stdout
    return {k: set(v) for k, v in json.loads(out).items()}


def countries():
    isos = set()
    for name in ("countries110", "countries50"):
        for f in json.loads((ROOT / "assets" / "geo" / f"{name}.geojson").read_text())["features"]:
            isos.add(f["properties"].get("iso"))
    return isos


def shot_of(sc):
    v = sc.get("view")
    if v == "globe":
        move = next((m for m in GLOBE_MOVES if m in sc), None)
        return f"3D globe ({move})" if move else "3D globe (no camera move!)"
    return VIEWS.get(v, f"not chosen (\"view\" is {v!r})" if v else "not chosen")


def check(ep_dir, ep, fix=False, strict=True, originality=True):
    """Returns (problems, notes). problems block a render; notes are information (fixed assets, builds to come)."""
    lib, isos = library(), countries()
    ep_cast = ep.get("cast", {})
    cast = lib["cast"] | set(ep_cast)
    paths = lib["paths"] | set(ep.get("paths", {}))
    problems, notes = [], []
    missing = {k: {} for k in ("flag", "country", "path", "photo", "illus", "set", "cast", "pose", "prop", "wear", "outfit", "element type")}

    def need(kind, name, where):
        missing[kind].setdefault(name, []).append(where)

    variants = list(ep.get("variants", {}))
    if not variants:
        problems.append("declare at least one narration variant")
    ids = set()
    for sc in ep.get("scenes", []):
        sid = sc.get("id", "?")
        if not sc.get("id") or sid in ids:
            problems.append(f"scene {sid}: expected a unique scene id")
        ids.add(sid)
        if not isinstance(sc.get("elements"), list):
            problems.append(f"scene {sid}: expected an elements array")
            continue
        for v in variants:
            if not (sc.get("say") or {}).get(v):
                problems.append(f"scene {sid}: no narration for variant {v!r}")
        # the shot decision
        view = sc.get("view")
        if view not in VIEWS:
            (problems if strict else notes).append(f"scene {sid}: say what kind of shot it is: \"view\": \"globe\" (3D), \"map\" or \"scene\" (drawn)")
        elif view == "globe" and not any(m in sc for m in GLOBE_MOVES):
            problems.append(f"scene {sid}: a globe scene needs a camera move: one of {', '.join(GLOBE_MOVES)}")
        elif view == "custom" and not any(e.get("type") == "custom" for e in sc["elements"]):
            problems.append(f"scene {sid}: custom view needs a custom element")
        elif view == "scene" and not any(e.get("type") == "illus" for e in sc.get("elements", [])):
            problems.append(f"scene {sid}: a drawn scene needs an \"illus\" element")
        elif view == "photo" and not any(e.get("type") == "photo" for e in sc.get("elements", [])):
            problems.append(f"scene {sid}: a photo scene needs a \"photo\" element (tools/photos.py fetches one with its licence)")
        elif view == "map" and not sc.get("camera"):
            problems.append(f"scene {sid}: a map scene needs \"camera\" keys")
        # the assets
        for el in sc.get("elements", []):
            t, where = el.get("type"), f"scene {sid}"
            start, end = el.get("in", 0), el.get("out", 1)
            if not (type(start) in (float, int) and type(end) in (float, int) and 0 <= start < end <= 1):
                problems.append(f"{where}: {t} needs 0 <= in < out <= 1")
            if t == "route" and el.get("path") in ep.get("paths", {}) and len(ep["paths"][el["path"]]) < 2:
                problems.append(f"{where}: a route needs at least two points")
            if t not in KNOWN_TYPES:
                need("element type", t, where)
            for code in (el.get("codes") or []) + [el.get(k) for k in ("flag", "to_flag") if el.get(k)]:
                if not (ROOT / "assets" / "flags" / f"{code}.svg").exists():
                    need("flag", code, where)
            if t == "highlight":
                for iso in el.get("iso", []):
                    if iso not in isos:
                        need("country", iso, where)
            if t == "route" and el.get("path") not in paths:
                need("path", el.get("path"), where)
            if t == "photo":
                pidx = ROOT / "assets" / "photos" / "index.json"
                known = json.loads(pidx.read_text()) if pidx.exists() else {}
                if el.get("id") not in known or not (ROOT / "assets" / "photos" / known[el["id"]]["file"]).exists():
                    need("photo", el.get("id"), where)
            if t == "illus":
                name = el.get("name")
                if name not in lib["illus"]:
                    need("illus", name, where)
                for s in [el.get("set")] + [(el.get("front") or {}).get("set")]:
                    if s and s not in lib["sets"]:
                        need("set", s, where)
                for a in el.get("actors", []):
                    if a.get("cast") not in cast:
                        need("cast", a.get("cast"), where)
                    for p in (a.get("pose"), a.get("pose_moving")):
                        if p and p not in lib["poses"]:
                            need("pose", p, where)
                    if (a.get("prop") or {}).get("name") and a["prop"]["name"] not in lib["props"]:
                        need("prop", a["prop"]["name"], where)
                crowd = el.get("crowd") or {}
                for c in crowd.get("cast", []):
                    if c not in cast:
                        need("cast", c, where)
                for p in crowd.get("poses", []):
                    if p not in lib["poses"]:
                        need("pose", p, where)
    for name, spec in ep_cast.items():
        wears = [(spec.get("head") or {}).get("wear")] + list((spec.get("head") or {}).get("options") or [])
        for w in wears:
            if w and w not in lib["wear"]:
                need("wear", w, f"cast {name}")
        o = (spec.get("outfit") or {}).get("type")
        if o and o not in lib["outfits"]:
            need("outfit", o, f"cast {name}")

    # flags can be fetched; everything else is drawn by hand
    for code, where in list(missing["flag"].items()):
        src = FLAG_SRC / f"{code}.svg"
        if fix and src.exists():
            shutil.copy(src, ROOT / "assets" / "flags" / f"{code}.svg")
            notes.append(f"added flag {code}.svg from flag-icons (MIT)")
            del missing["flag"][code]
        elif not src.exists() and FLAG_SRC.exists():
            missing["flag"][code] = where + ["(not in flag-icons either: check the code, ISO 3166-1 alpha-2, lower case)"]
    hint = {"flag": "run with --fix (or npm install first)", "country": "not in assets/geo: use a pin instead",
            "path": "add it to engine/paths.js or the episode's \"paths\"", "photo": "python3 tools/photos.py search ... then fetch \"File:...\" <id> (free licences only)", "illus": "write it in engine/illus.js, or use \"stage\"",
            "set": "draw it in engine/sets.js", "cast": "add it to engine/cast.js (docs/CHARACTERS.md)",
            "pose": "add it to POSES in engine/characters.js", "prop": "add it to PROPS in engine/characters.js",
            "wear": "add a case to headwear() in engine/characters.js", "outfit": "add it to the outfits in engine/characters.js",
            "element type": "not a known element type"}
    for kind, items in missing.items():
        for name, where in items.items():
            problems.append(f"missing {kind} {name!r} ({', '.join(sorted(set(where)))}): {hint[kind]}")

    # terrain textures for globe scenes
    if any(sc.get("view") == "globe" for sc in ep.get("scenes", [])):
        idx = ROOT / "assets" / "terrain" / "index.json"
        have = json.loads(idx.read_text())["textures"] if idx.exists() else {}
        for t in ep.get("terrain", []):
            if t["name"] not in have:
                notes.append(f"terrain {t['name']!r} will be built on the first render (downloads free elevation tiles)")
        if not ep.get("terrain"):
            notes.append("no regional terrain listed: close globe shots will use the whole-Earth texture only")

    from episode_animation import source_for
    if not problems:
        try:
            source_for(ep_dir, ep)
        except ValueError as error:
            problems.append(str(error))

    # facts and publishing
    if strict:
        src = ep.get("sources") or []
        if not src:
            problems.append("no \"sources\": list each date and number of the script with a URL that confirms it")
        for i, s in enumerate(src):
            if not (s.get("claim") and s.get("url")):
                problems.append(f"source {i + 1}: needs \"claim\" and \"url\"")
        yt = ep.get("youtube") or {}
        if not yt.get("title"):
            problems.append("no youtube title (\"youtube\": {\"title\": ...})")
        elif len(yt["title"]) > 100:
            problems.append(f"youtube title is {len(yt['title'])} characters; YouTube allows 100")
    if strict and originality:  # inauthentic-content guard: varied structure, own angle, several sources, not a copy
        import originality as orig
        p2, n2 = orig.check(ep_dir, ep)
        problems += [f"originality: {p}" for p in p2]
        notes += [f"originality: {n}" for n in n2]
        import style_check  # look and pace (30-40 s, strong opening, no bare terrain, series)
        if ep.get("look", 2) >= 2:  # episodes made before these rules carry "look": 1
            problems += style_check.check(ep)
    return problems, notes


def report(ep_dir, ep, fix=False, strict=True, originality=True):
    problems, notes = check(ep_dir, ep, fix, strict, originality)
    print(f"{ep.get('id')}: {len(ep.get('scenes', []))} scenes")
    print("  shot plan:")
    for sc in ep.get("scenes", []):
        print(f"    {sc.get('id', '?'):<12} {shot_of(sc)}")
    for n in notes:
        print(f"  note: {n}")
    for p in problems:
        print(f"  PROBLEM: {p}")
    print("  ready" if not problems else f"  {len(problems)} problem(s): fix them before rendering")
    return not problems
