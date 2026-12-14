# Local extensions · API 1

Use trusted local code only. Preview executes JavaScript in Chromium with access to the local render server. The loader is not a sandbox. Keep credentials outside the project. The commands below run from the project root and require no Git account.

## Agent workflow

1. Read channel status, respect the selected mode, ask what is missing. Run `python3 shorts.py extension list` and `python3 shorts.py capabilities --style clean-illustration` before writing anything.
2. Reuse an existing component when possible. For a new feature create one folder using the CLI. Read just its manifest and scaffold. Edit only that folder. Use a lowercase ID unique across extension types. Describe it briefly in extension.json.
3. Before changing an existing extension run `python3 shorts.py extension edit cube-eye` to get its path and automatically back it up. Alternatively run `python3 shorts.py backup extensions cube-eye`. Save the returned backup ID. The backup and rollback commands accept `channels SLUG` to snapshot a channel. Snapshots are local and may include private content. No cache, environment variables or remote repository is required.
4. Validate syntax and files. Preview two actual frames without a voice key and show the result. The owner chooses before a channel changes. Neither validation nor preview approves anything.
5. On failure restore using `python3 shorts.py rollback extensions cube-eye BACKUP_ID`. This replaces only that folder and first saves its current contents as an undo snapshot. Restore only a snapshot you trust. If a channel depends on an extension, back up both independently. Keep a separate off-device backup for disk loss.

```sh
python3 shorts.py extension create character cube-eye
python3 shorts.py extension describe cube-eye
python3 shorts.py extension validate cube-eye
python3 shorts.py extension preview cube-eye
python3 shorts.py channel set-character studio cube-eye --visibility selected
```

The last command proposes a character at the character stage. Confirm the exact revision with the owner, then use the ordinary onboard approve command. On an existing channel use onboard revise with explicit permission because it reopens downstream decisions. With selected visibility, set `"presenter":true` in the desired scenes. Set `"presenterPose":"explain"` in a regular scene for a large custom presenter. Lite styles may choose the pose themselves.

## Authoring contract

Each directory is extensions/ID with extension.json containing api 1, kind and description. Discovery reads manifests without importing code. Names cannot shadow a built-in. Use the generated file as the working example. Layer modules are self-contained and export a synchronous `function draw(ctx, frame)`. Draw from absolute time on every call. Do not use timers, random state or network calls. Validation checks entry points and syntax. Preview is the runtime check.

| Kind | Create after `python3 shorts.py extension create` | Use |
|---|---|---|
| character | `character cube-eye` | index.mjs draws around (0,0) inside ±100. Use time, seconds, progress, accent, ink and optional mouth.open and mouth.wide. |
| component | `component score` | `{"type":"component","name":"ext.score","enter":"pop","props":{"size":240,"data":{}}}` |
| animation | `animation orbit` | `{"type":"component","name":"ext.orbit","in":0.1,"out":0.9,"props":{}}` |
| style | `style my-look` | Choose my-look at visual approval. Edit the generated HTML, browser renderer and style.json. No Python pipeline or Lite compiler. |
| font | `font my-face --file my-face.ttf` | Choose ext-my-face as the headline font in clean-illustration or a compatible custom style. Use an appropriately licensed TTF. |

Components and animations share the layer contract on component-enabled styles. Coordinates default to centre stage. Frame includes phase (eased 0–1), seconds, motion, color and props.size/data. Search with components search. Keep code changes inside the scaffold files so usage fingerprints track changes. Validate again before a real render.
