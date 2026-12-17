"""Select a private data directory independently of the engine checkout."""
import argparse
import json
import os
from pathlib import Path
import shutil
import tempfile

ENGINE = Path(__file__).resolve().parents[1]
MARKER = "shorts-project.json"
FOLDERS = ("channels", "extensions", "episodes", "cache", "out", ".snapshots", "assets", "assets/photos")


def location(path):
    root = Path(path).resolve()
    if root == ENGINE or ENGINE in root.parents or root in ENGINE.parents:
        raise ValueError("Keep the project outside the engine directory")
    return root


def validate(path):
    root = location(path)
    marker = root / MARKER
    if not marker.is_file() or marker.resolve() != marker:
        raise ValueError(f"Missing project marker in {root}")
    config = json.loads(marker.read_text(encoding="utf-8"))
    if config != {"version": 1} or type(config["version"]) is not int:
        raise ValueError("Unsupported project version")
    for name in FOLDERS:
        folder = root / name
        if folder.resolve() != folder or (folder.exists() and not folder.is_dir()):
            raise ValueError(f"Invalid project directory: {folder}")
    for base in ("channels", "extensions"):
        directory = root / base
        if directory.exists() and any(p.resolve() != p for p in directory.iterdir()):
            raise ValueError(f"Linked directory in {base}")
    return root


def data_root(engine):
    if "SHORTS_PROJECT" not in os.environ:
        return engine
    path = Path(os.environ["SHORTS_PROJECT"])
    if not path.is_absolute():
        raise ValueError("SHORTS_PROJECT needs an absolute path")
    return validate(path)


def initialize(path):
    root = location(path)
    root.mkdir(parents=True, exist_ok=True)
    if any(root.iterdir()):
        raise ValueError("Choose a new or empty project directory")
    for name in FOLDERS:
        (root / name).mkdir()
    (root / "assets/photos/index.json").write_text("{}\n", encoding="utf-8")
    (root / MARKER).write_text('{"version":1}\n', encoding="utf-8")
    return root


def import_item(path, kind, name, source=ENGINE):
    from tools.channels import slug
    manifest = {"channels": "channel.json", "extensions": "extension.json"}[kind]
    folder = Path(source).resolve() / kind / slug(name)
    target = validate(path) / kind / name
    if target.exists() or target.is_symlink():
        raise ValueError(f"Already exists: {target}")
    if kind == "channels" and (folder / "onboarding.json").is_file():
        manifest = "onboarding.json"
    if not (folder / manifest).is_file() or folder.resolve() != folder or folder in target.parents:
        raise ValueError(f"Invalid source: {folder}")
    for child in folder.rglob("*"):
        if child.resolve() != child or not (child.is_file() or child.is_dir()):
            raise ValueError(f"Unsupported link or special file: {child}")
    target.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        draft = Path(temp) / "data"
        shutil.copytree(folder, draft, ignore=shutil.ignore_patterns(".git", ".env*", "__pycache__"))
        draft.rename(target)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for cmd in ("init", "import-channel", "import-extension"):
        sub = commands.add_parser(cmd)
        sub.add_argument("path", type=Path)
        if cmd != "init":
            sub.add_argument("name")
            sub.add_argument("--source", type=Path, default=ENGINE)
    args = parser.parse_args()
    try:
        if args.command == "init":
            print(initialize(args.path))
        else:
            print(import_item(args.path, args.command.split("-")[1] + "s", args.name, args.source))
    except (ValueError, OSError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
