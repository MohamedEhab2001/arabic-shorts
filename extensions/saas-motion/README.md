# Product motion layers

Use on a component-enabled style. These overlays draw on a centered canvas and do not capture live interfaces. Place them after the footage. Keep customer recordings, scripts and branding in the local project.

```json
{"type":"component","name":"ext.saas-motion","props":{"size":820,"data":{"mode":"heading","lines":["عنوان","سطر تاني"],"fontSize":104,"colors":["#162138","#4466CC"],"start":0.2}}}
```

Times are in scene seconds. Set size to the text width or circle diameter. Use heading for staggered text (delay per line, duration per reveal), focus for a fading click ring or wipe for a growing solid circle that holds. Set layer position at the target. Use direction ltr for Latin text. The selected font must already be loaded.

Run from the project root with the usual browser dependencies installed.

```sh
node extensions/saas-motion/test.mjs
python3 shorts.py extension validate saas-motion
python3 shorts.py extension preview saas-motion
```
