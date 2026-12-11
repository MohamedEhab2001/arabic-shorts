// Draw one illustrated scene frame without a browser.
// Usage: node tools/illus-frame.js <name> <p> <t> [out.svg]   (then: rsvg-convert out.svg -o out.png)
// Also used as a module: require("./illus-frame.js").frame(name, p, t, el) -> full 1080x1920 SVG string.
global.window = global;
window.MOTION = require("../engine/motion.js");
window.CHAR = require("../engine/characters.js");
window.CAST = require("../engine/cast.js");
window.SETS = require("../engine/sets.js");
const ILLUS = require("../engine/illus.js");
function frame(name, p, t, el) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${ILLUS[name](p, t, el)}</svg>`;
}
module.exports = { frame, ILLUS };
if (require.main === module) {
  const [name, p = "0.5", t = "1", out = `${name}.svg`] = process.argv.slice(2);
  require("fs").writeFileSync(out, frame(name, +p, +t));
  console.log("wrote", out);
}
