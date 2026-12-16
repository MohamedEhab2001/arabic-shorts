# Channel and style authoring

The existing CLI still works with the episodes in `episodes/`. To try a second
style locally without calling a voice provider, run

```sh
python3 shorts.py check channels/demo/examples/intro
python3 shorts.py make channels/demo/examples/intro --placeholder
python3 shorts.py stills episodes/cairo-name --channel map-and-story --variant egy --placeholder --at 1,10
```

The demo is a small Canvas contract example. Its circle grows with elapsed scene
time and its thumbnail deliberately shows the final radius.

## Channel selection

Copy `channels/demo/channel.json` into `channels/<slug>/`. Use lowercase ASCII
letters, numbers and hyphens. Set the episode's top-level `channel` to the slug.
The CLI flag `--channel` wins over this field. Folder names never select a channel.
Omission selects `map-and-story`, including its original publisher environment.
Choose a compatible style for the scene types in the episode.

Style defaults are merged with the profile, then episode `settings`.
Objects merge recursively, arrays replace, and a provider switch replaces the
old voice configuration. Existing top-level episode fields such as `music`,
`showCaptions`, `digits`, `variants` and `target_seconds` take priority.
Explicit CLI voice sources and FPS still win. For example, to override a channel
while keeping its artwork and name, include this fragment in the episode JSON.

```json
{
  "settings": {
    "fps": 30,
    "brand": {"accent": "#ffca44"},
    "voices": {"egy": {"provider": "elevenlabs", "id": "VOICE_ID", "speed": 1.1}}
  }
}
```

- `brand.name` labels the standalone JPEG. Optional `accent` and `label` are hex
  colors. Styles get the brand plus a free-form `theme` with shallow scene overrides.
- `voices.<variant>` selects `gemini` or `elevenlabs`. Gemini reads voice, style
  and optional model from `variants.<variant>`. ElevenLabs reads `id` or exact
  `name`, optional `id_env`, model and speed (0.5–2). The existing
  `ELEVENLABS_MODEL` environment override remains available. Speed is applied
  once to synthesized clips. Imported recordings keep their timing.
- Keep API keys in environment variables. Profiles, scenes and animation source
  are local project files. Only use trusted code and assets. Style modules,
  episode animations and Python hooks execute code and are not sandboxed.

## Rendering API v1

Copy `styles/canvas-demo/` to a new slug. Set `style` on the profile.
The manifest `style.json` sets `api: 1`, optional `defaults`, and `requiresCredits` for publication checks. The page
`render.html` owns its DOM, CSS, fonts, libraries and a stage with id `stage`.
Load `/engine/runtime.mjs` as a module. The runtime imports the adjacent
`renderer.mjs` and manages a separate lifecycle in each Chromium worker.

| Export | Contract |
|---|---|
| `setup(state)` | Optional. Initialize resources and await images and fonts. |
| `renderFrame(frame)` | Required. Draw at an absolute time. Support random seeks and parallel pages. |
| `renderThumbnail(frame)` | Optional PNG frame override. Defaults to renderFrame. The separate artwork JPEG stays independent. |
| `dispose(state)` | Optional best-effort cleanup on page shutdown. |

State includes `stage`, `timeline`, `animations`, `brand`, `theme`, `width`,
`height` and `fps`. The viewport remains 1080×1920. Frame adds `time` in seconds,
zero-based `frame`, `scene`, `sceneId`, scene-local `seconds`, `duration`, and
normalized `progress`. Hooks may return promises.

An element with `type: "custom"` names an exported function from the episode's
self-contained `animation.mjs`. The runtime loads this source from the timeline.
Styles call `animations[el.name]` with frame data and `props`. Animated maps
use layer timing, add `atlas`, `project` and `ease`, and expect synchronous SVG text.
The Canvas example supplies `ctx` and lets the function draw directly.

Generic checks cover scene IDs, spoken text and custom exports. For additional
preparation, set `pipeline: true` and implement the four Python hooks in
`styles/animated-maps/pipeline.py` as a reference. Its map checks, series cards
and credits only run when that adapter is selected. Use the episode
`credits` array for additional attribution.

## Output and delivery

The default keeps `out/<episode>/`, the existing SQLite ledger, unprefixed
publisher variables and review payload format. Other channels write to
`out/_channels/<channel>/<episode>/`, append `.<channel>` to the ledger path
(including a custom SHORTS_LEDGER), and prefix all publisher variables with the
uppercase slug, replacing hyphens with underscores. For example, `demo` uses
`DEMO_FB_PAGE_ID` and `DEMO_FB_PAGE_TOKEN`. There is no fallback to default
social credentials. Verify the destination in the prepared manifest before
sending. See [publisher instructions](PUBLISHER.md).

