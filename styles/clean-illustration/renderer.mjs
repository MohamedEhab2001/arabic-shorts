// Keep the header clear of the presenter and media slots in engine/identity.mjs.
export async function setup({stage,width,height,theme,brand}) {
  stage.width=width;
  stage.height=height;
  const style=document.querySelector("footer").style;
  style.setProperty("--ink",theme.ink);
  style.setProperty("--paper",theme.background);
  style.setProperty("--accent",brand.accent);
  await Promise.all(["Alexandria","Cairo"].map(face=>document.fonts.load("700 70px "+face)));
}

export async function renderFrame(frame) {
  const {stage,width,height,scene,theme,brand,animations,timeline,time,thumbnail}=frame;
  const ctx=stage.getContext("2d");
  ctx.fillStyle=theme.background;
  ctx.fillRect(0,0,width,height);
  ctx.fillStyle=theme.ink;
  ctx.direction="rtl";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.font="700 54px "+theme.font;
  ctx.fillText(brand.name,timeline.identity?.logo ? 506 : 540,160,284);
  ctx.fillStyle=brand.accent;
  ctx.fillRect(498,234,84,9);
  if(scene.headline){
    ctx.fillStyle=theme.ink;
    ctx.font="700 96px "+theme.font;
    ctx.fillText(scene.headline,540,416,916);
  }
  for(const el of scene.elements){
    if(el.type==="component") continue;
    if(el.type!=="custom") throw Error("Use a component or custom illustration");
    ctx.save();
    try{await animations[el.name]({...frame,ctx,props:el.props});}
    finally{ctx.restore();}
  }
  frame.drawComponents?.(ctx,frame);
  const footer=document.querySelector("footer");
  const cap=scene.captions.find(c=>time>=c.start && time<c.end);
  footer.innerHTML=cap && !thumbnail && timeline.showCaptions!==false ? "<span>"+cap.html+"</span>" : "";
  for(const word of footer.querySelectorAll("i")) word.classList.toggle("on",time>=+word.dataset.a && time<+word.dataset.b);
}
