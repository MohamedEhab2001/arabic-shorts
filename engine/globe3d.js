/* 3D globe layer (Three.js, WebGL). Deterministic: render(cam) draws one frame from a camera state.
   The globe is ray-cast in a fragment shader on a full-screen quad, so it stays a perfect sphere from space down to
   a few hundred km, and the same maths gives screen positions for the 2D overlays (pins, routes, labels, highlights).

   Textures: equirectangular relief + bathymetry JPEGs made by tools/terrain.py (assets/terrain/). One global texture plus
   up to MAX_REG regional ones that fade in as the camera gets close.

   Works in the browser (window.GLOBE3D, needs window.THREE) and in Node (require; tools/globe-test.js renders with headless-gl).

   Camera state: { lon, lat, dist, tilt, heading }
     lon/lat  the point the camera looks at (degrees)
     dist     camera distance from that point, in Earth radii
     tilt     0 = looking straight down, 60 = looking towards the horizon (degrees)
     heading  direction the camera faces, 0 = north up the screen (degrees)
   Episode keys use "width" (degrees of longitude visible across the screen, like the 2D map camera) instead of dist. */
(function (root) {
  "use strict";
  const W = 1080, H = 1920;
  const VFOV = 40 * Math.PI / 180, TANV = Math.tan(VFOV / 2), TANH = TANV * W / H;
  const MAX_REG = 3;
  const D2R = Math.PI / 180;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

  // ---------- vector helpers ----------
  const sph = (lat, lon) => { const a = lat * D2R, o = lon * D2R; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));

  // ---------- camera ----------
  /** width (degrees visible across the screen) -> distance from the target, in Earth radii */
  function widthToDist(width, lat) {
    const k = smooth(60, 20, width); // near the ground, a degree of longitude shrinks with latitude
    const w = width * D2R * (1 - k + k * Math.cos(lat * D2R));
    return w / (2 * TANH);
  }
  function distToWidth(dist, lat) {
    // inverse of widthToDist (by bisection, it is monotone)
    let a = 0.01, b = 400;
    for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (widthToDist(m, lat) < dist) a = m; else b = m; }
    return (a + b) / 2;
  }

  /** camera basis in Earth-centred coordinates (unit sphere; x towards lon 0, z towards the north pole) */
  function basis(cam) {
    const T = sph(cam.lat, cam.lon);
    const lo = cam.lon * D2R, la = cam.lat * D2R;
    const N = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
    const E = [-Math.sin(lo), Math.cos(lo), 0];
    const h = (cam.heading || 0) * D2R, tl = clamp(cam.tilt || 0, 0, 75) * D2R;
    const Hd = add(mul(N, Math.cos(h)), mul(E, Math.sin(h)));
    const C = add(T, mul(add(mul(T, Math.cos(tl)), mul(Hd, -Math.sin(tl))), cam.dist));
    const f = norm(sub(T, C));
    const r = norm(cross(f, Hd));
    const u = cross(r, f);
    return { C, f, r, u, T };
  }

  /** screen position of [lon, lat] (pixels), or null when it is on the far side or behind the camera */
  function project(b, lon, lat) {
    const P = sph(lat, lon), v = sub(P, b.C), z = dot(v, b.f);
    if (z <= 1e-6 || dot(P, sub(b.C, P)) < 0) return null;
    return [W / 2 + dot(v, b.r) / z / TANV * (H / 2), H / 2 - dot(v, b.u) / z / TANV * (H / 2)];
  }

  /** d3 projection that matches the camera, for d3.geoPath (country fills): clipped at the horizon */
  function d3Projection(d3, cam) {
    const b = basis(cam);
    const nadir = norm(b.C);
    const nLat = Math.asin(clamp(nadir[2], -1, 1)) / D2R, nLon = Math.atan2(nadir[1], nadir[0]) / D2R;
    const horizon = Math.acos(clamp(1 / Math.hypot(...b.C), -1, 1)) / D2R;
    const rot = d3.geoRotation([-nLon, -nLat]);
    const raw = (lam, phi) => {
      const g = rot.invert([lam / D2R, phi / D2R]);
      const P = sph(g[1], g[0]), v = sub(P, b.C);
      const z = Math.max(dot(v, b.f), 0.02 * cam.dist); // points behind the image plane go far off-screen, not mirrored
      return [dot(v, b.r) / z / TANV * (H / 2), dot(v, b.u) / z / TANV * (H / 2)];
    };
    const p = d3.geoProjection(raw).rotate([-nLon, -nLat]).scale(1).translate([0, 0])
      .clipAngle(Math.max(1, horizon - 0.3)).precision(0.5);
    // d3 moves raw(0,0) to the translate point; put it back where the camera sees it
    const q0 = raw(0, 0), p0 = p([nLon, nLat]);
    p.translate([W / 2 + q0[0] - p0[0], H / 2 - q0[1] - p0[1]]);
    return p;
  }

  // ---------- keyframes ----------
  // Monotone cubic (Fritsch-Carlson) per channel: smooth, no overshoot, eases in and out at the ends.
  function pchip(xs, ys) {
    const n = xs.length;
    if (n === 1) return () => ys[0];
    const h = [], d = [];
    for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i] || 1e-9); d.push((ys[i + 1] - ys[i]) / h[i]); }
    const m = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
  }

  /** keys: [{t (0..1), center:[lon,lat], width, tilt, heading}] -> function p -> camera state */
  function keysToCamera(keys) {
    const ks = keys.slice().sort((a, b) => a.t - b.t);
    const lons = []; let prev = null;
    for (const k of ks) { let lo = k.center[0]; if (prev != null) { while (lo - prev > 180) lo -= 360; while (lo - prev < -180) lo += 360; } lons.push(lo); prev = lo; }
    const ts = ks.map((k) => k.t);
    const fLon = pchip(ts, lons), fLat = pchip(ts, ks.map((k) => k.center[1]));
    const fD = pchip(ts, ks.map((k) => Math.log(widthToDist(k.width, k.center[1]))));
    const fT = pchip(ts, ks.map((k) => k.tilt || 0)), fH = pchip(ts, ks.map((k) => k.heading || 0));
    return (p) => ({ lon: fLon(p), lat: fLat(p), dist: Math.exp(fD(p)), tilt: fT(p), heading: fH(p) });
  }

  /** "fly_to" shorthand: Earth turning in space, then a single move down to the place, ending tilted.
      fly = { to: [lon,lat], width: 6, tilt: 35, heading: 0, from: [lon,lat], spin: 0.3, approach: 0.85 } */
  function flyToKeys(fly) {
    const to = fly.to, end = fly.width || 6, tilt = fly.tilt == null ? 35 : fly.tilt, heading = fly.heading || 0;
    const from = fly.from || [to[0] - 60, Math.max(-40, Math.min(40, to[1] * 0.5))];
    const spin = fly.spin == null ? 0.3 : fly.spin, appr = fly.approach == null ? 0.85 : fly.approach;
    const mid = [from[0] + (to[0] - from[0]) * 0.55, from[1] + (to[1] - from[1]) * 0.55];
    return [
      { t: 0, center: from, width: 200, tilt: 0, heading: 0 },
      { t: spin, center: mid, width: 185, tilt: 0, heading: 0 },
      { t: spin + (appr - spin) * 0.55, center: [to[0] - 0.08 * (to[0] - mid[0]), to[1] - 0.08 * (to[1] - mid[1])], width: Math.min(60, end * 12), tilt: 0, heading: heading * 0.3 },
      { t: appr, center: to, width: end * 1.15, tilt: tilt * 0.85, heading },
      { t: 1, center: [to[0], to[1] + end * 0.02], width: end, tilt, heading },
    ];
  }

  /** "hop": from one place to another over the curve of the Earth: rises until both fit on screen, then comes down.
      hop = { from: [lon,lat], to: [lon,lat], width: 8, tilt: 25, heading: 0 } */
  function hopKeys(hop) {
    const a = hop.from, b = hop.to, end = hop.width || 8, tilt = hop.tilt == null ? 25 : hop.tilt, heading = hop.heading || 0;
    let lb = b[0]; while (lb - a[0] > 180) lb -= 360; while (lb - a[0] < -180) lb += 360;
    // great-circle distance in degrees sets how high the camera climbs
    const A = sph(a[1], a[0]), B = sph(b[1], lb), ang = Math.acos(clamp(dot(A, B), -1, 1)) / D2R;
    const top = Math.min(190, Math.max(end * 2, ang * 1.9 + end));
    const m = norm(add(A, B)), mid = Math.hypot(m[0], m[1]) < 1e-6 ? [(a[0] + lb) / 2, (a[1] + b[1]) / 2]
      : [Math.atan2(m[1], m[0]) / D2R, Math.asin(clamp(m[2], -1, 1)) / D2R];
    return [
      { t: 0, center: a, width: hop.from_width || end, tilt: hop.from_tilt == null ? tilt : hop.from_tilt, heading },
      { t: 0.45, center: mid, width: top, tilt: 0, heading: 0 },
      { t: 1, center: b, width: end, tilt, heading },
    ];
  }

  /** "orbit": circle slowly around a place, tilted, so its relief reads as 3D.
      orbit = { at: [lon,lat], width: 3, tilt: 50, from: -20, turn: 40 }  (heading goes from "from" to "from + turn") */
  function orbitKeys(o) {
    const w = o.width || 3, tilt = o.tilt == null ? 50 : o.tilt, h0 = o.from || 0, turn = o.turn == null ? 40 : o.turn;
    return [0, 0.5, 1].map((t) => ({ t, center: o.at, width: w * (1.08 - 0.08 * t), tilt, heading: h0 + turn * t }));
  }

  /** camera keys for a scene: fly_to / hop / orbit shorthand, or its own "camera" keys */
  function sceneKeys(sc) {
    if (sc.fly_to) return flyToKeys(sc.fly_to);
    if (sc.hop) return hopKeys(sc.hop);
    if (sc.orbit) return orbitKeys(sc.orbit);
    return sc.camera && sc.camera.length ? sc.camera : [{ t: 0, center: [30, 25], width: 200 }];
  }

  // ---------- shader ----------
  const VERT = `varying vec2 vNdc; void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const FRAG = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uC, uF, uR, uU, uSun;
uniform float uTanV, uAspect, uDist, uLimbAA;
uniform sampler2D uGlobal;
uniform sampler2D uReg0, uReg1, uReg2;
uniform vec4 uB0, uB1, uB2;     // lon0, lon1, lat0, lat1
uniform vec3 uRW;                // weight of each region (0 = unused)
uniform vec3 uRF;                // feather of each region (degrees)
const float PI = 3.14159265358979;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec4 region(sampler2D t, vec4 b, float w, float fe, float lon, float lat, vec3 col){
  if (w <= 0.0) return vec4(col, 0.0);
  float e = min(min(lon - b.x, b.y - lon), min(lat - b.z, b.w - lat));
  float k = clamp(e / fe, 0.0, 1.0) * w;   // no early return here: texture lookups must run on every pixel (mip level comes from neighbours)
  vec2 uv = vec2((lon - b.x) / (b.y - b.x), (b.w - lat) / (b.w - b.z));
  return vec4(mix(col, texture2D(t, uv).rgb, k), k);
}

void main(){
  vec2 s = vNdc * vec2(uAspect, 1.0) * uTanV;
  vec3 d = normalize(uF + s.x * uR + s.y * uU);
  float b = dot(uC, d), c = dot(uC, uC) - 1.0, disc = b * b - c;
  // background: deep space with faint stars
  vec2 px = gl_FragCoord.xy;
  vec3 col = mix(vec3(0.04, 0.07, 0.17), vec3(0.016, 0.031, 0.078), px.y / 1920.0);
  float st = hash(floor(px));
  col += vec3(0.85, 0.9, 1.0) * step(0.9984, st) * pow(hash(floor(px) + 7.0), 2.0) * 0.9;
  // atmosphere glow around the limb
  float h = sqrt(max(dot(uC, uC) - b * b, 0.0));
  vec3 closest = uC - b * d;
  float sunSide = clamp(dot(normalize(closest), uSun) * 0.9 + 0.35, 0.05, 1.0);
  float glow = (b < 0.0) ? exp(-max(h - 1.0, 0.0) / 0.022) : 0.0;
  col += vec3(0.37, 0.65, 1.0) * glow * sunSide * 1.25;
  // the surface lookups run for every pixel, hit or not, so the texture mip levels (taken from neighbouring pixels) stay right at the limb
  float t = -b - sqrt(max(disc, 0.0));
  vec3 P = normalize(uC + t * d);
  float lat = degrees(asin(clamp(P.z, -1.0, 1.0)));
  float lon = degrees(atan(P.y, P.x));
  // global texture, seam-free mip selection (Tarini): u1 jumps by 1 at lon 180, u2 at lon 0; use the one that is smooth here
  float u1 = lon / 360.0 + 0.5, u2 = fract(u1 + 0.5) - 0.5;
  float u = fwidth(u1) < 0.25 ? u1 : u2;
  vec3 rgb = texture2D(uGlobal, vec2(u, 0.5 - lat / 180.0)).rgb;
  // at the poles every longitude meets, so u1 and u2 both jump and the lookup falls to the smallest mip (a dark dot);
  // the texture is flat ice past 85 degrees, so blend to one ice texel read at a fixed uv (full resolution)
  rgb = mix(rgb, texture2D(uGlobal, vec2(0.5, lat > 0.0 ? 0.002 : 0.998)).rgb, smoothstep(86.0, 88.0, abs(lat)));
  rgb = region(uReg0, uB0, uRW.x, uRF.x, lon, lat, rgb).rgb;
  rgb = region(uReg1, uB1, uRW.y, uRF.y, lon, lat, rgb).rgb;
  rgb = region(uReg2, uB2, uRW.z, uRF.z, lon, lat, rgb).rgb;
  if (disc > 0.0 && b < 0.0) {
    float water = smoothstep(0.10, 0.25, rgb.b - rgb.r);
    vec3 n = P;
    float ndl = dot(n, uSun);
    float light = clamp(ndl * 1.25 + 0.18, 0.04, 1.15);
    vec3 night = vec3(0.04, 0.07, 0.16) * (1.0 - clamp(ndl * 4.0 + 0.3, 0.0, 1.0));
    rgb = rgb * light + night;
    vec3 hv = normalize(uSun - d);
    float spec = pow(clamp(dot(n, hv), 0.0, 1.0), 80.0) * 0.55 * water * step(0.0, ndl);
    rgb += spec * vec3(1.0, 0.94, 0.84);
    float fres = pow(1.0 - clamp(-dot(n, d), 0.0, 1.0), 3.0);
    float haze = clamp(fres * 1.1, 0.0, 0.85) * clamp(ndl * 1.5 + 0.4, 0.1, 1.0);
    rgb = mix(rgb, vec3(0.47, 0.69, 1.0), haze);
    float edge = clamp(disc / uLimbAA, 0.0, 1.0);
    col = mix(col, rgb, edge);
  }
  // vignette
  vec2 q = px / vec2(1080.0, 1920.0) - 0.5;
  col *= clamp(1.0 - 0.45 * (q.x * q.x / 0.5625 + q.y * q.y / 0.49) * 1.0, 0.45, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`;

  /**
   * opts: { THREE, canvas, context?, textures: [{name, bounds:{lon0,lon1,lat0,lat1}|null, texture}] }
   *   texture: a THREE.Texture (image or DataTexture), rows from north to south (flipY false).
   */
  function create(opts) {
    const THREE = opts.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, context: opts.context, antialias: false, preserveDrawingBuffer: true, alpha: false });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const scene = new THREE.Scene();
    const cam = new THREE.Camera();
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
    const uni = {
      uC: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Vector3(...norm(sph(24, 2))) },
      uTanV: { value: TANV }, uAspect: { value: W / H }, uDist: { value: 1 }, uLimbAA: { value: 1e-4 },
      uGlobal: { value: blank }, uReg0: { value: blank }, uReg1: { value: blank }, uReg2: { value: blank },
      uB0: { value: new THREE.Vector4(0, 1, 0, 1) }, uB1: { value: new THREE.Vector4(0, 1, 0, 1) }, uB2: { value: new THREE.Vector4(0, 1, 0, 1) },
      uRW: { value: new THREE.Vector3() }, uRF: { value: new THREE.Vector3(1, 1, 1) },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, depthTest: false, depthWrite: false });
    if (mat.extensions) mat.extensions.derivatives = true; // WebGL1 needs OES_standard_derivatives for fwidth
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

    const regions = [];
    for (const t of opts.textures || []) {
      const tex = t.texture;
      tex.flipY = false;
      if ("colorSpace" in tex) tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
      if (!t.bounds) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; uni.uGlobal.value = tex; }
      else { tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; regions.push(t); }
      tex.needsUpdate = true;
    }

    function pickRegions(state) {
      // regions near the view, coarse first so finer ones draw on top; fade in as the view gets narrow enough
      const viewW = state.dist * 2 * TANH / D2R; // degrees of ground across the screen (roughly)
      const near = regions.map((r) => {
        const b = r.bounds, rw = b.lon1 - b.lon0;
        const dx = Math.max(b.lon0 - state.lon, 0, state.lon - b.lon1), dy = Math.max(b.lat0 - state.lat, 0, state.lat - b.lat1);
        const w = smooth(3.2 * rw, 1.4 * rw, viewW) * (dx + dy < viewW * 1.5 ? 1 : 0);
        return { r, rw, w };
      }).filter((x) => x.w > 0).sort((a, b) => b.rw - a.rw).slice(-MAX_REG);
      return near;
    }

    function render(state) {
      const b = basis(state);
      uni.uC.value.set(...b.C); uni.uF.value.set(...b.f); uni.uR.value.set(...b.r); uni.uU.value.set(...b.u);
      uni.uDist.value = state.dist;
      uni.uLimbAA.value = 2e-4 * Math.max(state.dist, 0.05);
      const rs = pickRegions(state);
      const keys = ["0", "1", "2"];
      const rw = [0, 0, 0], rf = [1, 1, 1];
      keys.forEach((k, i) => {
        const x = rs[i];
        if (x) {
          const bb = x.r.bounds;
          uni["uReg" + k].value = x.r.texture; uni["uB" + k].value.set(bb.lon0, bb.lon1, bb.lat0, bb.lat1);
          rw[i] = x.w; rf[i] = Math.max(0.05, x.rw * 0.08);
        } else uni["uReg" + k].value = blank;
      });
      uni.uRW.value.set(...rw); uni.uRF.value.set(...rf);
      // bloom only when the Earth is seen from space: close to the ground the bright desert would glow
      const bk = composer ? Math.min(1, Math.max(0, (state.dist - 0.8) / 1.6)) : 0;
      if (bk > 0.01) { bloomPass.strength = bloomStrength * bk; composer.render(); } else renderer.render(scene, cam);
    }
    // cinematic bloom: bright parts (the lit atmosphere rim, sun glint on the sea) glow softly
    let composer = null, bloomPass = null, bloomStrength = 0;
    const FX = opts.fx ? (typeof window !== "undefined" && window.THREE_FX) : null;
    if (FX) {
      try {
        const bo = Object.assign({ strength: 0.55, radius: 0.6, threshold: 0.62 }, opts.bloom || {});
        bloomStrength = bo.strength;
        composer = new FX.EffectComposer(renderer);
        composer.setPixelRatio(1); composer.setSize(W, H);
        composer.addPass(new FX.RenderPass(scene, cam));
        bloomPass = new FX.UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), bo.strength, bo.radius, bo.threshold);
        composer.addPass(bloomPass);
        composer.addPass(new FX.OutputPass());
      } catch (e) { console.warn("bloom off:", e); composer = null; }
    }

    return { render, renderer, regionsUsed: (s) => pickRegions(s).map((x) => x.r.name) };
  }

  const api = { W, H, TANV, TANH, create, basis, project, d3Projection, keysToCamera, flyToKeys, hopKeys, orbitKeys, sceneKeys, widthToDist, distToWidth, sph, pchip };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GLOBE3D = api;
})(typeof window !== "undefined" ? window : this);
