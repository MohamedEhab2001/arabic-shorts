# Start a channel

After installation, run `python3 shorts.py` in a terminal. The Arabic interview
asks for a name, folder ID, idea, audience, style, presenter and required
features. It shows the plan before writing. A bare command with no terminal
returns the questions as JSON. Existing explicit commands keep their behavior.
The engine creates a new folder exclusively. Keep older channels under their
original names when starting over.

## Use an external AI

The caller interprets the idea and asks the questions. The CLI does not call
a model. These commands work without narration keys or a configured channel.

```sh
python3 shorts.py start --questions
python3 shorts.py capabilities --style ink-pop --presenter guide
python3 shorts.py character options
python3 shorts.py plan examples/men-gowwa.brief.json --html plan.html
python3 shorts.py start --brief examples/men-gowwa.brief.json --as studio --apply
python3 shorts.py channel preview studio
python3 shorts.py plan channels/studio/brief.json
```

Use `--brief -` or `plan -` for JSON on stdin. An agent should ask for
missing context only, then translate each concrete need into an ID from the
selected style's capabilities. Identify optional ideas and show the user how
the score changes. Use explicit asset IDs from `media search`. Record novel
work as `build:<description>` or `editorial:<description>`. Use the original
phrase if the mapping is uncertain. Missing presets, external services and
creative judgment require separate consideration. The engine will not
generate new code from the brief. An agent can extend the local copy and
replace build entries with their installed feature IDs after testing.

The saved brief records the initial assumptions. channel.json controls current
appearance and rendering. Revise brief.json when requirements change. A
style with a starter ships a sample episode. Replace its example story before
publishing. See [styles and media](CHANNELS.md) for logo selection.

## Read the assessment

Use an array of unique requirement IDs for equal weights or a map like
`{"captions":2,"script":1,"shot:quiz":1}` for explicit priorities. Weights
are integers from 1 to 1000. All rows remain in the denominator. A request
counts exactly once. The engine checks installed style manifests, shot and
component registries, and selected media alongside declared pipeline features.
This checks feature support. Run check and a preview to verify the environment.

- ready means supported directly.
- setup needs configuration, assets or a service credential.
- build identifies new implementation work.
- editorial covers work repeated for each episode.
- review means the mapping or compatibility needs clarification.

Coverage after setup combines ready and setup. The build share measures
requirements, not lines of code, time or token savings. A quiz in Ink Pop
specifically uses the send, delivered and read counts. It is not a universal
question format.

## Savings

The optional forecast takes explicit assumptions. For example, these are
synthetic values for testing the calculation.

```json
{"forecast":{"episodes":3,"standalone_per_episode":1000,"engine_per_episode":600,"setup_tokens":800}}
```

Net saved tokens equal episodes × (standalone − engine) − setup. This example
saves 400 tokens across three episodes. Negative values show extra usage.
Count the same work and model on both sides. Include feature development and
initial configuration once. Keep speech, image generation and compute
separate. Without estimates there is no predicted percentage. The offline
HTML calculator works without assumptions and starts with empty fields.

To display a supplied paired experiment separately, follow [USAGE.md](USAGE.md)
and run `python3 shorts.py plan BRIEF.json --benchmark EPISODE_FOLDER`.
Specify the original `--variant` and `--fps` when different from defaults.
The command verifies the fingerprint, model and quality declaration. The
caller supplies logs and judges quality. A benchmark from one episode does
not establish savings for all future episodes.

## Build the presenter

```sh
python3 shorts.py character edit studio
python3 shorts.py character set studio --file character.json
python3 shorts.py character set studio --hair crop --outfit hoodie --shirt '#3457dd'
python3 shorts.py channel preview studio
```

Open the exported HTML locally. The face and pointing modes share code with
the renderer. Pause the simulated speech to review details. Save the JSON
design, then import it in the CLI. The editor cannot write into a repository
from the browser. Only the guide has customizable features. Applying a design
selects guide and preserves voice, logo and visibility. Set visibility to
always for all shots or mark selected scenes with `"presenter":true`.
On regular or Lite scenes, use `"character":{"expression":"surprised","motion":"lively"}`
to vary the performance. Still motion keeps audio-driven mouth movement.
