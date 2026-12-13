/* Character library. Each entry is a reusable person "type" for engine/characters.js.
   Name entries <role>_<period>. Add new ones here (or in an episode's "cast" block) instead of drawing people inside illus.js.
   Fields: skin, hair{style,color}, face{mustache,beard,brows,whiskers,glasses,lines}, head{wear,color,...},
           outfit{type,color,sleeves,belt,...}, legs{type,color}, feet{type,color}, build{w,h}, tags, note.
   palette/options fields let crowd() vary colours and headwear between copies.
   All characters are generic types. None is drawn as a likeness of a real person. */
(function (root) {
  const CAST = {
    // ---------------- Egypt, 1850s-1870s ----------------
    fellah_1859: {
      note: "Egyptian peasant labourer, canal digging (corvée). Rolled sleeves, barefoot.",
      tags: ["egypt", "1850s", "1860s", "worker", "crowd"],
      skin: "#a86b3c", hair: { style: "short", color: "#1d1712" }, face: { mustache: "thick", brows: "thick", options: [{ beard: null }, { beard: "short" }, { mustache: null }] },
      head: { wear: "turban", color: "#efe6d2", palette: ["#efe6d2", "#e5d6b5", "#f6f1e6", "#d9c9a6"], options: ["turban", "turban", "taqiyah"] },
      outfit: { type: "galabiya", color: "#5a7fa8", palette: ["#5a7fa8", "#8a6a4a", "#c9b48d", "#6b7f5a", "#7a5b8a", "#b9a585"], sleeves: "rolled", length: 120, belt: "#5a3a24" },
      legs: { type: "bare" }, feet: { type: "bare" },
    },
    fellaha_1859: {
      note: "Egyptian village woman, long dress and black head cover.",
      tags: ["egypt", "1850s", "1860s", "woman", "crowd"],
      skin: "#b07a4f", hair: { style: "short", color: "#1d1712" }, face: {},
      head: { wear: "scarf", color: "#2a2230", palette: ["#2a2230", "#3a2c3e", "#25303a"] },
      outfit: { type: "galabiya", color: "#2a2230", palette: ["#2a2230", "#4a2c4e", "#2f3a52"], sleeves: "wide" },
      legs: { type: "bare" }, feet: { type: "bare" },
    },
    foreman_1859: {
      note: "Egyptian overseer with tarboosh and stick.",
      tags: ["egypt", "1860s", "official"],
      skin: "#a86b3c", hair: { style: "short", color: "#1d1712" }, face: { mustache: "thick", beard: "short", brows: "thick" },
      head: { wear: "tarboosh", color: "#b8322a" },
      outfit: { type: "galabiya", color: "#2f3a52", sleeves: "wide", belt: "#c9a24a" },
      legs: { type: "bare" }, feet: { type: "shoes", color: "#6b3a1c" },
    },
    engineer_europe_1859: {
      note: "European canal engineer of the period: frock coat, pith helmet, side whiskers. Generic, not a portrait.",
      tags: ["europe", "1850s", "1860s", "engineer"],
      skin: "#e8bb94", hair: { style: "side_part", color: "#c9c2b4" }, face: { mustache: "handlebar", whiskers: true, color: "#d8d2c4", lines: true },
      head: { wear: "pith_helmet", color: "#efe3c4" },
      outfit: { type: "frock_coat", color: "#2b2f45", shirt: "#f7f3ea", cravat: "#1c1424", vest: "#8a6a3a" },
      legs: { type: "trousers", color: "#a89a80" }, feet: { type: "boots", color: "#2a1a10" },
    },
    dignitary_europe_1869: {
      note: "European guest at the 1869 opening: top hat, frock coat.",
      tags: ["europe", "1860s", "1870s", "crowd", "official"],
      skin: "#e8bb94", hair: { style: "short", color: "#3a2a1c" }, face: { options: [{ mustache: "handlebar" }, { whiskers: true }, { mustache: "thick", beard: "full" }] },
      head: { wear: "top_hat", color: "#1c1c24", options: ["top_hat", "top_hat", "bowler"] },
      outfit: { type: "frock_coat", color: "#1f2333", palette: ["#1f2333", "#2b2f45", "#3a2c2c"], shirt: "#f7f3ea", cravat: "#1c1424" },
      legs: { type: "trousers", color: "#3a3a44" }, feet: { type: "shoes", color: "#141018" },
    },
    effendi_1869: {
      note: "Egyptian townsman/official: tarboosh with a dark stambouli coat.",
      tags: ["egypt", "1860s", "1870s", "crowd", "official"],
      skin: "#c68642", hair: { style: "short", color: "#1d1712" }, face: { mustache: "thick", options: [{ beard: "short" }, { beard: null }] },
      head: { wear: "tarboosh", color: "#b8322a" },
      outfit: { type: "stambouli", color: "#1f2333", palette: ["#1f2333", "#26324a", "#2f2a26"], trim: "#c9a24a" },
      legs: { type: "trousers", color: "#2a2a34" }, feet: { type: "shoes", color: "#141018" },
    },
    khedive_1870s: {
      note: "A khedive-style ruler: tarboosh, gold-trimmed stambouli, sash and star. Generic ruler type, no portrait.",
      tags: ["egypt", "1860s", "1870s", "ruler"],
      skin: "#c98a5a", hair: { style: "short", color: "#2a2018" }, face: { beard: "short", mustache: "thick", color: "#2a2018" }, build: { w: 1.12 },
      head: { wear: "tarboosh", color: "#a82a24" },
      outfit: { type: "stambouli", color: "#1b2740", trim: "#d4af37", sash: "#2e7d4f", medal: "#e9c44a" },
      legs: { type: "trousers", color: "#1b2030" }, feet: { type: "shoes", color: "#141018" },
    },
    british_official_1875: {
      note: "British official/financier of the 1870s: top hat, grey frock coat, side whiskers.",
      tags: ["britain", "1870s", "1880s", "official"],
      skin: "#f0c8a4", hair: { style: "side_part", color: "#6b4a2a" }, face: { whiskers: true, mustache: "thick", color: "#6b4a2a" },
      head: { wear: "top_hat", color: "#18181f", band: "#3a3a44" },
      outfit: { type: "frock_coat", color: "#4a4d58", shirt: "#f7f3ea", cravat: "#5a1a2a", vest: "#2a2d38" },
      legs: { type: "trousers", color: "#6a6d78" }, feet: { type: "shoes", color: "#141018" },
    },
    soldier_britain_1882: {
      note: "British infantry of the 1880s (red coat, white helmet).",
      tags: ["britain", "1880s", "military"],
      skin: "#f0c8a4", hair: { style: "short", color: "#6b4a2a" }, face: { mustache: "thick", color: "#6b4a2a" },
      head: { wear: "pith_helmet", color: "#f4f1ea" },
      outfit: { type: "uniform", color: "#b8322a", shirt: "#b8322a", cuff: "#1f2a52" },
      legs: { type: "trousers", color: "#1f2a52" }, feet: { type: "boots", color: "#141018" },
    },
    sailor_1869: {
      note: "Ship's sailor, striped shirt and cap.",
      tags: ["1860s", "1870s", "sailor", "crowd"],
      skin: "#d29a64", hair: { style: "short", color: "#3a2a1c" }, face: { options: [{ beard: "full" }, { mustache: "thick" }] },
      head: { wear: "cap", color: "#1f2a52" },
      outfit: { type: "shirt", color: "#e9e4d8", palette: ["#e9e4d8", "#dfe7f0"] },
      legs: { type: "trousers", color: "#2b3a5c" }, feet: { type: "shoes", color: "#141018" },
    },

    // ---------------- Egypt, 1950s ----------------
    speaker_1956: {
      note: "A 1950s Egyptian leader-type giving a speech: dark suit, short hair, moustache. Generic, not a portrait.",
      tags: ["egypt", "1950s", "leader", "speaker"],
      skin: "#b07a4f", hair: { style: "side_part", color: "#1d1712" }, face: { mustache: "thick", brows: "thick" }, build: { w: 1.08 },
      head: { wear: "none" },
      outfit: { type: "suit", color: "#262a36", shirt: "#f4f1ea", tie: "#3a2c2c" },
      legs: { type: "trousers", color: "#262a36" }, feet: { type: "shoes", color: "#141018" },
    },
    man_suit_1956: {
      note: "1950s city man in a suit.",
      tags: ["egypt", "1950s", "crowd"],
      skin: "#b07a4f", hair: { style: "side_part", color: "#1d1712" }, face: { options: [{ mustache: "thick" }, {}, { mustache: "thick", glasses: true }] },
      head: { wear: "none", options: ["none", "none", "none", "tarboosh"] , color: "#b8322a"},
      outfit: { type: "suit", color: "#3a3f52", palette: ["#3a3f52", "#5a4a3a", "#6b6f7a", "#2f3a2f"], shirt: "#f4f1ea", tie: "#7a2a2a" },
      legs: { type: "trousers", color: "#3a3f52" }, feet: { type: "shoes", color: "#141018" },
    },
    man_galabiya_1956: {
      note: "1950s Egyptian man in galabiya.",
      tags: ["egypt", "1950s", "crowd"],
      skin: "#a86b3c", hair: { style: "short", color: "#1d1712" }, face: { options: [{ mustache: "thick" }, { mustache: "thick", beard: "short" }, {}] },
      head: { wear: "taqiyah", color: "#f4f1ea", options: ["taqiyah", "turban", "none"] },
      outfit: { type: "galabiya", color: "#8a7a62", palette: ["#8a7a62", "#4a5a7a", "#d8ccb0", "#5a4a3a", "#7a8a8a"], sleeves: "wide" },
      legs: { type: "bare" }, feet: { type: "shoes", color: "#3a2618" },
    },
    student_1956: {
      note: "1950s student/young worker, shirt and trousers.",
      tags: ["egypt", "1950s", "crowd"],
      skin: "#c68642", hair: { style: "curly", color: "#1d1712" }, face: {},
      head: { wear: "none" },
      outfit: { type: "shirt", color: "#f0ece0", palette: ["#f0ece0", "#cfe0ee", "#e8d8b8"] },
      legs: { type: "trousers", color: "#4a4a5a" }, feet: { type: "shoes", color: "#141018" },
    },
    woman_dress_1956: {
      note: "1950s city woman, belted dress.",
      tags: ["egypt", "1950s", "crowd", "woman"],
      skin: "#c68642", hair: { style: "curly", color: "#1d1712" }, face: {},
      head: { wear: "none", options: ["none", "none", "scarf"], palette: ["#e9e4d8", "#c94a4a", "#3a5a8a"], color: "#e9e4d8" },
      outfit: { type: "dress", color: "#c94a4a", palette: ["#c94a4a", "#3a6a9a", "#e0b040", "#5a8a5a", "#8a4a7a"] },
      legs: { type: "bare" }, feet: { type: "shoes", color: "#3a1a1a" },
    },
    woman_milaya_1956: {
      note: "Egyptian woman in black milaya wrap.",
      tags: ["egypt", "1950s", "1860s", "crowd", "woman"],
      skin: "#b07a4f", hair: { style: "short", color: "#1d1712" }, face: {},
      head: { wear: "milaya", color: "#1e1a24" },
      outfit: { type: "milaya", color: "#1e1a24", sleeves: "wide" },
      legs: { type: "bare" }, feet: { type: "shoes", color: "#1a1a1a" },
    },

    // ---------------- North Africa and al-Andalus, 711 ----------------
    commander_711: {
      note: "Umayyad-era commander from North Africa (the 711 crossing): white turban with a tail, long robe, gold belt. A generic type, not a portrait.",
      tags: ["north_africa", "andalus", "700s", "military", "leader"],
      skin: "#b07a4f", hair: { style: "short", color: "#1d1712" }, face: { beard: "full", mustache: "thick", brows: "thick" },
      head: { wear: "turban", color: "#f4efe2", tail: true },
      outfit: { type: "galabiya", color: "#e9e1cf", sleeves: "wide", belt: "#c9a24a" },
      legs: { type: "trousers", color: "#6b5a44" }, feet: { type: "boots", color: "#5a3a1a" },
    },
    soldier_711: {
      note: "Foot soldier of the 711 crossing, mostly Berber troops: conical iron helmet with a cloth wrap, knee-length tunic, belt.",
      tags: ["north_africa", "andalus", "700s", "military", "crowd"],
      skin: "#a86b3c", hair: { style: "short", color: "#1d1712" }, face: { mustache: "thick", brows: "thick", options: [{ beard: "short" }, { beard: "full" }, { beard: null }] },
      head: { wear: "helmet", color: "#8d969e", wrap: "#e9dcc0", palette: ["#8d969e", "#7d868e", "#9aa2a9"] },
      outfit: { type: "galabiya", color: "#8a6a4a", palette: ["#8a6a4a", "#6b5a44", "#a8875a", "#7a5b3a", "#5f6b5a"], sleeves: "long", length: 96, belt: "#3a2410" },
      legs: { type: "trousers", color: "#4a3c2e" }, feet: { type: "shoes", color: "#3a2410" },
    },
    // ---------------- 1960s-1970s ----------------
    engineer_europe_1960s: {
      note: "European civil engineer/scientist of the 1960s: suit with loosened tie, glasses, receding grey hair. A generic type, not a portrait of anyone.",
      tags: ["europe", "1960s", "1970s", "engineer", "scientist"],
      skin: "#ecc19c", hair: { style: "side_part", color: "#9a958c" }, face: { glasses: true, lines: true, brows: "thick", color: "#7a756c" },
      head: { wear: "none" },
      outfit: { type: "suit", color: "#4a5262", shirt: "#f4f1ea", tie: "#2f4f8a" },
      legs: { type: "trousers", color: "#4a5262" }, feet: { type: "shoes", color: "#2a1a10" },
    },
    // ---------------- 1930s desert exploration ----------------
    explorer_europe_1930s: {
      note: "European desert explorer of the 1930s: khaki shirt with rolled sleeves, sun helmet, trousers and boots, neat moustache. A generic type, not a portrait of anyone.",
      tags: ["europe", "1930s", "explorer", "desert"],
      skin: "#e2b08a", hair: { style: "side_part", color: "#4a3420" }, face: { mustache: "thick", brows: "thick", color: "#4a3420" },
      head: { wear: "pith_helmet", color: "#d9c79a" },
      outfit: { type: "shirt", color: "#b9a476", sleeves: "rolled" },
      legs: { type: "trousers", color: "#7a6a4a" }, feet: { type: "boots", color: "#4a2e16" },
    },
    // ---------------- 1659: Peace of the Pyrenees ----------------
    diplomat_spain_1659: {
      note: "Spanish envoy of the 1650s: black coat, white collar, wide-brimmed hat, moustache and small beard. A generic type, not a portrait.",
      tags: ["spain", "1650s", "diplomat", "official"],
      skin: "#e2b08a", hair: { style: "side_part", color: "#2a1a10" }, face: { mustache: "handlebar", beard: "short", color: "#2a1a10" },
      head: { wear: "cavalier", color: "#1c1820", plume: "#2a2430", band: "#4a4450" },
      outfit: { type: "frock_coat", color: "#1f1c24", shirt: "#f7f3ea", cravat: "#f7f3ea", vest: "#3a3440" },
      legs: { type: "trousers", color: "#1f1c24" }, feet: { type: "shoes", color: "#141018" },
    },
    diplomat_france_1659: {
      note: "French envoy of the 1650s: long curled wig, red coat with gold trim, lace cravat, plumed hat. A generic type, not a portrait.",
      tags: ["france", "1650s", "diplomat", "official"],
      skin: "#f0c8a4", hair: { style: "long", color: "#5a3a1c" }, face: { mustache: "thick", color: "#5a3a1c" },
      head: { wear: "cavalier", color: "#2f2a3a", plume: "#f4efe2", band: "#c9a24a" },
      outfit: { type: "frock_coat", color: "#9a2a2a", shirt: "#f7f3ea", cravat: "#f7f3ea", vest: "#c9a24a" },
      legs: { type: "trousers", color: "#3a2a2a" }, feet: { type: "shoes", color: "#141018" },
    },
    // ---------------- Socotra, Bengal (present day) ----------------
    socotri_man: {
      note: "Man of Socotra, present day: patterned head cloth, plain shirt, dark wrap; a generic type, not a portrait.",
      tags: ["yemen", "socotra", "present", "local"],
      skin: "#a86a40", hair: { style: "short", color: "#1a1410" }, face: { mustache: "thick", beard: "short", color: "#1a1410" },
      head: { wear: "turban", color: "#b84a3a" },
      outfit: { type: "shirt", color: "#e8e2d2" },
      legs: { type: "trousers", color: "#3a4a5a" }, feet: { type: "bare" },
    },
    farmer_bengal: {
      note: "Farmer of the Bengal plain, present day: checked lungi-coloured wrap, vest shirt, towel on the head; generic type.",
      tags: ["bangladesh", "india", "bengal", "present", "farmer"],
      skin: "#8a5a36", hair: { style: "short", color: "#16110c" }, face: { mustache: "thick", color: "#16110c" },
      head: { wear: "taqiyah", color: "#e9e4d6" },
      outfit: { type: "shirt", color: "#f1ede2", sleeves: "rolled" },
      legs: { type: "trousers", color: "#2f6e5a" }, feet: { type: "bare" },
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CAST; else root.CAST = CAST;
})(typeof window !== "undefined" ? window : globalThis);
