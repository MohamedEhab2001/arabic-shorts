import {validate} from "./contract.mjs";
import {gradient,rect,text} from "./art.mjs";
import {range,ease} from "./math.mjs";
const factories=new Map([
  ["flight",()=>import("./flight.mjs")],
  ["orbit",()=>import("./planet.mjs")],
  ["flood",()=>import("./flood.mjs")]
]);
export async function setup(state){
  state.stage.width=state.width;state.stage.height=state.height;
  const instances=new Map();
  await Promise.all(["Alexandria","Cairo"].map(face=>document.fonts.load("800 76px "+face)));
  for(const scene of state.timeline.scenes){
    validate(scene,scene.end-scene.start);
    const spec=scene.simulation,load=factories.get(spec?.kind);
    if(!load)throw Error("Unknown simulation: "+scene.id);
    const {build}=await load();
    instances.set(scene,await build(spec,range(scene.end-scene.start,.01,3600)));
  }
  state.simulations=instances;
}
export async function renderFrame(f){
  const {scene,stage}=f,c=stage.getContext("2d");
  c.save();
  try{
    c.scale(f.width/1080,f.height/1920);
    f.simulations.get(scene)(c,f);
    for(const el of scene.elements||[]){
      if(el.type==="component")continue;
      if(el.type!=="custom")throw Error("Unsupported simulation overlay");
      c.save();
      try{await f.animations[el.name]({...f,ctx:c,props:el.props||{}})}finally{c.restore()}
    }
    f.drawComponents?.(c,f);
    const accent=f.brand.accent||"#ffd687";
    rect(c,0,0,1080,450,gradient(c,0,450,"#041023ea","#04102300"));
    rect(c,0,1430,1080,490,gradient(c,1430,1920,"#04102300","#041023f2","#041023"));
    text(c,scene.kicker||f.brand.name||"",540,168,37,accent,870,"Cairo");
    text(c,scene.headline||"",540,294,78,"#fff9ed",915);
    const message=scene.notes?.find(n=>n.start<=f.seconds&&f.seconds<n.end);
    if(message){
      const k=ease((f.seconds-message.start)/.23);
      text(c,message.title,540,1532+18*(1-k),60,accent,910);
      text(c,message.body||"",540,1627,45,"#f8faff",910,"Cairo");
    }
    const cap=scene.captions?.find(a=>a.start<=f.time&&f.time<a.end);
    if(cap&&!f.thumbnail&&f.timeline.showCaptions!==false)text(c,cap.text,540,1742,42,"#fff",860,"Cairo");
    rect(c,230,1834,620,5,"#ffffff33",3);
    rect(c,230,1834,620*f.progress,5,accent,3);
  }finally{c.restore()}
}
export const renderThumbnail=renderFrame;
