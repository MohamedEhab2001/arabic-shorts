import * as T from "three";
import {buildCity} from "./world.mjs";

const $=selector=>document.querySelector(selector);
let renderer, world, camera, update;
const views={
  reveal:[0,0,10.6],
  ask:[.68,-.25,7.8],
  reply:[-.51,.19,8.2],
  offer:[.12,-.18,8.46],
  charge:[-.72,.13,8.25],
  delivery:[.61,-.33,7.85],
  end:[0,.12,10.5]
};
export async function setup({stage,brand,timeline,width,height}){
  renderer=new T.WebGLRenderer({canvas:stage,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height,false);
  world=new T.Scene();
  camera=new T.OrthographicCamera(-5,5,8.89,-8.89,.1,90);
  world.add(new T.HemisphereLight(0xfff8e8,0xf8b07a,1.38));
  const sun=new T.DirectionalLight(0xffebd1,2.18);
  sun.position.set(-5,8,5);
  world.add(sun);
  const rim=new T.DirectionalLight(0x60fff0,2.2);
  rim.position.set(4,5,-4);
  world.add(rim);
  update=buildCity(world);
  document.body.style.setProperty("--mint",brand.accent);
  $("header").textContent=brand.name;
  for(const s of timeline.scenes){
    if(!Object.hasOwn(views,s.shot)) throw Error("Missing pocket-city shot");
    $("#foot").append(document.createElement("span"));
  }
  await Promise.all([document.fonts.load("108px Title"),document.fonts.load("800 57px Cairo")]);
}

export function renderFrame(frame){
  const {time,scene,progress:p,timeline,brand}=frame;
  const [x,angle,width]=views[scene.shot];
  const badge=scene.badge || "";
  const intro=scene.shot==="reveal";
  const yaw=angle+.19*(p-.5);
  const pitch=intro ? .30+1.13*(1-Math.min(1,p*2))**3 : .22+.08*p;
  const target=new T.Vector3(x,intro?1.63*Math.min(1,p*2.6):1.95,0);
  camera.position.set(16*Math.sin(yaw)*Math.cos(pitch),16*Math.sin(pitch),16*Math.cos(yaw)*Math.cos(pitch)).add(target);
  camera.lookAt(target);
  camera.zoom=10/width*(1+.045*p);
  camera.updateProjectionMatrix();
  update(frame);
  renderer.render(world,camera);
  const title=$("h1");
  title.textContent=scene.headline;
  title.style.fontSize=Math.min(114,1670/scene.headline.length)+"px";
  $("#badge").textContent=badge;
  $("#badge").hidden=!badge;
  const caption=scene.captions.find(c=>time>=c.start&&time<c.end);
  $("footer").innerHTML=timeline.showCaptions!==false&&caption?caption.html:"";
  for(const word of document.querySelectorAll("footer i")){
    word.classList.toggle("active",time>=+word.dataset.a&&time<+word.dataset.b);
  }
  Array.from($("#foot").children).forEach((item,i)=>{
    item.style.background=timeline.scenes[i].start<=time?brand.accent:"";
  });
}
export function dispose(){renderer.dispose();}
