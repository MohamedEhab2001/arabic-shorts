# Terrain textures: sources and credits

The relief and sea-depth pictures in this folder (`global.jpg`, `egypt.jpg`, `suez.jpg`, and any new place built with
`tools/terrain.py`) are made by our own code from two free datasets. No AI-generated imagery is used.

| What | Source | Licence / terms |
|---|---|---|
| Height of land and depth of sea | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (Terrarium PNG tiles, made by Mapzen's Tilezen Joerd project) | Free to use; attribution required, see `CREDITS.txt` (taken from [tilezen/joerd docs/attribution.md](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)) |
| Coastlines, lakes, rivers, the Suez Canal line | [Natural Earth](https://www.naturalearthdata.com/) via the [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector) repo | Public domain; credit is asked for, not required |

## Where the credits go

`shorts.py build` writes `out/<episode>/<episode>_<variant>.description.txt` next to every video. It holds the
episode's description and, whenever the video has a 3D globe scene, the whole of `CREDITS.txt`. Paste that file
into the YouTube description as it is. The terrain providers ask for the full list even when a video shows only
one region, so it is always included whole.

## Colours are artistic, not land-cover data

Land colour comes from height plus a simple rule for where the big hot deserts are; the green along the Nile and in
its delta comes from the river lines and low ground. It looks right for Egypt and the Middle East, but it is not a
map of real vegetation, so don't use it to make claims about what grows where.
