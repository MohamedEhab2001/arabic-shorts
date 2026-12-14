# Measuring token savings

Successful builds and previews write a local report alongside the output.
`make` and `build` write `<stem>.usage.json`. Preview reports use
`<stem>.stills.usage.json`. Each replaces only the last report of its kind.

- The render timer covers narration through video and subtitles or stills.
  It excludes authoring, preflight, separate cover rendering and publishing.
- Speech counts separate submitted and locally cached text characters by provider.
  These count submitted text including retries, independent of invoice units.
- Gemini call totals come from usageMetadata.totalTokenCount for synthesis
  and transcription. A missing count makes the total unknown. No calls means
  zero Gemini tokens for this render. External authoring remains separate.

## Optional paired experiment

1. Run two fresh agent sessions with the same model version, brief, assets,
   output constraints and quality rubric. Use the engine in one and have the
   other produce an equivalent result independently. Include tool results,
   revisions, failed attempts and all request totals in each authoring budget.
   Keep speech and image generation outside both authoring budgets.
2. Review the two videos against the same rubric. If comparable, take totals
   from the agent's actual usage logs. Use the same counting convention in
   both sessions. Do not infer consumption from source file lengths.
3. Have the agent or operator write `authoring.egy.json` beside episode.json
   for the egy variant. Copy the digest from the render report. This example
   uses synthetic counts only.

```json
{
  "episode_sha256": "digest-from-report",
  "same_brief_and_quality": true,
  "engine": {"model": "identical-model-version", "total_tokens": 400},
  "standalone": {"model": "identical-model-version", "total_tokens": 1000}
}
```

4. Run `python3 shorts.py usage episodes/ecuador --variant egy` to refresh an
   existing report without rebuilding. Append `--placeholder` for a placeholder
   build. Future builds also pick up the file automatically. The digest covers
   the episode, resolved profile, variant, FPS and local animation source.
   Repeat the experiment after changes to shared tools or assets.

The reported percentage is 100 × (standalone − engine) / standalone.
Negative values indicate increased usage. Missing, stale, invalid or
incomparable data yields null. The comparison relies on supplied totals
and the reviewer's quality judgment. It does not independently verify logs
or access the agent's account. Keep raw logs, prompts and secrets private.
