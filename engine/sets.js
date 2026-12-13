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
    // A painted audience hall or an outdoor pylon court, sharing a palette.
    nile_court(t, p, o = {}) {
      const open = o.exterior, r = rng(281);
      let s = grad("nc_sky", [[0,"#4a92bb"],[1,"#fff2c6"]])
        + grad("nc_floor", [[0,"#dfb47e"],[1,"#704132"]])
        + grad("nc_stone", [[0,"#b67143"],[.34,"#ffe0a1"],[1,"#94542f"]],1,0)
        + '<rect width="1080" height="1140" fill="url(#nc_sky)"/>';
      if (open) {
        s += '<circle cx="833" cy="380" r="91" fill="#fff4cb"/><path d="M0 910 Q350 770 680 896 T1080 840 V1120 H0Z" fill="#d2a474"/>';
        s += palm(82,1050,1.8,"#44745d") + palm(1040,1080,2.2,"#215e54");
        for (const x of [65,621]) {
          s += `<g transform="translate(${x} 0)"><path d="M45 451H349L394 1080H0Z" fill="#e4b677" stroke="#965e30" stroke-width="6"/>
            <path d="M32 434H362L349 463H45Z" fill="#2f7877" stroke="#b77c38" stroke-width="7"/>
            <path d="M76 1040V550H315V1040" fill="none" stroke="#b78451" stroke-width="5"/>
            <circle cx="195" cy="655" r="47" fill="#bb6138"/><path d="M109 748H282M109 774H282" stroke="#ba834c" stroke-width="8"/>
            <path d="M96 1080V330" stroke="#654530" stroke-width="9"/>
            <path d="M96 330 q52 ${f(16*Math.sin(3*t))} 115 9 l-20 45 q-48 -18 -95 -5Z" fill="#af3e2e"/></g>`;
        }
        s += '<path d="M430 1080V625H650V1080" fill="#392438" stroke="#bd8955" stroke-width="28"/>';
      } else {
        s += '<rect width="1080" height="1080" fill="#efd19e"/><rect width="1080" height="320" fill="#173f4c"/>';
        for (let x = 0; x < 1120; x += 54)
          s += `<path d="M${x} 300h54l-27 44Z" fill="#b24a30" stroke="#e4b558" stroke-width="5"/>`;
        for (const x of [60,307,773,1020])
          s += `<g transform="translate(${x} 0)"><path d="M-50 1080L-42 395H42L50 1080Z" fill="url(#nc_stone)"/>
            <path d="M-80 334H80L44 416H-44Z" fill="#20776e" stroke="#ac6a36" stroke-width="6"/>
            <path d="M-60 372H60M-46 448H46M-50 1014H50" stroke="#d49640" stroke-width="13"/></g>`;
      }
      s += '<rect y="1080" width="1080" height="840" fill="url(#nc_floor)"/>';
      for (let i=-6;i<=6;i++) s += `<path d="M${540+i*126} 1080L${540+i*500} 1920" stroke="#88512c" stroke-width="3" opacity=".32"/>`;
      for (const y of [1103,1146,1224,1360,1580,1880]) s += `<path d="M0 ${y}H1080" stroke="#88512c" stroke-width="3" opacity=".36"/>`;
      s += grad("nc_light", [[0,"#fff4c3",.52],[1,"#fff4c3",0]],1,.5)
        + '<path d="M0 0H180L1040 1340H477Z" fill="url(#nc_light)"/>';
      for (let i=0;i<32;i++) s += `<circle cx="${f(r()*1080+10*Math.sin(i+t))}" cy="${f(r()*920+180-5*t)}" r="${f(1+r()*3)}" fill="#fffad7" opacity=".4"/>`;
      return s;
    },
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
    // ---- cutaway: sea water runs down a canal, falls through a power station into a desert basin below sea level ----
    sea_to_depression(t, p, o = {}) {
      const r = rng(o.seed || 133), SEA = 700, LOW = 1180;
      let s = grad("sd_sky", [[0, "#8fc6ea"], [1, "#f4e6c8"]]);
      s += `<rect width="1080" height="1920" fill="url(#sd_sky)"/><circle cx="880" cy="230" r="70" fill="#fff4d0"/><circle cx="880" cy="230" r="130" fill="#fff4d0" opacity=".25"/>`;
      // ground in section: high desert plateau at left (sea level line), cliff, low basin at right
      s += `<path d="M0,${SEA} L430,${SEA} L470,${SEA + 60} L560,${SEA + 200} L620,${LOW - 40} L700,${LOW} L1080,${LOW} L1080,1920 L0,1920Z" fill="#d9b277"/>`;
      for (let i = 0; i < 7; i++) s += `<path d="M0,${SEA + 80 + i * 120} L${430 + i * 22},${SEA + 80 + i * 120} M${700 + i * 10},${LOW + 60 + i * 110} H1080" stroke="#c49a5e" stroke-width="5" opacity=".6"/>`;
      // the canal (sea level), water flowing right
      s += `<rect x="0" y="${SEA - 46}" width="450" height="52" fill="#2f78b8"/>`;
      for (let i = 0; i < 9; i++) { const x = ((i * 70 + t * 120) % 520) - 60; s += `<path d="M${f(x)},${SEA - 26} q14,-8 28,0" stroke="#cfe8fa" stroke-width="4" fill="none" opacity=".8"/>`; }
      // penstock down the cliff, then the power station
      s += `<path d="M440,${SEA - 20} Q520,${SEA + 20} 560,${SEA + 200} L610,${LOW - 120}" stroke="#4a5262" stroke-width="58" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M440,${SEA - 20} Q520,${SEA + 20} 560,${SEA + 200} L610,${LOW - 120}" stroke="#2f78b8" stroke-width="40" fill="none" stroke-linecap="round"/>`;
      for (let i = 0; i < 6; i++) { const k = ((t * 0.9 + i / 6) % 1); const y = SEA + k * (LOW - 140 - SEA), x = 440 + 170 * Math.min(1, k * 1.3); s += `<circle cx="${f(x)}" cy="${f(y)}" r="7" fill="#e6f4ff" opacity=".9"/>`; }
      s += `<rect x="560" y="${LOW - 190}" width="200" height="190" fill="#e8e2d6" stroke="#5a5a62" stroke-width="5"/><path d="M550,${LOW - 190} L660,${LOW - 250} L770,${LOW - 190}Z" fill="#b8322a" stroke="#5a2a22" stroke-width="5"/>`;
      // turbine wheel spinning inside a window
      const a = t * 240;
      s += `<circle cx="660" cy="${LOW - 95}" r="58" fill="#24303f"/><g transform="translate(660,${LOW - 95}) rotate(${f(a)})">${[0, 60, 120, 180, 240, 300].map((d) => `<path d="M0,0 L44,-10 L44,10Z" fill="#e9c44a" transform="rotate(${d})"/>`).join("")}<circle r="10" fill="#f4efe2"/></g>`;
      // power lines with pulses of current
      s += `<path d="M770,${LOW - 160} L860,${LOW - 380} L1080,${LOW - 380}" stroke="#3a3a44" stroke-width="5" fill="none"/>`;
      s += `<path d="M860,${LOW - 120} V${LOW - 420} M840,${LOW - 400} h40 M1000,${LOW} V${LOW - 420} M980,${LOW - 400} h40" stroke="#5a5a62" stroke-width="8"/>`;
      for (let i = 0; i < 3; i++) { const k = ((t * 0.7 + i / 3) % 1); s += `<circle cx="${f(860 + k * 220)}" cy="${LOW - 380}" r="9" fill="#ffd27a"/><circle cx="${f(860 + k * 220)}" cy="${LOW - 380}" r="20" fill="#ffd27a" opacity=".3"/>`; }
      // the salt lake forming in the basin, and evaporation rising from it
      const fill = 30 + 50 * Math.min(1, p * 1.4);
      s += `<path d="M700,${LOW} L1080,${LOW} L1080,${f(LOW - fill)} L760,${f(LOW - fill)}Z" fill="#5aa0c8" opacity=".85"/>`;
      for (let i = 0; i < 7; i++) { const k = ((t * 0.5 + i / 7) % 1), x = 790 + i * 42 + Math.sin(t + i) * 8; s += `<path d="M${f(x)},${f(LOW - fill - 10 - k * 260)} q10,-14 0,-28 q-10,-14 0,-28" stroke="#ffffff" stroke-width="5" fill="none" opacity="${f(0.6 * (1 - k))}"/>`; }
      // sea-level reference line
      s += `<path d="M0,${SEA - 46} H1080" stroke="#ffffff" stroke-width="3" stroke-dasharray="14 12" opacity=".8"/>`;
      for (let i = 0; i < 30; i++) s += `<circle cx="${f(r() * 1080)}" cy="${f(LOW + 120 + r() * 600)}" r="${f(2 + r() * 4)}" fill="#c49a5e" opacity=".6"/>`;
      return s;
    },
    // ---- 1960s planning office: blackboard with a canal sketch, plans on the wall, desk ----
    office_1960s(t, p, o = {}) {
      const F = o.floor || 1080;
      let s = grad("of_wall", [[0, "#cfd6cc"], [1, "#b9c2b6"]]) + grad("of_floor", [[0, "#8a6a4a"], [1, "#5a4030"]]);
      s += `<rect width="1080" height="${F}" fill="url(#of_wall)"/><rect y="${F}" width="1080" height="${1920 - F}" fill="url(#of_floor)"/><path d="M0,${F} H1080" stroke="#4a3424" stroke-width="10"/>`;
      // window with venetian blinds
      s += `<rect x="760" y="300" width="260" height="380" fill="#9fd0ee" stroke="#5a5a52" stroke-width="10"/>`;
      for (let i = 0; i < 12; i++) s += `<path d="M765,${320 + i * 30} H1015" stroke="#e8ecdf" stroke-width="10" opacity=".85"/>`;
      // blackboard: coastline, canal, depression outline, section sketch
      s += `<rect x="70" y="300" width="620" height="420" fill="#2c4a3a" stroke="#6b4a2a" stroke-width="16"/>`;
      const chalk = (d, w = 5) => `<path d="${d}" stroke="#f2f2e8" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
      s += chalk("M100,360 q120,30 240,10 q120,-20 320,20");
      s += chalk("M190,500 q60,-60 180,-50 q110,10 200,40 q-30,80 -160,90 q-140,10 -220,-80z");
      const k = Math.min(1, p * 1.6);
      s += chalk(`M430,372 L${f(430 - 20 * k)},${f(372 + 110 * k)}`, 7);
      for (let i = 0; i < 6; i++) if (k > i / 6) s += `<circle cx="${430 - i * 3.5}" cy="${380 + i * 18}" r="7" fill="none" stroke="#ffd27a" stroke-width="4"/>`;
      s += chalk("M110,680 H330 L360,640 M360,640 L420,690 H660", 4) + chalk("M110,660 H330", 2);
      // rolled plans on the wall, filing cabinet
      s += `<rect x="40" y="790" width="80" height="290" fill="#7a7f86" stroke="#4a4f56" stroke-width="5"/>${[0, 1, 2].map((i) => `<rect x="52" y="${810 + i * 90}" width="56" height="70" fill="#8a8f96" stroke="#4a4f56" stroke-width="3"/><rect x="68" y="${835 + i * 90}" width="24" height="8" fill="#3a3a44"/>`).join("")}`;
      s += `<path d="M860,${F} V780" stroke="#3a3a44" stroke-width="6"/><circle cx="860" cy="770" r="26" fill="#3a3a44"/><path d="M836,760 L900,700" stroke="#3a3a44" stroke-width="6"/><path d="M880,690 l50,-10 l-6,40z" fill="#3a3a44"/>`;
      return s;
    },
    // ---- rock shelter in the Gilf Kebir: sandstone overhang with red-ochre painted figures (drawn, not a copy of the real panel) ----
    rock_shelter(t, p, o = {}) {
      const r = rng(o.seed || 1933), G = o.ground || 1150;
      let s = grad("rs_sky", [[0, "#f2a65a"], [0.6, "#ffd8a0"], [1, "#fff0d0"]]);
      s += `<rect width="1080" height="${G}" fill="url(#rs_sky)"/><circle cx="860" cy="${G - 330}" r="80" fill="#fff4d8" opacity=".9"/>`;
      // distant mesas of the plateau
      s += `<path d="M0,${G - 160} L120,${G - 170} L150,${G - 240} L330,${G - 245} L360,${G - 170} L560,${G - 175} L600,${G - 220} L760,${G - 225} L790,${G - 165} L1080,${G - 170} L1080,${G} L0,${G}Z" fill="#c98a5a" opacity=".55"/>`;
      // the overhang: a dark hollow under a heavy sandstone lip
      s += `<path d="M-20,180 L1100,140 L1100,330 Q860,420 600,400 Q330,385 160,450 L-20,470Z" fill="#a8623a"/>`;
      for (let i = 0; i < 6; i++) s += `<path d="M-20,${210 + i * 40} Q540,${170 + i * 44} 1100,${160 + i * 30}" stroke="#8e4f2c" stroke-width="${f(4 + i)}" fill="none" opacity=".5"/>`;
      s += `<path d="M-20,470 L160,450 Q330,385 600,400 Q860,420 1100,330 L1100,${G - 120} Q800,${G - 60} 540,${G - 90} Q260,${G - 120} -20,${G - 60}Z" fill="#c98656"/>`;
      s += `<path d="M-20,470 L160,450 Q330,385 600,400 Q860,420 1100,330 L1100,420 Q800,500 540,490 Q260,480 -20,560Z" fill="#7a4026" opacity=".55"/>`;
      // painted panel: small red-ochre people with spread arms and legs, hand stencils
      const ochre = "#9c2f1c", fig = (x, y, sc, a) => `<g transform="translate(${f(x)},${f(y)}) rotate(${f(a)}) scale(${f(sc)})" fill="${ochre}" stroke="${ochre}" stroke-linecap="round"><circle r="7" cx="0" cy="-16"/><path d="M0,-9 L0,10 M-18,-6 L0,-2 L18,-8 M0,10 L-16,22 M0,10 L14,24" stroke-width="5" fill="none"/></g>`;
      const k = Math.min(1, 0.4 + p * 1.2);
      for (let i = 0; i < 16; i++) { const x = 140 + r() * 800, y = 560 + r() * 260, sc = 1 + r() * 0.8, a = -70 + r() * 40; if (r() < k) s += fig(x, y, sc, a); }
      for (const [x, y] of [[230, 610], [820, 580], [700, 760]]) s += `<path d="M${x},${y} m-14,20 q-4,-30 2,-44 m6,44 q0,-34 6,-50 m4,50 q4,-32 10,-46 m2,48 q8,-24 16,-30 m-38,52 q14,22 34,0 q6,-8 4,-22" stroke="#e8d0b0" stroke-width="7" fill="none" opacity=".5"/>`;
      // sand floor with ripples and scattered stones
      s += `<rect y="${G}" width="1080" height="${1920 - G}" fill="#e2b77c"/>`;
      for (let i = 0; i < 9; i++) s += `<path d="M0,${G + 40 + i * 70} Q270,${G + 20 + i * 70} 540,${G + 44 + i * 70} T1080,${G + 30 + i * 70}" stroke="#d2a265" stroke-width="5" fill="none" opacity=".6"/>`;
      for (let i = 0; i < 26; i++) s += `<ellipse cx="${f(r() * 1080)}" cy="${f(G + 30 + r() * 700)}" rx="${f(6 + r() * 16)}" ry="${f(4 + r() * 7)}" fill="#8e5a34" opacity=".55"/>`;
      return s;
    },
    // ---- palace hall interior (1870s) ----
    // ---- 17th-century hall for signing a treaty: two tapestries, tall windows, candles, a table with the document ----
    treaty_hall_1659(t, p, o = {}) {
      const F = o.floor || 1080;
      let s = grad("th_wall", [[0, "#5a4632"], [1, "#7a5e40"]]) + grad("th_floor", [[0, "#6b4a2a"], [1, "#3a2614"]]);
      s += `<rect width="1080" height="${F}" fill="url(#th_wall)"/>`;
      for (const x of [140, 940]) {
        s += `<rect x="${x - 90}" y="260" width="180" height="520" rx="90" fill="#2a1e12"/><rect x="${x - 72}" y="280" width="144" height="480" rx="72" fill="#f4dca0" opacity=".85"/>`;
        s += `<path d="M${x},280 V760 M${x - 72},520 H${x + 72}" stroke="#2a1e12" stroke-width="8"/>`;
      }
      s += `<rect x="300" y="240" width="210" height="430" fill="#9a2a22" stroke="#c9a24a" stroke-width="8"/><rect x="330" y="300" width="150" height="40" fill="#e9c44a"/><rect x="330" y="380" width="150" height="40" fill="#e9c44a"/><rect x="330" y="460" width="150" height="40" fill="#e9c44a"/>`;
      s += `<rect x="570" y="240" width="210" height="430" fill="#24407a" stroke="#c9a24a" stroke-width="8"/>`;
      for (const [x, y] of [[620, 320], [730, 320], [675, 430], [620, 540], [730, 540]]) s += `<path d="M${x},${y + 20} q-14,-14 0,-34 q14,20 0,34 M${x - 16},${y + 6} h32" stroke="#e9c44a" stroke-width="6" fill="none"/>`;
      s += `<rect y="${F}" width="1080" height="${1920 - F}" fill="url(#th_floor)"/>`;
      for (let i = 0; i < 9; i++) s += `<path d="M${i * 150 - 60},${F} L${(i * 150 - 60 - 540) * 1.8 + 540},1920" stroke="#2a1a0c" stroke-width="4" opacity=".45"/>`;
      s += `<path d="M300,${F + 40} H780 L820,${F + 170} H260Z" fill="#7a1e1e" stroke="#3a0e0e" stroke-width="5"/><path d="M290,${F + 170} V${F + 330} M790,${F + 170} V${F + 330}" stroke="#3a2614" stroke-width="18"/>`;
      s += `<g opacity="${f(Math.min(1, p * 3))}"><rect x="470" y="${F + 50}" width="140" height="90" fill="#fbf2dc" stroke="#8a6d3b" stroke-width="3" transform="rotate(-4 540 ${F + 95})"/><path d="M490,${F + 75} h90 M490,${F + 92} h80 M490,${F + 109} h60" stroke="#8a6d3b" stroke-width="3" transform="rotate(-4 540 ${F + 95})"/><circle cx="585" cy="${F + 122}" r="12" fill="#b8322a"/></g>`;
      for (const x of [340, 740]) { const fl = 1 + 0.12 * Math.sin(t * 9 + x); s += `<rect x="${x - 8}" y="${F - 20}" width="16" height="60" fill="#f4efe2"/><ellipse cx="${x}" cy="${F - 32}" rx="${f(7 * fl)}" ry="${f(14 * fl)}" fill="#ffc94a"/><circle cx="${x}" cy="${F - 30}" r="40" fill="#ffd27a" opacity=".18"/>`; }
      return s;
    },
    // ---- Socotra highland: limestone plateau with dragon's blood trees (umbrella crowns) and bottle trees, sea far off.
    //      o.resin: 0..1, red resin drips from a cut on the nearest trunk ----
    socotra_highland(t, p, o = {}) {
      const G = o.ground || 1180;
      let s = grad("so_sky", [[0, "#9fd0ea"], [1, "#e9f2ec"]]) + grad("so_rock", [[0, "#c9b79a"], [1, "#8f7d62"]]);
      s += `<rect width="1080" height="${G}" fill="url(#so_sky)"/>`;
      s += `<rect y="${G - 260}" width="1080" height="40" fill="#5aa7c9" opacity=".7"/>`; // sea on the horizon
      s += `<path d="M0,${G - 230} L140,${G - 300} L300,${G - 260} L470,${G - 330} L640,${G - 270} L820,${G - 320} L1080,${G - 250} V${G} H0Z" fill="#a8977c"/>`;
      s += `<path d="M0,${G - 120} Q270,${G - 190} 540,${G - 140} T1080,${G - 130} V1920 H0Z" fill="url(#so_rock)"/>`;
      for (let i = 0; i < 22; i++) { const x = (i * 211) % 1080, y = G - 60 + ((i * 137) % 700); s += `<ellipse cx="${x}" cy="${y}" rx="${18 + (i % 4) * 9}" ry="${8 + (i % 3) * 4}" fill="#7d6b52" opacity=".55"/>`; }
      const tree = (x, y, k, sw) => { // trunk forking upward into a dense flat-topped umbrella
        const lean = Math.sin(t * 0.8 + x) * 2 * sw;
        let g = `<g transform="translate(${x} ${y}) scale(${k}) rotate(${f(lean)})">`;
        g += `<path d="M-16,0 L-12,-150 L12,-150 L16,0Z" fill="#9a8a78" stroke="#5e5040" stroke-width="4"/>`;
        for (const [ax, ay] of [[-90, -235], [-40, -260], [40, -262], [95, -232], [0, -270]]) g += `<path d="M0,-150 Q${ax * 0.4},${-190} ${ax},${ay}" stroke="#8d7d6b" stroke-width="12" fill="none" stroke-linecap="round"/>`;
        g += `<path d="M-185,-238 Q-150,-330 0,-338 Q150,-330 185,-238 Q120,-222 0,-226 Q-120,-222 -185,-238Z" fill="#3f6b3a" stroke="#24401f" stroke-width="5"/>`;
        g += `<path d="M-150,-262 Q0,-300 150,-262" stroke="#58874e" stroke-width="10" fill="none" opacity=".8"/>`;
        return g + "</g>";
      };
      const bottle = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-34,0 Q-50,-70 -14,-120 L-8,-170 L8,-170 L14,-120 Q50,-70 34,0Z" fill="#b8a48c" stroke="#6e5c44" stroke-width="4"/><path d="M-8,-170 l-30,-22 M8,-170 l26,-26 M0,-172 l2,-30" stroke="#6e5c44" stroke-width="6" stroke-linecap="round"/><circle cx="-40" cy="-196" r="9" fill="#e86a8a"/><circle cx="30" cy="-200" r="9" fill="#e86a8a"/></g>`;
      s += tree(150, G - 210, 0.42, 1) + tree(880, G - 200, 0.48, 1) + tree(640, G - 230, 0.33, 1) + bottle(380, G - 150, 0.5);
      s += tree(300, G + 40, 0.95, 0.6) + bottle(860, G + 120, 1.0);
      const r = o.resin == null ? 0 : o.resin;
      if (r > 0) { // a cut on the near trunk, red resin running down
        const len = 30 + 110 * Math.min(1, r);
        s += `<path d="M290,${G - 80} l20,-6" stroke="#5a1010" stroke-width="5"/><path d="M300,${G - 80} q4,${len / 2} -2,${len}" stroke="#b3121b" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="298" cy="${f(G - 80 + len + 6)}" r="8" fill="#b3121b"/>`;
      }
      return s;
    },
    // ---- schematic of nested enclaves (not a real map): four layers, each inside the previous one.
    //      o.layers: [{fill, label}] outermost first; layer i appears from p = i / n; a dashed "رسم توضيحي" note ----
    nested_enclaves(t, p, o = {}) {
      const L = o.layers || [];
      let s = `<rect x="-1080" y="-1920" width="3240" height="5760" fill="#16324f"/>`;
      const blob = (cx, cy, r, seed) => { let d = ""; const n = 14; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.cos(a * 5 + seed * 2); d += (i ? "L" : "M") + f(cx + Math.cos(a) * r * k) + "," + f(cy + Math.sin(a) * r * k * 1.1); } return d + "Z"; };
      const cx = 540, cy = 860, R = [400, 260, 150, 70], off = [[0, 0], [30, -15], [55, 8], [65, 0]];
      L.forEach((ly, i) => {
        const a = o.all ? 1 : Math.max(0, Math.min(1, (p * (o.speed || 1) * L.length - i) * 2.2));
        if (a <= 0 && i > 0) return;
        const r = R[i] || 60, [dx, dy] = off[i] || [0, 0];
        s += `<g opacity="${f(i === 0 ? 1 : a)}"><path d="${blob(cx + dx, cy + dy, r * (i === 0 ? 1 : 0.6 + 0.4 * a), i * 1.7 + 1)}" fill="${ly.fill}" stroke="#fff" stroke-width="${i === L.length - 1 ? 7 : 4}" ${i ? 'stroke-dasharray="14 8"' : ""}/></g>`;
      });
      L.forEach((ly, i) => { // labels in a column under the drawing, each with its colour chip
        const a = o.all ? 1 : Math.max(0, Math.min(1, (p * (o.speed || 1) * L.length - i) * 2.2));
        if (a <= 0) return;
        const y = 1430 + i * 0; // labels drawn by the episode's tags; here only a numbered dot on each layer
        const r = R[i] || 60, [dx, dy] = off[i] || [0, 0];
        const lx = i === L.length - 1 ? cx + dx : cx + dx - r * 0.78, ly2 = i === L.length - 1 ? cy + dy : cy + dy - r * 0.55;
        s += `<g opacity="${f(a)}"><circle cx="${f(lx)}" cy="${f(ly2)}" r="30" fill="#fff"/><text x="${f(lx)}" y="${f(ly2 + 12)}" text-anchor="middle" font-family="Cairo" font-weight="800" font-size="36" fill="#16324f">${i + 1}</text></g>`;
      });
      s += `<text x="540" y="1280" text-anchor="middle" font-family="Cairo" font-size="34" fill="#cfe0f0" opacity=".85">رسم توضيحي — مش خريطة بالمقاس</text>`;
      return s;
    },
    // ---- jute field in the Bengal plain: tall green stalks, a palm and a hut far off, monsoon sky ----
    jute_field(t, p, o = {}) {
      const G = o.ground || 1200;
      let s = grad("ju_sky", [[0, "#8fb8cf"], [1, "#e6efe6"]]) + grad("ju_gr", [[0, "#6f9a3c"], [1, "#3f6a24"]]);
      s += `<rect width="1080" height="${G}" fill="url(#ju_sky)"/>`;
      s += `<ellipse cx="300" cy="300" rx="260" ry="70" fill="#fff" opacity=".7"/><ellipse cx="800" cy="380" rx="220" ry="60" fill="#fff" opacity=".6"/>`;
      s += `<rect y="${G - 140}" width="1080" height="20" fill="#5a8a3a"/>`;
      s += `<path d="M880,${G - 140} l0,-150" stroke="#6a4a2a" stroke-width="12"/><path d="M880,${G - 290} q-60,-10 -90,30 M880,${G - 290} q60,-14 90,26 M880,${G - 290} q-20,-50 -60,-60 M880,${G - 290} q24,-50 66,-56" stroke="#3f6a24" stroke-width="12" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M140,${G - 140} l50,-50 l50,50z" fill="#8a6a3a"/><rect x="150" y="${G - 140}" width="80" height="40" fill="#c9a46a"/>`;
      s += `<rect y="${G - 120}" width="1080" height="${1920 - G + 120}" fill="url(#ju_gr)"/>`;
      for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) {
        const x = i * 44 + (row % 2) * 22 - 10, base = G - 100 + row * 70, h = 230 + row * 90 + ((i * 37) % 40), sw = Math.sin(t * 1.6 + i * 0.7 + row) * (6 + row * 3);
        s += `<path d="M${x},${base} q${f(sw / 2)},${-h / 2} ${f(sw)},${-h}" stroke="${row === 2 ? "#4f8a2c" : "#5f9a34"}" stroke-width="${5 + row * 2}" fill="none"/>`;
        s += `<ellipse cx="${f(x + sw)}" cy="${base - h}" rx="${14 + row * 6}" ry="${6 + row * 2}" fill="#78b043" transform="rotate(${f(-20 + sw)} ${f(x + sw)} ${base - h})"/>`;
      }
      return s;
    },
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
