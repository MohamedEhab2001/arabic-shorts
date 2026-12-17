// Export a rigid prop in its own local frame. Mesh data is reused across samples.
// Three coordinates are in metres, y up. Matrices are column-major.
export function propPass(group,matrices,{width,height,fps=30,span}) {
  if (![width,height,fps].every(n=>Number.isSafeInteger(n)&&n>0) ||
      !Number.isFinite(span)||span<=0||!matrices.length) throw Error('Invalid pass');
  const parts=[];
  group.updateWorldMatrix(true,true);
  const inverse=group.matrixWorld.clone().invert();
  group.traverseVisible(mesh=>{
    if (!mesh.isMesh) return;
    if (mesh.isSkinnedMesh || mesh.isInstancedMesh || !mesh.material.color)
      throw Error('Expected rigid flat-color geometry');
    const geometry=mesh.geometry.clone();
    geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const pos=geometry.getAttribute('position');
    const vertices=Array.from({length:pos.count},(_,i)=>[pos.getX(i),pos.getY(i),pos.getZ(i)]);
    const ids=geometry.index?.array??vertices.map((_,i)=>i);
    if (ids.length%3) throw Error('Invalid triangles');
    const faces=[];
    for(let i=0;i<ids.length;i+=3) faces.push([ids[i],ids[i+1],ids[i+2]]);
    parts.push({vertices,faces,color:mesh.material.color.toArray(),roughness:mesh.material.roughness??.5});
    geometry.dispose();
  });
  if (!parts.length) throw Error('Empty pass');
  const transforms=matrices.map(m=>{
    const a=m.toArray();
    if (a.length!==16||!a.every(Number.isFinite)) throw Error('Invalid transform');
    return a;
  });
  return {version:1,width,height,span,fps,parts,transforms};
}
