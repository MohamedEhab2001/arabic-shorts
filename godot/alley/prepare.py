"""Fetch pinned CC0 assets only on cache miss. No dependencies outside Python 3."""
from pathlib import Path
from hashlib import sha256
import json, urllib.request, time
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parent
def fetch(pair):
    name, meta = pair
    path = ROOT / 'assets' / name
    if path.exists() and sha256(path.read_bytes()).hexdigest() == meta['sha256']:
        return
    for attempt in range(3):
        try:
            with urllib.request.urlopen(meta['url'], timeout=45) as response:
                data = response.read()
            if sha256(data).hexdigest() != meta['sha256']:
                raise ValueError('Asset changed at source: ' + name)
            path.write_bytes(data)
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2)
if __name__ == '__main__':
    (ROOT/'assets').mkdir(exist_ok=True)
    files = json.loads((ROOT/'sources.json').read_text())
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, files.items()))
    print('Verified', len(files), 'source files')
