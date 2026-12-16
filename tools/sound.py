"""Procedural effects and music in mono, at the engine sample rate."""
import numpy as np

SR = 48000


def whoosh(rng, length=0.55):
    L = int(length * SR); tt = np.arange(L) / SR
    nz = rng.standard_normal(L).astype(np.float32)
    # moving one-pole lowpass for a sweep
    y = np.zeros(L, np.float32); acc = 0.0
    cut = 0.02 + 0.25 * np.sin(np.pi * tt / length)
    for i in range(L):
        acc += cut[i] * (nz[i] - acc); y[i] = acc
    env = np.sin(np.pi * tt / length) ** 2
    return 0.35 * y * env


def pop_sfx(length=0.09):
    """A short, soft 'pop' for a card or label appearing: a falling sine blip."""
    L = int(length * SR); tt = np.arange(L) / SR
    f = 900 * np.exp(-tt * 18) + 380
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (0.32 * np.sin(ph) * np.exp(-tt * 38)).astype(np.float32)


def tick_sfx(freq=2100, length=0.018):
    L = int(length * SR); tt = np.arange(L) / SR
    return (0.16 * np.sin(2 * np.pi * freq * tt) * np.exp(-tt * 260)).astype(np.float32)


def ding_sfx(length=0.6):
    L = int(length * SR); tt = np.arange(L) / SR
    return (0.12 * (np.sin(2 * np.pi * 1320 * tt) + 0.45 * np.sin(2 * np.pi * 2640 * tt)) * np.exp(-tt * 7)).astype(np.float32)


def element_sfx(scenes, n):
    """Pops when cards appear, ticks while a counter runs (same easing as the engine), a soft ding when it lands."""
    out = np.zeros(n, np.float32)
    def add(t, w, g=1.0):
        s0 = int(t * SR)
        if 0 <= s0 < n:
            m = min(len(w), n - s0); out[s0:s0 + m] += g * w[:m]
    for s in scenes:
        dur = s["end"] - s["start"]
        for event in s.get("sounds", []):
            effects = {"pop": pop_sfx, "tick": tick_sfx, "ding": ding_sfx}
            offset, gain = float(event["at"]), float(event.get("gain", 1))
            if not (0 <= offset < dur and 0 <= gain <= 2 and event["kind"] in effects):
                raise ValueError(f"Invalid sound in {s.get('id')}")
            add(s["start"] + offset, effects[event["kind"]](), gain)
        for el in s.get("elements", []):
            t0 = s["start"] + (el.get("in") or 0) * dur
            ty = el.get("type")
            if ty in ("tag", "stat", "title", "flags", "year", "follow", "label", "pin"):
                add(t0, pop_sfx(), 0.55 if ty in ("label", "pin") else 1.0)
            elif ty == "counter":
                span = max(0.3, (el.get("dur") or 0) * dur or 1.3)
                N = 18
                for k in range(1, N):  # expo.out: u = 1 - 2^(-10x)  ->  x = -log2(1-u)/10
                    x = -np.log2(1 - k / N) / 10
                    add(t0 + span * x, tick_sfx(1900 + 25 * k))
                add(t0 + span, ding_sfx())
    return out


def music_bed(n, seed=3):
    """A quiet procedural pad (minor chords, soft saw-like tones, slow swell) with a gentle pulse.
    Written in code: no samples, nothing to license."""
    rng = np.random.default_rng(seed)
    hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
    prog = [[57, 60, 64, 45], [53, 57, 60, 41], [48, 55, 64, 36], [55, 59, 62, 43]]  # Am F C G (with bass)
    seg = 4.0; L = int(seg * SR); xf = int(0.8 * SR)
    out = np.zeros(n + L, np.float32); tt = np.arange(L + xf) / SR
    env = np.minimum(1, np.minimum(tt / 0.8, (seg + 0.8 - tt) / 0.8)).astype(np.float32)
    k = 0
    for start in range(0, n, L):
        chord = prog[k % len(prog)]; k += 1
        y = np.zeros(len(tt), np.float32)
        for m in chord:
            for det in (-0.0018, 0.0018):
                f0 = hz(m) * (1 + det); ph = rng.uniform(0, 2 * np.pi)
                for h in range(1, 7):
                    y += (np.sin(2 * np.pi * f0 * h * tt + ph * h) / h ** 1.7).astype(np.float32)
        y *= env * (0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * tt))
        e = min(len(out), start + len(y)); out[start:e] += y[: e - start]
    out = out[:n]
    beat = 60 / 84; pulse = np.zeros(n, np.float32); pl = int(0.25 * SR); pt = np.arange(pl) / SR
    thump = (np.sin(2 * np.pi * 55 * pt) * np.exp(-pt * 16)).astype(np.float32)
    for i in range(int(n / SR / beat)):
        s0 = int(i * beat * SR); m = min(pl, n - s0)
        if m > 0: pulse[s0:s0 + m] += thump[:m] * (1.0 if i % 2 == 0 else 0.55)
    y = out / max(1e-6, np.abs(out).max()) * 0.8 + 0.35 * pulse
    fade = np.minimum(1, np.minimum(np.arange(n) / (1.2 * SR), (n - np.arange(n)) / (2.5 * SR)))
    return (y * fade).astype(np.float32)
