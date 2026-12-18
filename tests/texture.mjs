import assert from 'node:assert/strict'
import {textureRows,paintTexture} from '../sdk/mesh/texture.mjs'

const upper={width:36,pivot:[13,10]}, lower={width:22,pivot:[21,5]}
const image={width:40,height:110}, line={...image}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7)
const straight={root:[3,9],joint:[3,96],tip:[3,155]}
assert.equal(textureRows(straight,36,upper,image,false,false,.12),null)
assert.equal(textureRows({...straight,tip:[3,96]},36,upper,image,false,false,.12),null)
let pairs=0
for (const angle of [-150,-120,-90,-15,15,90,120,150]) {
  const r=angle*Math.PI/180
  const pose={...straight,tip:[3+59*Math.sin(r),96+59*Math.cos(r)]}
  for (const mirror of [false,true]) {
    const a=textureRows(pose,36,upper,image,false,mirror,.12)
    const b=textureRows(pose,36,lower,image,true,mirror,.12)
    const join=a.find(row=>Math.abs(row[1].y-(10+87*100/(87+36*.12)))<1e-7)
    const elbow=b.find(row=>Math.abs(row[1].y-5)<1e-7)
    close(join[1].u,elbow[1].u)
    close(join[1].v,elbow[1].v)
    const root=a.find(row=>Math.abs(row[1].y-10)<1e-7)
    close(root[1].u,3)
    close(root[1].v,9)
    close(root[0].u,3+(mirror?1:-1)*36*13/40)
    const end=b.at(-1)[1]
    assert.ok(end.y>elbow[1].y)
    assert.equal(a.at(-1)[1].y,110)
    let saves=0,calls=0
    const context={
      getTransform(){return {a:2,b:0,c:0,d:2}},
      save(){saves++}, restore(){saves--}, beginPath(){},closePath(){},clip(){},
      lineTo(...p){assert.ok(p.every(Number.isFinite))},
      transform(...matrix){assert.ok(matrix.every(Number.isFinite))},
      drawImage(img){assert.equal(img,calls++%2?line:image)}
    }
    for (const rows of [a,b]) paintTexture(context,[image,line],rows)
    assert.equal(saves,0)
    assert.ok(calls>0 && calls<=416)
    pairs++
  }
}
console.log('04.5 UV and shared hinge checks passed on',pairs,'paired textures')
