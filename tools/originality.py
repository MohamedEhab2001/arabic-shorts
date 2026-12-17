#!/usr/bin/env python3
"""Originality and quality guard for episodes, run before anything is voiced or rendered.

YouTube's monetization policy on inauthentic content (support.google.com/youtube/answer/1311392) rules out videos
that feel mass-produced or templated, repeat with little variation, or only read out other people's text. This
check keeps every episode its own:

  1. structure: a declared hook type, not the same hook or opening shot as the last episodes, and a shot order
     that is not a near copy of a recent episode's
  2. angle: the script states our own angle (a comparison, a link to Egypt, a conclusion or a question back to
     the viewer) in a named scene, beyond listing facts
  3. sources: at least 3, from at least 2 different sites, not mostly one encyclopaedia; the script must not
     copy an Arabic source word for word (checked with --sources, which downloads them)
  4. similarity and quality: wording, outro line and title shape compared with recent episodes; length, scene
     count and variety of shots

    python3 tools/originality.py episodes/<id>             # report; exit 1 if anything blocks
    python3 tools/originality.py episodes/<id> --sources   # also compare the script with Arabic sources

shorts.py check / make run the same check. Problems block `make`. A deliberate exception is written into the
episode, where it stays visible: "editorial": {"override": "<why>"} turns the problems into notes.

Each episode declares its editorial choices:
    "editorial": {
      "hook": "question" | "number" | "scene" | "mystery" | "contrast" | "myth",
      "arc": "mystery_reveal" | "timeline" | "comparison" | "myth_bust" | "countdown" | "journey" | "what_if",
      "angle": {"type": "egypt" | "comparison" | "conclusion" | "viewer_question", "scene": "<scene id>",
                "note": "one line: what our angle adds"}
    }
"""
import difflib, json, re, subprocess, sys, unicodedata, urllib.parse
from pathlib import Path

if __package__:
    from . import project
else:
    import project

ROOT = project.data_root(Path(__file__).resolve().parent.parent)
RECENT = 6                  # compare with this many most recent other episodes
HOOKS = {"question", "number", "scene", "mystery", "contrast", "myth"}
ARCS = {"mystery_reveal", "timeline", "comparison", "myth_bust", "countdown", "journey", "what_if"}
ANGLES = {"egypt", "comparison", "conclusion", "viewer_question"}
EGYPT_WORDS = ("مصر", "مصري", "القاهرة", "النيل", "إسكندرية", "اسكندرية", "أسوان", "السويس", "سينا", "الصعيد", "الدلتا")
WIKI = re.compile(r"(^|\.)wiki(pedia|media|data)\.org$")


# ---------------- text helpers ----------------
def norm(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = re.sub(r"[ً-ْـ]", "", s)               # harakat, tatweel
    s = re.sub("[إأآا]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^\w\s]", " ", s).split()


def caption(sc):
    c = sc.get("caption") or sc.get("say") or {}
    return c.get("egy") or next(iter(c.values()), "") if isinstance(c, dict) else str(c)


def say(sc):
    c = sc.get("say") or {}
    return c.get("egy") or next(iter(c.values()), "") if isinstance(c, dict) else str(c)


def script(ep):
    """Every caption, without the follow call (a channel sign-off is not the story)."""
    return " ".join(p for sc in ep.get("scenes", []) for p in sentences(caption(sc)) if not CTA.search(p))


def grams(words, n=3):
    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}


def jaccard(a, b):
    return len(a & b) / max(1, len(a | b))


CTA = re.compile(r"تابعنا|اشترك|لايك|فولو")


def sentences(text):
    return [p.strip() for p in re.split(r"[.!؟?…]+", text) if p.strip()]


def last_sentence(ep):
    """The episode's own closing line: the last sentence of the last scene that is not the follow call."""
    sc = (ep.get("scenes") or [{}])[-1]
    parts = [p for p in sentences(caption(sc)) if not CTA.search(p)]
    return " ".join(norm(parts[-1])) if parts else ""


def cta(ep):
    sc = (ep.get("scenes") or [{}])[-1]
    return " ".join(norm(" ".join(p for p in sentences(caption(sc)) if CTA.search(p))))


def title_shape(t):
    """The title with its words taken out: emoji, punctuation and hashtags in order, e.g. '😳 #shorts'."""
    t = re.sub(r"#\w+", "#", t or "")
    return re.sub(r"\s+", " ", re.sub(r"[\w؀-ۿ]+", "", t)).strip()


def views(ep):
    return [sc.get("view", "?") for sc in ep.get("scenes", [])]


def domain(url):
    host = urllib.parse.urlparse(url).hostname or ""
    parts = host.split(".")
    if WIKI.search(host):
        return "wikipedia"
    return ".".join(parts[-3:] if len(parts) > 2 and len(parts[-2]) <= 3 else parts[-2:])


