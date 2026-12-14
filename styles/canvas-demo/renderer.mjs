// Minimal reference style. No map dependencies.
export async function setup({stage, width, height, theme}) {
  stage.width = width;
  stage.height = height;
  if (theme.font === "Alexandria") {
    await Promise.all([document.fonts.load("700 68px Alexandria"), document.fonts.load("700 68px Cairo")]);
  } else await document.fonts.load("68px Cairo");
}

export async function renderFrame(frame) {
  const {stage, width, height, theme, brand, scene, animations, progress, time, timeline} = frame;
  const ctx = stage.getContext("2d");
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = brand.accent || "#fff";
  ctx.textAlign = "center";
  ctx.font = theme.font === "Alexandria" ? "700 68px Alexandria" : "68px Cairo";
  ctx.fillText(brand.name, width / 2, height * .25, width * .88);
  for (const el of scene.elements) {
    if (el.type === "component") continue;
    if (el.type !== "custom") throw Error("Expected custom layer");
    ctx.save();
    await animations[el.name]({...frame, ctx, props: el.props || {}});
    ctx.restore();
  }
  frame.drawComponents?.(ctx, frame);
  ctx.fillRect(0, height - 18, width * progress, 18);
  const caption = scene.captions.find(c => c.start <= time && c.end > time);
  if (caption && timeline.showCaptions !== false) {
    if (theme.font === "Alexandria") ctx.font = "700 68px Cairo";
    ctx.fillStyle = "#fff";
    ctx.fillText(caption.text, width / 2, height * .75, width * .9);
  }
}

export function renderThumbnail(frame) {
  return renderFrame({...frame, progress: 1});
}
