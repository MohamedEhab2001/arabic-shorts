# Name trail

Optional Arabic portrait component for regional maps. Validate and preview with
`python shorts.py extension validate name-trail` and `python shorts.py extension preview name-trail`.
Run `node --test extensions/name-trail/test.mjs` with Node 22+.

Use this layer with Cairo loaded. Without layers the background is transparent.
Omit data for a two-city preview.
```json
{"type":"component","name":"ext.name-trail","x":540,"y":960,"enter":"none","ease":"linear","props":{"size":1080,"color":"#ffcd4b","data":{
 "places":[{"label":"القاهرة","region":"مصر","lon":31.235,"lat":30.044},{"label":"الإسكندرية","region":"مصر","lon":29.92,"lat":31.2}],
 "shots":[{"at":0,"focus":0,"compare":1},{"at":2,"focus":1,"zoom":265},{"at":4,"focus":0,"sign":false,"count":false}]
}}}
```

Times are seconds relative to layer start. Indices refer to places; only first visits
advance the counter. Use separate entries for namesakes. Optional center takes
{lon,lat}. Zoom is pixels per longitude degree at design size. Use regional data
within ±85° latitude away from the antimeridian. Supply optional data.layers
in paint order with paths (arrays of [longitude,latitude] pairs per path), fill
(even-odd rings), stroke, width and relative (scale width with zoom). Verify
coordinates and rights before supplying geography. The exported view function
returns project(lon,lat) in 1080×1920 coordinates for custom overlays.
