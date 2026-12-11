// Silent preview of illustrated scenes, no browser or voice needed (uses rsvg-convert + ffmpeg).
// Usage: node tools/preview-scenes.js <plan.json> <out.mp4> [--fps 30] [--jobs 6] [--blur 3]
//   --blur N: light motion blur, N moments per frame blended (N times slower)
//   segment "voice": a 16-bit WAV played under the segment; characters marked lipsync follow it ("voice_at": start second in the WAV)
// plan.json: {"segments":[{"name":"dig","seconds":4,"label":"بعد","p":[0,1]}, {"name":"stage","seconds":3,"el":{...}}]}
//   name  = a function in engine/illus.js, el = the element object passed to it (for "stage"),
//   label = optional pill at the top, p = progress range over the segment (default 0..1).
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync, spawn } = require("child_process");
const { frame } = require("./illus-frame.js");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const [planPath, out] = args;
const fps = +opt("fps", 30), jobs = +opt("jobs", 6), blurN = Math.max(1, Math.round(+opt("blur", 1)));
const VE = require("../engine/voice.js");
const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "preview-"));
let n = 0;
const audio = []; let cursor = 0; // [{samples, sr, at}]
for (const seg of plan.segments) {
  const frames = Math.round(seg.seconds * fps); const [p0, p1] = seg.p || [0, 1];
  let voice = null;
  if (seg.voice) {
    const w = VE.readWav(fs.readFileSync(path.resolve(path.dirname(planPath), seg.voice)));
    const from = Math.round((seg.voice_at || 0) * w.sr), samples = w.samples.subarray(from, from + Math.round(seg.seconds * w.sr));
    voice = VE.track(VE.analyse(samples, w.sr, 60));
    audio.push({ samples, sr: w.sr, at: cursor });
  }
  cursor += frames / fps;
  for (let fi = 0; fi < frames * blurN; fi++) {
    const i = Math.floor(fi / blurN), j = fi % blurN;
    const t = Math.max(0, i / fps + (blurN > 1 ? (((j + 0.5) / blurN - 0.5) * 0.5) / fps : 0));
    const p = p0 + (p1 - p0) * (t * fps / Math.max(1, frames - 1));
    global.VOICE = voice; global.NOW = t; // lip sync (characters.js reads these)
    let svg = frame(seg.name, p, t, seg.el);
    const pw = Math.max(340, [...(seg.label || "")].length * 34 + 90);
    if (seg.label) svg = svg.replace("</svg>", `<g font-family="Cairo" font-weight="900"><rect x="${540 - pw / 2}" y="120" width="${pw}" height="110" rx="55" fill="${seg.labelColor || "#10223b"}" opacity=".9"/><text x="540" y="198" text-anchor="middle" font-size="64" fill="#fff">${seg.label}</text></g></svg>`);
    const fade = Math.min(1, i / 6, (frames - 1 - i) / 6);
    if (fade < 1) svg = svg.replace("</svg>", `<rect width="1080" height="1920" fill="#000" opacity="${(1 - fade).toFixed(2)}"/></svg>`);
    fs.writeFileSync(path.join(dir, `f${String(n++).padStart(5, "0")}.svg`), svg);
  }
}
console.log(`drew ${n} frames, rasterising...`);
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".svg"));
let idx = 0, running = 0;
const next = () => new Promise((resolve) => {
  const loop = () => {
    while (running < jobs && idx < files.length) {
      const f = files[idx++]; running++;
      const p = spawn("rsvg-convert", ["-w", "1080", "-h", "1920", "-b", "#000", path.join(dir, f), "-o", path.join(dir, f.replace(".svg", ".png"))]);
      p.on("close", () => { running--; fs.unlinkSync(path.join(dir, f)); if (idx >= files.length && running === 0) resolve(); else loop(); });
    }
  };
  loop();
});
function writeWav(file, segs, seconds, sr = 48000) {
  const total = Math.ceil(seconds * sr), pcm = Buffer.alloc(total * 2);
  for (const a of segs) { const r = a.sr / sr; for (let i = 0; i < total; i++) { const k = Math.floor((i - a.at * sr) * r); if (k >= 0 && k < a.samples.length) pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(a.samples[k] * 32767))), i * 2); } }
  const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}
next().then(() => {
  const blur = blurN > 1 ? ["-vf", `tmix=frames=${blurN},select=eq(mod(n\\,${blurN})\\,${blurN - 1}),setpts=N/(${fps}*TB)`] : [];
  const vid = audio.length ? path.join(dir, "v.mp4") : out;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps * blurN), "-i", path.join(dir, "f%05d.png"), ...blur, "-r", String(fps), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", vid]);
  if (audio.length) {
    writeWav(path.join(dir, "a.wav"), audio, cursor);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", vid, "-i", path.join(dir, "a.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", out]);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
});
