"""Local trusted browser extensions. Discovery reads metadata, never imports JS."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from tools import channels

KINDS = ("character", "component", "animation", "style", "font")
RESERVED = {"guide", "none", "bot", "cairo", "alexandria", "lalezar", "reemkufi", "constructor"}


def folder(name):
    base = channels.data_root() / "extensions"
    path = base / channels.slug(name)
    if base.is_symlink() or path.is_symlink() or name in RESERVED or (channels.ROOT/"styles"/name).exists():
        raise ValueError(f"Unsafe or reserved extension ID: {name}")
    return path


def file(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"Expected a local file: {path}")
    return path


def manifest(name, kind=None):
    root = folder(name)
    item = channels.read(file(root / "extension.json"))
    if (item.get("api") != 1 or item.get("kind") not in KINDS or
            kind and item["kind"] != kind or not isinstance(item.get("description"), str)):
        raise ValueError(f"Invalid {kind or 'extension'} manifest for {name}")
    return item


def discover(*kinds):
    result = {}
    for path in sorted((channels.data_root() / "extensions").glob("*/extension.json")):
        name = path.parent.name
        try:
            item = manifest(name)
        except (ValueError, OSError):
            continue  # A broken draft must not disable unrelated channels or rollback.
        if not kinds or item["kind"] in kinds:
            result[name] = item
    return result


def styles():
    return sorted([p.parent.name for p in (channels.ROOT/"styles").glob("*/style.json")] +
                  list(discover("style")))


def style_dir(name):
    built_in = channels.ROOT / "styles" / channels.slug(name)
    if built_in.is_dir():
        return built_in
    manifest(name, "style")
    root = folder(name)
    config = channels.read(file(root / "style.json"))
    if config.get("pipeline") or config.get("lite") or config.get("api") != 1:
        raise ValueError("Extension styles support browser API 1 only")
    for part in ("renderer.mjs", "render.html"):
        file(root / part)
    return root


def validate(name):
    item = manifest(name)
    root, kind = folder(name), item["kind"]
    parts = ["extension.json"]
    if kind == "font":
        from PIL import ImageFont
        try:
            ImageFont.truetype(str(file(root/"font.ttf")), 48)
        except OSError as error:
            raise ValueError("Invalid font.ttf") from error
        parts.append("font.ttf")
    else:
        if kind == "style":
            style_dir(name)
            parts.extend(["render.html", "style.json"])
        module = "renderer.mjs" if kind == "style" else "index.mjs"
        code = file(root / module).read_text(encoding="utf-8")
        check = subprocess.run(["node", "--input-type=module", "--check"], text=True, input=code, capture_output=True)
        if check.returncode:
            raise ValueError(check.stderr[:600])
        export = "renderFrame" if kind == "style" else "draw"
        if not re.search(rf"export\s+(?:async\s+)?function\s+{export}\s*\(", code):
            raise ValueError(f"Expected export function {export} in {name}/{module}")
        parts.append(module)
    sha = hashlib.sha256()
    for part in parts:
        sha.update(hashlib.sha256(file(root/part).read_bytes()).digest())
    return {"id": name, "kind": kind, "sha256": sha.hexdigest()}


def create(kind, name, source):
    target = folder(name)
    if target.exists():
        raise ValueError("Extension already exists")
    if (kind == "font") != bool(source):
        raise ValueError("Supply --file font.ttf for font extensions only")
    target.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        draft = Path(tmp)/name
        draft.mkdir()
        if kind == "style":
            for part in ("style.json", "render.html", "renderer.mjs"):
                shutil.copyfile(channels.ROOT/"styles/clean-illustration"/part, draft/part)
        elif kind == "font":
            from PIL import ImageFont
            ImageFont.truetype(str(file(source)), 48)
            shutil.copyfile(source, draft/"font.ttf")
        else:
            shutil.copyfile(channels.ROOT/"sdk"/(kind+".mjs"), draft/"index.mjs")
        channels.write_profile(draft/"extension.json", dict(api=1, kind=kind, description=name.replace("-", " ")))
        draft.rename(target)
    return {"path": str(target), "next": f"extension validate {name}"}


def selected(profile, scenes):
    names = set()
    style = profile["style"]
    if not (channels.ROOT/"styles"/style).is_dir():
        names.add(style)
    host = profile.get("identity", {}).get("presenter", "none")
    if host not in ("guide", "none", "bot"):
        manifest(host, "character")
        names.add(host)
    font = profile.get("theme", {}).get("font", "")
    if isinstance(font, str) and font.startswith("ext-"):
        manifest(font[4:], "font")
        names.add(font[4:])
    for scene in scenes:
        for el in scene["elements"]:
            if el.get("type") == "component" and el["name"].startswith("ext."):
                names.add(el["name"][4:])
    return [validate(name) for name in sorted(names)]


def preview(name):
    info = validate(name)
    kind = info["kind"]
    out = channels.data_root() / "out" / "extensions" / name
    out.mkdir(parents=True, exist_ok=True)
    scene = dict(start=0, end=2, captions=[], elements=[], headline="معاينة الإضافة")
    timeline = dict(style=name if kind=="style" else "clean-illustration",
                    brand=dict(name="معاينة",accent="#FF8A24"),
                    theme=dict(ink="#102A43",background="#FFF5E4",font="Alexandria"),
                    duration=2, scenes=[scene], extensions=[info])
    if kind == "character":
        timeline["identity"] = dict(presenter=name)
        timeline["voice_env"] = dict(rate=2, open=[0,.6,1,.2], wide=[0,.2,.8,.1])
        scene["presenterPose"] = "explain"
    elif kind == "font":
        timeline["theme"]["font"] = "ext-"+name
    elif kind in ("component", "animation"):
        from tools.components import compile_layer
        scene["elements"].append(compile_layer(dict(type="component", name="ext."+name, props={})))
    tl = out/"timeline.json"
    channels.write_profile(tl, timeline)
    subprocess.run(["node", str(channels.ROOT/"engine/capture.js"), str(tl), str(out/"unused.mp4"),
                    "--stills", "0.2,1.1"], check=True, stdout=subprocess.DEVNULL)
    return {**info, "stills": [str(out/f"still_{t}.png") for t in ("0.20","1.10")]}


def register(sub):
    actions = sub.add_parser("extension").add_subparsers(dest="action",required=True)
    actions.add_parser("list")
    create_cmd = actions.add_parser("create")
    create_cmd.add_argument("kind", choices=KINDS)
    create_cmd.add_argument("name")
    create_cmd.add_argument("--file", type=Path)
    for action in ("validate","preview","describe","edit"):
        actions.add_parser(action).add_argument("name")


def run(args):
    if args.action == "list":
        return discover()
    if args.action == "create":
        return create(args.kind,args.name,args.file)
    if args.action == "edit":
        from tools.workspace import snapshot
        target = folder(args.name)
        return {**snapshot("extensions",args.name), "path":str(target),
                "next":f"extension validate {args.name}"}
    if args.action == "describe":
        item = manifest(args.name)
        example = {"character":{"presenter":args.name,"visibility":"selected"},
                   "style":{"style":args.name},"font":{"font":"ext-"+args.name}}
        return {**item, "example":example.get(item["kind"],dict(type="component",name="ext."+args.name,props={}))}
    return preview(args.name) if args.action == "preview" else validate(args.name)
