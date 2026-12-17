"""Assemble upload copy and mandatory attribution without the CLI."""
import json
from tools import channels


def description(ep):
    """Keep style credits and photo attribution with the episode copy."""
    adapter = channels.pipeline(ep)
    yt = ep.get("youtube") or {}
    parts = [yt.get("description") or ep.get("description") or ep.get("title", "")]
    labels = channels.settings(ep).get("series", {})
    series = ep.get("series") or {}
    if series.get("number"):
        parts[0] = f"{labels.get('number', '#')} {series['number']} · " + parts[0]
    if series.get("next"):
        parts.append(f"{labels.get('next', 'Next')}: {series['next']}")
    if ep.get("sources"):
        urls = list(dict.fromkeys(s["url"] for s in ep["sources"] if s.get("url")))
        parts.append("Sources:\n" + "\n".join(urls))
    credits = adapter.credits(ep) if adapter else []
    credits.extend(ep.get("credits", []))
    pids = [e["id"] for sc in ep.get("scenes", []) for e in sc.get("elements", []) if e.get("type") == "photo"]
    if pids:  # real photos: author, licence and source for each, as their licences require
        idx = json.loads((channels.data_root() / "assets" / "photos" / "index.json").read_text())
        for pid in dict.fromkeys(pids):
            p = idx[pid]
            credits.append(f"Photo: \"{p['title']}\" by {p['author']}, {p['licence']} ({p['licence_url']}), via Wikimedia Commons: {p['source']}")
    if adapter:
        credits.extend(adapter.trailing_credits(ep))
    if credits:
        parts.append("Credits:\n" + "\n".join(credits))
    if yt.get("tags"):
        parts.append(" ".join("#" + t.replace(" ", "_") for t in yt["tags"]))
    return "\n\n".join(p for p in parts if p) + "\n"