# ---------------- other episodes ----------------
def other_episodes(ep_id):
    """Every other episode the repository knows: this checkout, plus local and remote branches (unmerged episodes
    count too). Newest first, by the date of the commit that last changed it (the checkout's own files: now)."""
    found = {}
    def add(eid, data, when):
        if eid != ep_id and (eid not in found or when > found[eid][0]):
            found[eid] = (when, data)
    try:
        refs = subprocess.run(["git", "-C", str(ROOT), "for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes"],
                              capture_output=True, text=True, check=True).stdout.split()
        for ref in refs:
            ls = subprocess.run(["git", "-C", str(ROOT), "ls-tree", "-r", "--name-only", ref, "episodes"],
                                capture_output=True, text=True).stdout.split()
            for path in ls:
                m = re.fullmatch(r"episodes/([^/]+)/episode\.json", path)
                if not m:
                    continue
                when = subprocess.run(["git", "-C", str(ROOT), "log", "-1", "--format=%ct", ref, "--", path],
                                      capture_output=True, text=True).stdout.strip()
                blob = subprocess.run(["git", "-C", str(ROOT), "show", f"{ref}:{path}"], capture_output=True, text=True).stdout
                try:
                    add(m.group(1), json.loads(blob), int(when or 0))
                except ValueError:
                    pass
    except (subprocess.CalledProcessError, FileNotFoundError):
        pass
    for f in (ROOT / "episodes").glob("*/episode.json"):
        rel = str(f.relative_to(ROOT))
        dirty = subprocess.run(["git", "-C", str(ROOT), "status", "--porcelain", "--", rel], capture_output=True, text=True).stdout.strip()
        when = "" if dirty else subprocess.run(["git", "-C", str(ROOT), "log", "-1", "--format=%ct", "--", rel],
                                               capture_output=True, text=True).stdout.strip()
        try:
            add(f.parent.name, json.loads(f.read_text()), int(when) if when else int(f.stat().st_mtime))
        except ValueError:
            pass
    return [(eid, d) for eid, (w, d) in sorted(found.items(), key=lambda kv: -kv[1][0])]


def hook_kind(ep):
    """What the first scene actually does, read from the script and the shot (to compare with the declared hook)."""
    sc = (ep.get("scenes") or [{}])[0]
    text = caption(sc)
    kinds = set()
    if re.search(r"[؟?]", text) or re.match(r"\s*(ليه|إزاي|ازاي|تفتكر|هل|إيه|ايه|مين|فين|امتى|إمتى)\b", text):
        kinds.add("question")
    if re.search(r"\d", text):
        kinds.add("number")
    if sc.get("view") in ("scene", "photo"):
        kinds.add("scene")
    return kinds


