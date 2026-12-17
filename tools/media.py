"""Resolve only selected graphics into a render. No remote lookups."""
from tools import character
from functools import lru_cache
from pathlib import Path
import json
import re
import shutil
import subprocess
import unicodedata

from tools import project

ROOT = Path(__file__).resolve().parents[1]
HOSTS = ("none", "guide", "bot")


def hosts():
    from tools.extensions import discover
    return HOSTS + tuple(discover("character"))


SLOTS = ("right", "left", "center", "mid-left", "mid-right")
ALIASES = {
    "logo:whatsapp": ["واتساب", "واتس اب", "واتس آب", "واتس", "وتساب"],
    "logo:instagram": ["انستا", "انستجرام", "انستغرام"],
    "logo:youtube": ["يوتيوب", "يوتيوب شورتس"], "logo:tiktok": ["تيكتوك", "تيك توك"],
    "logo:facebook": ["فيسبوك", "فيس بوك"], "logo:x": ["تويتر", "twitter"],
    "logo:telegram": ["تليجرام", "تلغرام"], "logo:linkedin": ["لينكد إن", "لينكدين"],
    "logo:google": ["جوجل", "غوغل"], "logo:openai": ["شات جي بي تي", "chatgpt"],
    "logo:snapchat": ["سناب شات"], "logo:amazon": ["أمازون"], "logo:apple": ["آبل"],
    "logo:paypal": ["باي بال"], "logo:meta": ["ميتا"], "logo:netflix": ["نتفليكس"],
    "flag:eg": ["مصر", "القاهرة"], "flag:sa": ["السعودية"], "flag:ae": ["الإمارات"],
    "flag:kw": ["الكويت"], "flag:qa": ["قطر"], "flag:ma": ["المغرب"],
    "flag:bh": ["البحرين"], "flag:om": ["عمان"], "flag:jo": ["الأردن"],
    "flag:ps": ["فلسطين"], "flag:us": ["أمريكا"], "flag:gb": ["بريطانيا"],
}


def normalize(value):
    return "".join(ch for ch in unicodedata.normalize("NFD", value.casefold())
                   if not unicodedata.combining(ch) and ch != "ـ")


@lru_cache(maxsize=1)
def catalog():
    # Simple Icons computes slugs from titles. Read the installed package's
    # canonical IDs, and keep thousands of SVG paths out of the timeline.
    script = """const icons = Object.values(require('simple-icons'));
    console.log(JSON.stringify(icons.map(({slug,title,hex,source})=>[slug,title,hex,source])))"""
    result = subprocess.run(["node", "-e", script], cwd=ROOT, capture_output=True, text=True)
    flags = ROOT / "node_modules/flag-icons/country.json"
    if result.returncode or not flags.is_file():
        raise ValueError("Install the media packages with npm ci")
    items = {}
    for slug, title, color, source in json.loads(result.stdout):
        items["logo:" + slug] = dict(name=title, color="#" + color, source=source,
                                     path=f"node_modules/simple-icons/icons/{slug}.svg")
    for country in json.loads(flags.read_text()):
        items["flag:" + country["code"]] = dict(name=country["name"],
            path="node_modules/flag-icons/" + country["flag_4x3"], source="flag-icons")
    return items


def asset(key, channel):
    if not isinstance(key, str):
        raise ValueError("Expected a media ID")
    if re.fullmatch(r"local:[a-z0-9][a-z0-9-]*", key):
        item = dict(name=key[6:], path=f"channels/{channel}/media/{key[6:]}.png", source="channel")
    else:
        item = catalog().get(key)
    base = project.data_root(ROOT) if item and item["source"] == "channel" else ROOT
    if not item or not (base / item["path"]).is_file():
        raise ValueError(f"Missing media {key!r}. Try media search or media add.")
    return item


def validate(identity, channel):
    if not isinstance(identity, dict) or set(identity) - {"presenter", "visibility", "logo", "auto_logos", "character"}:
        raise ValueError("Expected identity with presenter, visibility, logo or auto_logos")
    character.validate(identity.get("character", {}))
    if identity.get("presenter", "none") not in hosts():
        raise ValueError("Unknown presenter")
    if identity.get("visibility", "always") not in ("always", "selected"):
        raise ValueError("Unknown presenter visibility")
    if identity.get("logo") is not None:
        asset(identity["logo"], channel)
    auto = identity.get("auto_logos", [])
    if not isinstance(auto, list):
        raise ValueError("auto_logos must be a list of logo IDs")
    for key in auto:
        if not isinstance(key, str) or not key.startswith("logo:"):
            raise ValueError("auto_logos supports logo IDs only")
        asset(key, channel)


