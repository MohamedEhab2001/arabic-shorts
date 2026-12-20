import * as T from 'three'
const mod=x=>import(location.origin+'/'+x+'.mjs')
const {buildScene}=await mod('sdk/environment/kit')
const {camera,lens}=await mod('sdk/direction/index')
const {sample}=await mod('sdk/motion')
const {surface}=await mod('styles/cartoon-world-3d/space')
const draw=surface((width,height)=>Object.assign(document.createElement('canvas'),{width,height}))
const {PI,sin,cos,abs,max,min,sqrt}=Math,V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0)
const room=new T.Group(),moving=new T.Group()
room.add(moving)
const teal='#0f6568',cyan='#38b7ae',cream='#ffdda1',wood='#9e5031',dark='#402136',ochre='#fd9829',red='#b3272b',blue='#153752'
const world=buildScene(T,({box:B,ball:S,cyl:C,rod:R,rng})=>{
 B(0,1.77,-2.44,10,3.6,.12,'#fac98b')
 B(0,.49,-2.35,10,1,.08,'#217773')
 for(let j=0;j<34;j++)B(-4.7+j*.28,.49,-2.3,.023,.92,.035,teal)
 for(let y of [.085,.98,3.15])B(0,y,-2.28,10,.085,.1,wood)
 B(-4.54,1.7,.1,.13,3.6,5.3,'#f4ac74');B(3.7,1.7,.1,.12,3.6,5.3,'#d9875e')
 B(0,3.46,-.17,10,.15,6,'#ffd996')
 for(let j=0;j<21;j++)B(0,-.08,j*.25-2.4,10,.12,.248,j%3?'#c28357':'#aa6d48')
 // Kilim
 B(.39,-.012,.28,5.94,.02,2.41,red)
 for(let k of [-1,1]){
 for(let [n,col] of [dark,cream,ochre,teal].entries())B(.39,-.002+n*.0005,.28+k*(1.15-.05*n),5.89,.001,.04,col)
 for(let j=0;j<18;j++)B(-2.28+j*.31,.001,.28+.83*k,.136,.003,.136,cream,{rot:[0,.785,0]})
 for(let j=0;j<37;j++)B(.39+k*3,-.016,-.87+j*.064,.115,.008,.026,cream)
 }
 for(let j=0;j<5;j++)for(let [a,col] of [teal,cream,red,ochre,dark].entries())B(-1.83+1.09*j,.001+a*.0006,.27,.62-a*.116,.001,.62-a*.116,col,{rot:[0,.785,0]})
 // Balcony, distant roofs behind glass
 B(.42,2,-2.27,1.73,1.96,.08,wood);B(.42,2,-2.22,1.56,1.78,.05,'#86cdd7')
 for(let j=0;j<10;j++){let h=.27+rng()*.6,x=-.28+j*.155
 B(x,1.13+h/2,-2.184,.151,h,.022,j%2?'#9d6653':'#b48667')
 for(let n=0;n<3;n++)B(x,1.2+h*.26*n,-2.16,.06,.077,.01,cream)}
 S(.83,2.5,-2.16,.18,.18,.012,'#fff4ab')
 B(.42,2,-2.134,.055,1.8,.05,wood);B(.42,2,-2.133,1.6,.055,.05,wood)
 B(.42,1.07,-2.1,1.97,.12,.32,cream)
 for(let side of [-1,1])for(let j=0;j<4;j++)C(.42+side*(.74+j*.083),2,-2.04,.088,.128,2.04,j%2?'#f8a73a':'#eb642c',10)
 // Kitchen cabinetry and tiled splashback
 for(let j=0;j<12;j++)for(let k=0;k<5;k++)B(-4.28+j*.246,1+k*.215,-2.22,.24,.206,.042,(j+k)%2?'#aaceaa':'#ffe8b6')
 for(let j=0;j<5;j++){
 let x=-4.02+j*.55
 B(x,.43,-1.84,.545,.86,.82,teal);B(x,.44,-1.421,.473,.7,.035,cyan)
 B(x,2.38,-2,.545,.88,.56,'#ac552d');B(x,2.38,-1.71,.455,.78,.05,'#e18a42')
 for(let y of [.7,2.13])S(x+.15,y,y>1?-1.65:-1.37,.036,.036,.036,cream)
 }
 B(-2.91,.895,-1.84,3,.086,.94,cream)
 for(let j=0;j<4;j++){C(-2+j*.137,1.051,-1.83,.06,.061,.24,[ochre,red,cyan,blue][j],14);C(-2+j*.137,1.18,-1.83,.065,.066,.035,wood)}
 B(-4,.965,-1.74,.75,.07,.53,dark)
 C(-3.98,1.148,-1.75,.24,.185,.28,red);S(-3.98,1.31,-1.75,.246,.078,.246,cream);S(-3.98,1.408,-1.75,.05,.056,.05,dark)
 // Archway and framed geometric wall hanging
 for(let x of [-1.25,-1.08])B(x,1.65,-1.86,.15,3.3,.9,x===-1.25?wood:'#ffc080')
 B(-1.15,3,-.04,.3,.61,4.42,wood)
 for(let x of [1.98,2.86]){
 B(x,2.08,-2.26,.69,.95,.088,wood);B(x,2.08,-2.2,.61,.86,.043,cream)
 B(x,2.09,-2.17,.52,.75,.017,teal);S(x+.076,2.22,-2.145,.163,.163,.022,ochre)
 for(let j=0;j<3;j++)B(x-.16+.16*j,1.91,-2.117,.215,.215,.026,j%2?red:'#dc7235',{rot:[0,0,.78]})
 }
 // Sofa, seat seams and cushions
 B(1.64,.319,-1.65,3.1,.32,1.064,wood)
 for(let x of [.651,1.65,2.64]){
 B(x,.52,-1.61,.97,.177,.976,'#2b9288')
 B(x,.857,-2,.97,.86,.24,'#16787e',{rot:[-.12,0,0]})
 for(let j of [-1,1])S(x+.185*j,.933,-1.865,.04,.04,.035,cream)
 }
 for(let x of [.195,3.11]){
 B(x,.635,-1.632,.285,.48,1.14,teal)
 S(x,.89,-1.62,.15,.09,.57,'#349884')
 B(x,.13,-1.65,.14,.26,.75,wood)
 }
 for(let x of [.68,2.67]){
 B(x,.868,-1.59,.5,.53,.215,x<1?ochre:red,{rot:[-.15,0,.23]})
 B(x,.878,-1.446,.234,.234,.024,cream,{rot:[0,0,1]})
 }
 for(let x of [-.69,3.36]){
 C(x,.238,-1.24,.231,.133,.47,wood);C(x,.452,-1.24,.248,.248,.068,ochre)
 for(let j=0;j<8;j++){let a=j*2.4,h=.6+rng()*.68
 R([x,.45,-1.24],[x+.22*cos(a),h,-1.24+.17*sin(a)],.017,teal)
 S(x+.22*cos(a),h,-1.24+.17*sin(a),.101,.204,.056,j%2?'#499545':'#9ba931',{rot:[.35,a,.58]})}
 }
 for(let x of [-2.32,.42,2.65]){
 C(x,3.116,-.91,.015,.015,.61,dark,8);C(x,2.757,-.91,.07,.254,.24,ochre,16)
 S(x,2.62,-.91,.109,.091,.109,'#fff5be')
 }
})
for(const m of world.meshes){
 let geo=new T.BufferGeometry()
 for(let [k,arr] of [['position',m.positions],['normal',m.normals]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,3))
 geo.setIndex(m.indices);let obj=new T.Mesh(geo);obj.tint=parseInt(m.color.slice(1),16);room.add(obj)
}
const pool={},mat=new T.MeshBasicMaterial()
function mesh(k,pos,dim,col,q){
 let obj=new T.Mesh(pool[k]??=(k==='s'?new T.SphereGeometry(1,14,10):k==='b'?new T.BoxGeometry():new T.CylinderGeometry(1,1,1,12)),mat)
 obj.tint=parseInt(col.slice(1),16);obj.position.fromArray(pos);obj.scale.fromArray(dim)
 if(q)obj.quaternion.copy(q);moving.add(obj);return obj
}
const add=(a,b)=>a.map((v,j)=>v+b[j]),mix=(a,b,p)=>a.map((v,j)=>v+(b[j]-v)*p)
function bead(pos,r,col,q){return mesh('s',pos,typeof r==='number'?[r,r,r]:r,col,q)}
function rod(a,b,r,col){
 let d=new V(...b).sub(new V(...a))
 return mesh('c',mix(a,b,.5),[r,d.length(),r],col,new Q().setFromUnitVectors(up,d.normalize()))
}
function link(a,b,r,col){rod(a,b,r,col);bead(a,r,col);bead(b,r,col)}
function yrot(a){return new Q().setFromAxisAngle(up,a)}
function loc(o,a){return (x,y,z)=>add(o,[x*cos(a)+z*sin(a),y,-x*sin(a)+z*cos(a)])}
const shadow=(x,z,r,h)=>bead([x,.006,z],[r,.003,h],'#60212c')
let t
const step=(a,b)=>sample([[a,0],[b,1]],t)
const k=(...arr)=>sample(arr,t)
function cast(id,x,z,yaw,head,walk,bend,hold){
 const mom=id===0,kid=id===1,bro=id===2
 const rise=step(12,13.5),sit=bro?1-rise:0
 const shirt=[red,'#fd681f','#00a5a0'][id],hair='#251626',skin=['#ffae6d','#f39856','#cb703c'][id]
 const power=step(13,14.35)*(1-step(17.6,19.6))
 const upDown=.012*sin(t*4+id)+.038*abs(sin(walk))-.265*bend-.135*sit+(bro?.09:0)+(mom?.13:0)
 const base=.766+upDown
 const P=loc([x,base,z],yaw),orient=yrot(yaw),tilt=.135*bend+.07*sit
 shadow(x,z,.361,.204)
 for(let sign of [-1,1]){
 let phase=sign*sin(walk),hip=P(.127*sign,0,0),knee=P(sign*.135,-.29+.123*bend+.268*sit,.028+.11*phase+.27*bend+.343*sit)
 let foot=P(.137*sign,-base+.087+.125*max(0,phase)*abs(cos(walk)),.062+.225*sign*sin(walk)+.396*sit)
 shadow(foot[0],foot[2],.164,.124)
 link(hip,knee,.099,blue);link(knee,foot,.08,blue)
 bead(foot,[.104,.09,.163],mom?dark:cream,orient)
 bead(add(foot,[0,-.052,0]),[.1,.035,.158],dark,orient)
 }
 bead(P(0,.184,tilt),[.271,.367,.209],shirt,orient)
 if(mom){
 mesh('c',P(0,-.255,0),[.3,.63,.24],red,orient)
 mesh('c',P(0,-.53,0),[.31,.05,.249],ochre,orient)
 bead(P(0,.01,.16),[.23,.315,.125],cream,orient)
 }else{
 bead(P(0,.31,tilt-.112),[.262,.164,.229],kid?'#be3724':teal,orient)
 for(let side of [-1,1])rod(P(side*.086,.384,tilt+.16),P(side*.069,.193,tilt+.209),.011,cream)
 }
 const neck=P(0,.438,tilt*1.57)
 bead(neck,.133,skin)
 const cr=add(neck,[0,.268,0]),H=loc(cr,head),q=yrot(head)
 bead(H(0,.034,-.055),[.336,.354,.32],mom?blue:hair,q)
 bead(H(0,0,.026),[.295,.313,.287],skin,q)
 if(bro){
 bead(H(0,.242,.011),[.354,.167,.355],red,q)
 bead(H(0,.194,.231),[.343,.028,.29],ochre,q)
 bead(H(0,.414,0),.041,ochre)
 }
 let bl=1
 for(let at of [1.24,3.5,5.39,7.32,10.2,11.76,14.6,16.24,19.33])bl*=min(1,.09+abs(t-at-id*.23)*10)
 if(mom){
 for(let m of [-1,1]){bead(H(.266*m,.026,-.004),[.084,.347,.223],blue,q);link(H(.266*m,-.135,.078),H(m*.044,-.341,.139),.087,blue)}
 bead(H(0,.261,0),[.31,.132,.306],blue,q);bead(H(.1,-.31,.222),.041,ochre)
 }else{
 for(let j=0;j<12;j++){
 let a=j*PI/6
 bead(H(.234*cos(a),.211+.037*sin(3*a+t*2)*.45,.225*sin(a)),bro?.067:.139,hair)
 }
 if(!bro)for(let j=-2;j<=2;j++)bead(H(j*.085,.306+.079*cos(j*.85),.036),.108,hair)
 }
 for(let m of [-1,1]){
 if(!mom)bead(H(.293*m,-.018,.025),.054,skin)
 bead(H(.119*m,0,.282),[.072,.089*bl,.032],'#fff6da',q)
 bead(H(.115*m+.014*sin(t*2+id),-.002,.31),[.043,.067*bl,.019],hair,q)
 if(bl>.38)bead(H(.115*m+.013,.027,.327),.014,'#fff8df')
 let surprise=(bro||mom)?step(11.14,11.5)*(1-step(12,13.5)):0
 link(H(.064*m,.105+.03*surprise,.292),H(.168*m,.116+.042*surprise,.25),.016,hair)
 bead(H(.187*m,-.081,.237),[.043,.017,.01],'#cf5940',q)
 }
 bead(H(0,-.051,.306),.033,skin)
 const smile=step(12.3,13.7)+(kid?.2:0)
 if(t>11.17&&t<12.54&&!kid)bead(H(0,-.145,.28),[.036,.049,.022],dark,q)
 else for(let m of [-1,1])link(H(0,-.153,.278),H(.065*m,-.146+.041*smile,.27),.012,dark)
 for(let sign of [-1,1]){
 let shoulder=P(sign*.236,.323,tilt)
 let wrist=P(sign*.302,-.133,.101)
 if(kid){
 let ready=step(8.3,9.36),end=step(11,11.53),drop=step(11.53,12.5)
 wrist=mix(add(hold,[sign*.085,-.035,sign*-.132]),P(sign*.31,.39,.433),end)
 wrist=mix(wrist,P(sign*.326,-.105,.108),drop)
 wrist=mix(wrist,P(sign*(.4+.085*sin(8*t)),.801,.18),power)
 }else if(mom){
 let wave=sign>0?step(.45,1.36)*(1-step(3.42,4.53)):0
 wrist=P(sign*(.355+wave*.131*sin(t*9)),.063+wave*.71,.31+wave*.045)
 if(sign<0){
 let mug=step(.4,1.8)*(1-step(2.44,3.73))
 wrist=P(-.305+.19*mug,.065+.255*mug,.34)
 let center=add(wrist,[.065,.063,.09])
 mesh('c',center,[.083,.177,.083],cream)
 bead(add(center,[0,.09,0]),[.079,.007,.079],wood)
 }
 }else{
 const view=1-step(5.9,7.18)
 wrist=P(sign*.21,.13+.31*view,.32+.09*view)
 if(sign===1){
 mesh('b',add(wrist,[.015,.092,.054]),[.134,.239,.039],dark,orient)
 bead(add(wrist,[.048,.17,.079]),.017,cream)
 }else wrist=mix(wrist,P(-.49,.81+.106*sin(8*t),.1),power)
 }
 let elbow=add(mix(shoulder,wrist,.5),[.12*sign,-.113,.012])
 link(shoulder,elbow,.087,shirt);link(elbow,mix(elbow,wrist,.79),.073,shirt)
 link(mix(elbow,wrist,.89),wrist,.061,skin);bead(wrist,.083,skin)
 }
}
const eyePath=[[-2.49,1.43,3.12],[-2.56,1.41,3.07],[-2.48,1.37,3.21],[-2.1,1.23,2.79],[-1,1.15,3.4],[-.09,1.26,4.23],[.26,1.11,4.5],[.29,1.12,4.18],[.28,1.04,3.85],[1.35,.94,3.35],[1.4,1.22,4.09],[.89,1.39,4.18],[.51,1.57,4.51],[.21,1.74,5.01],[.05,1.95,5.51],[0,1.84,5.92]]
const targets=[[-2.56,1.18,-.6],[-2.56,1.19,-.5],[-2.46,1.19,-.2],[-2.05,1.13,0],[-.95,1.04,-.1],[0,.98,.2],[.21,.92,.16],[.12,.76,.18],[.12,.687,.44],[1.09,.61,.3],[1.24,.98,-.44],[.83,1,-.23],[.5,.91,0],[.22,.94,-.25],[0,.96,-.1],[0,1,-.11]]
const curve=points=>new T.CatmullRomCurve3(points.map(a=>new V(...a)),false,'catmullrom',.46)
const eyes=curve(eyePath),aim=curve(targets)
export function home({ctx,time,timeline}){
 t=time;moving.clear()
 if(t>14)mesh("b",[0,-.083,3.43],[10,.12,1.41],"#b77850")
 if(t>14)mesh("b",[0,3.46,3.707],[10,.15,1.756],"#ffd996")
 const u=t/20,view=lens(eyes.getPoint(u).toArray(),aim.getPoint(u).toArray(),25,9/16)
 const cam=camera(view,9/16)
 const phase=step(3.47,7.52),x=-2.097+1.217*phase,z=.121+.30*phase
 const bend=step(8.3,10.22)*(1-step(10.72,11.48))
 let hold=[x+.288+.13*phase+.051*bend,.99-.35*bend+.03*sin(phase*PI*8),z+.263*(1-phase)]
 if(t>10.74)hold=mix(hold,[-.41,.64,.42],step(10.74,11))
 const frame=timeline.track[max(0,Math.round((t-11)*24))]
 const ball=t<11?hold:frame[0].slice(0,3)
 const dy=step(13.2,18.8)
 cast(0,-3.053+2.68*dy,-.636,.53+.59*sin(dy*PI),.72+.44*step(3,6),dy*6*PI,0)
 cast(1,x,z,.44+.75*phase-.79*step(13,16),-.72+1.83*step(1.6,3.74)-.99*step(13,15.5),phase*PI*4,bend,hold)
 cast(2,1.62,-1.325+.66*step(12,13.5),-.18,-.2-.78*step(5,7),0,0)
 shadow(ball[0],ball[2],.17,.123)
 const spin=t<11?new Q():new Q(...frame[0].slice(3))
 bead(ball,.16,'#ffcd2b')
 for(let a of [[0,.15,0],[0,-.15,0],[.15,0,0],[-.15,0,0],[0,0,.15],[0,0,-.15]])bead(add(ball,new V(...a).applyQuaternion(spin).toArray()),.036,red)
 for(let j=1;j<7;j++){
 let m=frame[j],pos=m.slice(0,3),q=new Q(...m.slice(3))
 shadow(pos[0],pos[2],.146,.131)
 mesh('b',pos,[.245,.245,.245],[null,cyan,ochre,red,blue,'#99cb48','#f45932'][j],q)
 for(let z of [-.123,.123])bead(add(pos,new V(0,0,z).applyQuaternion(q).toArray()),[.064,.064,.005],cream,q)
 }
 ctx.fillStyle='#ffde9a';ctx.fillRect(0,0,1080,1920)
 draw(ctx,room,cam)
 const g=ctx.createRadialGradient(540,834,350,540,948,1180);g.addColorStop(0,'#fe9e3400');g.addColorStop(1,'#22153b65')
 ctx.fillStyle=g;ctx.fillRect(0,0,1080,1920)
}
