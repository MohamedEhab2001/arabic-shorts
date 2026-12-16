"""Prepare a local NASA Blue Marble raster and print a scene fragment."""
import argparse
import json
from pathlib import Path
import re
from urllib.request import urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name")
    parser.add_argument("bbox", type=int, nargs=4, help="Web Mercator metres W S E N")
    args = parser.parse_args()
    w, s, e, n = args.bbox
    if not (re.fullmatch(r"[A-Za-z0-9_-]+", args.name) and w < e and s < n
            and max(map(abs, args.bbox)) <= 20037508):
        parser.error("Invalid name or EPSG:3857 extent")
    factor = 3072 / max(e-w, n-s)
    width, height = round((e-w)*factor), round((n-s)*factor)
    if min(width, height) < 64:
        parser.error("Extent too narrow")
    url = ("https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?"
           "SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=BlueMarble_ShadedRelief_Bathymetry"
           f"&STYLES=&SRS=EPSG:3857&BBOX={w},{s},{e},{n}&WIDTH={width}&HEIGHT={height}&FORMAT=image/jpeg")
    dest = Path(__file__).resolve().parents[2] / "assets/geo" / (args.name + ".jpg")
    with urlopen(url, timeout=60) as response:
        data = response.read(25000000)
    if not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"):
        raise ValueError("Expected a complete JPEG from NASA GIBS")
    with dest.open("xb") as output:
        output.write(data)
    print(json.dumps({"mapLook":"satellite", "mapRaster":{"file":dest.name,
                      "bbox":args.bbox, "credit":"NASA GIBS / Blue Marble"}}))


if __name__ == "__main__":
    main()
