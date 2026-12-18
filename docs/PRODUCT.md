# Shorts Engine

## البداية

فك الضغط وافتح المجلد في مساعد برمجي يقدر يقرأ ويعدّل ملفات محلية ويشغّل أوامر. بعد التثبيت، ابدأ بالرسالة دي.

> اقرأ AGENTS.md ودليل الإضافات. ابدأ قناة جديدة معايا خطوة بخطوة واسألني عن وضع العمل. اعرض كل اقتراح قبل ما أعتمده. استخدم الإضافات المحلية لأي تخصيص وخد نسخة احتياطية قبل التعديل.

## Local setup

Install Python 3.11+, Node.js 20+ with npm and FFmpeg including ffprobe. Run inside a Python virtual environment. On Windows replace python3 with python.

```sh
python3 -m pip install -r requirements.txt
npm ci
npx playwright install chromium
python3 shorts.py
python3 shorts.py onboard begin studio
```

Alternatively set CHROMIUM_PATH to a compatible Chromium executable. Initial installation needs the dependency downloads. Templates, previews and editing run locally. Paid providers and publishing are optional. Do not paste secrets into a project or chat. Set provider keys via the environment only when needed.

## Start with zero channels

Choose light (local artwork) or advanced (optional external generation). Run `python3 shorts.py onboard mode studio light` for Light. Status shows the next question and required fields. For example, put the actual name, idea, audience and goal in a JSON object in discovery.json.

```sh
python3 shorts.py onboard status studio
python3 shorts.py onboard propose studio discovery discovery.json
python3 shorts.py onboard approve studio discovery REVISION
python3 shorts.py onboard preview studio
```

Review each proposal before approval. Continue through visual identity, character, motion, voice, content and assessment. A logo can wait, and a presenter can be none. Use channel options, character options, media search and capabilities for discovery. For forecast inputs include setup_tokens, episodes, engine_per_episode and standalone_per_episode. Coverage is independent of measured token savings.

Create channels/studio/episodes/intro/episode.json with an explicit channel. For a two-shot Clean Illustration smoke test use your chosen narration and replace this sample.

```json
{"channel":"studio","id":"intro","title":"تجربة","scenes":[
 {"id":"one","headline":"إزاي ده بيشتغل؟","say":{"egy":"بص هنا."},"elements":[{"type":"component","name":"marker.pulse","props":{}}]},
 {"id":"two","headline":"خطوة بخطوة","say":{"egy":"نجرب مع بعض."},"elements":[{"type":"component","name":"number.counter","props":{"to":10}}]}
]}
```

Use check, then stills with --placeholder --at 0.5,2.5 for silent previews. Use build EPISODE --pilot --variant egy for the narrated trial after seven approvals. For a finished recording append --narration voice.wav --scene-starts 0 1.5 with your actual start time for each scene. Review the MP4 before approving the pilot. Publishing always requires separate permission. Never infer measured savings without paired logs.

See docs/EXTENSIONS.md for customer changes and recovery. The distribution includes no channels, episodes, customer extensions or credentials. Source files are editable. This archive does not bundle external API accounts or dependencies. Review relevant licenses before redistribution. Font notices accompany the fonts, flag notices accompany the flags and map data uses Natural Earth. Check usage rights for individual third-party marks.

For animated-maps, run `python3 shorts.py maps capabilities`. Use the returned scene
fragment with the matching caption or remove onWord. A component can also use
onWord instead of in for a unique caption word. Placeholder timing is estimated.

Optional per-channel strategy, rendering, metrics and review commands are documented in `docs/STUDIO.md`.

## Character shot export

For an optional standalone animation with local media and timed speech see the shot guide in `docs/SHOT.md`. The default Light path needs no Blender installation. Advanced adds WebGL2 and Cinematic adds Blender relief lighting. Keep client art modules, audio, scene manifests and caches in separate private folders.

To fit a new character to an existing role, start with the guide in `docs/CHARACTER-PACKAGES.md`. A local package can be exchanged without editing the engine.
