"""Local, sequential sign-off. Proposals never count as approvals."""
import hashlib
import json
import sys
import re
from pathlib import Path

from tools import extensions, authoring, channels, media, character, start

LEGACY = {"map-and-story", "demo", "men-gowwa"}
STEPS = {
    "discovery": ("القناة بتشرح إيه، لمين، وعايز المشاهد يخرج بإيه؟", "name idea audience goal"),
    "visual": ("إيه الستايل والألوان والخط؟", "style accent background font"),
    "character": ("تفضّل مقدّم بشري، روبوت، شخصية مخصّصة، ولا من غير شخصية؟", "presenter"),
    "motion": ("إيه إيقاع الحركة ونوع الانتقالات؟", "pace transitions"),
    "voice": ("إيه مزود الصوت والصوت واللهجة وطريقة الإلقاء والسرعة؟", "provider voice dialect delivery speed"),
    "content": ("إيه شكل البداية والحكي والقفلة؟", "hook storytelling ending"),
    "assessment": ("راجع الاحتياجات والتغطية والتطوير والتوفير المتوقع.", "requirements"),
    "pilot": ("شاهد الحلقة التجريبية قبل اعتماد الإنتاج.", "episode variant sha256"),
}
EXTRA = {"visual": {"logo", "auto_logos", "image_source", "ink"}, "character": {"visibility", "character"}, "assessment": {"forecast"}}


def path(key):
    return channels.data_root() / "channels" / channels.slug(key) / "onboarding.json"


def initial():
    return {"approved": {}, "proposal": None}


def read(key):
    data = channels.read(path(key))
    authoring.policy(data.get("mode"))
    approved = data.get("approved")
    if not isinstance(approved, dict) or list(approved) != list(STEPS)[:len(approved)]:
        raise ValueError("Invalid approval sequence")
    return data


def current(data):
    if not data.get("mode"):
        return "mode"
    return next((s for s in STEPS if s not in data["approved"]), None)


def token(key, data):
    return hashlib.sha256(json.dumps([key, data], sort_keys=True).encode()).hexdigest()[:16]


def status(key, data):
    step = current(data)
    result = dict(channel=key, current=step, stages={s: "approved" if s in data["approved"]
                  else "pending" for s in STEPS}, **data)
    result["policy"] = authoring.policy(data.get("mode"))
    if data["approved"].get("visual", {}).get("logo") == "later":
        result["deferred_logo"] = f"onboard logo {key} local:brand --approve"
    if step == "mode":
        return {**result, **authoring.question(), "next": f"onboard mode {key} light|advanced"}
    if step:
        question, fields = STEPS[step]
        result.update(question=question, required=fields.split(), optional=sorted(EXTRA.get(step, ())))
        if step == "visual":
            result["preview"] = f"onboard preview {key}"
            result["image_sources"] = ["local", "generated"] if data["mode"] == "advanced" else ["local"]
            result["logo"] = {
                "question": "تحب أساعدك في تصميم اللوجو ولا هتضيفه بنفسك بعدين؟",
                "later": "كمّل من غير لوجو. ده الاختيار الافتراضي لو الحقل مش موجود.",
                "none": "بدون لوجو",
                "asset": "استخدم ملف معتمد أو معرّف من المكتبة. صمّم فقط بطلب صريح ووفق وضع القناة.",
            }
            result["extension_fonts"] = ["ext-"+name for name in extensions.discover("font")]
            result.update(styles=start.styles(), ink_pop_fonts=["Cairo", "Lalezar", "Alexandria"])
        if step == "character":
            result.update(presenters=media.hosts(), guide="character edit, then supply character and visibility")
        if step == "voice":
            result.update(providers=["gemini", "elevenlabs", "piper"], speed="0.5–2")
        if step == "pilot":
            result["render"] = "build EPISODE --pilot --variant egy"
        if data["proposal"]:
            result["revision"] = token(key, data)
    return result


def brief(key, a):
    v, c = a["visual"], a["character"]
    return {"slug": key, **{k: a["discovery"][k] for k in ("name", "idea", "audience")},
            **{k: v[k] for k in ("style", "accent", "auto_logos") if k in v},
            **c, **a["assessment"]}


def logo_asset(visual):
    logo = visual.get("logo", "later")
    return None if logo in ("none", "later") else logo


def profile(a):
    d, v, c, voice = (a[k] for k in ("discovery", "visual", "character", "voice"))
    identity = dict(c, logo=logo_asset(v), auto_logos=v.get("auto_logos", []))
    provider = {"provider": voice["provider"]}
    if voice["provider"] == "elevenlabs":
        provider.update(name=voice["voice"], speed=voice["speed"])
    else:
        provider["playback_speed"] = voice["speed"]
    return {"style": v["style"], "brand": {"name": d["name"], "accent": v["accent"]},
            "theme": {k: v[k] for k in ("background", "font", "ink") if k in v},
            "identity": identity, "voices": {"egy": provider},
            "variants": {"egy": {"voice": voice["voice"], "style": voice["dialect"] + ". " + voice["delivery"]}}}


