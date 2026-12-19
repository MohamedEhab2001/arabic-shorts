// Project posed bones into the target. Each proxy is an elliptical capsule.
// Texture and lighting data never modify the rig, contacts or the original pose.
export function volumes(m,points,scale,items=[]) {
  const s=m.span*scale, {chest}=points, forms=[]
  const add=(a,b,r,h=r)=>{if(a&&b)forms.push({a,b,r,h})}
  const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2)
  const pelvis=points.pelvis??mid(points['L.leg.root'],points['R.leg.root'])
  const yawWidth=Math.abs(points['L.arm.root'][0]-points['R.arm.root'][0])/(2*s)
  const body=s*(.74+.32*Math.min(1,yawWidth))
  add(chest,pelvis,body)
  for(const side of ['L.','R.']){
    const p=k=>points[side+k]
    add(p('leg.root'),p('leg.joint'),s*.31)
    add(p('leg.joint'),p('leg.tip'),s*.27)
    add(p('arm.root'),p('arm.joint'),s*.39)
    add(p('arm.joint'),p('arm.tip'),s*.24)
    add(p('arm.tip'),p('middle.2')??p('arm.tip'),s*.28)
  }
  const head=points.head??[points.neck?.[0]??chest[0],chest[1]-2.25*s,chest[2]]
  add(head,head,s*1.58,s*2.03)
  for(const {center,width,height} of items)add(center,center,width/2,height/2)
  return forms
}

// Rasterize only occupied rectangles. Keep the visible surface in projected
// depth order. A normal map can replace the fitted normals for authored art.
export function surface(image,forms,normalMap) {
  const {width:w,height:h,data}=image,n=w*h
  if(data.length!==4*n||!w||!h)throw Error('invalid RGBA buffer')
  if(normalMap && (normalMap.width!==w||normalMap.height!==h||normalMap.data.length!==n*4))throw Error('normal map dimensions')
  const nx=new Float32Array(n),ny=new Float32Array(n),z=new Float32Array(n).fill(-Infinity)
  const owner=new Uint16Array(n)
  // Seed the foremost prop at each pixel. Keep its order during the
  // capsule pass so a rear leg cannot hide a nearer arm or a clasp.
  // A shallow bevel retains detail on the front of a flat prop.
  for(const [id,{a,r,face,order}] of forms.entries()){
    if(!face)continue
    const {flat,inv:[u,v,s,t],rx,ry,depth}=face
    const sx=Math.hypot(u,v),sy=Math.hypot(s,t)
    const x0=Math.max(0,Math.floor(a[0]-rx)),x1=Math.min(w,Math.ceil(a[0]+rx))
    const y0=Math.max(0,Math.floor(a[1]-ry)),y1=Math.min(h,Math.ceil(a[1]+ry))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=y*w+x
      if(!data[i*4+3]||forms[owner[i]-1]?.order>order)continue
      const dx=x+.5-a[0],dy=y+.5-a[1],fx=dx*u+dy*v,fy=dx*s+dy*t
      const d=flat?fx**6+fy**6:fx*fx+fy*fy
      if(d>=1)continue
      const k=flat?.20+.34*d:.64
      nx[i]=k*(fx*u/sx+fy*s/sy)
      ny[i]=k*(fx*v/sx+fy*t/sy)
      z[i]=depth+(flat?.08:.32)*r*Math.sqrt(1-d)
      owner[i]=id+1
    }
  }
  const barrier=forms.some(f=>f.face)?owner.slice():null
  for(const [id,{a,b,r,h:ry=r,face,order}] of forms.entries()){
    if(!(r>0&&ry>0&&[...a,...b,r,ry].every(Number.isFinite)))throw Error('invalid volume')
    if(face)continue
    const dx=(b[0]-a[0])/r,dy=(b[1]-a[1])/ry,dz=(b[2]??0)-(a[2]??0)
    const length=dx*dx+dy*dy||1
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0])-r)),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0])+r))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1])-ry)),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1])+ry))
    for(let y=y0;y<y1;y++){
      const v=(y+.5-a[1])/ry
      for(let x=x0;x<x1;x++){
        const i=y*w+x
        if(!data[i*4+3])continue
        const u=(x+.5-a[0])/r,t=Math.max(0,Math.min(1,(u*dx+v*dy)/length))
        const fx=u-t*dx,fy=v-t*dy,d=fx*fx+fy*fy
        if(d>=1)continue
        const front=Math.sqrt(1-d),depth=(a[2]??0)+t*dz+.46*r*front
        if(barrier?.[i]){
          if(order<=forms[barrier[i]-1].order)continue
          if(owner[i]!==barrier[i]&&depth<=z[i])continue
        }else if(depth<=z[i])continue
        const k=.75/Math.sqrt(.56*d+1-d)
        nx[i]=fx*k;ny[i]=fy*k;z[i]=depth;owner[i]=id+1
      }
    }
  }
  if(normalMap)for(let i=0;i<n;i++){
    const j=i*4,p=normalMap.data
    if(!p[j+3])continue
    const x=p[j]-127.5,y=p[j+1]-127.5,d=Math.hypot(x,y,p[j+2]-127.5)
    nx[i]=x/d;ny[i]=y/d
  }
  return {nx,ny,z,owner}
}

// Smooth the fitted field across bends, never the underlying artwork. Limit
// the footprint so that detail remains on a narrow forearm or ankle.
export function soften(field,image,a){
  const {width:w,height:h,data}=image
  const r=Math.min(9,Math.round(Math.min(w,h)*.006))
  if(!r)return
  for(let i=0;i<a.length;i++){
    if(!data[4*i+3])continue
    const x=i%w
    let count=0,sum=0
    for(let d=-Math.min(x,r);d<=Math.min(w-x-1,r);d++){
      const j=i+d
      if(!data[4*j+3])continue
      const weight=r+1-Math.abs(d)
      count+=weight;sum+=weight*field[j]
    }
    a[i]=sum/count
  }
  for(let i=0;i<a.length;i++){
    if(!data[4*i+3])continue
    let count=0,sum=0
    for(let d=-r;d<=r;d++){
      const j=i+d*w
      if(j<0||j>=a.length||!data[4*j+3])continue
      const weight=r+1-Math.abs(d)
      count+=weight;sum+=weight*a[j]
    }
    field[i]=sum/count
  }
}
