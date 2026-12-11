// Print what the drawing library holds, as JSON, so shorts.py can check an episode against it.
// Usage: node tools/library.js
// Output: {"cast": [...], "sets": [...], "illus": [...], "poses": [...], "props": [...], "paths": [...], "wear": [...], "outfits": [...]}
const path = require("path");
const fs = require("fs");
global.window = global;
window.MOTION = require("../engine/motion.js");
window.CHAR = require("../engine/characters.js");
window.CAST = require("../engine/cast.js");
window.SETS = require("../engine/sets.js");
const ILLUS = require("../engine/illus.js");
require("../engine/paths.js"); // sets window.GEO_PATHS

// head wear and outfit types the figure drawer knows: the cases of headwear() and the keys of SLEEVE in characters.js
const src = fs.readFileSync(path.join(__dirname, "../engine/characters.js"), "utf8");
const cases = (re, text = src) => [...new Set([...text.matchAll(re)].map((m) => m[1]))].sort();
const headSrc = src.slice(src.indexOf("function headwear"), src.indexOf("function face"));

console.log(JSON.stringify({
  cast: Object.keys(window.CAST).sort(),
  sets: Object.keys(window.SETS).sort(),
  illus: Object.keys(ILLUS).sort(),
  poses: Object.keys(window.CHAR.POSES).sort(),
  props: Object.keys(window.CHAR.PROPS).sort(),
  paths: Object.keys(window.GEO_PATHS).sort(),
  wear: ["none", ...cases(/(?:case|type ===) "([a-z_]+)"/g, headSrc)],
  outfits: cases(/([a-z_]+): "[a-z]+"/g, src.match(/const SLEEVE = \{[^}]*\}/)[0]),
}));
