"""Reusable 2D guide settings and a portable, offline visual editor."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OPTIONS = {
    "hair": ("wave", "curls", "crop", "bald"),
    "glasses": ("round", "square", "none"),
    "outfit": ("tee", "hoodie", "jacket"),
    "expression": ("smile", "curious", "surprised", "serious"),
    "motion": ("natural", "calm", "lively", "still"),
}
COLORS = {"skin": "#ffb676", "hair_color": "#20192e", "shirt": "#7058f5", "frames": "#20192e"}
DEFAULTS = {**{k: v[0] for k, v in OPTIONS.items()}, **COLORS}


def validate(value, scene=False):
    allowed = {"expression", "motion"} if scene else set(DEFAULTS)
    if not isinstance(value, dict) or set(value) - allowed:
        raise ValueError(f"Expected character fields from {sorted(allowed)}")
    for key, item in value.items():
        if key in COLORS:
            if not isinstance(item, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", item):
                raise ValueError(f"Expected #RRGGBB for {key}")
        elif item not in OPTIONS[key]:
            raise ValueError(f"Unknown {key}. Choose from {OPTIONS[key]}")


def register(sub):
    actions = sub.add_parser("character", help="customize the human presenter").add_subparsers(
        dest="action", required=True)
    actions.add_parser("options")
    editor = actions.add_parser("edit", help="export an offline HTML character builder")
    editor.add_argument("slug", nargs="?")
    edit = actions.add_parser("set", help="apply a design to the selected channel")
    edit.add_argument("slug")
    edit.add_argument("--file", type=Path)
    for field in DEFAULTS:
        edit.add_argument("--" + field.replace("_", "-"), choices=OPTIONS.get(field))


def editor(values, accent):
    validate(values)
    html = (ROOT / "tools/character.html").read_text(encoding="utf-8")
    code = (ROOT / "engine/presenter.mjs").read_text(encoding="utf-8")
    data = json.dumps(dict(values={**DEFAULTS, **values}, options=OPTIONS, accent=accent,
                           defaults=DEFAULTS)).replace("<", r"\u003c")
    return html.replace("/* PRESENTER */", code).replace("/* SETTINGS */", data)


def run(args):
    from tools import channels, media
    if args.action == "options":
        return dict(options=OPTIONS, colors=COLORS, defaults=DEFAULTS)
    key = channels.slug(args.slug) if args.slug else None
    if key:
        path = channels.data_root() / "channels" / key / "channel.json"
        from tools import onboarding
        if args.action == "edit" and onboarding.path(key).exists():
            data = onboarding.read(key)
            approved = data["approved"]
            design = approved.get("character", {})
            if onboarding.current(data) == "character" and data["proposal"]:
                design = data["proposal"]["answers"]
            profile = {"identity": design, "brand": approved.get("visual", {})}
        else:
            profile = channels.read(path)
    else:
        profile = {}
    identity = profile.setdefault("identity", {})
    values = identity.get("character", {})
    if args.action == "edit":
        dest = channels.data_root() / "out" / "characters" / f"{key or 'guide'}.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(editor(values, profile.get("brand", {}).get("accent", "#ffd231")), encoding="utf-8")
        if key and onboarding.path(key).exists():
            return {"open": str(dest), "apply": "Include exported design under character in the character proposal"}
        return {"open": str(dest), "apply": f"python3 shorts.py character set {key or '<slug>'} --file character.json"}
    patch = channels.read(args.file) if args.file else {}
    patch.update({k: getattr(args, k) for k in DEFAULTS if getattr(args, k) is not None})
    if not patch:
        raise ValueError("Choose at least one setting or --file")
    identity.update(presenter="guide", character={**values, **patch})
    media.validate(identity, key)
    channels.write_profile(path, profile)
    return identity
