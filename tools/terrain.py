#!/usr/bin/env python3
"""Builds the relief + sea-depth textures used by the 3D globe (engine/globe3d.js).

    python3 tools/terrain.py global                                   # assets/terrain/global.jpg (4096x2048)
    python3 tools/terrain.py region suez --bbox 30.6 34.2 28.6 32.2   # assets/terrain/suez.jpg, zoom picked from the size
    python3 tools/terrain.py region alps --bbox 5 16 43 48.5 --zoom 8

Each texture is equirectangular (rows north -> south) and is listed in assets/terrain/index.json.
shorts.py also calls ensure() for the "terrain" list in an episode, so a new place is built the first time it is used.

Sources (free, see assets/terrain/ATTRIBUTION.md, credits go in every video description):
  - elevation + bathymetry: AWS Terrain Tiles (Terrarium PNG), s3.amazonaws.com/elevation-tiles-prod
  - coastlines, lakes, rivers: Natural Earth (public domain), from the nvkelso/natural-earth-vector GitHub repo
Downloads are cached in cache/terrain/. Needs numpy and Pillow (pip install pillow) only.
"""
import argparse, json, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np


def _pil():  # Pillow is only needed when a texture has to be built
    global Image, ImageDraw, ImageFilter
    from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "terrain"
CACHE = ROOT / "cache" / "terrain"
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{name}.geojson"
WATER_LINES = {"Suez Canal", "Suez Canal Lake Centerline", "Panama Canal", "Kiel Canal", "Corinth Canal"}


# ---------- downloads ----------
def fetch(url, path):
    path = Path(path)
    if path.exists() and path.stat().st_size > 0:
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as r:
        data = r.read()
    tmp = path.with_suffix(path.suffix + ".part"); tmp.write_bytes(data); tmp.replace(path)
    return path


def natural_earth(name):
    return json.loads(fetch(NE_URL.format(name=name), CACHE / "ne" / f"{name}.geojson").read_text())


def tx(lon, z): return int((lon + 180) / 360 * 2 ** z)
def ty(lat, z):
    r = math.radians(max(-85.0, min(85.0, lat)))
    return int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z)
def merc_y(lat, z):
    r = np.radians(np.clip(lat, -85, 85))
    return (1 - np.log(np.tan(r) + 1 / np.cos(r)) / np.pi) / 2 * 2 ** z * 256


def mosaic(z, x0, x1, y0, y1):
    jobs = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    def get(j):
        x, y = j
        return j, fetch(TILE_URL.format(z=z, x=x, y=y), CACHE / "tiles" / f"{z}_{x}_{y}.png")
    a = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    with ThreadPoolExecutor(12) as ex:
        for (x, y), p in ex.map(get, jobs):
            im = np.asarray(Image.open(p).convert("RGB"), np.float32)
            a[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    return a


def bilinear(a, py, px):
    h, w = a.shape
    py = np.clip(py, 0, h - 1.001); px = np.clip(px, 0, w - 1.001)
    y0 = np.floor(py).astype(np.int64); x0 = np.floor(px).astype(np.int64); fy = py - y0; fx = px - x0
    return (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy


def elevation(z, b, W, H):
    lon0, lon1, lat0, lat1 = b
    x0, x1 = tx(lon0, z), min(tx(lon1 - 1e-9, z), 2 ** z - 1)
    y0, y1 = ty(lat1, z), min(ty(lat0, z), 2 ** z - 1)
    m = mosaic(z, x0, x1, y0, y1)
    lons = lon0 + (np.arange(W) + 0.5) / W * (lon1 - lon0)
    lats = lat1 - (np.arange(H) + 0.5) / H * (lat1 - lat0)
    px = (lons + 180) / 360 * 2 ** z * 256 - x0 * 256 - 0.5
    py = merc_y(lats, z) - y0 * 256 - 0.5
    PY, PX = np.meshgrid(py, px, indexing="ij")
    return bilinear(m, PY, PX).astype(np.float32), lats


# ---------- vector rasterising ----------
def rings(fc, b):
    lon0, lon1, lat0, lat1 = b
    for f in fc["features"]:
        g = f["geometry"]
        if not g: continue
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]] if g["type"] == "Polygon" else []
        for poly in polys:
            xs = [p[0] for p in poly[0]]; ys = [p[1] for p in poly[0]]
            if max(xs) < lon0 or min(xs) > lon1 or max(ys) < lat0 or min(ys) > lat1: continue
            yield poly


def lines(fc, b, keep=None):
    lon0, lon1, lat0, lat1 = b
    for f in fc["features"]:
        if keep and not keep(f["properties"]): continue
        g = f["geometry"]
        if not g: continue
        ls = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        for l in ls:
            if any(lon0 - 1 < p[0] < lon1 + 1 and lat0 - 1 < p[1] < lat1 + 1 for p in l): yield l


def to_px(b, W, H, ss=1):
    lon0, lon1, lat0, lat1 = b
    return lambda ring: [((x - lon0) / (lon1 - lon0) * W * ss, (lat1 - y) / (lat1 - lat0) * H * ss) for x, y in ring]


