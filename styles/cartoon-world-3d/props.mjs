import * as THREE from 'three'
const {PI,sin,cos}=Math
function mesh(group,geo,tint,x=0,y=0,z=0){
  const obj=new THREE.Mesh(geo)
  obj.position.set(x,y,z)
  obj.tint=tint
  group.add(obj)
  return obj
}
function lathe(group,profile,tint){
  const geo=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),48)
  return mesh(group,geo,tint)
}

export function spoon(sign=1){
  const root=new THREE.Group(),vertices=[],indices=[],M=108,R=32
  for(let j=0;j<=R;j++)for(let k=0;k<=M;k++){
    const theta=k/M*2*PI,r=j/R
    vertices.push(212*r*cos(theta),266*r*sin(theta),sign*102*(r*r-1))
    const b=j*(M+1)+k
    if(j&&k) indices.push(b-M-2,b-M-1,b,b-M-2,b,b-1)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  mesh(root,geo,-1)
  for(const [radius,width,tint,z] of [[213,12,0x183654,-4],[212,8,-2,3],[207,2,0xfff6d6,10]]){
    const ring=mesh(root,new THREE.TorusGeometry(radius,width,8,108),tint,0,0,z)
    ring.scale.y=266/212
  }
  const handle=lathe(root,[[1,-643],[22,-637],[39,-616],[43,-578],[28,-420],[25,-323],[39,-257]],-2)
  handle.scale.z=.43;handle.position.z=-9
  for(const y of [-500,-483,-320]){
    const band=mesh(root,new THREE.CylinderGeometry(y===-320?30:40,y===-320?30:40,11,40),0xeaa64a,0,y,-9)
    band.scale.z=.5
  }
  return root
}

export function dressing(){
  const set=new THREE.Group()
  const fruit=new THREE.Group(),herbs=new THREE.Group()
  set.add(fruit,herbs)
  lathe(fruit,[[50,0],[80,4],[126,40],[164,105],[169,138],[158,147],[149,135],[127,88],[1,52]],0x0c7383)
  lathe(fruit,[[166,112],[169,120],[169,127]],0xffe6a6)
  for(const [x,y,z,color] of [[-54,150,5,0xfb8421],[75,139,0,0xffbe23],[15,213,-18,0xfd9a1d]]){
    const orange=mesh(fruit,new THREE.SphereGeometry(68,32,22),color,x,y,z)
    orange.scale.y=.94
    mesh(fruit,new THREE.CylinderGeometry(4,6,24),0x735336,x,y+67,z)
    const leaf=mesh(fruit,new THREE.SphereGeometry(16,20,12),0x52802d,x+24,y+78,z)
    leaf.scale.set(2.1,.7,1);leaf.rotation.z=.45
  }
  lathe(herbs,[[84,0],[99,15],[116,163],[117,177],[1,177]],0xe4784b)
  lathe(herbs,[[115,138],[125,144],[125,173],[115,182]],0xffcc83)
  mesh(herbs,new THREE.CylinderGeometry(103,103,8,48),0x4a3424,0,184,0)
  for(let i=-4;i<=4;i++){
    const h=305+62*cos(1.74*i)
    const stem=mesh(herbs,new THREE.CylinderGeometry(4,5,h-160,8),0x3c7454,13*i,(h+172)/2,6*i)
    stem.rotation.z=-i*.14
    const leaf=mesh(herbs,new THREE.SphereGeometry(42,20,16),i%2?0x78b647:0x217553,33*i,h,11*i)
    leaf.rotation.z=-i*.32;leaf.scale.set(.81,2.48,.45)
  }
  for(const group of [fruit,herbs]){
    group.position.set(group===fruit?-620:626,-405,-515)
    for(const m of group.children)m.userData.base=-405
  }
  return set
}
