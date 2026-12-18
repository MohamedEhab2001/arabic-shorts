import {readFileSync} from 'node:fs'
import {limbProxy,alphaProxy} from '../../sdk/mesh/proxy.mjs'
const data=JSON.parse(readFileSync(0,'utf8'))
if (data.mask) {
  const {pixels,...mesh}=alphaProxy(Buffer.from(data.mask,'base64'),data.w,data.h)
  process.stdout.write(JSON.stringify({mesh,pixels:Buffer.from(pixels).toString('base64')}))
} else {
  const {skeleton:s,appearance:{style:{fabric:f={}}}}=data
  const k=f.unit??s.span/50
  const arm=limbProxy(s.arm,s.fore,f.arm??[24,19,15].map(x=>x*k),f)
  const leg=limbProxy(s.thigh,s.shin,f.leg??[32,23,19].map(x=>x*k),f)
  process.stdout.write(JSON.stringify({arm,leg}))
}
