# Short video authoring

- Start with the requested episode and its channel.json. Legacy episodes default to map-and-story. Read docs/CHANNELS.md when adding a style or changing provider settings.
- For a new project use `python3 shorts.py channel create <slug> --name "<display name>"`. The default Canvas starter needs no private channel or episode assets. Use the explicit channel field on new episodes.
- For presenter and channel defaults, run `python3 shorts.py channel options` and `python3 shorts.py channel show <slug>`. Use `media search <name>` for logos and flags. Verify brand mentions in stills and use explicit scene media when the automatic match is missing or ambiguous.
- For a graphic, run `python3 shorts.py components search "<keyword>"` then `python3 shorts.py components describe <name>`. Copy the example into scene.elements. Query `components animations` for motion options. Use custom animation.mjs only when the available layers cannot express the shot.
- Check with `python3 shorts.py check <episode-dir>`. Preview with `python3 shorts.py stills <episode-dir> --variant egy --placeholder --at 0,1,2`. Placeholder timing is estimated. Inspect the result before paid narration.
- For code changes run `npm test`. For renderer changes also run `npm run test:render`. Keep generated output, credentials and API keys out of commits.
- Read the generated usage report after rendering. When matching authoring logs exist, follow docs/USAGE.md. Report missing comparisons explicitly and never invent token counts.
