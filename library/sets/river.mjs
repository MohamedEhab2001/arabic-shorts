// The river landing. Distances on the deck use the same metre scale as the cast.
export function build(k){
 const {box,ball,rod,cyl,mesh,lathe,rng,solid,light}=k
 const {sin,cos,PI,pow,abs,sqrt}=Math,TAU=2*PI,rand=(a,b)=>a+(b-a)*rng()
 const mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
 const add=(a,b)=>a.map((x,i)=>x+b[i])
 const water=-.21,ink='#492b27',gold='#edb854',honey='#d08635',linen='#fff1c6',blue='#19576b',jade='#1e938d',red='#bc4d2a'
 const bronze={metal:.23,rough:.52}
 // Pack small equal-pigment fragments into a single drawing per material.
 const batch=new Map()
 function face(c,...p){
  if(!batch.has(c))batch.set(c,{v:[],f:[]})
  const {v,f}=batch.get(c),s=v.length
  v.push(...p)
  for(let i=2;i<p.length;i++)f.push([s,s+i-1,s+i])
 }
 const line=(fn,n,r,c)=>{let p=fn(0);for(let j=1;j<=n;j++){const q=fn(j/n);rod(p,q,r,c,7);p=q}}
 const rope=(a,b,sag,r=.011,c='#dfaf6c')=>line(t=>add(lerp(a,b,t),[0,-4*sag*t*(1-t),0]),8,r,c)
 const strip=(x,y,z,w,h,c)=>{
  const d=rand(-.3,.3)*w
  face(c,[x-w*.5,y,z],[x+d*.6,y,z+h],[x+w*.5,y,z],[x+d,y,z-h])
 }
 // Water is a mosaic of shallow, stretched facets. The conflicting currents
 // below the two ends of the hull break up its reflected bands.
 box(0,water-.09,-11,62,.18,33,'#1c8d97',{rough:.57})
 const waterColors=['#21838e','#339c9e','#278d95','#168090','#3aa6aa','#69b7af']
 for(let j=0;j<57;j++){
  const d=j/57,z=3.2-24*d*d-2*d,h=.035+.82*d
  let x=-17
  while(x<17){
   const w=rand(.23,1.55)*(1+d*1.6),c=waterColors[Math.min(5,Math.floor(rand(0,3.9)+2*d))]
   const y=water+.002+rand(0,.004)
   face(c,[x,y,z],[x+.17*w,y,z+h*.88],[x+w*1.17,y,z+h*.88],[x+w,y,z])
   x+=w
  }
 }
 for(let i=0;i<630;i++){
  const z=rand(-14,1.8),x=rand(-.51,.51)*(6.5-z),s=.8-z*.08
  strip(x,water+rand(.008,.011),z,rand(.09,.67)*s,rand(.01,.04)*s,['#89d4c3','#53b9b6','#166776','#177a86','#5ebbb0'][i%5])
 }
 for(let i=0;i<167;i++){
  const z=rand(-14,-.4),d=6.5-z,x=.21*d+rand(-.17,.17)*d*rng()
  strip(x,water+rand(.012,.014),z,rand(.035,.41),rand(.012,.046),i%3?'#ffe4a2':'#e6f9d6')
 }
 // Desert escarpments, broken into sunny and shaded slab faces.
 for(let n=0;n<3;n++){
  const z=-38+7*n,w=2.3-.31*n
  const shade=[['#b08585','#b88679','#d9a386'],['#bb7760','#d4966a','#edb77e'],['#ad6644','#df9258','#f6bc70']][n]
  let prev
  for(let i=-17;i<=17;i++){
   const x=i*w,y=.42+(1.95-n*.7)*(.5+.68*sin(.33*i+n)**2+.48*rng()+.57*cos(i*.66)),u=rand(-.45,.45)
   const a=[x,y,z+u],b=[x-.4+u,y*.77,z+.92+u],c=[x+.18,water-.1,z+2.1]
   if(prev){
    const [A,B,C]=prev
    face(shade[2],B,b,a,A)
    face(shade[0],C,c,b);face(shade[1],C,b,B)
   }
   prev=[a,b,c]
  }
 }
 for(let j=0;j<16;j++){
  const x=-18+j*2.32,z=-17.8-rng()*2.7
  ball(x,.01,z,rand(1.8,3.2),rand(.24,.55),rand(1.3,2.2),'#d89c5e')
  for(let i=0;i<4;i++)ball(x+rand(-1.25,1.25),.28,z+1,rand(.45,1.35),rand(.18,.47),.38,i%3?'#678152':'#507459')
 }
 // Distant sanctuary. Towers taper toward a broad cornice.
 function pylon(x,z,w,h){
  const a=w*.5,b=a*.82
  face('#d2935d',[x-a,.19,z],[x+a,.19,z],[x+b,h,z],[x-b,h,z])
  face('#9b593e',[x-a,.19,z-1.1],[x-a,.19,z],[x-b,h,z],[x-b,h,z-1.1])
  face('#ae6644',[x+a,.19,z],[x+a,.19,z-1.1],[x+b,h,z-1.1],[x+b,h,z])
  box(x,h,z-.5,w*.93,.23,1.33,'#f4c27b')
  box(x,h-.14,z+.015,w*.85,.07,.09,blue)
  for(const d of [-1,1]){
   const X=x+d*a*.49
   box(X,h*.48,z+.025,.12,h*.84,.06,'#b7764c')
   rod([X,.25,z+.13],[X,h+.58,z+.13],.034,'#81503a',6)
   face(d<0?red:blue,[X,h+.52,z+.13],[X-.56,h+.28,z+.15],[X-.68,h+.47,z+.14])
  }
 }
 for(const s of [-1,1])pylon(7.3+s*1.73,-15.2,2.66,2.86)
 box(7.3,1.1,-15.4,1.7,1.81,.63,'#603d38')
 box(7.3,2.19,-15.033,1.8,.38,.28,'#eab675')
 for(let j=0;j<7;j++){
  const x=2.9+j*.55
  cyl(x,.88,-16.3,.166,.22,1.5,'#d69e69',8)
  cyl(x,1.6,-16.3,.255,.166,.28,'#efbe7b',8)
 }
 box(4.54,1.82,-16.3,4.15,.27,.7,'#d59358')
 for(const x of [5.59,8.95]){
  cyl(x,1.87,-14.59,.118,.244,3.2,'#edb077',4,{rot:[0,.63,0]})
  cyl(x,3.72,-14.59,0,.17,.53,gold,4,{rot:[0,.63,0]})
 }
 // Palms. Each leaf has a bright midrib, a folded underside, and separated pinnae.
 function palm(x,y,z,h,lean,near=false){
  const point=t=>[x+h*lean*t*t,y+h*t,z-.13*h*sin(PI*t)]
  const crown=point(1),r=h*.026
  const N=near?15:5
  for(let j=0;j<N;j++)rod(point(j/N),point((j+1)/N),r*(1.24-.42*j/N),j%2?'#8e552f':'#a66b39',7)
  if(near)for(let j=1;j<N;j++)rod(point((j-.12)/N),point(j/N),r*(1.32-.42*j/N),'#694127',8)
  const count=near?12:8
  for(let j=0;j<count;j++){
   const angle=2.4*j+.65,dx=cos(angle),dz=sin(angle),l=h*rand(.38,.59),fall=l*(.7-.16*(j%4))
   const curve=(t,u=0,lift=0)=>add(crown,[dx*l*t-dz*u,l*(.30*sin(PI*t)+.17*t)-fall*t*t+lift,dz*l*t+dx*u])
   const c=['#2f7052','#669849','#498542','#779c3b','#287864'][j%5]
   const m=near?12:5
   for(let q=0;q<m;q++){
    const t=q/m,s=(q+1)/m,b=l*.151*pow(sin(PI*(t+.4/m)),.68)
    for(const sign of [-1,1]){
     face(sign<0?c:'#316d46',curve(t),curve(s),curve(Math.min(1,s+.055),b*sign,-b*.4),curve(t+.033,b*.71*sign,-b*.27))
     if(near)face(c,curve(t+.015),curve(s),curve(Math.min(1,s+.12),b*sign*1.28,-b*.62))
    }
    if(near)face('#a4b65a',curve(t,-.009,.004),curve(s,-.006,.004),curve(s,.008,.004),curve(t,.009,.004))
   }
  }
  if(near)for(let i=0;i<7;i++)ball(crown[0]+rand(-.15,.15),crown[1]-rand(.06,.35),crown[2]+.1,.06,.11,.06,i%2?'#b67225':'#764021')
 }
 for(let j=0;j<15;j++)palm(-12+rand(-.22,.22)+j*1.41,.18,-16.25-rng(),rand(.85,2.05),rand(-.24,.24))
 // Curved hull, upper gunwale, repeated gilded pattern and painted eye.
 const bx=-2.78,bz=-4.31
 function boat(t,v,side=1){
  const u=2*t-1,tip=Math.abs(u),w=.65*pow(Math.max(0,1-u*u),.63)
  const rise=.66*pow(tip,4)+.19*pow(tip,11)
  return [bx+2.31*u+.105*v*u,water+.014+rise*(.47+.53*v)+v*.62,bz+.56*u+side*w*(.69+.31*v)]
 }
 for(const s of [-1,1])for(let i=0;i<36;i++){
  const l=i/36,r=(i+1)/36,slices=[0,.14,.28,.43,.57,.69,.78,.94,1]
  for(let j=0;j<slices.length-1;j++){
   const a=slices[j],b=slices[j+1]
   face(['#4b2923','#77452d','#925732','#ac6333','#d97f36',gold,blue,'#f2c067'][j],boat(l,a,s),boat(r,a,s),boat(r,b,s),boat(l,b,s))
  }
  if(s===1){
   face('#e29949',boat(l,1,-1),boat(l,1,1),boat(r,1,1),boat(r,1,-1))
   const q=(t,v)=>add(boat(t,v),[0,0,.009])
   face(i%2?linen:gold,q(l+.003,.805),q(r-.003,.805),q((l+r)/2,.926))
   rod(boat(l,1),boat(r,1),.024,'#682e22',7)
   if(i%2===1)rod(boat(l,.12),boat(l,.66),.009,'#6d351c',6)
  }
 }
 for(let i=0;i<114;i++){
  const t=rand(.075,.965),[x,,z]=boat(t,.3)
  strip(x,water+.015+rng()*.005,z+rand(0,1.33),rand(.08,.43),rand(.024,.086),['#275761','#174f58','#855438','#8d683e','#417474','#5a573f'][i%6])
 }
 for(const s of [-1,1]){
  const tip=boat(s>0?1:0,1),arc=t=>add(tip,[s*.15*sin(PI*t),.29*t,.035*t])
  line(arc,8,.04,gold)
  const [x,y,z]=arc(1)
  ball(x,y,z,.065,.088,.08,red)
  ball(x,y+.068,z,.045,.05,.045,gold,bronze)
 }
 const [eyeX,eyeY,eyeZ]=boat(.908,.52)
 for(const [w,h,c,o] of [[.174,.086,ink,.055],[.146,.061,linen,.074],[.052,.06,blue,.094],[.028,.036,ink,.113]]){
  ball(eyeX,eyeY,eyeZ+o,w,h,.019,c,{rot:[0,.04,.35]})
 }
 // Mast, belaying ropes, shaded canopy and cargo.
 const mast=[bx+.13,.4,bz],head=[bx+.13,3.61,bz]
 rod(mast,head,.048,'#78432a',10)
 for(const t of [.045,.948])rope(boat(t,1,-1),head,.095,.009,ink)
 for(const t of [.2,.36])for(const s of [-1,1])rod(boat(t,1,s),add(boat(t,1,s),[0,.55,0]),.023,honey)
 for(let j=0;j<8;j++){
  const a=.17+j*.028,b=a+.028
  const roof=(t,s)=>add(boat(t,1,s),[0,.63-.48*(.35-t),0])
  face(j%2?jade:blue,roof(a,-1),roof(a,1),roof(b,1),roof(b,-1))
  face(j%2?gold:honey,roof(a,1),add(roof(a,1),[0,-.09,0]),add(roof(b,1),[0,-.09,0]),roof(b,1))
 }
 for(const t of [.44,.52,.67,.73]){
  const [x,y,z]=boat(t,1)
  lathe(x,y,z-.16,[[.058,0],[.094,.12],[.082,.185],[.04,.228],[.045,.25]],'#bb6034',12)
  cyl(x,y+.14,z-.16,.094,.096,.032,gold,12)
 }
 // Stitched lateen cloth. Vertical gores billow under the same wind as the pennant.
 const heel=[-4.96,1.32,-4.68],peak=[-2.26,4.13,-4.13],clew=[-.82,.954,-3.87]
 function sail(u,v,lift=0){
  const p=lerp(lerp(heel,clew,u),peak,v),w=sin(PI*u)*(1-v)
  return add(p,[.13*sin(v*PI)*(u-.5),.16*w-.085*sin(PI*v),.24*sin(PI*v)+.155*w+lift])
 }
 for(let j=0;j<16;j++)for(let i=0;i<18;i++){
  const u=i/18,v=j/16,U=(i+1)/18,V=(j+1)/16
  const c=['#fff2d1','#ffebbd','#f8dfad','#ffe7b9','#f5d6a0','#fff0c3'][i%6]
  face(c,sail(u,v),sail(U,v),sail(U,V),sail(u,V))
  if(i%2===0)face('#d49959',sail(u,v,.004),sail(u+.0026,v,.004),sail(u+.0026,V,.004),sail(u,V,.004))
  if(j===0)for(const [a,b,col] of [[.007,.018,red],[.024,.036,honey],[.052,.058,red]]){
   face(col,sail(u,a,.006),sail(U,a,.006),sail(U,b,.006),sail(u,b,.006))
  }
  if(!i)face(honey,sail(0,v,.007),sail(.014,v,.007),sail(.014,V,.007),sail(0,V,.007))
 }
 line(t=>sail(0,t,.026),16,.032,'#89502c')
 line(t=>sail(1,t,.013),16,.012,'#a05d31')
 rope(boat(.055,1),heel,.013,.014,ink)
 rope(boat(.86,1),clew,.067,.013,ink)
 const seal=(x,y)=>{const v=.35+y/3.1;return sail(.53+x/(4.14*(1-v)),v,.019)}
 for(let j=0;j<40;j++){
  const a=TAU*j/40,b=TAU*(j+1)/40,ray=(u,r)=>seal(r*cos(u),r*sin(u))
  face('#b54b2a',seal(0,0),ray(a,.226),ray(b,.226))
  face('#cb802e',ray(a,.268),ray(b,.268),ray(b,.296),ray(a,.296))
 }
 for(const sign of [-1,1])for(let i=0;i<6;i++){
  const u=.27+i*.072
  face(i%2?'#397882':'#135a6a',seal(sign*u,.095),seal(sign*(u+.062),.12),seal(sign*(u+.148),-.04-.036*i),seal(sign*(u+.092),-.044-.036*i))
 }
 const flag=t=>add(peak,[-.83*t,.075*sin(t*7)-.11*t,.1*sin(t*9)])
 for(let j=0;j<8;j++){
  const a=j/8,b=(j+1)/8
  face(red,flag(a),flag(b),add(flag(b),[0,-.168*(1-b),0]),add(flag(a),[0,-.168*(1-a),0]))
 }
 solid('barge',[-4.92,water,-4.9],[-.64,.52,-3.31])
 // Floating gardens beside the eastern bank.
 for(let n=0;n<7;n++)ball(5.23+rand(-.65,.35),-.21,-1.5-n*.78,1.45,.49,1.34,'#926136')
 palm(4.32,.06,-2.54,3.51,-.148,true)
 palm(5.67,.06,-4.8,2.77,.055,true)
 solid('garden',[3.7,water,-7.5],[6.8,.33,-1.04])
 function reed(x,z,h){
  const b=[x,water,z],tip=[x+rand(-.22,.22),water+h,z+rand(-.16,.18)]
  const width=h*.011
  face('#879e36',add(b,[-width,0,0]),add(b,[width,0,0]),add(tip,[.005,0,0]),add(tip,[-.005,0,0]))
  for(let i=0;i<6;i++){
   const a=TAU*i/6,r=h*rand(.079,.18)
   const q=add(tip,[r*cos(a),h*.086,r*sin(a)])
   face(i%2?'#87a52f':'#4f8536',tip,add(q,[-.039,.018,.002]),add(q,[.045,0,.003]))
   face('#b7be50',q,add(q,[-.034,.018,.002]),add(q,[r*cos(a)*.26,-.081,r*sin(a)*.26]))
  }
  for(const s of [-1,1]){
   const q=add(b,[s*.125*h,h*.33,0])
   face(s<0?'#256749':'#58893a',b,q,add(q,[s*.19*h,h*.25,.072]),add(q,[s*.057*h,-.056,.008]))
  }
 }
 for(let j=0;j<135;j++){
  const z=rand(-7,-1.48),x=3.77+rand(-.26,1.23)
  reed(x,z,rand(.42,1.52))
 }
 function lotus(x,z,r,bloom){
  const y=water+.032+rng()*.008
  const pt=(a,s)=>[x+s*r*cos(a),y+.013*s,z+s*r*sin(a)]
  const center=[x,y,z]
  for(let j=0;j<13;j++){
   const a=j*.44
   face('#277257',center,pt(a+.44,1),pt(a,1))
   face('#68a353',center,pt(a+.08,.96),pt(a,1))
  }
  if(!bloom)return
  const root=add(center,[.025,.027,.03])
  for(let i=0;i<14;i++){
   const a=TAU*i/14,dx=.5*r*cos(a),dz=.5*r*sin(a)
   const petal=add(root,[dx,.75*r-r*.27*(i%2),dz])
   const q=lerp(root,petal,.55)
   face(i%2?'#eb83aa':'#ffe0d5',root,add(q,[dz*.51,-.025,-dx*.51]),petal,add(q,[-dz*.51,-.025,dx*.51]))
  }
  ball(root[0],root[1]+.46*r,root[2],r*.18,r*.19,r*.18,gold)
 }
 for(let i=0;i<45;i++)lotus((i%3?1:-1)*rand(2.7,3.69),rand(-3.4,.5),rand(.103,.26),i%4===0)
 // The landing: hand-hewn planks laid over a darker timber substructure.
 const wood=['#ae6037','#cb7945','#b96736','#c17849','#b87143','#de9250']
 box(0,-.141,.55,4.72,.132,3.58,'#59371f')
 for(let j=0;j<16;j++){
  const z=-1.18+j*.232,w=rand(4.73,4.97)
  box(0,-.045,z,w,.09,.222,wood[Math.floor(rand(0,6))])
  for(let i=0;i<11;i++){
   const x=rand(-2.12,2.12),d=rand(.056,.327),a=z+rand(-.086,.086)
   face(i%2?'#eea05c':'#94512f',[x-d,.001,a],[x,.001,a+.009],[x+d,.001,a+.001])
  }
  for(const x of [-2.04,2.04])cyl(x,.002,z,.018,.018,.005,'#503328',8)
 }
 for(const s of [-1,1]){
  box(s*2.34,.012,.55,.118,.071,3.64,'#733a24')
  for(let i=0;i<3;i++){
   const x=s*2.28,z=i*.98-1.055,h=.64+.055*i
   const color=i%2?'#93562f':'#814323'
   cyl(x,h*.5-.15,z,.116,.147,h+.3,color,12)
   cyl(x,h,z,.11,.11,.016,'#dfa35a',12)
   cyl(x,h+.009,z,.069,.069,.006,'#ab6841',12)
   for(let j=0;j<4;j++)cyl(x,h-.103-.031*j,z,.128,.133,.029,j===0?'#ffe1a1':'#cb9552',14)
   for(let j=-3;j<=3;j++){
    const u=j*.48
    rod([x+.135*sin(u),.02,z+.136*cos(u)],[x+.122*sin(u+.03),h-.235,z+.123*cos(u+.03)],.004,j%2?'#e7994f':'#693c28',5)
   }
   solid('bollard-'+s+'-'+i,[x-.12,water,z-.12],[x+.12,h,z+.12])
   if(i)rope([x,h-.133,z],[x,h-.18,z-.98],.19,.023,'#d7ae71')
  }
 }
 // Oil light on the aft post, starboard glass lantern beside the audience.
 const {lantern}=riverParts(k)
 lantern(2.28,.761,.905,.96,0)
 lantern(-2.28,.652,-1.055,.79,1)
 // Waterline mooring and the broad, feathered steering sweep.
 rope(boat(.25,.92),[-2.28,.5,-1.055],.19,.015,'#dfb477')
 const sweepA=[-3.96,.87,-3.78],sweepB=[-4.41,-.15,-3.21]
 rod(sweepA,sweepB,.022,ink)
 const blade=lerp(sweepA,sweepB,.8)
 ball(...blade,.075,.261,.028,'#eb9737',{rot:[-.44,.03,-.418]})
 ball(blade[0],blade[1],blade[2]+.022,.039,.19,.016,'#145664',{rot:[-.44,.03,-.418]})
 for(let j=0;j<15;j++){
  const s=j%3?1:-1
  lotus(s*rand(2.87,3.29),rand(-1.32,.45),rand(.22,.37),j%3!==1)
 }
 // Reeds and flying birds frame the open axis of the jetty.
 for(let j=0;j<56;j++)reed((j%2===0?1:-1)*rand(2.51,3.5),rand(.26,1.59),rand(.38,.83))
 for(let i=0;i<5;i++){
  const x=-1.1+i*.78,y=4.87+sin(i*.99)*.51,z=-15.1-i*.32
  const w=rand(.24,.43)
  for(const s of [-1,1]){
   const wing=(t,a)=>[x+s*w*t,y+w*(.5*sin(PI*t*.94)+.17*t*(i%2?1:-1)-a*(1-t)),z+.065*t]
   for(let q=0;q<5;q++)face('#6e5341',wing(q/5,0),wing((q+1)/5,0),wing((q+1)/5,.26),wing(q/5,.26))
  }
 }
 for(const [color,{v,f}] of batch)mesh(v,f,color)
}

export function riverParts(k){
 const {cyl,ball,light}=k
 const {sin,cos,PI}=Math
 const ink='#492b27',gold='#edb854',honey='#d08635',blue='#19576b'
 const bronze={metal:.23,rough:.52}
 function lantern(x,y,z,size,id){
  const v=t=>y+t*size
  cyl(x,v(.042),z,size*.114,size*.135,size*.084,ink,8)
  cyl(x,v(.195),z,size*.099,size*.106,size*.24,'#ffae52',8,{glow:2.5})
  for(let j=0;j<4;j++){
   const a=(j+.5)*PI*.5
   cyl(x+.113*size*cos(a),v(.19),z+.113*size*sin(a),.011,.011,.27*size,ink,6)
  }
  cyl(x,v(.311),z,size*.136,size*.148,size*.043,blue,8)
  cyl(x,v(.388),z,size*.043,size*.132,size*.109,honey,8,bronze)
  ball(x,v(.459),z,size*.036,size*.04,size*.036,gold)
  light(x+.16*(id===0?-1:1),v(.21),z+.125,'#ffa449',id===0?6:9,3.58)
 }
 return {lantern}
}
