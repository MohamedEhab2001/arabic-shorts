// Usage: node engine/capture.js <timeline.json> <out.mp4> [--fps 30] [--stills 1.5,10,20 --stills-dir dir]
//        [--voice voice.wav]      lip sync: mouths of characters marked lipsync follow this track (same timing as the video)
//        [--motion-blur 3]        light motion blur: draws 3 moments inside each frame (half-frame shutter) and blends them
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : def; };
const [tlPath, outPath] = args;
const fps = +opt("fps", 30);
const stills = opt("stills", null);
const stillsDir = opt("stills-dir", path.dirname(outPath || "."));
const voicePath = opt("voice", null);
const blurN = Math.max(1, Math.round(+opt("motion-blur", 1)));

const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".geojson": "application/json", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".mjs": "text/javascript" };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
      const fp = path.join(ROOT, p);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(rsp);
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

(async () => {
  const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
  if (voicePath && fs.existsSync(voicePath)) {
    const VE = require("./voice.js"); const w = VE.readWav(fs.readFileSync(voicePath));
    tl.voice_env = VE.analyse(w.samples, w.sr, 60);
    console.log(`lip sync: ${tl.voice_env.open.length} loudness samples from ${path.basename(voicePath)}`);
  }
  const srv = await serve();
  const port = srv.address().port;
  // 3D globe scenes need WebGL; headless Chromium on a server without a GPU gets it from SwiftShader (software, slower)
  const hasGlobe = (tl.scenes || []).some((s) => s.view === "globe");
  const browser = await chromium.launch(hasGlobe ? { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("[page error]", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error("[console]", m.text()); });
  await page.goto(`http://127.0.0.1:${port}/engine/render.html`);
  await page.evaluate((t) => window.loadTimeline(t), tl);
  const stage = await page.$("#stage");

  if (stills) {
    fs.mkdirSync(stillsDir, { recursive: true });
    for (const s of stills.split(",").map(Number)) {
      await page.evaluate((t) => window.renderAt(t), s);
      const f = path.join(stillsDir, `still_${s.toFixed(2)}.png`);
      await page.screenshot({ path: f, clip: { x: 0, y: 0, width: 1080, height: 1920 } });
      console.log("still", f);
    }
  } else {
    const total = Math.ceil(tl.duration * fps);
    // with motion blur, N sub-frames per frame go in at N x fps; tmix averages each group and select keeps one per frame
    const blur = blurN > 1 ? ["-vf", `tmix=frames=${blurN},select=eq(mod(n\\,${blurN})\\,${blurN - 1}),setpts=N/(${fps}*TB)`] : [];
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps * blurN), "-c:v", "mjpeg", "-i", "-",
      ...blur, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(fps), outPath], { stdio: ["pipe", "inherit", "inherit"] });
    const t0 = Date.now();
    for (let i = 0; i < total; i++) {
      for (let j = 0; j < blurN; j++) {
        const dt = blurN > 1 ? (((j + 0.5) / blurN - 0.5) * 0.5) / fps : 0; // spread over half a frame, centred on the frame time
        await page.evaluate((t) => window.renderAt(t), Math.max(0, i / fps + dt));
        const buf = await page.screenshot({ type: "jpeg", quality: 93, clip: { x: 0, y: 0, width: 1080, height: 1920 } });
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      }
      if (i % 150 === 0) console.log(`frame ${i}/${total} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    console.log("wrote", outPath);
  }
  await browser.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
