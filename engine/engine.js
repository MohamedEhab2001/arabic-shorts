/* Animated-maps renderer. Deterministic: renderAt(t) draws the frame at time t (seconds). */
(function () {
  const W = 1080, H = 1920, MAP_CY = 900;
  const $ = (id) => document.getElementById(id);
  const canvas = $("map"), ctx = canvas.getContext("2d");
  const ov = $("ov"), illusSvg = $("illus"), ui = $("ui");
  const SVGNS = "http://www.w3.org/2000/svg";

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = (t) => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const backOut = (t) => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  window.EASE = { clamp, lerp, easeOut, easeInOut, backOut };
  // motion curves (engine/motion.js): springy pops, eased exits, camera drift
  const MO = window.MOTION;
  const pop = (k) => (MO ? MO.popIn(k).s : backOut(k / 0.45));

  let TL, world, world50, world110, detail, detailIsos, PATHS = {};
  let digitsMode = "western";
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  const fmtDigits = (s) => digitsMode === "eastern" ? String(s).replace(/[0-9]/g, (d) => AR_DIGITS[+d]).replace(/%/g, "٪").replace(/,/g, "٬") : String(s);
  window.fmtDigits = fmtDigits;

  // ---------- geometry helpers ----------
  function catmull(points, samples = 10) {
    // Catmull-Rom spline through [lon,lat] waypoints, returns dense list.
    if (points.length < 3) return points.slice();
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      for (let s = 0; s < samples; s++) {
        const t = s / samples, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }
  function polyCut(pts, frac) {
    // returns the prefix of a screen polyline up to frac of its length, plus head point and direction
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const target = L[L.length - 1] * clamp(frac);
    const out = [pts[0]];
    let head = pts[0], dir = [1, 0];
    for (let i = 1; i < pts.length; i++) {
      if (L[i] <= target) { out.push(pts[i]); head = pts[i]; dir = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]; continue; }
      const seg = L[i] - L[i - 1] || 1, u = (target - L[i - 1]) / seg;
      head = [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)];
      dir = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]];
      out.push(head);
      break;
    }
    return { pts: out, head, dir, total: L[L.length - 1] };
  }
  const toD = (pts) => pts.length ? "M" + pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L") : "";

  // ---------- camera ----------
  function camAt(scene, p) {
    const k = scene.camera;
    if (!k || !k.length) return null;
    if (p <= k[0].t) return k[0];
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (p <= b.t) {
        const progress = (p - a.t) / ((b.t - a.t) || 1);
        const u = b.ease && MO ? MO.ease(b.ease, progress) : easeInOut(progress);
        return { center: [lerp(a.center[0], b.center[0], u), lerp(a.center[1], b.center[1], u)], width: Math.exp(lerp(Math.log(a.width), Math.log(b.width), u)) };
      }
    }
    return k[k.length - 1];
  }
  function cameraFor(si, p, tl) {
    // last defined camera of scenes up to si
    let prevEnd = { center: [30, 25], width: 100 };
    for (let i = 0; i < si; i++) { const c = camAt(TL.scenes[i], 1); if (c) prevEnd = c; }
    const own = camAt(TL.scenes[si], p);
    if (!own) return prevEnd;
    // Start directly on the first subject. An explicit zero is a hard cut.
    const transition = TL.scenes[si].transition ?? 0.9;
    if (si === 0 || transition <= 0) return own;
    const u = easeInOut(tl / transition);
    if (u >= 1) return own;
    return { center: [lerp(prevEnd.center[0], own.center[0], u), lerp(prevEnd.center[1], own.center[1], u)], width: Math.exp(lerp(Math.log(prevEnd.width), Math.log(own.width), u)) };
  }
  function projectionFor(cam, t) {
    const scale = W / (cam.width * Math.PI / 180);
    const d = MO && TL.drift !== 0 ? MO.drift(t || 0, TL.drift == null ? 0.8 : TL.drift) : { x: 0, y: 0 };
    return d3.geoMercator().scale(scale).center(cam.center).translate([W / 2 + d.x, MAP_CY + d.y]).precision(1);
  }

  // ---------- 3D globe scenes ("view": "globe") ----------
  // A globe scene's camera is "fly_to" (from space down to a place), "hop" (from one place to another over the curve of
  // the Earth), "orbit" (circle a place, tilted) or its own "camera" keys with tilt/heading; see engine/globe3d.js. Pins, labels, arrows and routes use the same [lon, lat] as on the flat map; highlights are drawn
  // on a 2D canvas (#gov) over the globe. Cutting between a globe scene and a map scene crossfades for GLOBE_FADE seconds.
  const G3 = window.GLOBE3D, GLOBE_FADE = 0.5;
  let globe = null;
  const isGlobe = (sc) => sc && sc.view === "globe";
  function globeState(sc, p) { return sc._gcam(p); }
  function globeProjector(state) {
    const b = G3.basis(state);
    const f = (ll) => G3.project(b, ll[0], ll[1]) || [-9999, -9999];
    f.visible = (ll) => !!G3.project(b, ll[0], ll[1]);
    f.globe = true;
    return f;
  }
  function drawGlobe(state, highlights, alpha) {
    const gc = $("globe"), gv = $("gov");
    gc.style.display = gv.style.display = alpha > 0 ? "block" : "none";
    if (alpha <= 0) return;
    gc.style.opacity = gv.style.opacity = alpha;
    globe.render(state);
    const g = gv.getContext("2d");
    g.clearRect(0, 0, W, H);
    const hs = highlights.filter((h) => h.a > 0);
    if (!hs.length) return;
    const path = d3.geoPath(G3.d3Projection(d3, state), g);
    for (const h of hs) {
      // a light tint so the relief still shows through, and a strong outline
      g.save(); g.globalAlpha = h.a * 0.4;
      g.beginPath(); for (const f of world50.features) if (h.iso.includes(f.properties.iso)) path(f);
      g.fillStyle = h.color; g.fill();
      g.globalAlpha = h.a; g.strokeStyle = h.color; g.lineWidth = 5; g.lineJoin = "round"; g.stroke();
      g.restore();
    }
  }
  async function loadGlobe(tl) {
    if (!tl.scenes.some(isGlobe)) return;
    if (!G3) throw new Error("engine/globe3d.js did not load");
    const THREE = await Promise.race([window.THREE_READY, new Promise((_, rej) => setTimeout(() => rej(new Error("three.js did not load (run npm install)")), 20000))]);
    const index = (await fetch("/assets/terrain/index.json").then((r) => r.json())).textures;
    const names = tl.terrain || Object.keys(index);
    const textures = await Promise.all(names.filter((n) => index[n]).map(async (n) => {
      const img = new Image(); img.src = `/assets/terrain/${index[n].file}`; await img.decode();
      return { name: n, bounds: index[n].bounds, texture: new THREE.Texture(img) };
    }));
    globe = G3.create({ THREE, canvas: $("globe"), textures, fx: !!tl.bloom, bloom: tl.bloom }); // bloom is opt-in ("bloom": {...} in the timeline): bright desert blows out
    for (const sc of tl.scenes) if (isGlobe(sc)) {
      sc.camera = G3.sceneKeys(sc); // fly_to / hop / orbit become keys; they also give the next map scene its starting point
      sc._gcam = G3.keysToCamera(sc.camera);
    }
  }

  // ---------- map drawing ----------
  let grainDone = false;
  function drawGrain() {
    const g = $("grain").getContext("2d");
    const img = g.createImageData(W, H);
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 110 + rnd() * 40;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainDone = true;
  }

  function visibleFC(fc, proj) {
    // keep only features whose bounding box overlaps the view (plus margin)
    const inv = proj.invert;
    const a = inv([-200, -200]), b = inv([W + 200, H + 200]);
    const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    if (x1 - x0 > 300) return fc;
    const feats = fc.features.filter((f) => { const bb = f._bb || (f._bb = d3.geoBounds(f)); const fx1 = bb[1][0] < bb[0][0] ? 180 : bb[1][0]; return !(fx1 < x0 || bb[0][0] > x1 || bb[1][1] < y0 || bb[0][1] > y1); });
    return { type: "FeatureCollection", features: feats };
  }
  const graticule = d3.geoGraticule10();
  const mapCache = { key: null };
  function drawMap(proj, highlights) {
    const key = JSON.stringify([proj.scale(), proj.center(), proj.translate(), highlights]);
    if (mapCache.key === key) return;
    mapCache.key = key;
    const path = d3.geoPath(proj, ctx);
    const coarse = proj.scale() < W / (45 * Math.PI / 180);
    const world0 = world; world = visibleFC(coarse ? world110 : world50, proj); const detail0 = detail; detail = visibleFC(detail0, proj);
    try { drawMapInner(proj, highlights, path); } finally { world = world0; detail = detail0; }
  }
  function drawMapInner(proj, highlights, path) {
    // ocean
    const og = ctx.createRadialGradient(W / 2, MAP_CY - 200, 100, W / 2, MAP_CY, 1300);
    og.addColorStop(0, "#1f6fa8"); og.addColorStop(1, "#0a2d52");
    ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);
    // graticule
    ctx.beginPath(); path(graticule);
    ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 2; ctx.stroke();
    // land with shadow
    const useDetail = proj.scale() > W / (32 * Math.PI / 180);
    const land = ctx.createLinearGradient(0, 0, W, H);
    land.addColorStop(0, "#fff1ce"); land.addColorStop(1, "#d8b486");
    ctx.beginPath(); path(world);
    ctx.save(); ctx.shadowColor = "rgba(0,12,35,.38)"; ctx.shadowOffsetY = 8;
    ctx.fillStyle = land; ctx.fill(); ctx.restore();
    if (useDetail) {
      // replace coarse geometry near Egypt with 10m detail
      ctx.beginPath(); path(detail); ctx.fillStyle = land; ctx.fill();
    }
    // highlights
    for (const h of highlights) {
      if (h.a <= 0) continue;
      const feats = (useDetail ? detail.features.filter((f) => h.iso.includes(f.properties.iso)) : [])
        .concat(world.features.filter((f) => h.iso.includes(f.properties.iso) && !(useDetail && detailIsos.has(f.properties.iso))));
      ctx.save(); ctx.globalAlpha = h.a;
      ctx.beginPath(); for (const f of feats) path(f);
      ctx.fillStyle = h.color; ctx.fill();
      ctx.restore();
    }
    // borders
    ctx.beginPath();
    if (useDetail) {
      for (const f of world.features) if (!detailIsos.has(f.properties.iso)) path(f);
      path(detail);
    } else path(world);
    ctx.strokeStyle = "rgba(110,80,45,0.55)"; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, 500, W / 2, H / 2, 1250);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  // ---------- element timing ----------
  function timing(el, scene, tl) {
    const dur = scene.end - scene.start;
    const t0 = (el.in || 0) * dur;
    const out = el.out == null ? 1 : el.out;
    const t1 = out * dur;
    if (tl < t0) return { a: 0, k: 0, on: false, dur };
    if (out < 1 && tl > t1) return { a: 0, k: tl - t0, on: false, dur };
    const fin = el.in ? easeOut((tl - t0) / 0.35) : 1;
    let fout = out < 1 ? clamp((t1 - tl) / 0.3) : 1, so = 1;
    if (out < 1 && MO) { const e = MO.popOut(t1 - tl); fout = e.a; so = e.s; } // leave with a quick ease-in shrink, not a linear fade
    return { a: Math.min(fin, fout), k: tl - t0, on: true, dur, so };
  }

  // ---------- DOM builders ----------
  function mk(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; n.style.display = "none"; ui.appendChild(n); return n; }
  function flagImg(code, w) { return `<img src="/assets/flags/${code}.svg" style="width:${w}px;height:${Math.round(w * 0.75)}px;object-fit:cover">`; }

  function pinInk(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return "#fff";
    const [r, g, b] = color.slice(1).match(/../g).map((hex) => {
      const c = parseInt(hex, 16) / 255;
      return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    });
    return .2126 * r + .7152 * g + .0722 * b > .21 ? "#10223b" : "#fff";
  }

  function build() {
    for (const sc of TL.scenes) {
      for (const el of sc.elements) {
        switch (el.type) {
          case "counter": el._n = mk("div", "abs card big", ""); el._n.style.fontSize = (el.size || 140) + "px"; break;
          case "stat": el._n = mk("div", "abs card", `<div class="big" style="font-size:${el.size || 120}px;color:${el.color || "#fff"}">${fmtDigits(el.text)}</div>${el.sub ? `<div class="sub">${fmtDigits(el.sub)}</div>` : ""}`); break;
          case "tag": el._n = mk("div", "abs tag", fmtDigits(el.text)); if (el.color) el._n.style.background = el.color; break;
          case "year": el._n = mk("div", "abs year", fmtDigits(el.value)); break;
          case "flags": el._n = mk("div", "abs flagrow", el.codes.map((c) => flagImg(c, el.size || 150)).join("")); break;
          case "title":
            el._n = mk("div", "abs title", `${el.text}${el.sub ? `<div class="sub">${fmtDigits(el.sub)}</div>` : ""}`);
            if (el.size) el._n.style.fontSize = el.size + "px";
            break;
          case "follow": el._n = mk("div", "abs follow", `🔔 ${el.text}`); break;
          // big headline across the top, on screen from the very first frame (no pop-in: frame 0 doubles as the thumbnail)
          case "headline": el._n = mk("div", "abs headline", `${fmtDigits(el.text).split("\n").map((l) => `<span>${l}</span>`).join("<br>")}${el.sub ? `<div class="hsub">${fmtDigits(el.sub)}</div>` : ""}`); if (el.color) el._n.querySelector("span").style.background = el.color; break;
          case "badge": el._n = mk("div", "abs badge", fmtDigits(el.text)); break; // series number, e.g. "حكاية رقم 8"
          case "next": el._n = mk("div", "abs nextcard", `<div class="nk">${fmtDigits(el.label || "الحكاية الجاية")}</div><div class="nt">${fmtDigits(el.text)}</div>`); break;
          case "photo": { // a real photo (assets/photos, credited in index.json) with a slow Ken Burns move
            const ph = (TL.photos || {})[el.id] || {}; const card = el.fit === "card";
            const bw = card ? (el.w || 900) : W, bh = card ? (el.h || 640) : H;
            const cr = el.credit === false ? "" : `<div class="phcredit">📷 ${ph.author || ""} · ${ph.licence || ""} · Wikimedia Commons</div>`;
            el._n = mk("div", "abs photo" + (card ? " photocard" : ""), `<div class="phbox" style="width:${bw}px;height:${bh}px"><img src="/assets/photos/${ph.file}"></div>${cr}${el.label ? `<div class="phlabel">${fmtDigits(el.label)}</div>` : ""}`);
            el._box = [bw, bh]; el._img = el._n.querySelector("img"); el._ph = ph;
            break;
          }
          case "pin": el._n = mk("div", "abs pinlabel", fmtDigits(el.text)); if (el.color) { el._n.style.background = el.color; el._n.style.color = pinInk(el.color); } break;
          case "pie":
            el._n = mk("div", "abs", `<div style="display:flex;align-items:center;gap:40px;direction:ltr">
              <div class="pf1">${flagImg(el.flag, 170)}</div>
              <div class="pie" style="width:300px;height:300px;border-radius:50%;border:6px solid #fff;box-shadow:0 14px 40px rgba(0,0,0,.45);position:relative">
                <div class="pl big" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:96px;color:#fff;text-shadow:0 4px 12px rgba(0,0,0,.6)"></div></div>
              <div class="pf2">${flagImg(el.to_flag, 170)}</div></div>
              <div class="tag" style="margin:26px auto 0;width:max-content;font-size:46px">${fmtDigits(el.label)}</div>`);
            break;
        }
      }
    }
    TL.chapterNode = mk("div", "abs chapter", "");
    TL.capNode = mk("div", "abs cap", "");
  }

  function place(n, x, y, scale, alpha, extra = "") {
    n.style.display = alpha > 0.001 ? "" : "none"; // "" keeps the class display (e.g. .flagrow is flex)
    n.style.left = x + "px"; n.style.top = y + "px";
    n.style.opacity = alpha;
    n.style.transform = `translate(-50%,-50%) scale(${scale}) ${extra}`;
  }

  // ---------- SVG overlay pieces ----------
  function svgEl(tag, attrs, parent = ov) { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.appendChild(n); return n; }
  function shipBadge(x, y, a, s = 1) {
    const g = svgEl("g", { transform: `translate(${x},${y}) scale(${s})`, opacity: a });
    svgEl("circle", { r: 34, fill: "#fff", stroke: "#10223b", "stroke-width": 5 }, g);
    const t = svgEl("text", { y: 14, "text-anchor": "middle", "font-size": 40, "font-family": "Noto Color Emoji" }, g);
    t.textContent = "🚢";
  }

  function drawRoute(el, tm, proj) {
    let geo = el._geo || (el._geo = catmull(PATHS[el.path] || [], 10));
    if (proj.globe) geo = geo.filter((p) => proj.visible(p)); // the far side of the globe
    if (geo.length < 2) return;
    const pts = geo.map((p) => proj(p));
    const drawSecs = Math.max(0.01, (el.draw || 0.3) * tm.dur);
    const frac = el.draw <= 0.011 ? 1 : easeInOut(tm.k / drawSecs);
    const cut = polyCut(pts, frac);
    const d = toD(cut.pts);
    const op = (el.opacity == null ? 1 : el.opacity) * tm.a;
    if (el.fill) { // closed outline (an enclave, a region): the fill fades in once the outline is drawn
      const fa = clamp((tm.k - drawSecs) / 0.35);
      if (fa > 0) svgEl("path", { d: toD(pts) + "Z", fill: el.fill, "fill-opacity": (el.fill_opacity == null ? 0.55 : el.fill_opacity) * fa, stroke: "none", opacity: op });
    }
    if (el.width > 0) {
      if (el.glow) svgEl("path", { d, fill: "none", stroke: el.color, "stroke-width": el.width * 3, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.25 * op });
      svgEl("path", { d, fill: "none", stroke: "#0a1a30", "stroke-width": el.width + 6, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.5 * op, "stroke-dasharray": el.dash ? `${el.width * 2.2} ${el.width * 1.6}` : "none" });
      svgEl("path", { d, fill: "none", stroke: el.color, "stroke-width": el.width, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: op, "stroke-dasharray": el.dash ? `${el.width * 2.2} ${el.width * 1.6}` : "none" });
    }
    if (el.ship && frac > 0 && frac < 1) shipBadge(cut.head[0], cut.head[1], op);
  }

  function drawArrow(el, tm, proj) {
    const A = proj(el.from), B = proj(el.to);
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dx = B[0] - A[0], dy = B[1] - A[1];
    const bend = el.bend == null ? 0.2 : el.bend;
    const C = [mx - dy * bend, my + dx * bend];
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([(1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0], (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1]]); }
    let frac = easeInOut(tm.k / Math.max(0.05, (el.draw || 0.2) * tm.dur));
    if (el.retreat != null) {
      const tr = (el.retreat - (el.in || 0)) * tm.dur;
      if (tm.k > tr) frac = 1 - easeInOut((tm.k - tr) / (0.12 * tm.dur));
    }
    if (frac <= 0.01) return;
    const cut = polyCut(pts, frac);
    const d = toD(cut.pts);
    svgEl("path", { d, fill: "none", stroke: "#fff", "stroke-width": 26, "stroke-linecap": "round", opacity: tm.a });
    svgEl("path", { d, fill: "none", stroke: el.color, "stroke-width": 16, "stroke-linecap": "round", opacity: tm.a });
    const ang = Math.atan2(cut.dir[1], cut.dir[0]) * 180 / Math.PI;
    const g = svgEl("g", { transform: `translate(${cut.head[0]},${cut.head[1]}) rotate(${ang})`, opacity: tm.a });
    svgEl("path", { d: "M18,0 L-26,-26 L-16,0 L-26,26 Z", fill: el.color, stroke: "#fff", "stroke-width": 5, "stroke-linejoin": "round" }, g);
    if (el.flag) {
      const img = svgEl("image", { href: `/assets/flags/${el.flag}.svg`, x: A[0] - 60, y: A[1] - 45, width: 120, height: 90, preserveAspectRatio: "none", opacity: tm.a });
      svgEl("rect", { x: A[0] - 60, y: A[1] - 45, width: 120, height: 90, rx: 10, fill: "none", stroke: "#fff", "stroke-width": 5, opacity: tm.a });
    }
  }

  function drawPin(el, tm, proj) {
    const [x, y] = proj(el.at);
    if (x < 0 || x > W || y < 0 || y > H) return;
    const s = pop(tm.k) * (tm.so || 1);
    const col = el.color || "#e94b4b";
    const g = svgEl("g", { transform: `translate(${x},${y})`, opacity: tm.a });
    const ripple = (tm.k % 1.5) / 1.5;
    svgEl("circle", { r: (16 + 36 * ripple) * s, fill: col, opacity: .45 * (1 - ripple) }, g);
    svgEl("circle", { r: 14 * s, fill: col, stroke: "#fff", "stroke-width": 5 }, g);
    let side = el.side === "left" ? -1 : 1;
    // label: offset horizontally so it does not cover the point
    const n = el._n;
    const lw = el._width;
    if ((side > 0 ? W - x : x) < lw + 66 && (side > 0 ? x : W - x) >= lw + 66) side *= -1;
    const scale = Math.min(s, (W - 64) / lw);
    const half = lw * scale / 2;
    const lx = clamp(x + side * (half + 34), half + 32, W - half - 32);
    const ly = TL.showCaptions !== false && y > 1210 && y < 1510 ? 1200 : y;
    if (ly !== y) svgEl("line", { x1: x, y1: y, x2: lx, y2: ly, stroke: col, "stroke-width": 4, opacity: tm.a });
    place(n, lx, ly, scale, tm.a);
  }

  function drawLabel(el, tm, proj) {
    const [x, y] = proj(el.at);
    const t = svgEl("text", { x, y, "text-anchor": "middle", "font-family": "Cairo", "font-weight": 800, "font-size": el.size || 44, fill: "#fff", opacity: 0.92 * tm.a,
      transform: el.rotate ? `rotate(${el.rotate} ${x} ${y})` : "", style: "paint-order:stroke;stroke:rgba(5,25,50,.55);stroke-width:10px", direction: "rtl" });
    t.textContent = el.text;
  }

  // ---------- main render ----------
  function sceneIndex(t) {
    for (let i = 0; i < TL.scenes.length; i++) if (t < TL.scenes[i].end) return i;
    return TL.scenes.length - 1;
  }

  window.renderAt = function (t) {
    window.NOW = t; // global time, read by lip sync
    {
      const si0 = sceneIndex(t), k = t - TL.scenes[si0].start;
      const punch = si0 > 0 && TL.punch !== false ? Math.max(0, 1 - k / 0.3) : 0;
      $("stage").style.transform = punch > 0 ? `scale(${(1 + 0.045 * punch * punch).toFixed(4)})` : "";
    }
    const si = sceneIndex(t), sc = TL.scenes[si];
    const tl = t - sc.start, dur = sc.end - sc.start, p = clamp(tl / dur);
    const cam = cameraFor(si, p, tl);
    const gState = isGlobe(sc) && globe ? globeState(sc, p) : null;
    const proj = gState ? globeProjector(gState) : projectionFor(cam, t);
    ov.innerHTML = ""; illusSvg.innerHTML = "";
    for (const s of TL.scenes) for (const el of s.elements) if (el._n) el._n.style.display = "none";

    const highlights = [];
    const illusLayers = [];
    for (const el of sc.elements) {
      const tm = timing(el, sc, tl);
      if (el.type === "highlight") highlights.push({ iso: el.iso, color: el.color, a: 0.85 * tm.a });
      if (!tm.on || tm.a <= 0) continue;
      switch (el.type) {
        case "route": drawRoute(el, tm, proj); break;
        case "arrow": drawArrow(el, tm, proj); break;
        case "pin": drawPin(el, tm, proj); break;
        case "label": drawLabel(el, tm, proj); break;
        case "custom":
        case "illus": illusLayers.push({ el, tm }); break;
        case "counter": {
          const span = Math.max(0.3, (el.dur || 0) * dur || 1.3);
          const u = MO ? MO.ease("expo.out", tm.k / span) : easeOut(tm.k / span); // fast start, long gentle landing
          const land = MO && tm.k > span ? 1 + MO.settle(tm.k - span, { amp: 0.06, freq: 3, decay: 6 }) : 1; // small bump when it lands
          el._n.textContent = (el.prefix || "") + fmtDigits(Math.round(lerp(el.from, el.to, u)).toLocaleString("en-US")) + (el.suffix || "");
          place(el._n, el.pos[0], el.pos[1], pop(tm.k) * land * tm.so, tm.a); break;
        }
        case "stat": case "tag": case "title":
          place(el._n, el.pos[0], el.pos[1], pop(tm.k) * tm.so, tm.a); break;
        case "photo": {
          const [bw, bh] = el._box, [iw, ih] = el._ph.size || [1600, 1067];
          const span = ((el.out == null ? 1 : el.out) - (el.in || 0)) * dur;
          const u = 0.5 - 0.5 * Math.cos(Math.PI * clamp(tm.k / Math.max(0.5, span))); // ease in and out
          const A = Object.assign({ x: 0.5, y: 0.5, z: 1 }, el.from || {}), B = Object.assign({ x: 0.5, y: 0.5, z: 1.15 }, el.to || {});
          const z = lerp(A.z, B.z, u), fx = lerp(A.x, B.x, u), fy = lerp(A.y, B.y, u);
          const sc = Math.max(bw / iw, bh / ih) * z, w = iw * sc, h = ih * sc;
          const left = clamp(bw / 2 - fx * w, bw - w, 0), top = clamp(bh / 2 - fy * h, bh - h, 0);
          el._img.style.cssText = `position:absolute;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;left:${left.toFixed(1)}px;top:${top.toFixed(1)}px`;
          const card = el.fit === "card", pos = el.pos || [540, 960];
          place(el._n, card ? pos[0] : 540, card ? pos[1] : 960, card ? pop(tm.k) * tm.so : 1, tm.a, card ? `rotate(${el.rot == null ? -2 : el.rot}deg)` : "");
          break;
        }
        case "flags": {
          place(el._n, el.pos[0], el.pos[1], tm.so, tm.a);
          // flags arrive one after another, each with its own spring, then wave gently
          [...el._n.children].forEach((img, i) => {
            const k = tm.k - i * 0.12, s = k <= 0 ? 0 : pop(k);
            img.style.transform = `scale(${s.toFixed(3)}) skewY(${(Math.sin(tm.k * 3 + i) * 1.5).toFixed(2)}deg)`;
            img.style.opacity = clamp(k / 0.15);
          });
          break;
        }
        case "year": {
          const wob = MO ? MO.settle(tm.k, { amp: -4, freq: 1.8, decay: 4 }) : -3 + 3 * easeOut(tm.k / 0.4); // swings in and settles
          place(el._n, 540, 290, pop(tm.k) * tm.so, tm.a, `rotate(${wob.toFixed(2)}deg)`); break;
        }
        case "headline": { // holds still on frame 0, then breathes a little
          const b = 1 + 0.015 * Math.sin(tm.k * 2.4);
          place(el._n, el.pos ? el.pos[0] : 540, el.pos ? el.pos[1] : 330, (el.in ? pop(tm.k) : 1) * b * tm.so, el.in ? tm.a : (tm.on ? 1 : 0)); break;
        }
        case "badge":
          place(el._n, el.pos ? el.pos[0] : 540, el.pos ? el.pos[1] : 92, 1, el.in ? tm.a : 1); break;
        case "next": {
          const sl = MO ? MO.ease("expo.out", clamp(tm.k / 0.6)) : easeOut(tm.k / 0.6);
          place(el._n, (el.pos ? el.pos[0] : 540) + (1 - sl) * 700, el.pos ? el.pos[1] : 760, 1, tm.a); break;
        }
        case "follow": {
          const pulse = 1 + 0.06 * Math.max(0, Math.sin(tm.k * 6));
          place(el._n, el.pos[0], el.pos[1], pop(tm.k) * pulse * tm.so, tm.a); break;
        }
        case "pie": {
          const tr = ((el.transfer || 0.3) - (el.in || 0)) * dur;
          const fill = easeOut(tm.k / 0.8), mv = easeInOut((tm.k - tr) / 0.7);
          const col = mv > 0 ? `rgb(${Math.round(lerp(244, 91, mv))},${Math.round(lerp(184, 140, mv))},${Math.round(lerp(96, 255, mv))})` : "#f4b860";
          const deg = el.value / 100 * 360 * fill;
          el._n.querySelector(".pie").style.background = `conic-gradient(${col} 0deg ${deg}deg, #2a3d5c ${deg}deg 360deg)`;
          el._n.querySelector(".pl").textContent = fmtDigits(Math.round(el.value * fill) + "%");
          el._n.querySelector(".pf1").style.opacity = 1 - 0.6 * mv;
          el._n.querySelector(".pf2").style.opacity = 0.3 + 0.7 * mv;
          el._n.querySelector(".pf2").style.transform = `scale(${1 + 0.15 * Math.sin(Math.PI * clamp(mv))})`;
          place(el._n, el.pos[0], el.pos[1], pop(tm.k) * tm.so, tm.a); break;
        }
      }
    }
    const opaqueIllus = illusLayers.some(({ el, tm }) =>
      tm.a >= 0.999 && (el.type === "illus" || sc.view === "custom"));
    if (globe) {
      // globe scene: globe on top of the map; it fades in over a map scene before it and out over a map scene after it
      const prev = TL.scenes[si - 1];
      let gAlpha = 0, gs = gState, gh = highlights;
      if (gState) gAlpha = prev && !isGlobe(prev) ? easeInOut(tl / GLOBE_FADE) : 1;
      else if (isGlobe(prev) && tl < GLOBE_FADE) { gAlpha = 1 - easeInOut(tl / GLOBE_FADE); gs = globeState(prev, 1); gh = []; }
      if (gAlpha < 1 && !opaqueIllus) drawMap(gState ? projectionFor(cameraFor(si, p, 0), t) : proj, gState ? [] : highlights); // under a fading-in globe the map holds still
      drawGlobe(gs, gh, opaqueIllus ? 0 : gAlpha);
    } else if (!opaqueIllus) drawMap(proj, highlights);

    // illustrations sit above map + overlay, below UI
    let illusAlpha = 0;
    for (const { el, tm } of illusLayers) {
      const custom = el.type === "custom";
      const fn = custom ? animations[el.name] : window.ILLUS[el.name];
      if (!fn) continue;
      const span = ((el.out == null ? 1 : el.out) - (el.in || 0)) * dur;
      const g = document.createElementNS(SVGNS, "g");
      g.setAttribute("opacity", tm.a);
      const progress = clamp(tm.k / span);
      const svg = custom ? fn({
        progress, seconds: tm.k, duration: span, time: t, sceneId: sc.id,
        width: W, height: H, props: el.props || {}, ease: window.EASE, atlas: window.CityAtlas, project: proj
      }) : fn(progress, tm.k, el);
      if (custom && typeof svg !== "string") throw new Error(sc.id + ": " + el.name + " must return SVG text");
      g.innerHTML = svg;
      illusSvg.appendChild(g);
      illusAlpha = Math.max(illusAlpha, tm.a);
    }
    $("ov").style.opacity = 1;

    // chapter pill
    const ch = TL.chapterNode;
    if (sc.chapter && !(sc.elements || []).some(e => e.type === "headline")) { ch.textContent = sc.chapter; place(ch, 540, 170, pop(tl), clamp(tl / 0.25)); }
    else ch.style.display = "none";
    // captions
    const cap = (sc.captions || []).find((c) => t >= c.start && t < c.end) || (sc.captions || []).filter((c) => t >= c.start).slice(-1)[0];
    const capN = TL.capNode;
    if (cap && TL.showCaptions !== false) {
      if (capN._key !== cap) {
        capN.innerHTML = `<span>${cap.html}</span>`;
        capN._key = cap;
        capN._words = [...capN.querySelectorAll("i[data-a]")];
      }
      for (const w of capN._words || []) { // word-by-word highlight from the voice timing
        const a = +w.dataset.a, b = +w.dataset.b, cls = t >= b ? "said" : t >= a - 0.04 ? "now" : "";
        if (w.className !== cls) w.className = cls;
      }
      const k = t - cap.start;
      place(capN, 540, 1360, 0.92 + 0.08 * backOut(k / 0.25), clamp(k / 0.12));
    } else capN.style.display = "none";
  };

  // Trusted, single-file ES module. Keep it separate from the shared illustration registry.
  let animations;
  window.loadTimeline = async function (tl) {
    animations = Object.create(null);
    if (tl.animation) {
      const url = URL.createObjectURL(new Blob([tl.animation], { type: "text/javascript" }));
      try { animations = await import(url); }
      finally { URL.revokeObjectURL(url); }
    }
    for (const scene of tl.scenes) for (const el of scene.elements) {
      if (el.type === "custom" && typeof animations[el.name] !== "function")
        throw new Error(scene.id + ": missing custom animation " + el.name);
    }
    ui.replaceChildren();
    mapCache.key = null;
    TL = tl;
    digitsMode = tl.digits || "western";
    window.VOICE = tl.voice_env && window.VOICE_ENV ? window.VOICE_ENV.track(tl.voice_env) : null; // lip sync source
    PATHS = Object.assign({}, window.GEO_PATHS, tl.paths || {});
    if (window.CAST && tl.cast) Object.assign(window.CAST, tl.cast); // episode-specific characters
    const [w, w110, dtl] = await Promise.all(["countries50", "countries110", "egypt10"].map((n) => fetch(`/assets/geo/${n}.geojson`).then((r) => r.json())));
    world = world50 = w; world110 = w110; detail = dtl; detailIsos = new Set(detail.features.map((f) => f.properties.iso));
    await loadGlobe(tl);
    build();
    drawGrain();
    await document.fonts.load('60px "Cairo"'); await document.fonts.load('60px "Lalezar"'); await document.fonts.load('40px "Noto Color Emoji"');
    await document.fonts.ready;
    // Measure once, after the actual fonts load. Reading offsetWidth after
    // every pin update forces the whole scene through layout for every pin.
    const pins = tl.scenes.flatMap((s) => s.elements.filter((el) => el.type === "pin"));
    for (const el of pins) el._n.style.display = "block";
    for (const el of pins) el._width = el._n.offsetWidth || 200;
    for (const el of pins) el._n.style.display = "none";
    // warm flag images
    const flags = new Set();
    for (const s of TL.scenes) for (const el of s.elements) { (el.codes || []).forEach((c) => flags.add(c)); ["flag", "to_flag"].forEach((k) => el[k] && flags.add(el[k])); }
    await Promise.all([...flags].map((c) => new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = `/assets/flags/${c}.svg`; })));
    await Promise.all(TL.scenes.flatMap((s) => s.elements.filter((e) => e.type === "photo").map((e) => e._img && e._img.decode ? e._img.decode().catch(() => {}) : null)));
    return true;
  };
})();
