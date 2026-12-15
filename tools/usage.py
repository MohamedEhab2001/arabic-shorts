"""Render telemetry and optional paired authoring measurements. No prompts or API keys."""
from contextlib import contextmanager
from contextvars import ContextVar
import hashlib
import json
from pathlib import Path
import tempfile
import time

_active = ContextVar("render_usage", default=None)


def gemini(stage, model, response):
    report = _active.get()
    if report is None:
        return
    meta = response.get("usageMetadata") or {}
    total = meta.get("totalTokenCount", (response.get("usage") or {}).get("total_tokens"))
    report["gemini_calls"].append({"stage": stage, "model": model,
        "tokens": total if type(total) is int and total >= 0 else None})


def voice(provider, text, cached):
    report = _active.get()
    if report is not None:
        key = "cached_chars" if cached else "submitted_chars"
        report["speech"][provider][key] += len(text)


def comparison(path, fingerprint):
    """Compare externally supplied authoring totals only. Speech is a separate workload."""
    result = {"scope": "authoring_only", "saved_tokens": None, "saved_percent": None}
    if not path.is_file():
        return {**result, "status": "missing_usage"}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if data["episode_sha256"] != fingerprint:
            return {**result, "status": "stale_usage"}
        actual, baseline = data["engine"], data["standalone"]
        if not actual["model"] or actual["model"] != baseline["model"] or not isinstance(actual["model"], str):
            return {**result, "status": "model_mismatch"}
        if data.get("same_brief_and_quality") is not True:
            return {**result, "status": "unverified_match"}
        used, base = actual["total_tokens"], baseline["total_tokens"]
        if any(type(n) is not int or n <= 0 for n in (used, base)):
            raise ValueError("Invalid token count")
        saved = base - used
        return {**result, "status": "user_supplied_pair", "model": actual["model"],
                "engine_tokens": used, "standalone_tokens": base, "saved_tokens": saved,
                "saved_percent": round(100 * saved / base, 2)}
    except (ValueError, KeyError, TypeError, OSError, OverflowError):
        return {**result, "status": "invalid_usage"}


def fingerprint(ep, variant, fps, animation):
    # Use the loaded episode, including its resolved profile, and the actual custom module.
    # saved_narration derives word_times at render time. The underlying recording
    # hash and word boundaries already participate in this fingerprint.
    if ep.get("narration", {}).get(variant, {}).get("word_boundaries"):
        ep = {**ep, "scenes": [{k: v for k, v in s.items() if k != "word_times"} for s in ep["scenes"]]}
    return hashlib.sha256(json.dumps([ep, variant, fps, animation], sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()


def save(path, report):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        draft = Path(tmp) / "usage.json"
        draft.write_text(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
                         encoding="utf-8")
        draft.replace(path)


def attach(report, folder):
    pair = comparison(Path(folder) / f"authoring.{report['variant']}.json", report["episode_sha256"])
    report["authoring"] = pair
    return pair


@contextmanager
def collect(ep, variant, fps, mode, source):
    report = {"episode": ep["id"], "channel": ep.get("channel"), "variant": variant,
              "mode": mode, "fps": fps, "voice_source": source, "gemini_calls": [],
              "speech": {p: {"submitted_chars": 0, "cached_chars": 0}
                         for p in ("gemini", "elevenlabs")}}
    token = _active.set(report)
    try:
        yield report
    finally:
        _active.reset(token)
    counts = [c["tokens"] for c in report["gemini_calls"]]
    report["gemini_total_tokens"] = None if None in counts else sum(counts)


def finish(report, folder, output, started):
    report["elapsed_seconds"] = round(time.perf_counter() - started, 3)
    pair = attach(report, folder)
    save(output, report)
    value = pair["saved_percent"]
    print(f"  {output.name} | authoring savings: " + (f"{value}%" if value is not None else pair["status"]))


def refresh(path, folder, ep, variant, *, compact=False):
    from tools.episode_animation import source_for
    report = json.loads(path.read_text(encoding="utf-8"))
    current = fingerprint(ep, variant, report["fps"], source_for(folder, ep))
    if report["episode_sha256"] != current:
        raise ValueError("Episode changed since render. Rebuild before comparing.")
    attach(report, folder)
    save(path, report)
    print(json.dumps(report["authoring"] if compact else report, ensure_ascii=False, indent=None if compact else 2))
