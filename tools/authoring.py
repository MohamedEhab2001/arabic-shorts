"""Per-channel tool policy for authoring agents. No hosted model dependency."""
import base64
import json
from pathlib import Path

from tools import channels

MODES = {
    "light": "استخدم الرسومات والقوالب المحلية وملفات المستخدم من غير توليد صور بالذكاء الاصطناعي.",
    "advanced": "المعاينة المحلية متاحة، وتوليد الصور اختياري لو الأداة متاحة والمستخدم طلبه.",
}


def policy(mode):
    if mode is not None and (not isinstance(mode, str) or mode not in MODES):
        raise ValueError("Choose light or advanced")
    return {
        "mode": mode,
        "image_generation": "opt_in" if mode == "advanced" else "disabled",
        "preview": "local" if mode else "await_selection",
        "instructions": MODES.get(mode, "اسأل عن وضع العمل الأول. ما تستخدمش أدوات توليد الصور."),
    }


def question():
    return dict(current="mode", question="تفضّل Light ولا Advanced؟", choices=MODES,
                next="onboard mode SLUG light|advanced", policy=policy(None))


def check_source(mode, source):
    if not mode:
        raise ValueError("Select an authoring mode first")
    if source not in ("local", "generated"):
        raise ValueError("Choose local or generated")
    if source == "generated" and policy(mode)["image_generation"] != "opt_in":
        raise ValueError("Light disables image generation. Use local previews and user assets")


def preview(key, data, source):
    mode = data.get("mode")
    check_source(mode, source)
    if "discovery" not in data["approved"]:
        raise ValueError("Approve discovery before previewing the identity")
    discovery = data["approved"]["discovery"]
    if source == "generated":
        return dict(source=source, policy=policy(mode), brief=discovery,
                    next="Use an external image tool only on request and if available. Otherwise use local.")
    out = channels.data_root() / "out" / "identity" / key / "preview.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    html = Path(__file__).with_name("identity-preview.html").read_text(encoding="utf-8")
    for font in ("Cairo", "Lalezar", "Alexandria"):
        raw = (channels.ROOT / "assets/fonts" / (font + ".ttf")).read_bytes()
        html = html.replace("@" + font + "@", base64.b64encode(raw).decode("ascii"))
    art = (channels.ROOT / "styles/ink-pop/art.mjs").read_text(encoding="utf-8")
    html = html.replace("/* ART */", art).replace("/* NAME */", json.dumps(discovery["name"]).replace("<", r"\u003c"))
    out.write_text(html, encoding="utf-8")
    return dict(source=source, open=str(out), style="ink-pop", policy=policy(mode))
