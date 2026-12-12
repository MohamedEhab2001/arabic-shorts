/* Illustrated history scenes. Each ILLUS[name](p, t) returns SVG markup for a 1080x1920 frame.
   p = progress 0..1 through the illustration's span, t = seconds since it appeared. Deterministic. */
(function (root) {
  const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const f = (n) => n.toFixed(1);

  // ---- shared pieces ----
  function worker(x, y, s, phase, t, col, kind) {
    const a = Math.sin(t * 4.2 + phase);
    let body = "";
    if (kind === "dig") {
      const lean = 18 + 14 * a; // torso lean
      const hx = 26 + 10 * a, hy = -70 + 18 * a; // hands
      body = `<g transform="rotate(${f(lean)} 0 -48)">
        <line x1="0" y1="-48" x2="0" y2="-96" stroke-width="16"/>
        <circle cx="0" cy="-110" r="12" stroke="none"/>
        <path d="M-8,-120 q8,-10 18,0" stroke-width="6" fill="none"/>
        <line x1="0" y1="-88" x2="${f(hx)}" y2="${f(hy)}" stroke-width="8"/>
      </g>
      <line x1="${f(10 + hx * 0.6)}" y1="${f(-60 + hy * 0.3)}" x2="${f(44 + 8 * a)}" y2="${f(4 + 6 * a)}" stroke-width="6"/>
      <path d="M${f(36 + 8 * a)},${f(0 + 6 * a)} l16,0 l-4,14 l-14,-2 z" stroke="none"/>`;
    } else {
      const step = Math.sin(t * 6 + phase) * 8;
      body = `<line x1="0" y1="-50" x2="0" y2="-98" stroke-width="16"/>
        <circle cx="0" cy="-112" r="12" stroke="none"/>
        <ellipse cx="0" cy="-132" rx="26" ry="12" stroke="none"/>
        <line x1="0" y1="-90" x2="-16" y2="-128" stroke-width="7"/>
        <line x1="0" y1="-90" x2="16" y2="-128" stroke-width="7"/>`;
      return `<g transform="translate(${f(x)},${f(y)}) scale(${f(s)})" stroke="${col}" fill="${col}" stroke-linecap="round">
        <line x1="0" y1="-50" x2="${f(-10 + step)}" y2="0" stroke-width="10"/><line x1="0" y1="-50" x2="${f(10 - step)}" y2="0" stroke-width="10"/>${body}</g>`;
    }
    return `<g transform="translate(${f(x)},${f(y)}) scale(${f(s)})" stroke="${col}" fill="${col}" stroke-linecap="round">
      <line x1="0" y1="-48" x2="-12" y2="0" stroke-width="10"/><line x1="0" y1="-48" x2="12" y2="0" stroke-width="10"/>${body}</g>`;
  }
  function palm(x, y, s, col) {
    return `<g transform="translate(${x},${y}) scale(${s})" fill="${col}" stroke="${col}">
      <path d="M0,0 q6,-60 -4,-130" stroke-width="9" fill="none"/>
      <path d="M-4,-130 q-40,-10 -70,20 q40,-20 70,-14z M-4,-130 q40,-14 72,14 q-40,-16 -72,-8z M-4,-130 q-20,-36 -60,-40 q36,14 56,44z M-4,-130 q24,-34 62,-36 q-38,14 -56,42z" stroke="none"/></g>`;
  }
  function sky(id, stops) {
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient></defs>`;
  }

  // ---- 1859: digging the canal ----
  function dig(p, t) {
    const r = rng(42);
    let s = sky("dsky", [[0, "#ffb86b"], [0.55, "#ffe2b0"], [1, "#fff1d6"]]);
    s += `<rect width="1080" height="1920" fill="url(#dsky)"/>`;
    s += `<circle cx="800" cy="640" r="230" fill="#fff6dc" opacity=".35"/><circle cx="800" cy="640" r="120" fill="#fff6dc"/>`;
    s += `<g transform="translate(540 1000) scale(${f(1 + 0.06 * p)}) translate(-540 -1000)">`;
    s += `<path d="M0,1000 Q150,930 320,985 T700,975 T1080,960 L1080,1040 L0,1040Z" fill="#eab676"/>`;
    s += palm(110, 1005, 0.55, "#7a5a3a") + palm(170, 1012, 0.4, "#7a5a3a") + palm(960, 1000, 0.5, "#7a5a3a");
    s += `<rect y="1010" width="1080" height="910" fill="#e9c389"/>`;
    // trench in perspective
    s += `<path d="M540,1012 L40,1920 L1040,1920 Z" fill="#cf9b5c"/>`;
    s += `<path d="M540,1014 L300,1920 L780,1920 Z" fill="#a9733f"/>`;
    for (let i = 0; i < 8; i++) { const y = 1060 + i * 110, k = (y - 1012) / 908; s += `<path d="M${f(540 - 500 * k)},${y} L${f(540 - 240 * k)},${y + 8}" stroke="#b98450" stroke-width="${f(2 + 4 * k)}"/><path d="M${f(540 + 500 * k)},${y} L${f(540 + 240 * k)},${y + 8}" stroke="#b98450" stroke-width="${f(2 + 4 * k)}"/>`; }
    // workers sorted by depth
    const ws = [];
    for (let i = 0; i < 46; i++) {
      const y = 1040 + Math.pow(r(), 1.4) * 820, k = (y - 1012) / 908;
      const zone = r();
      let x;
      if (zone < 0.5) x = 540 + (r() - 0.5) * 2 * 230 * k; // bottom
      else x = 540 + (r() < 0.5 ? -1 : 1) * (250 + r() * 230) * k; // slopes
      ws.push({ x, y, s: 0.12 + 1.25 * k, ph: r() * 6.28, kind: r() < 0.72 ? "dig" : "carry", dir: r() < 0.5 ? -1 : 1 });
    }
    ws.sort((a, b) => a.y - b.y);
    for (const w of ws) {
      const x = w.kind === "carry" ? w.x + w.dir * t * 22 * w.s : w.x;
      s += worker(x, w.y, w.s, w.ph, t, "#4a2c18", w.kind);
    }
    s += `</g>`;
    // dust
    for (let i = 0; i < 40; i++) { const x = (r() * 1080 + t * (20 + r() * 30)) % 1080, y = 1100 + r() * 700 - (t * 15 * r()) % 200; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2 + r() * 5)}" fill="#fff3d9" opacity="${f(0.25 + 0.3 * r())}"/>`; }
    s += `<rect width="1080" height="1920" fill="url(#dsky)" opacity="0"/>`;
    return s;
  }

  // ---- 1869: opening ceremony ----
  function ship(x, y, sc, t, col) {
    let smoke = "";
    for (let i = 0; i < 6; i++) { const k = ((t * 0.8 + i / 6) % 1); smoke += `<circle cx="${f(-40 - k * 160)}" cy="${f(-230 - k * 120)}" r="${f(18 + k * 40)}" fill="#e8e2e8" opacity="${f(0.7 * (1 - k))}"/>`; }
    const bob = Math.sin(t * 2 + x * 0.01) * 4;
    return `<g transform="translate(${f(x)},${f(y + bob)}) scale(${sc})">
      ${smoke}
      <path d="M-260,-40 L260,-40 L220,40 L-230,40 Z" fill="${col}"/>
      <rect x="-250" y="-44" width="500" height="12" fill="#c0392b"/>
      <rect x="-110" y="-110" width="200" height="70" fill="#f4ede1"/>
      ${[-80, -40, 0, 40].map((cx) => `<circle cx="${cx}" cy="-78" r="9" fill="#3a5a80"/>`).join("")}
      <rect x="-60" y="-210" width="44" height="100" fill="#2d2230"/><rect x="-60" y="-210" width="44" height="18" fill="#c0392b"/>
      <line x1="150" y1="-40" x2="150" y2="-300" stroke="#3a2a20" stroke-width="8"/>
      <line x1="-180" y1="-40" x2="-180" y2="-260" stroke="#3a2a20" stroke-width="8"/>
      <path d="M150,-290 Q210,-230 150,-160 Z" fill="#fffaf0"/><path d="M-180,-250 Q-125,-200 -180,-140 Z" fill="#fffaf0"/>
      <path d="M150,-300 l50,12 l-50,12z" fill="#e94b4b"/>
      <path d="M-180,-40 L150,-300 M150,-300 L250,-42" stroke="#3a2a20" stroke-width="3" fill="none"/>
    </g>`;
  }
  function opening(p, t) {
    const r = rng(7);
    let s = sky("osky", [[0, "#2a1d55"], [0.4, "#7a3b6e"], [0.52, "#f08a4b"], [0.53, "#f9b26b"]]);
    s += `<rect width="1080" height="1920" fill="url(#osky)"/>`;
    for (let i = 0; i < 50; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(r() * 700)}" r="${f(1 + r() * 2.5)}" fill="#fff" opacity="${f(0.3 + 0.5 * r())}"/>`;
    // fireworks
    const fw = [[0.2, 260, 380, "#ffd27a"], [0.9, 760, 300, "#ff6b9d"], [1.6, 480, 520, "#7ee0ff"], [2.3, 850, 560, "#ffd27a"], [3.0, 220, 600, "#a1ff8a"]];
    for (const [t0, x, y, c] of fw) {
      const k = (t - t0) / 1.3;
      if (k < 0 || k > 1) continue;
      const R = 40 + 170 * (1 - Math.pow(1 - k, 3));
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; s += `<line x1="${f(x + Math.cos(a) * R * 0.6)}" y1="${f(y + Math.sin(a) * R * 0.6)}" x2="${f(x + Math.cos(a) * R)}" y2="${f(y + Math.sin(a) * R + 30 * k * k)}" stroke="${c}" stroke-width="7" stroke-linecap="round" opacity="${f(1 - k)}"/>`; }
    }
    // far bank
    s += `<rect y="985" width="1080" height="30" fill="#c99a5e"/>`;
    s += palm(80, 992, 0.45, "#3b2840") + palm(140, 995, 0.35, "#3b2840") + palm(980, 992, 0.4, "#3b2840");
    s += `<path d="M700,990 l40,-50 l40,50z M660,990 h160 v-10 h-160z" fill="#f4ede1" opacity=".9"/>`;
    // water
    s += sky("water", [[0, "#2f6d9d"], [1, "#163e66"]]).replace("<defs>", "<defs>").replace("osky", "water");
    s += `<rect y="1012" width="1080" height="380" fill="url(#water)"/>`;
    for (let i = 0; i < 18; i++) { const y = 1030 + i * 20, x = ((r() * 1080 + t * 40 * (1 + i * 0.1)) % 1200) - 100; s += `<line x1="${f(x)}" y1="${y}" x2="${f(x + 60 + i * 4)}" y2="${y}" stroke="#fff" stroke-width="3" opacity=".25"/>`; }
    // ships
    s += ship(-250 + t * 120, 1130, 0.55, t, "#2d2230");
    s += ship(1300 - t * 90, 1260, 0.75, t + 1, "#1d2a3a");
    // near bank with crowd and bunting
    s += `<path d="M0,1390 Q540,1360 1080,1390 L1080,1920 L0,1920Z" fill="#d8ad70"/>`;
    s += `<path d="M0,1430 Q270,1480 540,1430 T1080,1430" stroke="#fff" stroke-width="3" fill="none"/>`;
    const bc = ["#e94b4b", "#ffd27a", "#3ee08f", "#5b8cff"];
    for (let i = 0; i < 24; i++) { const x = i * 45 + 10, yy = 1430 + 50 * Math.sin(Math.PI * ((x % 540) / 540)) * 0.5; s += `<path d="M${x},${f(yy)} l30,0 l-15,${f(34 + 4 * Math.sin(t * 5 + i))}z" fill="${bc[i % 4]}"/>`; }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 16; i++) {
      const x = i * 72 + (row % 2) * 36 + r() * 20, y = 1560 + row * 120, sc = 1 + row * 0.25, wave = Math.sin(t * 6 + i + row) * 14;
      s += `<g transform="translate(${f(x)},${y}) scale(${sc})" fill="#3a2337"><circle cy="-70" r="20"/><path d="M-32,0 q0,-48 32,-48 q32,0 32,48z"/>${(i + row) % 3 === 0 ? `<line x1="18" y1="-40" x2="${f(34 + wave * 0.3)}" y2="${f(-100 + wave)}" stroke="#3a2337" stroke-width="9" stroke-linecap="round"/>` : ""}</g>`;
    }
    return s;
  }

  // ---- 1956: nationalization speech ----
  function speech(p, t) {
    const r = rng(99);
    let s = sky("ssky", [[0, "#0b1733"], [1, "#2a3f6e"]]);
    s += `<rect width="1080" height="1920" fill="url(#ssky)"/>`;
    for (let i = 0; i < 3; i++) {
      const a = Math.sin(t * 0.9 + i * 2) * 14 + (i - 1) * 22;
      s += `<g transform="rotate(${f(a)} ${200 + i * 340} 1920)"><path d="M${200 + i * 340},1920 L${100 + i * 340},300 L${300 + i * 340},300 Z" fill="#fff" opacity=".07"/></g>`;
    }
    // radio waves from microphones
    for (let i = 0; i < 4; i++) { const k = ((t * 0.7 + i / 4) % 1); s += `<circle cx="540" cy="1040" r="${f(60 + k * 520)}" fill="none" stroke="#ffd27a" stroke-width="${f(10 * (1 - k))}" opacity="${f(0.6 * (1 - k))}"/>`; }
    // speaker silhouette (generic) behind podium
    const g = Math.sin(t * 3.2);
    s += `<g fill="#0a0f1e">
      <circle cx="540" cy="860" r="58"/>
      <path d="M420,1120 Q420,940 540,930 Q660,940 660,1120Z"/>
      <path d="M640,975 Q${f(720 + 10 * g)},${f(900 - 50 * g)} ${f(705 + 18 * g)},${f(820 - 70 * g)}" stroke="#0a0f1e" stroke-width="44" stroke-linecap="round" fill="none"/>
    </g>`;
    // podium + microphones
    s += `<path d="M380,1060 L700,1060 L670,1420 L410,1420Z" fill="#3b2a20"/><rect x="360" y="1040" width="360" height="40" rx="10" fill="#5a4030"/>`;
    s += `<path d="M500,1040 L520,990 M580,1040 L560,990 M540,1040 L540,985" stroke="#222" stroke-width="8"/>`;
    s += `<ellipse cx="520" cy="985" rx="14" ry="20" fill="#555"/><ellipse cx="560" cy="985" rx="14" ry="20" fill="#555"/><ellipse cx="540" cy="978" rx="14" ry="20" fill="#666"/>`;
    // crowd
    for (let row = 0; row < 4; row++) for (let i = 0; i < 14; i++) {
      const x = i * 82 + (row % 2) * 41 + r() * 16 - 20, y = 1520 + row * 115, sc = 1.05 + row * 0.22;
      const up = Math.max(0, Math.sin(t * 4 + i * 1.3 + row)) * 30;
      const col = row === 3 ? "#050812" : "#0c1430";
      s += `<g transform="translate(${f(x)},${y}) scale(${sc})" fill="${col}"><circle cy="-74" r="22"/><path d="M-36,0 q0,-52 36,-52 q36,0 36,52z"/>${(i + row) % 2 === 0 ? `<line x1="22" y1="-44" x2="34" y2="${f(-120 - up)}" stroke="${col}" stroke-width="12" stroke-linecap="round"/><circle cx="34" cy="${f(-126 - up)}" r="11"/>` : ""}</g>`;
    }
    return s;
  }

  // ---- 2021: the stuck container ship, top-down ----
  function stuck(p, t) {
    const r = rng(2021);
    let s = `<rect width="1080" height="1920" fill="#e6cb94"/>`;
    for (let i = 0; i < 220; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(r() * 1920)}" r="${f(1 + r() * 4)}" fill="#c9a86b" opacity=".5"/>`;
    const z = 1 + 0.08 * p;
    s += `<g transform="translate(540 1000) scale(${f(z)}) translate(-540 -1000)">`;
    // canal
    s += `<rect x="330" y="-200" width="420" height="2400" fill="#2a86c0"/><rect x="330" y="-200" width="18" height="2400" fill="#d9bb80"/><rect x="732" y="-200" width="18" height="2400" fill="#d9bb80"/>`;
    for (let i = 0; i < 26; i++) { const y = ((i * 90 + t * 30) % 2300) - 200; s += `<path d="M${f(380 + r() * 300)},${f(y)} q20,-8 40,0" stroke="#bfe6ff" stroke-width="4" fill="none" opacity=".45"/>`; }
    // queues of waiting ships (grow over time)
    const nq = Math.floor(2 + p * 5);
    for (let i = 0; i < nq; i++) {
      const yTop = 330 - i * 190, yBot = 1690 + i * 190;
      for (const y of [yTop, yBot]) s += `<g transform="translate(540,${y})"><path d="M-30,-80 Q0,-110 30,-80 L30,80 L-30,80Z" fill="#4a4f5c"/><rect x="-22" y="-50" width="44" height="100" fill="${["#e94b4b", "#5b8cff", "#ffb347"][i % 3]}"/><rect x="-24" y="56" width="48" height="20" fill="#f4f4f4"/></g>`;
    }
    // dredged patches at banks
    s += `<ellipse cx="335" cy="1190" rx="70" ry="110" fill="#b88d52"/><ellipse cx="745" cy="805" rx="70" ry="110" fill="#b88d52"/>`;
    // ship: length 920, rotated so bow and stern dig into both banks
    const cols = ["#e94b4b", "#5b8cff", "#ffb347", "#3ee08f", "#8e7cc3", "#f4f4f4", "#e67e22", "#1abc9c"];
    let cont = "";
    for (let cx = -360; cx < 300; cx += 44) for (let cy = -46; cy < 46; cy += 23) cont += `<rect x="${cx}" y="${cy}" width="40" height="20" fill="${cols[Math.floor(r() * cols.length)]}"/>`;
    const wob = Math.sin(t * 1.5) * 0.4;
    s += `<g transform="translate(540,1000) rotate(${f(-62 + wob)})">
      <path d="M-460,-62 L380,-62 Q470,-40 470,0 Q470,40 380,62 L-460,62 Z" fill="#1f6b46" stroke="#0e3d27" stroke-width="6"/>
      ${cont}
      <rect x="-450" y="-58" width="70" height="116" fill="#f2f2f2"/><rect x="-440" y="-40" width="50" height="80" fill="#d0d6de"/>
    </g>`;
    // excavator on the bank near the bow
    const arm = Math.sin(t * 2.4) * 14;
    s += `<g transform="translate(830,700)"><rect x="-40" y="-30" width="80" height="60" rx="8" fill="#f1c40f" stroke="#7a5d00" stroke-width="4"/><rect x="-46" y="-40" width="92" height="12" fill="#333"/><rect x="-46" y="28" width="92" height="12" fill="#333"/>
      <g transform="rotate(${f(150 + arm)})"><rect x="0" y="-9" width="110" height="18" fill="#f39c12"/><rect x="100" y="-18" width="30" height="36" fill="#7a5d00"/></g></g>`;
    // tugboats pushing
    for (const [x, y, a] of [[610, 760, 20], [470, 1250, 200]]) {
      const push = Math.sin(t * 3) * 6;
      s += `<g transform="translate(${x + push},${y}) rotate(${a})"><path d="M-40,-18 L30,-18 Q55,0 30,18 L-40,18Z" fill="#c0392b" stroke="#fff" stroke-width="4"/><rect x="-20" y="-10" width="26" height="20" fill="#fff"/></g>
        <path d="M${x - 70},${y + 20} q-30,10 -60,0" stroke="#fff" stroke-width="5" fill="none" opacity=".6"/>`;
    }
    s += `</g>`;
    return s;
  }

  // ======================================================================
  // v2 scenes: drawn characters (engine/characters.js + engine/cast.js) on sets (engine/sets.js)
  // ======================================================================
  const CH = () => root.CHAR, CA = () => root.CAST, SE = () => root.SETS;
  const cl = (v) => Math.max(0, Math.min(1, v));
  const ez = (u) => { u = cl(u); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
  const specCache = {};
  function castVar(id, seed) { // a cast entry with deterministic per-person variation
    const key = id + ":" + seed;
    if (!specCache[key]) specCache[key] = CH().vary(CA()[id], rng(seed * 31 + 7));
    return specCache[key];
  }
  function people(list, t) { // [{id, seed, x, y, ...figure opts}] -> SVG, back to front
    return list.slice().sort((a, b) => a.y - b.y).map((o) => CH().figure(o.id ? castVar(o.id, o.seed || 0) : o.spec, Object.assign({ t }, o))).join("");
  }

  // ---- depth: a camera that moves layers at different speeds (parallax) ----
  // cam = {x, y, z, r}: pan in px (at the main layer), zoom, roll in degrees. A layer's depth d: 0 = infinitely far
  // (does not move), 1 = the main action plane, >1 = foreground (moves faster than the action, drawn soft).
  const MO = () => root.MOTION;
  const CY = 1000;
  function layer(svg, d, cam, o = {}) {
    const z = Math.pow(cam.z || 1, d) * (o.overscan || (d < 1 ? 1 + 0.05 * (1 - d) : 1));
    const tx = -(cam.x || 0) * d, ty = -(cam.y || 0) * d;
    const blur = o.blur ? ` filter="url(#dof${o.blur})"` : "";
    return `<g transform="translate(540 ${CY}) rotate(${f((cam.r || 0) * d)}) scale(${z.toFixed(4)}) translate(${f(-540 + tx)} ${f(-CY + ty)})"${blur}>${svg}</g>`;
  }
  const dofDefs = () => `<defs>${[3, 6, 10].map((b) => `<filter id="dof${b}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${b}"/></filter>`).join("")}</defs>`;
  // camera from keyframes over the scene's progress p, plus a light hand-held drift
  function camera(p, t, ks, driftAmt = 1) {
    const M = MO();
    const v = M ? M.keys(p, ks.map((k) => ({ t: k.p, v: [k.x || 0, k.y || 0, k.z || 1], ease: k.ease || "sine.inOut" }))) : [0, 0, 1];
    const d = M ? M.drift(t, driftAmt) : { x: 0, y: 0, r: 0 };
    return { x: v[0] + d.x, y: v[1] + d.y, z: v[2], r: d.r };
  }
  // a walk that cruises at constant speed and stops with a short slow-down; returns {x, vel, since, stopVel, walking}
  function walkTo(t, x0, x1, tStart, speed) {
    const dist = Math.abs(x1 - x0), sgn = Math.sign(x1 - x0) || 1, dec = Math.min(0.35, 2 * dist / speed);
    const cruise = Math.max(0, dist - speed * dec / 2) / speed, tEnd = tStart + cruise + dec;
    const pos = (tt) => {
      const u = tt - tStart;
      if (u <= 0) return 0;
      if (u <= cruise) return speed * u;
      if (u <= cruise + dec) { const k = (u - cruise) / dec; return speed * cruise + speed * dec * (k - k * k / 2); }
      return dist;
    };
    const x = x0 + sgn * pos(t), vel = sgn * (pos(t) - pos(t - 1 / 60)) * 60;
    const walking = t > tStart && t < tEnd - 0.05;
    return { x, vel: t < tEnd ? vel : 0, walking, since: t >= tEnd ? t - tEnd : null, stopVel: sgn * speed,
      from: walking ? null : { pose: "walk", t: tEnd - 0.05, blend: (t - tEnd + 0.05) / 0.35 } }; // ease out of the stride into the next pose
  }
  // foreground pieces drawn soft (depth of field)
  function fgRocks() { // sand mounds and stones close to the lens, in the bottom corners
    let s = `<path d="M-120,1920 L-120,1690 Q60,1600 250,1700 Q330,1750 360,1920Z" fill="#c48a4e"/><path d="M-120,1730 Q70,1650 230,1730" stroke="#e2b071" stroke-width="10" fill="none"/>`;
    s += `<path d="M1200,1920 L1200,1640 Q1020,1580 860,1720 Q800,1790 790,1920Z" fill="#b97f46"/><path d="M1200,1680 Q1040,1620 900,1730" stroke="#dba86a" stroke-width="10" fill="none"/>`;
    for (const [x, y, rr, c] of [[120, 1760, 46, "#8a5a2e"], [210, 1800, 30, "#9c6838"], [950, 1745, 52, "#7d5028"], [870, 1810, 28, "#946233"]]) s += `<ellipse cx="${x}" cy="${y}" rx="${rr}" ry="${rr * 0.62}" fill="${c}"/>`;
    return s;
  }

  // ---- 1859: digging the canal ----
  function dig2(p, t) {
    const H = 640, r = rng(42);
    const cam = camera(p, t, [{ p: 0, x: -40, y: 10, z: 1.0 }, { p: 1, x: 50, y: -20, z: 1.1 }]);
    let s = dofDefs() + layer(SE().desert_dawn(t, p, { horizon: H }), 0.3, cam);
    let main = SE().trench(t, p, { horizon: H });
    const list = [];
    for (let i = 0; i < 44; i++) {
      const y = H + 30 + Math.pow(r(), 1.1) * 600, k = (y - H) / (1920 - H), sc = 0.06 + 1.35 * k;
      const zone = r(), side = i % 2 ? 1 : -1; const x0 = zone < 0.5 ? 540 + side * r() * 430 * k : 540 + side * (490 + r() * 380) * k;
      const carry = r() < 0.35, flip = r() < 0.5 ? 1 : -1;
      const x = carry ? x0 + flip * ((t * 34 * sc + r() * 50) % (160 * k + 40)) : x0;
      list.push({ id: i % 7 === 3 ? "fellaha_1859" : "fellah_1859", seed: i, x, y, scale: sc, flip, view: "side",
        pose: carry ? "carry_head" : "dig", phase: r(), speed: 0.85 + r() * 0.3,
        prop: carry ? { name: "basket", hand: "head" } : { name: "hoe" } });
    }
    // the engineer walks in from the right, stops (coat and tassel swing on), then points
    const w = walkTo(t, 1180, 900, 0.2, 150);
    list.push({ id: "engineer_europe_1859", x: w.x, y: 1290, scale: 0.92, flip: -1, pose: w.walking ? "walk" : "point", from: w.from, vel: w.vel, since: w.since, stopVel: w.stopVel, prop: { name: "plans", hand: "B" }, seed: 1 });
    list.push({ id: "foreman_1859", x: 170, y: 1280, scale: 0.86, flip: 1, pose: "idle", prop: { name: "stick", hand: "F" }, seed: 2 });
    main += people(list, t);
    s += layer(main, 1, cam);
    let dust = "";
    for (let i = 0; i < 40; i++) { const x = (r() * 1080 + t * (20 + r() * 30)) % 1080, y = 860 + r() * 500 - (t * 15 * r()) % 200; dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2 + r() * 5)}" fill="#fff3d9" opacity="${f(0.2 + 0.3 * r())}"/>`; }
    s += layer(dust, 1.25, cam) + layer(fgRocks(), 1.7, cam, { blur: 6 });
    return s;
  }

  // ---- 1869: opening ceremony ----
  function opening2(p, t) {
    const r = rng(1869);
    const cam = camera(p, t, [{ p: 0, x: 30, y: 30, z: 1.0 }, { p: 1, x: -40, y: -10, z: 1.09 }]);
    let s = dofDefs() + layer(SE().canal_dusk(t, p, { horizon: 720, waterEnd: 1130 }), 0.35, cam);
    s += layer(SE().ship(150 + t * 70, 930, 0.48, t, "#2d2230"), 0.55, cam) + layer(SE().ship(980 - t * 55, 1045, 0.6, t + 1, "#1d2a3a"), 0.7, cam);
    let bank = SE().canal_bank(t, p, { y: 1120 });
    const ids = ["effendi_1869", "fellah_1859", "dignitary_europe_1869", "fellaha_1859", "sailor_1869", "man_galabiya_1956", "woman_milaya_1956"];
    const poses = ["cheer", "wave", "clap", "fist_pump", "stand"];
    const list = [];
    [[1250, 0.42, 11], [1330, 0.5, 10], [1420, 0.58, 9]].forEach(([y, sc, n], row) => {
      for (let i = 0; i < n; i++) list.push({ id: ids[Math.floor(r() * ids.length)], seed: row * 20 + i, x: (i + 0.5) * 1080 / n + (r() - 0.5) * 40, y: y + r() * 14, scale: sc * (0.92 + r() * 0.14), view: "back", pose: poses[Math.floor(r() * poses.length)], phase: r() * 6 });
    });
    s += layer(bank + people(list, t), 1, cam);
    // soft bunting string close to the lens
    let fg = `<path d="M-60,250 Q540,420 1140,230" stroke="#3a2a20" stroke-width="6" fill="none"/>`;
    const bc = ["#e94b4b", "#ffd27a", "#3ee08f", "#5b8cff"];
    for (let i = 0; i < 12; i++) { const x = -20 + i * 100, y = 250 + 170 * Math.sin(Math.PI * (x + 60) / 1200) - 10; fg += `<path d="M${x},${f(y)} l54,0 l-27,${f(70 + 8 * Math.sin(t * 4 + i))}z" fill="${bc[i % 4]}"/>`; }
    return s + layer(fg, 1.6, cam, { blur: 6 });
  }

  // ---- 1875: Egypt's canal shares sold to Britain ----
  function shares(p, t) {
    let s = SE().palace_hall(t, p, { floor: 1050 });
    const give = ez((p - 0.08) / 0.3), back = ez((p - 0.62) / 0.25); // khedive's arm out, then back
    const reach = ez((p - 0.3) / 0.2), keep = ez((p - 0.62) / 0.25);
    const handed = p > 0.52;
    s += SE().desk(540, 1250, 1);
    // money moves from the British side to the Egyptian side after the hand-over
    const m = ez((p - 0.6) / 0.3);
    s += `<g transform="translate(${f(650 - 200 * m)},${f(1092 - 40 * Math.sin(Math.PI * m))}) scale(.9)">${CH().PROPS.moneybag({})}</g>`;
    s += CH().figure(castVar("khedive_1870s", 1), { x: 270, y: 1250, scale: 1.08, pose: "hand_over", k: give * (1 - back), t, prop: handed ? null : { name: "document" }, seed: 3 });
    s += CH().figure(castVar("british_official_1875", 2), { x: 810, y: 1250, scale: 1.05, flip: -1, pose: "receive", k: reach * (1 - keep * 0.8), t, prop: handed ? { name: "document", angle: 70 } : null, seed: 4 });
    if (p > 0.45 && p < 0.62) { const k = (p - 0.45) / 0.17; s += `<circle cx="540" cy="930" r="${f(40 + 160 * k)}" fill="none" stroke="#ffd27a" stroke-width="${f(10 * (1 - k))}" opacity="${f(1 - k)}"/>`; }
    return s;
  }

  // ---- 1956: nationalisation speech ----
  function speech2(p, t, el) {
    el = el || {};
    // slow push in toward the speaker; the crowd (closer) slides more than the stage, the city barely moves
    const cam = camera(p, t, [{ p: 0, x: 0, y: 40, z: 1.0 }, { p: 1, x: 0, y: -60, z: 1.14, ease: "power1.inOut" }], 0.8);
    let s = dofDefs() + layer(SE().rally_night(t, p), 0.25, cam);
    let st = SE().rally_stage(t, p, { y: 1060 }) + SE().rally_stage(t, p, { y: 1060, part: "waves" });
    st += CH().figure(castVar("speaker_1956", 1), { x: 540, y: 1080, scale: 1.02, view: "front", pose: "speech", t, seed: 5, lipsync: el.lipsync === true }); // general talking motion by default; "lipsync": true follows the voice
    st += SE().rally_stage(t, p, { y: 1060, part: "podium" });
    s += layer(st, 0.8, cam);
    const r = rng(1956);
    const ids = ["man_suit_1956", "man_galabiya_1956", "student_1956", "woman_dress_1956", "woman_milaya_1956", "man_galabiya_1956"];
    const poses = ["cheer", "fist_pump", "wave", "clap", "cheer"];
    [[1370, 0.7, 9], [1480, 0.86, 8], [1610, 1.02, 7]].forEach(([y, sc, n], row) => {
      const list = [];
      for (let i = 0; i < n; i++) list.push({ id: ids[Math.floor(r() * ids.length)], seed: 100 + row * 20 + i, x: (i + 0.5) * 1080 / n + (r() - 0.5) * 50 + (row % 2) * 30, y: y + r() * 16, scale: sc * (0.92 + r() * 0.14), view: "back", pose: poses[Math.floor(r() * poses.length)], phase: r() * 6 });
      s += layer(people(list, t), 0.95 + row * 0.12, cam);
    });
    s += `<defs><linearGradient id="sp_fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1733" stop-opacity="0"/><stop offset="1" stop-color="#0b1733" stop-opacity=".55"/></linearGradient></defs><rect y="1050" width="1080" height="870" fill="url(#sp_fade)"/>`;
    return s;
  }

  // ---- generic stage, driven from episode.json ----
  // {"type":"illus","name":"stage","set":"palace_hall","set_opts":{...},
  //  "actors":[{"cast":"khedive_1870s","x":300,"y":1250,"scale":1,"view":"side","flip":1,"pose":"talk","prop":{"name":"scroll"},
  //             "move":{"to":[600,1250],"from_p":0.2,"to_p":0.6}}],
  //  "crowd":{"cast":["man_suit_1956"],"rows":[[1330,0.7,9]],"view":"back","poses":["cheer"],"seed":3}}
  function stage(p, t, el) {
    el = el || {};
    // optional: "camera":[{"p":0,"x":0,"y":0,"z":1},{"p":1,"z":1.1,"ease":"sine.inOut"}], "depth":{"set":0.35,"front":1.5}
    const cam = el.camera ? camera(p, t, el.camera, el.drift == null ? 1 : el.drift) : { x: 0, y: 0, z: 1, r: 0 };
    const dp = Object.assign({ set: 0.35, actors: 1, front: 1.5 }, el.depth || {});
    const setFn = SE()[el.set || "desert_dawn"];
    let s = dofDefs() + layer(setFn ? setFn(t, p, el.set_opts || {}) : `<rect width="1080" height="1920" fill="${el.bg || "#f3ead8"}"/>`, el.camera ? dp.set : 1, cam);
    const span = p > 0 ? t / p : 1; // seconds the illustration lasts
    const list = (el.actors || []).map((a, i) => {
      let x = a.x ?? 540, y = a.y ?? 1250, extra = {};
      if (a.move) {
        // a walk: cruises, then slows down and stops; cloth swings on after the stop. "pose_moving" while walking.
        const t0 = (a.move.from_p || 0) * span, t1 = (a.move.to_p || 1) * span;
        const dist = Math.hypot(a.move.to[0] - x, a.move.to[1] - y);
        const duration = Math.max(.001, t1 - t0);
        // Account for the easing tail so feet reach their mark exactly at to_p.
        const speed = dist / (duration - Math.min(.35, duration) / 2) || 1;
        const w = walkTo(t, 0, dist, t0, speed), u = dist ? w.x / dist : 1;
        const dx = a.move.to[0] - x;
        x += dx * u; y += (a.move.to[1] - y) * u;
        extra = { vel: w.vel * Math.sign(dx || 1), since: w.since, stopVel: w.stopVel * Math.sign(dx || 1), from: w.since != null && t0 < t1 ? w.from : null };
        if (w.walking && a.pose_moving !== null) {
          extra.pose = a.pose_moving || "walk";
          if (extra.pose === "walk" && a.speed == null) {
            // Keep the gait phase continuous as the actor decelerates.
            extra.phase = (a.phase || 0) + w.x / (240 * (a.scale || 1)) - t * 1.6;
          }
        }
        if (w.since != null && w.from && a.pose_moving !== null) {
          extra.from = { ...w.from, pose: a.pose_moving || "walk" };
          if (extra.from.pose === "walk" && a.speed == null) {
            extra.from.t = dist / (240 * (a.scale || 1) * 1.6);
          }
        } else if (a.pose_moving === null) extra.from = null;
      }
      return Object.assign({}, a, { id: a.cast, seed: a.seed || i + 1, x, y }, extra);
    });
    if (el.crowd) {
      const c = el.crowd, r = rng(c.seed || 7);
      (c.rows || []).forEach(([y, sc, n], row) => { for (let i = 0; i < n; i++) list.push({ id: c.cast[Math.floor(r() * c.cast.length)], seed: 500 + row * 30 + i, x: (i + 0.5) * 1080 / n + (r() - 0.5) * 40, y: y + r() * 14, scale: sc * (0.92 + r() * 0.14), view: c.view || "front", pose: (c.poses || ["stand"])[Math.floor(r() * (c.poses || ["stand"]).length)], phase: r() * 6 }); });
    }
    s += layer(people(list, t), el.camera ? dp.actors : 1, cam);
    if (el.front && SE()[el.front.set]) s += layer(SE()[el.front.set](t, p, el.front.opts || {}), el.camera ? dp.front : 1, cam, el.camera && el.front.blur !== false ? { blur: el.front.blur || 6 } : {});
    return s;
  }

  root.ILLUS = { dig: dig2, opening: opening2, shares, speech: speech2, stuck, stage, dig_v1: dig, opening_v1: opening, speech_v1: speech };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ILLUS;
})(typeof window !== "undefined" ? window : globalThis);
