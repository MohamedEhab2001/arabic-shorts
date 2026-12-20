import {contactMotion} from '../sdk/physics/contact.mjs'
import fs from 'node:fs'
const cfg=JSON.parse(fs.readFileSync('setup.json'))
const v=x=>[x,x,x],h=cfg.size/2
const boxes=cfg.stack.map((p,j)=>({id:'b'+j,min:p.map(x=>x-h),max:p.map(x=>x+h)}))
const ball=contactMotion({half:v(cfg.radius),mass:cfg.mass,release:{position:cfg.launch,velocity:cfg.velocity},boxes:[...boxes,...cfg.stage],friction:.23,restitution:.52})
const hit=ball.sample(.52).contacts.find(c=>c.id.startsWith('b'))
if(!hit)throw Error('Missed target')
// The SDK accepts fixed boxes. Stage secondary motion explicitly at impact.
const kicks=[[.24,0,-.65],[3.44,.64,-.14],[1.1,.25,1.14],[2.25,.77,-1.06],[2.8,1.12,.95],[.78,1.57,.16]]
const blocks=cfg.stack.map((position,j)=>contactMotion({half:v(h),mass:.125,release:{position,velocity:kicks[j]},boxes:cfg.stage,friction:.48,restitution:.11}))
const poses=Array.from({length:217},(_,i)=>{
 const t=i/24,b=ball.sample(t),after=Math.max(0,t-hit.time)
 const a=Math.min(t,1.3)*-12
 return [[...b.position,0,0,Math.sin(a),Math.cos(a)],...blocks.map(m=>[...m.sample(after).position,0,0,0,1])]
})
fs.writeFileSync('poses.json',JSON.stringify(poses))
