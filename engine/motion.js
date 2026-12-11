/* Motion toolkit: easing curves, springs, follow-through, smooth noise and keyframes.
   Everything is a pure function of time, so any frame can be drawn on its own (renderAt(t) stays deterministic).
   Works in the browser (window.MOTION) and in Node (require).

   Why not GSAP: GSAP is free for commercial use now (Webflow's "Standard no-charge" licence), but it is built around
   a real-time ticker. Our renderer draws frame t from scratch, in the browser and in the Node preview, so a small set
   of pure curves is simpler and needs no dependency. The curve names follow GSAP's, so anyone who knows it can read them. */
(function (root) {
  "use strict";
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const PI = Math.PI;

  // ---------- easing (input 0..1 is clamped) ----------
  const inOut = (fin) => (t) => (t < 0.5 ? fin(t * 2) / 2 : 1 - fin((1 - t) * 2) / 2);
  const out = (fin) => (t) => 1 - fin(1 - t);
  const poly = (k) => (t) => Math.pow(t, k);
  const sineIn = (t) => 1 - Math.cos((t * PI) / 2);
  const expoIn = (t) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10));
  const circIn = (t) => 1 - Math.sqrt(1 - t * t);
  const backIn = (s = 1.70158) => (t) => t * t * ((s + 1) * t - s);
  const bounceOut = (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };
  const elasticOut = (amp = 1, period = 0.3) => (t) => {
    if (t === 0 || t === 1) return t;
    const a = Math.max(1, amp), s = (period / (2 * PI)) * Math.asin(1 / a);
    return a * Math.pow(2, -10 * t) * Math.sin(((t - s) * (2 * PI)) / period) + 1;
  };
  const raw = {
    linear: (t) => t,
    "sine.in": sineIn, "sine.out": out(sineIn), "sine.inOut": inOut(sineIn),
    "power1.in": poly(2), "power1.out": out(poly(2)), "power1.inOut": inOut(poly(2)),
    "power2.in": poly(3), "power2.out": out(poly(3)), "power2.inOut": inOut(poly(3)),
    "power3.in": poly(4), "power3.out": out(poly(4)), "power3.inOut": inOut(poly(4)),
    "power4.in": poly(5), "power4.out": out(poly(5)), "power4.inOut": inOut(poly(5)),
    "expo.in": expoIn, "expo.out": out(expoIn), "expo.inOut": inOut(expoIn),
    "circ.in": circIn, "circ.out": out(circIn), "circ.inOut": inOut(circIn),
    "back.in": backIn(), "back.out": out(backIn()), "back.inOut": inOut(backIn(1.70158 * 1.525)),
    "bounce.out": bounceOut, "bounce.in": (t) => 1 - bounceOut(1 - t),
    "elastic.out": elasticOut(1, 0.35), "elastic.soft": elasticOut(1, 0.5),
  };
  const EASE = {};
  for (const k in raw) EASE[k] = (t) => raw[k](clamp(t));
  EASE.get = (name) => (typeof name === "function" ? name : EASE[name] || EASE["power2.inOut"]);

  // ---------- physics-style curves ----------
  // Damped spring from 0 to 1 (critically damped when damping >= 1). freq in Hz, t in seconds.
  function spring(t, { freq = 2.2, damping = 0.55 } = {}) {
    if (t <= 0) return 0;
    const w = 2 * PI * freq, z = Math.min(damping, 0.999);
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
  }
  // Follow-through: a wobble that starts at `amp` the moment something stops and dies out.
  // Use it for cloth, tassels, heads and props after a move ends (since = seconds since the stop).
  function settle(since, { amp = 1, freq = 2.4, decay = 4.2 } = {}) {
    if (since < 0) return 0;
    return amp * Math.exp(-decay * since) * Math.cos(2 * PI * freq * since);
  }
  // Anticipation then action: dips back by `pull` before going 0 -> 1 (cartoon wind-up).
  function anticipate(t, pull = 0.12, windup = 0.25) {
    t = clamp(t);
    if (t < windup) return -pull * Math.sin((t / windup) * PI / 2);
    return lerp(-pull, 1, EASE["power3.out"]((t - windup) / (1 - windup)));
  }

  // ---------- smooth noise (1-D value noise, deterministic) ----------
  function hash(i, seed) { let h = (i * 374761393 + seed * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function noise(t, seed = 1) {
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
    return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1; // -1..1
  }
  // fractal noise: a few octaves, good for camera drift, wind and breathing irregularity
  function fbm(t, seed = 1, oct = 3) { let s = 0, a = 0.5, n = 0; for (let k = 0; k < oct; k++) { s += a * noise(t * (1 << k), seed + k * 17); n += a; a *= 0.5; } return s / n; }

  // ---------- keyframes ----------
  // keys = [{t: seconds or 0..1, v: number | [numbers], ease: "power2.inOut"}]; the ease of key i+1 shapes the segment i -> i+1.
  function keys(t, ks) {
    if (!ks || !ks.length) return 0;
    if (t <= ks[0].t) return ks[0].v;
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i], b = ks[i + 1];
      if (t <= b.t) {
        const u = EASE.get(b.ease)((t - a.t) / ((b.t - a.t) || 1));
        return Array.isArray(a.v) ? a.v.map((x, j) => lerp(x, b.v[j], u)) : lerp(a.v, b.v, u);
      }
    }
    return ks[ks.length - 1].v;
  }
  // progress of item i of n when the group animates over [0,1] with each item taking `each` of it (overlapping cascade)
  function stagger(p, i, n, each = 0.4) { const start = n > 1 ? (i / (n - 1)) * (1 - each) : 0; return clamp((p - start) / each); }

  // Enter/exit envelope for things that appear at t0 and leave at t1 (seconds): returns {a, s} = opacity and scale.
  // Enters with a spring overshoot, leaves with a quick ease-in shrink, so nothing just pops on or off.
  function popIn(k, { dur = 0.45, from = 0.6, freq = 2.6, damping = 0.5 } = {}) {
    return { a: EASE["power2.out"](k / (dur * 0.5)), s: lerp(from, 1, spring(k, { freq, damping })) };
  }
  function popOut(left, { dur = 0.3, to = 0.85 } = {}) { // left = seconds until it is gone
    const u = EASE["power2.in"](1 - clamp(left / dur));
    return { a: 1 - u, s: lerp(1, to, u) };
  }

  // ---------- camera ----------
  // Light hand-held drift in pixels / degrees. Strength 1 ≈ a few pixels; 0 turns it off.
  function drift(t, strength = 1, seed = 7) {
    return { x: fbm(t * 0.35, seed) * 6 * strength, y: fbm(t * 0.3, seed + 5) * 5 * strength, r: fbm(t * 0.25, seed + 9) * 0.25 * strength };
  }

  const API = { clamp, lerp, EASE, ease: (name, t) => EASE.get(name)(t), spring, settle, anticipate, noise, fbm, keys, stagger, popIn, popOut, drift };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.MOTION = API;
})(typeof window !== "undefined" ? window : globalThis);
