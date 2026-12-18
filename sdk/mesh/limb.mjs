// One connected sleeve-to-wrist or hip-to-ankle surface. The seam at u=a
// contains shared vertices. Widths are full diameters in actor coordinates.
export function limbMesh(a,b,widths,{step=6,columns=8}={}) {
  if (![a,b,step].every(v=>Number.isFinite(v)&&v>0) || !Number.isInteger(columns) ||
      columns<2 || columns>32 || columns%2 || (a+b)/step>4096 ||
      !Array.isArray(widths) || widths.length!==3 ||
      !widths.every(w=>Number.isFinite(w)&&w>0)) throw RangeError('Invalid limb profile')
  const stations=[],vertices=[],triangles=[],rows=[]
  const intervals=[Math.max(3,Math.ceil(a/step)),Math.max(3,Math.ceil(b/step))]
  for (let part=0;part<2;part++) {
    const n=intervals[part]
    for (let j=part;j<=n;j++) {
      const t=j/n, s=part?a+b*t:a*t
      const r=(widths[part]+(widths[part+1]-widths[part])*t)*.5
      stations.push(s)
      const prev=rows.at(-1), row=[]
      for (let k=0;k<=columns;k++) {
        const id=vertices.push([r*(2*k/columns-1),s])-1
        row.push(id)
        if (prev && k) triangles.push([prev[k-1],prev[k],id],[prev[k-1],id,id-1])
      }
      rows.push(row)
    }
  }
  return {vertices,triangles,rows,stations,joint:intervals[0],a,b,widths:[...widths],columns}
}
export function outline(mesh,points=mesh.vertices,first=0,last=mesh.rows.length-1) {
  const rows=mesh.rows.slice(first,last+1)
  return [...rows.map(r=>points[r[0]]),...rows.reverse().map(r=>points[r.at(-1)])]
}
