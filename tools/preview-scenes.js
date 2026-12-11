// Silent preview of illustrated scenes, no browser or voice needed (uses rsvg-convert + ffmpeg).
// Usage: node tools/preview-scenes.js <plan.json> <out.mp4> [--fps 30] [--jobs 6]
// plan.json: {"segments":[{"name":"dig","seconds":4,"label":"بعد","p":[0,1]}, {"name":"stage","seconds":3,"el":{...}}]}
//   name  = a function in engine/illus.js, el = the element object passed to it (for "stage"),
//   label = optional pill at the top, p = progress range over the segment (default 0..1).
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync, spawn } = require("child_process");
const { frame } = require("./illus-frame.js");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const [planPath, out] = args;
const fps = +opt("fps", 30), jobs = +opt("jobs", 6);
const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "preview-"));
let n = 0;
for (const seg of plan.segments) {
  const frames = Math.round(seg.seconds * fps); const [p0, p1] = seg.p || [0, 1];
  for (let i = 0; i < frames; i++) {
    const t = i / fps, p = p0 + (p1 - p0) * (i / Math.max(1, frames - 1));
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
next().then(() => {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(dir, "f%05d.png"), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
});