# ---------------- the check ----------------
def check(ep_dir, ep, fetch_sources=False):
    problems, notes = [], []
    ed = ep.get("editorial") or {}
    scenes = ep.get("scenes", [])
    ids = [sc.get("id") for sc in scenes]
    others = other_episodes(ep.get("id") or Path(ep_dir).name)[:RECENT]

    # 1. structure
    hook = ed.get("hook")
    if hook not in HOOKS:
        problems.append(f"no hook type: add \"editorial\": {{\"hook\": one of {sorted(HOOKS)}}}")
    else:
        seen = hook_kind(ep)
        if hook in ("question", "number", "scene") and hook not in seen:
            problems.append(f"hook is declared \"{hook}\" but the first scene does not do that "
                            f"({'a question needs ؟' if hook == 'question' else 'a number needs a figure' if hook == 'number' else 'a scene hook opens on a drawn scene or photo'})")
        recent_hooks = [(o.get("editorial") or {}).get("hook") for _, o in others[:2]]
        if recent_hooks and all(h == hook for h in recent_hooks) and len(recent_hooks) == 2:
            problems.append(f"hook \"{hook}\" was used by the last 2 episodes: open differently")
    if ed.get("arc") and ed["arc"] not in ARCS:
        problems.append(f"unknown arc {ed['arc']!r}: one of {sorted(ARCS)}")
    elif not ed.get("arc"):
        notes.append(f"no \"arc\" declared (one of {sorted(ARCS)}): declaring it helps vary the story shape")
    v = views(ep)
    if v and len(others) >= 3 and all(views(o)[:1] == v[:1] and o.get("scenes") for _, o in others[:3]):
        problems.append(f"the last 3 episodes also open on a {v[0]} shot: open on something else")
    if ed.get("arc") and len(others) >= 2 and all((o.get("editorial") or {}).get("arc") == ed["arc"] for _, o in others[:2]):
        problems.append(f"arc \"{ed['arc']}\" was used by the last 2 episodes: tell this one another way")
    for oid, o in others:
        r = difflib.SequenceMatcher(None, v, views(o)).ratio()
        if r >= 0.85 and len(v) >= 6:
            problems.append(f"shot order {'-'.join(x[0] for x in v)} is {r:.0%} the same as '{oid}' ({'-'.join(x[0] for x in views(o))}): reorder or change shots")

    # 2. angle
    ang = ed.get("angle") or {}
    if ang.get("type") not in ANGLES:
        problems.append(f"no angle of our own: add \"editorial\": {{\"angle\": {{\"type\": one of {sorted(ANGLES)}, \"scene\": <id>, \"note\": ...}}}}")
    elif ang.get("scene") not in ids:
        problems.append(f"angle scene {ang.get('scene')!r} is not a scene of this episode")
    elif ang.get("scene") == ids[0]:
        problems.append("the angle sits in the hook: give it its own scene later in the story")
    else:
        text = say(scenes[ids.index(ang["scene"])])
        if ang["type"] == "egypt" and not any(w in text for w in EGYPT_WORDS):
            problems.append(f"angle is \"egypt\" but scene '{ang['scene']}' never names Egypt or an Egyptian place")
        if ang["type"] == "viewer_question" and not re.search(r"[؟?]", caption(scenes[ids.index(ang['scene'])])):
            problems.append(f"angle is \"viewer_question\" but scene '{ang['scene']}' asks nothing")
        if len(norm(text)) < 8:
            problems.append(f"angle scene '{ang['scene']}' is too short to say anything ({len(norm(text))} words)")

    # 3. sources
    src = ep.get("sources", [])
    doms = [domain(s.get("url", "")) for s in src]
    if len(src) < 3:
        problems.append(f"{len(src)} source(s): use at least 3")
    if len(set(doms)) < 2:
        problems.append("all sources are from one site: confirm the facts in at least one more")
    elif doms and doms.count("wikipedia") > len(doms) / 2:
        problems.append(f"{doms.count('wikipedia')} of {len(doms)} sources are Wikipedia: back the facts with other sources too")
    if fetch_sources:
        mine = grams(norm(script(ep)), 4)
        for s in src:
            u = s.get("url", "")
            if not re.search(r"(^|//)ar\.|/ar/|arabic", u):
                continue
            try:
                txt = subprocess.run(["curl", "-sL", "-m", "40", "-A", "Mozilla/5.0 (compatible; shorts-pipeline/1.0)", u],
                                     capture_output=True, text=True).stdout
                txt = re.sub(r"<[^>]+>", " ", txt)
                share = len(mine & grams(norm(txt), 4)) / max(1, len(mine))
                (problems if share > 0.15 else notes).append(f"{share:.0%} of the script's 4-word runs also appear in {u}"
                                                             + (": rewrite it in our own words" if share > 0.15 else ""))
            except Exception as e:  # network trouble is not a verdict on the script
                notes.append(f"could not read {u} ({e})")

    # 4. similarity with recent episodes
    mine = grams(norm(script(ep)))
    end = last_sentence(ep)
    shape = title_shape((ep.get("youtube") or {}).get("title", ""))
    same_shape, same_cta, my_cta = 0, 0, cta(ep)
    for oid, o in others:
        if my_cta and my_cta == cta(o):
            same_cta += 1
        j = jaccard(mine, grams(norm(script(o))))
        if j >= 0.12:
            problems.append(f"wording is {j:.0%} the same as '{oid}' (3-word runs): rewrite")
        if end and end == last_sentence(o):
            problems.append(f"the closing line is the same as '{oid}': end in this episode's own words")
        if shape and shape == title_shape((o.get("youtube") or {}).get("title", "")):
            same_shape += 1
    if same_cta >= 3:
        problems.append(f"the follow call is word for word the same as in {same_cta} recent episodes: keep the idea, vary the words "
                        "(e.g. tie it to the next topic)")
    if same_shape >= 2:
        problems.append(f"the title has the same shape (\"{shape}\") as {same_shape} recent episodes: phrase it another way")

    # quality
    words = sum(len(norm(say(sc))) for sc in scenes)
    if not 60 <= words <= 155:
        problems.append(f"script is {words} words: aim for 65-88 (30-40 s)")
    if not 5 <= len(scenes) <= 10:
        problems.append(f"{len(scenes)} scenes: use 5-7")
    if len(set(v)) < 3:
        problems.append(f"only {len(set(v))} kind(s) of shot ({', '.join(sorted(set(v)))}): mix maps, drawn scenes and photos")
    if not any(x in ("scene", "photo") for x in v):
        problems.append("no drawn scene or real photo: show people, a place or an event, not only maps")
    for sc in scenes:
        if len(norm(say(sc))) < 4:
            problems.append(f"scene '{sc.get('id')}' says almost nothing")
    if others:
        notes.append(f"compared with {len(others)} recent episode(s): {', '.join(oid for oid, _ in others)}")

    if ed.get("override") and problems:
        notes.extend(f"overridden ({ed['override']}): {p}" for p in problems)
        problems = []
    return problems, notes


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__)
    ep_dir = Path(args[0])
    ep = json.loads((ep_dir / "episode.json").read_text())
    problems, notes = check(ep_dir, ep, fetch_sources="--sources" in sys.argv)
    print(f"{ep.get('id')}: originality")
    for n in notes:
        print(f"  note: {n}")
    for p in problems:
        print(f"  PROBLEM: {p}")
    print("  original enough" if not problems else f"  {len(problems)} problem(s): fix them before voicing")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
