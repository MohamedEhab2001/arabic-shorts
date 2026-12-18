import assert from 'node:assert/strict'
import {traceAlpha,area,signedArea} from '../sdk/mesh/trace.mjs'

function topology(mesh) {
  const edges=new Map()
  for (const f of mesh.triangles) {
    assert.ok(signedArea(mesh.vertices,f)>0)
    f.forEach((u,i)=>{
      const v=f[(i+1)%3], key=[Math.min(u,v),Math.max(u,v)].join()
      const uses=(edges.get(key)??0)+1
      assert.ok(uses<=2)
      edges.set(key,uses)
    })
  }
  return [...edges.values()].filter(n=>n===1).length
}
for (const step of [1,3,8,11]) {
  const w=43,h=32
  const binary=Uint8Array.from({length:w*h},(_,i)=>{
    let x=i%w,y=Math.floor(i/w)
    return x>1 && x<39 && (x<8 || x>=14 || y<=6 || y>=22) || x===42 && y===21?255:0
  })
  const mesh=traceAlpha(binary,w,h,{step})
  topology(mesh)
  assert.equal(area(mesh),binary.filter(x=>x).length)
  assert.deepEqual(mesh,traceAlpha(Uint8Array.from(Array.from(binary).flatMap(a=>[0,0,0,a])),w,h,{step}))
  assert.equal(mesh.vertices.length-mesh.triangles.length/2-topology(mesh)/2,1)
}
assert.throws(()=>traceAlpha([],9,8))
assert.throws(()=>traceAlpha(new Uint8Array(256),16,16))
assert.throws(()=>traceAlpha([0],1,1,{step:0}))
console.log('04.1 alpha, RGBA, islands, holes, triangulation and area passed')

import {limbMesh,outline} from '../sdk/mesh/limb.mjs'
const profiles=[[98,96,[28,21,16]],[115,114,[24,21,16]],[106,93,[38,28,21]],[54.7,62,[13,11,8]]]
for (const [a,b,w] of profiles) {
  const m=limbMesh(a,b,w)
  assert.equal(topology(m),2*(m.columns+m.rows.length-1))
  assert.equal(m.stations[m.joint],a)
  assert.equal(m.stations.at(-1),a+b)
  assert.equal(outline(m).length,m.rows.length*2)
  assert.ok(Math.abs(area(m)-((w[0]+w[1])*a+(w[1]+w[2])*b)*.5)<1e-7)
  for (const id of m.rows[m.joint]) {
    const ys=m.triangles.filter(f=>f.includes(id)).flatMap(f=>f.map(k=>m.vertices[k][1]))
    assert.ok(Math.min(...ys)<a && Math.max(...ys)>a)
  }
}
assert.throws(()=>limbMesh(10,15,[1,0,1]))
console.log('04.2 continuous topology and joint edge sharing passed')

import {weights,skin} from '../sdk/mesh/skin.mjs'
for (const [a,b,w] of profiles) {
  const m=limbMesh(a,b,w), inf=weights(m)
  const pose={root:[4,9],joint:[4,9+a],tip:[4+b,9+a]}
  const p=skin(m,pose,inf)
  inf.forEach(([x,y],i)=>{
    assert.ok(x>=0 && y>=0 && x+y===1)
    if (i) assert.ok(y>=inf[i-1][1])
  })
  assert.deepEqual(inf[m.rows[m.joint][0]],[.5,.5])
  for (const [row,target] of [[0,pose.root],[m.joint,pose.joint],[-1,pose.tip]]) {
    const q=p[m.rows.at(row)[m.columns/2]]
    assert.ok(Math.hypot(q[0]-target[0],q[1]-target[1])<1e-8)
  }
  const straight=skin(m,{root:[0,0],joint:[0,a],tip:[0,a+b]})
  assert.ok(Math.abs(area(m)-area(m,straight))<1e-7)
}
console.log('04.3 normalized weights, rest shape and endpoints passed')

import {bend} from '../sdk/mesh/bend.mjs'
const bent=(a,b,deg)=>{
  const angle=deg*Math.PI/180
  return {root:[0,0],joint:[0,a],tip:[Math.sin(angle)*b,a+Math.cos(angle)*b]}
}
for (const [a,b,w] of profiles) {
  const m=limbMesh(a,b,w)
  for (let deg=-150;deg<=150;deg+=2) {
    const pose=bent(a,b,deg),{points}=bend(m,pose)
    assert.ok(m.triangles.every(f=>signedArea(points,f)>0),String(deg))
    const tip=points[m.rows.at(-1)[m.columns/2]]
    assert.ok(Math.hypot(tip[0]-pose.tip[0],tip[1]-pose.tip[1])<1e-7)
    if (Math.abs(deg)===120) assert.ok(Math.abs(area(m,points)/area(m)-1)<.08)
  }
}
console.log('04.4 signed triangle winding, wrist lock, 120-degree area threshold passed')

import {surface,paintLimb} from '../sdk/mesh/fabric.mjs'
const m={arm:110,fore:98,thigh:105,shin:115,span:50,palette:{}}
for(const deg of [0,30,60,90,120,150]){
  const trace=[]
  const ctx=new Proxy({globalAlpha:1},{get:(obj,k)=>obj[k]??((...v)=>{
    assert.ok(v.every(Number.isFinite));trace.push([k,...v])
  })})
  const arm=bent(110,98,deg),leg=bent(105,115,-deg)
  const p={limbs:[{arm,leg,side:1}]}
  for(const key of ['leg','sleeve','forearm'])paintLimb(ctx,m,p,{side:1},key)
  const s=surface(arm,110,98,[26,18,15])
  assert.ok(Math.hypot(...s.at(0))<1e-6)
  assert.ok(trace.filter(t=>t[0]==='fill').length>=8)
  assert.ok(trace.filter(t=>t[0]==='quadraticCurveTo').length>=(deg===0?5:8))
}
console.log('04.5 folded cuffs, crease rails and seam drawing passed')

import {torsoVolume} from '../sdk/mesh/volume.mjs'
for(const x of [-65,0,65])for(const y of [-18,0,16,32,72])for(const offset of [0,96]){
  const {gain,ratio,matrix:[g,,skew,,dx]}=torsoVolume({pelvisY:146,floor:410},{chest:[x,y],offset})
  assert.ok(Math.abs(gain*gain*ratio-1)<1e-7)
  assert.ok(Math.abs(g*x+skew*y+dx-x)<1e-7 && Math.abs(skew*146+dx)<1e-7)
  assert.ok(gain<1.18)
}
console.log('04.6 torso compression bounds, volume and fixed anchors passed')

import {alphaProxy,limbProxy} from '../sdk/mesh/proxy.mjs'
for (const depth of [.15,.2,.25]) {
  const grid=new Uint8Array(40*60).fill(255)
  const q=alphaProxy(grid,40,60,depth)
  assert.equal(q.peak,40*depth)
  assert.ok(q.pixels[(30*40)*4]<128 && q.pixels[(30*40+39)*4]>128)
  const l=limbProxy(102,115,[32,22,18],{depth})
  assert.equal(Math.max(...l.vertices.map(v=>v[2])),32*depth)
  for(const n of [...q.normals,...l.normals])assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8)
}
assert.throws(()=>limbProxy(100,98,[26,21,18],{depth:.29}))
console.log('04.7 proxy depth, edge signs and unit normals passed')
