import {sample} from '../../sdk/motion.mjs'
import * as THREE from 'three'
import {kitchen,shadow} from './kitchen.mjs'
import {smooth,surface} from './space.mjs'
import {spoon,dressing} from './props.mjs'

const ink='#102a43',cream='#fff6df',orange='#ff922d',teal='#087975'
const {sin,cos,PI}=Math
function plate(c,x,y,w,h,r,col){
  c.fillStyle=col;c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);c.fill()
}
function title(c,str,x,y,size,color=ink,face='Alexandria',limit=960){
  c.font='700 '+size+'px '+face;c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.fillText(str,x,y,limit)
}
function badge(c,str,x,y,size,background,fg=cream){
  c.font='700 '+size+'px Cairo'
  const w=Math.min(980,c.measureText(str).width+size*1.2)
  plate(c,x,y+7,w,size*1.93,size*.57,'#50220c32')
  plate(c,x,y,w,size*1.93,size*.57,background)
  title(c,str,x,y-3,size,fg,'Cairo',w-28)
}
function twinkle(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r)
  c.fillStyle='#fffde4';c.beginPath();c.moveTo(0,-1.4)
  for(let j=0;j<4;j++){c.quadraticCurveTo(.09,-.1,1.4,0);c.rotate(PI/2)}
  c.fill();c.restore()
}
function project(a,x,y,z,cam){
  const v=new THREE.Vector3(x,y,z).applyMatrix4(a.matrixWorld).project(cam)
  return [(1+v.x)*540,(1-v.y)*960]
}
// Align the handle point to the wrist in screen space, even during a dolly.
export function grasp(obj,camera,x,y){
  const point=new THREE.Vector3(0,-420,-9).multiply(obj.scale).applyQuaternion(obj.quaternion)
  const ray=new THREE.Vector3(x/540-1,1-y/960,.5).unproject(camera).sub(camera.position)
  const dst=ray.multiplyScalar((point.z-camera.position.z)/ray.z).add(camera.position)
  obj.position.copy(dst.sub(point))
  obj.updateMatrixWorld(true)
  return project(obj,0,-420,-9,camera)
}
function glove(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  shadow(c,8,19,77,60,.52)
  plate(c,-33,7,57,75,21,ink);plate(c,-33,7,42,60,16,orange)
  for(let j=0;j<3;j++){
    plate(c,6,(j-1)*24,90-j*5,40,20,ink)
    plate(c,6,(j-1)*24,76-j*5,27,14,j===2?'#ffdfab':cream)
  }
  c.rotate(-.59)
  plate(c,-15,-16,72,42,21,ink);plate(c,-15,-16,58,28,15,cream)
  c.restore()
}

