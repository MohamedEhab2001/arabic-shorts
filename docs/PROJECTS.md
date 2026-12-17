# Keep projects outside the checkout

Use one private directory per production and one shared engine checkout.
Run these commands from the checkout in PowerShell. Use a separate shell per project.

```powershell
python -m tools.project init D:\VideoProjects\series-a
$env:SHORTS_PROJECT = 'D:\VideoProjects\series-a'
python shorts.py channel create series-a --style mixed-scene
python shorts.py onboard status series-a
python shorts.py extension list
```

For an existing project with a shorts-project.json marker, set the variable and skip
initialization and channel creation. The variable must be an absolute path. Relative
arguments to shorts.py are resolved from that project. For direct Node invocations
use explicit input and output paths. Use an explicit channel ID in episode JSON.

Profiles, media, approvals, actor revisions, history, extensions, photos, voice
cache, snapshots and renders belong to the project. Use the default ledger to
keep publication history local. SHORTS_LEDGER explicitly overrides that location.
Built-in styles, fonts, flags, SDK, engine code and installed packages come from
the checkout. Updating the checkout leaves the project alone. Back it up separately.
Only run trusted project code. Extensions execute JavaScript, and the directory
selection provides data separation, not a security sandbox.

## Copy existing material

Start with a new project. Import one selected folder at a time.
The source defaults to the checkout. An alternative source is the directory
that contains channels or extensions. Existing destinations are rejected.

```powershell
python -m tools.project import-channel D:\VideoProjects\series-b series-b --source D:\Previous
python -m tools.project import-extension D:\VideoProjects\series-b my-style --source D:\Previous
```

Copy any separate episodes and licensed photos with their index into episodes
and assets/photos respectively. Keep the source until you verify the copy.
Legacy profiles without onboarding need review before production. An imported
name alone grants no approval. Use channel-specific media under channels/ID/media.
Keep credentials outside the project and outside Git.

## Return to repository mode

```powershell
Remove-Item Env:SHORTS_PROJECT -ErrorAction SilentlyContinue
python shorts.py product export
```

The original repository paths remain available for older projects and regression
tests. Run tests in this mode. The customer archive includes the loader and
shared code, with empty channel and extension directories. It excludes project
media, scripts, and render output. See [actor workflows](ACTORS.md) for the
small synthetic benchmark. A production scene needs its own timeline and assets.