def land_mask(b, W, H, land, lakes):
    ss = 2
    im = Image.new("L", (W * ss, H * ss), 0); dr = ImageDraw.Draw(im); P = to_px(b, W, H, ss)
    for poly in rings(land, b):
        dr.polygon(P(poly[0]), fill=255)
        for hole in poly[1:]: dr.polygon(P(hole), fill=0)
    for fc in lakes:
        for poly in rings(fc, b): dr.polygon(P(poly[0]), fill=0)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


# ---------- colours ----------
def ramp(h, stops):
    xs = np.array([s[0] for s in stops], np.float32); cs = np.array([s[1] for s in stops], np.float32)
    return np.stack([np.interp(h, xs, cs[:, i]) for i in range(3)], -1)
LAND_GREEN = [(0, (118, 140, 86)), (200, (140, 150, 96)), (600, (170, 160, 112)), (1200, (160, 135, 100)), (2200, (140, 120, 100)), (3500, (175, 170, 165)), (5000, (240, 240, 245))]
LAND_DESERT = [(-200, (214, 190, 148)), (0, (214, 190, 148)), (300, (200, 172, 128)), (800, (176, 142, 104)), (1500, (150, 116, 88)), (2500, (160, 150, 140)), (4000, (235, 235, 240))]
SEA = [(-8000, (6, 20, 52)), (-5000, (10, 32, 78)), (-3000, (18, 54, 112)), (-1000, (28, 92, 150)), (-200, (44, 138, 176)), (-20, (70, 175, 190)), (0, (90, 190, 195))]


def desert_weight(LAT, LON):
    """Where the big hot deserts are (Sahara + Arabia, Kalahari/Namib, inner Australia). An artistic rule, not land-cover data."""
    d = np.clip(1 - np.abs(LAT - 25) / 14, 0, 1) * np.clip((LON + 20) / 6, 0, 1) * np.clip((65 - LON) / 8, 0, 1)
    d = np.maximum(d, np.clip(1 - np.abs(LAT + 25) / 9, 0, 1) * np.clip((LON - 115) / 5, 0, 1) * np.clip((150 - LON) / 5, 0, 1))
    d = np.maximum(d, np.clip(1 - np.abs(LAT + 24) / 8, 0, 1) * np.clip((LON - 12) / 3, 0, 1) * np.clip((25 - LON) / 3, 0, 1))
    return np.clip(d * 1.6, 0, 1)


def polar_caps(rgb, lats):
    """Ice over the poles, where the elevation tiles have no data (past +-85). It blends in from 76 to 85 degrees,
    because a flat cap with a hard edge shows on the globe as a white disc."""
    def w(x):
        x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)  # smoothstep
    out = rgb.astype(np.float32)
    for k, ice in ((w((lats - 76) / 9), (225, 232, 240)), (w((-lats - 76) / 9), (238, 240, 245))):
        out = out * (1 - k[:, None, None]) + np.array(ice, np.float32) * k[:, None, None]
    return np.clip(out, 0, 255).astype(np.uint8)


