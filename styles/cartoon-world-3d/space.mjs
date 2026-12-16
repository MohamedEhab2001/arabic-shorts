// Deterministic software pass for opaque, indexed, in-frustum geometry.
// Reuse the depth and pixel buffers across random seeks and portrait captures.
import * as THREE from 'three'
const {pow,min,max,abs}=Math, W=1080,H=1920
const v=new THREE.Vector3(),mat=new THREE.Matrix4(),norm=new THREE.Matrix3(),dir=new THREE.Vector3()
const pos=new THREE.Vector3(), eye=new THREE.Vector3(),half=new THREE.Vector3()
const key=new THREE.Vector3(-.73,.67,.38).normalize()
const strip=new THREE.Vector3(.83,.18,.47).normalize()
export const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
export function surface(makeCanvas){
 const layer=makeCanvas(W,H), brush=layer.getContext('2d')
 const depth=new Float32Array(W*H), rgba=brush.createImageData(W,H)
 const pixels=new Uint32Array(rgba.data.buffer)
 return (ctx,scene,camera)=>{
   depth.fill(Infinity)
   pixels.fill(0)
   scene.updateMatrixWorld()
   scene.traverseVisible(obj=>{ if(obj.isMesh) raster(obj,camera,depth,pixels) })
   brush.putImageData(rgba,0,0)
   ctx.drawImage(layer,0,0)
 }
}
function clamp(x){return x<0?0:x>255?255:x}
function raster(obj,camera,depth,pixels){
 let geo=obj.geometry,ps=geo.attributes.position,ns=geo.attributes.normal,I=geo.index.array,co=obj.tint
 mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);mat.multiply(obj.matrixWorld);norm.getNormalMatrix(obj.matrixWorld)
 let V=obj.buf??=new Float32Array(ps.count*6)
 for(let j=0;j<ps.count;j++){
 let h=j*6;v.fromBufferAttribute(ps,j).applyMatrix4(mat);V[h]=(1+v.x)*540;V[h+1]=(1-v.y)*960;V[h+2]=v.z
 dir.fromBufferAttribute(ns,j).applyMatrix3(norm).normalize()
 let {x,y,z}=dir
 // World-space normals, a broad warm window, blue skylight and a narrow rim.
 const view = eye.copy(camera.position).sub(pos.fromBufferAttribute(ps,j).applyMatrix4(obj.matrixWorld)).normalize()
 if(co<0){
   const refl = view.negate().reflect(dir)
   const side = Math.abs(dir.dot(view))
   const sky = smooth(.5+.58*refl.y)
   const windowLight = Math.pow(Math.max(0,refl.dot(key)),9)
   const glint = Math.pow(Math.max(0,refl.dot(strip)),45)
   const band = Math.pow(.5+.5*Math.cos(9*refl.x+3*refl.y),4)
   const rim = Math.pow(1-Math.min(1,side),3)
   const light = 116*windowLight+115*glint+39*band
   const shade = co===-2 ? .79 : 1
   V[h+3]=clamp(shade*(103+50*sky+light+36*(1-sky))-71*rim)
   V[h+4]=clamp(shade*(140+60*sky+light)-68*rim)
   V[h+5]=clamp(shade*(149+76*sky+light*.87)-52*rim)
 }else{
   const sun=max(0,dir.dot(key))
   const bounce=.12*max(0,-y)
   const occlusion=obj.userData.base===undefined ? 1 : .68+.32*smooth((pos.y-obj.userData.base)/65)
   const shine=40*pow(max(0,dir.dot(half.addVectors(view,key).normalize())),28)
   const light=(.62+.18*y+.48*sun)*occlusion
   V[h+3]=clamp((co>>16)*(light+bounce)+shine+12)
   V[h+4]=clamp((co>>8&255)*(light+.55*bounce)+shine+12)
   V[h+5]=clamp((co&255)*(.91*light)+shine+23)
 }
 }
 for(let q=0;q<I.length;q+=3){
 let a=I[q]*6,b=I[q+1]*6,d=I[q+2]*6,x=V[a],y=V[a+1],bx=V[b],by=V[b+1],dx=V[d],dy=V[d+1]
 let x0=max(0,Math.ceil(min(x,bx,dx))),x1=min(W-1,Math.floor(max(x,bx,dx))),y0=max(0,Math.ceil(min(y,by,dy))),y1=min(H-1,Math.floor(max(y,by,dy)))
 if(x1<x0||y1<y0)continue
 let det=(bx-x)*(dy-y)-(dx-x)*(by-y);if(abs(det)<.0001)continue
 let ux=(dy-y)/det,uy=(x-dx)/det,vx=(y-by)/det,vy=(bx-x)/det
 for(let j=y0;j<=y1;j++){
 let u=(x0-x)*ux+(j-y)*uy,v=(x0-x)*vx+(j-y)*vy,h=j*W+x0
 for(let k=x0;k<=x1;k++,h++,u+=ux,v+=vx){
 let w=1-u-v;if(u<-.00001||v<-.00001||w<-.00001)continue
 let z=V[a+2]*w+V[b+2]*u+V[d+2]*v;if(z>=depth[h])continue
 depth[h]=z
 let r=V[a+3]*w+V[b+3]*u+V[d+3]*v,g=V[a+4]*w+V[b+4]*u+V[d+4]*v,bl=V[a+5]*w+V[b+5]*u+V[d+5]*v
 pixels[h]=0xff000000|(bl<<16)|(g<<8)|r
 }
 }
 }
}
