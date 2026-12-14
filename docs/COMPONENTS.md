# Shared component library

After installing the dependencies in README, create a channel and render an
offline sample. The default style includes an editable starter with synchronized
water and level animations. Existing profiles are never overwritten.

```sh
python3 shorts.py channel create studio --name "استوديو"
python3 shorts.py check channels/studio/episodes/intro
python3 shorts.py make channels/studio/episodes/intro --placeholder
```

The result is in `out/_channels/studio/intro/`. The placeholder has no narration.
Choose a provider before a voiced render. Use `--style animated-maps` to create
a profile for map episodes. That style has no starter and keeps its own editorial
checks. A style can supply a trusted `starter.json` next to its manifest.

## Query from a coding agent

Every registry command prints JSON. Request one definition at a time to keep
the context small. For example, search with an English or Arabic keyword.

```sh
python3 shorts.py components list
python3 shorts.py components search "water animation"
python3 shorts.py components search "عداد"
python3 shorts.py components describe water.fill
python3 shorts.py components animations
python3 shorts.py components schema
python3 shorts.py components validate layer.json
```

The schema describes one component layer (Draft 2020-12). Save this example as
`layer.json` for standalone validation or place it in `scenes[].elements`.

```json
{
  "type": "component", "name": "number.counter",
  "x": 540, "y": 850, "in": 0.1, "out": 0.9,
  "enter": "pop", "ease": "expo.out",
  "props": {"from": 0, "to": 26, "suffix": " متر", "color": "#FFCD4B"}
}
```

| Name | Purpose |
|---|---|
| water.fill | Animated water with an adjustable start and end level from 0 to 1 |
| indicator.level | Vertical gauge with percentage. Match water timing, easing and height for synchronization |
| number.counter | Rounded numbers with optional units and episode digit formatting |
| text.title | One line of fitted text, including Arabic |
| progress.bar | Horizontal fill over the layer's lifetime |
| marker.pulse | Repeating point at a fixed screen position |

Coordinates are centre positions in the 1080×1920 viewport. A marker stays
on screen as the map moves. Use the map style's native pin for coordinates
in longitude and latitude. Layers draw in array order above illustrations and
below captions. Keep clear of title and caption areas.

`in` and `out` are fractions of scene duration. CLI validation enforces
`0 <= in < out <= 1` and finite numbers in addition to the schema. The CLI
fills defaults in memory and stores normalized layers in the timeline.
Invalid layer input stops the CLI before it requests narration.
`enter` controls the appearance during the first 0.45 seconds, except for
`float` which runs continuously. `ease` changes the numeric progression.
Motion depends on absolute scene time, so isolated previews and worker pages
can seek independently.

## Extend

Add a catalog entry in tools/components.py with its searchable keywords, fields
and example. Add a matching Canvas function to library/components.mjs.
The registry test checks renderer names and validates every example.
To opt in another style, set `"components": true` in style.json, provide the
Cairo font, and call `frame.drawComponents?.(ctx, frame)` once per frame on a
cleared 2D canvas before captions. Skip component elements in style-specific
loops. The shared module loads only if a scene contains a component.