export function createWorld(make){
  const camera=new THREE.PerspectiveCamera(38,9/16,10,8000)
  const paint=kitchen(make),pass=surface(make)
  const set=dressing(),items=new THREE.Group(),pair=[spoon(),spoon(-1)]
  items.add(...pair)
  return function drawWorld(frame){
    const {stage,time:t,seconds:s,scene,plugins,timeline,thumbnail,brand}=frame
    const c=stage.getContext('2d'), spec=scene.world||{},shot=spec.shot||'set'
    if(!['set','compare','hold','profile'].includes(shot))throw Error('Unknown kitchen shot '+shot)
    const actor=plugins.get(timeline.identity?.presenter)
    if(shot==='hold'&&!actor)throw Error('The hold shot requires a character extension')
    const env=timeline.voice_env,index=env&&Math.floor(t*env.rate)
    const mouth=env&&{open:env.open[index],wide:env.wide[index]}
    function character(x,y,k,angle,expression,held=false){
      if(!actor)return
      c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k)
      actor(c,{time:t,seconds:s,progress:frame.progress,thumbnail,look:{expression,motion:'calm',held},mouth,accent:brand.accent,ink})
      c.restore()
    }
    const turn=sin(t*1.24),push=smooth(s/1.6)
    const track=(tracks,key,base)=>tracks?.[key] ? sample(tracks[key],s) : base
    camera.position.set(track(spec.camera,'pan',150*turn),track(spec.camera,'height',48+32*cos(t)),
      2940-track(spec.camera,'dolly',145*push-28*cos(t)))
    camera.lookAt(0,0,0);camera.updateMatrixWorld()
    c.save()
    c.scale(stage.width/1080,stage.height/1920)
    paint(c,turn*32)
    for(const child of set.children){
      child.updateMatrixWorld()
      const [x,y]=project(child,0,0,0,camera)
      shadow(c,x+68,y,229,39,.37,-.09)
      shadow(c,x,y,126,22,.74)
    }
    pass(c,set,camera)
    // Frame-relative actions. All transforms are set on every seek.
    if(shot==='hold'){
      const lift=smooth((s-.18)/.68),tilt=smooth((s-1.28)/.78)-smooth((s-2.8)/.74)
      const settle=Math.sin(12*Math.max(0,s-.85))*Math.exp(-5*Math.max(0,s-.85))
      const hx=358+20*tilt+14*sin(t*2),hy=967+16*cos(3*t)-24*lift
      const wx=track(spec.hand,'x',hx+246+34*lift)
      const wy=track(spec.hand,'y',hy+203-127*lift+14*settle+29*tilt)
      shadow(c,hx+75,1312,311,68,.38,-.05);shadow(c,hx,1308,197,36,.4)
      shadow(c,wx+97,1307,130,27,.35)
      const obj=pair[0];pair[1].visible=false;obj.visible=true
      obj.scale.setScalar(.67)
      obj.rotation.set(.08*cos(t*3),track(spec.hand,'rotation',.16+PI*tilt),-.64+.32*lift-.06*settle+.055*sin(3*t),'ZYX')
      const [gx,gy]=grasp(obj,camera,wx,wy)
      if(!(Math.hypot(gx-wx,gy-wy)<1)) throw Error('Hand contact lost')
      c.lineCap='round';c.beginPath();c.moveTo(hx+160,hy+81);c.quadraticCurveTo(hx+223,hy+175,gx,gy)
      c.lineWidth=37;c.strokeStyle=ink;c.stroke()
      character(hx,hy,3.34,.024*sin(t*3)+.085*tilt,tilt>.5?'surprised':'curious',true)
      pass(c,items,camera)
      // The scripted reflection switches sides only as the bowl turns edge-on.
      const [mx,my]=project(obj,0,0,0,camera)
      const [edgeX,edgeY]=project(obj,196,0,0,camera)
      const visible=Math.abs(Math.cos(obj.rotation.y-camera.rotation.y))
      if(visible>.23){
        c.save();c.translate(mx,my);c.rotate(-obj.rotation.z)
        c.scale(Math.min(1,Math.hypot(edgeX-mx,edgeY-my)/128),1)
        c.beginPath();c.ellipse(0,0,116,153,0,0,2*PI);c.clip()
        c.globalAlpha=.8*smooth((visible-.23)/.35)
        character(-10,4,tilt>.5?.85:1.23,tilt>.5?0:PI,tilt>.5?'smile':'surprised')
        c.restore()
      }
      glove(c,gx,gy,-obj.rotation.z)
      const [x,y]=project(obj,145,152,0,camera)
      twinkle(c,x,y,6+19*Math.pow(.5+.5*cos(s*5),5))
    }else if(shot==='compare'||shot==='profile'){
      const profile=shot==='profile',rotate=smooth(s/.78)
      for(const [j,obj] of pair.entries()){
        const side=2*j-1,beat=smooth((s-(j?2.55:1.16))/.43)-smooth((s-(j?4.09:2.42))/.44)
        obj.visible=true
        obj.scale.setScalar(profile?.84:.95+.084*beat)
        obj.position.set(side*242,-5+12*side*sin(3*t)+39*beat,18+24*cos(t+j))
        obj.rotation.set(.075*cos(1.76*t),profile&&j?rotate*(1.56-.05*turn):.23*sin(t*1.96+j),side*(.102+.033*turn)*(profile?1-rotate:1))
        obj.updateMatrixWorld(true)
        const [x,y]=project(obj,0,-643,-9,camera)
        shadow(c,x+58,y+4,123,24,.35,-.12);shadow(c,x,y,55,15,.39)
      }
      pass(c,items,camera)
      for(const [j,obj] of pair.entries()){
        const [x,y]=project(obj,0,0,0,camera)
        const [u,v]=project(obj,201,0,0,camera)
        const r=Math.hypot(u-x,v-y)
        c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
        const h=254*obj.scale.x
        c.beginPath();c.ellipse(0,0,r,h,0,0,2*PI);c.clip()
        if(!profile||!j||rotate<.88){
          c.scale(r/(202*obj.scale.x),1)
          character(30*sin(obj.rotation.y*2),0,(j?1.83:2.49)*obj.scale.x,j?0:PI,j?'smile':'surprised')
          const shine=c.createLinearGradient(-204,-75,220,65)
          const a=.41+.21*sin(2*t+j)
          for(const [k,col] of [[0,'#e5ffff00'],[a-.13,'#ffffff00'],[a,'#fffdeb50'],[a+.08,'#ffffff00'],[1,'#e5ffff00']])shine.addColorStop(k,col)
          c.fillStyle=shine;c.fillRect(-260,-320,520,640)
        }
        c.restore()
        if(!profile||!j){
          const [xx,yy]=project(obj,-145,193,0,camera)
          twinkle(c,xx,yy,10+17*Math.pow(.5+.5*sin(t*4+j*3),4))
        }
      }
      if(profile&&rotate>.48){
        c.save();c.globalAlpha=smooth((rotate-.48)*2)
        for(const dy of [-103,103]){
          const [x,y]=project(pair[1],0,dy,-83,camera)
          c.strokeStyle=ink;c.lineWidth=11;c.lineJoin='round'
          c.beginPath();c.moveTo(491,y);c.lineTo(x,y);c.lineTo(x-28,y-15);c.moveTo(x,y);c.lineTo(x-28,y+15);c.stroke()
        }
        c.restore()
      }
    }
    // Warm dust motes against the light, with a slow, deterministic drift.
    for(let j=0;j<16;j++){
      const x=49+(j*203%410)+17*sin(t+j)
      const y=645+(j*119%593)+30*cos(t*.74+j)
      c.globalAlpha=.33+.22*sin(2*t+j)
      c.fillStyle='#fff6cd';c.beginPath();c.arc(x,y,2+j%4,0,2*PI);c.fill()
    }
    c.restore()
    return {camera,THREE,renderObjects:group=>pass(c,group,camera)}
  }
}

