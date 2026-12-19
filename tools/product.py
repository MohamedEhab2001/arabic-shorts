"""Build the customer archive exclusively from reviewed, enumerated source files."""
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile

from tools import channels


def files():
    yield from ("shorts.py","package.json","package-lock.json","requirements.txt",
                "AGENTS.md","library/components.mjs","docs/EXTENSIONS.md","docs/PRODUCT.md","docs/STORYTELLING.md")
    yield "docs/STUDIO.md"
    yield "docs/CHANNEL-PRODUCTION.md"
    yield "docs/ACTORS.md"
    yield "docs/PROJECTS.md"
    yield "docs/PERFORMANCE.md"
    yield "docs/QUALITY.md"
    yield "docs/REGRESSION.md"
    yield "docs/DYNAMICS.md"
    yield "docs/FILM.md"
    yield "docs/SIMULATION.md"
    yield "docs/collision.json"
    from tools.studio import MODULES
    for module in ("__init__", *MODULES):
        yield f"tools/studio/{module}.py"
    yield "tools/studio/preflight.mjs"
    yield "docs/KINEMATICS.md"
    yield "docs/LOOKDEV.md"
    yield "docs/ENVIRONMENT.md"
    yield "docs/SETS.md"
    yield "docs/DIRECTION.md"
    yield "docs/ENVIRONMENT-ASSETS.md"
    yield "docs/SHOT.md"
    yield "docs/POST.md"
    yield "docs/CHARACTER-PACKAGES.md"
    groups = {
        "library/sets": "index.mjs yard.mjs temple.mjs river.mjs build.mjs blend.py",
        "sdk/direction": "index.mjs",
        "tools/direction": "plan.mjs play.mjs example.json",
        "sdk/environment": "kit.mjs view.mjs focus.mjs marks.mjs glb.mjs",
        "tools/environment": "render.mjs png.mjs example.mjs assets.py registry.mjs",
        "sdk/physics": "travel.mjs contact.mjs",
        "sdk/quality": "stress.mjs reference.mjs space.mjs visibility.mjs anatomy.mjs replay.mjs gate.mjs",
        "sdk/performance": "acting.mjs contact.mjs index.mjs movement.mjs weight.mjs",
        "sdk/lighting": "daylight.json daylight.mjs match.mjs ground.mjs posed.mjs air.mjs contact.mjs index.mjs material.mjs projection.mjs shot.mjs surface.mjs",
        "sdk/mesh": "bend.mjs fabric.mjs hand.mjs limb.mjs proxy.mjs skin.mjs texture.mjs trace.mjs volume.mjs",
        "sdk/rig": "face.mjs gear.mjs hands.mjs illustration.mjs layers.mjs skeleton.mjs views.mjs",
        "tools/shot": """stage.mjs post.py post_audio.py master.py __init__.py quality.mjs advanced.mjs backends.py binding.py blender.py browser.mjs cache.py
        canvas.mjs delivery.py export.mjs finish.py manifest.py mesh.mjs mesh.py pipeline.py plants.mjs probe.mjs rig.py rig.schema.json schema.json""",
        "tools/blender": "comp.py",
        "tools/lookdev": "environment.py scatter.py paint.py measure.py bench.py depth.py example.json relief.py spec.py",
        "sdk/kinematics": "art-direction.mjs balance.mjs behavior.mjs carrier.mjs digits.mjs director.mjs dynamics.mjs expression.mjs fall.mjs follow.mjs index.mjs integrity.mjs interaction.mjs objects.mjs profile.mjs skeleton.mjs speech.mjs strike.mjs transition.mjs travel.mjs",
        "tools": """sequence.py production.py regression.py benchmark_frames.py prop_pass.py calibrate.py project.py voice_policy.py voice_compare.py actor_lab.py rubble.mjs liquid.py water.py sound.py copywriting.py whisper_words.py authoring.py channels.py cues.py character.html character.py components.py covers.py
        elevenlabs.py episode_animation.py episode_check.py extensions.py identity-preview.html
        library.js media.py onboarding.py originality.py photos.py plan.html product.py publisher.py
        start.py storytelling.py style_check.py usage.py workspace.py""",
        "sdk": "acting.mjs bake-cache.mjs containers.mjs curves.mjs extract.mjs film.mjs hand.mjs performance-face.mjs poses.mjs prop-pass.mjs shots.mjs spaces.mjs dynamics.mjs performance.mjs speech.mjs actor-lab.json device.mjs actor-check.mjs pose.mjs grip.mjs physics.mjs motion.mjs character.mjs component.mjs animation.mjs",
        "engine": """encoder.js project.js frame-cache.js capture.js cast.js characters.js city-atlas.js cover.js identity.mjs illus.js
        motion.js paths.js presenter.mjs runtime.mjs storytelling.mjs sets.js voice.js""",
        "assets/geo": "countries110.geojson countries50.geojson egypt10.geojson",
        "assets/flags": "LICENSE bd.svg eg.svg es.svg fr.svg gb.svg il.svg in.svg ru.svg us.svg",
    }
    for directory, entries in groups.items():
        for entry in entries.split():
            yield f"{directory}/{entry}"
    for family in ("Alexandria","Cairo","Lalezar","ReemKufi"):
        for suffix in (".ttf","-OFL.txt"):
            yield f"assets/fonts/{family}{suffix}"
    for style, extra in {"simulation":["art.mjs","math.mjs","contract.mjs","flight.mjs","planet.mjs","flood.mjs","starter.json"],
                         "mixed-scene":["stage3d.mjs","actor.mjs","physics.mjs","stage.mjs","figure.mjs","paper.mjs","starter.json"],"animated-maps":["pipeline.py","looks.json","raster.mjs","fetch_map.py"],"clean-illustration":[],
                         "cartoon-world-3d":["space.mjs","kitchen.mjs","props.mjs","starter.json"],
                         "canvas-demo":["starter.json"],"ink-pop":["lite.py","art.mjs","starter.json"]}.items():
        for name in ["style.json","render.html","renderer.mjs",*extra]:
            yield f"styles/{style}/{name}"


