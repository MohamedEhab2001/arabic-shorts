import {transform} from "../../sdk/motion.mjs";
import {physics,preparePhysics} from "./physics.mjs";
import {prepareStages} from "./stage.mjs";
import {figure} from "./figure.mjs";
import {paper} from "./paper.mjs";
// Each mode draws into the same canvas. Identity is added once by engine/runtime.
import * as world from "../cartoon-world-3d/renderer.mjs";

function card(c,f) {
  c.fillStyle=f.theme.background||"#fff5df";
  c.fillRect(0,0,1080,1920);
  c.fillStyle=f.brand.accent||"#007567";
  c.fillRect(140,1100,800*f.progress,14);
  label(c,f.scene.headline,990,80,f.theme.ink||"#112737");
}

function label(c,text,y,size,color) {
  c.textAlign="center";
  c.textBaseline="middle";
  c.fillStyle=color;
  c.font="800 "+size+"px Cairo";
  c.fillText(text||"",540,y,890);
}

const modes=new Map([["card",card]]);
modes.set("actor",(c,f)=>f.drawActor(c,f));
modes.set("physics",physics);
modes.set("stage",(c,f)=>{f.drawStage(c,f);label(c,f.scene.headline,380,72,"#17364e");});
modes.set("figure",figure);
modes.set("paper",paper);
export async function setup(state) {
  if(state.timeline.scenes.some(s=>s.mode==="actor")){
    const actors=await import("./actor.mjs");
    await actors.prepareActors(state);
    state.drawActor=actors.drawActor;
  }
  const scenes=state.timeline.scenes.filter(s=>s.mode==="simulation");
  if(scenes.length){
    const module=await import("../simulation/renderer.mjs");
    const isolated={...state,timeline:{...state.timeline,scenes}};
    await module.setup(isolated);
    state.drawSimulation=frame=>module.renderFrame({...frame,simulations:isolated.simulations});
  }
  preparePhysics(state);
  prepareStages(state);
  state.stage.width=state.width;
  state.stage.height=state.height;
  await document.fonts.load("800 72px Cairo");
  await document.fonts.load("900 92px Alexandria");
  for(const scene of state.timeline.scenes) {
    if(scene.mode && scene.mode!=="simulation" && scene.mode!=="world" && !modes.has(scene.mode)) throw Error("Invalid mode "+scene.mode);
  }
  if(state.timeline.scenes.some(s=>s.mode==="world")) await world.setup(state);
}

export async function renderFrame(f) {
  if(f.scene.mode==="simulation") return f.drawSimulation(f);
  if(f.scene.mode==="world") return world.renderFrame(f);
  const c=f.stage.getContext("2d");
  c.save();
  try {
    // A transparent scene still needs a fresh target on every absolute seek.
    if(f.scene.mode==="actor" && f.scene.world3d?.transparent)c.clearRect(0,0,f.width,f.height);
    c.scale(f.width/1080,f.height/1920);
    modes.get(f.scene.mode||"card")(c,f);
    for(const el of f.scene.elements||[]) {
      if(el.type==="component") continue;
      if(el.type!=="custom") throw Error("Use component or custom layers");
      c.save();
      try {
        if (el.motion) transform(c, el.motion, f.seconds);
        await f.animations[el.name]({...f,ctx:c,props:el.props||{}}); }
      finally { c.restore(); }
    }
    f.drawComponents?.(c,f);
    if(f.brand.name) label(c,f.brand.name,160,46,f.theme.ink||"#142f38");
    const caption=f.scene.captions?.find(x=>x.start<=f.time && f.time<x.end);
    if(caption && !f.thumbnail && f.timeline.showCaptions!==false) {
      c.fillStyle="#102532ed";
      c.beginPath(); c.roundRect(70,1480,940,140,30); c.fill();
      label(c,caption.text,1550,54,"#ffffff");
    }
  } finally { c.restore(); }
}
export function dispose(state){state?.actorStage?.dispose()}
