import {fitTorso} from '../mesh/volume.mjs'
// Default vector skin in actor space. Measurements come from the rig, including
// the length of the neck and the distance from each ankle to the sole.
import {paintHand} from '../mesh/hand.mjs'
import {wrap} from '../kinematics/integrity.mjs'
import {placement} from './gear.mjs'
import {paintLimb,garmentFolds} from '../mesh/fabric.mjs'
import {centers} from './skeleton.mjs'

const {sin,cos,PI,abs,max,min,hypot,atan2}=Math
const limb=(p,side)=>p.limbs.find(l=>l.side===side)
const unit=m=>m.span/50
const overlap=m=>m.rig?.appearance?.overlap??.1
const colors=m=>({ink:'#232035',hair:'#382238',garment:'#33475c',skin:'#edb182',
  trim:'#128189',edge:'#89563e',...m.palette})
const cream='#ffedc6', gold='#f9ad46'

function brush(c,ink) {
  c.lineJoin=c.lineCap='round'
  function draw(shape,fill,width=0,color=ink) {
    if (fill) {c.fillStyle=fill;c.fill(shape)}
    if (width>0) {c.strokeStyle=color;c.lineWidth=width;c.stroke(shape)}
  }
  return {
    path:(d,...style)=>draw(new Path2D(d),...style),
    oval(x,y,rx,ry,...style) {
      const shape=new Path2D()
      shape.ellipse(x,y,rx,ry,0,0,2*PI)
      draw(shape,...style)
    },
    tube(points,width,fill,border=0,color=ink) {
      const shape=new Path2D()
      shape.moveTo(points[0][0],points[0][1])
      for (const [x,y] of points.slice(1)) shape.lineTo(x,y)
      if (border) draw(shape,null,width+2*border,color)
      draw(shape,null,width,fill)
    }
  }
}