export async function setup(state){
  const {stage,width,height}=state
  stage.width=width;stage.height=height
  state.world=createWorld((w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a})
  await Promise.all(['Alexandria','Cairo'].map(face=>document.fonts.load('700 70px '+face)))
}

export async function renderFrame(frame){
  const {stage,scene,brand,timeline,thumbnail,animations,time}=frame
  const c=stage.getContext('2d'),spec=scene.world||{}
  const world=frame.world(frame)
  // The character already participates in the scene. Keep logos and media overlays.
  if(spec.shot && spec.shot!=='set' && frame.plugins.has(timeline.identity?.presenter))frame.hasPresenter=false
  for(const el of scene.elements||[]){
    if(el.type==='component')continue
    if(el.type!=='custom')throw Error('Use components or custom world actors')
    c.save()
    try{await animations[el.name]({...frame,ctx:c,props:el.props||{},world})}
    finally{c.restore()}
  }
  frame.drawComponents?.(c,frame)
  c.save();c.scale(stage.width/1080,stage.height/1920)
  if(brand.name){
    title(c,brand.name,timeline.identity?.logo?507:540,153,58,ink,'Alexandria',385)
    plate(c,540,233,92,7,4,brand.accent||orange)
  }
  if(scene.headline){
    plate(c,540,390,914,159,79,'#fff7e4f5')
    title(c,scene.headline,540,386,91,ink,'Alexandria',848)
  }
  if(spec.sub)badge(c,spec.sub,540,536,67,ink,'#ffcf76')
  if(spec.label&&frame.progress>=(spec.labelIn||0))badge(c,spec.label,spec.shot==='compare'?793:540,1350,50,teal)
  const cap=scene.captions?.find(a=>time>=a.start&&time<a.end)
  if(cap&&!thumbnail&&timeline.showCaptions!==false)badge(c,cap.text,540,1578,55,ink)
  c.restore()
}
export const renderThumbnail=renderFrame
