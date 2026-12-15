# Storytelling presets

All commands run locally. They do not publish, write scripts, call a model or approve a
channel. Omit the episode's `storytelling` key to keep its current render.

```sh
python3 shorts.py suggest --script PATH/episode.json
python3 shorts.py hooks list
python3 shorts.py hooks describe mystery-reveal
python3 shorts.py stories list
python3 shorts.py stories describe before-after
python3 shorts.py transitions list
python3 shorts.py thumbnails list
```

The suggestion looks for a question mark in the title or first spoken line.
Use its outline to write the scenes. Copy just the options you want into episode.json.

```json
{
  "storytelling": {
    "hook": "mystery-reveal",
    "story": "question-discovery-answer",
    "pacing": "balanced",
    "interrupts": "auto",
    "transition": "highlight",
    "loop": "seamless",
    "thumbnail": "banner",
    "lines": ["ليه البرازيل", "اسمها البرازيل؟"]
  }
}
```

- The first and last scenes receive the opening and payoff roles. Middle scenes share
  the development role. Use at least three scenes for a full arc. Custom animations
  can read `frame.beat`. Roles never change speech or reorder scenes.
- Hook options are mystery-reveal, punch-in and none. A story defaults to highlighted
  middle cuts and an edge reveal at the payoff. Set transition to none, zoom, reveal
  or highlight to override. On a compiled scene, storyCut overrides the entrance.
  Set it to none to suppress automatic pulses there as well.
- With interrupts set to auto, visual pulses follow the narration timeline at
  4, 3 or 2.5 second intervals (calm, balanced, dynamic). Nearby caption boundaries
  within 0.4 seconds take priority. Voice speed, subtitle timing and cuts are preserved.
- Seamless is a visual return to frame zero under a colour wipe. It requires at least
  half a second after the last caption. Leave it off for tight recordings. Listen
  across the seam. The audio is never rewritten. Preview at the intended FPS.
- For thumbnail banner or card supply two short trimmed lines (28 characters each
  at most). Use youtube.thumbnail_at to choose a clear frame. The PNG is separate
  from any existing cover.webp poster. Check the saved cover on the platform.
- Inspect the first frame, any overlapping layers, titles and captions on mobile.
  Use `stills PATH --variant egy --placeholder --at 0,0.5,3` with python3 shorts.py
  for an offline preview. Placeholder timing is approximate.

## Checks and measurement

```sh
python3 shorts.py retention check PATH/TO/timeline.json
python3 shorts.py savings report PATH --variant egy
```

Use the generated timeline from the work directory. Long scenes (over two pacing
intervals), adjacent equal layout specifications and caption gaps over a second
(excluding the final tail) are review prompts. Dynamic custom drawing can make two
equal specifications look different. These checks do not predict viewer retention.
Enabled episodes also include warnings and pulse counts in their usage report.

The savings command refreshes the existing video usage report and prints only its
authoring comparison. Pass --placeholder for a placeholder build. For a valid
comparison supply authoring.egy.json alongside the script with episode_sha256 from
the report, same_brief_and_quality set to true, and engine and standalone objects
each containing the same model version in model and positive total_tokens from
independent sessions. Count all context, tool responses and retries consistently.
Missing or stale comparisons have no savings percentage. Speech usage is separate.