export const illustration={
  head(c,m,p) {
    const {ink,hair,skin,edge}=colors(m), {oval,path}=brush(c,ink)
    const {neck}=centers(m,p), angle=wrap(p.dir.head), turn=abs(sin(angle*PI/180))
    const f=p.face, s=unit(m)
    c.translate(neck[0],neck[1]-51*s)
    c.rotate(f.tilt??0)
    c.scale(angle<0?-s:s,s)
    oval(0,-8,62,70,hair,3)
    if (abs(angle)<115) {
      oval(9*turn,0,58-5*turn,65,skin,3)
      oval(-55+36*turn,11,11,14,skin,2,edge)
      path(`M${-59+36*turn} 9q6 -8 8 4`,null,2,edge)
      c.save()
      c.translate(turn*39,-(f.pitch??0)*.5)
      for (const side of [-1,1]) {
        if (side===1 && abs(angle)>59) continue
        const x=side*(22-10*turn), h=max(.4,(12+4*(f.wide??0))*(1-(f.blink??0)))
        const brow=-18-(f.brow??0)-side*(f.asym??0)
        path(`M${x-11} ${brow}q11 -6 22 ${side*10*(f.slant??0)}`,null,4,hair)
        if (h<2) oval(x,1,10,1.6,ink)
        else {
          oval(x,1,10,h,'#fffaf0',1.9)
          const pupil=x+4*(f.gaze??0)*(angle<0?-1:1)+1.3*turn
          oval(pupil,1+3*(f.vertical??0),5,min(8,h),ink)
          oval(pupil+1,-2,1.65,1.65,'#ffffff')
        }
      }
      if (turn>.84) path('M16 5L30 16L15 19',skin,2,ink)
      else path(`M3 8l${5+7*turn} 10l-9 2`,null,2,edge)
      const open=max(0,f.open??0), w=16-9*(f.round??0)-5*turn
      c.translate((f.skew??0)-2*turn,32)
      if (open>.09) oval(0,1,w,1+11*open,'#872d41',2)
      else path(`M${-w} 0Q0 ${3+13*(f.smile??0)} ${w} 0`,null,3)
      c.restore()
    }
    c.rotate(p.props.follow?.hair??0)
    path('M-57 -4Q-81 -67 -23 -74Q17 -100 58 -60Q72 -33 28 -34L1 -43Q-17 -24 -42 -26L-48 1Z',hair,3)
    path('M-43 -52Q-30 -66 -10 -67M0 -70Q16 -74 31 -66',null,4,'#ffffff35')
  },
  body(c,m,p) {
    c.save()
    if(m.rig?.appearance.style.deform===true) fitTorso(c,m,p)
    const {skin,trim,garment}=colors(m), {path,tube,oval}=brush(c,trim)
    const {neck,pelvis}=centers(m,p), [x,y]=p.chest, dx=pelvis[0]-x, dy=pelvis[1]-y
    const s=unit(m), width=s*(.66+.34*abs(p.dir.c))
    tube([neck,p.chest],33*s,skin,3*s)
    tube(p.limbs.map(l=>l.arm.root),27*s,trim,2*s)
    tube(p.limbs.map(l=>l.leg.root),35*s,garment,2*s)
    c.translate(x,y)
    c.rotate(-atan2(dx,dy))
    c.scale(width,hypot(dx,dy)/146)
    path('M-56 4Q-49 -20 -20 -14Q0 3 20 -14Q49 -20 56 4L48 140Q0 151 -48 140Z',trim,3)
    path('M-48 129Q0 138 48 129L48 142Q0 151 -48 142Z',garment,2)
    if (p.dir.c>0) {
      const seam=45*p.dir.s
      path(`M${seam} -6l0 138`,null,3,cream)
      oval(seam,-1,4,6,gold,2)
      if (p.dir.c>.63) path('M-38 29h20v13l-10 7l-10 -7Z',gold,2)
    } else path('M-43 17Q0 30 43 17',null,3,'#00000042')
    c.restore()
    if(m.rig?.appearance.style.deform===true) garmentFolds(c,m,p)
  },
  leg(c,m,p,{side}) {
    if(m.rig?.appearance.style.deform===true) return paintLimb(c,m,p,{side},'leg',m.rig.appearance.style.fabric)
    const {root,joint,tip}=limb(p,side).leg, {garment}=colors(m), s=unit(m)
    brush(c,garment).tube([root,joint,tip],(24+12*overlap(m))*s,garment,2.5*s)
  },
  shoe(c,m,p,{side}) {
    const {leg:{tip:[x,y]},foot}=limb(p,side), {ink,trim}=colors(m)
    const {path}=brush(c,ink), s=unit(m), reach=abs(p.dir.s)
    const pitch=foot.plant?0:foot.pitch*reach, flip=reach<.2?side:Math.sign(p.dir.s)
    c.translate(x,y)
    c.rotate(pitch*flip+(p.props.ankleRotation?.[side]??0))
    c.scale(flip*s*(.61+.46*reach),(m.ankleHeight??36)/36)
    const inset=12*(1-reach)
    c.translate(-inset,0)
    path(`M-19 -11L${14+inset} -11Q${21+inset} 6 39 10Q52 14 50 31L-19 31Z`,cream,3)
    path('M-20 26L50 26L50 35L-20 35Z',ink,2)
    path(`M-16 -4L${10+inset} -4M1 7L12 15L21 9`,null,5,trim)
  },
  sleeve(c,m,p,{side}) {
    if(m.rig?.appearance.style.deform===true) return paintLimb(c,m,p,{side},'sleeve',m.rig.appearance.style.fabric)
    const {arm:a}=limb(p,side), {trim}=colors(m), {tube}=brush(c,trim)
    const at=t=>a.root.map((v,i)=>v+t*(a.joint[i]-v)), s=unit(m)
    tube([a.root,at(.94+overlap(m)*.2)],32*s,trim,2.6*s)
    tube([at(.74),at(.83)],32*s,cream,2*s)
  },
  forearm(c,m,p,{side}) {
    if(m.rig?.appearance.style.deform===true) return paintLimb(c,m,p,{side},'forearm',m.rig.appearance.style.fabric)
    const {arm:a}=limb(p,side), {skin,edge}=colors(m), s=unit(m)
    const w=(16+8*overlap(m))*s
    c.beginPath();c.moveTo(a.joint[0],a.joint[1]);c.lineTo(a.tip[0],a.tip[1])
    c.lineCap='butt';c.strokeStyle=edge;c.lineWidth=w+3*s;c.stroke()
    c.strokeStyle=skin;c.lineWidth=w;c.stroke()
  },
  hand(c,m,p,{side}) {
    const style=m.rig?.appearance.style
    const width=(16+8*overlap(m))*unit(m)
    paintHand(c,m,p,{side},style?.deform?style.fabric:{arm:[width,width,width]})
  },
  accessory(c,m,p,item) {
    const {gear}=item
    const {trim,garment}=colors(m), {oval,path}=brush(c,gear.anchor==='hip'?garment:trim)
    const s=unit(m), {at:[x,y],angle,anchor,root,width}=placement(p,item)
    if(anchor){
      c.strokeStyle=trim
      c.lineWidth=8*s
      c.lineCap='round'
      c.beginPath()
      c.moveTo(...root)
      c.lineTo(...anchor)
      c.stroke()
    }
    c.translate(x,y)
    c.rotate(angle)
    c.scale(s*(width??1),s)
    if (gear.anchor==='hip') {
      path('M-30 -22H30V29Q0 37 -30 29Z',garment,3)
      path('M-31 -23H31V-4Q0 15 -31 -4Z',trim,3)
      oval(0,3,6,6,gold,2)
    } else if (gear.anchor==='neck') {
      path('M-28 -25Q0 -15 28 -25L34 -9L2 14L-32 -8Z',gold,1.5,'#c27437')
    } else if (gear.anchor==='wrist') {
      path('M-12 -6H12V6H-12Z',trim,2)
      oval(0,0,8,8,gold,2)
    } else oval(0,0,10,12,gold,2)
  },
  prop(c,m,p,item) {item.paint(c,p)}
}
