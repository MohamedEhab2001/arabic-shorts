#!/usr/bin/env python3
"""Real photos for episodes, from Wikimedia Commons, with their licence and credit.

  python3 tools/photos.py search "Cave of Swimmers"            # candidates with licence and author
  python3 tools/photos.py fetch "File:Some photo.jpg" swim_1    # -> assets/photos/swim_1.jpg + credit in index.json

Only free licences are accepted: public domain, CC0, CC BY and CC BY-SA (any version). Anything else
(non-free, unclear, "fair use", GFDL-only, NC/ND) is refused. Each saved photo keeps its author, licence and
Commons page URL in assets/photos/index.json; shorts.py writes those credits into the video description.

Page text comes from index.php?action=raw and the image straight from upload.wikimedia.org: the API endpoints
are often rate-limited (HTTP 429) for shared connections, those two are not. The REST API is the fallback.
"""
import json, re, sys, urllib.parse
from pathlib import Path

if __package__:
    from . import project
else:
    import project

ROOT = Path(__file__).resolve().parent.parent
OUT = project.data_root(ROOT) / "assets" / "photos"
INDEX = OUT / "index.json"
REST = "https://commons.wikimedia.org/w/rest.php/v1"
UA = "Mozilla/5.0 (compatible; shorts-pipeline/1.0)"

# licence templates on Commons file pages -> (short name, licence URL); also inside {{Self|GFDL|cc-by-sa-3.0|...}}
FREE = [
    (r"[{|]\s*(cc-zero|cc0)\b", "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
    (r"[{|,]\s*cc-by-sa-(\d\.\d)", "CC BY-SA {v}", "https://creativecommons.org/licenses/by-sa/{v}/"),
    (r"[{|,]\s*cc-by-(\d\.\d)", "CC BY {v}", "https://creativecommons.org/licenses/by/{v}/"),
    (r"[{|]\s*(pd-[a-z0-9-]+|public domain)\b", "Public domain", "https://commons.wikimedia.org/wiki/Help:Public_domain"),
]
NONFREE = re.compile(r"\{\{\s*(non-free|fair use|cc-by-nc|cc-by-nd|cc-by-nc-sa|copyrighted)", re.I)


def get(url, binary=False, raw=False):
    # curl, not urllib: Wikimedia answers urllib's requests from shared connections with 429
    import subprocess, time
    for attempt in range(6):
        r = subprocess.run(["curl", "-s", "-L", "-m", "90", "-A", UA, "-w", "\n%{http_code}", url], capture_output=True)
        body, _, code = r.stdout.rpartition(b"\n")
        if code == b"200":
            return body if binary else body.decode("utf-8") if raw else json.loads(body)
        if code in (b"429", b"503"):
            time.sleep(30 * (attempt + 1)); continue
        break
    raise RuntimeError(f"HTTP {code.decode() or 'error'} for {url}")


def page_source(title):
    t = urllib.parse.quote(title.replace(" ", "_"))
    try:
        src = get(f"https://commons.wikimedia.org/w/index.php?title={t}&action=raw", raw=True)
    except RuntimeError:
        return get(f"{REST}/page/{t}")["source"]
    m = re.match(r"\s*#REDIRECT\s*\[\[([^\]]+)\]\]", src, re.I)
    return page_source(m.group(1)) if m else src


def image_url(title):
    """Direct URL of the original file: upload.wikimedia.org/wikipedia/commons/<a>/<ab>/<name>, ab = md5(name)[:2]."""
    import hashlib
    name = title.split(":", 1)[1].strip().replace(" ", "_")
    name = name[0].upper() + name[1:]
    h = hashlib.md5(name.encode("utf-8")).hexdigest()
    return f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{urllib.parse.quote(name)}"


def licence_of(src):
    """(name, url) of the first free licence template on the page, or None. A non-free tag anywhere refuses the file."""
    if NONFREE.search(src):
        return None
    for pat, name, url in FREE:
        m = re.search(pat, src, re.I)
        if m:
            v = m.group(1) if m.groups() and re.match(r"\d", m.group(1) or "") else ""
            return name.format(v=v), url.format(v=v)
    return None


def author_of(src):
    m = re.search(r"\|\s*[Aa]uthor\s*=\s*(.+)", src)
    if not m:
        return "unknown"
    a = m.group(1).strip()
    a = re.sub(r"\[\[(?:[Uu]ser:)?([^|\]]+)\|([^\]]+)\]\]", r"\2", a)   # [[User:X|Name]] -> Name
    a = re.sub(r"\[\[(?:[Uu]ser:)?([^\]]+)\]\]", r"\1", a)
    a = re.sub(r"\[https?://\S+\s+([^\]]+)\]", r"\1", a)
    a = re.sub(r"\{\{[^}]*\}\}|<[^>]+>|'''?", "", a)
    return re.sub(r"\s+", " ", a).strip(" |") or "unknown"


def search(term, limit=20):
    r = get(f"{REST}/search/page?q={urllib.parse.quote(term)}&limit={limit}")
    out = []
    for p in r.get("pages", []):
        t = p["title"]
        if not t.lower().startswith("file:") or not re.search(r"\.(jpe?g|png|tiff?)$", t, re.I):
            continue
        src = page_source(t)
        lic = licence_of(src)
        out.append((t, lic[0] if lic else "REFUSED (not a free licence)", author_of(src)))
    return out


def fetch(title, pid, width=2000):
    src = page_source(title)
    lic = licence_of(src)
    if not lic:
        sys.exit(f"refused: {title} has no free licence (public domain, CC0, CC BY, CC BY-SA)")
    OUT.mkdir(parents=True, exist_ok=True)
    raw = OUT / f".{pid}.download"
    try:
        raw.write_bytes(get(image_url(title), binary=True))
    except RuntimeError:
        info = get(f"{REST}/file/{urllib.parse.quote(title.replace(' ', '_'))}")
        url = (info.get("original") or {}).get("url") or (info.get("preferred") or {}).get("url")
        raw.write_bytes(get(url, binary=True))
    from PIL import Image
    im = Image.open(raw).convert("RGB")
    if max(im.size) > width:
        im.thumbnail((width, width), Image.LANCZOS)
    dst = OUT / f"{pid}.jpg"
    im.save(dst, quality=90)
    raw.unlink()
    idx = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    idx[pid] = {"file": dst.name, "title": title[5:], "author": author_of(src), "licence": lic[0], "licence_url": lic[1],
                "source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")), "size": list(im.size)}
    INDEX.write_text(json.dumps(idx, ensure_ascii=False, indent=1))
    print(f"{pid}: {dst.relative_to(project.data_root(ROOT))} {im.size[0]}x{im.size[1]} | {lic[0]} | {idx[pid]['author']}")


def credit_line(pid):
    idx = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    p = idx.get(pid)
    return None if not p else f"{p['title']} by {p['author']}, {p['licence']} ({p['licence_url']}), via Wikimedia Commons: {p['source']}"


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "search":
        for t, lic, a in search(" ".join(sys.argv[2:])):
            print(f"{t} | {lic} | {a}")
    elif len(sys.argv) == 4 and sys.argv[1] == "fetch":
        fetch(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