def mentions(scene, keys):
    text = normalize(" ".join([scene.get("headline", ""), scene.get("badge", ""),
                               *scene.get("say", {}).values()]))
    for key in keys:
        names = [catalog()[key]["name"], *ALIASES.get(key, [])]
        if any(re.search(r"(?<!\w)[وفب]?" + re.escape(normalize(name)) + r"(?!\w)", text)
               for name in names):
            yield key


def prepare(scenes, profile):
    """Compile once before synthesis. An explicit empty list suppresses detection."""
    identity = profile.get("identity", {})
    channel = profile["channel"]
    for scene in scenes:
        character.validate(scene.get("character", {}), scene=True)
        if type(scene.get("presenter", False)) is not bool:
            raise ValueError("Scene presenter must be true or false")
        if "media" not in scene:
            found = next(mentions(scene, identity["auto_logos"]), None) if identity.get("auto_logos") else None
            if not found:
                continue
            scene["media"] = [found]
        if not isinstance(scene["media"], list):
            raise ValueError("Scene media must be an array")
        occupied = set()
        if (identity.get("presenter", "none") != "none" and
                scene.get("presenter", identity.get("visibility") != "selected")):
            occupied.add("left")
        compiled = []
        for spec in scene["media"]:
            if isinstance(spec, str):
                spec = {"id": spec}
            if not isinstance(spec, dict) or set(spec) - {"id", "at", "size"}:
                raise ValueError("Media expects id, at and size")
            asset(spec.get("id"), channel)
            slot = spec.get("at", "right")
            size = spec.get("size", 182)
            if slot not in SLOTS or slot in occupied:
                raise ValueError(f"Choose distinct media slots from {SLOTS}")
            if type(size) is not int or not 64 <= size <= (640 if slot == "center" else 240):
                raise ValueError("Media size outside slot bounds")
            occupied.add(slot)
            compiled.append(dict(id=spec["id"], at=slot, size=size))
        scene["media"] = compiled


def attach(timeline, profile):
    identity = profile.get("identity", {})
    keys = {m["id"] for s in timeline["scenes"] for m in s.get("media", [])}
    if identity.get("logo"):
        keys.add(identity["logo"])
    if identity or keys:
        timeline["identity"] = {k: v for k, v in identity.items() if k != "auto_logos"}
        timeline["media"] = {k: {f: v for f, v in asset(k, profile["channel"]).items()
                                 if f in ("path", "color")} for k in sorted(keys)}


def register(sub):
    commands = sub.add_parser("media", help="offline logo, flag and channel artwork library").add_subparsers(
        dest="action", required=True)
    commands.add_parser("stats")
    search = commands.add_parser("search")
    search.add_argument("query")
    search.add_argument("--limit", type=int, default=12)
    search.add_argument("--kind", choices=("logo", "flag", "local"))
    info = commands.add_parser("info")
    info.add_argument("id")
    add = commands.add_parser("add")
    add.add_argument("id", help="local:slug")
    add.add_argument("file", type=Path)
    for cmd in (search, info, add):
        cmd.add_argument("--channel", required=cmd is add)


def run(args):
    from tools.channels import slug
    channel = slug(args.channel) if getattr(args, "channel", None) else None
    if args.action == "stats":
        return {k: sum(i.startswith(k + ":") for i in catalog()) for k in ("logo", "flag")}
    folder = project.data_root(ROOT) / "channels" / channel / "media" if channel else None
    if args.action == "add":
        from PIL import Image
        if not args.id.startswith("local:") or not any((folder.parent / f).is_file() for f in ("channel.json", "onboarding.json")):
            raise ValueError("Use local:slug and an existing channel")
        target = folder / (slug(args.id[6:]) + ".png")
        with Image.open(args.file) as image:
            if image.format != "PNG" or max(image.size) > 4096:
                raise ValueError("Choose a PNG up to 4096px per side")
            image.verify()
        folder.mkdir(exist_ok=True)
        with args.file.open("rb") as src, target.open("xb") as dest:
            shutil.copyfileobj(src, dest)
    if args.action in ("info", "add"):
        if args.id.startswith("local:") and not channel:
            raise ValueError("Supply --channel for local media")
        return {**asset(args.id, channel), "example": {"media": [args.id]}}
    q = normalize(args.query)
    items = dict(catalog())
    if folder:
        items.update({"local:" + f.stem: {"name": f.stem} for f in folder.glob("*.png")})
    results = []
    for key, item in items.items():
        if args.kind and not key.startswith(args.kind + ":"):
            continue
        fields = [normalize(x) for x in (key, key.split(":")[1], item["name"], *ALIASES.get(key, []))]
        if any(q in s for s in fields):
            results.append((q not in fields, key, item["name"]))
    return [{"id": k, "name": name} for _, k, name in sorted(results)[:max(1, min(args.limit, 100))]]
