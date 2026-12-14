"""Prepare reviewed social copies and dispatch one destination at a time."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

from tools import channels, covers

TARGETS = ("facebook", "instagram", "tiktok")
GRAPH = "https://graph.facebook.com/v27.0"
INBOX = "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/"
CONFIG = {
    "facebook": ("FB_PAGE_ID", "FB_PAGE_TOKEN"),
    "instagram": ("IG_USER_ID", "IG_PAGE_TOKEN", "IG_VIDEO_URL"),
    "tiktok": ("TIKTOK_OPEN_ID", "TIKTOK_TOKEN"),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def inspect_video(path):
    require(path.suffix.lower() == ".mp4" and "placeholder" not in path.name.lower(),
            "Choose a finished MP4, not a placeholder")
    media = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)]))
    streams = media["streams"]
    video = next((s for s in streams if s["codec_type"] == "video"), {})
    audio = next((s for s in streams if s["codec_type"] == "audio"), {})
    require(video.get("codec_name") == "h264" and video["width"] * 16 == video["height"] * 9,
            "Expected 9:16 H.264")
    seconds = float(video.get("duration", 0))
    require(seconds > 0 and audio.get("codec_name") == "aac" and
            abs(float(audio.get("duration", 0)) - seconds) < 1, "Missing or mismatched AAC audio")
    sound = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-i", str(path),
                            "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"],
                           check=True, capture_output=True, text=True)
    volume = re.search(r"mean_volume: (-?[\d.]+) dB", sound.stderr)
    require(volume and float(volume[1]) > -60, "Silent or nearly silent soundtrack")
    return {"duration": seconds, "width": video["width"], "height": video["height"],
            "mean_db": float(volume[1]), "sha256": digest(path), "bytes": path.stat().st_size}


def credentials(channel, site):
    prefix = "" if channel == channels.DEFAULT else channels.slug(channel).upper().replace("-", "_") + "_"
    return [prefix + name for name in CONFIG[site]]


def journal_path(root, channel):
    base = Path(os.environ.get("SHORTS_LEDGER", root / ".publisher.sqlite3"))
    if channel == channels.DEFAULT:
        return base
    return base.with_name(base.name + "." + channels.slug(channel))


def prepare(ep, variant, path, description):
    channel = ep.get("channel", channels.DEFAULT)
    media = inspect_video(path)
    title = ep["title"]
    # Keep all asset credits even when the social copy differs from YouTube.
    _, marker, credits = description.partition("Credits:\n")
    if channels.settings(ep)["requiresCredits"] or ep.get("credits"):
        require(marker and credits.strip(), "Missing credits")
    credits = credits.split("\n\n#")[0].strip()
    base = ep.get("youtube", {}).get("description", "")
    tags = " ".join("#" + tag.replace(" ", "_") for tag in ep.get("youtube", {}).get("tags", [])[:4])
    destinations = {}
    for site in TARGETS:
        text = ep.get("social", {}).get(site) or "\n".join(filter(None, [title, base, tags]))
        caption = text.strip() + ("\n\n" + credits if credits else "")
        require(len(caption) <= 2200, f"{site} caption exceeds publisher limit including credits")
        destinations[site] = {"account": os.getenv(credentials(channel, site)[0]), "caption": caption, "action": "inbox" if site == "tiktok" else "publish"}
    scope = {} if channel == channels.DEFAULT else {"channel": channel}
    return {**scope, "episode": ep["id"], "variant": variant, "file": str(path.resolve()),
            "media": media, "destinations": destinations}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, *, headers, body=None, method="POST"):
    if isinstance(body, dict):
        if headers.get("Content-Type") == "application/json":
            body = json.dumps(body).encode()
        else:
            body = urllib.parse.urlencode(body).encode()
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=120) as res:
            raw = res.read()
            if method == "PUT":
                return {}
            return json.loads(raw)
    except urllib.error.HTTPError as exc:
        raise ValueError(f"Platform HTTP {exc.code}. Check the dashboard before retrying") from None
    except (OSError, ValueError, RuntimeError, http.client.HTTPException):
        raise ValueError("Transport error. Verify the remote state before retrying") from None


def upload_url(url, domain):
    u = urllib.parse.urlsplit(url)
    require(u.scheme == "https" and u.hostname and not u.username and
            (u.hostname == domain or u.hostname.endswith("." + domain)), "Unexpected upload host")
    return url


def facebook(plan, cfg, checkpoint):
    page, token = cfg
    endpoint = f"{GRAPH}/{page}/video_reels"
    auth = {"Authorization": "Bearer " + token}
    start = request(endpoint, headers=auth, body={"upload_phase": "start"})
    video_id = start["video_id"]
    checkpoint(video_id)
    with open(plan["file"], "rb") as data:
        result = request(upload_url(start["upload_url"], "rupload.facebook.com"),
                         headers={"Authorization": "OAuth " + token, "offset": "0",
                                  "file_size": str(plan["media"]["bytes"]),
                                  "Content-Length": str(plan["media"]["bytes"]),
                                  "Content-Type": "application/octet-stream"}, body=data)
    require(result.get("success") is True, "Facebook transfer failed")
    finish = request(endpoint, headers=auth, body={"upload_phase": "finish", "video_id": video_id,
                     "video_state": "PUBLISHED", "description": plan["destinations"]["facebook"]["caption"]})
    require(finish.get("success") is True, "Facebook did not accept the reel")
    return "submitted", video_id


def verify_hosted(url, media):
    # Use only operator-configured immutable asset URLs. Never forward a platform token.
    try:
        with urllib.request.build_opener(NoRedirect).open(url, timeout=90) as source:
            h = hashlib.sha256()
            remaining = media["bytes"]
            while remaining > 0:
                block = source.read(min(1024 * 1024, remaining))
                if not block:
                    break
                remaining -= len(block)
                h.update(block)
            matches = remaining == 0 and not source.read(1) and h.hexdigest() == media["sha256"]
    except (OSError, ValueError, http.client.HTTPException):
        raise ValueError("Could not verify hosted Instagram asset") from None
    require(matches, "Hosted Instagram video differs from approved file")


def instagram(plan, cfg, checkpoint):
    user, token, url = cfg
    auth = {"Authorization": "Bearer " + token}
    response = request(f"{GRAPH}/{user}/media", headers=auth, body={
        "media_type": "REELS", "video_url": url,
        "caption": plan["destinations"]["instagram"]["caption"]})
    container = response["id"]
    checkpoint(container)
    for _ in range(5):
        status = request(f"{GRAPH}/{container}?fields=status_code", method="GET", headers=auth)["status_code"]
        if status == "FINISHED":
            result = request(f"{GRAPH}/{user}/media_publish", headers=auth, body={"creation_id": container})
            return "published", result["id"]
        require(status == "IN_PROGRESS", "Check Instagram container status")
        time.sleep(60)
    raise ValueError("Instagram processing timed out. Inspect the saved container ID")


def tiktok(plan, cfg, checkpoint):
    # Inbox upload requires the creator to finish editing and posting in TikTok.
    owner, token = cfg
    auth = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    identity = request("https://open.tiktokapis.com/v2/user/info/?fields=open_id", method="GET", headers=auth)
    require(identity["data"]["user"]["open_id"] == owner, "TikTok account mismatch")
    size = plan["media"]["bytes"]
    chunk = min(size, 32 * 1024 * 1024)
    count = size // chunk
    response = request(INBOX, headers=auth, body={"source_info": {"source": "FILE_UPLOAD",
                       "video_size": size, "chunk_size": chunk, "total_chunk_count": count}})
    require(response["error"]["code"] == "ok", "TikTok initialization failed")
    ref = response["data"]["publish_id"]
    checkpoint(ref)
    url = upload_url(response["data"]["upload_url"], "tiktokapis.com")
    with open(plan["file"], "rb") as data:
        for i in range(count):
            start = i * chunk
            end = size if i == count - 1 else start + chunk
            block = data.read(end - start)
            require(len(block) == end - start, "File changed during transfer")
            request(url, method="PUT", headers={"Content-Type": "video/mp4",
                    "Content-Range": f"bytes {start}-{end-1}/{size}"}, body=block)
    return "inbox_submitted", ref


def payload_hash(plan):
    return hashlib.sha256(json.dumps(plan, sort_keys=True).encode()).hexdigest()


def ledger(path):
    db = sqlite3.connect(path)
    db.execute("""CREATE TABLE IF NOT EXISTS deliveries (
      site TEXT, episode TEXT, variant TEXT, sha TEXT, state TEXT, ref TEXT,
      updated TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(site, episode, variant), UNIQUE(site, sha))""")
    return db


def dispatch(db, plan, site, *, receipt=None):
    sha = plan["media"]["sha256"]
    require(digest(Path(plan["file"])) == sha, "Render changed since preparation")
    key = (site, plan["episode"], plan["variant"])
    if receipt:
        require(re.fullmatch(r"[A-Za-z0-9_-]{1,120}", receipt), "Use the verified post ID")
        with db:
            db.execute("""INSERT INTO deliveries(site,episode,variant,sha,state,ref)
                VALUES(?,?,?,?,'recorded',?) ON CONFLICT(site,episode,variant) DO UPDATE
                SET state='recorded', ref=excluded.ref, updated=CURRENT_TIMESTAMP
                WHERE deliveries.sha=excluded.sha AND deliveries.state!='recorded'""", (*key, sha, receipt))
            require(db.execute("SELECT changes()").fetchone()[0], "Already recorded or conflicting video")
        return "recorded", receipt

    names = credentials(plan.get("channel", channels.DEFAULT), site)
    missing = [k for k in names if not os.environ.get(k)]
    require(not missing, "Missing " + ", ".join(missing))
    cfg = [os.environ[k] for k in names]
    require(plan["destinations"][site]["account"] == cfg[0], "Account changed since review")
    if site == "instagram":
        u = urllib.parse.urlsplit(cfg[2])
        require(u.scheme == "https" and u.hostname and not u.username, "Use HTTPS for IG_VIDEO_URL")
        verify_hosted(cfg[2], plan["media"])
    if site != "tiktok":
        require(re.fullmatch("[0-9]+", cfg[0]), "Expected a numeric Meta account ID")
    # Commit the reservation before making a network call. A timeout may hide a successful post.
    with db:
        db.execute("INSERT INTO deliveries(site,episode,variant,sha,state) VALUES(?,?,?,?,'pending')",
                   (*key, sha))

    def update(ref, state="pending"):
        with db:
            db.execute("""UPDATE deliveries SET ref=?,state=?,updated=CURRENT_TIMESTAMP
                        WHERE site=? AND episode=? AND variant=?""", (ref, state, *key))

    try:
        state, ref = {"facebook": facebook, "instagram": instagram, "tiktok": tiktok}[site](
            plan, cfg, update)
        require(ref, "Missing receipt")
        update(ref, state)
        return state, ref
    except Exception as error:
        with db:
            db.execute("""UPDATE deliveries SET state='review',updated=CURRENT_TIMESTAMP
                        WHERE site=? AND episode=? AND variant=?""", key)
        if type(error) is ValueError:
            raise
        raise ValueError("Unexpected platform response. Review the delivery before retrying") from None


def register(sub):
    parser = sub.add_parser("distribute", help="prepare social captions, check status or submit one reviewed render")
    parser.add_argument("episode")
    parser.add_argument("--variant", default="egy")
    parser.add_argument("--video", type=Path, help="override with a reviewed MP4")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--send", choices=TARGETS)
    modes.add_argument("--record", choices=TARGETS, help="record a verified external post without uploading")
    modes.add_argument("--status", action="store_true")
    parser.add_argument("--post-id")
    parser.add_argument("--approve", help="review hash printed during preparation")


def run(args, ep, paths, description, root):
    folder, _, stem = paths
    journal = journal_path(root, ep.get("channel", channels.DEFAULT))
    db = ledger(journal)
    try:
        if args.status:
            rows = db.execute("SELECT site,state,ref,updated FROM deliveries WHERE episode=? AND variant=?",
                              (ep["id"], args.variant)).fetchall()
            print(json.dumps(rows, ensure_ascii=False))
            return
        require(args.variant in ep["variants"], "Unknown variant")
        require(bool(args.post_id) == bool(args.record), "Use --post-id with --record")
        require(bool(args.approve) == bool(args.send), "Use --approve REVIEW_HASH with --send")
        video = args.video or folder / (stem + ".mp4")
        plan = prepare(ep, args.variant, video, description)
        if not args.record:
            poster = covers.render(args.episode, ep, folder, stem)
            if poster:
                plan["manual_cover"] = {"file": poster.name, "sha256": digest(poster)}
        fingerprint = payload_hash(plan)
        if args.send or args.record:
            if args.send:
                require(args.approve == fingerprint, "Review hash mismatch. Prepare the approved video again")
            print(*dispatch(db, plan, args.send or args.record, receipt=args.post_id))
            return
        folder.mkdir(parents=True, exist_ok=True)
        output = folder / (stem + ".social.json")
        output.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for site, item in plan["destinations"].items():
            (folder / f"{stem}.{site}.txt").write_text(item["caption"] + "\n", encoding="utf-8")
        print("Prepared locally:", output)
        print("Review hash:", fingerprint)
    except sqlite3.IntegrityError:
        raise ValueError("Duplicate delivery blocked. Check --status") from None
    finally:
        db.close()
