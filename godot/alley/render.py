"""Run A/B/C from a checkout with only Python and Godot installed."""
import argparse
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import webbrowser

from prepare import ROOT, fetch

parser = argparse.ArgumentParser()
parser.add_argument('--godot', default=os.environ.get('GODOT_BIN', 'godot'))
parser.add_argument('--check', action='store_true', help='Headless scene validation only')
parser.add_argument('--preview', action='store_true', help='Use keys 1, 2 and 3 to switch styles')
args = parser.parse_args()
exe = shutil.which(args.godot.strip('"'))
if not exe:
    sys.exit('Set GODOT_BIN to the full path of the Godot 4.8 console executable or use --godot PATH.')
os.chdir(ROOT)
out = ROOT / 'renders'
out.mkdir(exist_ok=True)
(out / '.gdignore').touch()
for pair in json.loads((ROOT/'sources.json').read_text()).items():
    fetch(pair)

def run(*arguments):
    subprocess.run([exe, '--path', str(ROOT), *arguments], check=True)

run('--headless', '--import')
run('--headless', '--', '--check')
if args.check:
    sys.exit(0)
if args.preview:
    run()
    sys.exit(0)
log = out / 'capture.json'
log.unlink(missing_ok=True)
run('--audio-driver', 'Dummy', '--', '--render')
report = json.loads(log.read_text(encoding='utf-8'))
if len(report['files']) != 3:
    sys.exit('Missing capture')
data = set()
for capture in report['files']:
    png = (out / capture['file']).read_bytes()
    if png[:8] != b'\x89PNG\r\n\x1a\n' or struct.unpack('>II', png[16:24]) != (1080, 1920):
        sys.exit('Invalid PNG: ' + capture['file'])
    data.add(png)
if len(data) != 3:
    sys.exit('Identical images detected. Review graphics driver and logs.')
print('Device:', report['device'])
print('Results:', out)
webbrowser.open((ROOT/'compare.html').as_uri())
