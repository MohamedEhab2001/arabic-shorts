import {daylight,sunVector} from '../lighting/daylight.mjs'
import {checkCamera} from './kit.mjs'

import {focusPass} from './focus.mjs'

export function validateWorld(w){
 if(w?.version!==1||!Array.isArray(w.meshes)||!w.meshes.length||!Array.isArray(w.lights)||!Array.isArray(w.solids))
   throw TypeError('Expected a compiled set')
 checkCamera(w.camera)
 daylight(w.look)
 const v=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
 const ids=new Set(['floor'])
 for(const {id,min,max} of w.solids){
   if(typeof id!=='string'||!id.trim()||ids.has(id)||!v(min)||!v(max)||min.some((x,i)=>x>=max[i]))
     throw TypeError('Invalid collision box')
   ids.add(id)
 }
 for(const {at,color,power,range} of w.lights){
   if(!v(at)||!/^#[0-9a-f]{6}$/i.test(color)||![power,range].every(x=>Number.isFinite(x)&&x>0))
     throw TypeError('Invalid point light')
 }
 for(const {positions:p,normals:n,indices:i,color,glow,rough,metal} of w.meshes){
   if(!p.length||p.length%3||n.length!==p.length||!i.length||i.length%3||
      !p.every(Number.isFinite)||!n.every(Number.isFinite)||
      !i.every(j=>Number.isSafeInteger(j)&&j>=0&&j<p.length/3)||
      !/^#[0-9a-f]{6}$/i.test(color)||![glow,rough,metal].every(Number.isFinite)||
      Math.min(glow,rough,metal)<0||Math.max(rough,metal)>1)
     throw Error('Invalid mesh')
 }
 return w
}

// Combine surfaces with identical treatment into a single draw. Vertices
// remain in world space so the brush texture is stable under parallax.
function combine(T,world,scene){
 const bins=new Map()
 for(const m of world.meshes){
   const key=[m.glow,m.metal,m.rough].join('/')
   if(!bins.has(key))bins.set(key,{p:[],n:[],c:[],i:[],m})
   const b=bins.get(key),base=b.p.length/3,rgb=new T.Color(m.color)
   for(const x of m.positions)b.p.push(x)
   for(const x of m.normals)b.n.push(x)
   for(let i=0;i<m.positions.length;i+=3)b.c.push(rgb.r,rgb.g,rgb.b)
   for(const i of m.indices)b.i.push(i+base)
 }
 for(const {p,n,c,i,m} of bins.values()){
   const geo=new T.BufferGeometry()
   for(const [field,a] of [['position',p],['normal',n],['color',c]])geo.setAttribute(field,new T.Float32BufferAttribute(a,3))
   geo.setIndex(i)
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:m.rough,metalness:m.metal})
   mat.shadowSide=T.DoubleSide
   mat.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 place;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplace=position;')
     s.fragmentShader='varying vec3 place;\n'+s.fragmentShader
       .replace('#include <color_fragment>',`#include <color_fragment>
         vec2 uvw=vec2(place.x+place.z*.8,place.y+place.z*.46);
         float grain=.5+fract(52.982*fract(dot(floor(uvw*175.),vec2(.06711,.005838))));
         float wash=sin(uvw.y*19.+sin(uvw.x*12.))*sin(uvw.x*43.+sin(uvw.y*37.));
         diffuseColor.rgb*=.94+.06*grain+.038*wash+.04*sin(3.7*place.x+4.1*place.z+2.1*place.y);
       `)
       .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*'+m.glow.toFixed(5)+';')
   }
   const mesh=new T.Mesh(geo,mat)
   mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh)
 }
}
export function createStage(T,canvas,data,{width=1280,height=720,shadowSize=1536}={}){
 const world=validateWorld(data)
 const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,antialias:true,alpha:false})
 renderer.setSize(width,height,false)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,width/height,.04,132)
 const col=a=>new T.Color().setRGB(...a,T.SRGBColorSpace)
 const sun=new T.DirectionalLight()
 const ambient=new T.HemisphereLight()
 scene.add(sun,sun.target,ambient)
 sun.castShadow=true
 sun.shadow.mapSize.set(shadowSize,shadowSize)
 Object.assign(sun.shadow.camera,{near:.4,far:68,left:-12,right:12,top:12,bottom:-12})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.025;sun.shadow.bias=-.00019
 const controls={top:{value:new T.Color()},base:{value:new T.Color()},sun:{value:new T.Vector3()},glow:{value:new T.Color()}}
 const sky=new T.Mesh(new T.SphereGeometry(95,32,16),new T.ShaderMaterial({
   uniforms:controls,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 ray;uniform vec3 top,base,sun,glow;
   void main(){
     vec3 d=normalize(ray);float a=max(dot(d,sun),0.);
     vec3 color=mix(base,top,smoothstep(-.04,.36,d.y));
     color+=glow*(.43*pow(a,46.)+1.5*smoothstep(.9985,.999,dot(d,sun)));
     gl_FragColor=vec4(color,1.);
     #include <colorspace_fragment>
   }`
 }))
 scene.add(sky)
 combine(T,world,scene)
 const lights=world.lights.map(l=>{
   const point=new T.PointLight(l.color,l.power,l.range,2)
   point.position.set(...l.at);scene.add(point);return point
 })
 let hasActors=false
 function addActor(image,{at,height,width:extent,opacity=1}){
   if(!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite)||
      ![height,extent??1,image.width,image.height].every(n=>n>0&&Number.isFinite(n))||
      !Number.isFinite(opacity)||opacity<0||opacity>1)throw RangeError('Invalid actor plate')
   const map=new T.Texture(image)
   map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
   const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:true,alphaTest:.08,side:T.DoubleSide,toneMapped:false,opacity})
   const plane=new T.Mesh(new T.PlaneGeometry(extent??height*image.width/image.height,height),mat)
   plane.position.set(...at);plane.position.y+=height/2
   plane.castShadow=true;scene.add(plane);hasActors=true
   renderer.shadowMap.needsUpdate=true
   return plane
 }
 let previous,post
 function draw(view=world.camera,period=world.look){
   checkCamera(view)
   const p=daylight(period)
   if(period!==previous){
     const v=sunVector(p)
     controls.top.value.copy(col(p.sky));controls.base.value.copy(col(p.horizon))
     controls.sun.value.set(...v);controls.glow.value.copy(col(p.color))
     sun.position.set(...v).multiplyScalar(28)
     sun.color.copy(col(p.color));sun.intensity=p.sunEnergy*.89
     ambient.color.copy(col(p.shadow));ambient.groundColor.copy(col(p.bounceColor))
     ambient.intensity=period==='night'?.82:1.95
     renderer.toneMappingExposure=period==='night'?.82:1.03
     scene.fog=new T.FogExp2(col(p.horizon),p.haze*.55)
     lights.forEach((l,i)=>l.intensity=world.lights[i].power*({night:1,sunset:.45}[period]??.035))
     renderer.shadowMap.needsUpdate=true;previous=period
   }
   camera.position.set(...view.from);camera.lookAt(...view.to);camera.fov=view.fov;camera.updateProjectionMatrix()
   if(hasActors)renderer.shadowMap.needsUpdate=true
   sky.position.copy(camera.position)
   renderer.render(scene,camera)
   if(view.optics){post??=focusPass(T,renderer,width,height);post.run(scene,camera,view.optics)}
   return canvas
 }
 function dispose(){
   scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})
   post?.dispose();sun.shadow.dispose();renderer.dispose()
 }
 return {draw,addActor,dispose,renderer,scene,camera}
}
