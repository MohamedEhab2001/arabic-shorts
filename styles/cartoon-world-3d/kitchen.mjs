// Painted set behind the 3D props. Bake once, pan the layers independently.
export function shadow(c,x,y,w,h,opacity=.4,angle=0){
  c.save()
  c.translate(x,y); c.rotate(angle); c.scale(w,h)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(64,29,24,'+opacity+')')
  g.addColorStop(.54,'rgba(75,33,12,'+opacity*.55+')')
  g.addColorStop(1,'rgba(80,33,19,0)')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}

export function kitchen(make){
  const wall=make(1380,1920),counter=make(1380,680)
  let c=wall.getContext('2d')
  const gradient=(x,y,u,v,...colors)=>{
    let g=c.createLinearGradient(x,y,u,v)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function rect(x,y,w,h,r,col){
    c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function oval(x,y,w,h,col,rot=0){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,rot,0,Math.PI*2);c.fill()
  }
  function shape(path,col){c.fillStyle=col;c.fill(new Path2D(path))}
  const white='#fff5d8',brown='#90482b'
  let seed=49
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  rect(0,0,1380,1920,0,gradient(0,0,0,1340,'#ffe5b9','#fff4d9','#e1a269'))
  // Glazed tiles with offset joints, bevel and a band of painted diamonds.
  rect(0,542,1380,890,0,'#f9e5ba')
  for(let j=0;j<10;j++)for(let k=-1;k<9;k++){
    let x=k*178-(j%2)*89,y=545+j*89
    let col=['#68b4ac','#72bdb2','#7bc5b7','#69b8b2'][Math.floor(rand()*4)]
    rect(x,y,175,86,7,gradient(0,y,0,y+86,'#cae4c6',col,col,'#54a3a1'))
    rect(x+7,y+4,154,3,1,'#fffee36b')
    if(j===5)for(let q of [44,132]){
      c.save();c.translate(x+q,y+43);c.rotate(Math.PI/4)
      rect(-25,-25,50,50,6,'#278485');rect(-17,-17,34,34,4,white);rect(-9,-9,18,18,2,'#f6ab42');c.restore()
    }
  }
  // Large morning window with distant rooftops.
  c.save();rect(48,265,435,823,22,'#c17f4e')
  rect(58,272,412,798,20,'#fff1c4');rect(78,297,369,749,14,gradient(0,298,0,972,'#61bbd2','#b7e4db','#fff1c0'));c.clip()
  oval(322,640,63,63,'#fffbd1')
  for(let j=0;j<13;j++){
    let x=rand()*450,y=545+rand()*216
    oval(x,y,78,13,'#fffff28a');oval(x-16,y-11,35,21,'#fffff28a')
  }
  for(let j=0;j<11;j++){
    let x=j*47,y=773+rand()*171
    rect(x,y,62,310,2,j%2?'#e7b56f':'#d89766')
    rect(x-4,y-8,72,12,3,white)
    for(let k=0;k<3;k++)rect(x+12,y+18+k*44,16,28,8,'#886650')
  }
  rect(241,270,21,800,4,white);rect(60,712,422,20,3,white);c.restore()
  rect(22,1063,497,38,10,'#fff1c9');rect(27,1099,491,14,4,'#bc7f51')
  // Wood shelf, spice jars, hanging copper utensils.
  shadow(c,1066,645,483,106,.49)
  for(let j=0;j<5;j++){
    let x=725+j*127,y=470-30*(j%2)
    rect(x,y,102,563-y,17,'#794d3799')
    rect(x+4,y,93,558-y,13,'#ffe6b5')
    rect(x+10,y+16,81,539-y,9,['#d26d3d','#d7a027','#859e54','#bf5935','#e29b4d'][j])
    rect(x+3,y-13,95,23,6,brown);rect(x+13,y+11,9,56,4,'#fffbe574')
  }
  rect(656,552,730,51,9,gradient(0,552,0,603,'#ffc776','#af5a30','#7e4026'))
  rect(650,553,730,10,4,'#ffe1a1')
  for(let x of [951,1102,1253]){
    rect(x-5,600,11,57,5,'#33434a')
    rect(x-12,630,24,124,10,'#a6582e')
    oval(x,793,54,74,gradient(x-53,777,x+49,808,'#753b27','#f3a15a','#80422a'))
    oval(x-5,783,42,62,gradient(x-44,754,x+40,820,'#ffdb92','#b35932','#f69245'))
    oval(x-24,755,8,22,'#ffe4a4',.47)
  }
  // Pendant silhouettes frame the clear centre title area.
  for(let x of [232,1148]){
    rect(x-4,0,8,239,4,'#523728')
    rect(x-23,197,46,45,10,'#b36a30')
    oval(x,303,44,42,'#fff6c0')
    c.save();c.translate(x,225)
    shape('M-22 0 Q-79 12 -100 78 Q0 96 100 78 Q79 12 22 0Z',gradient(-100,0,100,0,'#0c5a65','#37a3a1','#095261'))
    oval(0,78,101,10,'#ffc258');oval(-46,36,9,23,'#c8f7df91',.79);c.restore()
  }
  // Cast the soft window mullions across the backsplash.
  shape('M442 740L1100 1150L1018 1260L420 870Z','#fff6c534')
  shape('M416 905L947 1260H643L391 1075Z','#fff6bc40')
  rect(0,0,1380,1260,0,gradient(0,210,0,825,'#fff2db00','#fff0d3a9','#ffce7f16','#33170429'))
  c=counter.getContext('2d')
  rect(0,0,1380,680,0,gradient(0,0,0,654,'#a55b31','#ffce83','#e99b56','#bc6432'))
  for(let i=0;i<208;i++){
    let x=rand()*1450-200,y=rand()*680
    oval(x,y,23+rand()*240,rand()*2+.2,i%2?'#78370b22':'#ffefc339',.003)
  }
  for(let j=0;j<5;j++){
    rect(0,j*153,1380,3,0,'#9c542a8c')
    rect(0,j*153+3,1380,3,0,'#ffe3a17f')
  }
  shape('M50 0L510 0L960 680L390 680Z','#ffedac59')
  shape('M538 0L720 0L1310 680L1052 680Z','#ffe9a94d')
  return (ctx,shift)=>{
    ctx.drawImage(wall,-150+shift,0)
    ctx.drawImage(counter,-150-shift*.37,1240)
    const light=ctx.createRadialGradient(70,768,15,70,768,825)
    light.addColorStop(0,'#fff6c774');light.addColorStop(1,'#fff6c700')
    ctx.fillStyle=light;ctx.fillRect(0,0,1080,1660)
  }
}
