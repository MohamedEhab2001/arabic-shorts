# Arabic animated-maps Shorts pipeline

Vertical 1080×1920, 30 fps, ~54 s YouTube Shorts about geography and history. Animated maps,
flags, icons and illustrated history scenes, with Egyptian Arabic or MSA narration.
Soundtrack: the voice, a quiet music bed generated in code that ducks under the voice, a whoosh on scene changes,
a pop when a card appears and ticks while a counter runs. `--no-music` drops the music, `--no-sfx` the effects.
Captions light up word by word with the voice (`--no-word-sync` for plain lines).

## External projects

[Optional performance calibration](docs/PERFORMANCE.md) is available for compatible extensions.

See [project setup](docs/PROJECTS.md) for separate channel workspaces and
[actor authoring](docs/ACTORS.md) for character rigs and diagnostics.

## Local customization and distribution

Use `python3 shorts.py extension create character cube-eye` and
`python3 shorts.py extension preview cube-eye` in a working copy.
See [the extension SDK](docs/EXTENSIONS.md) for discovery, validation,
backup and rollback. Run `python3 shorts.py product export` for a ZIP
built from an explicit list of source files. Review changes to these files
before distributing. See [customer setup](docs/PRODUCT.md).

## First run

Run `python3 shorts.py` to choose Light (local artwork) or Advanced (optional external images), or use `python3 shorts.py start --questions`
for an agent. See [channel planning, savings and the offline character builder](docs/START.md).

## Channels and render styles

