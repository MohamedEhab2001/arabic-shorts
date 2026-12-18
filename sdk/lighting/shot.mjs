import {volumes} from './surface.mjs'

// Absolute shot time, independent of playback order or renderer.
export function resolveLook(lights,time) {
  if(!lights?.illustration)return null
  const {tracks,...options}=lights.illustration
  const look={key:lights.key,rim:lights.rim,fill:lights.fill,...options,time}
  for(const [name,keys] of Object.entries(tracks??{})){
    const next=keys.findIndex(([t])=>t>time)
    if(next<=0)look[name]=keys[next===0?0:keys.length-1][1]
    else{
      const [a,x]=keys[next-1],[b,y]=keys[next]
      const k=(time-a)/(b-a)
      look[name]=x+(y-x)*k
    }
  }
  return look
}

export function projectActor(m,a,matrix) {
  const {a:xx,b:yx,c:xy,d:yy,e:tx,f:ty}=matrix
  const k=Math.hypot(xx,yx),s=k*a.scale
  const project=([x,y,z=0])=>[xx*x+xy*y+tx,yx*x+yy*y+ty,z*k]
  const q=Object.fromEntries(Object.entries(a.points).map(([key,p])=>[key,project(p)]))
  const items=[]
  for(const item of a.items??[]){
    const {width,height}=item.dimensions??{}
    if(!item.world||!(width>0&&height>0))continue
    const theta=item.tilt??0,cs=Math.cos(theta),sn=Math.sin(theta)
    const scale=a.scale*(item.scale??1),u=width*scale,v=.5*height*scale
    const [x,y,z]=item.world
    const center=project([x+sn*v,y-cs*v,z])
    // Project the two local axes about the same grip origin as the painter.
    const extent=(p,q)=>2*Math.hypot((p*cs+q*sn)*u,(p*sn-q*cs)*v)
    items.push({center,width:extent(xx,xy),height:extent(yx,yy)})
  }
  const feet=[q['L.leg.tip'],q['R.leg.tip']].filter(Boolean)
  return {forms:volumes(m,q,s,items),feet,floor:project([a.x,a.y])[1],
    sole:(m.ankleHeight??36)*yy*a.scale,radius:.94*m.span*s}
}
