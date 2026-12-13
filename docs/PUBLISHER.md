# Social Publisher

The existing `make` and `publish` commands keep their local-only behavior.
Run these from the repo root with FFmpeg and ffprobe installed.

```sh
python3 shorts.py distribute episodes/ecuador
python3 shorts.py distribute episodes/cairo-name --video /path/to/Cairo-Hammam-v2.mp4
python3 shorts.py distribute episodes/ecuador --status
```

Review the MP4 and the three caption files in `out/<episode>/`.
The JSON manifest includes the absolute path, SHA-256, media checks and account IDs.
Use the same `--video` and `--variant` options for each step. Each preparation replaces the local
manifest and text files for that variant. Keep approved cuts outside the render directory.
A non-silent soundtrack can still lack narration. Listen to the voice, check maps and
captions, verify rights and any platform disclosures before publishing.

Each episode may supply a `social` object keyed by `facebook`, `instagram`, `tiktok` with full
caption strings. Otherwise the title, description and up to four tags are used. Asset credits
are appended automatically. Edit the episode metadata and prepare again to change the copy.

## Browser workflow

Check the destination account's published and scheduled items first. Upload the reviewed
file, paste the matching caption, and verify the result. Record an external post by its
confirmed ID, for example with `--record facebook --post-id "$POST_ID"` on the same command.
Recording sends no network requests. It blocks accidental API submission for that entry.

## Optional API submission

Configure credentials through a secret manager or process environment. Never commit tokens.
Prepare again after setting account IDs. Each invocation submits to exactly one destination
immediately. There is no background timer or automatic retry.

| Destination | Environment | Result |
|---|---|---|
| Facebook | `FB_PAGE_ID`, `FB_PAGE_TOKEN` with Page posting access | Transfers the local video to Meta and requests publication. Verify the submitted video ID after processing. |
| Instagram | `IG_USER_ID`, `IG_PAGE_TOKEN`, `IG_VIDEO_URL` | Uses Instagram API with Facebook Login for a linked professional account. Checks the HTTPS video against the local file, waits for the container, then publishes. |
| TikTok | `TIKTOK_OPEN_ID`, `TIKTOK_TOKEN` with user.info.basic and video.upload | Transfers to the creator inbox. Finish in TikTok with the prepared caption and review privacy and disclosures. |

Supply an immutable, operator-controlled Instagram URL accessible to Meta without cookies or redirects.
Keep it live through processing. The publisher does not host the video or obtain OAuth grants.
Use only your own approved IDs and apps. Confirm the displayed destination IDs before sending.
The review hash covers the local file fingerprint, path, caption plan and destination IDs.

```sh
python3 shorts.py distribute episodes/ecuador
# After checking the social JSON and matching MP4, set REVIEW_HASH to the printed value.
python3 shorts.py distribute episodes/ecuador --send facebook --approve "$REVIEW_HASH"
python3 shorts.py distribute episodes/ecuador --status
```

## Recovery and duplicate protection

The local SQLite ledger at `.publisher.sqlite3` blocks the same episode/variant or identical
MP4 on each platform. Keep one ledger per channel and use a persistent `SHORTS_LEDGER` path
across runs. Separate machines with independent ledgers do not share this protection.
A pending or review entry can indicate a successful remote request with a lost response.
Look up its reference and check the account before any retry. Record an existing post with
`--record`. For a confirmed failed submission, back up the database and have an operator
clear only the failed reservation before trying again. The API clients use mocked tests.
Validate against test accounts before unattended use.

[Facebook Reels](https://developers.facebook.com/docs/graph-api/reference/page/video_reels/) ·
[Instagram Reels](https://www.postman.com/meta/workspace/instagram/request/23987686-b8a5e4a2-1fe5-4eaa-9cf3-de8eab636de9) ·
[TikTok inbox](https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video)

## Episode covers

Place original vertical 9:16 artwork in `cover.webp` beside the episode JSON.
Leave the top third quiet and keep the subject near the centre. Add a top-level
`"cover": {"lines": ["القاهرة", "والمريخ؟"]}` with two short Arabic lines.
Preview the headline at phone size in both portrait and centre-square crops.

Run `python3 shorts.py cover episodes/cairo-name` with Playwright Chromium
installed to generate a 1080×1920 JPEG without narration or video rendering.
Publication preparation also generates it and records the filename and SHA-256
under `manual_cover` in the social manifest. Choose it manually where supported.
For frame-only pickers, select a frame from the video. The JPEG is never inserted
into the MP4 or sent by the adapters. Episodes without cover settings retain
the original frame workflow.
