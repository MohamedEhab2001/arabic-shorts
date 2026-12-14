// Render a standalone Arabic poster from episode artwork. Never changes the MP4.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

async function render(dir, output, lines, brand) {
  if (!Array.isArray(lines) || lines.length !== 2 ||
      lines.some(s => typeof s !== "string" || !s.trim() || s.includes("\n"))) {
    throw new Error("cover.lines needs two short, nonempty strings");
  }
  const base64 = file => fs.readFileSync(file).toString("base64");
  const art = base64(path.join(dir, "cover.webp"));
  const font = base64(path.join(__dirname, "../assets/fonts/Lalezar.ttf"));
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
    await page.setContent('<canvas width="1080" height="1920"></canvas>');
    const jpg = await page.evaluate(async ({ art, font, lines, brand }) => {
      const canvas = document.querySelector("canvas");
      const ctx = canvas.getContext("2d");
      const face = new FontFace("Headline", 'url(data:font/ttf;base64,' + font + ')');
      document.fonts.add(await face.load());
      const image = new Image();
      image.src = 'data:image/webp;base64,' + art;
      await image.decode();
      if (Math.abs(image.width / image.height - 9/16) > .01) throw Error("Expected 9:16 cover art");
      ctx.drawImage(image, 0, 0, image.width, 1, 0, 0, 1080, 135);
      ctx.drawImage(image, 0, 135, 1080, 1920);
      const fade = ctx.createLinearGradient(0, 455, 0, 945);
      fade.addColorStop(0, "#021027a8");
      fade.addColorStop(1, "#02102700");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 1080, 945);
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      function line(text, y, size, fill, stroke) {
        let metrics;
        do {
          ctx.font = size + "px Headline";
          metrics = ctx.measureText(text);
          if (metrics.width <= 915) break;
          if (--size < 105) throw Error("Shorten the cover headline");
        } while (true);
        const base = y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent)/2;
        ctx.strokeStyle = "#04152c";
        ctx.lineWidth = stroke;
        ctx.shadowColor = "#0009";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 9;
        ctx.strokeText(text, 540, base);
        ctx.shadowColor = "transparent";
        ctx.fillStyle = fill;
        ctx.fillText(text, 540, base);
      }
      line(brand.name, 303, 60, brand.label || "#ffcf67", 5);
      line(lines[0], 524, 178, "#fff6df", 21);
      line(lines[1], 717, 198, brand.accent || "#ffcd4b", 23);
      return canvas.toDataURL("image/jpeg", .95).split(",")[1];
    }, {art, font, lines, brand});
    fs.writeFileSync(output, Buffer.from(jpg, "base64"));
  } finally {
    await browser.close();
  }
}

const [dir, output, lines, brand] = process.argv.slice(2);
render(dir, output, JSON.parse(lines), JSON.parse(brand)).catch(error => { console.error(error); process.exitCode = 1; });
