/* Character rig: flat-illustration people drawn in SVG from parts.
   CHAR.figure(spec, opts) -> SVG string. Works in the browser (window.CHAR) and in Node (require).

   spec  = a cast entry (see engine/cast.js): skin, hair, face, head (headwear), outfit, legs, feet, build.
   opts  = { x, y, scale, view: "side"|"front", flip: 1|-1, pose: name, t: seconds, phase, speed,
             prop: {name, hand:"F"|"B"|"head", ...}, look, mouth, seed }
   Units: feet at (0,0), a standing adult is ~400 units tall at scale 1. y grows downward (SVG).
   Limb angles: 0 = pointing down, +90 = pointing forward (toward the face in side view, outward in front view).
   Arms are posed relative to the torso, legs relative to the ground. The figure is grounded automatically. */
(function (root) {
  "use strict";
  const D = Math.PI / 180;
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const P = (p) => f(p[0]) + "," + f(p[1]);
  const dir = (a) => [Math.sin(a * D), Math.cos(a * D)];
  const along = (p, a, len, m = 1) => { const d = dir(a); return [p[0] + m * d[0] * len, p[1] + d[1] * len]; };
  const rot = (p, o, a) => { const c = Math.cos(a * D), s = Math.sin(a * D), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  const MO = () => root.MOTION || (typeof require === "function" ? require("./motion.js") : null);

  // ---------- secondary life (breathing, blinking, mouth) ----------
  const EXERT = { dig: 1, walk: 1, carry_head: 1, carry_shoulder: 1, cheer: 1, fist_pump: 1, clap: 1, speech: 0.6 };
  // breathing: -1..1, slow and slightly irregular; faster while working or cheering
  function breathAt(t, pose, seed) {
    const ex = EXERT[pose] || 0, rate = 0.24 + 0.22 * ex, ph = (seed * 2.399) % 6.283;
    const M = MO(); const wob = M ? 0.25 * M.noise(t * 0.4, seed) : 0;
    return Math.sin(2 * Math.PI * rate * t + ph) + wob;
  }
  // eyelid closure 0 (open) .. 1 (shut): quick close, slower open, every 2.5-5 s, sometimes twice
  function lidAt(t, seed) {
    const r = rng(seed * 131 + 7); const period = 2.6 + r() * 2.6, off = r() * period, dbl = r() < 0.3;
    const u = ((t + off) % period + period) % period;
    const one = (x) => (x < 0 ? 0 : x < 0.06 ? x / 0.06 : x < 0.17 ? 1 - (x - 0.06) / 0.11 : 0);
    return Math.max(one(u), dbl ? one(u - 0.24) : 0);
  }
  // mouth: number (0..1 open) or {open, wide}
  const mouthOf = (m) => (m && typeof m === "object" ? { open: clamp(m.open || 0), wide: clamp(m.wide == null ? 0.5 : m.wide) } : { open: clamp(m || 0), wide: 0.5 });

  // ---------- colour helpers ----------
  function rgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) { const A = rgb(a), B = rgb(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); }
  const dark = (c, k = 0.38) => mix(c, "#1c1424", k);
  const light = (c, k = 0.22) => mix(c, "#ffffff", k);
  function rng(seed) { seed = Math.abs(Math.floor(seed)) % 2147483646 + 1; return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  // ---------- proportions ----------
  const THIGH = 92, SHIN = 88, UPPER = 78, FORE = 70;
  const TORSO_H = 128, SHOULDER_Y = -116, NECK_Y = -126;

  // ---------- primitives ----------
  const pathD = (pts) => "M" + pts.map(P).join(" L");
  function strokeOutline(pts, w, ol) { return `<path d="${pathD(pts)}" fill="none" stroke="${ol}" stroke-width="${f(w + 6)}" stroke-linecap="round" stroke-linejoin="round"/>`; }
  function strokeFill(pts, w, col) { return `<path d="${pathD(pts)}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"/>`; }
  function poly(pts, col, ol, sw = 4, close = true) { return `<path d="${pathD(pts)}${close ? "Z" : ""}" fill="${col}" stroke="${ol}" stroke-width="${sw}" stroke-linejoin="round"/>`; }
  // smooth closed shape through points (Catmull-Rom -> cubic)
  function smooth(pts, closed = true) {
    const n = pts.length; let d = "M" + P(pts[0]);
    const get = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
    }
    return d + (closed ? "Z" : "");
  }
  const blob = (pts, col, ol, sw = 4) => `<path d="${smooth(pts)}" fill="${col}" stroke="${ol}" stroke-width="${sw}" stroke-linejoin="round"/>`;

  // ======================================================================
  // POSES: each returns joint angles. side: armB/armF/legB/legF; front: armB = screen-left, armF = screen-right.
  // ======================================================================
  const talkMouth = (t, ph = 0) => clamp(0.5 + 0.5 * (Math.sin(t * 13 + ph) * 0.6 + Math.sin(t * 7.3 + ph * 2) * 0.4)) * (Math.sin(t * 1.7 + ph) > -0.7 ? 1 : 0);
  const POSES = {
    idle(t, ph) {
      const b = Math.sin(t * 1.6 + ph);
      return { lean: 2 + b, head: Math.sin(t * 0.9 + ph) * 3, armB: [-8 + b, 14], armF: [6 - b, 16], legB: [-5, 0], legF: [6, -2] };
    },
    stand(t, ph) { // front view resting
      const b = Math.sin(t * 1.6 + ph);
      return { lean: 0, head: Math.sin(t * 0.9 + ph) * 3, armB: [8 + b, -6], armF: [8 + b, -6], legB: [4, 0], legF: [4, 0] };
    },
    walk(t, ph, sp = 1) {
      const c = (t * sp * 1.6 + ph) * Math.PI * 2;
      const leg = (c) => [26 * Math.sin(c), -6 - 48 * Math.max(0, Math.cos(c))];
      return { lean: 5, head: 0, armB: [22 * Math.sin(c), 12 + 14 * Math.max(0, Math.sin(c))], armF: [-22 * Math.sin(c), 12 + 14 * Math.max(0, -Math.sin(c))], legF: leg(c), legB: leg(c + Math.PI), step: true };
    },
    dig(t, ph, sp = 1) { // two-handed hoe (fas) swing
      const u = ((t * sp * 0.75 + ph) % 1 + 1) % 1;
      let k; // 0 = raised, 1 = struck
      if (u < 0.5) k = 1 - ease(u / 0.5); else if (u < 0.62) k = ease((u - 0.5) / 0.12); else k = 1;
      const lean = 6 + 32 * k;
      const wF = 172 - 132 * k, wB = 158 - 124 * k; // arm angles in world space
      return { lean, head: -8 + 16 * k, armF: [wF + lean, 18 - 10 * k], armB: [wB + lean, 26 - 12 * k], legB: [-20, -6], legF: [24, -26], grip: true, swing: k, propAngle: 205 - 172 * k };
    },
    carry_head(t, ph, sp = 1) { // walk with a basket on the head, both hands steadying it
      const w = POSES.walk(t, ph, sp * 0.8);
      const s = Math.sin(t * 6 + ph) * 3;
      return Object.assign(w, { lean: 1, armF: [140 + s, 48], headProp: true });
    },
    carry_shoulder(t, ph, sp = 1) { // walk with a basket on the shoulder
      const w = POSES.walk(t, ph, sp * 0.8);
      return Object.assign(w, { lean: 3, armF: [118, 78], headProp: false });
    },
    point(t, ph) {
      const b = Math.sin(t * 2 + ph);
      return { lean: -2, head: 4 + b * 2, armF: [84 + b * 3, 6], armB: [-6, 30], legB: [-8, 0], legF: [10, -4], pointing: true, mouth: talkMouth(t, ph) };
    },
    talk(t, ph) {
      const g = Math.sin(t * 2.6 + ph), g2 = Math.sin(t * 1.9 + ph * 3);
      return { lean: 1, head: g2 * 4, armF: [42 + 16 * g, 64 + 18 * g2], armB: [10 + 6 * g2, 40], legB: [-6, 0], legF: [8, -2], mouth: talkMouth(t, ph) };
    },
    hand_over(t, ph, sp = 1, k = 1) { // offering an object forward (k: 0 = held close, 1 = arm extended)
      const b = Math.sin(t * 1.5 + ph);
      return { lean: 4 + 4 * k, head: 2, armF: [30 + 44 * k, 70 - 58 * k], armB: [-4, 20], legB: [-8, 0], legF: [12, -4], mouth: 0 };
    },
    receive(t, ph, sp = 1, k = 1) {
      return { lean: 3 + 3 * k, head: -2, armF: [24 + 48 * k, 60 - 48 * k], armB: [4 + 10 * k, 30], legB: [-6, 0], legF: [10, -2] };
    },
    sit_write(t, ph) { // leaning over a desk, writing
      const w = Math.sin(t * 9 + ph) * 4;
      return { lean: 14, head: 12, armF: [62 + w, 52], armB: [52, 62], legB: [80, -80], legF: [84, -84], seated: true };
    },
    // ---- front view ----
    cheer(t, ph) {
      const a = Math.sin(t * 5 + ph), j = Math.max(0, Math.sin(t * 5 + ph));
      return { lean: 0, head: a * 4, armB: [150 + 12 * a, 16], armF: [154 - 12 * a, 16], legB: [4, 0], legF: [4, 0], jump: j * 14, mouth: 0.9 };
    },
    fist_pump(t, ph) {
      const a = Math.max(0, Math.sin(t * 4.5 + ph));
      return { lean: 0, head: 2, armB: [10, -8], armF: [120 + 40 * a, 40 - 30 * a], legB: [4, 0], legF: [4, 0], jump: a * 6, mouth: 0.4 + 0.5 * a, fist: true };
    },
    clap(t, ph) {
      const a = Math.abs(Math.sin(t * 5 + ph));
      return { lean: 0, head: Math.sin(t * 2 + ph) * 3, armB: [28, -96 + 26 * a], armF: [28, -96 + 26 * a], legB: [4, 0], legF: [4, 0], mouth: 0.5 };
    },
    wave(t, ph) { // upper arm out to the side, forearm up, hand swinging around the vertical (elbow never bends outward)
      return { lean: 0, head: 4, armB: [8, -6], armF: [112, 50 + 22 * Math.sin(t * 8 + ph)], legB: [4, 0], legF: [4, 0], mouth: 0.3 };
    },
    speech(t, ph) { // speaker at a podium, front view
      const g = Math.sin(t * 2.2 + ph), g2 = Math.sin(t * 3.1 + ph * 2);
      const up = Math.max(0, Math.sin(t * 0.9 + ph));
      return { lean: 0, head: g2 * 4, armB: [30, -60], armF: [70 + 70 * up + 10 * g, 40 - 20 * up + 12 * g2], legB: [4, 0], legF: [4, 0], mouth: talkMouth(t, ph), fist: up > 0.6 };
    },
  };

  // ======================================================================
  // HEADWEAR, HAIR, FACES
  // ======================================================================
  function hairShape(spec, view) {
    if (view === "back") return "";
    const h = spec.hair || {}; const c = h.color || "#1d1712"; const ol = dark(c, 0.3);
    const st = h.style || "short";
    if (st === "none" || st === "bald") return st === "bald" ? (view === "front" ? `<path d="M-37,-4 q-2,-14 4,-22 M37,-4 q2,-14 -4,-22" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round"/>` : `<path d="M-30,-6 q-6,-14 0,-24" stroke="${c}" stroke-width="10" fill="none" stroke-linecap="round"/>`) : "";
    if (st === "long") { // shoulder-length curls (17th-century periwig)
      const curls = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${c}" stroke="${ol}" stroke-width="2.5"/>`).join("");
      if (view === "front") return curls([[-44, 0], [-46, 22], [-44, 44], [-36, 62], [44, 0], [46, 22], [44, 44], [36, 62]])
        + blob([[-40, -2], [-40, -30], [-22, -48], [0, -50], [22, -48], [40, -30], [40, -2], [26, -26], [0, -32], [-26, -26]], c, ol, 3);
      return curls([[-34, 10], [-38, 32], [-34, 54], [-24, 70], [-12, 60]])
        + blob([[-38, 6], [-40, -20], [-26, -42], [4, -48], [30, -38], [36, -22], [14, -28], [-6, -22], [-20, -8], [-26, 10]], c, ol, 3);
    }
    if (view === "front") {
      if (st === "side_part") return blob([[-38, -2], [-40, -26], [-24, -44], [6, -48], [32, -40], [40, -18], [38, -2], [30, -22], [10, -30], [-14, -26]], c, ol, 3);
      if (st === "curly") return blob([[-40, 0], [-44, -24], [-30, -44], [-8, -50], [16, -50], [36, -40], [44, -20], [40, 0], [30, -22], [0, -28], [-28, -22]], c, ol, 3);
      return blob([[-38, -4], [-39, -28], [-22, -44], [0, -47], [22, -44], [39, -28], [38, -4], [28, -24], [0, -30], [-28, -24]], c, ol, 3);
    }
    if (st === "side_part") return blob([[-38, 6], [-40, -20], [-26, -42], [4, -48], [30, -38], [36, -22], [14, -28], [-6, -22], [-20, -8], [-26, 10]], c, ol, 3);
    if (st === "curly") return blob([[-40, 8], [-44, -20], [-30, -44], [0, -50], [28, -42], [36, -26], [12, -30], [-10, -20], [-24, 2]], c, ol, 3);
    return blob([[-38, 6], [-40, -20], [-26, -40], [0, -46], [26, -40], [34, -26], [12, -30], [-8, -22], [-22, -6], [-26, 10]], c, ol, 3);
  }
  function headwear(spec, view, layer, sway = 0) {
    const w = spec.head || {}; const type = w.wear || "none"; const c = w.color || "#c0392b"; const ol = dark(c, 0.45);
    const fr = view === "front" || view === "back";
    if (type === "scarf" || type === "milaya") { // women's head cover: back layer frames the face, front layer = rim
      if (layer === "back") return blob(fr ? [[-50, -6], [-46, -40], [-24, -58], [24, -58], [46, -40], [50, -6], [54, 36], [62, 70], [-62, 70], [-54, 36]] : [[-46, 0], [-40, -40], [-16, -58], [20, -56], [40, -36], [40, -8], [30, 30], [40, 70], [-56, 70], [-56, 30]], c, ol, 3);
      return fr ? `<path d="M-40,-8 q0,-46 40,-48 q40,2 40,48" fill="none" stroke="${light(c, 0.12)}" stroke-width="7"/>` : `<path d="M-30,30 q-14,-40 0,-70 q24,-16 52,-6" fill="none" stroke="${light(c, 0.12)}" stroke-width="7"/>`;
    }
    if (layer === "back") return "";
    switch (type) {
      case "tarboosh": { // fez
        const tl = w.tassel || "#1c1424";
        const body = fr ? poly([[-30, -24], [30, -24], [24, -76], [-24, -76]], c, ol, 3) + `<ellipse cx="0" cy="-76" rx="24" ry="6" fill="${dark(c, 0.25)}" stroke="${ol}" stroke-width="3"/><path d="M-30,-30 L30,-30" stroke="${dark(c, 0.2)}" stroke-width="5"/>`
          : poly([[-34, -18], [26, -30], [16, -80], [-30, -72]], c, ol, 3) + `<path d="M-30,-72 L16,-80" stroke="${dark(c, 0.25)}" stroke-width="6"/>`;
        const tas = fr ? `<g transform="rotate(${f(-sway * 28)} 0 -78)"><path d="M0,-78 q14,6 22,30" stroke="${tl}" stroke-width="5" fill="none"/><path d="M18,-52 l9,22 l-12,0z" fill="${tl}"/></g>` : `<g transform="rotate(${f(-sway * 34)} -8 -78)"><path d="M-8,-78 q-22,4 -30,30" stroke="${tl}" stroke-width="5" fill="none"/><path d="M-34,-52 l-6,22 l12,0z" fill="${tl}"/></g>`;
        return body + tas;
      }
      case "turban": {
        const sh = dark(c, 0.14);
        if (fr) return blob([[-44, -14], [-46, -34], [-30, -52], [0, -58], [30, -52], [46, -34], [44, -14], [0, -24]], c, ol, 3)
          + `<path d="M-40,-24 q40,-26 80,-8 M-42,-36 q44,-18 82,2" stroke="${sh}" stroke-width="5" fill="none" stroke-linecap="round"/>` + (w.tail ? `<path d="M30,-24 q22,24 ${f(14 - sway * 18)},64 l-12,0 q4,-34 -12,-58z" fill="${c}" stroke="${ol}" stroke-width="3"/>` : "");
        return blob([[-44, -4], [-46, -30], [-28, -52], [6, -56], [32, -44], [40, -24], [34, -10], [0, -22]], c, ol, 3)
          + `<path d="M-40,-16 q34,-24 76,-14 M-42,-32 q36,-20 74,-4" stroke="${sh}" stroke-width="5" fill="none" stroke-linecap="round"/>` + (w.tail ? `<path d="M-40,-10 q-18,24 ${f(-8 - sway * 22)},64 l12,0 q-8,-34 6,-58z" fill="${c}" stroke="${ol}" stroke-width="3"/>` : "");
      }
      case "taqiyah":
        return fr ? `<path d="M-34,-22 q0,-30 34,-30 q34,0 34,30 z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-30,-30 h60" stroke="${dark(c, 0.12)}" stroke-width="3" stroke-dasharray="4 5"/>`
          : `<path d="M-38,-14 q4,-36 36,-38 q30,0 34,26 z" fill="${c}" stroke="${ol}" stroke-width="3"/>`;
      case "top_hat":
        return fr ? `<ellipse cx="0" cy="-28" rx="50" ry="10" fill="${c}" stroke="${ol}" stroke-width="3"/>` + poly([[-30, -30], [30, -30], [32, -100], [-32, -100]], c, ol, 3) + `<rect x="-30" y="-46" width="60" height="10" fill="${w.band || "#5a1a1a"}"/>`
          : `<path d="M-50,-26 q50,-14 90,-10" stroke="${ol}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M-50,-26 q50,-14 90,-10" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>` + poly([[-30, -30], [26, -34], [28, -104], [-30, -100]], c, ol, 3) + `<path d="M-30,-44 L26,-48" stroke="${w.band || "#5a1a1a"}" stroke-width="10"/>`;
      case "bowler":
        return fr ? `<ellipse cx="0" cy="-26" rx="48" ry="9" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-32,-28 q0,-46 32,-46 q32,0 32,46z" fill="${c}" stroke="${ol}" stroke-width="3"/>`
          : `<path d="M-48,-22 q48,-14 88,-8" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-32,-24 q0,-46 30,-48 q30,2 32,40z" fill="${c}" stroke="${ol}" stroke-width="3"/>`;
      case "cavalier": { // 17th-century wide-brimmed felt hat with a plume
        const pl = w.plume || "#f4efe2", br = dark(c, 0.1), bd = w.band || "#c9a24a";
        return fr ? `<path d="M-30,-60 q-50,-30 -70,4 q30,-14 56,6z" fill="${pl}" stroke="${dark(pl, 0.3)}" stroke-width="2"/><ellipse cx="0" cy="-30" rx="74" ry="15" fill="${br}" stroke="${ol}" stroke-width="3"/><path d="M-32,-32 q0,-42 32,-42 q32,0 32,42z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-32,-38 h64" stroke="${bd}" stroke-width="6"/>`
          : `<path d="M-24,-58 q-52,-36 -80,0 q34,-16 62,10z" fill="${pl}" stroke="${dark(pl, 0.3)}" stroke-width="2"/><path d="M-74,-10 q66,-40 142,-18" stroke="${ol}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M-74,-10 q66,-40 142,-18" stroke="${br}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M-32,-26 q2,-42 34,-42 q30,2 32,34z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-32,-32 L34,-36" stroke="${bd}" stroke-width="6"/>`;
      }
      case "pith_helmet": {
        const ln = dark(c, 0.15);
        return fr ? `<ellipse cx="0" cy="-22" rx="56" ry="12" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-40,-24 q0,-50 40,-52 q40,2 40,52z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-38,-34 h76" stroke="${ln}" stroke-width="6"/><circle cx="0" cy="-76" r="5" fill="${ln}"/>`
          : `<path d="M-60,-6 q50,-34 112,-16" stroke="${ol}" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M-60,-6 q50,-34 112,-16" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-42,-18 q0,-56 44,-56 q40,4 38,46z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-40,-28 L40,-30" stroke="${ln}" stroke-width="6"/>`;
      }
      case "helmet": { // conical iron helmet (early medieval), optional cloth wrap ("wrap": colour) round its base
        const st = w.color || "#8d969e", sol = dark(st, 0.5), wr = w.wrap;
        const cone = fr ? poly([[-38, -22], [38, -22], [26, -62], [0, -86], [-26, -62]], st, sol, 3) + `<path d="M0,-84 L0,-26" stroke="${light(st, 0.3)}" stroke-width="4"/>`
          : poly([[-40, -14], [34, -24], [24, -62], [-2, -86], [-30, -58]], st, sol, 3) + `<path d="M-2,-84 L-6,-20" stroke="${light(st, 0.3)}" stroke-width="4"/>`;
        const band = wr ? (fr ? `<path d="M-42,-18 q42,-16 84,0 l-2,-12 q-40,-14 -80,0z" fill="${wr}" stroke="${dark(wr, 0.45)}" stroke-width="3"/>` : `<path d="M-44,-8 q40,-22 82,-18 l-3,-12 q-40,-4 -78,16z" fill="${wr}" stroke="${dark(wr, 0.45)}" stroke-width="3"/>`)
          : (fr ? `<path d="M-40,-22 h80" stroke="${dark(st, 0.25)}" stroke-width="7"/>` : `<path d="M-42,-12 L36,-24" stroke="${dark(st, 0.25)}" stroke-width="7"/>`);
        return cone + band + `<circle cx="${fr ? 0 : -2}" cy="-88" r="4" fill="${sol}"/>`;
      }
      case "cap": // flat cap
        return fr ? `<path d="M-40,-24 q0,-34 40,-36 q40,2 40,36z" fill="${c}" stroke="${ol}" stroke-width="3"/><path d="M-40,-24 q40,12 80,0" stroke="${dark(c, 0.2)}" stroke-width="8" fill="none"/>`
          : `<path d="M-40,-14 q4,-40 40,-40 q32,2 38,24 l22,8 q-30,6 -60,4z" fill="${c}" stroke="${ol}" stroke-width="3"/>`;
      default: return "";
    }
  }
  function face(spec, view, o) {
    const sk = spec.skin || "#c98a5a", ol = dark(sk, 0.42), fc = spec.face || {};
    const hairC = (spec.hair && spec.hair.color) || "#1d1712";
    const facial = fc.color || hairC;
    const lid = clamp(o.lid || 0), blink = lid > 0.55;
    const eyeH = 1.4 + 5.6 * (1 - lid);
    const mo = mouthOf(o.mouth), m = mo.open, wd = mo.wide;
    let s = "";
    if (view === "back") { // back of the head: ears + hair (headwear is drawn on top by the caller)
      s += `<ellipse cx="-36" cy="4" rx="8" ry="11" fill="${sk}" stroke="${ol}" stroke-width="3"/><ellipse cx="36" cy="4" rx="8" ry="11" fill="${sk}" stroke="${ol}" stroke-width="3"/>`;
      s += `<ellipse cx="0" cy="0" rx="36" ry="41" fill="${sk}" stroke="${ol}" stroke-width="3.5"/>`;
      const st = (spec.hair && spec.hair.style) || "short";
      if (st !== "bald" && st !== "none") s += `<ellipse cx="0" cy="-1" rx="37" ry="42" fill="${hairC}" stroke="${dark(hairC, 0.3)}" stroke-width="3"/><path d="M-18,30 q18,10 36,0" stroke="${light(hairC, 0.12)}" stroke-width="3" fill="none"/>`;
      return s;
    }
    if (view === "front") {
      s += `<ellipse cx="-36" cy="4" rx="8" ry="11" fill="${sk}" stroke="${ol}" stroke-width="3"/><ellipse cx="36" cy="4" rx="8" ry="11" fill="${sk}" stroke="${ol}" stroke-width="3"/>`;
      s += `<ellipse cx="0" cy="0" rx="36" ry="41" fill="${sk}" stroke="${ol}" stroke-width="3.5"/>`;
      s += `<ellipse cx="-20" cy="14" rx="7" ry="4" fill="${mix(sk, "#e0605a", 0.35)}" opacity=".45"/><ellipse cx="20" cy="14" rx="7" ry="4" fill="${mix(sk, "#e0605a", 0.35)}" opacity=".45"/>`;
      const lx = (o.look || 0) * 3;
      for (const ex of [-13, 13]) {
        s += `<ellipse cx="${ex + lx}" cy="0" rx="5" ry="${eyeH}" fill="#1a1420"/>` + (blink ? "" : `<circle cx="${ex + lx + 1.8}" cy="-2.5" r="1.8" fill="#fff"/>`);
      }
      const bw = fc.brows === "thick" ? 6 : 4;
      s += `<path d="M-21,-13 q8,-5 15,-1 M6,-14 q8,-4 15,1" stroke="${facial}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M-2,4 q-5,10 1,13" stroke="${ol}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      if (m > 0.12) { // open mouth: height follows loudness, width follows the sound (wide "ee" vs round "oo")
        const rx = 5 + 5 * wd + 2 * m, ry = 1.6 + 8.4 * m;
        s += `<ellipse cx="0" cy="${f(25 + ry * 0.25)}" rx="${f(rx)}" ry="${f(ry)}" fill="#5a1e26" stroke="${ol}" stroke-width="2"/>`;
        if (m > 0.35) s += `<path d="M${f(-rx * 0.7)},${f(25 + ry * 0.25 - ry * 0.62)} h${f(rx * 1.4)}" stroke="#f4efe6" stroke-width="${f(1.5 + 2 * m)}" stroke-linecap="round"/>`;
        if (m > 0.5) s += `<ellipse cx="0" cy="${f(25 + ry * 0.85)}" rx="${f(rx * 0.55)}" ry="${f(ry * 0.28)}" fill="#c4505c"/>`;
      }
      else s += `<path d="M-9,24 q9,${fc.smile === false ? 0 : 6} 18,0" stroke="#5a1e26" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      if (fc.beard === "full") s += `<path d="M-36,4 q2,48 36,52 q34,-4 36,-52 q-6,22 -18,26 q-18,-8 -36,0 q-12,-4 -18,-26z" fill="${facial}" stroke="${dark(facial, 0.3)}" stroke-width="2"/>`;
      if (fc.beard === "short") s += `<path d="M-30,16 q4,26 30,28 q26,-2 30,-28 q-6,14 -14,16 q-16,-6 -32,0 q-8,-2 -14,-16z" fill="${facial}" opacity=".95"/>`;
      if (fc.mustache === "thick") s += `<path d="M-15,20 q15,-9 30,0 q-6,6 -15,3 q-9,3 -15,-3z" fill="${facial}"/>`;
      if (fc.mustache === "handlebar") s += `<path d="M-22,14 q8,10 22,4 q14,6 22,-4 q-4,12 -22,10 q-18,2 -22,-10z" fill="${facial}"/>`;
      if (fc.whiskers) s += `<path d="M-35,-4 q-2,26 8,32 l4,-22z M35,-4 q2,26 -8,32 l-4,-22z" fill="${facial}"/>`;
      if (fc.glasses) s += `<g fill="none" stroke="#2a2a2a" stroke-width="3"><circle cx="-13" cy="0" r="10"/><circle cx="13" cy="0" r="10"/><path d="M-3,0 h6"/></g>`;
      if (fc.lines) s += `<path d="M-16,8 q-4,8 -2,14 M16,8 q4,8 2,14" stroke="${ol}" stroke-width="2" fill="none" opacity=".6"/>`;
      return s;
    }
    // profile, facing +x
    s += `<path d="${smooth([[-34, -8], [-30, -32], [-8, -42], [20, -38], [34, -20], [36, -4], [44, 6], [36, 12], [34, 22], [26, 36], [8, 42], [-14, 38], [-30, 24]])}" fill="${sk}" stroke="${ol}" stroke-width="3.5"/>`;
    s += `<ellipse cx="-8" cy="4" rx="8" ry="11" fill="${sk}" stroke="${ol}" stroke-width="3"/><path d="M-10,0 q4,4 0,8" stroke="${ol}" stroke-width="2" fill="none"/>`;
    s += `<ellipse cx="20" cy="16" rx="7" ry="4" fill="${mix(sk, "#e0605a", 0.35)}" opacity=".45"/>`;
    s += `<ellipse cx="${f(20 + (o.look || 0) * 2)}" cy="-4" rx="4.5" ry="${eyeH}" fill="#1a1420"/>` + (blink ? "" : `<circle cx="22" cy="-6.5" r="1.6" fill="#fff"/>`);
    s += `<path d="M12,-16 q8,-5 16,-1" stroke="${facial}" stroke-width="${fc.brows === "thick" ? 6 : 4}" fill="none" stroke-linecap="round"/>`;
    if (m > 0.12) s += `<path d="M${f(27 - 2 * wd)},24 q${f(7 + 3 * wd)},${f(2 + 10 * m)} ${f(10 + 2 * wd)},-2" fill="#5a1e26" stroke="${ol}" stroke-width="2"/>`;
    else s += `<path d="M26,25 q6,3 10,-1" stroke="#5a1e26" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    if (fc.beard === "full") s += `<path d="M-14,10 q0,34 24,36 q20,0 26,-20 q-8,4 -16,2 q-10,-6 -18,-2 q-8,-4 -16,-16z" fill="${facial}" stroke="${dark(facial, 0.3)}" stroke-width="2"/>`;
    if (fc.beard === "short") s += `<path d="M-10,18 q2,22 22,24 q16,-2 22,-16 q-8,4 -14,2 q-14,-4 -30,-10z" fill="${facial}" opacity=".95"/>`;
    if (fc.mustache === "thick") s += `<path d="M24,15 q10,-4 18,1 q-6,7 -18,4z" fill="${facial}"/>`;
    if (fc.mustache === "handlebar") s += `<path d="M22,14 q12,-4 22,2 q4,6 -2,10 q0,-6 -8,-6 q-6,2 -12,-6z" fill="${facial}"/>`;
    if (fc.whiskers) s += `<path d="M-4,-6 q-2,26 10,34 l6,-26z" fill="${facial}"/>`;
    if (fc.glasses) s += `<g fill="none" stroke="#2a2a2a" stroke-width="3"><circle cx="22" cy="-4" r="9"/><path d="M13,-4 h-18"/></g>`;
    if (fc.lines) s += `<path d="M28,4 q-6,8 -4,16" stroke="${ol}" stroke-width="2" fill="none" opacity=".6"/>`;
    return s;
  }

  // ======================================================================
  // PROPS (drawn in hand space: origin = hand, +y points along the forearm, away from the elbow)
  // ======================================================================
  const PROPS = {
    hoe(o) { // Egyptian fas: wooden handle, broad iron blade
      return `<path d="M0,-34 L0,148" stroke="#4a2c14" stroke-width="12" stroke-linecap="round"/><path d="M0,-34 L0,148" stroke="#9a6a3a" stroke-width="7" stroke-linecap="round"/>
        <path d="M-4,130 L-58,138 L-62,168 L-4,154 Z" fill="#7d8790" stroke="#3a3f46" stroke-width="4" stroke-linejoin="round"/><path d="M-12,140 L-54,146" stroke="#b9c2ca" stroke-width="3"/>`;
    },
    pickaxe() {
      return `<path d="M0,-30 L0,140" stroke="#4a2c14" stroke-width="12" stroke-linecap="round"/><path d="M0,-30 L0,140" stroke="#9a6a3a" stroke-width="7" stroke-linecap="round"/><path d="M-70,128 q70,-26 140,0 q-70,-6 -140,0z" fill="#7d8790" stroke="#3a3f46" stroke-width="4"/>`;
    },
    scroll(o) { // rolled document with a red seal
      return `<g transform="rotate(${o.angle == null ? 90 : o.angle})"><rect x="-10" y="-46" width="20" height="92" rx="9" fill="#f3e6c4" stroke="#8a6d3b" stroke-width="3"/><path d="M-10,-30 h20 M-10,30 h20" stroke="#c8b07a" stroke-width="3"/><circle cx="12" cy="0" r="9" fill="#c0392b" stroke="#7a1d14" stroke-width="2"/></g>`;
    },
    document(o) { // flat sheet held out (share certificate)
      return `<g transform="rotate(${o.angle == null ? 100 : o.angle}) translate(0,6)"><rect x="-34" y="0" width="68" height="88" rx="4" fill="#fbf4df" stroke="#8a6d3b" stroke-width="3"/><path d="M-24,16 h48 M-24,30 h48 M-24,44 h36 M-24,58 h44" stroke="#b9a27a" stroke-width="3"/><circle cx="18" cy="74" r="9" fill="#c0392b"/></g>`;
    },
    plans(o) { // rolled blueprint
      return `<g transform="rotate(${o.angle == null ? 80 : o.angle})"><rect x="-9" y="-60" width="18" height="120" rx="8" fill="#5b8fd6" stroke="#1f3f6e" stroke-width="3"/><ellipse cx="0" cy="-60" rx="9" ry="4" fill="#dce9ff" stroke="#1f3f6e" stroke-width="2"/></g>`;
    },
    cane() { return `<path d="M0,-20 L0,150" stroke="#2a1a10" stroke-width="7" stroke-linecap="round"/><circle cx="0" cy="-22" r="7" fill="#c9a24a"/>`; },
    stick() { return `<path d="M0,-40 L0,150" stroke="#5a3a1a" stroke-width="8" stroke-linecap="round"/>`; },
    flag(o) { // hand flag on a short pole; colours = stripes top->bottom
      const cs = o.colors || ["#ffffff"]; const h = 60 / cs.length;
      return `<path d="M0,-20 L0,-150" stroke="#5a3a1a" stroke-width="6" stroke-linecap="round" transform="rotate(180)"/><g transform="rotate(180) translate(0,-150)">${cs.map((c, i) => `<rect x="2" y="${f(i * h)}" width="88" height="${f(h)}" fill="${c}"/>`).join("")}<rect x="2" y="0" width="88" height="60" fill="none" stroke="#2a2a2a" stroke-width="2"/></g>`;
    },
    basket(o) { // maqtaf: woven palm-leaf basket (used on head/shoulder, origin = basket bottom centre)
      const fill = o.full === false ? "" : `<path d="M-44,-46 q44,-30 88,0z" fill="${o.soil || "#a8743f"}"/>`;
      return fill + `<path d="M-50,-46 L50,-46 L38,0 L-38,0 Z" fill="#c99a52" stroke="#6b4a1c" stroke-width="4" stroke-linejoin="round"/><path d="M-46,-32 L46,-32 M-42,-16 L42,-16" stroke="#9c7234" stroke-width="4"/><path d="M-30,-46 L-24,0 M0,-46 L0,0 M30,-46 L24,0" stroke="#9c7234" stroke-width="3"/>`;
    },
    sack() { return `<path d="M-34,0 q-10,-40 8,-62 q-6,-12 26,-12 q32,0 26,12 q18,22 8,62z" fill="#c8a978" stroke="#6b4a1c" stroke-width="4"/><path d="M-12,-64 q12,8 24,0" stroke="#6b4a1c" stroke-width="4" fill="none"/>`; },
    // ---- early medieval arms (711) ----
    spear() { // held upright: the head points up past the hand (toward -y when the arm hangs down)
      return `<path d="M0,-250 L0,120" stroke="#3a2410" stroke-width="10" stroke-linecap="round"/><path d="M0,-250 L0,120" stroke="#8a5a2c" stroke-width="5" stroke-linecap="round"/>
        <path d="M0,-312 q14,30 9,58 l-9,8 l-9,-8 q-5,-28 9,-58z" fill="#aab4bd" stroke="#3a3f46" stroke-width="3" stroke-linejoin="round"/><path d="M0,-300 L0,-256" stroke="#e2e8ee" stroke-width="2"/>`;
    },
    sword() { // straight double-edged sword, hilt in the hand, blade along the forearm line
      return `<rect x="-5" y="-22" width="10" height="26" rx="3" fill="#5a3a1a" stroke="#2a1a10" stroke-width="2"/><circle cx="0" cy="-24" r="6" fill="#c9a24a" stroke="#6b4a1c" stroke-width="2"/>
        <rect x="-20" y="4" width="40" height="8" rx="3" fill="#c9a24a" stroke="#6b4a1c" stroke-width="2"/><path d="M-6,12 L6,12 L5,124 L0,138 L-5,124Z" fill="#c4ccd3" stroke="#3a3f46" stroke-width="3" stroke-linejoin="round"/><path d="M0,16 L0,124" stroke="#eef2f5" stroke-width="2"/>`;
    },
    shield(o) { // round wooden shield with a leather rim and an iron boss, carried on the forearm
      const c = o.color || "#8a5a2c";
      return `<g transform="translate(0,-18)"><circle r="54" fill="${dark(c, 0.35)}"/><circle r="50" fill="${c}" stroke="#3a2410" stroke-width="4"/><circle r="40" fill="none" stroke="${light(c, 0.18)}" stroke-width="3" stroke-dasharray="10 7"/>
        <path d="M-50,0 h100 M0,-50 v100" stroke="${dark(c, 0.2)}" stroke-width="3" opacity=".6"/><circle r="14" fill="#9aa4ad" stroke="#3a3f46" stroke-width="3"/><circle cx="-4" cy="-4" r="4" fill="#e2e8ee"/></g>`;
    },
    moneybag() { return `<path d="M-30,0 q-12,-38 10,-56 q-8,-10 20,-10 q28,0 20,10 q22,18 10,56z" fill="#c9a24a" stroke="#6b4a1c" stroke-width="4"/><text x="0" y="-16" text-anchor="middle" font-size="30" font-weight="900" fill="#6b4a1c" font-family="sans-serif">£</text>`; },
  };

  // ======================================================================
  // OUTFIT bodies
  // ======================================================================
  function outfitColors(spec) {
    const o = spec.outfit || {}; const c = o.color || "#d8c9a8";
    return { o, c, ol: dark(c, 0.45), sh: dark(c, 0.14), hi: light(c, 0.16) };
  }
  const SKIRT = { galabiya: 150, milaya: 156, dress: 120, frock_coat: 96, stambouli: 92, suit: 26, shirt: 10, uniform: 30 };
  const SLEEVE = { galabiya: "wide", milaya: "wide", dress: "long", frock_coat: "long", stambouli: "long", suit: "long", shirt: "long", uniform: "long", linen: "none" };

  // skirt / coat-tail polygon (side view): from hip down to hemLen, following legs
  function skirtSide(hip, legs, hemLen, widen, col, ol, sway = 0) {
    const hemY = hip[1] + hemLen;
    const at = (L) => { // x of the leg chain at hemY
      const [h, k, a] = L; if (hemY <= k[1]) { const u = (hemY - h[1]) / Math.max(1, k[1] - h[1]); return h[0] + (k[0] - h[0]) * u; }
      const u = clamp((hemY - k[1]) / Math.max(1, a[1] - k[1])); return k[0] + (a[0] - k[0]) * u;
    };
    const xs = legs.map(at); const sw = sway * Math.min(40, hemLen * 0.22); // hem trails or swings with the body (follow-through)
    const lo = Math.min(...xs, hip[0] - 20) - 22 - widen + sw, hi = Math.max(...xs, hip[0] + 20) + 22 + widen + sw;
    const d = `M${P([hip[0] - 31, hip[1] - 6])} L${P([hip[0] + 31, hip[1] - 6])} Q${P([hi + 2, hip[1] + hemLen * 0.5])} ${P([hi, hemY])} Q${P([(lo + hi) / 2, hemY + 8])} ${P([lo, hemY])} Q${P([lo - 2, hip[1] + hemLen * 0.5])} ${P([hip[0] - 31, hip[1] - 6])}Z`;
    return `<path d="${d}" fill="${col}" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/><path d="M${P([(lo + hi) / 2 - 6, hemY - hemLen * 0.6])} q4,${f(hemLen * 0.3)} -2,${f(hemLen * 0.55)}" stroke="${dark(col, 0.12)}" stroke-width="4" fill="none"/>`;
  }

  // ======================================================================
  // THE FIGURE
  // ======================================================================
  function figure(spec, opts = {}) {
    spec = spec || {};
    const view = opts.view || "side";
    const t = opts.t || 0, ph = opts.phase || 0, sp = opts.speed || 1;
    const poseFn = POSES[opts.pose || (view === "front" ? "stand" : "idle")] || POSES.idle;
    let pose = Object.assign({}, poseFn(t, ph, sp, opts.k == null ? 1 : opts.k), opts.poseOverride || {});
    // pose blending: opts.from = {pose, t, blend 0..1} eases from another pose (held at its time t) into this one
    if (opts.from && POSES[opts.from.pose] && (opts.from.blend == null || opts.from.blend < 1)) {
      const a = POSES[opts.from.pose](opts.from.t == null ? t : opts.from.t, ph, sp, 1), u = ease(clamp(opts.from.blend || 0));
      const mixv = (x, y) => (typeof x === "number" && typeof y === "number" ? x + (y - x) * u : Array.isArray(x) && Array.isArray(y) ? x.map((v, i) => v + (y[i] - v) * u) : u < 0.5 ? x : y);
      const out = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(pose)])) out[k] = mixv(a[k] == null ? pose[k] : a[k], pose[k] == null ? a[k] : pose[k]);
      pose = out;
    }
    const sk = spec.skin || "#c98a5a", skOl = dark(sk, 0.42);
    const { o: outfit, c: oc, ol: ool, sh: osh } = outfitColors(spec);
    const type = outfit.type || "galabiya";
    const sleeve = outfit.sleeves || SLEEVE[type] || "long";
    const legsSpec = spec.legs || {}; const legC = legsSpec.type === "bare" ? sk : (legsSpec.color || dark(oc, 0.3));
    const feet = spec.feet || {}; const footC = feet.type === "bare" ? sk : (feet.color || "#3a2618");
    const build = spec.build || {}; const bw = build.w || 1, bh = build.h || 1;
    const rnd = rng((opts.seed || 1) * 7919 + 13);
    rnd(); rnd(); // keep the old random sequence for anything drawn after this
    const seed = opts.seed || 1;
    const lid = opts.lid != null ? opts.lid : lidAt(t + ph, seed);
    // lip sync: a character marked lipsync opens its mouth with the voice's loudness (engine sets VOICE and NOW)
    let mouth = opts.mouth != null ? opts.mouth : (pose.mouth || 0);
    if (opts.lipsync && root.VOICE && root.NOW != null) mouth = root.VOICE.mouth(root.NOW + (opts.lipsyncOffset || 0));
    // breathing: chest rises, shoulders lift a little (opts.breath = 0 turns it off)
    const breath = (opts.breath == null ? 1 : opts.breath) * breathAt(t, opts.pose, seed);
    // follow-through: cloth and tassels trail behind movement and swing on after a stop.
    // sway > 0 = toward the face. Sources: opts.sway, opts.vel (screen px/s while moving), opts.since + opts.stopVel (after a stop),
    // and the pose's own lean changes (cloth lags the torso).
    const flipS = opts.flip || 1, Mo = MO();
    let sway = opts.sway || 0;
    if (opts.vel) sway += -clamp(opts.vel * flipS / 220, -1, 1) * 0.6;
    if (opts.since != null && opts.stopVel && Mo) sway += Mo.settle(opts.since, { amp: -clamp(opts.stopVel * flipS / 220, -1, 1) * 0.6, freq: 1.6, decay: 2.6 });
    if (view === "side" && !opts.noLag) { const prev = poseFn(t - 0.12, ph, sp, opts.k == null ? 1 : opts.k); sway -= clamp(((pose.lean || 0) - (prev.lean || 0)) / 30, -0.8, 0.8); }
    sway = clamp(sway, -1.2, 1.2);
    const front = view === "front" || view === "back", backView = view === "back";

    // ---- legs (relative to hip at origin), then ground the body ----
    const hipOff = front ? 18 : 3;
    const legChain = (L, side) => { const m = front ? side : 1; const h = [front ? side * hipOff : side * hipOff * 0.3, 0]; const k = along(h, L[0], THIGH, m); const a = along(k, L[0] + L[1], SHIN, m); return [h, k, a]; };
    let legB = legChain(pose.legB || [0, 0], -1), legF = legChain(pose.legF || [0, 0], 1);
    let hipY = pose.seated ? -112 : -(Math.max(legB[2][1], legF[2][1]) + 14);
    hipY -= pose.jump || 0;
    const sh = (L) => L.map((p) => [p[0], p[1] + hipY]);
    legB = sh(legB); legF = sh(legF);
    const hip = [0, hipY];

    // ---- torso (rotated by lean around hip) ----
    const lean = front ? 0 : (pose.lean || 0);
    const chest = (y) => (y < -40 ? (y + 40) / -88 : 0); // 0 at the waist .. 1 at the shoulders
    const T = (p) => rot([p[0] * bw * (1 + 0.012 * breath * chest(p[1])), p[1] * (1 + 0.016 * breath) - 1.6 * breath * chest(p[1]) + hipY], hip, lean); // torso-local -> world
    const armSide = (side) => front ? [side * 41 * bw, SHOULDER_Y] : [side * 4, SHOULDER_Y];
    const armChain = (A, side) => {
      const m = front ? side : 1; const s = T(armSide(side));
      const a1 = (A[0]) - lean, a2 = a1 + A[1];
      const e = along(s, a1, UPPER, m); const h = along(e, a2, FORE, m);
      return { s, e, h, a2: m > 0 ? a2 : -a2 };
    };
    const arm = { B: armChain(pose.armB || [0, 0], -1), F: armChain(pose.armF || [0, 0], 1) };

    // ---- drawing helpers ----
    const legW = 26 * bw, armW = 23 * bw;
    function drawLeg(L, back) {
      const [h, k, a] = L; const shade = back ? (c) => dark(c, 0.12) : (c) => c;
      const showSkin = (type === "galabiya" || type === "milaya" || type === "dress");
      const legCol = showSkin && legsSpec.type !== "trousers" ? sk : legC;
      let s = strokeOutline([h, k, a], legW, back ? dark(legCol, 0.5) : dark(legCol, 0.42)) + strokeFill([h, k, a], legW, shade(legCol));
      // foot
      if (front) {
        const fx = a[0] + (a[0] > 0 ? 6 : -6);
        s += `<ellipse cx="${f(fx)}" cy="${f(a[1] + 10)}" rx="${f(17 * bw)}" ry="9" fill="${shade(footC)}" stroke="${dark(footC, 0.45)}" stroke-width="3"/>`;
      } else {
        const ang = pose.step ? clamp((a[0] - h[0]) * -0.35, -25, 25) : 0;
        s += `<g transform="translate(${P(a)}) rotate(${f(ang)})"><path d="M-14,-6 Q-16,12 0,12 L30,12 Q38,10 34,0 Q26,-8 10,-10 Z" fill="${shade(footC)}" stroke="${dark(footC, 0.45)}" stroke-width="3" stroke-linejoin="round"/></g>`;
      }
      return s;
    }
    function drawArm(A, back) {
      const shade = back ? (c) => dark(c, 0.12) : (c) => c;
      const sleeveC = outfit.sleeveColor || oc;
      const upperC = sleeve === "none" ? sk : sleeveC;
      const foreC = sleeve === "rolled" || sleeve === "none" ? sk : sleeveC;
      let s = strokeOutline([A.s, A.e, A.h], armW, dark(upperC, 0.48));
      s += strokeFill([A.s, A.e], armW, shade(upperC)) + strokeFill([A.e, A.h], armW * 0.9, shade(foreC));
      if (sleeve === "wide") { // flared galabiya cuff
        const mid = [A.e[0] + (A.h[0] - A.e[0]) * 0.72, A.e[1] + (A.h[1] - A.e[1]) * 0.72];
        s += `<g transform="translate(${P(mid)}) rotate(${f(-A.a2)})"><path d="M-17,-8 L17,-8 L22,12 L-22,12Z" fill="${shade(sleeveC)}" stroke="${dark(sleeveC, 0.45)}" stroke-width="3" stroke-linejoin="round"/></g>`;
      }
      if (sleeve === "rolled") s += `<g transform="translate(${P(A.e)}) rotate(${f(-A.a2)})"><rect x="-14" y="-4" width="28" height="12" rx="5" fill="${shade(sleeveC)}" stroke="${dark(sleeveC, 0.45)}" stroke-width="3"/></g>`;
      if (sleeve === "long" && outfit.cuff) s += `<g transform="translate(${P(A.h)}) rotate(${f(-A.a2)})"><rect x="-11" y="-14" width="22" height="7" fill="${outfit.cuff}"/></g>`;
      return s;
    }
    function drawHand(A, back, pointing, fist) {
      const c = back ? dark(sk, 0.1) : sk;
      let s = `<g transform="translate(${P(A.h)}) rotate(${f(-A.a2)})">`;
      if (pointing) s += `<path d="M0,0 L0,30" stroke="${skOl}" stroke-width="12" stroke-linecap="round"/><path d="M0,0 L0,30" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`;
      s += `<ellipse cx="0" cy="6" rx="${fist ? 12 : 11}" ry="${fist ? 12 : 14}" fill="${c}" stroke="${skOl}" stroke-width="3"/>`;
      if (!fist && !pointing) s += `<path d="M-9,2 q-8,6 -6,14" stroke="${skOl}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      return s + `</g>`;
    }
    function drawProp(A, pr) {
      const fn = PROPS[pr.name]; if (!fn) return "";
      const ang = pose.propAngle != null && A === arm.F ? -pose.propAngle : -A.a2;
      return `<g transform="translate(${P(A.h)}) rotate(${f(ang + (pr.rot || 0))}) scale(${pr.scale || 1})">${fn(pr)}</g>`;
    }

    // ---- torso shapes ----
    function torsoShape() {
      const w = (x) => x; let s = "";
      if (type === "linen") {
        // Pleated wrap with a diagonal sash and a blue-and-gold collar.
        const shape = (pts, color) => `<path d="${pathD(pts.map(T))}Z" fill="${color}" stroke="${dark(color, .38)}" stroke-width="3"/>`;
        const hem = 67, trail = sway * 8;
        s += shape([[-31,-122],[29,-122],[30,-6],[-33,-6]], sk);
        s += shape([[-33,-124],[-11,-124],[31,-26],[14,-12]], oc);
        s += shape([[-35,-19],[36,-19],[56+trail,hem],[-54+trail,hem]], oc);
        s += shape([[-35,-17],[35,-17],[36,-6],[-36,-6]], outfit.belt || "#bd8129");
        for (let i = -2; i <= 2; i++) s += `<path d="M${P(T([12*i,-4]))} L${P(T([18*i+trail,hem-3]))}" stroke="${osh}" stroke-width="2"/>`;
        if (!backView) for (const [dy, color] of [[0,"#ba7d2b"],[6,"#147589"],[12,"#dfad47"]])
          s += `<path d="M${P(T([-30,-123+dy]))} Q${P(T([0,-73+dy]))} ${P(T([29,-123+dy]))}" stroke="${color}" stroke-width="6" fill="none"/>`;
        return s;
      }
      if (front) {
        const pts = [[-44, -124], [44, -124], [40, -60], [36, 0], [-36, 0], [-40, -60]].map((p) => T(p));
        s += `<path d="${smooth(pts)}" fill="${oc}" stroke="${ool}" stroke-width="4"/>`;
      } else {
        const pts = [[-28, 0], [30, 0], [34, -50], [32, -100], [22, -126], [-22, -128], [-32, -96], [-34, -44]].map((p) => T(p));
        s += `<path d="${smooth(pts)}" fill="${oc}" stroke="${ool}" stroke-width="4"/>`;
        s += `<path d="${smooth([[-30, -20], [-32, -90], [-20, -120], [-12, -110], [-18, -40]].map((p) => T(p)))}" fill="${osh}" opacity=".55"/>`;
      }
      return s;
    }
    function outfitDetails() {
      let s = ""; const L = (pts, c, w) => `<path d="${pathD(pts.map(T))}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      const cx = front ? 0 : 14; if (backView) return "";
      if (type === "galabiya") {
        s += L([[cx - 8, -124], [cx, -96], [cx + 8, -124]], dark(oc, 0.3), 4);
        if (outfit.belt) s += L([[front ? -38 : -32, -24], [front ? 38 : 33, -24]], outfit.belt, 12);
      }
      if (type === "frock_coat" || type === "suit" || type === "stambouli" || type === "uniform") {
        const shirt = outfit.shirt || "#f4f1ea";
        if (type === "stambouli") { // high-buttoned Ottoman-Egyptian formal coat
          for (let i = 0; i < 5; i++) s += `<circle cx="${P(T([cx, -110 + i * 22])).split(",")[0]}" cy="${P(T([cx, -110 + i * 22])).split(",")[1]}" r="4" fill="${outfit.trim || "#d4af37"}"/>`;
          s += L([[cx - 10, -126], [cx + 10, -126]], outfit.trim || "#d4af37", 6);
          if (outfit.sash) s += L(front ? [[-40, -118], [36, -12]] : [[-24, -118], [28, -20]], outfit.sash, 12);
          if (outfit.medal) { const m = T([front ? -18 : 18, -84]); s += `<path d="M${P([m[0], m[1] - 13])} l4,9 10,1 -8,6 3,10 -9,-6 -9,6 3,-10 -8,-6 10,-1z" fill="${outfit.medal}" stroke="#7a5a10" stroke-width="2"/>`; }
        } else {
          s += `<path d="${pathD([[cx - 12, -126], [cx + 12, -126], [cx + 4, -74], [cx - 4, -74]].map(T))}Z" fill="${shirt}" stroke="${dark(shirt, 0.3)}" stroke-width="2"/>`;
          if (outfit.tie) s += `<path d="${pathD([[cx - 4, -120], [cx + 4, -120], [cx + 6, -80], [cx, -72], [cx - 6, -80]].map(T))}Z" fill="${outfit.tie}"/>`;
          if (outfit.cravat) s += `<path d="${pathD([[cx - 10, -124], [cx + 10, -124], [cx + 6, -108], [cx - 6, -108]].map(T))}Z" fill="${outfit.cravat}"/>`;
          s += L([[cx - 14, -124], [cx - 4, -84], [cx - 4, -30]], dark(oc, 0.35), 4) + (front ? L([[cx + 14, -124], [cx + 4, -84]], dark(oc, 0.35), 4) : "");
          if (outfit.vest) s += `<path d="${pathD([[cx - 4, -84], [cx + 4, -84], [cx + 4, -40], [cx - 4, -40]].map(T))}Z" fill="${outfit.vest}"/>`;
          for (let i = 0; i < 3; i++) { const b = T([cx + (front ? 6 : 2), -70 + i * 18]); s += `<circle cx="${f(b[0])}" cy="${f(b[1])}" r="3.5" fill="${dark(oc, 0.5)}"/>`; }
        }
      }
      if (type === "shirt") s += L([[cx - 10, -124], [cx, -110], [cx + 10, -124]], dark(oc, 0.3), 4) + L([[cx, -110], [cx, -10]], dark(oc, 0.18), 3);
      if (type === "dress") { s += L([[cx - 12, -124], [cx, -112], [cx + 12, -124]], dark(oc, 0.3), 4); s += L([[front ? -34 : -28, -40], [front ? 34 : 30, -40]], outfit.belt || dark(oc, 0.25), 7); }
      return s;
    }
    function neckAndHead(layer) {
      const nb = T([front ? 0 : 6, NECK_Y + 4]);
      const hc = T([front ? 0 : 8, NECK_Y - 44]);
      const tilt = lean * 0.4 + (pose.head || 0) * (front ? 0.6 : 1) + sway * (front ? 2 : 5);
      if (layer === "back") return `<g transform="translate(${P(hc)}) rotate(${f(tilt)})">${headwear(spec, view, "back", sway)}</g>`;
      let s = `<path d="M${P(nb)} L${P([hc[0], hc[1] + 22])}" stroke="${skOl}" stroke-width="27" stroke-linecap="round"/><path d="M${P(nb)} L${P([hc[0], hc[1] + 22])}" stroke="${dark(sk, 0.08)}" stroke-width="21" stroke-linecap="round"/>`;
      s += `<g transform="translate(${P(hc)}) rotate(${f(tilt)})">`;
      s += face(spec, view, { lid, mouth, look: opts.look });
      if (backView && spec.head && (spec.head.wear === "scarf" || spec.head.wear === "milaya")) s += `<path d="M-46,-6 q0,-52 46,-54 q46,2 46,54 q4,40 14,76 h-120 q10,-36 14,-76z" fill="${spec.head.color}" stroke="${dark(spec.head.color, 0.45)}" stroke-width="3"/>`;
      if (!(spec.head && (spec.head.wear === "scarf" || spec.head.wear === "milaya"))) s += hairShape(spec, view);
      s += headwear(spec, view, "front", sway);
      if (opts.prop && opts.prop.hand === "head") s += `<g transform="translate(0,-36)">${PROPS[opts.prop.name] ? PROPS[opts.prop.name](opts.prop) : ""}</g>`;
      return s + `</g>`;
    }

    // ---- assemble ----
    const skirtLen = outfit.length != null ? outfit.length : (SKIRT[type] || 0);
    const isRobe = type === "galabiya" || type === "milaya" || type === "dress";
    const prop = opts.prop; const pHand = prop && prop.hand !== "head" ? (prop.hand || "F") : null;
    // Contact shadows stay on the ground and weaken as the feet lift.
    let s = `<ellipse cx="0" cy="4" rx="${f(76 * bw)}" ry="12" fill="#26142a" opacity=".11"/>`;
    if (!pose.seated) for (const leg of [legB, legF]) {
      const contact = clamp(1 - Math.max(0, -leg[2][1] - 14) / 36);
      s += `<ellipse cx="${f(leg[2][0])}" cy="3" rx="28" ry="6" fill="#2d1621" opacity="${f(.24 * contact)}"/>`;
    }
    s += neckAndHead("back").replace(/^/, ""); // scarf back layer sits behind everything
    if (!front) { s += drawArm(arm.B, true); if (pHand === "B") s += drawProp(arm.B, prop); s += drawHand(arm.B, true, false, pose.grip); }
    s += drawLeg(legB, !front); s += drawLeg(legF, false);
    if (pose.seated) s += `<rect x="-60" y="${f(hipY - 6)}" width="120" height="20" rx="6" fill="#5a3a24"/>`;
    // trousers under coats
    if (!isRobe && skirtLen > 0) s += skirtSide(hip, [legB, legF], skirtLen, 0, oc, ool, sway * 0.7);
    if (isRobe) s += front
      ? `<path d="M${P([-38 * bw, hipY - 6])} L${P([38 * bw, hipY - 6])} L${P([(54 + (pose.legF[0] || 0)) * bw + sway * 14, hipY + skirtLen])} Q${f(sway * 18)},${f(hipY + skirtLen + 10)} ${P([-(54 + (pose.legB[0] || 0)) * bw + sway * 14, hipY + skirtLen])}Z" fill="${oc}" stroke="${ool}" stroke-width="4" stroke-linejoin="round"/>`
      : skirtSide(hip, [legB, legF], skirtLen, 6 * bw, oc, ool, sway);
    s += torsoShape() + (backView ? "" : outfitDetails());
    s += neckAndHead("front");
    if (front) { s += drawArm(arm.B, false); if (pHand === "B") s += drawProp(arm.B, prop); s += drawHand(arm.B, false, false, pose.fist || pose.grip); }
    s += drawArm(arm.F, false); if (pHand === "F") s += drawProp(arm.F, prop); s += drawHand(arm.F, false, pose.pointing, pose.fist || pose.grip);

    const sc = (opts.scale || 1) * bh; const flip = opts.flip || 1;
    return `<g transform="translate(${f(opts.x || 0)},${f(opts.y || 0)}) scale(${f(sc * flip)},${f(sc)})">${s}</g>`;
  }

  // ======================================================================
  // CROWDS: rows of varied people, back rows first. Returns SVG.
  // cfg = { seed, cast: [ids], rows, perRow, y0, dy, x0, x1, scale0, dscale, poses:[..], view, t, tint }
  // ======================================================================
  function crowd(cast, cfg) {
    const r = rng(cfg.seed || 5); let s = "";
    const rows = cfg.rows || 3;
    for (let row = 0; row < rows; row++) {
      const n = cfg.perRow || 8; const y = cfg.y0 + row * (cfg.dy || 120); const sc = cfg.scale0 + row * (cfg.dscale || 0.15);
      const items = [];
      for (let i = 0; i < n; i++) {
        const id = cfg.cast[Math.floor(r() * cfg.cast.length)]; const spec = vary(cast[id], r);
        const x = cfg.x0 + (i + 0.5 + (r() - 0.5) * 0.6) * (cfg.x1 - cfg.x0) / n + (row % 2) * 20;
        const pose = cfg.poses[Math.floor(r() * cfg.poses.length)];
        items.push(figure(spec, { x, y: y + r() * 16, scale: sc * (0.92 + r() * 0.14), view: cfg.view || "front", pose, t: cfg.t || 0, phase: r() * 6.28, seed: row * 100 + i, flip: cfg.view === "side" ? (r() < 0.5 ? 1 : -1) : 1, prop: cfg.props && r() < (cfg.propChance || 0.2) ? cfg.props[Math.floor(r() * cfg.props.length)] : null }));
      }
      let g = items.join("");
      if (cfg.tint) { const k = cfg.tint[1] * (1 - row / rows); g += ""; s += `<g>${g}</g>` + (k > 0 ? "" : ""); }
      else s += g;
      if (cfg.haze && row < rows - 1) s += `<rect x="-20" y="${f(y - 600)}" width="1120" height="700" fill="${cfg.haze}" opacity="${f(0.18)}"/>`;
    }
    return s;
  }
  // small random variation of a cast entry (skin tone, garment colour) so crowds don't look cloned
  const SKINS = ["#8d5524", "#a86b3c", "#c68642", "#d29a64", "#e0ac69", "#b07a4f"];
  function vary(spec, r) {
    const s = JSON.parse(JSON.stringify(spec || {}));
    if (s.vary !== false) {
      if (s.skin) s.skin = mix(s.skin, SKINS[Math.floor(r() * SKINS.length)], 0.5);
      if (s.outfit && s.outfit.palette) s.outfit.color = s.outfit.palette[Math.floor(r() * s.outfit.palette.length)];
      if (s.head && s.head.palette) s.head.color = s.head.palette[Math.floor(r() * s.head.palette.length)];
      if (s.head && s.head.options) s.head.wear = s.head.options[Math.floor(r() * s.head.options.length)];
      if (s.face && s.face.options) Object.assign(s.face, s.face.options[Math.floor(r() * s.face.options.length)]);
    }
    return s;
  }

  const API = { figure, crowd, vary, POSES, PROPS, life: { breathAt, lidAt, mouthOf }, util: { mix, dark, light, rng, smooth, ease, clamp } };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.CHAR = API;
})(typeof window !== "undefined" ? window : globalThis);
