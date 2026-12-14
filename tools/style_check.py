#!/usr/bin/env python3
"""Look-and-pace rules for new episodes (channel feedback of December 2026: ~40% swiped away in the first seconds,
average view ~35 s of 50-55 s episodes, terrain shots that explained nothing).

  1. opening: the first frame is the strongest image of the story (a photo, a drawn scene or a map, not the slow globe
     dive) with a big "headline" on screen from frame 0
  2. length: 30-40 seconds (about 60-92 spoken words, 5-7 scenes); no summary "title" card at the end
  3. terrain (globe) scenes are never bare: each carries coloured borders, a route or arrow, flags or a photo, and
     at least two explanatory elements; otherwise use a drawn map
  4. motion: every scene moves (camera keys on maps and drawn scenes, a Ken Burns move on photos), has at least two
     elements, and is short (at most ~16 words)
  5. thumbnail: youtube.thumbnail_at falls on the opening headline frame (first second)
  6. series: "series": {"number": N, "next": "<teaser for the next episode>"}; no generic follow line at the end

Run by shorts.py check / make (skipped with --legacy for episodes made before these rules).
"""
import re

OVERLAY = {"component", "highlight", "route", "arrow", "flags", "photo", "label", "stat", "counter", "tag", "year", "pie"}
EXPLAIN = {"highlight", "route", "arrow", "flags", "photo"}
GENERIC_FOLLOW = re.compile(r"تابعنا\s+عشان\s+حكايات\s+(أكتر|اكتر)")


def _words(sc):
    s = sc.get("say") or {}
    t = s.get("egy") or next(iter(s.values()), "") if isinstance(s, dict) else str(s)
    return len(re.findall(r"[\w؀-ۿ]+", t))


def _caption(sc):
    c = sc.get("caption") or sc.get("say") or {}
    return c.get("egy") or next(iter(c.values()), "") if isinstance(c, dict) else str(c)


def _moves(keys, fields):
    if not keys or len(keys) < 2:
        return False
    return any(keys[0].get(f) != keys[-1].get(f) for f in fields)


def check(ep):
    problems = []
    scenes = ep.get("scenes", [])
    if not scenes:
        return ["no scenes"]
    hook, last = scenes[0], scenes[-1]

    # 1. opening
    if hook.get("view") == "globe":
        problems.append("style: the opening is the slow globe dive; open on the strongest image (photo, drawn scene or map) and go to the globe later")
    heads = [e for e in hook.get("elements", []) if e.get("type") == "headline"]
    if not heads:
        problems.append("style: the opening needs a big headline on screen from frame 0: {\"type\": \"headline\", \"text\": ...}")
    elif any(e.get("in") for e in heads):
        problems.append("style: the opening headline must be there from frame 0 (no \"in\")")

    # 2. length
    words = sum(_words(sc) for sc in scenes)
    if not 60 <= words <= 92:
        problems.append(f"style: {words} spoken words; aim for 65-88 (30-40 seconds)")
    if not 5 <= len(scenes) <= 7:
        problems.append(f"style: {len(scenes)} scenes; use 5-7")
    if any(e.get("type") == "title" for e in last.get("elements", [])):
        problems.append("style: drop the summary title card at the end; close on the story and the next-episode teaser")
    if (ep.get("target_seconds") or 36) > 40:
        problems.append(f"style: target_seconds is {ep.get('target_seconds')}; make it 30-40")

    # 3. terrain never bare / 4. motion
    for sc in scenes:
        sid, els, v = sc.get("id", "?"), sc.get("elements", []), sc.get("view")
        types = [e.get("type") for e in els]
        if v == "globe":
            if not EXPLAIN & set(types):
                problems.append(f"style: globe scene '{sid}' shows bare terrain: add coloured borders (highlight), a route or arrow, flags or a photo, or use a drawn map")
            if sum(t in OVERLAY for t in types) < 2:
                problems.append(f"style: globe scene '{sid}' needs at least two explanatory elements on the terrain (now {sum(t in OVERLAY for t in types)})")
        elif v == "map":
            if not _moves(sc.get("camera"), ("center", "width")):
                problems.append(f"style: map scene '{sid}' holds still: give it camera keys that move")
        elif v == "scene":
            ill = next((e for e in els if e.get("type") == "illus"), {})
            if not _moves(ill.get("camera"), ("x", "y", "z")):
                problems.append(f"style: drawn scene '{sid}' holds still: give its illus camera keys that move")
        elif v == "photo":
            ph = next((e for e in els if e.get("type") == "photo"), {})
            if not ph.get("to") and not ph.get("from"):
                problems.append(f"style: photo scene '{sid}' needs a Ken Burns move (from/to)")
        if len(els) < 2:
            problems.append(f"style: scene '{sid}' has {len(els)} element(s); put at least two graphics in every scene")
        if _words(sc) > 16:
            problems.append(f"style: scene '{sid}' has {_words(sc)} words; keep scenes short (at most 16) so the picture keeps changing")

    # 5. thumbnail
    at = (ep.get("youtube") or {}).get("thumbnail_at", 0.4)
    if at > 1.0:
        problems.append(f"style: thumbnail_at is {at}s; the thumbnail is the opening headline frame (first second)")

    # 6. series
    series = ep.get("series") or {}
    if not isinstance(series.get("number"), int):
        problems.append("style: number the episode: \"series\": {\"number\": N, ...}")
    if not series.get("next"):
        problems.append("style: add the teaser for the next episode: \"series\": {\"next\": \"...\"}")
    if GENERIC_FOLLOW.search(_caption(last)):
        problems.append("style: the last line is the generic follow call; end on the teaser for the next episode")
    return problems
