# Product demo style

An opt-in API 1 extension. It reuses the clean illustration shell and the channel's
caption, identity and component layers. No page access or voice account is needed
for the included synthetic example.

Run from the repository root with the normal dependencies and FFmpeg installed.

```sh
python3 shorts.py capabilities --style product-demo
python3 shorts.py extension validate product-demo
python3 shorts.py extension preview product-demo
python3 shorts.py check extensions/product-demo
python3 shorts.py make extensions/product-demo --variant egy --placeholder --no-music --no-sfx
```

Use the included episode.json as a reference for an approved channel. Choose
product-demo at the visual step. Keep private footage and logos out of Git.
The regular product export excludes local extensions. To install separately
copy this directory into extensions/ in a trusted installation.

## Recording

Start with a redacted local clip. The optional command below decodes the first
eight seconds without the audio track. Use a fresh slug per take. The local
cache is shared across channels in this working copy. Back up the source and
import settings separately. Remove the corresponding cache folder after use
if needed. Rebuild it before re-rendering.

```sh
python3 extensions/product-demo/import_clip.py screen.mp4 demo-settings --duration 8 --fps 24
```

Add a demo object to a scene as follows.

```json
{
  "device": "browser",
  "clip": "demo-settings",
  "offset": 0.3,
  "speed": 1,
  "guide": true,
  "targets": {"palette":[0.22,0.32],"blue":[0.57,0.44]},
  "steps": [
    {"at":0,"target":"palette"},
    {"at":1.5,"target":"blue","zoom":1.8,"click":true}
  ]
}
```

- Device accepts phone, laptop or browser. Footage keeps its aspect ratio.
  Offset is measured in seconds from the imported clip. Its last frame holds.
- Define normalized targets relative to the source, top left to bottom right.
  Steps are arrival times in scene seconds, strictly increasing from zero.
  Zoom ranges from 1 to 4. The camera eases to each target, within source edges.
  Targets are authored manually. This style never clicks a live page.
- Set cursor to false for footage with a baked-in cursor. For dragging,
  set drag on the departure step and draggable on the control at its target.
- Controls use at (target name), text, optional start and typeFor in seconds,
  button, and after for the label following a click. An optional trigger names
  a separate hot spot inside a control. See the included example.
- Enable guide for a pointing robot when no custom presenter is active.
  A visible character extension receives target.x and target.y in its local
  drawing coordinates alongside mouth and look. It owns its own gesture.
  Existing characters that ignore target keep their normal drawing. Custom
  animation layers receive target in canvas pixels. Built-in identity
  presenters keep their usual slot, so leave guide off when using one.
- The styleFeatures metadata in style.json feeds capabilities and plan with
  style-scoped keys. Only ready, setup and review labels are accepted.