def validate(key, approved, step, value, mode):
    fields = set(STEPS[step][1].split())
    if not isinstance(value, dict) or not fields <= value.keys() <= fields | EXTRA.get(step, set()):
        raise ValueError(f"Check fields for {step}: {sorted(fields)}")
    for k in fields - {"requirements", "speed"}:
        if not isinstance(value[k], str) or not value[k].strip():
            raise ValueError(f"Missing {k}")
    if step == "visual":
        authoring.check_source(mode, value.get("image_source", "local"))
        start.features(value["style"], "none")
        if value["style"] == "ink-pop" and value["font"] not in ("Cairo", "Lalezar", "Alexandria"):
            raise ValueError("Ink Pop title fonts: Cairo, Lalezar or Alexandria")
        custom_style = value["style"] in extensions.discover("style")
        if custom_style:
            extensions.validate(value["style"])
        if value["font"].startswith("ext-"):
            if value["style"] != "clean-illustration" and not custom_style:
                raise ValueError("Extension fonts need clean-illustration or an extension style")
            name = value["font"][4:]
            extensions.manifest(name, "font")
            extensions.validate(name)
        if not custom_style and value["font"] == "Alexandria" and value["style"] not in ("ink-pop", "canvas-demo", "clean-illustration"):
            raise ValueError("Alexandria requires a supported renderer")
        if value["style"] == "clean-illustration" and not value["font"].startswith("ext-") and value["font"] not in ("Cairo", "Alexandria"):
            raise ValueError("Clean Illustration title fonts: Cairo or Alexandria")
        if "ink" in value and value["style"] != "clean-illustration" and not custom_style:
            raise ValueError("Only clean-illustration supports ink")
        for field in ("accent", "background", "ink") if "ink" in value else ("accent", "background"):
            if not re.fullmatch("#[a-fA-F0-9]{6}", value[field]):
                raise ValueError(f"Expected #RRGGBB for {field}")
        value.setdefault("logo", "later")
        if not isinstance(value["logo"], str) or not value["logo"].strip():
            raise ValueError("Use later, none or an existing asset ID")
        media.validate({"logo": logo_asset(value),
                        "auto_logos": value.get("auto_logos", [])}, key)
    elif step == "character":
        media.validate(value, key)
        if value["presenter"] not in media.HOSTS:
            extensions.validate(value["presenter"])
        if value["presenter"] == "guide":
            if not value.get("character"):
                raise ValueError("Supply a guide design from character edit")
            value["character"] = {**character.DEFAULTS, **value["character"]}
        elif "character" in value:
            raise ValueError("Only a guide has a custom character")
        if value["presenter"] != "none" and "visibility" not in value:
            raise ValueError("Choose always or selected")
        if value["presenter"] == "none" and "visibility" in value:
            raise ValueError("No visibility needed without a presenter")
    elif step == "voice":
        if value["provider"] not in ("gemini", "elevenlabs", "piper") or type(value["speed"]) not in (int, float) or not .5 <= value["speed"] <= 2:
            raise ValueError("Choose gemini, elevenlabs or piper and speed 0.5–2")
    elif step == "assessment":
        report = start.plan(brief(key, {**approved, step: value}))
        if "image_generation" in value["requirements"]:
            authoring.check_source(mode, "generated")
        return {**report, "policy": authoring.policy(mode)}


def pilot_file(key, proposal):
    folder = channels.data_root() / "out" / "_channels" / key / proposal["episode"]
    return folder / (proposal["episode"] + "_" + proposal["variant"] + ".mp4")


def change(key, data, action, step, value=None, revision=None):
    if current(data) == "mode":
        raise ValueError(f"Select a mode first: onboard mode {key} light|advanced")
    if step != current(data) and not (action == "revise" and step in data["approved"]):
        raise ValueError(f"Current step: {current(data)}")
    if action == "revise":
        for later in list(STEPS)[list(STEPS).index(step):]:
            data["approved"].pop(later, None)
        data["proposal"] = None
    elif action == "propose":
        if step == "pilot":
            raise ValueError("Use build --pilot")
        report = validate(key, data["approved"], step, value, data["mode"])
        data["proposal"] = {"answers": value}
        if report:
            data["proposal"]["report"] = report
    elif action == "approve":
        if not data["proposal"] or revision != token(key, data):
            raise ValueError("Review the current proposal and confirm its revision")
        answers = data["proposal"]["answers"]
        if step == "pilot":
            verify_profile(key, data)
            if digest(pilot_file(key, answers)) != answers["sha256"]:
                raise ValueError("Pilot changed. Render again")
        else:
            report = validate(key, data["approved"], step, answers, data["mode"])
            if report and report != data["proposal"]["report"]:
                raise ValueError("Capabilities changed. Propose assessment again")
        if step == "visual":
            data.pop("visual_draft", None)
        data["approved"][step] = answers
        data["proposal"] = None
        if step == "assessment":
            folder = path(key).parent
            channels.write_profile(folder / "brief.json", brief(key, data["approved"]))
            channels.write_profile(folder / "channel.json", profile(data["approved"]))
    else:
        raise ValueError("Invalid action")
    channels.write_profile(path(key), data)
    return status(key, data)