## Ink Pop

The Men Gowwa pilot is a Canvas 2D short about a pizza promotion. A text
model selects from 16 illustrated shots. The renderer handles movement,
Arabic captions and transitions locally. Old map episodes with `view: globe`
use flat camera pans and zooms. Tilt, lighting and relief no longer apply.

```sh
ep=channels/men-gowwa/episodes/whatsapp
python3 shorts.py check "$ep"
python3 shorts.py stills "$ep" --placeholder --at 0,1.6,4,9,14,19,24,30
python3 shorts.py make "$ep" --placeholder
# With GEMINI_API_KEY configured, use the channel default (Orus)
python3 shorts.py make "$ep"
# Optional paid override requires ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID
python3 shorts.py make "$ep" --provider elevenlabs
```

The pilot also supports `--variant egy --narration /path/to/orus.wav`.
Only the matching recording uses the saved scene and word timings. Keep
recordings local. Remove the narration metadata when editing the script.

A missing Gemini key or exhausted quota does not select ElevenLabs.
Check provider quotas and billing on the selected project. Placeholder builds
use estimated timings without speech. See [usage](USAGE.md) for comparison limits.

To start an independent channel, run
`python3 shorts.py channel create my-shop --style ink-pop`.
Keep the episode metadata and replace just the lite array. Verify all claims
and sources before synthesis. Give an authoring model the verified brief
and this short prompt.

> Return a JSON array of 1–16 objects only. Each has shot, headline (up to
> 32 characters), say (Egyptian Arabic, up to 240 characters), and optionally
> badge (up to 26 characters). Pick from alert, unread, cash, shop, ask,
> ride, stamp, calendar, offer, ad, bill, send, delivered, read, quiz, total.
> Use one idea per shot. Include a short badge for visible stickers.
> For send, delivered and read, supply counts in multiples of 100 up to
> 10,000 as ASCII digits in badge. Only use quiz after all three counts.
> The total shot closes with a zero-order pizza receipt.

The Lite compiler targets the egy variant. Other styles opt in with
`"lite": true` in style.json and a trusted lite.py expand(ep) hook.

## Identity and media

Run `npm ci` after updating the engine. Icons and flags are installed locally.
Start from an empty channels folder with the following commands.

```sh
python3 shorts.py channel options
python3 shorts.py media search واتساب
python3 shorts.py media search Egypt --kind flag
python3 shorts.py media info logo:whatsapp
python3 shorts.py channel create studio --name "الحكاية" --style ink-pop \
  --accent '#ffd231' --presenter guide --auto-logos logo:whatsapp logo:youtube
python3 shorts.py channel show studio
python3 shorts.py channel preview studio --at 0.5,2
python3 shorts.py channel set studio --presenter bot --visibility always
```

Preview captures placeholder stills with estimated timing. Pass
`--episode channels/studio/episodes/intro` to select an episode explicitly.
Styles without a starter need an episode folder. Preview does not call TTS.

The brand name and accent, voice settings and optional identity live in
channel.json. Use episode settings.identity for a one-off override.
Presenter choices are guide, bot and none (the default). The spoken voice
is independent. With visibility selected, mark each speaking shot with
`"presenter": true`. With always, hide the host on any shot with
`"presenter": false`. Both presets animate from the narration envelope.
The Ink Pop quiz uses a larger pointing pose when a host is visible.

For a channel watermark, use your own transparent PNG (up to 4096px on
either side). Local IDs are scoped to a channel. The add command refuses
to overwrite existing artwork. A different ID lets you keep earlier versions.

```sh
python3 shorts.py media add local:mark ./mark.png --channel studio
python3 shorts.py media search mark --channel studio
python3 shorts.py channel set studio --logo local:mark
python3 shorts.py channel set studio --presenter none --logo none --auto-logos
```

The last command clears the watermark, presenter and automatic logo list.
These edits keep the existing voice and publisher settings. The watermark
appears in video and frame thumbnails. Standalone artwork covers have
their own layout.

### Scene media

`media stats` returns installed counts. Search by English title, slug or
a supported Arabic alias. The auto-logos list is opt-in and ordered.
The engine matches a name or alias in the headline, badge or narration
across variants and shows the first match. Use explicit media for regional
flags, ambiguous names and multiple brands. An empty array suppresses
automatic graphics for one scene. Check the result in a preview.

Regular scenes and Lite shots accept the same optional fields.

```json
{
  "presenter": true,
  "media": ["logo:whatsapp", {"id": "flag:eg", "at": "mid-right", "size": 160}]
}
```

