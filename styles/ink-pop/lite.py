"""Compile a short list of shot choices into the ordinary scene contract."""
SHOTS = (
    "alert", "unread", "cash", "shop",
    "ask", "ride", "stamp", "calendar",
    "offer", "ad", "bill", "send",
    "delivered", "read", "quiz", "total",
)


def expand(ep):
    if "scenes" in ep or not isinstance(ep["lite"], list) or not 1 <= len(ep["lite"]) <= 16:
        raise ValueError("Supply 1–16 lite shots without scenes")
    scenes = []
    for i, item in enumerate(ep.pop("lite"), 1):
        if not isinstance(item, dict) or set(item) - {"badge", "media", "presenter", "character"} != {"shot", "say", "headline"}:
            raise ValueError(f"Shot {i} needs shot, say, headline and optionally badge, media, character or presenter")
        if item["shot"] not in SHOTS:
            raise ValueError(f"Shot {i}: choose from {SHOTS}")
        for key, limit in (("say", 240), ("headline", 32)):
            value = item[key]
            if not isinstance(value, str) or not value.strip() or len(value) > limit:
                raise ValueError(f"Shot {i}: expected 1–{limit} characters in {key}")
        badge = item.get("badge", "")
        if not isinstance(badge, str) or len(badge) > 26:
            raise ValueError(f"Shot {i}: badge must be at most 26 characters")
        scenes.append({"id": f"shot{i}", "shot": item["shot"], "headline": item["headline"],
                       "say": {"egy": item["say"]}, "badge": badge, "elements": []})
        for field in ("media", "presenter", "character"):
            if field in item:
                scenes[-1][field] = item[field]
    counts = {}
    for scene in scenes:
        key, label = scene["shot"], scene["badge"]
        if key in ("send", "delivered", "read"):
            raw = label.replace(",", "")
            if not raw.isascii() or not raw.isdigit() or label not in (raw, f"{int(raw):,}"):
                raise ValueError(f"{key} needs a numerical badge")
            count = int(raw)
            if not 0 <= count <= 10000 or count % 100:
                raise ValueError("Each envelope represents 100 messages, up to 10,000")
            scene["envelopes"] = count // 100
            counts[key] = label
        if key == "quiz":
            if not counts.keys() >= {"send", "delivered", "read"}:
                raise ValueError("Place the three counts before the quiz")
            scene["choices"] = [counts[k] for k in ("send", "read", "delivered")]
    ep["scenes"] = scenes
