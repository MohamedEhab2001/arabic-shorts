"""Build review copies without credentials, ledger writes or network calls."""
from pathlib import Path
from tools import publisher
from . import text


def handoff(home, data):
    from tools.copywriting import description
    ep = data["episode"]
    if ep["channel"] != home.parent.name or data["variant"] not in ep["variants"]:
        raise ValueError("Channel or variant mismatch")
    cover = Path(data["cover"]).resolve(strict=True)
    if not cover.is_file() or cover.suffix.lower() not in {".jpg", ".png", ".jpeg"}:
        raise ValueError("Supply the reviewed cover")
    copy = description(ep)
    plan = publisher.prepare(ep, data["variant"], Path(data["video"]), copy)
    versions = {"youtube": dict(title=text(ep["title"]), description=copy)}
    for platform, item in plan["destinations"].items():
        versions[platform] = dict(caption=text(item["caption"]), delivery=item["action"])
    return dict(channel=ep["channel"], episode=ep["id"], variant=data["variant"],
                video=plan["media"], coverSha256=publisher.digest(cover),
                versions=versions, requiresApproval=True)


ACTIONS = {"handoff": handoff}
