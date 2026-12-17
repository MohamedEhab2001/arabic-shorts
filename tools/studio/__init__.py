"""Channel-scoped workflows. Only explicit, built-in handlers can run."""
import importlib
import json
import math
from pathlib import Path
import sqlite3
import subprocess

from tools import channels

MODULES = (
    "actors",
    "rig_import",
    "local_ai",
    "mixer",
    "bake",
    "budget",
    "distribution",
    "chapters",
    "learning",
    "figure",
    "paper",
    "quality",
    "motion",
    "assets",
    "director",
    "research",
    "metrics",
    "strategy",
)


def handlers():
    actions = {}
    for name in MODULES:
        for action, handler in importlib.import_module(f"{__name__}.{name}").ACTIONS.items():
            if action in actions:
                raise RuntimeError(f"Duplicate studio action: {action}")
            actions[action] = handler
    return actions


def register(sub):
    parser = sub.add_parser("studio", help="Offline channel workflows (docs/STUDIO.md)")
    parser.add_argument("channel")
    parser.add_argument("action", choices=sorted(handlers()))
    parser.add_argument("request", type=Path, nargs="?", help="JSON object")


def scope(key):
    channel = channels.data_root() / "channels" / channels.slug(key)
    root = channel / ".studio"
    if root.resolve() != root.absolute():
        raise ValueError("Linked channel or studio")
    channels.read(channel / "channel.json")
    root.mkdir(exist_ok=True, mode=0o700)
    return root


def number(value, minimum=0, maximum=math.inf):
    if type(value) not in (int, float) or not math.isfinite(value) or not minimum <= value <= maximum:
        raise ValueError(f"Expected finite number in [{minimum}, {maximum}]")
    return value


def text(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Expected non-empty text")
    return value.strip()


def run(parser, args):
    try:
        data = channels.read(args.request) if args.request else {}
        result = handlers()[args.action](scope(args.channel), data)
        print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))
    except (KeyError, ValueError, IndexError, TypeError, AttributeError, OverflowError,
            OSError, sqlite3.Error, subprocess.CalledProcessError) as exc:
        parser.error(f"{args.action}: {exc}")
