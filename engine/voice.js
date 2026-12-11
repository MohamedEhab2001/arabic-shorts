/* Lip sync from the voice track: loudness -> how open the mouth is, brightness -> how wide (ee) or round (oo).
   VOICE_ENV.analyse(samples, sampleRate) -> {rate, open:[0..1], wide:[0..1]}  (one value per 1/rate s)
   VOICE_ENV.track(env) -> {mouth(t)} which characters.js reads when a figure has lipsync: true.
   capture.js analyses the voice WAV in Node and the page builds window.VOICE from the timeline's voice_env.
   Works in the browser (window.VOICE_ENV) and in Node (require). */
(function (root) {
  "use strict";
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

  function analyse(samples, sr, rate = 60) {
    const hop = Math.round(sr / rate), win = hop * 2, n = Math.max(1, Math.floor(samples.length / hop));
    const rms = new Float32Array(n), zcr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i * hop - hop / 2), b = Math.min(samples.length, a + win);
      let s = 0, z = 0;
      for (let j = a; j < b; j++) { const v = samples[j]; s += v * v; if (j > a && (v >= 0) !== (samples[j - 1] >= 0)) z++; }
      rms[i] = Math.sqrt(s / Math.max(1, b - a)); zcr[i] = z / Math.max(1, b - a);
    }
    // loudness in dB against the voice's own loud level (95th percentile), so any recording level works
    const sorted = Array.from(rms).filter((v) => v > 1e-5).sort((x, y) => x - y);
    const ref = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 1;
    const open = new Array(n), wide = new Array(n);
    let o = 0, w = 0.5;
    for (let i = 0; i < n; i++) {
      const db = 20 * Math.log10(Math.max(1e-6, rms[i] / ref));
      const target = clamp((db + 30) / 26); // -30 dB below the loud level = closed, ~-4 dB = fully open
      // mouths open fast and close a bit slower (attack ~35 ms, release ~90 ms)
      const k = target > o ? 1 - Math.exp(-1 / (rate * 0.035)) : 1 - Math.exp(-1 / (rate * 0.09));
      o += (target - o) * k; open[i] = +o.toFixed(3);
      // many zero crossings = hiss/"s"/"ee" (wide, flat), few = "oo"/"aa" vowels (rounder)
      const wt = target > 0.05 ? clamp((zcr[i] - 0.02) / 0.12) : w;
      w += (wt - w) * 0.25; wide[i] = +w.toFixed(3);
    }
    return { rate, open, wide };
  }

  function track(env, offset = 0) {
    if (!env || !env.open || !env.open.length) return null;
    const at = (arr, t) => {
      const x = (t - offset) * env.rate; if (x < 0 || x >= arr.length - 1) return 0;
      const i = Math.floor(x), u = x - i; return arr[i] + (arr[i + 1] - arr[i]) * u;
    };
    return { mouth: (t) => ({ open: at(env.open, t), wide: at(env.wide, t) || 0.5 }) };
  }

  // 16-bit PCM WAV reader for Node (mono or mixes channels down)
  function readWav(buf) {
    let pos = 12, fmt = null, data = null;
    while (pos + 8 <= buf.length) {
      const id = buf.toString("ascii", pos, pos + 4), size = buf.readUInt32LE(pos + 4);
      if (id === "fmt ") fmt = { ch: buf.readUInt16LE(pos + 10), sr: buf.readUInt32LE(pos + 12), bits: buf.readUInt16LE(pos + 22) };
      if (id === "data") data = buf.subarray(pos + 8, pos + 8 + size);
      pos += 8 + size + (size % 2);
    }
    if (!fmt || !data || fmt.bits !== 16) throw new Error("voice WAV must be 16-bit PCM");
    const frames = Math.floor(data.length / (2 * fmt.ch)), out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) { let s = 0; for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2); out[i] = s / fmt.ch / 32768; }
    return { samples: out, sr: fmt.sr };
  }

  const API = { analyse, track, readWav };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.VOICE_ENV = API;
})(typeof window !== "undefined" ? window : globalThis);
