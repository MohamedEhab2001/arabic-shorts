import {setup as init, renderFrame as decorate} from "../../styles/clean-illustration/renderer.mjs";

// Times are scene seconds. All gestures use the same normalized source coordinates.
const clamp = (n, max = 1) => Math.min(max, Math.max(0, n));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const unit = x => Number.isFinite(x) && x >= 0 && x <= 1;
const pair = p => Array.isArray(p) && p.length === 2 && p.every(unit);
const sample = {
  device: "laptop", guide: true,
  targets: {title:[.5,.31], caret:[.73,.31], save:[.5,.68], tip:[.73,.68]},
  controls: [
    {at:"title", text:"صفحة الكورس", typeFor:.48},
    {at:"save", text:"حفظ التعديلات", after:"تم الحفظ ✓", trigger:"tip", button:true}
  ],
  steps: [{at:0, target:"caret"}, {at:.85, target:"tip", zoom:1.19, click:true}]
};

export function validate(d) {
  if (!d || !["phone","laptop","browser"].includes(d.device) ||
      !Array.isArray(d.steps) || !d.steps.length || d.steps[0].at !== 0)
    throw Error("Choose a device and start steps at zero");
  if (d.clip !== undefined && (typeof d.clip !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(d.clip)))
    throw Error("Invalid local clip id");
  for (const [i,s] of d.steps.entries()) {
    if ((s.drag && !d.steps[i+1]) || !Number.isFinite(s.at) || (i && s.at <= d.steps[i-1].at) ||
        !pair(d.targets?.[s.target]) || !Number.isFinite(s.zoom ?? 1) ||
        (s.zoom ?? 1)<1 || s.zoom>4) throw Error("Invalid step or target " + i);
  }
  for (const c of d.controls ?? []) {
    if ((c.trigger && !pair(d.targets[c.trigger])) || !pair(d.targets[c.at]) || typeof c.text !== "string" ||
        !Number.isFinite(c.typeFor ?? 0) || c.typeFor < 0 ||
        !Number.isFinite(c.start ?? 0) || c.start < 0) throw Error("Invalid control");
  }
  if (!Number.isFinite(d.offset ?? 0) || d.offset < 0 ||
      !Number.isFinite(d.speed ?? 1) || (d.speed ?? 1)<=0) throw Error("Invalid clip timing");
}

export function motion(d, seconds) {
  const i = Math.max(0, d.steps.findLastIndex(s => s.at <= seconds));
  const a = d.steps[i], b = d.steps[i+1] ?? a;
  const dt = b.at - a.at;
  const u = dt ? ease(1 - (b.at - seconds) / Math.min(.55, dt)) : 0;
  const mix = (x,y) => x + (y-x)*u;
  const [x,y] = d.targets[a.target].map((v,j) => mix(v,d.targets[b.target][j]));
  const zoom = mix(a.zoom ?? 1, b.zoom ?? 1);
  const axis = v => clamp(v*zoom-.5, zoom-1);
  const dx = axis(x), dy = axis(y);
  return {index:i, source:[x,y], zoom, dx, dy, x:x*zoom-dx, y:y*zoom-dy,
    pulse:a.click ? clamp((seconds-a.at)/.36) : 1, drag:!!a.drag && u>0};
}

export async function setup(state) {
  await init(state);
  state.clips = new Map();
  for (const scene of state.timeline.scenes) {
    if (!scene.id && !scene.demo && !scene.elements?.length) scene.demo = sample; // CLI preview
    if (!scene.demo) continue;
    validate(scene.demo);
    const id = scene.demo.clip;
    if (!id || state.clips.has(id)) continue;
    const url = "/cache/product-demo/"+id+"/";
    const response = await fetch(url+"clip.json");
    if (!response.ok) throw Error("Import missing clip: "+id);
    const {count,fps} = await response.json();
    if (!Number.isInteger(count) || count<1 || !Number.isInteger(fps) || fps<1)
      throw Error("Invalid clip manifest: "+id);
    state.clips.set(id,{url,count,fps});
  }
}

async function imageAt(clip, d, seconds) {
  const t = (d.offset ?? 0) + seconds*(d.speed ?? 1);
  const index = clamp(Math.floor(t*clip.fps), clip.count-1);
  if (clip.index !== index) {
    const image = new Image();
    image.src = clip.url+String(index).padStart(5,"0")+".jpg";
    await image.decode();
    Object.assign(clip,{index,image});
  }
  return clip.image;
}

function box(c,x,y,w,h,r,color) {
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fillStyle=color;
  c.fill();
}

function device(c,kind,ink) {
  const phone = kind==="phone", laptop = kind==="laptop";
  const w = phone ? 442 : 866, h = phone ? 824 : 518;
  const x = 540-w/2, y = 941-h/2;
  c.shadowColor="#17244336";
  c.shadowBlur=50;
  c.shadowOffsetY=24;
  box(c,x-17,y-20,w+34,h+40,phone?60:30,ink);
  c.shadowColor="transparent";
  if (laptop) box(c,x-63,y+h+11,w+126,26,13,"#8794B2");
  if (phone) box(c,x+w/2-34,y+h+6,68,5,3,"white");
  if (kind==="browser") {
    box(c,x-17,y-55,w+34,70,25,ink);
    ["#ff887d","#ffd675","#4bd2aa"].forEach((k,i)=>box(c,x+10+i*25,y-34,14,14,7,k));
  }
  box(c,x,y,w,h,phone?43:14,"white");
  c.clip();
  return {x,y,w,h};
}

// Reconstruct the last drop on every seek, including backwards jumps.
export function position(d,item,m) {
  let id=item.at;
  if (item.draggable) {
    for (let i=0; i<=m.index; i++) {
      const step=d.steps[i];
      if (!step.drag || step.target!==id) continue;
      if (i===m.index) return m.source;
      id=d.steps[i+1].target;
    }
  }
  return d.targets[id];
}

