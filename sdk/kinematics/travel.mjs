import {ramp,sprint} from './dynamics.mjs'
import {planted} from './skeleton.mjs'
export function idle(t,energy=1){
 const blink=Math.max(0,1-Math.abs((t+.38)%3.47-.92)/.095)
 return {face:{blink,tilt:.019*Math.sin(t*2)*energy,gaze:.2*Math.sin(t*1.6)},rig:{spine:1.4*Math.sin(t*3)*energy,shrug:{1:1.6*Math.sin(3*t),'-1':1.6*Math.sin(3*t)}},dynamic:true}
}
export function stairs(m,t,{count=5,rise=29*(m.thigh+m.shin)/229,run=88*(m.thigh+m.shin)/229,period=.84,quiet=false,down=false}={}){
 if(!Number.isSafeInteger(count)||count<1||![rise,run,period].every(n=>n>0&&Number.isFinite(n)))throw Error('stair dimensions')
 const phase=Math.max(0,Math.min(count+1,t/period)),step=Math.min(count,Math.floor(phase)),u=phase-step
 const h=i=>-rise*(down?count-i:i),advance=ramp(u,.14,.86)
 const center=Math.min(count,step+advance)
 const root=[run*center,h(step)+(h(Math.min(count,step+1))-h(step))*ramp(u,down?.34:.08,down?.94:.72),0]
 const feet={},plants=[],L=m.thigh+m.shin,sole=m.ankleHeight??36
 const drop=L*(quiet?.225:(down?.16:.21))+rise*.25+(down?10:5)*L/229*Math.sin(Math.PI*u)**2
 for(const s of [-1,1]){
 const moving=s===(step%2?1:-1)
 const old=moving?Math.max(0,step-1):step,next=moving?Math.min(count,step+1):step
 const f=old+(next-old)*advance
 const lift=moving?(L*.13+rise*.24)*ramp(u,0,.28)*(1-ramp(u,.72,1)):0
 const level=h(old)+(h(next)-h(old))*ramp(u,down?.47:0,down?1:.53)
 const world=[run*f-16*L/229,m.floor-sole+level-lift,-s*(m.hip+3)]
 feet[s]=planted(world,[root[0],root[1]+drop,0],90,1)
 if(!moving)plants.push({s,world})
 }
 const swing=Math.sin(Math.PI*(phase-.5))
 const hands=Object.fromEntries([-1,1].map(s=>[s,{fk:{pitch:-26+s*29*swing,bend:quiet?72:53+s*6*Math.cos(Math.PI*phase),abduct:s*6}}]))
 return {root,plants,action:{time:t,drop,yaw:90,feet,hands,dynamic:true,face:{vertical:down?.85:.25,tilt:down?.12:0},rig:{spine:down?3:13},follow:{cloth:.14,bag:.16*swing,hem:.32*swing}}}
}
export function seated(m,u){
 const k=ramp(u),L=m.thigh+m.shin,sole=m.ankleHeight??36
 const drop=m.floor-sole-(m.pelvisY??146)-m.shin
 const back=-k*m.thigh*.94,feet={},hands={}
 for(const s of [-1,1]){
 feet[s]=[s*(m.hip+2),m.floor-sole-drop*k,-back]
 hands[s]={fk:{pitch:-12+17*k+s*8*k,bend:22+(52+s*4)*k,abduct:s*9}}
 }
 return {back,seatHeight:m.shin+sole-9,action:{yaw:90,drop:k*drop,feet,hands,dynamic:true,rig:{spine:30*Math.sin(Math.PI*k)+3*k},follow:{bag:.19*Math.sin(Math.PI*k),hem:.5*k,cloth:.08}}}
}
export function travel(m){
 const stop=sprint(m,{stop:2.1})
 return t=>{
 if(t<5.5){
 const mode=t<3?'walk':'run',blend=ramp(t,2.2,3.6),quiet=1-ramp(t,0,2.1)
 const speed1=(m.thigh+m.shin)*.49/(1.12*.62),speed2=(m.thigh+m.shin)*.79/(.7*.36)
 const time=mode==='walk'?t:((t-3)+.3)
 return {move:mode,yaw:90,time,blend,walkTime:t,runTime:t-2.7,drop:quiet*30,lean:8+20*blend+quiet*16+ramp(t,5,5.5)*(.13*(m.thigh+m.shin)-28),dynamic:true,follow:{cloth:.14+.6*blend,hem:.35,bag:.14*Math.sin(8*t)},speed:mode==='walk'?speed1:speed2}
 }
 if(t<11.5)return stop(t-5.5)
 const u=t-11.5,drive=ramp(u,0,.42),rest=stop(6)
 const hands={}
 for(const side of [-1,1]){
   const pitch=(side===1?-8:-33)*Math.PI/180,flex=pitch+(side===1?80:81)*Math.PI/180
   const start=[side*(m.span+20),.9*(m.arm+m.fore),14]
   const end=[side*m.span,m.arm*Math.cos(pitch)+m.fore*Math.cos(flex),25+m.arm*Math.sin(pitch)+m.fore*Math.sin(flex)]
   hands[side]={at:start.map((v,i)=>v+(end[i]-v)*drive)}
 }
 return {move:'walk',yaw:-90,time:u*.75,drive,drop:rest.drop+(31-rest.drop)*drive,
 lean:25*drive,dynamic:true,follow:{bag:.12*Math.sin(t*5)*drive,cloth:.11*drive},hands}
 }}
