// Camera-space position of a hip bag. One pivot drives the drawing and its fastening.
// The lateral mount rotates about the pelvis. Offset the near rim toward the visible
// edge of the coat before the far hip passes behind the body.
export function carrier(m,p,gear){
 const side=gear.side??(Math.sign(gear.position?.[0]??0)||1)
 const position=gear.position??[side*m.span*1.35,m.pelvisY??146,0]
 const [x,y,z]=p.dir.rotate(position)
 const cross=-side*p.dir.s,front=Math.abs(p.dir.c)
 const far=Math.max(0,-cross)
 const farSide=far>.86
 const reach=side*Math.sign(p.dir.c||1)
 const around=reach*m.span*.84*far*front
 const offset=p.chest[0]*.095
 // The top fastening follows the moving shoulder and the bag follows
 // the fastening. Keep the bob in actor units and cap strap extension.
 const bounce=p.props?.follow?.heave??0
 const lift=Math.min(.12,bounce*bounce*.64)*m.span
 const at=[x+around+offset,y-lift,z]
 const root=[p.chest[0]-side*m.span*.78*p.dir.c,p.chest[1]-m.span*.08]
 // A strap crosses whichever face of the torso is visible. When the bag
 // goes behind the hip the end wraps away at the coat edge.
 const width=.72+.28*front
 return {at,root,width,scale:m.span/50,side,far:farSide,z:farSide?-15:6}
}
export function suspension(item,angle,rise,inset=0){
 const [x,y,z]=item.at
 const {root,width,scale,far}=item.mount
 if(![angle,rise,inset].every(Number.isFinite)||rise<=0)throw Error('bag suspension')
 const dx=-inset*width*Math.max(-1,Math.min(1,x/(scale*30)))
 const anchor=[x+dx,y-rise]
 const center=[anchor[0]-dx*Math.cos(angle)-rise*Math.sin(angle),
               anchor[1]-dx*Math.sin(angle)+rise*Math.cos(angle),z]
 return {at:center,anchor,root,width,angle,far}
}