function controls(c,d,t,w,h,accent,ink,m) {
  for (const item of d.controls ?? []) {
    const age=t-(item.start ?? 0);
    if (age<0) continue;
    const [u,v]=position(d,item,m), x=u*w, y=v*h;
    const clicked=d.steps.some(s=>s.target===(item.trigger ?? item.at) && s.click && s.at<=t);
    const text=clicked && item.after ? item.after : item.text;
    const size=Math.min(42,w*.079);
    const bw=w*.68, bh=size*2.2;
    c.save();
    c.translate(x,y+12*(1-ease(age/.22)));
    box(c,-bw/2,-bh/2,bw,bh,18,item.button?(clicked?"#087D69":accent):"#EDF1FA");
    c.fillStyle=item.button?"white":ink;
    c.font="bold "+size+"px Cairo";
    c.textAlign="center";
    c.textBaseline="middle";
    c.fillText(Array.from(text).slice(0, item.typeFor ?
      Math.floor(Array.from(text).length*clamp(age/item.typeFor)) : undefined).join(""),0,-4,bw-30);
    c.restore();
  }
}

function pointer(c,p,m,accent) {
  c.save();
  c.translate(p.x,p.y);
  if (m.pulse<1) {
    c.globalAlpha=1-m.pulse;
    c.beginPath();
    c.arc(0,0,20+55*m.pulse,0,Math.PI*2);
    c.strokeStyle=accent;
    c.lineWidth=9;
    c.stroke();
    c.globalAlpha=1;
  }
  const shape=new Path2D("M0 0 L8 57 L21 43 L34 69 L46 62 L32 38 L53 35 Z");
  const size=m.drag ? .75 : .88+.12*ease(m.pulse*3);
  c.scale(size,size);
  c.lineJoin="round";
  c.strokeStyle="white";
  c.lineWidth=7;
  c.stroke(shape);
  c.fillStyle=m.drag?accent:"#14213E";
  c.fill(shape);
  c.restore();
}

// A compact built-in guide. The pointer beam follows the projected UI target.
function guide(c,target,accent,ink) {
  const angle=Math.atan2(target.y,target.x);
  const x=Math.cos(angle), y=Math.sin(angle);
  c.save();
  c.rotate(angle);
  const length=Math.hypot(target.x,target.y);
  c.setLineDash([6,7]);
  c.strokeStyle=accent;
  c.lineWidth=2;
  c.beginPath();
  c.moveTo(95,0);
  c.lineTo(Math.max(95,length-16),0);
  c.stroke();
  c.setLineDash([]);
  box(c,35,-10,60,20,10,ink);
  box(c,76,-15,29,30,12,accent);
  c.restore();
  box(c,-72,-60,144,120,43,accent);
  box(c,-58,-42,116,78,31,ink);
  for (const side of [-24,24]) box(c,side-8+6*x,-15+6*y,16,28,8,"white");
}

function point(frame,c,d,p) {
  const {hasPresenter,plugins,timeline,brand,theme,seconds,time,progress,thumbnail}=frame;
  const custom=hasPresenter && plugins.get(timeline.identity.presenter);
  if (!custom && !d.guide) return;
  const target={x:(p.x-179)/1.25,y:(p.y-1335)/1.25};
  c.save();
  c.translate(179,1335);
  c.scale(1.25,1.25);
  if (custom) {
    const env=timeline.voice_env, i=env && Math.floor(time*env.rate);
    const mouth=env && {open:env.open[i]??0,wide:env.wide[i]??0};
    custom(c,{time,seconds,progress,thumbnail,mouth,target,accent:brand.accent,ink:theme.ink,
      look:{...timeline.identity.character,...frame.scene.character}});
    frame.hasPresenter=false; // the identity overlay still owns the logo and media
  } else guide(c,target,brand.accent,theme.ink);
  c.restore();
}

export async function renderFrame(frame) {
  const {scene,theme,brand,seconds,clips}=frame;
  const d=scene.demo;
  if (!d) return decorate(frame);
  const m=motion(d,seconds);
  const image=d.clip && await imageAt(clips.get(d.clip),d,seconds);
  const c=frame.stage.getContext("2d");
  // Reuse the standard title, word captions and font setup.
  await decorate({...frame,scene:{...scene,elements:[]},drawComponents:null});
  c.save();
  const screen=device(c,d.device,theme.ink);
  if (image) {
    const k=Math.min(screen.w/image.width,screen.h/image.height);
    screen.x+=(screen.w-k*image.width)/2;
    screen.y+=(screen.h-k*image.height)/2;
    screen.w=k*image.width;
    screen.h=k*image.height;
    c.beginPath();
    c.rect(screen.x,screen.y,screen.w,screen.h);
    c.clip();
  }
  const {x,y,w,h}=screen;
  const p={x:x+w*m.x,y:y+h*m.y};
  c.translate(x-w*m.dx,y-h*m.dy);
  c.scale(m.zoom,m.zoom);
  if (image) c.drawImage(image,0,0,w,h);
  controls(c,d,seconds,w,h,brand.accent,theme.ink,m);
  c.restore();
  point(frame,c,d,p);
  if (d.cursor!==false) pointer(c,p,m,brand.accent);
  for (const el of scene.elements) {
    if (el.type==="component") continue;
    if (el.type!=="custom") throw Error("Use component or custom layers for demos");
    c.save();
    try { await frame.animations[el.name]({...frame,ctx:c,target:p,props:el.props}); }
    finally { c.restore(); }
  }
  frame.drawComponents?.(c,frame);
}
