import {capsule,makeHand,gripCenter,DIGIT_NAMES} from './digits.mjs'
import {orient,sub} from './integrity.mjs'
export const gestures=[
 ['Fan','00000',1],['Flat','00000',0],['Rest','23342',.3],['Point','09996'],['Two','00996',1],['Three','00096',.7],['Four','00009',.55],['Thumb','99990'],['Hook','56996'],['Fist','99999'],['Call','99900'],['Horns','09906'],['Pinch','68887'],['Small','99906'],['Half','55555'],['Claw','77775',1],['Beckon','79997'],['Cup','34564'],['Relax','12343'],['Reach','01231',1],['Signal','09900'],['Fold','68998'],['Count','00990'],['Cradle','45676'],['Tap','16663'],['Spread','12231',1.4],
 ['Stylus',null,2.2],['Key',null,3],['Loop',null,3.6],['Handle',null,4]]
export function gesture(i){
 const [name,v,n]=gestures[i]
 if(!v)return {kind:'hold',object:capsule([0,-16,7],n,24)}
 return {kind:'open',spread:n??.25,digits:Object.fromEntries(DIGIT_NAMES.map((d,j)=>[d,{curl:+v[j]/10,opposition:j===4?+v[j]*.125:0}]))}
}
export function socket(m,side,anchor,{angle=0,twist=0,radius=3,close=1,yaw=0,pole=[side,1,-.25]}={}){
 const object=capsule([0,-16,7],radius,24)
 const h=makeHand(side,'hold',angle,{object,twist,spec:m.hand,close})
 const center=orient(-yaw).rotate(anchor)
 return {object,angle,twist,kind:'hold',close,pole,graspAt:center,at:sub(center,orient(-yaw).rotate(gripCenter(h)))}
}
export const hinge=(pivot,radius,angle)=>[pivot[0]+radius*Math.cos(angle),pivot[1]+radius*Math.sin(angle),pivot[2]]
export function transfer(t,a,b){if(!(a<b))throw Error('overlap');return [t<=b,t>=a]}
