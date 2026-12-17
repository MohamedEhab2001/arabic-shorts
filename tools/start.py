"""Local interview and transparent requirements assessment for an external AI."""
import argparse
from contextlib import redirect_stdout
import importlib
import io
import json
from pathlib import Path
import re
import sys

from tools import extensions, channels, character, components, media

QUESTIONS = {
    "name": "اسم القناة إيه؟",
    "slug": "اسم المجلد بالإنجليزي من غير مسافات؟",
    "idea": "إيه الفكرة اللي بتجمع حلقات القناة؟",
    "audience": "مين الجمهور؟",
    "style": "أنهي ستايل أقرب للي محتاجه؟",
    "presenter": "مين هيشرح؟",
    "requirements": "إيه احتياجاتك؟ اختار من القائمة وزوّد أي طلب خاص.",
}
BASE = {
    "video": ("ready", "رندر فيديو رأسي 1080×1920 باستخدام Chromium وFFmpeg"),
    "captions": ("ready", "كابشن عربي وتوقيت الكلمات مع التعليق الصوتي"),
    "music": ("ready", "موسيقى ومؤثرات صوتية ومزج مع التعليق"),
    "thumbnail": ("ready", "صورة مصغرة من كادر الفيديو"),
    "storytelling": ("ready", "حركات افتتاحية وانتقالات وقوالب أغلفة اختيارية ومراجعة توقيت المشاهد"),
    "import_voice": ("ready", "استيراد تسجيل صوتي مع توقيت المشاهد"),
    "usage": ("ready", "تقرير استهلاك محلي ومقارنة لو فيه قياسين متكافئين"),
    "brand": ("setup", "اختيار الاسم واللون والهوية من channel set"),
    "gemini": ("setup", "اختيار الصوت وضبط GEMINI_API_KEY عند التوليد المباشر"),
    "script": ("editorial", "كتابة الفكرة والهوك والسكريبت لكل حلقة"),
    "research": ("editorial", "مراجعة المصادر والأرقام قبل الإنتاج"),
}
LABELS = {"ready":"جاهز", "setup":"محتاج إعداد", "build":"تطوير جديد",
          "editorial":"شغل تحريري", "review":"محتاج توضيح"}


def styles():
    return extensions.styles()


def features(style, host):
    root = extensions.style_dir(style)
    manifest = channels.read(root / "style.json")
    if manifest.get("api") != 1 or not all((root / f).is_file() for f in ("render.html", "renderer.mjs")):
        raise ValueError("Incomplete style")
    items = dict(BASE)
    if host != "none":
        items["presenter"] = ("setup", f"اختيار المقدم {host} وتحديد ظهوره في المشاهد")
        items["lipsync"] = ("ready", "حركة الفم مع مستوى صوت التسجيل")
    if host in extensions.discover("character"):
        items["character"] = ("ready", extensions.manifest(host)["description"])
        items["lipsync"] = ("review", "Check how this extension uses the mouth input")
    if host == "guide":
        items["character"] = ("setup", "تخصيص شكل المقدّم من character edit")
    if manifest.get("lite"):
        module = importlib.import_module(f"styles.{style}.lite")
        items["lite"] = ("ready", "تحويل اختيارات اللقطات من JSON")
        for shot in getattr(module, "SHOTS", ()):
            items["shot:" + shot] = ("ready", f"لقطة {shot} في {style}")
    if manifest.get("components"):
        for key, desc in components.catalog().items():
            items["component:" + key] = ("ready", desc[0])
    if style == "clean-illustration" or style in extensions.discover("style"):
        for name, item in extensions.discover("font").items():
            items["font:ext-"+name] = ("ready", item["description"])
    # Opt-in capabilities stay scoped to the selected style. Local metadata
    # cannot override any core status, e.g. voice setup or editorial review.
    extra = manifest.get("styleFeatures", {})
    if not isinstance(extra, dict):
        raise ValueError("Expected styleFeatures object")
    for key, spec in extra.items():
        if re.fullmatch(r"[a-z][a-z0-9-]*", key) and isinstance(spec, dict):
            status, label = spec.get("status"), spec.get("label")
            if status in ("setup", "ready", "review") and isinstance(label, str):
                items["style:" + key] = (status, label)
    if style == "animated-maps":
        items["maps"] = ("ready", "خرائط مسطحة وحركة كاميرا ومسارات")
    return items


def inventory(style, presenter):
    return {"style": style, "presenter": presenter, "features": features(style, presenter),
            "media": "media search <query> then use logo:<slug> or flag:<code>",
            "extensions": {"build:<description>": "new feature", "editorial:<description>": "per episode work"},
            "statuses": LABELS}


