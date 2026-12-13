// The same lateen sail appears from shore, over the bloom, and at sunset.
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const {sin,cos,PI}=Math;
const ease=x=>.5-.5*cos(PI*Math.max(0,Math.min(1,x)));
const hash=i=>Math.abs(sin(i*99.37+4.2)*8375)%1;
const grad=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const txt=(x,y,s,c,str)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Cairo" font-weight="900" font-size="${s}" fill="${c}">${str}</text>`;
const ink='#0a2b41', sand='#ffda82';
function dhow(x,y,z,t) {
 return `<g transform="translate(${x} ${y+6*sin(2*t)}) scale(${z}) rotate(${1.8*sin(2*t)})">
 <ellipse rx="326" ry="21" fill="#022740" opacity=".45"/>
 <path d="M-295 -89 Q30 -40 314 -129 L211 -1 H-215Z" fill="#532939"/>
 <path d="M-286 -78 Q20 -18 291 -109 L269 -80 Q0 -4 -263 -54Z" fill="#dd6639"/>
 <path d="M-296 -93 Q25 -42 317 -133" stroke="#ffb748" stroke-width="12" fill="none"/>
 <path d="M-30 -69V-490 M-241 -148L110 -579" stroke="#53302c" stroke-width="13"/>
 <path d="M-212 -174L104 -559Q${76+10*sin(t)} -313 223 -165Q21 -102 -212 -174" fill="#fff8db"/>
 <path d="M104 -559Q30 -281 -212 -174Q-43 -141 23 -162Q46 -300 104 -559" fill="#f5cf88"/>
 <path d="M-170 -175L64 -470M-78 -160L80 -494M33 -151L90 -480" fill="none" stroke="#b16f3b" opacity=".28" stroke-width="3"/>
 <path d="M-220 -161L-287 -94 M104 -559L311 -136 M-217 -171L-34 -86" stroke="#583027" stroke-width="4" fill="none"/>
 <path d="M112 -572q-55 ${24*sin(5*t)} -115 29l42 18-34 21 107 -18" fill="#cf4329"/>
 <path d="M-211 -85l6 -45q18 -16 39 3l16 49" fill="#133644"/><circle cx="-189" cy="-142" r="15" fill="#70382b"/><path d="M-207 -142q12 -36 34 -8" fill="white"/>
 ${rep(8,i=>`<circle cx="${-186+i*55}" cy="${-32-(i-2)**2*1.36}" r="6" fill="#f6b549"/>`)}
 </g>`;
}
function sea(t,mode,p){
 const end=mode==='returning',cross=mode==='sailor',h=cross?797:855;
 const x=cross?150+732*p:end?320+505*p:397+238*p;
 const y=cross?1080:1055;
 return `<defs>${grad('water',end?'#5297a9':'#086398',cross?'#102e4b':'#13d2c8')}${grad('sky','#283666','#fb8b67')}</defs>
 ${end?'<rect width="1080" height="1000" fill="url(#sky)"/><circle cx="711" cy="717" r="142" fill="#ffe799"/>':''}
 <path d="M0 ${h}v-90l107 36 94 -58 114 63 105 -24 82 45 101 -17 156 27 134 -59 90 24 97 -50v103Z" fill="#a76153"/>
 <path d="M0 ${h}v-53l119 26 99 -12 113 27 213 -10 231 5 142 -43 163 37v26Z" fill="#664259"/>
 <rect y="${h}" width="1080" height="1200" fill="url(#water)"/>
 ${cross?rep(18,i=>`<path transform="translate(${i%3*490-60+sin(i+t)*60} ${950+Math.floor(i/3)*137+60*cos(i)}) rotate(-7)" d="M-392 0Q-182 -62 -23 -36T323 -18Q125 53 -10 36T-392 0" fill="${['#ad4128','#ec7540','#722f24'][i%3]}" opacity=".85"/>`):''}
 ${rep(120,i=>`<path d="M${hash(i)*1220-120+24*sin(t+i)} ${h+5+hash(i+250)**2*1050}h${15+hash(i+170)*116}" stroke="${i%4?'#bcfff2':'#ffe69f'}" stroke-width="${2+i%6}" stroke-linecap="round" opacity="${.22+.19*sin(i+3*t)}"/>`)}
 ${rep(4,i=>`<path transform="translate(${(t*64+90*i)%1360-110} ${603+sin(i*2)*64})" d="M-29 ${-12+sin(5*t+i)*10} Q-10 -8 0 6 Q13 -9 29 ${-12+sin(5*t+i)*10}" fill="none" stroke="${ink}" stroke-width="5"/>`)}
 ${rep(10,i=>`<ellipse cx="${x-i*35}" cy="${y+6+sin(t+i)*7}" rx="${49+13*cos(i+t)}" ry="5" fill="#eefffd" opacity=".62"/>`)}
 ${dhow(x,y,cross?.94:end?.44:.69,t)}
 ${cross?'':`<path d="M0 1270 Q330 ${1300+sin(t)*20} 580 1490T1080 1500V1920H0" fill="#f5cc86" stroke="#f9ffdf" stroke-width="28"/>
 <path d="M-35 1700 Q167 1184 96 715" stroke="#75432b" stroke-width="57" fill="none"/>
 ${rep(10,i=>`<g transform="translate(95 718) rotate(${-147+i*30+3*sin(i+t)})"><path d="M0 0Q178 -119 395 54Q219 -13 0 0" fill="${i%2?'#09463e':'#136651'}"/>${rep(9,j=>`<path d="M${j*33+34} ${-20-26*sin(j*.43)}l38 ${60-j*3} -15 -46" fill="#0c5847"/>`)}</g>`)}`}`;
}
export function seaLabel({project,progress:p}){
 const [x,y]=project([35.7,25.4]);
 return `<g opacity="${1-ease((p-.55)*6)}" transform="translate(${x} ${y}) rotate(58)">${txt(0,15,45,'white','البحر الأحمر')}</g>`;
}
function water(t){
 return `<defs>${grad('deep','#15bbbe','#022949')}</defs><rect width="1080" height="1920" fill="url(#deep)"/>
 ${rep(7,i=>`<path d="M${i*200+75*sin(i+t)} 0l-500 1710 620 -1710" fill="white" opacity=".045"/>`)}
 ${rep(64,i=>`<circle cx="${hash(i)*1080+12*sin(i+t)}" cy="${1920-((hash(i+100)*1920+t*42)%1920)}" r="${3+i%9}" fill="none" stroke="white" stroke-width="3" opacity=".28"/>`)}`;
}
function cells(t,z){
 return `<g transform="translate(540 865) scale(${z})">
 ${rep(6,i=>`<g transform="translate(${i===3?0:240*sin(i*4)} ${(i-3)*257}) rotate(${(i===3?-10:cos(i)*43)+5*sin(t+i)})" opacity="${i===3?1:.52}">
 ${rep(23,j=>`<g transform="translate(${(j-11)*43} ${36*sin(j*.33+t+i)}) rotate(${14*cos(j*.33+t+i)})">
 <rect x="-22" y="-33" width="46" height="66" rx="13" fill="${i===3?'#cfe979':'#82deb0'}" stroke="#15554a" stroke-width="4"/>
 <rect x="-16" y="-27" width="32" height="54" rx="9" fill="${i===3?'#869632':'#278677'}"/>
 <path d="M-8 -18v21" stroke="#f3ffbc" stroke-width="6" stroke-linecap="round"/><circle cy="14" cx="6" r="6" fill="#123f33"/></g>`)}
 </g>`)}
 </g>`;
}
export function dive({progress:p,time:t}){
 return water(t)+cells(t,.045+.19*p)+`<circle cx="540" cy="865" r="${420-240*p}" stroke="white" fill="none" stroke-width="7"/>`;
}
function microscope(p,t){
 const z=.235+1.05*ease(p*3.1)+p*.12;
 const a=(-10+5*sin(t+3))*PI/180;
 const off=36*sin(11*.33+t+3)*z, cx=540-off*sin(a), cy=865+off*cos(a);
 return water(t)+`<defs><clipPath id="scope"><circle cx="540" cy="865" r="444"/></clipPath>${grad('field','#12656a','#062233')}</defs>
 <circle cx="540" cy="865" r="461" stroke="#fdda87" stroke-width="10" fill="#0a3147"/>
 <circle cx="540" cy="865" r="444" fill="url(#field)"/>
 <g clip-path="url(#scope)">${cells(t,z)}</g>
 <g opacity="${ease((p-.53)*6)}">
 <path d="M532 702L${cx} ${cy}" fill="none" stroke="white" stroke-width="6"/><circle cx="${cx}" cy="${cy}" r="13" fill="#ffdc65" stroke="white" stroke-width="5"/>
 <rect x="352" y="610" width="360" height="110" rx="27" fill="${sand}"/>${txt(532,684,52,ink,'خلية واحدة')}
 </g>`;
}
function surface(age,t){
 const shift=ease((age-5.81)/2.05);
 const colors=['#9d392b','#d25230','#f08449','#6e3526'];
 return water(t)+`<g transform="rotate(-23 540 854)">
 ${rep(15,i=>{
 const z=(.18+.68*ease((age-hash(i)*2.3)/2.15))*(.6+.51*hash(i+80));
 return `<g transform="translate(${(i%3)*435+45+48*sin(i*39+t*.5)} ${330+Math.floor(i/3)*289+80*cos(i*21+t*.49)}) scale(${z})">
 ${rep(14,j=>`<path transform="translate(${(hash(i*28+j)-.5)*305} ${(j-7)*17+12*sin(i+j+t)}) scale(${.45+hash(j+i)} ${.4+hash(i+44+j)})" d="M-209 2Q-127 -45 -70 -24T64 -19T204 -8Q162 4 142 19T20 26T-123 26Z" opacity=".76" fill="${hash(i*47+j)<shift?colors[j%4]:['#497153','#76a952','#c4c059','#8e983c'][j%4]}"/>`)}
 ${rep(23,j=>`<path d="M${hash(j+i)*520-260} ${(j-11)*12}h${3+hash(i-j)**3*49}" stroke="#ffe29a" opacity=".53" stroke-width="6" stroke-linecap="round"/>`)}
 </g>`})}
 </g>`;
}
export function redSea({sceneId:id,progress:p,time:t}){
 if(id==='thread')return microscope(p,t);
 if(id==='grow'||id==='change')return surface((id==='change'?4.637:0)+p*4.637,t);
 return sea(t,id,p);
}
