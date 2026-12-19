"""CPU display pass benchmark. Timings exclude decoding, encoding and scene creation."""
import argparse
import json
import os
import time
from pathlib import Path
from PIL import Image
from tools.shot.post import grade, finish


def rss():
    stat = Path('/proc/self/statm')
    if stat.exists():
        return int(stat.read_text().split()[1])*os.sysconf('SC_PAGE_SIZE')/2**20
    return None


def measure(image, width, count):
    if count < 1 or width < 16:
        raise ValueError('Invalid test dimensions')
    plate = image.convert('RGB').resize((width, width*9//16))
    def draw(n):
        return finish(grade(plate, 'golden', .65), seed=n, grain=.016)
    draw(0)
    samples = []
    start, cpu = time.perf_counter(), time.process_time()
    for index in range(count):
        frame = draw(index)
        assert frame.size == plate.size
        if index % max(1, count//10) == 0 or index == count-1:
            samples.append(rss())
    elapsed = time.perf_counter()-start
    return dict(size=plate.size, frames=count, wallSeconds=elapsed, cpuSeconds=time.process_time()-cpu,
                fps=count/elapsed, rssMiB=samples)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image')
    parser.add_argument('--width', type=int, default=1280)
    parser.add_argument('--frames', type=int, default=60)
    args = parser.parse_args()
    with Image.open(args.image) as im:
        print(json.dumps(measure(im, args.width, args.frames)))
