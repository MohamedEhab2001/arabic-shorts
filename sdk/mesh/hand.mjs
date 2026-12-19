// Connected vector hands in actor space. The hand frame has its origin at the
// wrist, x towards the knuckles, y across the palm. Depth still belongs to
// the rig. The object is painted in its own layer exactly once.
import {gripCenter} from '../kinematics/digits.mjs'
const {atan2,cos,sin,abs,hypot,min,max,PI}=Math
const clamp=(n,a,b)=>min(b,max(a,n))
const mix=(a,b,k)=>a+(b-a)*k

export function handFrame({arm,hand:h},radius){
  const dx=arm.tip[0]-arm.joint[0],dy=arm.tip[1]-arm.joint[1]
  const s=h.spec.scale, a=h.angle-PI/2
  const fore=hypot(dx,dy)<.01?a:atan2(dy,dx)
  const center=h.object?gripCenter(h):null
  // Keep the anchor invariant even when the forearm is foreshortened.
  const angle=center?atan2(center[1],center[0]):a
  const flip=h.planted?1:h.support?-h.side:h.side
  const delta=fore-angle
  return {angle,flip,scale:s,r:radius/s,ux:cos(delta),uy:flip*sin(delta),
    reach:center?hypot(center[0],center[1])/s:0}
}
function finger(c,x,y,steps,r){
  // A single tapered envelope through the MCP, PIP, DIP and fingertip.
  const [[a,b],[d,e],[f,g]]=steps
  const tip=r*.67
  c.beginPath()
  c.moveTo(x,y-r)
  c.bezierCurveTo(a,b-r*1.10,d,e-r*.80,f,g-tip)
  c.bezierCurveTo(f+tip*1.42,g-tip,f+tip*1.42,g+tip,f,g+tip)
  c.bezierCurveTo(d,e+r*.81,a,b+r*1.08,x,y+r)
  c.closePath()
}
export function paintHand(c,m,p,{side},style=m.rig?.appearance?.style?.fabric??{}){
  const limb=p.limbs.find(l=>l.side===side),{arm,hand:h}=limb
  const unit=style.unit??m.span/50
  const radius=(style.arm?.[2]??15*unit)/2
  const {skin='#edb182',edge='#89563e'}={...m.palette,...style}
  const {angle,flip,scale,r,ux,uy,reach}=handFrame(limb,radius)
  const {width,palm,fingerRadius,thumbRadius}=h.spec
  const sideView=abs(sin(h.twist))
  const closing=!h.support && !h.object && (h.reach??0)>.88
  const thickness=h.planted?.60:(h.object||closing||h.kind==='hold'||h.kind==='knock')?1:1-.27*sideView**2
  const w=width*.53*thickness
  const [fingers,thumb]=[h.joints.slice(0,4),h.joints[4]]
  const flex=d=>clamp(d.angles.reduce((a,b)=>a+b,0)/3.05,0,1)
  const fist=!h.support && h.kind!=='pinch' && (h.object?h.close>.65:closing||fingers.every(d=>flex(d)>.57))
  const cup=h.support?(h.reach??1):0
  const u=width/19
  // The far edge of the palm is covered by the proximal pads. Its outline
  // remains open at the heel. Never ink the cut across the end of the arm.
  // Match the two longitudinal ink rails of the arm without a transverse cap.
  const heel=(distance,across)=>[distance*ux-across*uy,distance*uy+across*ux]
  const end=fist?max(palm*1.1,reach,closing?4*palm*h.reach/3:0):palm
  const line=1.04*u
  // Start inside the forearm. The outside of a bent wrist rounds over
  // progressively while the inner edge turns into the palm sooner.
  function palmPath(){
    c.beginPath()
    c.moveTo(...heel(-3*u,-r-.14*u))
    c.bezierCurveTo(...heel(u*(2-uy*3),-r),end*.31,-w,end*.72,-w)
    c.quadraticCurveTo(end*1.18,-w,end*1.19,-w*.48)
    c.lineTo(end*1.15,w*.6)
    c.bezierCurveTo(end*1.06,w*1.21,end*.59,w*1.04,end*.42,w*.94)
    c.bezierCurveTo(end*.20,w*.88,...heel(u*(2+uy*3),r),...heel(-3*u,r+.14*u))
  }
  function ink(alpha=1,size=line) {
    c.save();c.globalAlpha*=alpha;c.lineWidth=size;c.strokeStyle=edge;c.stroke();c.restore()
  }
  function fill() {c.fillStyle=skin;c.fill()}
  function fold(x,y,a,b,d,e,alpha=.5,size=.75*u){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,d,e);ink(alpha,size)
  }
  c.save()
  c.translate(arm.tip[0],arm.tip[1]);c.rotate(angle);c.scale(scale,flip*scale)
  c.lineJoin=c.lineCap='round'
  palmPath();fill();ink(.88,1.4*u)
  if(fist){
    // Group the curled digits into one silhouette. Index to pinky follow
    // an arc around the contact instead of resurfacing as four loose tips.
    const x=reach||max(palm*1.18,end)
    const depth=h.object?h.object.radius:3.3*u
    const far=x+depth+fingerRadius*.94
    const near=max(2*u,x-depth-fingerRadius*1.35)
    const y=w*1.05,step=y*.5
    const edgeAt=i=>far+u*[0,.63,.11,-1.4,-3.6][i]
    const crease=i=>u*[0,.22,.52,.83][i]
    c.beginPath()
    c.moveTo(end*.49,-w*.96)
    c.quadraticCurveTo(end*.83,-y*1.13,far-2.25*u,-y)
    for(let i=0;i<4;i++){
      const a=edgeAt(i),b=edgeAt(i+1),v=-y+i*step
      if(i===0)c.quadraticCurveTo(a+.24*u,v,a+.36*u,v+step*.42)
      else c.quadraticCurveTo(a+.53*u,v+.56*u,a+.28*u,v+step*.44)
      c.quadraticCurveTo(b+.39*u,v+step,b-1.14*u,v+step)
    }
    c.quadraticCurveTo(near,y*1.13,end*.45,w*.94)
    fill();ink(.93)
    for(let i=1;i<4;i++){
      const v=-y+i*step
      fold(edgeAt(i)-1.12*u,v,x,v-.12*step-crease(i),near+u*(i===1?3.4:1.3),v-step*.26,.59,.70*u)
    }
    // Opposed thumb crosses the index pad and rests above the middle pad.
    const base=end*.32,tip=x+depth*.31
    c.beginPath();c.moveTo(base,-w*.80)
    c.bezierCurveTo(base+u,-w*1.08,x-u,-w*1.25,tip+1.7*u,-w*.45)
    c.bezierCurveTo(tip+4*u,-w*.01,tip+.65*u,w*.18,tip-1.54*u,-w*.09)
    c.quadraticCurveTo(x-3*u,-w*.30,base+2*u,-w*.34)
    fill();ink(.82)
    fold(tip+u,-w*.42,tip-u,-w*.41,tip-1.49*u,-w*.25,.32)
    fold(near+3*u,w*.45,near+u,w*.4,near,w*.26,.22,.55*u)
  }else{
    // Project the wrist axis into the camera plane. Foreshorten free digits only.
    const reach3=max(.01,hypot(...arm.tip.map((v,i)=>v-arm.joint[i])))
    const projected=clamp(hypot(arm.tip[0]-arm.joint[0],arm.tip[1]-arm.joint[1])/reach3,0,1)
    const resting=h.kind==='rest'&&!h.planted&&!h.object&&!cup
    const free=!h.planted&&!h.object&&!cup
    const paths=fingers.map((d,i)=>{
      const k=flex(d),[base,...joints]=d.points
      const y=base[0]*thickness, x=-base[1]-.22*palm
      const radius=fingerRadius*thickness*(free?[1.10,1.13,1.075,.95][i]:1.10)
      const splay=(i-1.5)*(resting?.22:.49)*u
      const pinch=h.kind==='pinch'
      const folded=k>.61 && !(pinch && i===0) && !cup
      const steps=joints.map(([vx,vy,vz],j)=>{
        const progress=(j+1)/3
        const span=h.spec.lengths[i].slice(0,j+1).reduce((a,b)=>a+b,0)
        const length=max(0,-vy+base[1])
        // A broad contact cups the fabric. The projected pads still lie
        // on its visible surface even when the distal links turn away.
        const axis=mix(length,span*(.89-.32*progress**2),cup)
        const extension=folded?span*(.59-.34*progress**2):
          pinch&&i===0?span*.68:axis
        const bend=h.planted?0:sin(h.twist)*vz*(resting?.46:.31)
        const curl=resting?u*(.66+1.65*k)*progress*(1-2.5*progress):0
        const shorten=free&&!folded?mix(.68,1,projected)*(resting?1-.14*k-.055*sideView:1):1
        const dy=h.planted?-.85*u*progress:folded?u*progress*(.91-i*.44):
          pinch&&i===0?-2.3*u*progress**2:(vx-base[0])*.28+progress*splay*(1-.6*cup)+bend-cup*(2.1*u*progress**2)
        return [x+.20*palm+extension*shorten,y+dy+curl]
      })
      return {x,y,r:radius,steps,folded}
    })
    const tf=flex(thumb)
    const reachThumb=h.spec.lengths[4].reduce((a,b)=>a+b,0)
    const ext=reachThumb*(h.kind==='pinch'?1.05:.79-.20*tf)*(resting?.9-.12*sideView:1)
    const lift=h.kind==='pinch'?w*1.27:w*(1.24+.16*(1-tf))*(1-.38*sideView)+cup*2*u
    const tx=palm*.35,ty=-w*.52
    const thumbPath=()=>finger(c,tx,ty,[[tx+ext*.30,-w*1.13],
      [tx+ext*.52,-lift],[tx+ext,-lift+tf*2.3*u]],thumbRadius*.94)
    // Ink behind every skin pass so the bases share one continuous web.
    for(const {x,y,steps,r} of paths){finger(c,x,y,steps,r);ink(.92,1.82*u)}
    thumbPath();ink(.9,1.92*u)
    palmPath();fill()
    for(const {x,y,steps,r} of paths){finger(c,x,y,steps,r);fill()}
    for(let i=0;i<3;i++){
      const {steps,y,r,folded}=paths[i]
      const [[x1,y1],[x2,y2],[x3,y3]]=steps
      const t=clamp((paths[i+1].steps[2][0]-x1)/max(.1,x3-x1),0,1)
      if(folded)fold(palm*.84,y+r,x1,y1+r*.94,x3,y3+r*.8,.74,.83*u)
      else if(x3>x1)fold(palm*1.09,y+r,x1,y1+r*.92,mix(x2,x3,t*.48),mix(y2,y3,t*.48)+r*.77,.49,.62*u)
    }
    thumbPath();fill()
    fold(tx+.15*ext,ty+.54*thumbRadius,tx+.4*ext,-lift+thumbRadius,
      tx+.90*ext,-lift+thumbRadius*.79+tf*1.9*u,.56,.74*u)
    if(free&&sideView<.85){
      fold(palm*.71,-w*.41,palm*.89,-w*.08,palm*.71,w*.32,.22,.59*u)
    }
  }
  c.restore()
}
