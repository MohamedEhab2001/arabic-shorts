import {ramp} from './dynamics.mjs'
import {idle} from './travel.mjs'
import {expression} from './expression.mjs'
export function behavior(m,t,traits={},event=1.6,side=1){
 const {delay=.18,amplitude=.7,tempo=1,confidence=.5}=traits
 if(!(tempo>0&&amplitude>=0&&delay>=0))throw Error('traits')
 const q=(t-event-delay)*tempo
 const rise=ramp(q,0,.35),relax=ramp(q,1.12,2.38)
 const k=amplitude*(rise-relax),point=ramp(t,.26,1.02)*(1-rise)
 const b=idle(t,tempo)
 const f=expression('Neutral',{...b.face,wide:k,brow:8*k,open:k*.8,round:k,gaze:side*.68,asym:confidence*point*6,smile:confidence*point})
 return {...b,face:f,drop:k*17,rig:{...b.rig,roll:-side*(k*18+point*-6),spine:-15*k,twist:side*15*point},hands:Object.fromEntries([-1,1].map(s=>[s,{kind:s===side&&point>.55?'point':k>.2?'open':'rest',fk:{abduct:s*(9+amplitude*30*point+52*k),pitch:-10+15*k,bend:27+48*k+point*(s===side?72:20)}}]))}
}