def verify_profile(key, data):
    if channels.read(path(key).with_name("channel.json")) != profile(data["approved"]):
        raise ValueError("Channel settings changed. Use onboard revise and reapprove")


def digest(file):
    with file.open("rb") as stream:
        h = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
        return h.hexdigest()


def guard(ep, pilot=False):
    key = ep.get("channel", channels.DEFAULT)
    if not path(key).exists() and key in LEGACY and channels.data_root() == channels.ROOT:
        if pilot:
            raise ValueError("No pilot pending")
        return
    data = read(key)
    step = current(data)
    if (pilot and step != "pilot") or (not pilot and step):
        raise ValueError(f"Production locked. Run onboard status {key}. Current stage: {step}")
    verify_profile(key, data)
    expected = channels.resolve({"channel": key})
    for k in ("style", "brand", "theme", "identity", "voices", "variants"):
        if channels.settings(ep).get(k) != expected.get(k):
            raise ValueError(f"Unapproved override: {k}")
    if any(set(scene.get("theme", {})) & {"background", "font", "ink"} for scene in ep["scenes"]):
        raise ValueError("Unapproved scene theme override")
    if ep["variants"] != expected["variants"]:
        raise ValueError("Unapproved voice override")
    if pilot:
        if data["proposal"] and data["proposal"]["answers"]["episode"] != ep["id"]:
            raise ValueError("Revise pilot before switching episodes")
        return token(key, data)


def record(ep, variant, file, revision):
    key = ep.get("channel", channels.DEFAULT)
    data = read(key)
    if revision != token(key, data) or current(data) != "pilot":
        raise ValueError("Approvals changed during render")
    answers = dict(episode=ep["id"], variant=variant, sha256=digest(file))
    data["proposal"] = {"answers": answers}
    channels.write_profile(path(key), data)
    print(f"Review {file} before approving pilot {token(key, data)}")


def attach_logo(key, data, asset):
    """Fill a deferred slot after explicit approval of the supplied artwork."""
    approved = data["approved"]
    if not data.get("mode") or approved.get("visual", {}).get("logo") != "later":
        raise ValueError("Only a deferred logo can be filled here")
    media.asset(asset, key)
    if "assessment" in approved:
        verify_profile(key, data)
    approved["visual"]["logo"] = asset
    if "assessment" in approved:
        approved.pop("pilot", None)
        data["proposal"] = None
        channels.write_profile(path(key).with_name("channel.json"), profile(approved))
    channels.write_profile(path(key), data)
    return status(key, data)


def register(sub):
    actions = sub.add_parser("onboard").add_subparsers(dest="action", required=True)
    logo = actions.add_parser("logo", help="attach an approved asset to a deferred logo slot")
    logo.add_argument("slug")
    logo.add_argument("asset")
    logo.add_argument("--approve", action="store_true", required=True)
    mode = actions.add_parser("mode", help="choose the channel authoring mode")
    mode.add_argument("slug")
    mode.add_argument("mode", choices=authoring.MODES)
    preview = actions.add_parser("preview", help="offline identity samples or optional external brief")
    preview.add_argument("slug")
    preview.add_argument("--source", choices=("local", "generated"), default="local")
    for action in ("begin", "status", "propose", "approve", "revise"):
        cmd = actions.add_parser(action)
        cmd.add_argument("slug")
        if action in ("propose", "approve", "revise"):
            cmd.add_argument("step", choices=STEPS)
        if action == "propose":
            cmd.add_argument("file", help="JSON file or - for stdin")
        if action == "approve":
            cmd.add_argument("revision")


def run(args):
    key = channels.slug(args.slug)
    if args.action == "begin":
        path(key).parent.mkdir(parents=True, exist_ok=False)
        channels.write_profile(path(key), initial())
    data = read(key)
    if args.action == "mode" and data.get("mode") != args.mode:
        authoring.policy(args.mode)
        if args.mode == "light":
            approved = data["approved"]
            if approved.get("visual", {}).get("image_source") == "generated":
                raise ValueError("Revise visual before switching to Light")
            if "image_generation" in approved.get("assessment", {}).get("requirements", []):
                raise ValueError("Revise assessment before switching to Light")
        data.update(mode=args.mode, proposal=None)
        channels.write_profile(path(key), data)
    if args.action == "logo":
        return attach_logo(key, data, args.asset)
    if args.action == "preview":
        return authoring.preview(key, data, args.source)
    if args.action in ("begin", "status", "mode"):
        return status(key, data)
    value = None
    if args.action == "propose":
        value = json.load(sys.stdin) if args.file == "-" else channels.read(Path(args.file))
    return change(key, data, args.action, args.step, value, getattr(args, "revision", None))
