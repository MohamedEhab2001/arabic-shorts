---
name: new-episode
description: Make a finished Arabic geography/history YouTube Short from a topic, in one go — fact-checked Egyptian-Arabic script, a shot plan that decides what is 3D globe, flat map or drawn scene, every character and asset the story needs added to the library, voice, render, subtitles, title, description and thumbnail. Use when asked for a new episode or Short on a topic ("/new-episode Strait of Hormuz", "اعمل حلقة عن ...").
---

# /new-episode <topic>

The goal: the user gives a topic, and gets back a finished video to approve. Do every step below without asking,
except where a step says to stop. Never upload anything, never merge into main: the user approves both.

Work on a branch: `git checkout -b episode/<id> origin/main` (id: short latin slug, e.g. `hormuz`).

## 1. Facts first

Research the topic before writing a line (WebSearch; WebFetch where a page must be read). For **every** date,
number, name and "first/only/biggest" claim the script will make, find a reliable source that states it:
encyclopaedias (Britannica, Wikipedia with its citations), official or academic pages. When sources disagree, use
the figure the better sources give, soften it ("حوالي"), or drop the claim. Never keep a claim you could not confirm.
Legends stay out, or are told as legends.

Record each claim with its URL in the episode's `"sources"`. `shorts.py check` refuses an episode without them.

## 2. Script (Egyptian Arabic)

- 7–9 scenes, about 110–140 words in all: that reads in about 54 s. One idea per scene.
- Scene 1 is the hook (a surprising number or question). The last scene ends with "تابعنا عشان حكايات أكتر".
- `say`: what the voice reads. Write numbers as words, the way an Egyptian says them ("سبعمية وحداشر").
- `caption`: what is on screen. Same words, numbers as digits ("711"), Arabic punctuation.
- Natural Cairene colloquial, short sentences, no Modern Standard Arabic unless the user asks for it.

## 3. Shot plan: decide what is 3D

Every scene gets `"view"`, and `check` refuses a scene without one:

| view | use it for | camera |
|---|---|---|
| `"globe"` (3D, docs/GLOBE.md) | **where on Earth**: the opening dive from space (`fly_to`), a journey or comparison between distant places over the curve of the Earth (`hop`), a landmark whose relief matters — mountains, straits, coasts, deltas (`orbit`) | `fly_to` / `hop` / `orbit` / `camera` |
| `"map"` (flat) | borders, countries to highlight, routes and arrows, before/after, anything with several labels | `camera` keys |
| `"scene"` (drawn) | people and events: a battle, a speech, a crossing, workers, a ceremony | an `illus` element (`stage` or a scene in engine/illus.js) |

Rules of thumb: open with a globe `fly_to` when the place is the subject; use at most 3 globe scenes (they cost
render time); don't put many labels on the globe; every drawn scene needs real period detail.
List the regions the globe gets close to under `"terrain"` (bbox `[lon0, lon1, lat0, lat1]`): one wide (≈15°),
one medium (≈4°) and, for an `orbit`, one close (≈1°). They are built from free elevation data on the first render.

## 4. Write the episode

`episodes/<id>/episode.json`. Copy the structure of `episodes/gibraltar/episode.json` (it uses every field):
`id`, `title`, `target_seconds: 54`, `tts: "batch"`, `youtube` (title ≤ 100 characters with `#shorts`,
description, tags, `thumbnail_at` = seconds of a frame with a strong card), `sources`, `terrain`, `paths`,
`variants.egy` (voice `Orus`, the Egyptian style text), `scenes`.
Layout: keep cards and labels between y≈220 and y≈1250; captions sit at y≈1360; year card at y 290, tags/flags at
470–600. Pins: `[lon, lat]` of the real place — look them up, don't guess.

## 5. Check the library, and add what is missing

```bash
python3 shorts.py check episodes/<id> --fix
```

It prints the shot plan and every missing asset. `--fix` adds missing flags itself (flag-icons, MIT).
Everything else is drawn in code, in the library's style, and committed so later episodes reuse it:

- **character** → `engine/cast.js`, named `<role>_<period>`, period-correct clothes, generic type, never a likeness
  (docs/CHARACTERS.md lists the head wear, outfits and face options)
- **head wear / outfit** → `headwear()` / the outfit code in `engine/characters.js`
- **pose / prop** → `POSES` / `PROPS` in `engine/characters.js`
- **set (backdrop)** → `engine/sets.js`; a drawn scene with set + actors + crowd needs no new code (`stage`)
- **country** not in the map data → use a `pin` instead of a highlight
- **route** → the episode's `"paths"` (or `engine/paths.js` if other episodes will want it)

Then look at the drawings before spending the voice quota:

```bash
python3 shorts.py stills episodes/<id> --placeholder --at 2,8,14,...   # silent timing, no API calls
node tools/cast-sheet.js docs/cast-sheet.svg                            # all characters on one sheet
```

Read the PNGs in `out/<id>/stills_egy/`. Fix overlaps, wrong places and anything that reads badly. Run `check`
again until it says `ready`. Commit the new assets and the episode on the branch.

## 6. Make

```bash
python3 shorts.py make episodes/<id>
```

It checks again, voices the whole script in **one** TTS request (the free tier allows only a few a day), cuts it
into scenes, checks every cut by transcription (a Gemini text model, outside the TTS quota) and moves wrong cuts,
renders, mixes, and writes to `out/<id>/`: `<id>_egy.mp4`, `.srt`, `.description.txt` (sources + credits),
`.youtube.json` (title, description, tags) and `.thumbnail.png`. Re-renders cost no API calls (cache/).
If Gemini rejects the TTS model or voice, read the error and pass another model with `--model`.
Never print or log the key.

## 7. Review, then hand over

- Frames from every scene (`ffmpeg ... -vf fps=0.4,tile`): pins on the right places, nothing under the cards or
  captions, the 3D shots land where they should, the drawn scene reads.
- The `make` output: a cut "still in doubt" means the voice and captions around it may be off; look at it.
- The thumbnail (`out/<id>/<id>_egy.thumbnail.png`): the frame at `youtube.thumbnail_at` seconds of the real
  voice. If it misses the strong card, change `thumbnail_at` and run `python3 shorts.py publish episodes/<id>`
  (no re-render).
- Send the user the video, the title and description, the branch name and what you could not check.
  Stop there: the user approves the upload and the merge.

Limits to keep in mind: the free Gemini TTS quota (a few requests a day; `make` uses one per episode plus any scene
it has to re-voice), render time (~4–5 min for 54 s with globe scenes), and only code-drawn or open-licence media
(no paid services, no AI-generated images or video).
