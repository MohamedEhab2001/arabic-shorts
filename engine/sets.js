/* Backdrops ("sets") for illustrated scenes, 1080x1920. Each SETS[name](t, p, opts) returns SVG markup.
   t = seconds since the scene appeared, p = progress 0..1. Characters from engine/characters.js are placed on top.
   Keep the important action between y≈220 and y≈1250: captions sit at y≈1360. */
(function (root) {
  "use strict";
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const grad = (id, stops, x2 = 0, y2 = 1) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ""}/>`).join("")}</linearGradient></defs>`;

  function palm(x, y, s, col) {
    return `<g transform="translate(${f(x)},${f(y)}) scale(${f(s)})" fill="${col}" stroke="${col}">
      <path d="M0,0 q6,-60 -4,-130" stroke-width="9" fill="none"/>
      <path d="M-4,-130 q-40,-10 -70,20 q40,-20 70,-14z M-4,-130 q40,-14 72,14 q-40,-16 -72,-8z M-4,-130 q-20,-36 -60,-40 q36,14 56,44z M-4,-130 q24,-34 62,-36 q-38,14 -56,42z" stroke="none"/></g>`;
  }
  function tent(x, y, s, col) {
    return `<g transform="translate(${f(x)},${f(y)}) scale(${f(s)})"><path d="M-60,0 L0,-70 L60,0Z" fill="${col}" stroke="#6b4a1c" stroke-width="3"/><path d="M0,-70 L-10,0 L10,0Z" fill="#6b4a1c" opacity=".5"/></g>`;
  }
  function ship(x, y, sc, t, col) { // 1860s steam-and-sail ship, side view, facing right
    let smoke = "";
    for (let i = 0; i < 6; i++) { const k = ((t * 0.8 + i / 6) % 1); smoke += `<circle cx="${f(-40 - k * 160)}" cy="${f(-230 - k * 120)}" r="${f(18 + k * 40)}" fill="#e8e2e8" opacity="${f(0.7 * (1 - k))}"/>`; }
    const bob = Math.sin(t * 2 + x * 0.01) * 4;
    return `<g transform="translate(${f(x)},${f(y + bob)}) scale(${sc})">${smoke}
      <path d="M-260,-40 L260,-40 L220,40 L-230,40 Z" fill="${col}" stroke="#0e0a12" stroke-width="4"/>
      <rect x="-250" y="-44" width="500" height="12" fill="#c0392b"/>
      <rect x="-110" y="-110" width="200" height="70" fill="#f4ede1" stroke="#8a7a6a" stroke-width="3"/>
      ${[-80, -40, 0, 40].map((cx) => `<circle cx="${cx}" cy="-78" r="9" fill="#3a5a80"/>`).join("")}
      <rect x="-60" y="-210" width="44" height="100" fill="#2d2230"/><rect x="-60" y="-210" width="44" height="18" fill="#c0392b"/>
      <line x1="150" y1="-40" x2="150" y2="-300" stroke="#3a2a20" stroke-width="8"/><line x1="-180" y1="-40" x2="-180" y2="-260" stroke="#3a2a20" stroke-width="8"/>
      <path d="M150,-290 Q210,-230 150,-160 Z" fill="#fffaf0"/><path d="M-180,-250 Q-125,-200 -180,-140 Z" fill="#fffaf0"/>
      <path d="M150,-300 l50,12 l-50,12z" fill="#e94b4b"/>
      <path d="M-180,-40 L150,-300 M150,-300 L250,-42" stroke="#3a2a20" stroke-width="3" fill="none"/>
      ${[-200, -150, -100, 120, 170, 210].map((cx) => `<rect x="${cx}" y="-58" width="10" height="14" rx="3" fill="#2a1a10"/>`).join("")}</g>`;
  }

  const SETS = {
    // ---- open desert at dawn (canal digging) ----
    desert_dawn(t, p, o = {}) {
      const H = o.horizon || 760, r = rng(o.seed || 3);
      let s = grad("dd_sky", [[0, "#f6a560"], [0.55, "#ffd9a0"], [1, "#fff0d4"]]);
      s += `<rect width="1080" height="${H + 20}" fill="url(#dd_sky)"/>`;
      s += `<circle cx="790" cy="${H - 170}" r="200" fill="#fff6dc" opacity=".28"/><circle cx="790" cy="${H - 170}" r="96" fill="#fff4d0"/>`;
      for (let i = 0; i < 4; i++) { const x = ((i * 310 + t * 8) % 1400) - 200; s += `<path d="M${f(x)},${H - 380 + i * 40} q60,-30 120,0 q50,-20 100,0z" fill="#fff" opacity=".35"/>`; }
      s += `<path d="M0,${H} Q180,${H - 40} 380,${H - 8} T760,${H - 14} T1080,${H - 20} L1080,${H + 30} L0,${H + 30}Z" fill="#e2ad6c"/>`;
      s += palm(70, H + 4, 0.5, "#8a6340") + palm(128, H + 8, 0.38, "#8a6340") + palm(990, H, 0.46, "#8a6340");
      s += tent(880, H + 6, 0.7, "#efe3c4") + tent(950, H + 10, 0.55, "#e5d6b5");
      s += `<rect y="${H + 10}" width="1080" height="${1920 - H}" fill="#e9c389"/>`;
      for (let i = 0; i < 60; i++) s += `<ellipse cx="${f(r() * 1080)}" cy="${f(H + 40 + r() * (1880 - H))}" rx="${f(6 + r() * 18)}" ry="${f(2 + r() * 4)}" fill="#d5a96c" opacity=".55"/>`;
      return s;
    },
    // trench in perspective, vanishing at (540, horizon)
    trench(t, p, o = {}) {
      const H = o.horizon || 760, B = 1920, vx = 540;
      const at = (y, w) => vx + w * (y - H) / (B - H);
      let s = `<path d="M${vx},${H + 6} L${f(at(B, -o.w1 || -900))},${B} L${f(at(B, o.w1 || 900))},${B}Z" fill="#cf9b5c"/>`;
      s += `<path d="M${vx},${H + 8} L${f(at(B, -o.w2 || -470))},${B} L${f(at(B, o.w2 || 470))},${B}Z" fill="#a9733f"/>`;
      for (let i = 0; i < 9; i++) { const y = H + 40 + i * i * 14; s += `<path d="M${f(at(y, -(o.w1 || 900) * 0.96))},${f(y)} L${f(at(y, -(o.w2 || 470) * 1.04))},${f(y + 6)} M${f(at(y, (o.w1 || 900) * 0.96))},${f(y)} L${f(at(y, (o.w2 || 470) * 1.04))},${f(y + 6)}" stroke="#b98450" stroke-width="${f(2 + i * 0.8)}"/>`; }
      // spoil heaps on the banks
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const y = H + 30 + i * 90, x = at(y, side * (o.w1 || 900) * 1.12); s += `<path d="M${f(x - 60 - i * 20)},${f(y)} q${f(60 + i * 20)},${f(-50 - i * 16)} ${f(120 + i * 40)},0z" fill="#d9a864"/>`; }
      return s;
    },
    // ---- canal at dusk with fireworks (1869 opening) ----
    canal_dusk(t, p, o = {}) {
      const r = rng(7), H = o.horizon || 720, W = o.waterEnd || 1130;
      let s = grad("cd_sky", [[0, "#2a1d55"], [0.55, "#7a3b6e"], [0.85, "#f08a4b"], [1, "#f9b26b"]]);
      s += `<rect width="1080" height="${H + 10}" fill="url(#cd_sky)"/>`;
      for (let i = 0; i < 60; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(r() * (H - 260))}" r="${f(1 + r() * 2.5)}" fill="#fff" opacity="${f(0.3 + 0.5 * r())}"/>`;
      const fw = [[0.2, 260, 330, "#ffd27a"], [0.9, 760, 260, "#ff6b9d"], [1.6, 480, 420, "#7ee0ff"], [2.3, 850, 440, "#ffd27a"], [3.0, 220, 470, "#a1ff8a"], [3.7, 640, 300, "#ff6b9d"]];
      for (const [t0, x, y, c] of fw) {
        const k = ((t - t0) % 4.2) / 1.3; if (t < t0 || k > 1) continue;
        const R = 40 + 160 * (1 - Math.pow(1 - k, 3));
        for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; s += `<line x1="${f(x + Math.cos(a) * R * 0.6)}" y1="${f(y + Math.sin(a) * R * 0.6)}" x2="${f(x + Math.cos(a) * R)}" y2="${f(y + Math.sin(a) * R + 30 * k * k)}" stroke="${c}" stroke-width="7" stroke-linecap="round" opacity="${f(1 - k)}"/>`; }
      }
      s += `<rect y="${H - 8}" width="1080" height="26" fill="#c99a5e"/>`;
      s += palm(80, H, 0.42, "#3b2840") + palm(140, H + 2, 0.32, "#3b2840") + palm(980, H, 0.38, "#3b2840");
      s += `<g transform="translate(720,${H - 2})" fill="#f4ede1" opacity=".92"><path d="M-40,0 v-40 h80 v40z"/><path d="M-46,-40 q46,-44 92,0z"/><rect x="50" y="-90" width="14" height="90"/></g>`;
      s += grad("cd_water", [[0, "#2f6d9d"], [1, "#163e66"]]);
      s += `<rect y="${H + 16}" width="1080" height="${W - H}" fill="url(#cd_water)"/>`;
      for (let i = 0; i < 20; i++) { const y = H + 30 + i * ((W - H - 30) / 20), x = ((r() * 1080 + t * 40 * (1 + i * 0.1)) % 1200) - 100; s += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + 60 + i * 4)}" y2="${f(y)}" stroke="#fff" stroke-width="3" opacity=".22"/>`; }
      return s;
    },
    canal_bank(t, p, o = {}) { // near bank with bunting, drawn after the ships
      const y0 = o.y || 1120;
      let s = `<path d="M0,${y0} Q540,${y0 - 24} 1080,${y0} L1080,1920 L0,1920Z" fill="#d8ad70"/>`;
      s += `<path d="M0,${y0 + 30} Q270,${y0 + 70} 540,${y0 + 30} T1080,${y0 + 30}" stroke="#fff" stroke-width="3" fill="none"/>`;
      const bc = ["#e94b4b", "#ffd27a", "#3ee08f", "#5b8cff"];
      for (let i = 0; i < 24; i++) { const x = i * 45 + 10, yy = y0 + 30 + 20 * Math.sin(Math.PI * ((x % 540) / 540)); s += `<path d="M${x},${f(yy)} l30,0 l-15,${f(30 + 4 * Math.sin(t * 5 + i))}z" fill="${bc[i % 4]}"/>`; }
      return s;
    },
    ship,
    // ---- the Strait of Gibraltar at dawn, 711: sailing boats crossing, the Rock on the far shore, a beach in front ----
    strait_crossing(t, p, o = {}) {
      const H = o.horizon || 690, B = o.beach || 1080, r = rng(o.seed || 711);
      let s = grad("sc_sky", [[0, "#3b3f78"], [0.45, "#c46d7a"], [0.8, "#f6b26b"], [1, "#ffe0a8"]]);
      s += `<rect width="1080" height="${H + 10}" fill="url(#sc_sky)"/>`;
      for (let i = 0; i < 40; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(r() * (H - 380))}" r="${f(1 + r() * 2)}" fill="#fff" opacity="${f(0.2 + 0.4 * r() * (1 - p))}"/>`;
      s += `<circle cx="260" cy="${H - 60}" r="190" fill="#fff3d6" opacity=".22"/><circle cx="260" cy="${H - 40}" r="70" fill="#fff1cf"/>`;
      for (let i = 0; i < 3; i++) { const x = ((i * 380 + t * 10) % 1500) - 250; s += `<path d="M${f(x)},${H - 300 + i * 55} q70,-34 140,0 q60,-22 120,0z" fill="#ffe7c4" opacity=".35"/>`; }
      // the far shore and the Rock: steep north face, long ridge falling to the south
      s += `<path d="M0,${H} L0,${H - 30} Q180,${H - 46} 360,${H - 24} L560,${H - 18} L600,${H - 230} Q640,${H - 300} 690,${H - 276} Q790,${H - 230} 880,${H - 120} Q960,${H - 40} 1080,${H - 30} L1080,${H}Z" fill="#6e5a6e"/>`;
      s += `<path d="M600,${H - 230} Q640,${H - 300} 690,${H - 276} Q660,${H - 220} 640,${H - 120} L600,${H - 20}Z" fill="#594559" opacity=".8"/>`;
      // sea, with light on the water
      s += grad("sc_sea", [[0, "#e7a47a"], [0.08, "#5d7fa8"], [1, "#22466f"]]);
      s += `<rect y="${H}" width="1080" height="${B - H + 40}" fill="url(#sc_sea)"/>`;
      for (let i = 0; i < 26; i++) { const y = H + 12 + i * ((B - H) / 26), x = ((r() * 1300 + t * 30 * (1 + i * 0.06)) % 1300) - 110; s += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + 40 + i * 5)}" y2="${f(y)}" stroke="#ffe6c0" stroke-width="${f(2 + i * 0.12)}" opacity=".28"/>`; }
      // boats with lateen sails, heading for the far shore (rightwards), smaller the further away
      const boats = o.boats || [[120, H + 70, 0.32, 0], [420, H + 120, 0.42, 1.3], [760, H + 95, 0.36, 2.1], [250, H + 210, 0.6, 0.6], [640, H + 260, 0.7, 1.8]];
      for (const [x0, y0, sc, ph] of boats) {
        const x = x0 + t * 18 * sc, y = y0 + Math.sin(t * 1.6 + ph) * 5 * sc, rock = Math.sin(t * 1.3 + ph) * 3;
        s += `<g transform="translate(${f(x)},${f(y)}) scale(${f(sc)}) rotate(${f(rock)})">
          <path d="M-150,-10 L150,-10 Q130,40 90,46 L-110,46 Q-150,30 -150,-10Z" fill="#6b4226" stroke="#2e1a0c" stroke-width="5"/>
          <path d="M-150,-10 L150,-10" stroke="#a8743f" stroke-width="7"/>
          <path d="M-6,-10 L-6,-250" stroke="#3a2410" stroke-width="9"/>
          <path d="M-120,-40 L110,-270 Q70,-110 -120,-40Z" fill="#f2e6cc" stroke="#8a6d3b" stroke-width="4" stroke-linejoin="round"/>
          <path d="M-120,-40 L110,-270" stroke="#5a3a1a" stroke-width="6"/>
          ${[-100, -60, -20, 30, 70].map((ox) => `<circle cx="${ox}" cy="-22" r="11" fill="#3a2a22"/>`).join("")}
          <path d="M-150,40 q150,22 300,0" stroke="#fff" stroke-width="4" fill="none" opacity=".35"/></g>`;
      }
      // the beach in front, waves running up it, and a boat pulled up on the sand at the left
      s += `<path d="M0,${B} Q300,${B - 34} 620,${B - 10} T1080,${B - 26} L1080,1920 L0,1920Z" fill="#e3c08a"/>`;
      for (let i = 0; i < 3; i++) { const k = ((t * 0.35 + i / 3) % 1), y = B - 6 + k * 46; s += `<path d="M-20,${f(y)} Q270,${f(y - 26)} 560,${f(y + 2)} T1100,${f(y - 14)}" stroke="#fffaf0" stroke-width="${f(10 * (1 - k))}" fill="none" opacity="${f(0.75 * (1 - k))}"/>`; }
      s += `<path d="M0,${B + 50} Q300,${B + 16} 620,${B + 40} T1080,${B + 24}" stroke="#cfa66d" stroke-width="18" fill="none" opacity=".7"/>`;
      for (let i = 0; i < 50; i++) s += `<ellipse cx="${f(r() * 1080)}" cy="${f(B + 80 + r() * (1880 - B))}" rx="${f(5 + r() * 14)}" ry="${f(2 + r() * 3)}" fill="#c99a5e" opacity=".5"/>`;
      s += `<g transform="translate(70,${B + 120}) rotate(-6)"><path d="M-190,-10 L170,-10 Q150,44 100,52 L-140,52 Q-190,34 -190,-10Z" fill="#5d3a20" stroke="#2e1a0c" stroke-width="5"/><path d="M-190,-10 L170,-10" stroke="#a8743f" stroke-width="8"/><path d="M-10,-10 L60,-200" stroke="#3a2410" stroke-width="9"/></g>`;
      return s;
    },
    // ---- palace hall interior (1870s) ----
    palace_hall(t, p, o = {}) {
      const F = o.floor || 1050;
      let s = grad("ph_wall", [[0, "#5a2a2e"], [1, "#7a3a36"]]) + grad("ph_floor", [[0, "#8a5a34"], [1, "#4a2a18"]]);
      s += `<rect width="1080" height="${F}" fill="url(#ph_wall)"/>`;
      // arched windows with light
      for (const x of [180, 540, 900]) {
        s += `<path d="M${x - 110},${F - 90} V420 q110,-150 220,0 V${F - 90}z" fill="#2a1418"/>`;
        s += `<path d="M${x - 90},${F - 110} V430 q90,-122 180,0 V${F - 110}z" fill="#f2c98a" opacity=".85"/>`;
        s += `<path d="M${x},${F - 110} V310 M${x - 90},640 H${x + 90}" stroke="#2a1418" stroke-width="8"/>`;
        for (let i = 0; i < 6; i++) s += `<path d="M${x - 90 + i * 36},430 l18,14 l18,-14 l-18,-14z" fill="#e2a85a" opacity=".5"/>`;
      }
      // geometric frieze
      s += `<rect y="230" width="1080" height="40" fill="#3a1a1e"/>`;
      for (let x = 0; x < 1080; x += 40) s += `<path d="M${x},250 l20,-14 l20,14 l-20,14z" fill="#c9a24a"/>`;
      // curtains
      for (const x of [0, 1080]) { const d = x ? -1 : 1; s += `<path d="M${x},200 q${d * 140},${f(40 + 6 * Math.sin(t))} ${d * 120},${F - 200} L${x},${F}z" fill="#2e7d4f"/><path d="M${x},200 q${d * 90},60 ${d * 70},${F - 210}" stroke="#1f5a37" stroke-width="10" fill="none"/>`; }
      // chandelier
      const sw = Math.sin(t * 1.2) * 3;
      s += `<g transform="rotate(${f(sw)} 540 0)"><line x1="540" y1="0" x2="540" y2="150" stroke="#c9a24a" stroke-width="6"/><path d="M440,180 q100,60 200,0" stroke="#c9a24a" stroke-width="10" fill="none"/>${[440, 490, 540, 590, 640].map((x) => `<circle cx="${x}" cy="${x === 540 ? 214 : 186 + Math.abs(x - 540) * 0.1}" r="14" fill="#fff2b8"/><circle cx="${x}" cy="${x === 540 ? 214 : 186 + Math.abs(x - 540) * 0.1}" r="34" fill="#fff2b8" opacity=".18"/>`).join("")}</g>`;
      // floor
      s += `<rect y="${F}" width="1080" height="${1920 - F}" fill="url(#ph_floor)"/>`;
      for (let i = 0; i < 12; i++) s += `<path d="M${540 + (i - 6) * 70},${F} L${540 + (i - 6) * 260},1920" stroke="#3a2010" stroke-width="3" opacity=".5"/>`;
      s += `<path d="M120,${F + 140} H960 L1040,${F + 420} H40Z" fill="#8a2a2a" opacity=".85"/><path d="M150,${F + 160} H930 L1000,${F + 400} H80Z" fill="none" stroke="#c9a24a" stroke-width="6"/>`;
      return s;
    },
    desk(x, y, s = 1) { // ornate writing table, origin = floor centre
      return `<g transform="translate(${f(x)},${f(y)}) scale(${f(s)})"><rect x="-150" y="-150" width="300" height="26" rx="6" fill="#6b3a1c" stroke="#3a1a0a" stroke-width="4"/><rect x="-136" y="-124" width="272" height="40" fill="#5a2e14"/><path d="M-130,-84 L-120,0 M130,-84 L120,0" stroke="#3a1a0a" stroke-width="14"/><path d="M-60,-104 h120" stroke="#c9a24a" stroke-width="4"/>
        <rect x="-110" y="-168" width="70" height="20" rx="3" fill="#fbf4df" stroke="#8a6d3b" stroke-width="2" transform="rotate(-6 -75 -158)"/><path d="M60,-150 l10,-40" stroke="#2a2a2a" stroke-width="3"/><ellipse cx="62" cy="-152" rx="16" ry="6" fill="#1c1424"/></g>`;
    },
    // ---- night rally (1956) ----
    rally_night(t, p, o = {}) {
      const r = rng(99);
      let s = grad("rn_sky", [[0, "#0b1733"], [1, "#2a3f6e"]]);
      s += `<rect width="1080" height="1920" fill="url(#rn_sky)"/>`;
      for (let i = 0; i < 40; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(r() * 500)}" r="${f(1 + r() * 2)}" fill="#fff" opacity="${f(0.2 + 0.4 * r())}"/>`;
      // city skyline + balcony building
      let sky = "";
      for (let x = -20; x < 1100; x += 70 + Math.floor(r() * 50)) { const h = 160 + r() * 220; sky += `<rect x="${x}" y="${f(900 - h)}" width="${f(60 + r() * 40)}" height="${f(h)}" fill="#101a36"/>`; for (let k = 0; k < 6; k++) if (r() < 0.45) sky += `<rect x="${f(x + 10 + r() * 40)}" y="${f(900 - h + 20 + r() * (h - 40))}" width="8" height="12" fill="#ffd27a" opacity=".7"/>`; }
      s += sky + `<path d="M440,560 q100,-150 200,0z" fill="#16224a"/><rect x="300" y="560" width="480" height="340" fill="#16224a"/>`;
      for (let i = 0; i < 3; i++) {
        const a = Math.sin(t * 0.9 + i * 2) * 12 + (i - 1) * 24;
        s += `<g transform="rotate(${f(a)} ${200 + i * 340} 1920)"><path d="M${200 + i * 340},1920 L${100 + i * 340},200 L${300 + i * 340},200 Z" fill="#fff" opacity=".06"/></g>`;
      }
      // banners
      for (const [x, c] of [[120, "#c0392b"], [960, "#2e7d4f"]]) s += `<path d="M${x - 50},300 h100 v420 l-50,-40 l-50,40z" fill="${c}" opacity=".85"/><path d="M${x - 50},300 h100" stroke="#ffd27a" stroke-width="8"/>`;
      return s;
    },
    rally_stage(t, p, o = {}) { // stage front + podium + microphones; draw the speaker before calling with part:"podium"
      const y = o.y || 1000;
      if (o.part === "podium") {
        let s = `<path d="M420,${y - 90} L660,${y - 90} L640,${y + 140} L440,${y + 140}Z" fill="#3b2a20" stroke="#1a100a" stroke-width="4"/><rect x="400" y="${y - 110}" width="280" height="30" rx="8" fill="#5a4030"/>`;
        s += `<circle cx="540" cy="${y + 20}" r="44" fill="#c9a24a" opacity=".85"/><circle cx="540" cy="${y + 20}" r="30" fill="#3b2a20"/>`;
        s += `<path d="M500,${y - 110} L520,${y - 170} M580,${y - 110} L560,${y - 170} M540,${y - 110} L540,${y - 176}" stroke="#222" stroke-width="7"/>`;
        s += `<ellipse cx="520" cy="${y - 172}" rx="11" ry="16" fill="#555"/><ellipse cx="560" cy="${y - 172}" rx="11" ry="16" fill="#555"/><ellipse cx="540" cy="${y - 180}" rx="11" ry="16" fill="#666"/>`;
        return s;
      }
      if (o.part === "waves") { // sound rings behind the speaker
        let s = ""; for (let i = 0; i < 4; i++) { const k = ((t * 0.7 + i / 4) % 1); s += `<circle cx="540" cy="${y - 176}" r="${f(60 + k * 460)}" fill="none" stroke="#ffd27a" stroke-width="${f(8 * (1 - k))}" opacity="${f(0.45 * (1 - k))}"/>`; }
        return s;
      }
      return `<rect x="160" y="${y + 120}" width="760" height="70" fill="#2a1c14"/><rect x="160" y="${y + 110}" width="760" height="16" fill="#c9a24a"/>`;
    },
  };
  SETS.palm = palm; SETS.tent = tent;
  if (typeof module !== "undefined" && module.exports) module.exports = SETS; else root.SETS = SETS;
})(typeof window !== "undefined" ? window : globalThis);
