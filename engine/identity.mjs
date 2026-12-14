import {portrait, explain} from "./presenter.mjs";

const slots = {left:[154,157], right:[914,157], center:[540,876],
  "mid-left":[162,877], "mid-right":[918,877]};
const ink = "#20192e";

async function loadArt([id, asset]) {
  const img = new Image();
  img.src = "/" + asset.path;
  await img.decode();
  if (!asset.color) return [id, img];
  // Brand SVGs are monochrome masks. Rasterize once at a high resolution.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 768;
  const ctx = mask.getContext("2d");
  ctx.drawImage(img,0,0,768,768);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = asset.color;
  ctx.fillRect(0,0,768,768);
  return [id, mask];
}

export async function prepareIdentity({timeline, width, height, brand, plugins}) {
  const identity = timeline.identity || {};
  const images = new Map(await Promise.all(Object.entries(timeline.media || {}).map(loadArt)));
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  layer.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none";
  document.body.append(layer);
  const ctx = layer.getContext("2d");
  const env = timeline.voice_env;
  function drawAsset(id,x,y,size) {
    const image = images.get(id);
    const flag = id.startsWith("flag:");
    if (id.startsWith("local:")) {
      const k = size/Math.max(image.width, image.height);
      ctx.drawImage(image,x-image.width*k/2,y-image.height*k/2,image.width*k,image.height*k);
      return;
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size/200,size/200);
    const h = flag ? 75 : 100;
    ctx.beginPath();
    ctx.roundRect(-100,-h,200,2*h,flag ? 17 : 49);
    ctx.lineWidth = 9;
    ctx.strokeStyle = ink;
    ctx.fillStyle = /^#(fff|fef|faf)/i.test(timeline.media[id].color || "") ? ink : "white";
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    if (flag) ctx.drawImage(image,-100,-75,200,150);
    else ctx.drawImage(image,-73,-73,146,146);
    ctx.restore();
  }
  return {
    draw({scene, time, seconds, thumbnail, progress, presenterPose, hasPresenter}) {
      ctx.clearRect(0,0,width,height);
      if (hasPresenter) {
        const look = {...identity.character, ...scene.character};
        const index = env ? Math.floor(time*env.rate) : 0;
        const mouth = env && {open:env.open[index], wide:env.wide[index]};
        const custom = plugins?.get(identity.presenter);
        if (custom) {
          const large = (presenterPose || scene.presenterPose) === "explain";
          ctx.save();
          ctx.translate(...(large ? [540,936] : slots.left));
          ctx.scale(large ? 3.3 : 1.08, large ? 3.3 : 1.08);
          custom(ctx, {time,seconds,progress,mouth,look,thumbnail,accent:brand.accent,ink:timeline.theme?.ink});
          ctx.restore();
        } else if (presenterPose === "explain") {
          explain(ctx, identity.presenter, brand.accent || "#ffd231", time, mouth, progress, look);
        } else {
          ctx.save();
          ctx.translate(...slots.left);
          const k = 1.08 + (look.motion==="still" ? 0 : .035*Math.sin(time*4));
          ctx.scale(k,k);
          portrait(ctx, identity.presenter, brand.accent || "#ffd231", time, mouth, look);
          ctx.restore();
        }
      }
      if (identity.logo) drawAsset(identity.logo,727,155,104);
      for (const m of scene.media || []) {
        const u = thumbnail ? 1 : Math.min(1,seconds/.25);
        const scale = 1+.45*(u-1)**3+.72*(u-1)**2;
        drawAsset(m.id,...slots[m.at],m.size*scale);
      }
    },
    dispose() { layer.remove(); }
  };
}
