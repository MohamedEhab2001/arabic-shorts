import assert from 'node:assert/strict'
import {direction,lightLayer,volumes} from '../sdk/lighting/index.mjs'
const W=81,H=83,C=40
const fixture=(color=144)=>{
  const data=new Uint8ClampedArray(W*H*4)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(Math.hypot(x-C,y-C)<=34)
    data.set([color,color,color,255],4*(y*W+x))
  return {data,width:W,height:H}
}
const ball={a:[C,C,0],b:[C,C,0],r:35,h:35}
const draw=(options={},input=fixture(),forms=[ball],map)=>lightLayer(input,forms,options,map)
const pixel=(p,x=C,y=C,c=0)=>p.data[4*(x+y*W)+c]
const flat={elevation:0,azimuth:0}
const left=draw({...flat,azimuth:-75}),right=draw({...flat,azimuth:75})
assert.ok(pixel(left,17)>pixel(left,63)+30)
assert.ok(pixel(right,63)>pixel(right,17)+30)
assert.deepEqual(draw(flat),draw({...flat,azimuth:360}))
assert.deepEqual(left.data.filter((_,i)=>i%4===3),fixture().data.filter((_,i)=>i%4===3))
assert.throws(()=>direction(Infinity,0))
assert.throws(()=>draw(flat,fixture(),[ball],{width:2,height:2}))
const map=fixture();map.data.set([255,128,128,255],4*(C+C*W))
assert.ok(pixel(draw({...flat,azimuth:90},fixture(),[],map))>pixel(draw({...flat,azimuth:-90},fixture(),[],map))+40)
for(const k of [.72,1,1.45]){
  const m={span:20*k},p={chest:[40,46,0],pelvis:[41,69,0]}
  for(const s of ['L.','R.'])p[s+'arm.root']=[40+(s==='L.'?1:-1)*m.span,45,0]
  const forms=volumes(m,p,1)
  assert.ok(forms.length===2&&forms[0].r>m.span)
  assert.ok(draw(flat,fixture(),forms).data.some(v=>v))
}
console.log('05.1 PASS · direction, full turn, alpha, normal map, three sizes')
const terminator={azimuth:90,elevation:0,threshold:0}
const sharp=draw({...terminator,softness:.01}),soft=draw({...terminator,softness:.5})
assert.ok(pixel(sharp,42)-pixel(sharp,38)>3*(pixel(soft,42)-pixel(soft,38)))
assert.ok(pixel(soft,39)<pixel(soft,40)&&pixel(soft,40)<pixel(soft,41))
console.log('05.2 PASS · variable terminator softness, continuous transition')
const night=draw({...flat,azimuth:180,shadow:[.55,.71,1]})
assert.ok(pixel(night,C,C,2)>pixel(night,C,C,0)+25)
const neutral=draw({...flat,azimuth:180,saturation:0})
assert.equal(pixel(neutral,C,C,0),pixel(neutral,C,C,2))
assert.ok(pixel(draw(flat))>pixel(draw(flat),C,C,2))
console.log('05.3 PASS · warm key, cool shadow, zero saturation')
const rimOptions={...terminator,rimWidth:.095,rim:1,rimColor:[1,.7,.2]}
const edged=draw(rimOptions),plain=draw({...rimOptions,rim:0})
assert.ok(pixel(edged,72)>pixel(plain,72)+30)
assert.equal(pixel(edged,10),pixel(plain,10))
assert.equal(pixel(edged),pixel(plain))
assert.equal(pixel(edged,76),0)
assert.ok(pixel(edged,68)>pixel(draw({...rimOptions,rimWidth:.01}),68))
console.log('05.4 PASS · directional rim, width, clean transparent pixels')
const ground={...flat,azimuth:180,bounce:.6,bounceColor:[.2,.81,1]}
const teal=draw(ground),off=draw({...ground,bounce:0})
assert.ok(pixel(teal,40,66,2)>pixel(off,40,66,2)+20)
assert.equal(pixel(teal,40,18,2),pixel(off,40,18,2))
console.log('05.5 PASS · reflected ground hue only on downward-facing surfaces')
const occluder={a:[40,29,24],b:[40,29,24],r:9}
const contactOptions={...flat,ao:.92,contactRadius:.1}
const joined=draw(contactOptions,fixture(),[ball,occluder])
const isolated=draw({...contactOptions,ao:0},fixture(),[ball,occluder])
assert.ok(pixel(joined,40,40)+10<pixel(isolated,40,40))
assert.equal(pixel(joined,40,29),pixel(isolated,40,29))
assert.equal(pixel(joined,40,61),pixel(isolated,40,61))
console.log('05.6 PASS · nearby contact occlusion, front surface and remote pixels preserved')
const strip={center:.5,width:.22,slope:.35,speed:.4,feather:.035}
const blocked=draw({...flat,bands:[strip]})
const moved=draw({...flat,bands:[strip],time:1})
assert.ok(pixel(moved)>pixel(blocked)+50)
assert.ok(pixel(blocked,21)>pixel(blocked)+40)
const open=draw({...flat,bands:[{...strip,window:true}]})
assert.ok(pixel(open)>pixel(open,21)+40)
assert.deepEqual(draw({...flat,bands:[strip],time:0}),blocked)
console.log('05.7 PASS · moving column, opening, penumbra and deterministic seek')
import {paper} from '../sdk/lighting/material.mjs'
const rough={...flat,texture:.35,seed:18}
assert.notDeepEqual(draw(rough),draw(flat))
assert.deepEqual(draw(rough),draw({...rough,time:9.2}))
assert.notDeepEqual(draw(rough),draw({...rough,seed:19}))
const stroke={a:[6,20],b:[32,20],r:5}
const movedStroke={a:[51,16],b:[51,42],r:5}
assert.equal(paper([stroke])(1,21,23),paper([movedStroke])(1,48,31))
const shift={a:[C+3,C,0],b:[C+3,C,0],r:35}
assert.equal(pixel(draw(rough,fixture(),[shift]),39),pixel(draw(rough),36))
console.log('05.8 PASS · body-local grain follows translation and rotation, stable by seed')
function inkTest(angle,line){
  const frame=fixture(200)
  for(let y=19;y<=61;y++)frame.data.set([20,15,13,255],4*(y*W+C))
  return draw({...flat,azimuth:angle,line},frame)
}
const clean=inkTest(0,0),tinted=inkTest(0,.8)
assert.ok(pixel(tinted)>pixel(clean)+20)
assert.equal(pixel(tinted,39),pixel(clean,39))
assert.ok(pixel(tinted)>pixel(inkTest(180,.8)))
assert.deepEqual(draw({...flat,line:1}),draw(flat))
console.log('05.9 PASS · pigment and light respond on existing ink only, no new strokes')
import {motes} from '../sdk/lighting/air.mjs'
const air={bands:[{...strip,window:true,speed:0,slope:0}],time:1.25,seed:493,dust:240}
const dust=motes(air,W,H)
assert.deepEqual(dust,motes(air,W,H))
assert.notDeepEqual(dust,motes({...air,time:2},W,H))
assert.ok(dust.some(p=>p[3]>.2))
assert.ok(dust.every(([x,y,r,a])=>Math.abs(x-C)<14||a===0))
assert.equal(motes({},W,H).length,0)
console.log('05.10 PASS · atmosphere, deterministic dust, window occlusion and arbitrary seek')
import {resolveLook,projectActor} from '../sdk/lighting/index.mjs'
const look={key:1.2,illustration:{tracks:{azimuth:[[0,-180],[4,180]]}}}
assert.equal(resolveLook({},1),null)
assert.equal(resolveLook(look,2).azimuth,0)
assert.equal(resolveLook(look,5).azimuth,180)
assert.equal(resolveLook(look,0).azimuth,-180)
assert.equal(resolveLook(look,1).key,1.2)
const coords={chest:[200,120,0],pelvis:[200,150,0]}
for(const side of ['L.','R.']){
 coords[side+'arm.root']=[side==='L.'?220:180,120,0]
 coords[side+'leg.tip']=[200,165,0]
}
const projected=projectActor({span:30,ankleHeight:35},{points:coords,scale:1,x:200,y:200},
 {a:2,b:0,c:0,d:2,e:3,f:5})
assert.deepEqual(projected.feet[0],[403,335,0])
assert.equal(projected.floor-projected.sole,projected.feet[1][1])
console.log('Timeline and projection PASS')
import {rayField} from '../sdk/lighting/air.mjs'
const shafts=rayField({rays:.7,bands:[{center:.5,width:.9,window:true},{center:.5,width:.14}]},W,H)
assert.equal(shafts(C,C),0)
assert.ok(shafts(21,C)>.25)
const tilted=projectActor({span:20},{points:coords,scale:1,x:200,y:200,items:[
  {world:[200,150,90],dimensions:{width:8,height:60},tilt:Math.PI/2}
]}, {a:2,d:2,b:0,c:0,e:0,f:0}).forms.at(-1)
assert.deepEqual(tilted.a,[460,300,180])
assert.equal(tilted.r,60)
assert.equal(tilted.h,16)
console.log('Crossing shaft and tilted prop PASS')
