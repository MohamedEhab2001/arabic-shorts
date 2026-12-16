// Usage: node engine/capture.js <timeline.json> <out.mp4> [--fps 30] [--stills 1.5,10,20 --stills-dir dir]
//        [--voice voice.wav]      lip sync: mouths of characters marked lipsync follow this track (same timing as the video)
//        [--motion-blur 3]        light motion blur: draws 3 moments inside each frame (half-frame shutter) and blends them
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { pipeline } = require("node:stream/promises");
const { once } = require("node:events");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : def; };
const [tlPath, outPath] = args;
const fpsOption = opt("fps", null);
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
  const fps = Number(fpsOption ?? tl.fps ?? 30);
  if (voicePath && fs.existsSync(voicePath)) {
    const VE = require("./voice.js"); const w = VE.readWav(fs.readFileSync(voicePath));
    tl.voice_env = VE.analyse(w.samples, w.sr, 60);
    console.log(`lip sync: ${tl.voice_env.open.length} loudness samples from ${path.basename(voicePath)}`);
  }
  // Timelines written before profiles always used the map renderer.
  const style = tl.style ?? "animated-maps";
  if (typeof style !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(style)) throw Error("Invalid style");
  const directory = fs.existsSync(path.join(ROOT, "styles", style)) ? "styles" : "extensions";
  if (directory === "extensions" && !tl.extensions?.some(e=>e.id===style && e.kind==="style"))
    throw Error("Unregistered extension style");
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, directory, style, "style.json"), "utf8"));
  if (manifest.api !== 1) throw Error("Unsupported style API");
  const srv = await serve();
  const port = srv.address().port;
  const workers = stills ? 1 : Number(opt("workers", 1));
  if (!Number.isInteger(workers) || workers < 1 || workers > 4 || !Number.isInteger(fps) || fps < 1 || !Number.isFinite(blurN)) {
    throw new Error("Expected 1–4 workers, a positive integer frame rate and a finite motion blur sample count");
  }
  let browser;
  const pages = [];
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
    });
    const viewport = { width: 1080, height: 1920 };
    const startPage = async () => {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      let failure;
      page.on("pageerror", (e) => { failure = e; });
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
          failure = new Error("Missing render asset " + res.url());
        }
      });
      await page.goto(`http://127.0.0.1:${port}/${directory}/${style}/render.html`);
      await page.evaluate(async ({timeline, fps}) => {
        await window.runtimeReady;
        await window.loadTimeline(timeline, fps);
      }, {timeline: tl, fps});
      pages.push(page);
      const session = await page.context().newCDPSession(page);
      return async (time) => {
        if (failure) throw failure;
        await page.evaluate(([t, thumb]) => window.renderAt(t, thumb), [time, args.includes("--thumbnail")]);
        // One fixed viewport. Avoid repeating Playwright's layout and font checks per frame.
        const options = stills ? { format: "png" } : { format: "jpeg", quality: 93 };
        const { data } = await session.send("Page.captureScreenshot", options);
        if (failure) throw failure;
        return Buffer.from(data, "base64");
      };
    };
    const capture = await Promise.all(Array.from({ length: workers }, startPage));
    if (stills) {
      fs.mkdirSync(stillsDir, { recursive: true });
      for (const s of stills.split(",").map(Number)) {
        if (!Number.isFinite(s) || s < 0) throw new Error("Invalid still time");
        const f = path.join(stillsDir, `still_${s.toFixed(2)}.png`);
        fs.writeFileSync(f, await capture[0](s));
        console.log("still", f);
      }
      return;
    }

    const cache = args.includes("--thumbnail") ? null : require("./frame-cache").openCache(
      opt("cache-dir", null), tl, {fps, blurN, browser:browser.version()});
    const total = Math.ceil(tl.duration * fps);
    const t0 = Date.now();
    async function* frames() {
      // Render at most one frame per page at once. Promise.all keeps the
      // input order, including when a blur group straddles two batches.
      for (let start = 0; start < total * blurN; start += workers) {
        const batch = capture.slice(0, total * blurN - start).map((draw, offset) => {
          const n = start + offset;
          const dt = ((n % blurN + .5) / blurN - .5) * .5;
          const time = Math.max(0, (Math.floor(n / blurN) + dt) / fps);
          return cache ? cache.frame(time, draw) : draw(time);
        });
        yield* await Promise.all(batch);
        if (start % (150 * blurN) < workers) {
          console.log(`frame ${Math.floor(start / blurN)}/${total} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }
      }
    }
    // Average each group of shutter samples, then retain one image per frame.
    const blur = blurN > 1 ? ["-vf", `tmix=frames=${blurN},select=eq(mod(n\\,${blurN})\\,${blurN - 1}),setpts=N/(${fps}*TB)`] : [];
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps * blurN), "-c:v", "mjpeg", "-i", "-",
      ...blur, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(fps), outPath], { stdio: ["pipe", "inherit", "inherit"] });
    try {
      await Promise.all([
        once(ff, "close").then(([code, signal]) => {
          if (code !== 0) throw new Error("FFmpeg failed: " + (signal || code));
        }),
        pipeline(frames(), ff.stdin),
      ]);
      if (cache) console.log("cache", JSON.stringify(cache.stats));
      console.log("wrote", outPath);
    } catch (err) {
      ff.kill();
      throw err;
    }
  } finally {
    await Promise.allSettled(pages.map(page => page.evaluate(() => window.disposeStyle())));
    await browser?.close();
    srv.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