def classify(key, catalog, channel):
    if key in catalog:
        return catalog[key]
    prefix, _, value = key.partition(":")
    if prefix in ("build", "editorial") and value.strip():
        return prefix, value
    if prefix in ("logo", "flag", "local"):
        try:
            return "ready", media.asset(key, channel)["name"]
        except ValueError:
            return "review", "راجع media search أو أضف ملف PNG باستخدام media add"
    if prefix == "shot" and value.strip():
        return "build", "اللقطة مش موجودة في مكتبة الستايل المختار"
    if key in ("presenter", "lipsync", "character"):
        return "review", "راجع اختيار المقدم واحتياجات الشخصية"
    if key in ("maps", "lite") or key.startswith("component:") and value in components.catalog():
        return "review", "راجع توافق الستايل مع الميزة قبل طلب تطوير"
    return "review", "وضّح المطلوب أو اربطه بميزة موجودة في capabilities"


def estimate(data):
    if data is None:
        return {"status":"needs_estimates", "saved_tokens":None, "saved_percent":None,
                "next":"Supply forecast with episodes, standalone_per_episode, engine_per_episode and setup_tokens. Use usage for paired measurements."}
    fields = {"episodes", "standalone_per_episode", "engine_per_episode", "setup_tokens"}
    if not isinstance(data, dict) or set(data) != fields or any(
            type(v) is not int or not 0 <= v <= 10**12 for v in data.values()):
        raise ValueError(f"Expected nonnegative integer forecast fields {sorted(fields)}")
    n = data["episodes"]
    baseline, per = data["standalone_per_episode"], data["engine_per_episode"]
    if not n or not baseline or not per:
        raise ValueError("Episode count and both estimates must be positive")
    raw = baseline * n
    cost = per * n + data["setup_tokens"]
    return {"status":"input_estimate_only", **data, "standalone_total":raw, "engine_total":cost,
            "saved_tokens":raw-cost, "saved_percent":round(100*(raw-cost)/raw, 2),
            "first_positive_episode": data["setup_tokens"]//(baseline-per)+1 if baseline > per else None}


def plan(brief):
    if not isinstance(brief, dict) or set(brief) - (set(QUESTIONS) | {"accent","character","forecast","visibility","auto_logos"}):
        raise ValueError("Expected a start brief. See start --questions")
    for key in QUESTIONS.keys() - {"requirements"}:
        if not isinstance(brief.get(key), str) or not brief[key].strip():
            raise ValueError(f"Missing {key}")
    slug = channels.slug(brief["slug"])
    host = brief["presenter"]
    if host not in media.hosts() or brief.get("visibility","always") not in ("selected","always"):
        raise ValueError("Invalid presenter settings")
    if "character" in brief and host != "guide":
        raise ValueError("Character design requires presenter guide")
    character.validate(brief.get("character", {}))
    media.validate({"auto_logos":brief.get("auto_logos", [])}, slug)
    if not re.fullmatch("#[a-fA-F0-9]{6}", str(brief.get("accent","#ffd231"))):
        raise ValueError("Expected #RRGGBB accent")
    catalog = features(brief["style"], host)
    weights = brief.get("requirements")
    if isinstance(weights, list) and all(isinstance(k, str) for k in weights):
        if len(set(weights)) != len(weights):
            raise ValueError("Duplicate requirement")
        weights = dict.fromkeys(weights, 1)
    if not isinstance(weights, dict) or not weights:
        raise ValueError("Supply a nonempty requirement list or an object of positive weights")
    totals = dict.fromkeys(LABELS, 0)
    rows = []
    for key, weight in weights.items():
        if not isinstance(key, str) or not key.strip() or type(weight) is not int or not 1 <= weight <= 1000:
            raise ValueError("Use nonempty IDs and integer weights 1–1000")
        status, detail = classify(key, catalog, slug)
        totals[status] += weight
        rows.append(dict(id=key, weight=weight, status=status, reason=detail))
    total = sum(totals.values())
    percent = {k:round(100*v/total, 2) for k,v in totals.items()}
    return {"name":brief["name"], "idea":brief["idea"], "audience":brief["audience"],
            "style":brief["style"], "presenter":host, "scope":"weighted requirements, not effort or code size",
            "weight":total, "weights":totals, "percent":percent,
            "covered_after_setup_percent":round(100*(totals["ready"]+totals["setup"])/total,2),
            "requirements":rows, "forecast":estimate(brief.get("forecast")),
            "next": [row["id"] for row in rows if row["status"] in ("review","build")]}


def interview():
    brief = {}
    for key in ("name","slug","idea","audience"):
        brief[key] = input(QUESTIONS[key]+" ").strip()
    brief["style"] = input(QUESTIONS["style"]+" ("+", ".join(styles())+") ").strip()
    brief["presenter"] = input(QUESTIONS["presenter"]+" (none, guide, bot) [none] ").strip() or "none"
    print(" | ".join(f"{k} ({v[1]})" for k,v in features(brief["style"],brief["presenter"]).items()))
    print("استخدم فاصلة بين الاختيارات. مثال video، captions، logo:whatsapp، build:رسم جديد")
    brief["requirements"] = [k.strip() for k in re.split("[,،]", input(QUESTIONS["requirements"]+" ")) if k.strip()]
    if input("عندك تقديرات توكنز للمقارنة؟ [y/N] ").strip().lower() in ("y","نعم","أيوه"):
        brief["forecast"] = {k:int(input(q+" ")) for k,q in (
            ("episodes","عدد الحلقات؟"),("standalone_per_episode","توكنز الحلقة من الصفر؟"),
            ("engine_per_episode","توكنز الحلقة بالمحرك؟"),("setup_tokens","توكنز إعداد القناة مرة واحدة؟"))}
    return brief


def register(sub):
    caps = sub.add_parser("capabilities", help="JSON capability IDs for a style and host")
    caps.add_argument("--style", required=True)
    caps.add_argument("--presenter", choices=media.hosts(), default="none")
    setup = sub.add_parser("start", help="interview or read an agent-supplied channel brief")
    source = setup.add_mutually_exclusive_group()
    source.add_argument("--interview", action="store_true", help="optional exploratory brief, never grants approvals")
    source.add_argument("--questions", action="store_true")
    source.add_argument("--brief", help="JSON file or - for stdin")
    setup.add_argument("--as", dest="new_slug", help="give this copy a new channel slug")
    setup.add_argument("--apply", action="store_true", help="create a new channel without overwriting one")
    assess = sub.add_parser("plan", help="reassess a saved brief against installed features")
    assess.add_argument("brief", help="JSON file or - for stdin")
    assess.add_argument("--html", type=Path, help="write a new offline plan and savings calculator")
    assess.add_argument("--benchmark", type=Path, help="episode folder with paired authoring logs")
    assess.add_argument("--variant", default="egy")
    assess.add_argument("--fps", type=int, help="frame rate used for the paired render")


def run(args):
    if args.cmd == "capabilities":
        return inventory(args.style, args.presenter)
    interactive = not args.brief and sys.stdin.isatty()
    if not args.brief and (args.questions or not interactive):
        if args.apply:
            raise ValueError("Use --brief FILE or --brief - to create a channel non-interactively")
        from tools import authoring
        return {**authoring.question(), "next": "onboard begin SLUG"}
    brief = interview() if interactive else json.load(sys.stdin) if args.brief=="-" else channels.read(Path(args.brief))
    if getattr(args, "new_slug", None):
        brief["slug"] = args.new_slug
    report = plan(brief)
    if getattr(args, "benchmark", None):
        from tools import usage, episode_animation
        episode = channels.load(args.benchmark)
        if args.variant not in episode["variants"]:
            raise ValueError("Unknown benchmark variant")
        profile = channels.settings(episode)
        if profile["style"] != brief["style"]:
            raise ValueError("Choose a benchmark rendered with the planned style")
        fps = args.fps if args.fps is not None else profile.get("fps", 30)
        digest = usage.fingerprint(episode, args.variant, fps, episode_animation.source_for(args.benchmark, episode))
        report["benchmark"] = usage.comparison(args.benchmark / f"authoring.{args.variant}.json", digest)
        report["benchmark"].update(episode=episode["id"], variant=args.variant)
    if getattr(args, "html", None):
        template = Path(__file__).with_name("plan.html").read_text(encoding="utf-8")
        data = json.dumps(report, ensure_ascii=False).replace("<", r"\u003c")
        html = template.replace("/* LABELS */",json.dumps(LABELS)).replace("/* REPORT */",data)
        with args.html.open("x", encoding="utf-8") as file:
            file.write(html)
    apply = getattr(args,"apply",False)
    if interactive:
        for key,label in LABELS.items():
            print(f"{label} {report['percent'][key]}%")
        print("التغطية بعد الإعداد", report["covered_after_setup_percent"], "%")
        for row in report["requirements"]:
            print(row["id"], LABELS[row["status"]], row["reason"])
        forecast = report["forecast"]
        if forecast["saved_tokens"] is None:
            print("التوفير غير محسوب من غير تقديرات أو قياسات متطابقة.")
        else:
            print("التوفير التقديري بالتوكنز", forecast["saved_tokens"], forecast["saved_percent"], "%")
        if not apply:
            apply = input("إنشاء القناة وحفظ إجاباتك؟ [y/N] ").strip().lower() in ("y","نعم","أيوه")
    if apply:
        key = brief["slug"]
        cmd = argparse.Namespace(slug=key, style=brief["style"], name=brief["name"],
            accent=brief.get("accent","#ffd231"), presenter=brief["presenter"],
            visibility=brief.get("visibility","always"), auto_logos=brief.get("auto_logos"), brief=brief)
        with redirect_stdout(io.StringIO()):
            channels.create(cmd)
        report["created"] = f"channels/{key}"
        report["onboarding"] = f"onboard status {key}"
        report["recheck"] = f"python3 shorts.py plan channels/{key}/brief.json"
    if interactive:
        if apply:
            print("تم إنشاء القناة في", report["created"])
        print("إعادة التقييم بالأمر", report.get("recheck", "python3 shorts.py plan BRIEF.json"))
    return report
