import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {buildScene} from '../sdk/environment/kit.mjs'
import {exportGLB} from '../sdk/environment/glb.mjs'

const group='بوابة'
const world=buildScene(T,k=>{
  const paint={group,rough:.73,metal:.22,glow:1.75}
  k.box(0,1,1,2,2,2,'#ff8009',paint)
  k.box(2,1,1,2,2,2,'#ff8009',paint)
  k.mesh([[0,0,0],[1,0,0],[0,1,0]],[[0,1,2]],'#224466',{group})
  k.ball(-2,1,-2,.7,.8,.9,'#ff8009',{...paint,group:'detail'})
  k.solid('block',[-1,0,0],[3,2,2])
  k.light(3,4,5,'#ff8800',12,5)
},{seed:27,view:{from:[4,3,6],to:[1,1,.5],fov:47},look:'night'})
const bytes=exportGLB(world), header=new DataView(bytes.buffer)
assert.ok(bytes instanceof Uint8Array)
assert.deepEqual(bytes,exportGLB(world))
assert.equal(header.getUint32(0,true),0x46546c67)
assert.equal(header.getUint32(4,true),2)
assert.equal(header.getUint32(8,true),bytes.length)
const n=header.getUint32(12,true)
assert.equal(n%4,0)
assert.equal(header.getUint32(24+n,true),0x004e4942)
const {scene,parser,cameras}=await new GLTFLoader().parseAsync(bytes.buffer,'')
assert.equal(scene.userData.unit,'metre')
assert.equal(scene.userData.up,'Y')
assert.deepEqual(scene.userData.solids,world.solids)
assert.equal(parser.json.materials.length,2)
assert.ok(parser.json.bufferViews.every(v=>v.byteOffset%4===0))
assert.equal(scene.children[0].userData.group,group)
const meshes=[]
scene.traverse(o=>{if(o.isMesh)meshes.push(o)})
assert.equal(meshes.length,3)
const [a,b,c]=meshes
assert.equal(a.material,c.material)
const expected=new T.Color('#ff8009')
for(const key of ['r','g','b']){
  assert.ok(Math.abs(a.material.color[key]-expected[key])<1e-6)
  assert.ok(Math.abs(a.material.emissive[key]*a.material.emissiveIntensity-1.75*expected[key])<1e-6)
}
assert.equal(a.material.metalness,.22)
assert.equal(a.material.roughness,.73)
assert.equal(a.material.side,T.DoubleSide)
assert.deepEqual([...a.geometry.index.array],[...world.meshes[0].indices,...world.meshes[1].indices.map(i=>i+24)])
assert.deepEqual([...b.geometry.index.array],[0,1,2])
for(const [i,parts] of [[0,[0,1]],[1,[2]],[2,[3]]]){
  for(const attr of ['position','normal']){
    const raw=parts.flatMap(j=>world.meshes[j][attr+'s'])
    const actual=meshes[i].geometry.attributes[attr].array
    assert.equal(raw.length,actual.length)
    assert.ok(raw.every((v,j)=>Math.abs(v-actual[j])<1e-6))
  }
}
assert.equal(scene.children.find(o=>o.isPointLight).intensity,12)
const direction=new T.Vector3(...world.camera.to).sub(new T.Vector3(...world.camera.from)).normalize()
assert.ok(cameras[0].getWorldDirection(new T.Vector3()).distanceTo(direction)<1e-6)
for(const bad of [{indices:[0,1,24]}, {indices:[0,1]}, {normals:[]}, {color:'bad'}, {rough:-1}]){
  assert.throws(()=>exportGLB({...world,meshes:[{...world.meshes[0],...bad}]}),RangeError)
}
// A merged batch can outgrow the uint16 vertex range.
const wide=exportGLB({meshes:Array(2731).fill(world.meshes[0])})
const loaded=await new GLTFLoader().parseAsync(wide.buffer,'')
const wideIndex=loaded.scene.children[0].geometry.index.array
assert.ok(wideIndex instanceof Uint32Array)
assert.equal(Math.max(...wideIndex.slice(-36)),2731*24-1)
console.log('GLB round-trip passed for THREE.GLTFLoader')
if(process.argv.includes('--blender')){
  const dir=mkdtempSync(join(tmpdir(),'env-glb-'))
  try{
    const path=join(dir,'test.glb')
    writeFileSync(path,bytes)
    const code=`
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
objects=bpy.context.scene.objects
assert any(o.type=='CAMERA' for o in objects)
assert any(o.type=='LIGHT' for o in objects)
assert sum(len(o.data.polygons) for o in objects if o.type=='MESH') == ${world.meshes.reduce((s,m)=>s+m.indices.length/3,0)}
print('Blender GLB import passed')
`
    execFileSync('blender',['-b','-t','1','--factory-startup','--python-exit-code','1','--python-expr',code,'--',path],{stdio:'inherit'})
  } finally { rmSync(dir,{recursive:true,force:true}) }
}
