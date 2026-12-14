"""Compile a short list of shot choices into the ordinary scene contract."""
SHOTS = ("reveal", "ask", "reply", "offer", "charge", "delivery", "end")


def expand(ep):
    if "scenes" in ep or not isinstance(ep["lite"], list) or not 1 <= len(ep["lite"]) <= 16:
        raise ValueError("Supply 1–16 lite shots without scenes")
    scenes = []
    for i, item in enumerate(ep.pop("lite"), 1):
        if not isinstance(item, dict) or set(item) - {"badge"} != {"shot", "say", "headline"}:
            raise ValueError(f"Shot {i} needs shot, say, headline and optionally badge")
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
    ep["scenes"] = scenes
