// Usage: node engine/capture.js <timeline.json> <out.mp4> [--fps 30] [--stills 1.5,10,20 --stills-dir dir]
//        [--voice voice.wav]      lip sync: mouths of characters marked lipsync follow this track (same timing as the video)
//        [--motion-blur 3]        light motion blur: draws 3 moments inside each frame (half-frame shutter) and blends them
//        [--verify-frames]        require identical bytes from independent pages (SHORTS_VERIFY_FRAMES=1)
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
const verifyFrames = args.includes("--verify-frames") || process.env.SHORTS_VERIFY_FRAMES === "1";
const fpsOption = opt("fps", null);
const stills = opt("stills", null);
const stillsDir = opt("stills-dir", path.dirname(outPath || "."));
const voicePath = opt("voice", null);
const blurN = Math.max(1, Math.round(+opt("motion-blur", 1)));

const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".geojson": "application/json", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".mjs": "text/javascript" };
function serve(resource) {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const fp = resource(req.url);
      if (!fp) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(rsp);
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

// Each sample is drawn by a distinct browser context. Keep the first two
// contexts warm. On disagreement use fresh contexts, each with one vote.
async function verifyFrame(sample, time) {
  const votes = [];
  for (let i = 0; i < 7; i++) {
    const bytes = await sample(i);
    if (!Buffer.isBuffer(bytes) || !bytes.length) throw Error("Invalid capture at " + time);
    if (votes.some(previous => bytes.equals(previous))) return bytes;
    votes.push(bytes);
  }
  throw Error("Frame did not reproduce at " + time + "s after 7 independent captures");
}
module.exports = {verifyFrame};

if (require.main === module) (async () => {
  const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
  const tier = opt("performance", null);
  const report = opt("report", null);
  const probe = Number(opt("probe", 0));
  const times = [];
  const started = performance.now();
  const encoder = require("./encoder").choose(opt("encoder","cpu"));
  const renderMs = [], captureMs = [];
  let deviceInfo;
  if (tier) {
    if (tl.performanceApi !== 1) throw Error("This timeline has not opted into performance tiers");
    const {performanceProfile} = await import("../sdk/performance.mjs");
    tl.performance = performanceProfile(tier);
  }
  if (!Number.isInteger(probe) || probe < 0 || probe > 120 || (probe && (!report || !tier || stills)))
    throw Error("Invalid probe");
  const measure=opt("actor-benchmark",null);
  const requireGpu=args.includes("--require-gpu") || process.env.SHORTS_REQUIRE_GPU==="1";
  const actorWorld=tl.scenes.some(s=>s.mode==="actor"&&s.world3d);
  if(measure&&!actorWorld)throw Error("Actor benchmark requires world3d");
  if(actorWorld)tl.actorTier=opt("tier",process.env.SHORTS_ACTOR_TIER||tl.actorTier||"auto");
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
  const resource = require("./project.js").resources(ROOT, tl);
  const config = resource(`/${directory}/${style}/style.json`);
  if (!config) throw Error("Missing or invalid style manifest");
  const manifest = JSON.parse(fs.readFileSync(config, "utf8"));
  if (manifest.api !== 1) throw Error("Unsupported style API");
  const workers = stills ? 1 : Number(opt("workers", 1));
  if (!Number.isInteger(workers) || workers < 1 || workers > 4 || !Number.isInteger(fps) || fps < 1 || !Number.isFinite(blurN)) {
    throw new Error("Expected 1–4 workers, a positive integer frame rate and a finite motion blur sample count");
  }
  const srv = await serve(resource);
  const port = srv.address().port;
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
      if (tier) {
        deviceInfo = await page.evaluate(() => window.actorDevice?.());
        if (!deviceInfo || deviceInfo.tier !== tier) throw Error("Style did not apply requested tier");
        if (requireGpu && deviceInfo.kind !== "hardware") throw Error("Hardware renderer required");
      }
      if(actorWorld){
        const device=await page.evaluate(()=>window.actorDevice());
        console.log("actor device",JSON.stringify(device));
        if(requireGpu && device?.kind!=="hardware")throw Error("Hardware WebGL renderer required");
        if(measure){
          const count=Number(opt("samples",60));
          if(!Number.isInteger(count)||count<2||count>1800||workers!==1)throw Error("Use one worker and 2-1800 samples");
          const samples=await page.evaluate(async ({n,duration})=>{
            const ctx=document.querySelector("#stage").getContext("2d",{willReadFrequently:true});
            const times=[];
            for(let i=-3;i<n;i++){
              const start=performance.now();
              await window.renderAt(Math.max(0,i)*duration/n);
              ctx.getImageData(0,0,1,1);
              if(i>=0)times.push(performance.now()-start);
            }
            return times;
          },{n:count,duration:tl.duration});
          const sorted=[...samples].sort((a,b)=>a-b);
          const wall=samples.reduce((a,b)=>a+b,0);
          fs.writeFileSync(measure,JSON.stringify({device,count,browser:browser.version(),
            scope:"warm draw + one pixel readback, no encoding or TTS",wallMs:wall,
            fps:wall?1000*count/wall:null,p50ms:sorted[Math.ceil(count*.5)-1],
            p95ms:sorted[Math.ceil(count*.95)-1],samples},null,2));
          return;
        }
      }
      const session = await page.context().newCDPSession(page);
      const draw = async (time, metrics) => {
        const start = performance.now();
        if (failure) throw failure;
        await page.evaluate(([t, thumb]) => window.renderAt(t, thumb), [time, args.includes("--thumbnail")]);
        const drawn = performance.now();
        // One fixed viewport. Avoid repeating Playwright's layout and font checks per frame.
        const options = stills ? { format: "png" } : { format: "jpeg", quality: 93 };
        const { data } = await session.send("Page.captureScreenshot", options);
        if (failure) throw failure;
        if (report) {
          metrics.render += drawn-start;
          metrics.capture += performance.now()-drawn;
        }
        return Buffer.from(data, "base64");
      };
      return {draw, page};
    };
    const checks = {verified:0, extraDraws:0};
    const worker = async () => {
      const first = await startPage();
      if (measure) return;
      const second = verifyFrames ? await startPage() : null;
      return async time => {
        const metrics = {render:0, capture:0};
        const start = performance.now();
        async function independent(index) {
          if (index < 2) return (index ? second : first).draw(time, metrics);
          checks.extraDraws++;
          const fresh = await startPage();
          try { return await fresh.draw(time, metrics); }
          finally {
            pages.splice(pages.indexOf(fresh.page), 1);
            await fresh.page.evaluate(() => window.disposeStyle());
            await fresh.page.close();
          }
        }
        const bytes = verifyFrames ? await verifyFrame(independent, time) : await first.draw(time, metrics);
        if (verifyFrames) checks.verified++;
        if (report) {
          renderMs.push(metrics.render);
          captureMs.push(metrics.capture);
          times.push(performance.now()-start);
        }
        return bytes;
      };
    };
    const capture = await Promise.all(Array.from({ length: workers }, worker));
    if(measure)return;
    const setupMs = performance.now()-started;
    function saveReport(encoder) {
      if (!report) return;
      const sorted = [...times].sort((a,b)=>a-b);
      fs.writeFileSync(report, JSON.stringify({tier,workers,encoder,device:deviceInfo,setupMs,
        verification:verifyFrames ? checks : undefined,
        elapsedMs:performance.now()-started, sampleMs:times,renderMs,captureMs,
        p95:sorted[Math.ceil(sorted.length*.95)-1]}, null, 2));
    }
    if (probe) {
      await Promise.all(capture.map(draw=>draw(0)));
      renderMs.length=captureMs.length=times.length=0;
      for(let i=0;i<probe;i+=workers) {
        const batch= capture.slice(0,probe-i);
        await Promise.all(batch.map((draw,j)=>draw((i+j)*tl.duration/probe)));
      }
      saveReport("probe");
      return;
    }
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
      opt("cache-dir", null), tl, {fps, blurN, browser:browser.version(), verified:verifyFrames || undefined});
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
    const deterministic = verifyFrames && encoder.name === "libx264";
    const decode = deterministic ? ["-cpuflags", "0", "-threads", "1", "-filter_threads", "1"] : [];
    const encode = deterministic ? ["-x264-params", "asm=0", "-threads", "1"] : [];
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", ...decode, "-f", "image2pipe", "-framerate", String(fps * blurN), "-c:v", "mjpeg", "-i", "-",
      ...blur, ...encoder.args, ...encode, "-pix_fmt", "yuv420p", "-r", String(fps), outPath], { stdio: ["pipe", "inherit", "inherit"] });
    try {
      await Promise.all([
        once(ff, "close").then(([code, signal]) => {
          if (code !== 0) throw new Error("FFmpeg failed: " + (signal || code));
        }),
        pipeline(frames(), ff.stdin),
      ]);
      if (cache) console.log("cache", JSON.stringify(cache.stats));
      saveReport(encoder.name);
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
