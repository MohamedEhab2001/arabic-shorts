// West-bank granary. Camera faces -Z and all dimensions are in metres.
export function yardParts(k){
 const {sin,cos,PI,abs}=Math,tau=2*PI
 let seed=11237
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const gold='#e1a044',honey='#f5c16b',ivory='#f7dfae',teal='#107476',jade='#28a4a0',blue='#124553',ink='#291625',red='#ae4225'
 const wood='#754029',rope='#c07e3d',bark='#512c23',mud='#c48355',lime='#f0be80',clay='#d78450',marl='#d99c63'
 const adobes=['#bd7349','#cf8955','#d99b64','#cd7f47','#db9150']
 const {box,rod:pole,cyl,ball,lathe,mesh,solid,light}=k
 const cone=(x,y,z,b,t,h,c)=>cyl(x,y,z,t,b,h,c,36)
 function ladder(a,b,w,n){
  const at=(s,t)=>[a[0]+(b[0]-a[0])*t+w*s/2,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
  for(const s of [-1,1]){
   pole(at(s,0),at(s,1),.045,wood)
   for(const v of [.045,.056,.085,.91,.923,.95])pole(at(s,v),at(s,v+.008),.05,rope)
  }
  for(let j=0;j<n;j++){
   const u=(j+.65)/(n+.59)
   pole(at(-1.18,u),at(1.18,u+.003),.03,j%3?'#9c592f':wood)
  }
 }
 function silo(x,z,r,h,tint,side){
  const body=(y,yt,b,t,c)=>cone(x,h*(y+yt)/2,z,r*b,r*t,h*(yt-y),c)
  body(0,.081,1.05,1.04,mud)
  body(.078,.20,1.03,1,tint)
  body(.2,.64,1,.875,tint)
  body(.64,.705,.875,.85,tint)
  body(.705,.79,.85,.77,tint)
  body(.79,.86,.77,.65,tint)
  body(.86,.918,.65,.47,tint)
  body(.918,.947,.47,.33,tint)
  body(.945,.991,.33,.33,wood)
  body(.96,.992,.377,.372,lime)
  body(.991,1,.34,.32,bark)
  body(.021,.039,1.06,1.057,red)
  body(.078,.09,1.044,1.04,lime)
  body(.636,.677,.895,.88,teal)
  body(.629,.64,.905,.907,lime)
  body(.675,.687,.892,.895,gold)
  body(.82,.828,.747,.734,red)
  const dot=(a,v,d)=>[x+sin(a)*r*d,h*v,z+cos(a)*r*d]
  for(let j=-6;j<=6;j++){
   const u=j*.21
   pole(dot(u-.07,.656,.891),dot(u+.055,.656,.891),.019,j%2?ivory:gold)
  }
  // Left-over brick patches break the even limewash.
  for(const [a,v] of [[.59,.47],[-.75,.28],[1.14,.38],[-.22,.574]]){
   for(let j=0;j<4;j++){
    const angle=a+.19*(j%2)-.075*(j>1),y=v+.029*(j>1),d=1-(y-.2)*.284
    pole(dot(angle-.07,y,d-.009),dot(angle+.07,y,d-.009),.031*r,pick(adobes))
   }
  }
  const df=z+r
  box(x,.38,df-.05,.58,.71,.1,bark)
  for(let j=-2;j<=2;j++)box(x+j*.094,.37,df+.022,.086,.56,.053,j%2?'#855031':wood)
  for(let j of [-1,1])box(x+.284*j,.42,df+.025,.06,.69,.086,marl)
  for(let y of [.225,.55])box(x,y,df+.071,.53,.042,.056,rope)
  box(x,.76,df+.03,.73,.12,.18,bark)
  if(side){
   const u=x+side*.165*r
   box(u,h*.977,z+.484*r,.663,.083,.58*r,wood)
   for(const s of [-1,1]){
    pole([u+s*.225,h*.841,z+r*.494],[u+s*.225,h*.975,z+r*.642],.036,bark)
    pole([u+s*.225,h*.946,z+r*.57],[u+s*.225,h*.946,z+r*.658],.064,rope)
   }
   ladder([x+side*r*.63,-.01,z+r*1.84],[x+side*r*.11,h*1.072,z+r*.49],.47,Math.round(h/.267))
  }
 }
 function palm(x,z,h,r,lean){
  const p=t=>[x+lean*t*t,h*t,z+.27*t*t]
  const leaves=['#1f654a','#2f7347','#498644','#5b9242','#28654b','#789e42']
  for(let i=0;i<9;i++){
   pole(p(i/9),p((i+1)/9),r*(1-i*.035),i%2?'#825432':'#76442a')
   pole(p((i+.72)/9),p((i+.92)/9),r*(1.085-i*.031),'#9e6134')
  }
  const [u,v,w]=p(1)
  ball(u,v,w,r*1.49,r*1.82,r*1.49,wood)
  for(let i=0;i<15;i++){
   const a=2.4*i,L=h*(.39+.075*random()-.11*(i%3===2)),arch=L*(.34+.19*(i%3)+random()*.12)
   const xyz=(t,q)=>[u+cos(a)*L*t-sin(a)*q,v+arch*sin(2.31*t)-L*t*t*(.74-.18*(i%3))-abs(q)*.43,w+sin(a)*L*t+cos(a)*q]
   const points=[],indices=[]
   for(let j=0;j<13;j++){
    const t=j/13,mid=(j+.735)/13,d=j*4
    points.push(xyz(t,0),xyz(mid,.133*L*(.12+sin(t*PI))),xyz(mid,-.133*L*(.12+sin(t*PI))),xyz(t+.077,0))
    indices.push([d,d+1,d+3],[d,d+3,d+2])
    if(j!==12&&j%5!==2)indices.push([d+1,d+5,d+3],[d+2,d+3,d+6])
   }
   mesh(points,indices,pick(leaves))
  }
  for(let i=-1;i<2;i++)ball(u+i*.15,v-.2,w+.065,.082,.178,.084,i?'#be6325':'#833525')
 }
 function sack(x,z,h,tint,y=0){
  const sections=[[.32,0],[.398,.04],[.424,.23],[.392,.48],[.31,.66],[.087,.825],[.16,.97],[.06,1]]
  lathe(x,y,z,sections.map(([a,b])=>[a*h,b*h]),tint,16)
  for(const [r,v,c] of [[.424,.284,ivory],[.418,.334,red],[.416,.37,ivory],[.137,.803,wood],[.121,.842,rope]])
    cyl(x,y+h*v,z,r*h,r*h,.044*h,c,16)
 }
 function jar(x,z,h,c,y=0){
  const profile=[[.19,0],[.214,.056],[.31,.20],[.368,.49],[.348,.632],[.305,.72],[.162,.815],[.152,.947],[.186,.982]]
  lathe(x,y,z,profile.map(([a,b])=>[a*h,b*h]),c,28)
  for(const [r,v,col] of [[.193,.98,rope],[.173,.886,teal],[.355,.617,blue],[.359,.574,lime],[.367,.54,teal],[.327,.247,red],[.216,.052,wood]])
   cyl(x,y+h*v,z,r*h,r*h,.044*h,col)
  cyl(x,y+h,z,.156*h,.156*h,.01,bark)
  for(const s of [-1,1]){
   pole([x+s*.148*h,y+.866*h,z],[x+s*.361*h,y+.815*h,z],.036*h,c)
   pole([x+s*.361*h,y+.815*h,z],[x+s*.337*h,y+.625*h,z],.036*h,c)
  }
 }
 function basket(x,z,r){
  lathe(x,0,z,[[r*.72,0],[r,.79*r],[r*.91,.81*r]],rope)
  for(let j=0;j<7;j++)cyl(x,(.06+.12*j)*r,z,(.76+.04*j)*r,(.76+.04*j)*r,.065*r,j===5?red:honey)
  ball(x,.78*r,z,.94*r,.224*r,.94*r,'#eab157')
  for(let i=0;i<16;i++){
   const a=random()*tau,q=r*.88*random()
   ball(x+q*sin(a),r*(1-.14*q/r),z+q*cos(a),r*.053,r*.047,r*.077,pick([gold,honey,ivory]))
  }
 }
 function wall(x,z,w,h,c){
  box(x,h/2,z,w,h,.45,c)
  box(x,h,z,w+.072,.12,.56,lime)
  box(x,h-.13,z+.24,w,.042,.02,red)
  box(x,.114,z+.018,w,.24,.52,mud)
  for(let i=0;i<w*2;i++){
   const u=x+(.48-random())*w,y=.36+random()*(h-.65)
   box(u,y,z+.225,.22,.083,.014,pick(adobes))
  }
 }
 function gateway(x,z,id='portal'){
  solid(id,[x-1.48,0,z-.48],[x+1.48,3.24,z+.52])
  box(x,1.49,z-.08,2.79,2.98,.77,clay)
  box(x,1.23,z+.32,1.76,2.46,.08,ink)
  for(let i=0;i<12;i++)box(x-.779+i*.1417,1.20,z+.369,.137,2.365,.07,i%3?'#105057':'#155962')
  for(let y of [.3,1.06,2.04,2.307]){
   box(x,y,z+.42,1.71,.079,.072,bark)
   for(let i=-3;i<=3;i++)ball(x+i*.236,y,z+.466,.022,.022,.015,gold)
  }
  for(let s of [-1,1]){
   const u=x+s*1.105
   box(u,1.28,z+.373,.491,2.56,.24,lime)
   box(u,.191,z+.41,.54,.382,.31,mud)
   box(u,.418,z+.404,.52,.061,.3,teal)
   box(u,2.361,z+.404,.52,.126,.3,teal)
   box(u,2.462,z+.404,.55,.064,.3,gold)
   for(let j=0;j<4;j++){
    const y=.7+j*.424
    if(j%2){
     for(let t=-1;t<=1;t++)box(u+t*.066,y,z+.503,.04,.18,.027,t?teal:red,{rot:[0,0,-t*.53]})
     box(u,y-.11,z+.503,.26,.032,.03,blue)
    }else {
     ball(u,y+.064,z+.499,.07,.075,.022,red)
     box(u,y-.057,z+.5,.029,.146,.026,blue)
     box(u,y-.017,z+.5,.19,.032,.028,blue)
    }
   }
   const knob=x+s*.126
   ball(knob,1.31,z+.457,.06,.06,.05,gold,{metal:.4})
   lathe(knob,1.244,z+.492,[[.063,-.012],[.087,-.007],[.087,.007],[.063,.012],[.063,-.012]],gold,16,{rot:[PI/2,0,0],metal:.25})
   const dx=x+s*.423
   for(const cy of [.679,1.598]){
    for(const q of [-1,1]){
     box(dx+q*.314,cy,z+.422,.013,.57,.014,'#399b8a')
     box(dx,cy+q*.285,z+.422,.635,.012,.014,'#399b8a')
    }
    if(cy>1){
     for(let j=-2;j<=2;j++){
      const angle=j*.519,u=dx+sin(angle)*.11,v=cy-.043+cos(angle)*.11
      ball(u,v,z+.433,.025,.11,.02,j%2?gold:jade,{rot:[0,0,-angle]})
     }
     ball(dx,cy-.044,z+.446,.083,.04,.016,red)
     box(dx,cy-.14,z+.433,.018,.174,.018,rope)
    }
   }
   box(x+s*.826,1.21,z+.42,.043,2.42,.056,rope)
   // Fire bowl
   const xx=x+s*1.386
   pole([xx,1.098,z+.38],[xx,1.57,z+.706],.041,bark)
   cyl(xx,1.586,z+.705,.124,.06,.153,wood)
   cyl(xx,1.66,z+.705,.14,.14,.046,gold)
   ball(xx,1.75,z+.705,.07,.122,.07,'#ffac40',{glow:2.5})
   cyl(xx+.016,1.887,z+.705,0,.056,.177,'#ffdb74',8,{glow:2})
   light(xx,1.914,z+.836,'#ffab4d',13,3.72)
  }
  box(x,2.522,z+.25,3.026,.145,.68,bark)
  box(x,2.787,z+.261,3.027,.389,.657,blue)
  for(let j=0;j<3;j++)box(x,3+.065*j,z+.28,3.126+.084*j,.065,.714+.041*j,[gold,teal,lime][j])
  for(let s of [-1,1])for(let j=0;j<10;j++){
   const theta=(j/9)**2
   for(let t of [-1,1])box(x+s*(.24+.119*j),2.758+t*.069+.105*theta,z+.598,.098,.122,.034,t<0?(j%2?gold:ivory):(j%2?jade:teal),{rot:[0,0,s*.22]})
  }
  for(const [r,c,d] of [[.207,honey,.621],[.156,red,.655]])ball(x,2.786,z+d,r,r,.042,c)
  box(x,.04,z+.58,2.345,.08,.53,lime)
 }
 function veranda(x,z,w,y){
  for(const s of [-1,1]){
   const u=x+s*w*.47
   pole([u,.01,z],[u,y+.08,z],.08,wood)
   for(const h of [.08,.17,y-.27,y-.19])cyl(u,h,z,.104,.104,.061,h<1?teal:rope)
   pole([u,y-.6,z],[u-s*.46,y,z],.056,wood)
  }
  box(x,y,z,w+.41,.14,.14,bark)
  box(x,y+.22,z-1.18,w+.27,.045,2.58,'#ad6436',{rot:[.126,0,0]})
  for(let j=0;j<w*14;j++){
   const u=x-w/2-.136+j/13
   const a=[u,y+.427,z-2.46],b=[u,y+.075,z+.28+random()*.135]
   pole(a,b,.047,pick([honey,marl,rope,'#ecb06b']))
  }
  for(const s of [-1,0,1])pole([x+s*w*.42,y+.34,z-2.54],[x+s*w*.42,y+.038,z+.556],.066,wood)
 }
 return {wall,ladder,silo,palm,sack,jar,basket,gateway,veranda,random,pick}
}

export function build(k){
 const {wall,silo,palm,sack,jar,basket,gateway,veranda,random,pick}=yardParts(k)
 const {solid,box,ball}=k
 const marl='#d99c63',mud='#c48355',wood='#754029',rope='#c07e3d',red='#ae4225',honey='#f5c16b',ivory='#f7dfae'
 wall(0,-6.5,15.75,1.7,marl)
 solid('back-wall',[-7.88,0,-6.74],[7.88,1.75,-6.26])
 wall(4.973,-4.94,5.64,2.319,mud)
 solid('east-wall',[2.14,0,-5.17],[7.79,2.36,-4.69])
 wall(-5.79,-5.76,3.42,2.079,marl)
 for(const [id,x,z,r,h,tint,side] of [
  ['silo-west',-3.21,-3.87,1.17,3.46,'#de9453',1],
  ['silo-north',-1.25,-5.21,.942,2.852,'#f1b769',1],
  ['silo-east',5.54,-6.35,1.251,3.171,marl,0]
 ]){
  silo(x,z,r,h,tint,side)
  solid(id,[x-r,0,z-r],[x+r,h,z+r])
  if(side)solid(id+'-steps',[x-.148,0,z+.433*r],[x+.633*r+.26,h,z+1.84*r])
 }
 gateway(2.61,-4.156)
 veranda(5.36,-2.36,2.24,2.08)
 veranda(-5.307,-2.298,1.768,1.971)
 palm(-5.143,-5.92,3.631,.183,.32)
 palm(3.94,-5.36,3.796,.194,.557)
 palm(-.31,-7.68,3.06,.137,.46)
 for(let t of [-1,1])box(-3.63+t*.487,.074,-1.986,.143,.148,.862,wood)
 box(-3.63,.169,-1.986,1.421,.067,.903,rope)
 for(let i=0;i<4;i++){
  const count=i>1?1:2
  for(let j=0;j<count;j++){
   const x=-3.635+(count===2?j-.5:0)*.669,y=.364+i*.311
   ball(x,y,-1.978,count===2?.347:.534,.181,.427,i%2?'#e8b877':'#ffd798')
   for(let n of [-1,1])ball(x+n*(count===2?.195:.317),y,-1.978,.021,.156,.365,rope)
  }
 }
 solid('sack-pile',[-4.43,0,-2.24],[-2.83,1.67,-1.63])
 jar(-3.193,-1.289,.931,'#a44528')
 jar(-2.761,-1.251,.544,'#db7940')
 jar(3.365,-1.77,1.086,'#b24a31')
 jar(3.93,-2.21,.923,'#e28f44')
 basket(2.799,-1.568,.363)
 basket(-2.293,.152,.309)
 solid('west-pottery',[-3.555,0,-1.638],[-2.528,.936,-.936])
 solid('east-pottery',[2.437,0,-2.542],[4.31,1.08,-1.207])
 // Close objects frame the walkable apron.
 jar(-3.472,.84,1.122,'#943822')
 jar(-2.973,.856,.733,'#c65628')
 basket(2.71,.94,.448)
 sack(3.28,.697,1.124,'#efb163')
 for(const s of [-1,1]){
  solid((s<0?'west':'east')+'-apron',[s<0?-3.825:2.263,0,s<0?-.167:.26],[s<0?-1.976:3.763,1.23,1.448])
  for(let i=0;i<19;i++)ball(s*(2.076+.595*random()),.017,.32+random()*.936,.018,.015,.031,pick([red,honey,ivory,rope]))
 }
}