Use one item per slot. Available slots are right (default), left (reserved
when the host appears), mid-left, mid-right and center. Sizes range from
64 to 240 pixels, up to 640 at center. Set size to 182 for the default.
The overlay runs after the style. Keep the target area clear of text.
Only selected asset paths and colors are sent to Chromium. Brand marks
come from Simple Icons and flags from flag-icons. Consult the packages'
licenses and Simple Icons DISCLAIMER.md, check the brand's usage guidelines
and retain third-party notices when distributing the engine.

### Clean Illustration

Use `clean-illustration` for a light, flat 2D composition with a channel
header, optional scene `headline`, custom Canvas art, components and
word-highlighted captions. The visual proposal accepts an optional hex
`ink` for titles and caption panels. Use Alexandria or Cairo for headings.
Body text uses Cairo Bold. Leave space above y=500 for the brand and title
and below y=1400 for captions. Use the shared identity overlay for logos.

### Gemini 3.8 narration

Set GEMINI_API_KEY in the render environment. Keep it out of JSON, prompts and
version control. Select the model using GEMINI_TTS_MODEL or the CLI flag. If
a variant explicitly defines its own model, that setting takes priority.

```sh
python3 shorts.py build channels/SLUG/episodes/EPISODE --pilot --variant egy --model gemini-3.8-flash-tts
```

Use --pilot only at the pilot step. The same model selector supports
gemini-3.8-flash-lite-tts. These two models send performance directions as
speech metadata on the Interactions API. Other models retain generateContent.
Voice and playback speed come from the approved channel. The cache stores
narration before tempo adjustment. Missing token counts remain unknown.

## Optional map assets

Use `python3 shorts.py maps capabilities` for the installed looks, moves and a
scene fragment. These are presets on the existing `animated-maps` style. No
voice, presenter or channel changes are required. Set `mapLook` on a channel,
in episode `settings` or directly on a map scene (highest priority).
The original `classic` stays the default. Both `night` and `paper` are offline
vector palettes. They do not represent satellite imagery.

```json
{
  "id": "city",
  "view": "map",
  "mapLook": "night",
  "say": {"egy": "هنا مدينة الرياض"},
  "mapFocus": {
    "label": "الرياض", "at": [46.6753, 24.7136], "country": "SAU",
    "width": 18, "move": "push", "onWord": "الرياض"
  }
}
```

`mapFocus` makes a pin and camera keys. Omit it to keep manual cameras.
Supply longitude first and latitude second. Width is the tighter view in
degrees of longitude. Push starts at 1.8 times that width, pull reverses
the move and hold fixes the framing (set drift to 0 to disable idle motion).
The optional country adds a highlight and checks containment against the
bundled 1:50m polygons. Review coastlines, small islands and disputed
boundaries separately. This check cannot verify a city name or historical
extent. Omit country for a standalone point.

## Optional shared entrances

Use `onWord` instead of `in` on a shared component or a map pin, label,
highlight or route. Choose one unique caption token present in each variant.
Punctuation and Arabic vocalization marks are ignored. The entrance uses
the existing caption timing, including supplied word times. Placeholders
and disabled word sync use an even estimate. No transcription is requested.
For example add `{"type":"component","name":"marker.pulse","props":{},"onWord":"هنا"}`
to an element list on a component-enabled style. No default entrances change.

## Cartoon World 3D

Run npm ci after updating the engine. Select cartoon-world-3d in a new channel or use an episode override. Keep existing channel settings unchanged.

```json
{
  "settings": {"style": "cartoon-world-3d", "fps": 30},
  "scenes": [
    {"id":"turn", "headline":"بص من الجنب", "say":{"egy":"بص على المعلقة من الجنب."},
     "world":{"shot":"profile","sub":"مقعّرة"}, "elements":[]}
  ]
}
```

The first set is a kitchen with painted parallax, depth-tested Three.js props and a 2D host. The local software renderer needs no WebGL device. Reflections are directed illustrations. It does not trace optical rays. Caption lines use the normal scene timing. Built-in shots:

- set draws the environment and dressing. Add existing components, presenters or custom layers.
- compare shows two spoons, optionally with the selected character. Use label and labelIn (fraction of the scene) for a timed tag.
- profile turns one spoon sideways.
- hold requires an installed character extension. The character should suppress its screen-right hand while look.held is true. The shot draws a replacement glove and aligns the handle to the wrist. Allow roughly four seconds for the lift and turn. Other shots keep the existing character API.

Use a custom animation layer on set for independent props. The layer receives world.THREE, world.camera and world.renderObjects(group). Supply one group of opaque indexed meshes in the camera frustum with normals and a numeric mesh.tint (0xRRGGBB). One call shares depth within the group. Additional calls composite in order. Author transforms as a function of time, including for out-of-order thumbnail seeks.
