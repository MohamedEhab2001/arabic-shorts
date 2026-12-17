"""Channel-scoped voice storage and pre-spend policy. No provider credentials here."""
from .channels import DEFAULT, slug


def cache(root, ep, provider):
    folder = root / "cache" / slug(provider)
    channel = slug(ep.get("channel", DEFAULT))
    if channel != DEFAULT:
        folder = folder / "channels" / channel
    if folder.resolve() != folder.absolute():
        raise ValueError("Linked audio cache")
    return folder


def estimate(texts, config):
    count = sum(len(t) for t in texts)
    limit = config.get("max_chars")
    if limit is not None and (type(limit) != int or limit < 0 or count > limit):
        raise ValueError(f"Voice input exceeds channel character budget ({count})")
    return count


def select(provider, model, channel):
    """Resolve only operator-supplied paths. Missing local voices cannot trigger cloud TTS."""
    import os
    from pathlib import Path
    if model is not None:
        return Path(model)  # local_voice checks dependencies before opening both files
    if provider == "piper":
        key = "SHORTS_PIPER_" + slug(channel).upper().replace("-", "_")
        path = os.getenv(key)
        if not path or not Path(path).is_file() or not Path(str(path) + ".json").is_file():
            raise ValueError(f"Set {key} or --piper-model to an installed voice with its .json")
        return Path(path)
    if os.getenv("SHORTS_LOCAL_TTS_ONLY") == "1":
        raise ValueError("Cloud narration disabled by SHORTS_LOCAL_TTS_ONLY")
    return None