Run `python3 shorts.py channel options` for presenters and styles. See the
[identity and media guide](docs/CHANNELS.md#identity-and-media) for local artwork, automatic brand logos and flags.

Begin with `python3 shorts.py onboard begin studio`. New channels need seven decisions before a pilot and pilot approval before production. See the
[component registry and offline starter](docs/COMPONENTS.md) for JSON examples.

Existing episodes default to `channels/map-and-story/channel.json`. For an offline
Canvas example, run `python3 shorts.py make channels/demo/examples/intro --placeholder`.
See [Channel and style authoring](docs/CHANNELS.md) for settings, custom layers,
publishing isolation and the browser API.

## One command: a topic in, a finished Short out

In a Claude Code session on this repo, type:

```
/new-episode <topic>          e.g.  /new-episode مضيق هرمز
```

The skill (`.claude/skills/new-episode/SKILL.md`) does the whole episode: it checks every date and number
against sources, writes the Egyptian-Arabic script, plans each shot (flat map or drawn scene), adds any
missing character, set, prop or flag to the library, renders, reviews the frames, and hands you the video, title,
description and thumbnail to approve. Nothing is uploaded and nothing is merged into main without you.

Underneath, two commands do the mechanical part:

```bash
python3 shorts.py check episodes/<id> [--fix]   # shot plan, missing assets (--fix adds flags), sources, title
python3 shorts.py make episodes/<id>            # check, voice, render, subtitles and publishing files
```

`make` writes to `out/<id>/`: `<id>_egy.mp4`, `.srt`, `.description.txt` (sources and credits), `.youtube.json`
(title, description, tags) and `.thumbnail.png`. Use `episodes/gibraltar` as a starting point for a new episode.
With Gemini, `make` voices a script in one request and checks the cuts by transcribing each clip
with `GEMINI_CHECK_MODEL` (default `gemini-3.5-flash-lite`). A failed match can require more TTS calls.
If transcription is unavailable, the run prints a warning and uses pause estimates. The next run retries
verification. Only fully checked cuts are cached. Earlier cut caches are ignored, while cached audio remains usable.

## Egyptian voice

Egyptian Arabic defaults to ElevenLabs **Hammam - Calm and Expressive**. Set
`ELEVENLABS_API_KEY` and add the voice to your account or set `ELEVENLABS_HAMMAM_VOICE_ID`.
Each new scene uses API credits. The engine caches original audio under `cache/elevenlabs/`
by text, voice and model (`ELEVENLABS_MODEL` defaults to `eleven_v3`).
FFmpeg applies 1.20× once, without further adjustment to fit the target duration.
MSA defaults to Gemini. Use `--provider gemini` for Egyptian Gemini narration.
Explicit Gemini model or batching flags also select Gemini.

To reuse an approved recording, supply the final audio and one start time per scene
in seconds. This skips synthesis, trimming, speed changes and extra pauses.

```bash
# Saved timing matches this exact recording by SHA-256.
python3 shorts.py make episodes/red-sea --variant egy --narration RedSea-v3-Hammam.mp3
# Other recordings need explicit scene starts.
python3 shorts.py make episodes/panama-locks --variant egy \
  --narration Panama-Adeeb-1.20x.mp3 --scene-starts 0 3.344 8.935 14.067 18.930 23.540 28.550
```

## Run

```bash
python3 -m pip install -r requirements.txt
npm ci
npx playwright install chromium --only-shell    # alternatively set CHROMIUM_PATH to a local Chromium executable
# Install FFmpeg (including ffprobe) on PATH. Node 22 and Python 3.12 are used for testing.
python3 shorts.py voices         # list the Gemini TTS models your key can use
python3 shorts.py build episodes/suez                  # both variants -> out/suez/suez_egy.mp4, suez_msa.mp4 (+ .srt)
python3 shorts.py build episodes/suez --variant egy    # one variant
python3 shorts.py stills episodes/suez --variant msa --at 2,10,20   # preview PNGs only
python3 shorts.py build episodes/suez --placeholder    # silent voice, estimated timing, no API calls
python3 shorts.py build episodes/suez --variant egy --motion-blur 3   # light motion blur (renders 3x slower)
python3 shorts.py make episodes/misr --placeholder --fps 2 --workers 2
python3 shorts.py publish episodes/misr --placeholder
```

Use `--workers 1` (default) through `--workers 4` for video capture. Each page needs its own map and
scene assets. Start with two pages and measure elapsed time on your machine. Frames are encoded in
timeline order. The speedup depends on available CPU, GPU and memory.

`--placeholder` keeps its own work folder, MP4, captions, description, thumbnail and upload manifest.
The output files end in `_placeholder` before the extension. Stills use a separate working timeline
and leave the previous video timeline intact. A standalone `publish` needs the previous MP4 and SRT.

For an offline regression run, use `npm test` and `npm run test:render`. The latter exercises Chromium,
Canvas 2D, the audio mix and FFmpeg with a synthetic voice track. Neither command uses a Gemini key.

The editable `episodes/misr` is reconstructed from the archived `media/misr-name` render, subtitles
and metadata at `8b4f51e`. It has new scene geometry, timing and some revised wording.
Existing media branches keep their original exports.

The Gemini key comes from `GEMINI_API_KEY` (the misspelled `GEMENEI_API_KEY` also works). It is sent only in
the `x-goog-api-key` header. It never goes in a URL or a log, and it is never written to disk. Set
`GEMINI_TTS_MODEL` or pass `--model` to change the model (default `gemini-2.5-flash-preview-tts`).
TTS audio is cached in `cache/tts/` by model, voice, style and text. To override the episode setting,
use `--per-scene-tts` or `--batch-tts` with `make`, `build` or `stills`.

## Episode-specific animation

Create an `animation.mjs` next to `episode.json`. Each named function returns an SVG fragment in the
1080 × 1920 viewport. For example, a marker tracking a point on a flat map could use

```js
export function marker({project, props, progress}) {
  const [x, y] = project(props.at);
  return `<circle cx="${x}" cy="${y}" r="${12+16*progress}" fill="#ffe170"/>`;
}
```

Add `{"type":"custom","name":"marker","props":{"at":[-79.92,9.19]},"in":0.2}` to the map's elements.
Custom layers share the illustration layer, in array order, above geographic paths and below text.
For a complete animated background use `"view":"custom"` with a full-screen custom element.
[Panama](episodes/panama-locks/animation.mjs) uses both a cutaway and a transparent ship on the Suez set.

- Use a single self-contained module with each `export function name(...)` declaration on its own line.
  Treat the file and timeline as trusted code. The module runs in Chromium and is embedded in the
  render timeline so a later thumbnail uses the same version.
- The callback gets `progress` (0–1), `seconds` since the element appeared, element `duration`,
  absolute `time`, `sceneId`, `width`, `height`, `props`, `project` and `ease` helpers.
  Use the supplied clock. Workers, stills and motion blur may sample frames out of order.
  Avoid timers, state from earlier frames, random numbers and asynchronous drawing.
- `check` checks syntax and declarations. Use `stills` to exercise the actual rendering code.

## Optional local narration

For a local voice, install Piper separately and supply a model
and its matching `.onnx.json` alongside it. The Panama example uses the Arabic Kareem medium voice.

```bash
python3 -m pip install piper-tts==1.9.1
python3 shorts.py make episodes/panama-locks --variant msa --piper-model /path/to/ar_JO-kareem-medium.onnx --workers 3
```

Piper synthesizes each scene locally, skips Gemini and stores recordings in `cache/piper/`.
Changing the text, model, config or variant's `piper_length_scale` invalidates the corresponding cache.
Lower length scales shorten the narration. A model's accent comes from its voice.
Review the selected model's terms and pronunciation before publishing. Keep model weights outside Git.

## Timing and camera controls

Automatic highlighting estimates word boundaries from speech and pauses. To use measured timings, add
`"word_times": {"egy": [[0.04, 0.38], [0.42, 0.93]]}` to a two-word scene. Supply one pair per
whitespace-separated caption token in seconds from the start of the trimmed voice clip, before speed
adjustment. The renderer scales the timestamps to the final clip duration. Update these times if the voice changes.

Map shots support a `transition` duration in seconds (zero for a cut) and an `ease` on the destination
camera key, e.g. `"ease": "sine.inOut"`. The first shot opens directly on its own camera.
Episode-level `drift`, `showCaptions` and `bloom` settings pass through to the renderer.
For an illustrated Egyptian court use `"set": "nile_court"` with an optional
`"set_opts": {"exterior": true}`. See the two examples and linen costumes in `episodes/misr`.

## How it works

1. `episodes/<id>/episode.json`: the scenes. Each scene has the narration (`say`) for each variant,
   on-screen captions (`caption`, with numbers written as digits), a `camera` path and timed `elements`.
2. Hammam uses the fixed tempo above. Gemini TTS voices each scene or cuts batch narration into scenes. Silence is trimmed,
   speech levels are matched within a 4 dB gain limit per scene, and if
   the total runs past `target_seconds`, the voice is sped up (at most ×1.18) to fit.
3. Scene lengths follow the audio. Element times are *fractions of their scene* (`in`, `out`, `draw`),
   so one visual spec fits both voices.
4. `styles/animated-maps/render.html` draws any frame at time `t` (map on canvas, overlays in SVG/HTML).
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
| `photo` | `id` in `assets/photos/index.json`, `fit` (card or cover), optional `from` and `to` crop settings |
| `pie` | `value`, `flag`, `to_flag`, `transfer` |
| `illus` | `name`: `dig`, `opening`, `shares`, `speech`, `stuck`, or `stage` (built from the element's `set`, `actors`, `crowd`). Old stick-figure versions: `dig_v1`, `opening_v1`, `speech_v1`. See [docs/CHARACTERS.md](docs/CHARACTERS.md) |

Camera keyframes: `{"t": 0..1, "center": [lon, lat], "width": degrees of longitude visible}`.

Archived globe shots use 2D map pans and zooms. New episodes should use map camera keys.
Keep content between y≈220 and y≈1250. Captions sit at y≈1360, and the Shorts UI covers the bottom
and the right edge.

## Assets and licences
- Map data: Natural Earth (public domain). Fonts: Cairo, Lalezar, Reem Kufi (SIL OFL).
- Flags: lipis/flag-icons (MIT). Ship icon: Noto Color Emoji (OFL).
- Characters, props and scene sets (`engine/characters.js`, `cast.js`, `sets.js`): drawn in code in this repo, no third-party artwork.
- Music and sound effects: synthesised in `shorts.py` (no samples), nothing to credit.

## Characters

History scenes use drawn characters, not stick figures: a reusable library of period people (19th-century fellahin, engineers,
officials, 1950s crowds...) with poses like digging, carrying, pointing, handing over, cheering and giving a speech.
How a script's needs become characters, and how to add new ones: [docs/CHARACTERS.md](docs/CHARACTERS.md).
Motion (easing, breathing, blinking, clothes follow-through, lip sync, parallax depth, motion blur): [docs/MOTION.md](docs/MOTION.md).
Quick silent preview without a browser: `node tools/preview-scenes.js plan.json out.mp4` (needs `rsvg-convert` and ffmpeg).

### Illustrated city maps

Use the Cairo episode as the default visual reference for new city-origin stories. Start
close on a recognizable place, pull back to reveal the second location, and time the
route and the labels to the narration. Keep captions and the compass clear of town names.
Use real coordinates for geographic comparisons. Mark schematic reconstructions in the
description and verify historical locations against sources.

Every custom layer receives the shared SVG kit as `atlas`. For example:

```js
export function settlement({atlas, project, props}) {
  const [x, y] = project(props.at);
  return atlas.town(x, y, {fortified:true, scale:0.7}) + atlas.compass();
}
```

Use `atlas.camera(svg, {center, anchor, zoom})` to move a full illustration in 1080×1920
coordinates. Place labels outside the camera group to keep their type size constant.
The kit includes `palms(x,y,scale)`, `boat(x,y,time,scale)`, and `house(x,y,scale,seed)`.
The architecture and `nileValley(time)` backdrop depict medieval Egypt. Adapt the art
to the place and era.

When identification depends on a real landmark, prefer a verified photograph. Record source, license and required credits for
each external asset, and review the framing at mobile size.

## Social Publisher

Run `python3 shorts.py distribute episodes/ecuador` after rendering to check the MP4 and prepare
Facebook, Instagram and TikTok copy under `out/ecuador/`. This command alone never uploads.
See [the publishing guide](docs/PUBLISHER.md) for alternate cuts, account configuration,
review hashes, submitting to one platform and recording browser posts.

## Usage reports

Builds and previews automatically record speech characters, audio cache
reuse and Gemini token counts. See [paired authoring comparisons](docs/USAGE.md)
to measure token savings against an independent run.

## Optional storytelling presets

Run `python3 shorts.py suggest --script episodes/ecuador/episode.json` for a small offline
proposal. See [Storytelling](docs/STORYTELLING.md) for hooks, cuts, thumbnail layouts,
timing diagnostics and measured authoring savings.

- For optional map looks, camera moves and word-triggered entrances, run `python3 shorts.py maps capabilities`. See [channel authoring](docs/CHANNELS.md#optional-map-assets).

### Offline satellite and terrain layers

Run `python3 styles/animated-maps/fetch_map.py morocco -2600000 1800000 1000000 6600000` once with network access. Paste the printed fields into a map scene. For example, use a camera centred on [-7.4,32.1] with width 16 and transition 0. The NASA GIBS Blue Marble mosaic includes shaded relief and bathymetry. It is not current imagery. Keep the credit with the video.

For terrain, set `mapLook` to `terrain` and supply your own shaded relief raster. Both modes require `mapRaster` with file (a local jpg, png or webp basename under assets/geo), bbox ([west,south,east,north] in EPSG:3857 metres) and credit. Images are automatically positioned in Mercator space. Include room for the full portrait viewport, camera transitions and drift. Rendering rejects uncovered frames. Local rasters must travel separately from the clean product archive.

### Optional Whisper timing

With openai-whisper installed, run `python3 -m tools.whisper_words episode.json SCENE_ID egy trimmed.wav` on one trimmed scene before speed changes. The first run may download model weights. Review the printed word_times and merge the variant into that scene. A caption mismatch stops export. Existing caption timing and onWord logic then consume the measured pairs.