def build(name, b, z, W, H, detail):
    _pil()
    lon0, lon1, lat0, lat1 = b
    print(f"  {name}: zoom {z}, {W}x{H}, bbox {b}")
    h, lats = elevation(z, (lon0, lon1, max(lat0, -85), min(lat1, 85)) if not detail else b, W, H) if detail else elevation(z, (lon0, lon1, -85, 85), W, H)
    if not detail:  # global: the tiles stop at +-85, stretch them to the poles
        lats = lat1 - (np.arange(H) + 0.5) / H * (lat1 - lat0)
        src = (85 - np.clip(lats, -85, 85)) / 170 * (H - 1)
        h = h[np.clip(np.round(src).astype(int), 0, H - 1)]
    land = land_mask(b, W, H, natural_earth("ne_10m_land" if detail else "ne_50m_land"),
                     [natural_earth("ne_10m_lakes")] if detail else [natural_earth("ne_50m_lakes")])
    # hill shading from the elevation gradient (metres per pixel)
    dy = (lat1 - lat0) / H * 111320; dx = (lon1 - lon0) / W * 111320 * np.maximum(np.cos(np.radians(lats)), 0.05)[:, None]
    exag = 14 if z <= 4 else (5 if z <= 7 else 3)
    gy, gx = np.gradient(h); gy = -gy / dy * exag; gx = gx / dx * exag
    nx, ny, nz = -gx, -gy, np.ones_like(h); n = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    L = np.array([-0.5, 0.6, 0.62]); L /= np.linalg.norm(L)
    shade = np.clip((nx * L[0] + ny * L[1] + nz * L[2]) / n / L[2], 0, 1.6)
    LON = (lon0 + (np.arange(W) + 0.5) / W * (lon1 - lon0))[None, :]; LAT = lats[:, None]
    desert = desert_weight(LAT, LON)[..., None]
    hl = np.maximum(h, 0)
    lc = ramp(hl, LAND_GREEN) * (1 - desert) + ramp(hl, LAND_DESERT) * desert
    pole = np.clip((np.abs(LAT) - 62) / 10, 0, 1)[..., None]
    lc = lc * (1 - pole) + np.array([236, 240, 245]) * pole
    sc = ramp(np.minimum(h, 0), SEA)
    if detail:
        rivers = natural_earth("ne_10m_rivers_lake_centerlines")
        pxdeg = W / (lon1 - lon0); P = to_px(b, W, H)
        # farmland along rivers that cross the deserts: a ribbon along the river, plus the low flat land
        # (under 22 m) that is joined to the river and within about a degree of it, which fills deltas like the Nile's
        im = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(im)
        for l in lines(rivers, b, lambda p: p.get("featurecla") in ("River", "Canal", "Lake Centerline") and (p.get("name") or "") not in WATER_LINES):
            dr.line(P(l), fill=255, width=max(2, int(0.07 * pxdeg)))
        ribbon = np.asarray(im.filter(ImageFilter.GaussianBlur(max(0.6, 0.012 * pxdeg))), np.float32) / 255
        k = max(1, int(np.ceil(max(W, H) / 512)))
        small = lambda a: a[: H // k * k, : W // k * k].reshape(H // k, k, W // k, k).mean((1, 3))
        low = (small(h) < 22) & (small(land) > 0.5)
        reach = (small(ribbon) > 0.3) & low
        for _ in range(int(1.0 * pxdeg / k)):
            nb = reach.copy()
            nb[1:] |= reach[:-1]; nb[:-1] |= reach[1:]; nb[:, 1:] |= reach[:, :-1]; nb[:, :-1] |= reach[:, 1:]
            nb &= low
            if (nb == reach).all(): break
            reach = nb
        fill = Image.fromarray((reach * 255).astype(np.uint8)).resize((W // k * k, H // k * k), Image.BILINEAR)
        fill = np.asarray(fill.filter(ImageFilter.GaussianBlur(max(0.6, 0.01 * pxdeg))), np.float32) / 255
        fill = np.pad(fill, ((0, H - fill.shape[0]), (0, W - fill.shape[1])))
        g = np.clip(np.maximum(ribbon * 1.4, fill), 0, 1)[..., None] * desert
        lc = lc * (1 - g * 0.78) + np.array([86, 116, 62]) * g * 0.78
        # shipping canals drawn as water
        im = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(im)
        for l in lines(rivers, b, lambda p: (p.get("name") or "") in WATER_LINES):
            dr.line(P(l), fill=255, width=max(2, int(0.0022 * pxdeg)))
        cm = np.asarray(im.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
        land = land * (1 - cm)
        sc = sc * (1 - cm[..., None]) + np.array([40, 120, 165]) * cm[..., None]
    sc = sc * (0.92 + 0.084 * np.clip(shade, 0, 1.4)[..., None])
    lc = lc * (0.35 + 0.75 * shade[..., None])
    m = land[..., None]
    rgb = np.clip(lc * m + sc * (1 - m), 0, 255).astype(np.uint8)
    if not detail:
        rgb = polar_caps(rgb, lats)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb).save(OUT / f"{name}.jpg", quality=88, optimize=True)
    idx_path = OUT / "index.json"
    idx = json.loads(idx_path.read_text()) if idx_path.exists() else {"textures": {}}
    idx["textures"][name] = {"file": f"{name}.jpg", "bounds": None if not detail else {"lon0": lon0, "lon1": lon1, "lat0": lat0, "lat1": lat1}, "zoom": z, "size": [W, H]}
    idx_path.write_text(json.dumps(idx, indent=1))
    print(f"  wrote assets/terrain/{name}.jpg")


def pot(n, lo=512, hi=4096):
    p = 2 ** round(math.log2(max(1, n)))
    return int(max(lo, min(hi, p)))


def region(name, bbox, zoom=None):
    lon0, lon1, lat0, lat1 = bbox
    span = max(lon1 - lon0, (lat1 - lat0))
    z = zoom or int(max(4, min(11, round(math.log2(360 * 2600 / (256 * span))))))
    degpx = 360 / (256 * 2 ** z)
    W, H = pot((lon1 - lon0) / degpx), pot((lat1 - lat0) / degpx)
    build(name, (lon0, lon1, lat0, lat1), z, W, H, detail=True)


def ensure(ep):
    """Build any texture an episode lists under "terrain" that is not there yet. Returns the names to load."""
    names = ["global"]
    idx_path = OUT / "index.json"
    have = json.loads(idx_path.read_text())["textures"] if idx_path.exists() else {}
    if "global" not in have:
        build("global", (-180, 180, -90, 90), 4, 4096, 2048, detail=False)
    for t in ep.get("terrain", []):
        if t["name"] not in have:
            region(t["name"], t["bbox"], t.get("zoom"))
        names.append(t["name"])
    return names


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("global")
    r = sub.add_parser("region"); r.add_argument("name"); r.add_argument("--bbox", nargs=4, type=float, required=True, metavar=("LON0", "LON1", "LAT0", "LAT1")); r.add_argument("--zoom", type=int)
    a = ap.parse_args()
    if a.cmd == "global":
        build("global", (-180, 180, -90, 90), 4, 4096, 2048, detail=False)
    else:
        region(a.name, a.bbox, a.zoom)


if __name__ == "__main__":
    main()
