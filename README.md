# Arabic animated-maps Shorts pipeline

Vertical 1080×1920, 30 fps, ~54 s YouTube Shorts about geography and history. Animated maps,
flags, icons and illustrated history scenes, voiced by Gemini TTS in Egyptian Arabic or MSA.
Soundtrack: the voice, a quiet music bed generated in code that ducks under the voice, a whoosh on scene changes,
a pop when a card appears and ticks while a counter runs. `--no-music` drops the music, `--no-sfx` the effects.
Captions light up word by word with the voice (`--no-word-sync` for plain lines).

## One command: a topic in, a finished Short out

In a Claude Code session on this repo, type:

```
/new-episode <topic>          e.g.  /new-episode مضيق هرمز
```

The skill (`.claude/skills/new-episode/SKILL.md`) does the whole episode: it checks every date and number
against sources, writes the Egyptian-Arabic script, plans each shot (3D globe, flat map or drawn scene), adds any
missing character, set, prop or flag to the library, renders, reviews the frames, and hands you the video, title,
description and thumbnail to approve. Nothing is uploaded and nothing is merged into main without you.

Underneath, two commands do the mechanical part:

```bash
python3 shorts.py check episodes/<id> [--fix]   # shot plan, missing assets (--fix adds flags), sources, title
python3 shorts.py make episodes/<id>            # check, voice (one TTS request), render, subtitles, publishing files
```

`make` writes to `out/<id>/`: `<id>_egy.mp4`, `.srt`, `.description.txt` (sources and credits), `.youtube.json`
(title, description, tags) and `.thumbnail.png`. The episode `episodes/gibraltar` is the reference: it uses every
field. To save the free TTS quota, `make` voices the whole script in one request and cuts it into scenes at its
pauses; each cut is checked by transcribing the clips with a Gemini text model (`GEMINI_CHECK_MODEL`, default
`gemini-3.5-flash-lite`, outside the TTS quota), and a wrong cut is moved to the right pause. A scene that still
does not match is voiced on its own. The checked cuts are cached, so a re-render costs no API calls.

## Run

```bash
npm install                      # d3-geo, three, flag-icons; Playwright + Chromium + ffmpeg must already be on the machine
python3 shorts.py voices         # list the Gemini TTS models your key can use
python3 shorts.py build episodes/suez                  # both variants -> out/suez/suez_egy.mp4, suez_msa.mp4 (+ .srt)
python3 shorts.py build episodes/suez --variant egy    # one variant
python3 shorts.py stills episodes/suez --variant msa --at 2,10,20   # preview PNGs only
python3 shorts.py build episodes/suez --placeholder    # silent voice, estimated timing, no API calls
python3 shorts.py build episodes/suez --variant egy --motion-blur 3   # light motion blur (renders 3x slower)
```

The key comes from `GEMINI_API_KEY` (the misspelled `GEMENEI_API_KEY` also works). It is sent only in
the `x-goog-api-key` header. It never goes in a URL or a log, and it is never written to disk. Set
`GEMINI_TTS_MODEL` or pass `--model` to change the model (default `gemini-2.5-flash-preview-tts`).
TTS results are cached in `cache/tts/`, keyed by model, voice, style and text, so a re-render costs
no API calls.

## How it works

1. `episodes/<id>/episode.json`: the scenes. Each scene has the narration (`say`) for each variant,
   on-screen captions (`caption`, with numbers written as digits), a `camera` path and timed `elements`.
2. Gemini TTS voices each scene (`build`), or the whole script in one request cut back into scenes (`make`,
   `"tts": "batch"`), so the visuals stay in sync. Silence is trimmed, and if
   the total runs past `target_seconds`, the voice is sped up (at most ×1.18) to fit.
3. Scene lengths follow the audio. Element times are *fractions of their scene* (`in`, `out`, `draw`),
   so one visual spec fits both voices.
4. `engine/render.html` draws any frame at time `t` (map on canvas, overlays in SVG/HTML).
   `engine/capture.js` screenshots every frame with Playwright and pipes them to ffmpeg.
5. Word timing: each scene's speech runs come from its quiet stretches; phrase breaks (punctuation) are matched
   to the nearest pauses and words share the speech time by the letters actually spoken (a number written "133"
   takes the length of "مية تلاتة وتلاتين"). An estimate from the audio, not speech recognition.
6. The voice, whooshes, pops and counter ticks are mixed; the procedural music bed is ducked under the voice with
   ffmpeg `sidechaincompress`; the result is normalised to −14 LUFS and muxed. An SRT file and a
   `.description.txt` (title + data credits for the YouTube description) are written too.

## Element types

| type | key fields |
|---|---|
| `highlight` | `iso` (ISO-A3 list), `color` |
| `route` | `path` (name in `engine/paths.js` or episode `paths`), `color`, `width`, `dash`, `glow`, `ship`, `draw` |
| `arrow` | `from`, `to` [lon,lat], `bend`, `flag`, `retreat` |
| `pin` / `label` | `at` [lon,lat], `text`, `side` / `size`, `rotate` |
| `year`, `tag`, `stat`, `counter`, `title`, `follow` | text cards; `pos` [x,y] |
| `flags` | `codes` (files in `assets/flags/`, from lipis/flag-icons) |
| `pie` | `value`, `flag`, `to_flag`, `transfer` |
| `illus` | `name`: `dig`, `opening`, `shares`, `speech`, `stuck`, or `stage` (built from the element's `set`, `actors`, `crowd`). Old stick-figure versions: `dig_v1`, `opening_v1`, `speech_v1`. See [docs/CHARACTERS.md](docs/CHARACTERS.md) |

Camera keyframes: `{"t": 0..1, "center": [lon, lat], "width": degrees of longitude visible}`.

3D globe scenes: add `"view": "globe"` and a `fly_to`, `hop` or `orbit` camera to draw the scene on a 3D Earth
with real relief (the Suez hook does this). See [docs/GLOBE.md](docs/GLOBE.md).
Keep content between y≈220 and y≈1250. Captions sit at y≈1360, and the Shorts UI covers the bottom
and the right edge.

## Assets and licences
- Map data: Natural Earth (public domain). Terrain for the 3D globe: Terrain Tiles on AWS (credits required, see
  [assets/terrain/ATTRIBUTION.md](assets/terrain/ATTRIBUTION.md); `shorts.py build` writes them into a
  `.description.txt` next to each video). Three.js and its post-processing addons (MIT; globe bloom is opt-in). Fonts: Cairo, Lalezar, Reem Kufi (SIL OFL).
- Flags: lipis/flag-icons (MIT). Ship icon: Noto Color Emoji (OFL).
- Characters, props and scene sets (`engine/characters.js`, `cast.js`, `sets.js`): drawn in code in this repo, no third-party artwork.
- Music and sound effects: synthesised in `shorts.py` (no samples), nothing to credit.

## Characters

History scenes use drawn characters, not stick figures: a reusable library of period people (19th-century fellahin, engineers,
officials, 1950s crowds...) with poses like digging, carrying, pointing, handing over, cheering and giving a speech.
How a script's needs become characters, and how to add new ones: [docs/CHARACTERS.md](docs/CHARACTERS.md).
Motion (easing, breathing, blinking, clothes follow-through, lip sync, parallax depth, motion blur): [docs/MOTION.md](docs/MOTION.md).
Quick silent preview without a browser: `node tools/preview-scenes.js plan.json out.mp4` (needs `rsvg-convert` and ffmpeg).
