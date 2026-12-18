import assert from 'node:assert/strict'
import {sampler} from '../tools/shot/export.mjs'
import {contactLayers} from '../sdk/kinematics/dynamics.mjs'
import {pose, layers, contactError, distance} from '../sdk/kinematics/integrity.mjs'

const rig = (id, k) => ({
  id, height:1, hip:25*k, span:50*k, thigh:116*k, shin:113*k,
  arm:99*k, fore:97*k, floor:182+228*k, hand:{scale:k}
})
const actors = {a:rig('a',1), b:rig('b',1.12)}
const player = {actor:'a', x:320, y:500, scale:1.1}
const shot = (players, objects={}, props=[]) => ({
  version:1, width:960, height:540, fps:20, duration:5, actors, objects,
  clips:[{start:0, end:5, players, props}]
})
const near = (actual, expected) => assert.ok(distance(actual,expected)<1e-6,
  'expected '+expected+' found '+actual)

function checkContacts(sample) {
  const p = pose(actors[sample.actor], sample.action)
  for (const {side, graspAt} of p.limbs) {
    const prefix = side===1 ? 'L.' : 'R.'
    for (const finger of ['thumb','index','middle','ring','little']) {
      const points = [0,1,2,3].map(i=>sample.points[prefix+finger+'.'+i])
      for (let j=1;j<4;j++) assert.ok(distance(points[j-1],points[j])>0)
    }
    if (graspAt) {
      const result = contactError(p,side,graspAt)
      assert.ok(result.residual<1e-6)
      assert.equal(result.contactCount,5)
      assert.ok(result.digits.every(d=>d.minGap>=-.12 && d.tipGap<=1.5))
    }
  }
  return p
}

const sack = {mass:.5, width:49, depth:54, inset:44, support:221, travel:49,
  height:132, layer:45, radius:4, shoulderGap:22}
for (const actor of Object.keys(actors)) {
  const lift = weight=>sampler(shot([{...player,actor,action:'lift',target:'load',weight}],{load:sack}))
  const light = lift(.14), heavy = lift(.69)
  assert.ok(heavy(50).players[0].action.drop>light(50).players[0].action.drop)
  assert.equal(heavy(50).players[0].items[0].y,sack.height+sack.shoulderGap)
  assert.ok(light(50).players[0].items[0].y>sack.height+sack.shoulderGap)
  for (const sample of [light,heavy]) {
    for (let i=0;i<100;i++) {
      const [body] = sample(i).players, [load] = body.items
      const p = checkContacts(body)
      const top = load.world[1]-body.scale*sack.height
      for (const side of ['L','R']) {
        const shoulder = body.points[side+'.arm.root']
        assert.ok(top-shoulder[1]>=body.scale*sack.shoulderGap-1e-6)
        assert.ok(load.world[2]>shoulder[2])
        const contact = body.points[side+'.contact']
        assert.equal(Boolean(contact),load.held)
        if (contact) near(contact, [
          load.world[0]+(side==='L'?1:-1)*body.scale*sack.width,
          load.world[1]-body.scale*sack.inset,load.world[2]
        ])
      }
      const stack = contactLayers(layers(p),body.action.contactPlanes)
      for (const part of stack) {
        if (['sleeve','forearm'].includes(part.slot)) assert.ok(part.z<load.z)
        if (part.slot==='hand') assert.ok(part.z>load.z)
      }
    }
  }
}

const other = {actor:'b', x:620, y:500, scale:.98, tracks:{yaw:-22.5}}
const shared = {id:'rod', owner:'a', x:143, y:32, depth:66, grips:[
  {actor:'a',side:1,dy:13,reach:[[0,0],[1,1]]},
  {actor:'b',side:-1,dy:-13,reach:[[2,1],[3,0]]}
]}
const transfer = sampler(shot([{...player,tracks:{yaw:22.5}},other],{rod:{radius:4}},[shared]))
for (const i of [0,20,30,40,60,90]) {
  const pair = transfer(i).players, items = pair.flatMap(a=>a.items)
  assert.equal(items.length,1)
  const [x,y,z] = items[0].world
  for (const [j,body] of pair.entries()) {
    checkContacts(body)
    const contact = body.points[j?'R.contact':'L.contact']
    assert.equal(Boolean(contact),j ? i<=40 : i>=20)
    if (contact) near(contact,[x,y+(j?-13:13)*player.scale,z])
  }
}

const unreachable = sampler(shot([player,other],{rod:{radius:4}},[{...shared,x:500}]))
assert.throws(()=>unreachable(30),/reach|grip/)

const voice = {env:Array(20).fill(1),rate:20,keys:[[0,'round'],[.5,'seal']]}
const dialogue = sampler(shot([{...player,speaker:'a'}]),[
  {r:'a',t:1,d:1,voice,subs:[[0,'أهلاً'],[.5,'بك']]},
  {r:'a',t:2,d:1,offscreen:true,subs:[[0,'صوت بعيد']]}
])
const face = i=>dialogue(i).players[0].action.face
assert.ok(face(23).speaking && face(23).open>0 && face(23).round>0)
assert.equal(face(35).open,0)
assert.equal(dialogue(30).caption,'بك')
assert.equal(dialogue(40).caption,'صوت بعيد')
for (const i of [19,40,50,60]) assert.ok(!face(i).speaking && face(i).open===0)
for (const x of [[[0,1],[0,2]],[[2,1],[1,2]],[[0,1],[1,NaN]]]) {
  assert.throws(()=>sampler(shot([{...player,x}]))(0),/increasing time/)
}

// The same nominal root curve must support different rigs through running, braking and turning.
for (const [actor, model] of Object.entries(actors)) {
  const travel = {...player,actor,action:'travel',offset:5.5,x:[[0,20],[2.7,1500]]}
  const spec = shot([{...travel,lockFeet:true}])
  const original = structuredClone(spec)
  const locked = sampler(spec), free = sampler(shot([travel]))
  const last = locked(99)
  let previous = new Map(), correction = 0, contacts = 0, airborne = 0
  for (let i=0;i<100;i++) {
    const body = locked(i).players[0], nominal = free(i).players[0]
    const planted = new Map(), deltas = []
    for (const {side,foot} of pose(model,body.action).limbs) {
      if (!foot.plant || foot.lift >= .001*(model.thigh+model.shin)) continue
      const ankle = body.points[side===1?'L.leg.tip':'R.leg.tip'][0]
      planted.set(side,ankle)
      if (previous.has(side)) deltas.push(ankle-previous.get(side))
    }
    if (deltas.length) {
      // Single support pins one ankle. Double support pins the average.
      assert.ok(Math.abs(deltas.reduce((a,b)=>a+b))<1e-6)
      contacts++
    } else {
      assert.ok(Math.abs(body.x-nominal.x-correction)<1e-6)
      if (!planted.size) airborne++
    }
    correction = body.x-nominal.x
    previous = planted
  }
  assert.ok(contacts>50 && airborne>0)
  assert.deepEqual(locked(99),last)
  assert.deepEqual(spec,original)
}
