// Fixed in a bone's local tangent frame. No dependence on playback order.
function hash(x,y,seed){
  let s=Math.imul(x,374761393)+Math.imul(y,668265263)+seed|0
  s=Math.imul(s^(s>>>13),1274126177)
  return ((s^(s>>>16))>>>0)/4294967296-.5
}
function grain(x,y,seed){
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  const p=hash(a,b,seed)*(1-u)+hash(a+1,b,seed)*u
  const q=hash(a,b+1,seed)*(1-u)+hash(a+1,b+1,seed)*u
  return p+(q-p)*v
}
export function paper(forms,seed=19) {
  const frames=forms.map(({a,b,r,h=r})=>{
    const u=b[0]-a[0],v=b[1]-a[1],d=Math.hypot(u,v)
    const cs=d?u/d:1,sn=d?v/d:0
    return {x:a[0],y:a[1],cs,sn,k:32/(d||r),l:32/h}
  })
  return (id,x,y)=>{
    const f=frames[id-1]??frames[0]
    if(!f)return 0
    const u=x-f.x,v=y-f.y
    const s=(u*f.cs+v*f.sn)*f.k,t=(v*f.cs-u*f.sn)*f.l
    return grain(s*1.5,t*1.5,seed)+grain(s*.19,t*.89,seed+131)*.8
  }
}

// Return a local pigment for existing dark lines only. Never trace new strokes.
export function inkSampler(image,distance){
  const {width:w,height:h}=image,p=image.data.slice()
  return (j,x,y)=>{
    const sum=p[j]+p[j+1]+p[j+2]
    if(sum>278)return -1
    let brightest=sum+72,index=-1
    for(let r=1;r<=distance;r++){
      for(let side=0;side<4;side++){
        const u=x+(side===0?r:side===1?-r:0)
        const v=y+(side===2?r:side===3?-r:0)
        if(u<0||u>=w||v<0||v>=h)continue
        const k=4*(v*w+u)
        if(p[k+3]<170)continue
        const value=p[k]+p[k+1]+p[k+2]
        if(value>brightest){brightest=value;index=k}
      }
      if(index>=0)break
    }
    return index<0?-1:(p[index]<<16)|(p[index+1]<<8)|p[index+2]
  }
}
