"""Resolve local profiles. Only presentation settings travel into browser timelines."""
import json
from tools import media, extensions
from pathlib import Path
import re

from tools import project

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = "map-and-story"


def data_root():
    return project.data_root(ROOT)


def slug(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", value):
        raise ValueError(f"Invalid channel/style ID: {value!r}")
    return value


def merge(base, overrides):
    result = dict(base)
    for key, value in overrides.items():
        if isinstance(value, dict) and isinstance(result.get(key), dict):
            if "provider" not in value or value["provider"] == result[key].get("provider"):
                value = merge(result[key], value)
        result[key] = value
    return result


def read(path):
    if not path.is_file():
        raise ValueError(f"Missing configuration: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"Expected an object in {path}")
    return data


def resolve(ep, channel=None):
    if data_root() != ROOT and channel is None and "channel" not in ep:
        raise ValueError("Specify a channel for external projects")
    key = slug(channel if channel is not None else ep.get("channel", DEFAULT))
    profile = read(data_root() / "channels" / key / "channel.json")
    overrides = ep.get("settings", {})
    if not isinstance(overrides, dict):
        raise ValueError("Expected episode settings object")
    style = slug(overrides.get("style", profile.get("style")))
    directory = extensions.style_dir(style)
    manifest = read(directory / "style.json")
    if manifest.get("api") != 1:
        raise ValueError(f"Unsupported style API: {style}")
    for entry in ("render.html", "renderer.mjs"):
        if not (directory / entry).is_file():
            raise ValueError(f"Missing {style}/{entry}")
    config = merge(merge(manifest.get("defaults", {}), profile), overrides)
    config.pop("extensions", None)
    config.update(channel=key, lite=manifest.get("lite", False), components=manifest.get("components", False),
                  pipeline=manifest.get("pipeline", False),
                  requiresCredits=manifest.get("requiresCredits", False))
    if config["pipeline"] and not (directory / "pipeline.py").is_file():
        raise ValueError(f"Missing {style}/pipeline.py")
    fps = config.get("fps", 30)
    if type(fps) is not int or not 1 <= fps <= 120:
        raise ValueError("Invalid profile fps")
    brand = config.get("brand", {})
    if not isinstance(brand, dict) or not isinstance(brand.get("name"), str) or not brand["name"].strip():
        raise ValueError("Expected brand.name")
    for field in ("label", "accent"):
        if not re.fullmatch("#[0-9a-fA-F]{6}", str(brand.get(field, "#ffffff"))):
            raise ValueError(f"Invalid brand.{field}")
    for field in ("voices", "variants", "theme", "series"):
        if not isinstance(config.get(field, {}), dict):
            raise ValueError(f"Expected object for {field}")
    for voice in config.get("voices", {}).values():
        if not isinstance(voice, dict):
            raise ValueError("Expected a voice configuration object")
        if "id_env" in voice and not re.fullmatch(r"ELEVENLABS_[A-Z0-9_]*VOICE_ID", str(voice["id_env"])):
            raise ValueError("Invalid voice ID environment variable")
        if voice.get("provider") not in ("elevenlabs", "gemini", "piper"):
            raise ValueError("Unsupported voice provider")
        if "speed" in voice and (voice["provider"] != "elevenlabs" or
                type(voice["speed"]) not in (float, int) or not .5 <= voice["speed"] <= 2):
            raise ValueError("Expected ElevenLabs speed between 0.5 and 2")
        if voice["provider"] == "elevenlabs" and not (voice.get("name") or voice.get("id")):
            raise ValueError("Set ElevenLabs voice name or id")
    media.validate(config.get("identity", {}), key)
    return config


def settings(ep):
    return ep["_profile"] if "_profile" in ep else resolve(ep)


def load(folder, channel=None):
    if data_root() != ROOT and data_root() not in folder.resolve().parents:
        raise ValueError("Episode outside active project")
    ep = read(folder / "episode.json")
    ep.pop("_profile", None)
    from tools import onboarding
    folder = folder.resolve()
    for parent in folder.parents:
        if parent.parent == (data_root() / "channels").resolve() and (data_root() != ROOT or (parent / "onboarding.json").exists()):
            if ep.get("channel") != parent.name or (channel and channel != parent.name):
                raise ValueError("Episode needs its own channel ID")
    if channel and channel != ep.get("channel") and onboarding.path(ep.get("channel", DEFAULT)).exists():
        raise ValueError("Cannot switch a managed episode to another channel")
    profile = resolve(ep, channel)
    if "lite" in ep:
        if not profile["lite"]:
            raise ValueError("This style has no Lite shot compiler")
        from importlib import import_module
        import_module(f"styles.{profile['style']}.lite").expand(ep)
    ep["_profile"] = profile
    ep["channel"] = profile["channel"]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", ep["id"]):
        raise ValueError("Invalid episode ID")
    for field in ("music", "showCaptions", "digits", "target_seconds", "drift"):
        if field in profile:
            ep.setdefault(field, profile[field])
    ep["variants"] = merge(profile.get("variants", {}), ep.get("variants", {}))
    for variant in ep["variants"]:
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", variant):
            raise ValueError("Invalid variant ID")
    for scene in ep["scenes"]:
        scene.setdefault("elements", [])
    if profile.get("style") == "animated-maps" and profile.get("pipeline"):
        pipeline(ep).expand_maps(ep, profile)
    elif any("mapFocus" in s or "mapLook" in s for s in ep["scenes"]):
        raise ValueError("Map presets require animated-maps")
    from tools import cues
    for scene in ep["scenes"]:
        for layer in scene.get("elements") or []:
            if not isinstance(layer, dict) or "onWord" not in layer:
                continue
            if "in" in layer:
                raise ValueError("Choose onWord or in")
            if layer.get("type") != "component" and not (
                profile["style"] == "animated-maps" and layer.get("type") in ("highlight", "pin", "label", "route")
            ):
                raise ValueError("Unsupported onWord layer")
            for variant in ep["variants"]:
                cues.index(scene, variant, layer["onWord"])
    media.prepare(ep["scenes"], profile)
    from tools.components import compile_scenes
    compile_scenes(ep["scenes"], profile["components"])
    active = extensions.selected(profile, ep["scenes"])
    if active:
        profile["extensions"] = active
    return ep


def pipeline(ep):
    """Only installed styles can opt in to trusted Python hooks."""
    from importlib import import_module
    profile = settings(ep)
    if profile["pipeline"]:
        return import_module(f"styles.{slug(profile['style'])}.pipeline")
    return None


def register(sub):
    cmd = sub.add_parser("channel", help="manage local profiles")
    actions = cmd.add_subparsers(dest="action", required=True)
    actions.add_parser("options", help="installed styles and presenters")
    host = actions.add_parser("set-character", help="propose a presenter for owner review")
    host.add_argument("slug")
    host.add_argument("presenter", choices=media.hosts())
    host.add_argument("--visibility", choices=("always","selected"), default="selected")
    actions.add_parser("show").add_argument("slug")
    preview = actions.add_parser("preview", help="offline identity stills from the starter or an episode")
    preview.add_argument("slug")
    preview.add_argument("--episode", type=Path)
    preview.add_argument("--variant", default="egy")
    preview.add_argument("--at", default="0.5")
    create = actions.add_parser("create")
    create.add_argument("--style", default="canvas-demo", help="installed style slug")
    for parser in (create, actions.add_parser("set", help="change identity without replacing voice settings")):
        parser.add_argument("slug")
        parser.add_argument("--name")
        parser.add_argument("--accent", help="#RRGGBB")
        parser.add_argument("--presenter", choices=media.hosts())
        parser.add_argument("--visibility", choices=("always", "selected"))
        parser.add_argument("--logo", help="media ID or none")
        parser.add_argument("--auto-logos", nargs="*", help="logo IDs, omit values to clear")


def customize(args, profile):
    brand = profile["brand"]
    for field in ("accent", "name"):
        value = getattr(args, field, None)
        if value is not None:
            brand[field] = value.strip()
    if not brand["name"] or not re.fullmatch("#[a-fA-F0-9]{6}", brand.get("accent", "#ffffff")):
        raise ValueError("Expected display name and #RRGGBB accent")
    for field in ("presenter", "visibility", "logo", "auto_logos"):
        value = getattr(args, field, None)
        if value is not None:
            profile.setdefault("identity", {})[field] = None if field == "logo" and value == "none" else value
    media.validate(profile.get("identity", {}), args.slug)


def write_profile(path, profile):
    import tempfile
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        draft = Path(tmp) / "channel.json"
        draft.write_text(json.dumps(profile, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        draft.replace(path)


def run(args):
    if args.action == "set-character":
        from tools import onboarding
        value = {"presenter": args.presenter}
        if args.presenter != "none":
            value["visibility"] = args.visibility
        if args.presenter == "guide":
            raise ValueError("Use character edit and onboard propose with the chosen design")
        result = onboarding.change(args.slug, onboarding.read(args.slug), "propose", "character", value)
        return print(json.dumps(result, ensure_ascii=False, indent=2))
    if args.action == "create":
        return create(args)
    if args.action == "options":
        data = {"styles": extensions.styles(),
                "presenters": media.hosts(), "visibility": ["always", "selected"], "media_slots": media.SLOTS}
    else:
        path = data_root() / "channels" / slug(args.slug) / "channel.json"
        profile = read(path)
        if args.action == "set":
            customize(args, profile)
            write_profile(path, profile)
        data = {k: profile.get(k, {}) for k in ("style", "brand", "identity")}
    print(json.dumps(data, ensure_ascii=False, indent=2))


def create(args):
    """Create a new profile exclusively. An installed style may supply a starter."""
    key, style = slug(args.slug), slug(args.style)
    name = (args.name or key).strip()
    if not name:
        raise ValueError("Expected a display name")
    directory = extensions.style_dir(style)
    manifest = read(directory / "style.json")
    if manifest.get("api") != 1 or not all((directory / f).is_file() for f in ("render.html", "renderer.mjs")):
        raise ValueError("Invalid or incomplete style")
    profile = {"style": style, "brand": {"name": name, "accent": "#47E1C2"},
               "voices": {"egy": {"provider": "gemini"}},
               "variants": {"egy": {"voice": "Orus", "style": "Read in Egyptian Arabic."}}}
    customize(args, profile)
    from tools import onboarding
    files = {"onboarding.json": onboarding.initial(), "channel.json": profile}
    if getattr(args, "brief", None):
        files["brief.json"] = args.brief
        if args.brief.get("character"):
            profile["identity"]["character"] = args.brief["character"]
            media.validate(profile["identity"], key)
    starter = directory / "starter.json"
    if starter.is_file():
        files["episodes/intro/episode.json"] = {**read(starter), "channel": key, "id": "intro"}
    target = data_root() / "channels" / key
    target.mkdir(parents=True, exist_ok=False)
    for relative, data in files.items():
        path = target / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(path.relative_to(data_root()))
