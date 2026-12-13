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
Use **at least 3 sources from at least 2 different sites**, and not mostly one encyclopaedia: an article that only
re-tells one Wikipedia page is the "reading of others' material" YouTube does not pay for. Read them, close them,
then write the story in our own words.

## 1b. Our angle and our shape (YouTube's inauthentic-content policy)

YouTube does not monetize channels whose videos feel templated or mass-produced, repeat with small changes, or
read out other people's text (support.google.com/youtube/answer/1311392). Every episode must be its own:

- **Angle**: say what the facts mean, not just the facts. One scene (not the hook) carries it:
  `egypt` (how it touches Egypt: a comparison with an Egyptian place, a link to Egyptian history, why it matters
  to us), `comparison` (with something the viewer knows), `conclusion` (what it shows, a lesson, a twist), or
  `viewer_question` (a real question back to the viewer, with the reason to care).
- **Hook**: pick a hook type that differs from the last two episodes: `question`, `number` (a shocking figure),
  `scene` (open on a drawn moment or a photo, not the globe), `mystery`, `contrast`, `myth` (a belief to bust).
- **Arc**: pick the story shape, and don't repeat the last two: `mystery_reveal`, `timeline`, `comparison`,
  `myth_bust`, `countdown`, `journey`, `what_if`. The shot order follows the story, not a fixed pattern; don't
  always open on the globe dive or always end on the globe orbit.
- **Words**: no stock phrases carried from episode to episode. The closing line is this episode's own; the follow
  call can stay but its words change (tie it to the topic or the next one).
- **Title**: its own wording and shape, not "<fact> 😳 <name> #shorts" every time.

Write these choices into the episode:
```json
"editorial": {"hook": "scene", "arc": "mystery_reveal",
              "angle": {"type": "egypt", "scene": "choice", "note": "one line: what our angle adds"}}
```
`python3 tools/originality.py episodes/<id>` (also run by `check` and `make`) compares the episode with the 6 most
recent ones on every branch: hook, arc, opening shot, shot order, wording, closing line, follow call, title shape;
and checks the angle, the sources, the length and the mix of shots. When it reports a problem, **rewrite**; never
voice a weak or look-alike episode. Add `--sources` to also compare the script with any Arabic source page word for
word. A deliberate exception goes into the episode as `"editorial": {"override": "<why>"}` and is reported to the
user. `docs/originality-demo/` has a before/after pair on one topic.

## 1c. The look (checked by tools/style_check.py)

Viewers decide in the first second, and ~40% swiped away early on the old 55 s style. Every new episode:

- **Frame 0 is the strongest picture**, never a slow globe fly-in: the hook scene is a map or a drawn scene with a big `headline` element (no `in`, so it is on screen from frame 0; `\n` breaks lines). The hook may not be a globe.
- **30–40 s**: 60–92 words, 5–7 scenes, at most 16 words a scene, `target_seconds` ≤ 40 (default 36). No summary ("الخلاصة") card, and no `title` element in the last scene.
- **Terrain is never bare**: a globe scene needs a highlight, route, arrow, flags or photo plus at least two overlay elements (labels, stats, counters, tags…). If there is nothing to mark, use a drawn map instead.
- **Always moving**: maps need camera keys that change center/width, drawn scenes an illus camera that moves, photos a from/to. At least 2 elements a scene. The engine adds a short punch-in at each cut.
- **Thumbnail frame**: the opening headline frame is the cover. `thumbnail_at` ≤ 1.0 (default 0.4) so the uploader can pick it in Studio.
- **Series**: `"series": {"number": N, "next": "teaser for the next episode"}`. The pipeline adds the "حكاية رقم N" badge to the first scene and a "الحكاية الجاية" card to the end, and puts both in the description. Don't end with a generic "تابعنا عشان حكايات أكتر".

Episodes made before these rules carry `"look": 1`, which skips the style check (never set it on a new episode). `--legacy` on check/make skips both the originality and style checks for a one-off re-render.

## 2. Script (Egyptian Arabic)

- 7–9 scenes, about 110–140 words in all: that reads in about 54 s. One idea per scene.
- Scene 1 is the hook, of the type chosen in 1b. The last scene closes the story in its own words, then a follow
  call worded for this episode (not the same sentence every time).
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

Rules of thumb: a globe `fly_to` is a strong opening when the place is the subject, but not every time (the check
refuses a fourth episode in a row that opens on the same kind of shot); use at most 3 globe scenes (they cost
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
again until it says `ready` (that includes the originality check). Commit the new assets and the episode on the branch.

## 6. Make

```bash
python3 shorts.py make episodes/<id>
```

It checks again (re-rendering an episode already approved: `--no-originality`), voices the whole script in **one** TTS request (the free tier allows only a few a day), cuts it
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
- Send the user the video, the title and description, the branch name, the episode's angle and hook in one line
  each, any originality override, and what you could not check.
  Stop there: the user approves the upload and the merge.

Limits to keep in mind: the free Gemini TTS quota (a few requests a day; `make` uses one per episode plus any scene
it has to re-voice), render time (~4–5 min for 54 s with globe scenes), and only code-drawn or open-licence media
(no paid services, no AI-generated images or video).