def package_file(path):
    source = channels.ROOT / path
    if not source.is_file() or source.resolve() != source.absolute():
        raise ValueError(f"Missing or linked product file: {path}")
    data = source.read_bytes()
    if path=="package.json":
        package = json.loads(data)
        package["scripts"] = {"test": "python3 shorts.py channel options"}
        data = json.dumps(package,indent=2).encode()
    if path in ("tools/channels.py","tools/onboarding.py"):
        # The original repository alone retains compatibility with pre-onboarding channels.
        import re
        data = re.sub(rb'^DEFAULT = .*$', b'DEFAULT = "default"', data, flags=re.M)
        data = re.sub(rb'^LEGACY = .*$', b'LEGACY = set()', data, flags=re.M)
    if path=="AGENTS.md":
        for guide in (b"START",b"CHANNELS",b"USAGE"):
            data = data.replace(b"docs/"+guide+b".md",b"README.md")
        data = b"Read README.md and docs/EXTENSIONS.md first. All channels require onboarding.\n" + b"\n".join(
            line for line in data.splitlines() if not line.startswith((b"- Start with", b"- For code changes")))
    return data


def export():
    out = channels.ROOT / "dist"
    if out.resolve() != out.absolute():
        raise ValueError("Invalid dist path")
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        archive = Path(tmp)/"shorts-engine.zip"
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
            for directory in ("channels/", "extensions/"):
                z.writestr(directory,b"")
            for name in files():
                z.writestr(name,package_file(name))
            z.writestr("README.md",package_file("docs/PRODUCT.md"))
            z.writestr("assets/photos/index.json",b"{}")
        with zipfile.ZipFile(archive) as z:
            if z.testzip():
                raise ValueError("Corrupt archive")
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        target = out/f"shorts-engine-{digest[:12]}.zip"
        archive.replace(target)
    return {"archive":str(target),"sha256":digest,"channels":0,"extensions":0}


def register(sub):
    sub.add_parser("product").add_subparsers(dest="action",required=True).add_parser("export")
