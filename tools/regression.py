"""Opt-in visual regression checks independent of any rendering backend."""
import argparse
import hashlib
import html
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def snapshot(folder, destination, reviewer=None):
    """Store immutable references. No implicit approvals or automatic refresh."""
    source, target = Path(folder), Path(destination)
    files = sorted(source.rglob("*.png"))
    if not files or not source.is_dir():
        raise ValueError("Supply PNG frames")
    if reviewer is not None and not reviewer.strip():
        raise ValueError("Missing reviewer")
    target.mkdir(parents=True, exist_ok=False)
    records = {}
    for file in files:
        if not file.resolve().is_relative_to(source.resolve()):
            raise ValueError("Outside source")
        name = file.relative_to(source).as_posix()
        copy = target / name
        copy.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(file) as im:
            im.convert("RGBA").save(copy)
        records[name] = digest(copy)
    data = dict(version=1, reviewer=reviewer, frames=records)
    (target / "index.json").write_text(json.dumps(data, indent=2))
    return data


def references(folder):
    root = Path(folder)
    meta = json.loads((root / "index.json").read_text())
    if meta["version"] != 1 or not meta["frames"]:
        raise ValueError("Invalid reference set")
    for name, checksum in meta["frames"].items():
        path = root / name
        if not path.resolve().is_relative_to(root.resolve()) or digest(path) != checksum:
            raise ValueError("Invalid reference " + name)
    return meta


def compare(reference, current, output, tolerance=3):
    if not 0 <= tolerance <= 255:
        raise ValueError("Invalid channel tolerance")
    data = references(reference)
    output = Path(output)
    output.mkdir(exist_ok=True, parents=True)
    issues = []
    for name in data["frames"]:
        candidate = Path(current) / name
        if not candidate.is_file():
            issues.append(dict(frame=name, reason="missing"))
            continue
        with Image.open(Path(reference) / name) as a, Image.open(candidate) as b:
            if a.size != b.size:
                issues.append(dict(frame=name, reason="size"))
                continue
            # Compare premultiplied color and coverage, ignoring invisible RGB.
            x = np.asarray(a.convert('RGBa'), dtype='int16')
            y = np.asarray(b.convert('RGBa'), dtype='int16')
            delta = np.abs(x-y).max(axis=2)
            rows, cols = np.where(delta > tolerance)
            if not len(rows):
                continue
            box = [int(v) for v in (cols.min(), rows.min(), cols.max(), rows.max())]
            img = b.convert("RGBA")
            img.paste((255, 34, 75, 255), mask=Image.fromarray((delta > tolerance).astype('uint8')*170), box=(0,0,*img.size))
            ImageDraw.Draw(img).rectangle(box, outline="yellow", width=2)
            file = f"diff-{len(issues):04}.png"
            img.save(output / file)
            issues.append(dict(frame=name, reason="pixels", box=box, pixels=len(rows), image=file))
    for path in sorted(Path(current).rglob("*.png")):
        name = path.relative_to(current).as_posix()
        if name not in data["frames"]:
            issues.append(dict(frame=name, reason="unexpected"))
    result = dict(frames=len(data["frames"]), reviewer=data["reviewer"], issues=issues,
                  status="FAIL" if issues else "PASS" if data["reviewer"] else "REVIEW")
    (output/"comparison.json").write_text(json.dumps(result, indent=2))
    return result


def dashboard(folder, results):
    """Emit a static, script-free report. Only PASS permits release."""
    if not results:
        raise ValueError('Empty gate')
    status = 'PASS'
    rows = []
    for label, result in results.items():
        state = result['status']
        if state not in ('PASS', 'FAIL', 'REVIEW'):
            raise ValueError('Invalid status')
        if state == 'FAIL' or (state == 'REVIEW' and status == 'PASS'):
            status = state
        detail = []
        for issue in result.get('issues', []):
            image = issue.get('image', '')
            desc = ' · '.join(str(issue[k]) for k in ('actor','frame','kind','code','reason','box') if k in issue)
            detail.append('<p>'+html.escape(desc)+'</p>')
            if image.startswith('diff-') and image.endswith('.png') and image[5:-4].isdigit():
                detail.append(f'<img alt="Changed pixels" src="{image}">')
        rows.append(f'<section><b class="{state}">{state}</b><h2>{html.escape(label)}</h2>'
                    f'<p>{html.escape(str(result.get("detail", "")))}</p>'+''.join(detail)+'</section>')
    page = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Release checks</title><style>
body{background:#0d2227;color:#eff7ec;margin:6% auto;width:90%;max-width:960px;font:16px/1.6 system-ui}
section{background:#133137;margin:12px 0;padding:16px;border-radius:12px}
img{width:100%}b{float:right}.PASS{color:#67e6bd}.FAIL{color:#ff9781}.REVIEW{color:#ffce78}
h2{font-size:17px;margin:0}p{overflow-wrap:anywhere;margin:5px 0}</style>"""
    folder = Path(folder)
    folder.mkdir(exist_ok=True, parents=True)
    (folder/'index.html').write_text(page+f'<h1>Release checks · {status}</h1>'+''.join(rows), encoding='utf-8')
    (folder/'release.json').write_text(json.dumps(dict(status=status, results=results), indent=2))
    return status


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest='action', required=True)
    create = sub.add_parser('snapshot')
    create.add_argument('source', type=Path)
    create.add_argument('reference', type=Path)
    create.add_argument('--reviewer')
    run = sub.add_parser('check')
    run.add_argument('reference', type=Path)
    run.add_argument('current', type=Path)
    run.add_argument('output', type=Path)
    run.add_argument('--tolerance', type=int, default=3)
    run.add_argument('--rig', type=Path, action='append', default=[])
    args = cli.parse_args()
    if args.action == 'snapshot':
        snapshot(args.source, args.reference, args.reviewer)
        return 0
    for base in (args.current, args.reference):
        if args.output.resolve().is_relative_to(base.resolve()):
            cli.error('Use a separate output folder')
    results = {'Visual comparison': compare(args.reference, args.current, args.output, args.tolerance)}
    for index, path in enumerate(args.rig):
        data = json.loads(path.read_text())
        if type(data['checked']) is not int or data['checked'] < 1 or not isinstance(data['issues'], list):
            raise ValueError('Missing stress test records')
        results[f"{index+1}. {data['id']}"] = dict(status='FAIL' if data['issues'] else 'PASS',
            issues=data['issues'], detail=f"{data['checked']} poses")
    state = dashboard(args.output, results)
    print(state)
    return {'PASS':0, 'FAIL':1, 'REVIEW':2}[state]


if __name__ == '__main__':
    raise SystemExit(main())
