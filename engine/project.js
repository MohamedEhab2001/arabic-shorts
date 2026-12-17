// Keep browser imports scoped to engine resources and the selected timeline.
const fs = require("node:fs");
const path = require("node:path");

function inside(root, file) {
  const rel = path.relative(root, file);
  return !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep);
}

function projectRoot(engine, value = process.env.SHORTS_PROJECT) {
  if (value === undefined) return engine;
  if (!path.isAbsolute(value)) throw Error("SHORTS_PROJECT needs an absolute path");
  const root = fs.realpathSync(value);
  const marker = path.join(root, "shorts-project.json");
  if (inside(root, engine) || inside(engine, root) || fs.realpathSync(marker) !== marker)
    throw Error("Invalid external project");
  const config = JSON.parse(fs.readFileSync(marker, "utf8"));
  if (config?.version !== 1 || Object.keys(config).length !== 1)
    throw Error("Unsupported project version");
  return root;
}

const shared = new Set(["styles", "engine", "sdk", "library", "assets", "node_modules"]);
function resources(engine, timeline) {
  const root = projectRoot(engine);
  const extensions = new Set((timeline.extensions || []).map(e => e.id));
  const media = new Set(Object.values(timeline.media || {}).map(asset => asset.path));
  return function resolve(url) {
    try {
      const name = decodeURIComponent(url.split("?")[0]).replace(/^\/+/, "");
      const parts = name.split("/");
      if (parts.some(p => !p || p === "." || p === ".." || /[\\:\0]/.test(p))) return null;
      const [group, id, folder] = parts;
      let base = engine;
      if (group === "extensions") {
        if (!extensions.has(id)) return null;
        base = root;
      } else if (group === "channels") {
        if (folder !== "media" || !media.has(name) || (timeline.channel && timeline.channel !== id)) return null;
        base = root;
      } else if (group === "assets" && id === "photos") {
        base = root;
      } else if (!shared.has(group)) return null;
      const file = path.join(base, ...parts);
      if (!inside(base, file) || fs.realpathSync(file) !== file || !fs.statSync(file).isFile()) return null;
      return file;
    } catch {
      return null;
    }
  };
}
module.exports = { resources };
