"""Optional, absolute-time character shot renderer."""
from dataclasses import dataclass
from pathlib import Path

TIERS = ("light", "advanced", "cinematic")


@dataclass(frozen=True)
class Request:
    source: Path
    output: Path
    backend: str = "light"
    art: Path | None = None
    strict: bool = False
    cache: Path | None = None
    cast: tuple = ()


def dispatch(request, drivers):
    if request.backend not in TIERS:
        raise ValueError(f"Unknown backend {request.backend}")
    if request.backend not in drivers:
        raise RuntimeError(f"Unavailable backend {request.backend}")
    return drivers[request.backend](request)


def register(sub):
    r = sub.add_parser("rig", help="Create or validate a character package")
    r.add_argument("operation", choices=("init","check","lock","mesh"))
    r.add_argument("directory", type=Path)
    r.add_argument("--name")
    r.add_argument("--output", type=Path, help="New directory for mesh guides")
    p = sub.add_parser("shot", help="Render a local character shot")
    p.add_argument("source", type=Path)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--cast", action="append", default=[], metavar="ROLE=DIRECTORY")
    p.add_argument("--art", type=Path, help="Trusted local artwork module")
    p.add_argument("--backend", choices=(*TIERS, "auto"), default="light")
    p.add_argument("--strict", action="store_true", help="Disallow quality fallback")
    p.add_argument("--cache", type=Path, help="Private local render cache")


def run(args):
    if args.cmd == "rig":
        from . import rig
        return rig.run(args)
    from .pipeline import render
    return render(Request(**{k: getattr(args, k) for k in Request.__annotations__}))
