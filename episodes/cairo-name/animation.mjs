// A night over Cairo, a schematic map of the Nile and a manuscript retelling.
const {sin,cos,PI}=Math, ink='#0b1831', gold='#ffcf67', paper='#ffe9b9', red='#af412b';
const ramp=x=>.5-.5*cos(PI*Math.min(1,Math.max(0,x)));
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const seed=i=>Math.abs(sin(383.9*i+1)*98732)%1;
const path=(d,c='none',stroke='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`;
const circ=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const group=(x,y,z,body,deg=0)=>`<g transform="translate(${x} ${y}) rotate(${deg}) scale(${z})">${body}</g>`;
const fade=(a,body)=>`<g opacity="${a}">${body}</g>`;
const text=(x,y,size,s,c=paper)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="Cairo" font-weight="900" text-anchor="middle" fill="${c}">${s}</text>`;
const label=(x,y,w,msg,fg=paper,bg=ink,sz=49)=>group(x,y,1,`<rect x="${-w/2}" y="-59" width="${w}" height="105" rx="27" fill="${bg}" stroke="${fg}" stroke-width="2"/>`+text(0,13,sz,msg,fg));
const star=(x,y,r,c)=>group(x,y,r,path('M0 -1L.19 -.2 1 0 .19 .2 0 1 -.19 .2 -1 0 -.19 -.2Z',c));
const gradient=(id,colors)=>`<linearGradient id="${id}" x2="0" y2="1">${colors.map(([a,c])=>`<stop offset="${a}" stop-color="${c}"/>`).join('')}</linearGradient>`;
function sky(t,dawn=false){
 return `<defs>${gradient('sky',[[0,ink],[.27,dawn?'#286580':'#1c2955'],[.46,dawn?'#e99060':'#784469'],[.6,'#ffb660'],[1,ink]])}</defs><rect width="1080" height="1920" fill="url(#sky)"/>`+
 rep(95,i=>fade(.58+.37*sin(i+3*t),star(seed(i)*1080,seed(i+100)*952,3+seed(i+300)**5*12,paper)));
}
function mars(x,y,r,t){
 const pits=[[62,-41,12],[-35,45,15],[-52,23,6],[25,18,14],[49,28,6],[-30,-42,8],[4,-28,3],[9,-36,4]];
 return group(x,y,r/100,`<defs><radialGradient id="planet" cx=".28" cy=".22" r=".8"><stop stop-color="#ffc07a"/><stop offset=".58" stop-color="#ea603b"/><stop offset="1" stop-color="#812332"/></radialGradient><clipPath id="disc"><circle r="100"/></clipPath></defs>`+
 rep(5,i=>fade(.05,circ(0,0,109+i*7+3*sin(2*t),'#ff7042')))+circ(0,0,101.4,'#ffbd86')+circ(0,0,100,'url(#planet)')+
 `<g clip-path="url(#disc)">`+group(20*sin(.44*t),0,1,fade(.35,path('M-140 1Q-85 16 -63 -10T-19 6L-11 24 43 37 53 57Q8 40 3 54L-34 22 -66 19 -97 33Z M20 -90L35 -60 19 -40 54 -15 73 -21 100 0 122 -71Z','#a73d37'))+
 rep(pits.length,i=>{let [u,v,s]=pits[i];return fade(.35,circ(u,v+1,s,'#ffce88')+circ(u,v,s,'#a2342b')+circ(u+1,v+2,s*.78,'#d55438'))})+
 fade(.44,path('M-29 -84Q6 -77 38 -96L10 -110 -55 -96Z','#ffe6c7')),-18)+
 path('M-99 23 A100 100 0 0 0 85 -55 Q98 89 -99 23','#5f1d3377')+'</g>');
}
function tower(x,y,z,c){
 return group(x,y,z,path('M-35 0L-27 -223H-40L-44 -244H-22V-323L-31 -343H-17V-371Q-17 -385 0 -403Q17 -385 17 -371V-343H31L22 -323V-244H44L40 -223H27L35 0Z',c)+path('M0 -398V-445','none',c,5)+circ(0,-423,6,c)+rep(3,i=>path('M-8 '+(-305+88*i)+'q8 -18 16 0v34h-16Z',gold))+path('M-39 -238H39M-27 -340H27','none','#e19b55',5));
}
function dome(x,y,z,c){
 return group(x,y,z,path('M-119 0V-126H-98Q-119 -209 -36 -253L0 -287 36 -253Q119 -209 98 -126H119V0Z',c)+path('M0 -283V-341','none',c,6)+circ(0,-317,9,c)+path('M-99 -132H99','none','#de9452',7)+rep(5,i=>path('M'+(i*38-84)+' -87q8 -20 16 0v42h-16Z',gold)));
}
function town(t,base,z,c,layer){
 return group(540,base,z,rep(22,i=>{
 const h=60+seed(i+85*layer)*170;
 return group(i*75-830,0,1,path('M0 0V-'+h+'h81V400H0Z',c)+rep(3,j=>fade(.42+.4*sin(t*2+i+j),path('M'+(14+j*22)+' '+(24-h)+'v21h10v-21Z',gold))));
 })+tower(-366,0,1.36,c)+tower(311,-97,.88,c)+dome(152,-84,1.18,c)+dome(-230,-55,.69,c)+tower(463,-27,1.59,c)+path('M-1000 0H1000V1300H-1000Z',c));
}
function gate(z,t){
 const blocks=rep(5,j=>rep(8,i=>path('M'+(-700+167*i-(j%2)*80)+' '+(-j*56)+'h163v-52h-163Z',j%2?'#a4573e':'#b36143')));
 return group(540,1210,z,blocks+rep(2,i=>group(i?291:-291,0,1,
 path('M-108 200V-415H108V200Z','#d0884f')+path('M10 200V-415H108V200Z','#93422e')+
 rep(4,j=>path('M'+(-109+60*j)+' -414v-49l18 -15 18 15v49Z','#e7a761'))+
 rep(7,j=>path('M-108 '+(-360+56*j)+'h216','none','#6f3e34',3))+path('M-24 -257v-63q11 -29 22 0v63Z',ink)))+
 path('M-179 200V-338H179V200Z','#d89152')+path('M-139 90V-146Q-139 -218 0 -288Q139 -218 139 -146V90Z',ink,paper,10)+
 rep(5,i=>path('M'+(-170+i*74)+' -336v-40l19 -18 19 18v40Z','#d89152'))+
 rep(2,i=>group(i?100:-100,-173,1,path('M0 0V60','none',gold,3)+circ(0,67,10,gold),sin(3*t)*6))+
 path('M-780 0H780V1000H-780Z','#291d33'));
}
function city(t,z,dawn){
 return sky(t,dawn)+(dawn?circ(540,665,228,'#ffe09a'):mars(548,589,182+10*sin(2*t),t))+
 town(t,1145,.84,'#79405a',1)+town(t,1280,z,'#372644',2)+town(t,1510,z*1.19,ink,3)+
 rep(5,i=>group((150+170*i+t*90)%1300-130,764+50*sin(i),.8,path('M-39 '+(-12-10*sin(6*t+i))+'Q-14 -15 0 1Q14 -15 39 '+(-12-10*sin(6*t+i)),'none',ink,6)));
}
// Illustrated atlas, north up. Relative geography only: the Nile's banks
// changed over the centuries. Each town is a miniature, not a street plan.
const poly=(pts,c)=>`<polygon points="${pts}" fill="${c}"/>`;
function plan(atlasKit,t){
 const pull=ramp((t-4.55)/3.42),z=1.70-.70*pull;
 const x=422+118*pull,y=1088-182*pull;
 const build=ramp((t-7.6)/1.15),line=ramp((t-6.42)/1.49);
 const atlas=atlasKit.nileValley(t)+
 `<path d="M486 944Q497 827 658 656" fill="none" stroke="#fff2b8" stroke-width="24" stroke-dasharray="${line*400} 420" pathLength="400"/>
 <path d="M486 944Q497 827 658 656" fill="none" stroke="#b43a20" stroke-width="12" stroke-dasharray="${line*400} 420" pathLength="400" />`+
 fade(ramp((t-7.65)*5),poly('621,654 674,636 655,689','#b43a20'))+
 atlasKit.town(486,1102,{scale:1.04})+
 fade(build,atlasKit.town(685,537,{fortified:true,scale:build}))+
 group(173+11*(z-1),896,1/z,text(0,0,45,'النيل','#fffbe1'),-79);
 return atlasKit.camera(atlas,{center:[x,y],anchor:[540,902],zoom:z})+
 label(540+(486-x)*z,902+(1102-y)*z+104*z+44,365,'الفسطاط',paper,ink,68)+
 fade(ramp((t-8.29)*3),label(596,316,433,'القاهرة الفاطمية',paper,'#8b2d22',50));
}
function mapType(t,atlas){
 const reveal=ramp((t-4.82)*3);
 return atlas.compass()+fade(1-reveal,label(507,247,489,'مصر قبل القاهرة',paper,ink,55))+
 fade(reveal,label(298,200,303,'٩٦٩ م',gold,ink,71))+
 fade(ramp((t-6.69)*4)*(1-ramp((t-7.83)*4)),label(617,340,384,'جوهر الصقلي',paper,ink,49));
}
export function manuscript({time:t,progress:p}){
 const a=ramp((t-13.63)*3);
 return group(540,850+170*(1-ramp(5*p)),.94+.08*p,
 path('M-416 -437H416V420H-416Z','#ffedbc','#9e5c32',9)+
 path('M-381 -402H381V384H-381Z','none','#9d562f',4)+
 rep(2,i=>group(0,i?-440:419,1,path('M-433 -34H433V34H-433Z','#e6bb72','#7b442a',8)+path('M-414 -14H414','none','#fff1be',8)))+
 text(0,-233,68,'رواية المقريزي',ink)+path('M-315 -165H315','none','#b27738',5)+
 rep(4,i=>group(0,-108+i*39,1,rep(12,j=>path('M'+(j*51-308)+' 0q22 -8 44 0','none','#bd9158',7))))+
 text(0,137,54,'الاسم الأول',ink)+fade(a,text(0,291,104,'المنصورية',red)),3-6*p);
}
export function cairo({sceneId:id,time:t,progress:p,atlas:atlasKit}){
 if(id==='sky')return city(t,1+.11*p,false);
 if(id==='north')return plan(atlasKit,t);
 if(id==='change')return town(t,1080,.79,'#713348',1)+gate(.91+.14*p,t);
 if(id==='rise'){
  const height=ramp((t-20)/3.5);
  return sky(t)+mars(657-116*height,1090-535*height,95+55*height,t)+town(t,1190,.84,'#452c48',2)+
  path('M0 1162H1080V1920H0Z','#21182b')+rep(3,j=>rep(8,i=>{
    const f=ramp((t-22.85-.66*j-.078*i)*3);
    return fade(f,group(i*171-91-(j%2)*85,1185-j*91-245*(1-f),1,path('M0 0h164v-85H0Z','#b85c3f')+path('M0 -85L21 -105H185L164 -85Z','#ffbc71')+path('M164 -85L185 -105V-20L164 0Z','#742f31')));
  }));
 }
 if(id==='orbit'){
  const z=ramp((t-28.5)/2.7);
  return sky(t)+group(540,748,1-.45*z,rep(2,j=>group(0,0,1,`<ellipse rx="494" ry="${213+75*j}" stroke="#ffcf6799" stroke-width="4" fill="none"/>`+circ(494*cos(t+j),(213+75*j)*sin(t+j),12,gold),j?27:-27)))+mars(540,748-195*z,308-z*158,t)+town(t,1660-450*z,.94,ink,2);
 }
 return city(t,1.13-.19*p,true);
}
export function lettering({sceneId:id,time:t,atlas}){
 if(id==='north')return mapType(t,atlas);
 if(id==='change'){
  const flip=ramp((t-17.73)/.96);
  return label(540,266,530,'المعز لدين الله',gold,ink,61)+
   `<g transform="translate(540 560) scale(1 ${Math.abs(cos(PI*flip))})">`+label(0,0,546,flip<.5?'المنصورية':'القاهرة',ink,gold,79)+'</g>';
 }
 if(id==='rise')return label(540,246,550,'إحدى روايات الاسم',gold,ink,51);
 if(id==='orbit')return label(540,245,392,'المريخ',gold,ink,60)+fade(ramp((t-27.16)*3),label(540,1105,524,t<30.7?'قاهر الفلك':'القاهرة',ink,gold,78));
 const reveal=ramp((t-36.41)*4);
 return t<34.64?label(540,297,664,'رواية غير مؤكدة',gold,ink,67):
 text(540,282,96,'القاهرة',gold)+fade(reveal,text(540,414,93,'المنتصرة'));
}
