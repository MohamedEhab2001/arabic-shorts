"""Build a camera-relative relief from aligned paint layers, back to front.

Optional offline asset preparation. Units are metres. Images must be RGBA.
"""
from pathlib import Path
import math

import numpy as np
from PIL import Image


def depth_field(layers, metres_per_pixel, softness=4):
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    if not math.isfinite(metres_per_pixel) or metres_per_pixel <= 0:
        raise ValueError('Invalid image scale')
    if not math.isfinite(softness) or softness < 0:
        raise ValueError('Invalid blur')
    field = None
    for path, base, gain in layers:
        if not all(math.isfinite(x) and x >= 0 for x in (base, gain)):
            raise ValueError('Invalid layer profile')
        with Image.open(Path(path)) as image:
            if image.mode != 'RGBA':
                raise ValueError('Expected RGBA')
            mask = np.asarray(image.getchannel('A')) >= 128
        if field is None:
            field = np.zeros(mask.shape, dtype=np.float32)
        if field.shape != mask.shape:
            raise ValueError('Layer dimensions disagree')
        if not mask.any():
            continue
        y, x = np.nonzero(mask)
        crop = np.s_[y.min():y.max()+1, x.min():x.max()+1]
        local = mask[crop]
        distance = distance_transform_edt(np.pad(local, 1))[1:-1, 1:-1]
        height = base + gain * metres_per_pixel * distance
        field[crop][local] = height[local]
    if field is None or not field.any():
        raise ValueError('Empty relief')
    return gaussian_filter(field, softness)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('layers', nargs='+', type=Path)
    parser.add_argument('--metres-per-pixel', type=float, required=True)
    parser.add_argument('--softness', type=float, default=4)
    args = parser.parse_args()
    if args.output.suffix != '.npy':
        parser.error('Use an unused .npy path')
    # A mild bias keeps the foreground forward at seams.
    layers = [(p, .002 * i, .4) for i, p in enumerate(args.layers)]
    result = depth_field(layers, args.metres_per_pixel, args.softness)
    with args.output.open('xb') as file:
        np.save(file, result, allow_pickle=False)
