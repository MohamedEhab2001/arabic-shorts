// Pixel-edge coordinates (Y down). RLE preserves holes and disjoint artwork.
// Shared row breaks keep adjacent slabs conforming even when a run branches.
export function traceAlpha(data,width,height,{step=8,threshold=128}={}) {
  if (![width,height,step,threshold].every(Number.isSafeInteger) ||
      Math.min(width,height,step,threshold)<1 || step>128 || threshold>255 ||
      width*height>16777216 || ![width*height,width*height*4].includes(data?.length))
    throw RangeError('Invalid alpha raster or sampling parameters')
  const stride=data.length/(width*height)
  const slabs=[], breaks=new Map()
  const cuts=y=>{
    if (!breaks.has(y)) breaks.set(y,new Set())
    return breaks.get(y)
  }
  for (let y=0;y<height;y++) {
    const runs=[]
    for (let x=0,start=-1;x<=width;x++) {
      const inside=x<width && data[(y*width+x+1)*stride-1]>=threshold
      if (inside && start===-1) start=x
      if (!inside && start!==-1) { runs.push([start,x]); start=-1 }
    }
    const key=JSON.stringify(runs), last=slabs.at(-1)
    if (last && last.key===key && y-last.y<step) last.end++
    else slabs.push({y,end:y+1,key,runs})
  }
  let work=0
  for (const {y,end,runs} of slabs) {
    for (const [a,b] of runs) {
      if ((work+=Math.ceil((b-a)/step))>300000) throw RangeError('Simplify the mask')
      for (const level of [y,end]) {
        const row=cuts(level)
        row.add(a); row.add(b)
        for (let x=a+step;x<b;x+=step) row.add(x)
      }
    }
  }
  if (!work) throw RangeError('Empty mask')
  const vertices=[], triangles=[], ids=new Map()
  function vert(x,y) {
    const key=x+','+y
    if (!ids.has(key)) ids.set(key,vertices.push([x,y])-1)
    return ids.get(key)
  }
  for (const {y,end,runs} of slabs) {
    if (!runs.length) continue
    const rows=[y,end].map(level=>[...cuts(level)].sort((a,b)=>a-b))
    const cursors=[0,0]
    for (const [a,b] of runs) {
      // Partition strips again across X to keep facets local to a short bend.
      for (let l=a;l<b;l+=step) {
        const r=Math.min(l+step,b)
        const pairs=rows.map((row,i)=>{
          let j=cursors[i], ring=[]
          while (row[j]<l) j++
          while (row[j]<=r) ring.push(vert(row[j++],i?end:y))
          cursors[i]=j-1
          return ring
        })
        const ring=[...pairs[0],...pairs[1].reverse()]
        const mid=vert((l+r)/2,(y+end)/2)
        ring.forEach((v,i)=>triangles.push([mid,v,ring[(i+1)%ring.length]]))
      }
    }
    breaks.delete(y)
  }
  return {vertices,triangles,width,height}
}

export function signedArea(points,[a,b,c]) {
  const [[x,y],[u,v],[s,t]]=[points[a],points[b],points[c]]
  return ((u-x)*(t-y)-(s-x)*(v-y))*.5
}
export const area=(mesh,points=mesh.vertices)=>mesh.triangles.reduce(
  (total,f)=>total+Math.abs(signedArea(points,f)),0)
