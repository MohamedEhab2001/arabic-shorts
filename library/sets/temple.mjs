// The sanctuary of the first light. All measurements are in metres.
export function templeParts(k){
 const {box,cyl,ball,rod,mesh,lathe,rng,solid,light}=k
 const {PI,sin,cos}=Math
 const ink='#182c33',navy='#103748',lapis='#15556a',teal='#11787a',green='#26b1a5'
 const copper='#915023',gold='#e5a346',pale='#ffd879',dark='#552e21',red='#aa3020',fire='#e35923'
 const stone='#d69a65',cream='#ebba82',sand='#e3a86d',carve='#965830'
 const brass={metal:.46,rough:.36},glaze={metal:.12,rough:.39}
 const both=[-1,1],face=[PI/2,0,0]
 const slab=(x,y,z,w,h,d,c,o)=>box(x,y,z,w,h,d,c,o)
 const disk=(x,y,z,r,t,c,o=brass)=>cyl(x,y,z,r,r,t,c,36,{...o,rot:face})
 const bead=(x,y,z,r,c=gold)=>ball(x,y,z,r,r,r*.72,c,brass)
 function ring(x,y,z,r,w,c,o=brass){
  lathe(x,y,z,[[r-w*.55,-w*.4],[r,-w*.32],[r+w*.4,0],[r+w*.31,w*.35],[r,w*.5],[r-w*.55,w*.3],[r-w*.55,-w*.4]],c,36,{...o,rot:face})
 }
 // Convex, bevelled paint inlays with a ridge down the centre.
 function facet(x,y,z,outline,c,d=.014,o=glaze){
  const v=outline.map(([a,b])=>[x+a,y+b,z])
  const n=v.length
  v.push([x+outline.reduce((s,a)=>s+a[0],0)/n,y+outline.reduce((s,a)=>s+a[1],0)/n,z+d])
  mesh(v,outline.map((_,i)=>[i,(i+1)%n,n]),c,o)
 }
 function petal(x,y,z,angle,len,width,c,depth=.017){
  const X=cos(angle),Y=sin(angle)
  const points=[[0,0],[.47,-.52],[.75,-.38],[1,0],[.75,.38],[.47,.52]]
  facet(x,y,z,points.map(([a,b])=>[a*len*X-b*width*Y,a*len*Y+b*width*X]),c,depth)
 }
 function rosette(x,y,z,r){
  disk(x,y,z,r,.038,copper)
  disk(x,y,z+.022,r*.89,.027,ink)
  ring(x,y,z+.035,r*.96,r*.072,gold)
  ring(x,y,z+.045,r*.82,r*.028,pale)
  for(let i=0;i<16;i++){
   const a=PI*i/8
   petal(x,y,z+.045,a,r*.79,r*.2,i%2?green:gold,r*.095)
  }
  disk(x,y,z+.067,r*.31,.045,gold)
  ball(x,y,z+.092,r*.217,r*.217,r*.116,fire,glaze)
 }
 function lotus(x,y,z,size){
  for(const side of both){
   for(let i=0;i<3;i++)petal(x,y,z+.005*i,PI/2+side*(1.25-.38*i),size*(.81+.08*i),size*.27,[gold,green,lapis][i])
  }
  petal(x,y,z+.022,PI/2,size*1.18,size*.34,pale)
  bead(x,y,z+.035,.1*size,fire)
 }
 function border(x,y,z,w,h,t,c){
  for(const s of both){
   slab(x+s*(w-t)*.5,y,z,t,h,.025,c,brass)
   slab(x,y+s*(h-t)*.5,z,w-2*t,t,.025,c,brass)
  }
 }

 function facade(){
  // Staggered sandstone ashlar, deep jambs and a battered plinth.
  slab(0,2.34,-3.83,14,4.68,.64,carve)
  solid('pylon',[-7,0,-4.15],[7,4.68,-3.34])
  for(const s of both){
   for(let j=0;j<10;j++){
    let x=1.48
    for(let i=0;i<5;i++){
     const w=i===0&&j%2?.66:1.26
     const c=[stone,cream,sand,'#cf9663','#e6ae75'][Math.floor(rng()*5)]
     slab(s*(x+w/2),.237+j*.474,-3.427+rng()*.022,w-.012,.465,.24,c)
     x+=w
    }
   }
   for(const [y,h,d,c] of [[.13,.26,.32,carve],[.28,.06,.36,cream],[.36,.1,.29,sand],[3.73,.18,.38,cream],[3.87,.11,.46,stone],[4.02,.21,.54,sand]]){
    slab(s*4.29,y,-3.29,5.34,h,d,c)
   }
  }
  slab(0,1.58,-3.267,3.34,3.16,.20,'#251e1c')
  solid('gate',[-1.7,0,-3.35],[1.7,3.16,-2.91])
  slab(0,.038,-2.95,3.57,.076,.77,stone)
  slab(0,.084,-3.1,3.32,.026,.45,gold,brass)
  for(const s of both){
   const x=.785*s
   // Paired blue-green leaves with raised bronze bands and joined stiles.
   slab(x,1.578,-3.132,1.55,3.005,.135,navy,glaze)
   for(let i=0;i<9;i++) slab(x+(i-4)*.16,1.57,-3.057,.157,2.914,.022,[lapis,'#135d69','#156579'][i%3],glaze)
   border(x,1.57,-3.022,1.533,2.966,.063,copper)
   border(x,1.57,-3.002,1.495,2.925,.021,pale)
   border(x,1.57,-3.013,1.34,2.804,.019,green)
   for(const [a,b] of [[.28,1.03],[1.18,2.48],[2.63,2.91]]){
    const h=b-a,y=(a+b)*.5
    slab(x,y,-3.031,1.236,h,.044,ink)
    slab(x,y,-3.004,1.157,h-.082,.021,teal,glaze)
    border(x,y,-2.997,1.24,h,.022,gold)
    border(x,y,-2.984,1.131,h-.107,.015,green)
   }
   for(const y of [.195,1.104,2.554,2.993]){
    slab(x,y,-2.971,1.49,.092,.07,dark)
    slab(x,y,-2.924,1.506,.046,.032,gold,brass)
    for(let j=-5;j<=5;j++)bead(x+j*.136,y,-2.902,.022,pale)
   }
   for(let i=-3;i<=3;i++){
    const u=x+i*.141
    facet(u,2.768,-2.975,[[0,-.073],[.055,0],[0,.073],[-.055,0]],i%2?fire:pale)
   }
   for(const side of both){
    const u=x+side*.447
    for(const dir of both)petal(u,1.814+dir*.441,-2.964,(side>0?PI:0)+dir*.15*side,.181,.045,gold)
    for(const dir of both)petal(u,1.814+dir*.441,-2.964,-dir*PI/2,.244,.05,gold)
   }
   rosette(x,1.823,-2.958,.417)
   for(const i of [-1,0,1])lotus(x+i*.329,.429,-2.943,i===0?.377:.225)
   for(const dir of both)slab(x,.382+dir*.021,-2.962,1.031,.012,.015,pale)
   const latch=.204*s
   disk(latch,1.364,-2.945,.116,.064,copper)
   disk(latch,1.364,-2.901,.088,.045,gold)
   ball(latch,1.348,-2.837,.046,.05,.061,pale,brass)
   ring(latch,1.233,-2.792,.122,.035,gold)
   // Pale stone jambs cut with repeating water, sun and life motifs.
   const u=s*1.821
   slab(u,1.555,-3.108,.481,3.11,.562,sand)
   solid('jamb'+s,[u-.24,0,-3.39],[u+.24,3.11,-2.823])
   border(u,1.567,-2.809,.377,2.954,.027,carve)
   border(u,1.567,-2.798,.34,2.92,.011,cream)
   for(let j=0;j<8;j++){
    const y=.315+j*.353
    if(j%3===0){
     ring(u,y+.074,-2.785,.055,.017,carve,{})
     slab(u,y-.052,-2.781,.032,.155,.027,carve)
     slab(u,y-.022,-2.779,.202,.027,.033,carve)
    }else if(j%3===1){
     disk(u,y+.055,-2.799,.077,.031,carve,{})
     disk(u,y+.055,-2.778,.056,.021,fire,{})
     for(let i=-1;i<=1;i++)slab(u+i*.071,y-.074,-2.784,.023,.073,.025,carve,{rot:[0,0,-.47*i]})
    }else{
     for(let row=-1;row<=1;row++)for(let i=0;i<4;i++){
      const at=j=>[u-.126+j*.063,y+row*.076+(j%2?.023:-.023),-2.786]
      rod(at(i),at(i+1),.011,carve,7)
     }
    }
   }
   for(const [y,h,w,c] of [[.117,.234,.567,stone],[.252,.037,.596,cream],[3.024,.131,.531,cream],[2.935,.037,.532,gold]]){
    slab(u,y,-3.09,w,h,.64,c)
   }
  }
  // Winged sun in three registers of individually sculpted feathers.
  slab(0,3.385,-3.029,4.344,.654,.586,cream)
  slab(0,3.385,-2.715,4.173,.523,.063,navy)
  border(0,3.385,-2.669,4.161,.524,.029,gold)
  for(const side of both){
   const v=(u,h)=>[side*u,h]
   for(let i=0;i<17;i++){
    const q=i/17,a=.153+1.64*q,b=.159+1.746*q
    const up=.091+.103*q,down=-.175+.225*q**2
    const p=[v(a,up),v(b,down+.034),v(b+.044,down),v(b+.095,down+.025),v(a+.09,up+.01)]
    facet(0,3.36,-2.64,side<0?p.reverse():p,[teal,gold,green,gold][i%4],.028)
   }
   for(let j=0;j<13;j++){
    const u=.197+.135*j
    petal(side*u,3.44+u*.057,-2.604,side===1?.39:PI-.39,.175,.075,j%3?gold:pale,.023)
   }
   rod([side*.18,3.45,-2.595],[side*1.944,3.574,-2.595],.014,pale,8,brass)
  }
  disk(0,3.387,-2.599,.265,.066,copper)
  ring(0,3.387,-2.53,.245,.038,gold)
  ball(0,3.387,-2.547,.215,.215,.083,fire,glaze)
  for(const [y,h,d,c] of [[3.064,.061,.67,copper],[3.74,.107,.69,stone],[3.827,.075,.775,gold],[3.921,.116,.91,sand],[4.012,.065,1,cream]]){
   slab(0,y,-3.03,4.566+(y-3)*.43,h,d,c)
  }

 }
 // Reed-cluster shafts under flaring lotus capitals.
 function colonnade(x,z,id){
  solid(id,[x-.423,0,z-.423],[x+.423,3.94,z+.423])
  const band=(y,h,r,c,o)=>cyl(x,y,z,r,r,h,c,32,o)
  lathe(x,0,z,[[.46,0],[.46,.146],[.437,.185],[.395,.197],[.382,.224],[.345,.292],[.303,2.84],[.36,3.135],[.524,3.43],[.574,3.54],[.574,3.68]],cream,32)
  for(let i=0;i<22;i++){
   const a=i*PI/11
   const pt=(h,r)=>[x+cos(a)*r,h,z+sin(a)*r]
   rod(pt(.419,.332),pt(2.758,.289),.039,stone,9)
   const v=[pt(3.009,.36),pt(3.321,.512),pt(3.493,.563)]
   for(const s of both)v.push([x+cos(a+s*.134)*.486,3.295,z+sin(a+s*.134)*.486])
   mesh(v,[[0,3,1],[1,3,2],[0,1,4],[1,2,4]],i%2?teal:lapis,glaze)
  }
  for(const [y,h,r,c] of [[.276,.063,.394,gold],[.369,.133,.387,navy],[.438,.029,.391,gold],[.481,.061,.38,teal],
     [.536,.027,.376,copper],[2.697,.062,.344,gold],[2.79,.142,.352,lapis],[2.882,.048,.352,gold],[2.957,.1,.357,teal],
     [3.029,.038,.367,copper],[3.527,.054,.589,gold],[3.614,.133,.592,navy],[3.697,.028,.598,pale]]){
    band(y,h,r,c,c===gold?brass:glaze)
  }
  slab(x,3.799,z,1.199,.18,1.17,stone)
  slab(x,3.935,z,1.273,.094,1.24,cream)
 }
 function drape(x,z){
   // Three-dimensional hanging folds and a weighted, scalloped hem.
   const pt=(u,v,extra=0)=>[x+u*.535+.033*sin(4*v),1.91+v*1.93+.103*u*u+.026*cos(17*u),z+.061*cos(16*u+.7*v)+.093*sin(3*v)+extra]
   rod([x-.68,3.91,z],[x+.68,3.91,z],.031,gold,10,brass)
   for(const [lo,hi,c] of [[0,.034,red],[.034,.047,gold],[.047,.062,navy],[.062,.072,pale],[.072,1,red]]){
    const points=[],faces=[]
    for(let j=0;j<=12;j++)for(let i=0;i<=40;i++){
     points.push(pt(i/20-1,lo+(hi-lo)*j/12))
     const n=points.length-1
     if(i*j)faces.push([n-42,n-41,n],[n-42,n,n-1])
    }
    mesh(points,faces,c,{rough:.96})
   }
   for(const u of [-.93,.93])for(let j=0;j<10;j++)rod(pt(u,j/10,.009),pt(u,(j+1)/10,.009),.009,gold,6)
   for(let i=0;i<=12;i++){
    const [a,b,c]=pt(i/6-1,0)
    cyl(a,b-.057,c,.009,.028,.117,gold,8)
   }
   const y=2.625
   ring(x,y,z+.194,.272,.016,gold)
   lotus(x,y-.15,z+.206,.31)
   disk(x,y+.391,z+.174,.076,.032,pale)
   for(let j=0;j<3;j++)bead(x,y-.364-.072*j,z+.15,.022)
 }
 function torch(x,z,id){
  solid(id,[x-.238,0,z-.238],[x+.238,1.275,z+.238])
  lathe(x,0,z,[[.246,0],[.244,.056],[.213,.11],[.133,.183],[.144,.261],[.068,.33],[.072,.849],[.136,.965],[.097,1.007],[.133,1.037],[.276,1.112],[.298,1.197],[.26,1.184],[.22,1.109]],dark,24,brass)
  for(const [y,h,r,c] of [[.09,.025,.228,gold],[.237,.065,.147,teal],[.299,.031,.121,pale],[.37,.032,.087,gold],[.816,.027,.092,gold],[.948,.065,.138,teal],[.986,.027,.134,gold],[1.131,.042,.297,copper],[1.185,.026,.31,gold]]){
   cyl(x,y,z,r,r,h,c,24,brass)
  }
  cyl(x,1.152,z,.255,.25,.045,'#e85d12',24,{glow:.65})
  for(let i=-2;i<=2;i++){
   const h=(.37+rng()*.174)*(1-.19*Math.abs(i)),a=i*.075
   const phase=rng()*PI
   for(const core of [false,true]){
    const v=[],f=[]
    // Each tongue curves along an independent taper. The second, smaller
    // surface is the incandescent core slightly forward of the amber shell.
    for(let j=0;j<=10;j++){
      const t=j/10
      const u=x+a+.021*sin(8*t+phase)+.052*t*t
      const r=.101*(1-t**1.24)*(core?.61:1)+.001
      for(let l=0;l<10;l++){
        const d=l*PI/5
        v.push([u+r*cos(d),1.15+t*h*(core?.67:1),z+.69*r*sin(d)+(core?.075:0)])
        if(j){
          const q=(l+1)%10+10*j,n=l+10*j
          f.push([n-10,n,q],[n-10,q,q-10])
        }
      }
    }
    mesh(v,f,core?'#ffc036':'#fa540c',{glow:core?3.4:1.8})
   }
   if(i%2===0)ball(x+a+.05,1.21+h,z,.009,.018,.009,'#ffae31',{glow:2.3})
  }
  light(x,1.65,z+.255,'#ff8e2c',8,3.85)
 }
 function urn(x,z,h,c){
   lathe(x,0,z,[[.124,0],[.117,.068],[.187,.246],[.228,.555],[.191,.695],[.106,.791],[.091,.908],[.129,.969],[.128,1],[.089,1],[.078,.859]].map(([r,y])=>[r*h,y*h]),c,24,glaze)
   for(const y of [.511,.585,.64,.96])cyl(x,y*h,z,(y>.9?.132:.226)*h,(y>.9?.128:.226)*h,.021*h,gold,24,brass)
 }
 return {facade,colonnade,drape,torch,urn,rosette,lotus}
}

export function build(k){
 const {facade,colonnade,drape,torch,urn}=templeParts(k)
 const teal='#11787a',red='#aa3020',lapis='#15556a'
 facade()
 for(const s of [-1,1]){
  colonnade(s*2.744,-2.282,'lotus'+s)
  colonnade(s*4.483,-2.1,'outer'+s)
  drape(s*3.52,-1.465)
  torch(s*2.334,.662,'brazier'+s)
  urn(s*2.99,-.104,1.097,s>0?teal:red)
  urn(s*3.18,.232,.594,s>0?red:lapis)
 }
}
