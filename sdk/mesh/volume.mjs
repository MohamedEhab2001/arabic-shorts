// Approximate an incompressible torso with two equal lateral radii.
// Keep the chest-to-pelvis centre line pinned under horizontal expansion.
// Out-of-plane foreshortening and extreme crouches are bounded separately.
export function torsoVolume(m,p) {
  const [x,y]=p.chest, height=m.pelvisY??146
  const length=Math.max(1,height-y)
  const squeeze=Math.min(.09,Math.max(0,p.offset??0)/(m.floor||410)*.18)
  const ratio=Math.min(1.16,Math.max(.73,length/height*(1-squeeze)))
  const gain=1/Math.sqrt(ratio)
  return {ratio,gain,matrix:[gain,0,(gain-1)*x/length,1,(1-gain)*x*height/length,0]}
}

export function fitTorso(c,m,p) {
  c.transform(...torsoVolume(m,p).matrix)
}
