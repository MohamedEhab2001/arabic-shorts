"""Versioned strategy, independent of the approved identity."""
import json
from tools import channels
from . import text


def current(home, request=None):
    files = sorted(home.glob("strategy-????????.json"))
    return channels.read(files[-1]) if files else {"revision": 0}


def save(home, data):
    revision = current(home)["revision"]
    if data.get("revision", 0) != revision:
        raise ValueError("Stale profile; read profile first")
    result = {k: text(data[k]) for k in ("promise", "audience")}
    for key in ("pillars", "exclusions", "competitors", "motivations", "goals", "storyRules"):
        values = data.get(key, [])
        if not isinstance(values, list) or (key == "pillars" and not values):
            raise ValueError(f"Invalid {key}")
        result[key] = list(dict.fromkeys(map(text, values)))
    result["revision"] = revision + 1
    with (home / f"strategy-{revision+1:08}.json").open("x", encoding="utf8") as out:
        json.dump(result, out, ensure_ascii=False, indent=2)
    return result


ACTIONS = {"profile": current, "configure": save}
