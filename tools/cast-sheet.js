// Usage: node tools/cast-sheet.js out.svg [pose] [t]   -> a lineup of every cast entry, side + front views.
// Render to PNG with: rsvg-convert out.svg -o out.png   (or open the SVG in a browser)
const fs = require("fs"), path = require("path");
const CHAR = require("../engine/characters.js");
const CAST = require("../engine/cast.js");
const [out = "cast-sheet.svg", pose, tArg] = process.argv.slice(2);
const t = +(tArg || 0.4);
const ids = Object.keys(CAST);
const cols = 4, cw = 420, rh = 560;
const rows = Math.ceil(ids.length / cols);
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * rh}" viewBox="0 0 ${cols * cw} ${rows * rh}"><rect width="100%" height="100%" fill="#f3ead8"/>`;
ids.forEach((id, i) => {
  const x = (i % cols) * cw, y = Math.floor(i / cols) * rh;
  s += `<rect x="${x + 8}" y="${y + 8}" width="${cw - 16}" height="${rh - 16}" rx="18" fill="#fffaf0" stroke="#d8c8a8"/>`;
  s += CHAR.figure(CAST[id], { x: x + 120, y: y + 480, scale: 0.95, view: "side", pose: pose || "idle", t, seed: i });
  s += CHAR.figure(CAST[id], { x: x + 300, y: y + 480, scale: 0.95, view: "front", pose: pose ? pose : "stand", t, seed: i + 50 });
  s += `<text x="${x + cw / 2}" y="${y + 530}" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="22" fill="#3a2a1c">${id}</text>`;
});
s += `</svg>`;
fs.writeFileSync(out, s);
console.log("wrote", out);
