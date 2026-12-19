import fs from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {play} from '../tools/direction/play.mjs'
import {courtyard} from '../tools/environment/example.mjs'
import {compilePlan} from '../sdk/direction/index.mjs'
const actor={id:'performer',at:[0,0,0],size:2,eyes:1.64}
const plan=compilePlan({actors:[actor],frames:2},'manual',{shots:[0,1].map(aperture=>({
  subject:actor.id,frames:1,kind:'close',aperture
}))})
const path=process.argv[2]
const png=fs.readFileSync(join(path,'plate.png'))
const report=await play(courtyard(),JSON.parse(JSON.stringify(plan)),{
 width:480,shadowSize:512,pose:()=>({key:'idle',png,height:2}),
 write:(b,s)=>fs.writeFileSync(join(path,s.index+'.png'),b)
})
assert.deepEqual(report,{frames:2,poses:1})
