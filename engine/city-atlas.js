// Reusable SVG miniatures for illustrated maps. Coordinates are SVG pixels.
(() => {
'use strict';
const {sin}=Math, ink='#0b1831', gold='#ffcf67', paper='#ffe9b9';

const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const seed=i=>Math.abs(sin(383.9*i+1)*98732)%1;
const path=(d,c='none',stroke='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`;
const circ=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const group=(x,y,z,body,deg=0)=>`<g transform="translate(${x} ${y}) rotate(${deg}) scale(${z})">${body}</g>`;
const fade=(a,body)=>`<g opacity="${a}">${body}</g>`;
const text=(x,y,size,s,c=paper)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="Cairo" font-weight="900" text-anchor="middle" fill="${c}">${s}</text>`;
const gradient=(id,colors)=>`<linearGradient id="${id}" x2="0" y2="1">${colors.map(([a,c])=>`<stop offset="${a}" stop-color="${c}"/>`).join('')}</linearGradient>`;
// Illustrated atlas, north up. Relative geography only: the Nile's banks
// changed over the centuries. Each town is a miniature, not a street plan.
const poly=(pts,c)=>`<polygon points="${pts}" fill="${c}"/>`;
const oval=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
function palms(x,y,z){
 return group(x,y,z,oval(9,2,18,4,'#47371545')+path('M0 0Q-6 -24 3 -44','none','#81472d',5)+
 rep(7,i=>group(3,-43,1,path('M0 0Q7 -16 31 -6L20 -5L23 -4L10 -4Z',i%2?'#285f46':'#548245'),i*51)));
}
function house(x,y,z,n){
 const h=17+Math.floor(25*seed(n)),c=['#f0b46d','#ffe5ad','#e89854','#f3c187'][n%4];
 return group(x,y,z,poly('-12,1 35,-5 56,3 9,10','#75452770')+
 path(`M-22 0v-${h}l27 6v${h}Z`,c)+path(`M5 6v-${h}l19 -8v${h}Z`,'#9c5336')+
 group(0,-h,1,poly('-22,0 -3,-8 24,-2 5,6','#fff0bf')+poly('-16,0 -3,-5 17,-2 5,3','#d79351'))+
 path('M-16 -2v-8q3 -6 6 0v10Z','#60372b')+path('M-6 '+(10-h)+'h6v7h-6ZM11 '+(10-h)+'l6 -3v7l-6 3Z','#563736'));
}
function spire(x,y,z){
 return group(x,y,z,path('M-10 0V-63H-14V-69H-7V-97H-10V-103H-5V-111L0 -123 5 -111V-103H10V-97H7V-69H14V-63H10V0Z','#ffdf9b','#89472e',1.6)+
 path('M2 0V-63H10V0ZM1 -69V-97H7V-69Z','#ad6634')+path('M-14 -65H14M-10 -100H10M-4 -56V-43M-4 -87V-77','none','#583629',3));
}
function quarter(fort){
 const wall=fort?path('M-171 -18L-52 -77 163 -38 175 35 -32 88 -171 49Z','#b27643','#804126',5):'';
 return oval(12,18,201,79,'#58391230')+oval(1,10,186,75,'#dca561')+wall+
 rep(3,j=>rep(9,i=>house((i-4)*35+16*seed(i+j*23)-8,-23+j*30+16*seed(i*33+j)+Math.abs(i-4)*3,.79+.39*seed(i+j*9),i+9*j)))+
 group(fort?2:-20,-3,1.13,
 path('M-73 -1v-41L15 -23V17Z','#ffdf9d')+path('M15 17V-23L73 -44V-4Z','#bd683d')+
 poly('-73,-42 -14,-63 73,-44 15,-23','#fff0c0')+poly('-50,-42 -12,-56 51,-44 13,-30','#c27c49')+
 rep(6,i=>group(i*14-69,i*2.8-24,1,path('M0 18V7Q4 -2 9 7V18Z','#633a30')))+
 spire(-63,-35,1)+spire(61,-32,.82)+
 (fort?path('M-38 -48Q-46 -78 -17 -94L-5 -108 7 -94Q36 -78 28 -48Q-4 -36 -38 -48Z','#187e78','#724833',2)+path('M-4 -104Q22 -64 5 -44Q32 -43 29 -60Q27 -82 -4 -104','#125360')+circ(-5,-110,4,gold):spire(5,13,.67)))+
 rep(6,i=>house(i*52-137,64+seed(i)*10,.88,i+51))+
 (fort?path('M-176 23L0 67 173 15V47L0 102 -176 56Z','#c06332','#6d4029',2)+path('M-176 23L0 67 173 15','none','#ffdb8a',8)+
 rep(5,i=>group((i-2)*85,96-Math.abs(i-2)*23,1,path('M-11 0v-44h23V0Z','#ffb964','#87402e',2)+path('M4 -42H12V0H4Z','#9e432a')))+path('M-10 101V83Q0 62 10 83V101Z','#562c24'):'')+
 palms(-157,44,.94)+palms(-132,63,.62)+palms(154,13,1.12)+palms(176,29,.8);
}
function boat(x,y,t,z){
 return group(x,y+sin(3*t)*3,z,oval(0,6,36,6,'#16466280')+path('M-42 -9Q0 0 37 -13L23 3H-24Z','#63332a')+path('M4 -6V-79','none','#693c2e',3)+path('M0 -75L-37 -17L-1 -9Z','#fff5c7')+path('M9 -62L34 -20L8 -13Z','#ffda82'),4*sin(t));
}
function valley(t){
 const river='M162 -180 C68 194 376 285 245 569 S80 1000 172 1208 S355 1470 166 2020';
 const island='M128 871Q99 960 119 1066T175 1213Q189 1154 160 1053T128 871Z';
 const fields=rep(20,j=>rep(10,i=>group(i*87-204+(j%2)*18,j*95+22,1,
 path('M0 0L81 -6L87 74L4 84Z',['#96b26b','#7a9d56','#babc6e','#e1bb68','#669455'][(i*13+j*23+Math.floor(seed(j*i)*9))%5])+
 (i%2?path('M12 6l5 71M28 4l5 72M44 2l5 72M60 0l5 71','none','#fff2a440',3):''),-7)));
 return `<defs>${gradient('sand',[[0,'#d29b54'],[.55,'#ffe1a2'],[1,'#d49850']])}
 <clipPath id="farms">${path('M-400 -10H575Q360 139 621 363T534 702Q414 843 692 1110T502 1721L438 2000H-400Z','#fff')}</clipPath>

 <linearGradient id="aqua"><stop stop-color="#36c1bd"/><stop offset=".47" stop-color="#096da1"/><stop offset="1" stop-color="#21afbd"/></linearGradient></defs>
 <rect x="-800" y="-100" width="2900" height="2300" fill="url(#sand)"/>`+
 rep(11,i=>group(1100+sin(i*2.5)*126,i*169+seed(i)*80,.64+.64*seed(i),path('M-250 69Q-103 42 -66 -7L20 -59 148 -75 380 -3V126Z','#d49851')+path('M-250 69L-66 -7 20 -59 9 -8 -53 21Z','#f4c97a')+path('M20 -59L94 -17 158 83 9 -8Z','#b97640')))+
 rep(48,i=>path('M'+(530+seed(i)*610)+' '+(seed(i+40)*1900)+'q48 -26 128 -15','none','#c7914c55',3))+
 `<g clip-path="url(#farms)"><rect width="760" height="1920" fill="#b8b367"/>${fields}</g>`+
 path(river,'none','#4a804b',271)+path(river,'none','#bfd076',239)+path(river,'none','#ffeabb',214)+path(river,'none','#56d8cf',196)+path(river,'none','url(#aqua)',179)+
 rep(48,i=>{const y=i*40,x=i<14?159+125*sin(i*.126):i<29?137+109*(1-sin((i-14)*.143)):155+110*sin((i-29)*.23);
 return path('M'+(x+23*sin(i*3+t)-23)+' '+y+'q15 4 35 0','none','#b4f5eb88',3)})+
 path(island,'#9aad54','#fce4a6',6)+palms(137,1040,.72)+palms(154,1130,.55)+
 rep(11,i=>palms([308,351,395,422,437,409,387,318,312,282,271][i],130+i*80,.58+.45*seed(i+19)))+
 boat(275,498-14*t,t,.95)+boat(68,1054-11*t,t,.66)+boat(212,1317-9*t,t+2,1.1);
}
function compass(){
 return group(916,198,.74,circ(0,0,74,ink)+circ(0,0,68,paper)+circ(0,0,64,ink)+
 rep(8,i=>group(0,0,1,poly('0,-58 10,-2 0,0 -10,-2',i%2?'#a8794b':gold),i*45))+
 poly('0,-89 17,14 0,0 -17,14','#f55a32')+circ(0,0,8,paper)+text(0,126,44,'شمال',ink));
}

// Keep cartographic coordinates in the episode so each map uses its own geography.
function town(x,y,{fortified=false,scale=1}={}){
 return group(x,y,scale,quarter(fortified));
}
function camera(content,{center=[540,960],anchor=[540,960],zoom=1}={}){
 const [x,y]=center;
 return `<g transform="translate(${anchor.join(' ')}) scale(${zoom}) translate(${-x} ${-y})">${content}</g>`;
}
window.CityAtlas = Object.freeze({town,boat,palms,house,compass,camera,nileValley:valley});
})();
