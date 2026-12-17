"""Convert local art into portable, data-only skins in the selected store."""
import base64
from io import BytesIO
from pathlib import Path

from PIL import Image
from .actors import definition, pair, save

PARTS = {"head", "torso", "upper", "lower", "thigh", "shin", "foot", "mouth", "blink", "closed", "round", "open", "wide"}
# Front-facing neutral T-pose, relative to nontransparent bounds.
CUTS = dict(head=[.31, 0, .69, .28], torso=[.31, .28, .69, .56],
            upper=[.69, .28, .84, .42], lower=[.84, .28, 1, .42],
            thigh=[.50, .56, .71, .76], shin=[.50, .76, .71, .94],
            foot=[.5, .94, .77, 1])


def read(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 12_000_000:
        raise ValueError("Expected local image up to 12 MB")
    with Image.open(path, formats=("PNG", "WEBP")) as source:
        if source.width * source.height > 16_000_000 or source.is_animated:
            raise ValueError("Use one still up to 16 MP")
        rgba = source.convert("RGBA")
    bounds = rgba.getchannel("A").getbbox()
    if not bounds:
        raise ValueError("Empty layer")
    return rgba.crop(bounds)


def encode(image):
    image.thumbnail((768, 768), Image.Resampling.LANCZOS)
    buf = BytesIO()
    image.save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def split(image, overrides):
    if set(overrides) - CUTS.keys():
        raise ValueError("Unknown body region")
    layers = {}
    for part, box in {**CUTS, **overrides}.items():
        x, y = pair(box[:2])
        u, v = pair(box[2:])
        if x >= u or y >= v:
            raise ValueError("Empty body region")
        tile = image.crop((round(x*image.width), round(y*image.height),
                           round(u*image.width), round(v*image.height)))
        bounds = tile.getchannel("A").getbbox()
        if not bounds:
            raise ValueError(f"Missing {part}. Calibrate cuts or supply layers.")
        layers[part] = encode(tile.crop(bounds))
    return layers


def import_actor(home, data):
    actor = definition(data)
    folder = Path(data["folder"]).resolve(strict=True)
    if not folder.is_dir():
        raise ValueError("Expected an art folder")

    def local(name):
        if not isinstance(name, str) or Path(name).name != name or '/' in name or '\\' in name:
            raise ValueError("Layer must be a file in the selected folder")
        return read(folder / name)

    layers = {}
    if "sheet" in data:
        source = local(data["sheet"])
        if source.getchannel("A").getextrema()[0] == 255:
            raise ValueError("Use a transparent T-pose or individual layers")
        layers = split(source, data.get("cuts", {}))
    for part, file in data.get("layers", {}).items():
        if part not in PARTS:
            raise ValueError("Unexpected layer")
        layers[part] = encode(local(file))
    if not layers:
        raise ValueError("Supply sheet or layers")
    actor.update(layers=layers, mouth=pair(data.get("mouth", [.5, .72])),
                 eyes=pair(data.get("eyes", [.5, .46])))
    return save(home, data['id'], actor)


ACTIONS = {"actor-import": import_actor}
