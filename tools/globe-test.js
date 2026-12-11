#!/usr/bin/env node
/* Renders the 3D globe with the real engine/globe3d.js + Three.js, without a browser, to check the shader and the camera.
   Uses headless-gl (WebGL1), so it runs on a server with no GPU:

     npm i --no-save gl@8 jpeg-js
     xvfb-run -a -s "-screen 0 1280x1024x24" node tools/globe-test.js [episodes/suez] [out/globe-test]

   Renders every globe scene of the episode (scenes with "view": "globe"), or a fly to Suez when there is none,
   to <out>/globe-test.mp4 plus a few PNG stills. Each pin of the scene is drawn as a small red cross from
   GLOBE3D.project(), so you can see that the 2D overlays land on the right spot of the 3D globe. */
const fs = require("fs"), path = require("path"), { spawnSync, spawn } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const THREE = require(path.join(ROOT, "node_modules/three/build/three.cjs"));
const G = require(path.join(ROOT, "engine/globe3d.js"));
const createGL = require("gl"), jpeg = require("jpeg-js");

const epDir = process.argv[2] || "episodes/suez", outDir = process.argv[3] || "out/globe-test";
const FPS = Number(process.env.FPS || 30);
fs.mkdirSync(outDir, { recursive: true });

const ep = JSON.parse(fs.readFileSync(path.join(epDir, "episode.json"), "utf8"));
let scenes = ep.scenes.filter((s) => s.view === "globe").map((s) => ({ id: s.id, secs: s.test_seconds || 7, keys: G.sceneKeys(s), pins: s.elements.filter((e) => e.type === "pin") }));
if (!scenes.length || process.env.ALL_TYPES) scenes = scenes.concat([
  { id: "fly-suez", secs: 8, keys: G.flyToKeys({ to: [32.35, 30.6], width: 5 }), pins: [{ at: [32.3, 31.26] }, { at: [32.55, 29.97] }] },
  { id: "hop-suez-gibraltar", secs: 6, keys: G.hopKeys({ from: [32.35, 30.6], to: [-5.6, 36.0], width: 10 }), pins: [{ at: [32.3, 31.26] }, { at: [-5.35, 36.14] }] },
  { id: "orbit-sinai", secs: 6, keys: G.orbitKeys({ at: [33.97, 28.54], width: 2.5, tilt: 55, from: -30, turn: 50 }), pins: [{ at: [33.97, 28.54] }] },
]);

const index = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/terrain/index.json"), "utf8")).textures;
const gl = createGL(G.W, G.H, { preserveDrawingBuffer: true, antialias: false });
if (!gl) { console.error("no WebGL context (run it under xvfb-run)"); process.exit(1); }
console.log("GL:", gl.getParameter(gl.VERSION), "| derivatives:", !!gl.getExtension("OES_standard_derivatives"));
const canvas = { width: G.W, height: G.H, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };

const textures = Object.entries(index).map(([name, t]) => {
  const img = jpeg.decode(fs.readFileSync(path.join(ROOT, "assets/terrain", t.file)), { useTArray: true, maxMemoryUsageInMB: 1024 });
  const tex = new THREE.DataTexture(img.data, img.width, img.height, THREE.RGBAFormat);
  return { name, bounds: t.bounds, texture: tex };
});
const globe = G.create({ THREE, canvas, context: gl, textures });

const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${G.W}x${G.H}`, "-r", String(FPS), "-i", "-",
  "-vf", "vflip", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", path.join(outDir, "globe-test.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
const buf = new Uint8Array(G.W * G.H * 4);
let errors = 0;

function mark(x, y) { // red cross at screen (x, y); the buffer is bottom-up
  for (let d = -14; d <= 14; d++) for (let w = -2; w <= 2; w++) for (const [px, py] of [[x + d, y + w], [x + w, y + d]]) {
    const xi = Math.round(px), yi = G.H - 1 - Math.round(py);
    if (xi < 0 || yi < 0 || xi >= G.W || yi >= G.H) continue;
    const i = (yi * G.W + xi) * 4; buf[i] = 255; buf[i + 1] = 40; buf[i + 2] = 40;
  }
}
function png(file) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${G.W}x${G.H}`, "-i", "-", "-vf", "vflip", "-frames:v", "1", file], { input: Buffer.from(buf) });
  if (r.status) console.error(String(r.stderr));
}

(async () => {
  for (const sc of scenes) {
    const camAt = G.keysToCamera(sc.keys), n = Math.round(sc.secs * FPS);
    const stills = new Set([0, Math.round(n * 0.35), Math.round(n * 0.7), n - 1]);
    for (let f = 0; f < n; f++) {
      const st = camAt(f / (n - 1));
      globe.render(st);
      gl.readPixels(0, 0, G.W, G.H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      const e = gl.getError(); if (e) { errors++; if (errors < 5) console.error("GL error", e); }
      const b = G.basis(st);
      for (const p of sc.pins) { const q = G.project(b, p.at[0], p.at[1]); if (q) mark(q[0], q[1]); }
      if (stills.has(f)) { png(path.join(outDir, `${sc.id}_${String(f).padStart(4, "0")}.png`)); console.log(`  ${sc.id} frame ${f}: lon ${st.lon.toFixed(2)} lat ${st.lat.toFixed(2)} dist ${st.dist.toFixed(4)} tilt ${st.tilt.toFixed(1)} regions [${globe.regionsUsed(st).join(", ")}]`); }
      if (!ff.stdin.write(Buffer.from(buf))) await new Promise((r) => ff.stdin.once("drain", r));
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  console.log(errors ? `done with ${errors} GL errors` : "done, no GL errors", "->", path.join(outDir, "globe-test.mp4"));
})();
