import {probe} from "../../sdk/device.mjs";
// One WebGL context per loaded timeline. Positive Z is toward the lens.
// The two ink planes share the camera projection with solid props.
import * as T from 'three';
import {track} from '../../sdk/pose.mjs';

function geometry(spec){
  switch(spec.shape??'box'){
    case 'box': return new T.BoxGeometry();
    case 'cylinder': return new T.CylinderGeometry(.5,.5,1,32);
    case 'sphere': return new T.SphereGeometry(.5,32,18);
    case 'profile': {
      const points=spec.profile;
      if(!Array.isArray(points)||points.length<2||points.length>128||
        points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[0]<0))
        throw Error('Expected [radius,height] pairs');
      return new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),36);
    }
    case 'mesh': {
      const v=spec.triangles;
      if(!Array.isArray(v)||!v.length||v.length%9||v.length>900000||!v.every(Number.isFinite))
        throw Error('Expected a finite triangle list');
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));
      g.computeVertexNormals();
      return g;
    }
    default: throw Error('Unknown geometry');
  }
}

function solid(spec){
  const g=geometry(spec);
  g.center();g.computeBoundingBox();
  const size=g.boundingBox.getSize(new T.Vector3());
  if(Math.min(size.x,size.y,size.z)<=0)throw Error('Expected a solid bounding volume');
  g.scale(1/size.x,1/size.y,1/size.z);
  const mat=new T.MeshStandardMaterial({color:spec.color??'#ce723a',roughness:.66,side:T.DoubleSide});
  const mesh=new T.Mesh(g,mat);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.scale.set(spec.width,spec.height,spec.depth);
  if(spec.handle){
    const [x,y]=spec.handle;
    const ring=new T.Mesh(new T.TorusGeometry(17,5,10,28),mat);
    ring.position.set(x-.5,.5-y,.5);
    ring.scale.set(1/spec.width,1/spec.height,1/spec.depth);
    mesh.add(ring);
  }
  return mesh;
}

function inkPlane(scene,z,shadow){
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1920;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const layer=new T.Mesh(new T.PlaneGeometry(1080,1920),
    new T.MeshBasicMaterial({map,transparent:true,alphaTest:.05,toneMapped:false}));
  layer.castShadow=shadow;
  layer.position.z=z;
  scene.add(layer);
  return {ctx:canvas.getContext('2d'),map,layer};
}

function makeSet(scene,device){
  const world=new T.Scene(),spec=scene.world3d;
  world.background=spec.transparent ? null : new T.Color(spec.sky??'#ffd9ac');
  const key=new T.DirectionalLight(spec.light??'#ffe2b6',2.3);
  key.position.set(-790,1230,940);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-1400,right:1400,top:1400,bottom:-1400,far:4500});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(device.shadow,device.shadow);key.shadow.bias=-.0003;key.shadow.normalBias=1.2;
  world.add(key,new T.HemisphereLight('#fff5ee','#a0b1ca',1.6));
  const props=(scene.action?.props??[]).map(solid);
  const scenery=(spec.set??[]).map(item=>{
    const mesh=solid(item);
    mesh.position.set(item.x-540,960-item.y,item.z);
    mesh.rotation.y=item.yaw??0;
    return mesh;
  });
  for(const mesh of [...props,...scenery])world.add(mesh);
  const body=inkPlane(world,0,true),hands=inkPlane(world,2,false);
  const camera=new T.OrthographicCamera(-540,540,960,-960,1,9000);
  function draw(renderer,c,t,pose,paint){
    const {scale,x,y,props:items}=pose;
    key.intensity=track(spec.intensity,t,2.3);
    camera.zoom=track(spec.zoom,t,1);
    camera.position.set(track(spec.pan,t),-track(spec.tilt,t),4000);
    camera.updateProjectionMatrix();
    let nearest=0;
    items.forEach(({center,angle,prop},i)=>{
      const half=scale*prop.depth/2;
      const mesh=props[i];
      mesh.scale.set(prop.width*scale,prop.height*scale,prop.depth*scale);
      mesh.rotation.z=-angle;
      mesh.position.set(x+scale*center[0]-540,960-y-scale*center[1],half+2);
      nearest=Math.max(nearest,half*2+8*scale);
    });
    for(const plane of [body,hands]){
      plane.ctx.clearRect(0,0,1080,1920);
      paint(plane.ctx,plane===body?'body':'hands');
      plane.map.needsUpdate=true;
    }
    hands.layer.position.z=nearest+2;
    renderer.render(world,camera);
    c.drawImage(renderer.domElement,0,0,1080,1920);
  }
  function dispose(){
    world.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
    key.shadow.dispose();
  }
  return {draw,dispose};
}

export function createStage(tier){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  const device=probe(renderer.getContext(),tier);
  renderer.setSize(device.width,device.height,false);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const sets=new Map();
  return {
    device,
    draw(scene,...args){
      if(!sets.has(scene))sets.set(scene,makeSet(scene,device));
      sets.get(scene).draw(renderer,...args);
    },
    dispose(){
      for(const set of sets.values())set.dispose();
      sets.clear();renderer.dispose();renderer.forceContextLoss();
    }
  };
}
