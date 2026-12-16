import * as THREE from "three";
import {sample} from "../../sdk/motion.mjs";
import {surface} from "../cartoon-world-3d/space.mjs";
import {shadow} from "../cartoon-world-3d/kitchen.mjs";

function bounded(value, limit) {
  if (!Number.isFinite(value) || Math.abs(value)>limit) throw Error("Stage coordinate outside safe bounds");
  return value;
}

function track(value, limit) {
  if (!Array.isArray(value)) {
    const fixed=bounded(value??0,limit);
    return ()=>fixed;
  }
  sample(value,0);
  for (const [t,v] of value) {
    if (t<0) throw Error("Negative stage time");
    bounded(v,limit);
  }
  return time=>sample(value,time);
}

function vector(values=[],limit) {
  if (!Array.isArray(values)||values.length>3) throw Error("Expected XYZ");
  const axes=[0,1,2].map(i=>track(values[i],limit));
  return (target,time)=>target.set(...axes.map(fn=>fn(time)));
}

const shapes=new Map([
  ["box",()=>new THREE.BoxGeometry(2,2,2)],
  ["ball",()=>new THREE.SphereGeometry(1,40,24)],
  ["ring",()=>new THREE.TorusGeometry(.82,.18,16,64)],
  ["cylinder",()=>new THREE.CylinderGeometry(1,1,2,48)],
  ["cone",()=>new THREE.ConeGeometry(1,2,48)]
]);

export function rig(spec) {
  if (!Array.isArray(spec.objects)||!spec.objects.length||spec.objects.length>32)
    throw Error("Expected 1–32 stage objects");
  const root=new THREE.Group(), nodes=new Map(), updates=[];
  const camera=new THREE.PerspectiveCamera(38,9/16,10,8000);
  const pan=track(spec.camera?.pan,600), tilt=track(spec.camera?.height,600), zoom=track(spec.camera?.dolly,500);
  for (const obj of spec.objects) {
    const factory=shapes.get(obj.shape);
    if (!factory||typeof obj.id!=="string"||!obj.id||nodes.has(obj.id)) throw Error("Invalid stage object");
    const parent=obj.parent===undefined?root:nodes.get(obj.parent)?.pivot;
    if (!parent) throw Error("Parents must precede children");
    const pivot=new THREE.Group(), mesh=new THREE.Mesh(factory());
    const size=obj.size??[100,100,100];
    if (!Array.isArray(size)||size.length!==3||!size.every(s=>bounded(s,480)>0)) throw Error("Invalid size");
    mesh.scale.set(...size);
    if (!/^#[0-9a-f]{6}$/i.test(obj.color??"#008e91")) throw Error("Expected hex tint");
    mesh.tint=obj.metal?-1:parseInt((obj.color??"#008e91").slice(1),16);
    pivot.add(mesh);
    parent.add(pivot);
    nodes.set(obj.id,{pivot,mesh});
    const position=vector(obj.position,850),rotation=vector(obj.rotation,100);
    updates.push(time=>{position(pivot.position,time);rotation(pivot.rotation,time);});
  }
  function seek(time) {
    for (const update of updates) update(time);
    root.updateMatrixWorld(true);
    camera.position.set(pan(time),tilt(time),3000-zoom(time));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld(true);
    for (const {mesh} of nodes.values()) {
      const center=new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (-center.z<900||-center.z>7000) throw Error("Mesh crosses stage depth limits");
    }
  }
  return {root,camera,nodes,seek};
}

export function prepareStages(state) {
  const stages=new Map();
  for (const s of state.timeline.scenes) if (s.mode==="stage") stages.set(s,rig(s.stage));
  if (!stages.size) return;
  const draw=surface((w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h}));
  state.drawStage=(c,f)=>{
    const {root,camera,nodes,seek}=stages.get(f.scene);
    seek(f.seconds);
    const bg=c.createLinearGradient(0,0,0,1920);
    bg.addColorStop(0,"#ebf6ff"); bg.addColorStop(.66,"#badad9"); bg.addColorStop(1,"#fbf2df");
    c.fillStyle=bg;c.fillRect(0,0,1080,1920);
    const floor=f.scene.stage.floor??-390;
    bounded(floor,700);
    for (const {mesh} of nodes.values()) {
      const p=new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
      const gap=Math.max(0,p.y-floor-mesh.scale.y);
      p.x+=gap*.24; p.y=floor; p.project(camera);
      shadow(c,540*(1+p.x),960*(1-p.y),mesh.scale.x*1.65+gap*.18,32+gap*.06,.65/(1+gap/250));
    }
    draw(c,root,camera);
  };
}
