// Flat optical illustrations. Distances are exaggerated for readability.
export function optics({ctx:c,time:t,seconds:s,progress:p,props:{i},thumbnail}){
 const N='#102A43',O='#FF8A24',B='#FFF5E4',S='#FFCB74',W='#FFFEF5',T='#138F92',A='#ACEEE8',F='#EC5940',D='#071C34';
 const {sin,cos,PI,exp}=Math,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>cl(x)**2*(3-2*cl(x)),move=(l,r)=>ease((p-l)/(r-l)),pop=x=>ease(x*1.35);
 t*=.62;
 c.lineCap=c.lineJoin='round';
 // Blur the complete object, keeping the foreground sharp as the lens arrives.
 function defocus(radius,draw){
  if(radius<.25){draw();return}
  const dest=c, buffer=new OffscreenCanvas(1080,1920);
  c=buffer.getContext('2d');
  c.setTransform(dest.getTransform());c.direction='rtl';
  c.lineCap=c.lineJoin='round';
  try {draw()} finally {c=dest}
  c.save();c.resetTransform();c.filter='blur('+radius+'px)';
  c.drawImage(buffer,0,0);c.restore();
 }
 const group=(x,y,k,angle,fn)=>{c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);fn();c.restore()};
 function paint(a,f,b,w=7){if(f){c.fillStyle=f;c.fill(a)}if(b){c.lineWidth=w;c.strokeStyle=b;c.stroke(a)}return a}
 function path(d,...args){return paint(new Path2D(d),...args)}
 function rect(x,y,w,h,r,...args){let a=new Path2D();a.roundRect(x,y,w,h,r);return paint(a,...args)}
 function dot(x,y,r,col,b,w,ry=r){let a=new Path2D();a.ellipse(x,y,r,ry,0,0,7);return paint(a,col,b,w)}
 function line(points,col=N,w=7){let a=new Path2D();points.forEach(([x,y],j)=>j?a.lineTo(x,y):a.moveTo(x,y));paint(a,null,col,w)}
 function label(str,x,y,size,col=N,font='Alexandria',width=945){c.fillStyle=col;c.font='700 '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,width)}
 function tag(str,x,y,width,col=N,fg=B){rect(x-width/2,y-48,width,96,40,col);label(str,x,y-5,51,fg,'Cairo',width-38)}
 function sparkle(x,y,k,col=O){group(x,y,k,0,()=>path('M0 -45 Q5 -5 36 0 Q4 5 0 45 Q-5 6 -36 0 Q-6 -5 0 -45',col))}
 function ping(x,y,color){dot(x,y,15,color,W,4);c.save();let q=(t*1.25)%1;c.globalAlpha=1-q;dot(x,y,19+q*46,null,color,6);c.restore()}
 function title(a){label(a,540,398+26*(1-pop(s*1.7)),94)}
 function street(){
  c.save();c.clip(rect(30,539,1020,828,120,'#BDEBE7'));
  dot(828,717,125,'#FFCF78');
  for(let j=0;j<12;j++){
   let x=120*j-90-(t*15)%120,y=728+83*sin(j*8);
   rect(x,y,107,460,8,j%3?'#78BEC1':'#97D3D0');
   for(let b=0;b<3;b++)for(let a=0;a<3;a++)rect(x+11+32*a,y+23+48*b,17,26,3,'#CEE8D9');
  }
  rect(0,1050,1100,350,0,'#446277');rect(0,1062,1100,26,0,W);
  for(let j=0;j<9;j++)rect(j*215-215+(t*160)%215,1266,134,18,5,S);
  c.restore();
 }
 function bus(x,y,k,hide=false){
  group(x,y,k,0,()=>{
   dot(0,297,333,'#102A4355',null,0,34);
   for(let side of [-1,1]){
    rect(side*219-49,159,98,149,23,D);
    line([[side*276,-167],[side*346,-167],[side*346,-84]],N,19);
    rect(side*346-23,-112,46,93,17,O,N,9);
   }
   rect(-304,-279,608,538,66,O,N,13);
   rect(-281,-247,562,354,44,N);
   if(!hide)route(0,-174,1);
   rect(-260,-101,520,186,27,'#76CFD1');
   path('M-252 42 L-112 -99 H-34 L-211 83 H-229 Q-253 80 -252 42 M-171 83 L12 -99 H60 L-122 83Z','#B6E9DE');
   path('M70 84 Q70 5 151 5 Q222 5 223 84',N);
   dot(149,-22,46,'#BB6034',N,7);
   path('M93 -31 Q100 -96 180 -66 Q203 -55 195 -29Z',N);
   for(let j of [134,165])dot(j,-20,5,N);
   line([[135,0],[147,4],[160,0]],B,4);
   for(let j of [-1,1]){
    line([[j*220,82],[j*122,42],[j*50,42]],N,10);
    rect(j*200-64,146,128,62,22,W,N,9);
    dot(j*225,177,16,S);
   }
   for(let j=0;j<3;j++)rect(-91,146+j*24,182,12,6,N);
   rect(-290,234,580,34,14,N);rect(-65,228,130,46,7,B,N,6);
  })
 }
 function route(x,y,k){group(x,y,k,0,()=>{rect(-187,-64,374,130,18,D);label('38',0,-3,114,S)})}
 function city(){
  const intro=i===0, last=i===10;
  title(intro?'38 ولا 39؟':last?'الحق اركب!':'أهو… 38!');
  street();
  const zoom=intro?.75+.29*move(0,.85):last?.93+.23*move(0,.64):1.04;
  const x=last?540-1040*move(.68,1):540,y=935+5*sin(8*t);
  const reveal=intro?0:last?1:move(.10,.52);
  defocus(14*(1-reveal),()=>bus(x,y,zoom));
  if(!last&&!intro){
   const cy=766+770*(1-reveal);
   group(307,cy,1,-.18*(1-reveal),()=>{
    for(let j of [-1,1]){
     rect(236*j-212,-164,424,328,113,'#FFFFFF0D',N,24);
     line([[236*j-157,-68],[236*j-106,-112]],W,15);
    }
    path('M-24 -8 Q0 -34 24 -8',null,N,24);
    line([[-510,-112],[-449,-99]],N,30);line([[510,-112],[449,-99]],N,30);
   });
   if(reveal>.95)for(let j of [-1,1])sparkle(540+j*412,625,1+.25*sin(t*8),W)
  }
  if(intro)for(let j of [-1,1])group(540+385*j,677+20*sin(t*4+j),.8+.2*sin(t*4+j),j*.2,()=>label('؟',0,0,156,N));
  if(last&&p>.68)for(let j=0;j<4;j++)line([[660+j*30,884+j*56],[966,884+j*56]],W,12);
 }
 if(thumbnail&&i===0){
  label('إزاي النضارة',540,415,110);
  group(540,593,1,-.055,()=>{
   rect(-269,-96,538,192,46,O,N,9);label('بتشتغل؟',0,-3,106,N)
  });
  group(0,259,1,0,()=>{
   street();c.save();c.filter='blur(17px)';bus(540,913,1.2);c.restore();
   c.save();c.clip(rect(224,534,632,349,117,null));bus(540,913,1.2);c.restore();
   rect(224,534,632,349,117,'#FFFFFF09',N,34);
   line([[0,641],[224,657]],N,34);line([[856,657],[1080,641]],N,34);
   line([[264,647],[324,582]],W,20);sparkle(848,559,1.6,W);
  });
  return
 }
 if([0,1,10].includes(i)){city();return}
 if(i===2||i===11){
  const bye=i===11;
  const q=bye?move(.15,.43):move(.30,.52);
  const halo=386+6*sin(t*3);
  dot(540,930,halo,'#FFE3BA');
  dot(540,930,halo+24,null,'#FFD28C',4);
  for(let j of [-1,1]){
   sparkle(540+j*355,710+14*sin(t*3+j),.85+.11*cos(t*5+j),O);
   sparkle(540+j*300,1215, .61,N);
  }
  if(!bye){
   const y=1330;
   group(540,y,1.4-.4*q,0,()=>tag('جهبذ',0,0,245,O,N));
   c.save();c.globalAlpha=q;label('إزاي النضارة بتشتغل؟',540,418,85);c.restore();
  }else{
   label('جهبذ',540,420,112,N);
   for(let j of [-1,1])sparkle(540+j*220,420, .6+q*.44,O);
  }
  return
 }
 // A hand-built LED destination display: each emitter is a point source.
 const glyph=['11110 01110','00001 10001','00001 10001','01110 01110','00001 10001','00001 10001','11110 01110'];
 function leds(q){
  rect(-429,-305,858,610,58,N,D,13);
  for(let row=0;row<7;row++)for(let col=0;col<11;col++){
   let x=(col-5)*68,y=(row-3)*72;
   dot(x,y,20,'#233F57');
   if(glyph[row][col]!=='1')continue;
   dot(x,y,16+q*30,'#FFAA2680');
   dot(x,y,12+q*22,S);
  }
 }
 if(i===3){
  title('قِصر النظر');
  let z=move(.20,.90), k=1+z*2.25;
  c.save();c.clip(rect(52,545,976,754,70,N));
  group(540-204*(k-1),916,k,0,()=>leds(0));c.restore();
  ping(744,916,F);line([[744,870],[744,709],[620,709]],W,5);
  tag('نقطة ضوء',490,709,297,O,N);
  tag('الرقم 38',540,1364,310);return
 }
 if(i===7){
  title('لما البُقع تتداخل');
  let q=move(.22,.78);
  group(540,912,.98+.09*move(0,1),0,()=>{
   defocus(14*q,()=>leds(q));
  });
  tag(q<.5?'نقط منفصلة':'رقم مشوّش',540,1350,390,q<.5?T:N);
  return
 }
 const show=i===8?move(.36,.68):i===9?1:0;
 const early=i===4?0:i===5?move(.04,.5):1-show;
 const focus=934-140*early, incoming=71+18*show, endY=incoming*(934-focus)/(focus-455);
 title(({4:'جـوّه العين',5:'قبل الشبكية!',6:'نقطة ولا بُقعة؟',8:'عدسة مُقعّرة',9:'على الشبكية!'})[i]);
 const cy=893;
 // Draw the corneal bulge, iris and crystalline lens in section.
 function eye(){
  path('M895 -70 Q970 -94 1090 -176 L1090 -63 Q1010 -21 927 9Z',S,N,10);
  path('M336 -134 C474 -392 876 -382 953 -110 Q985 0 953 110 C876 382 474 392 336 134 Q208 0 336 -134Z',W,N,12);
  path('M420 -179 C550 -335 844 -290 919 -91 Q953 0 919 91 C844 290 550 335 420 179 Q315 0 420 -179Z','#D6F4EF');
  path('M707 -281 C1008 -238 1008 238 707 281',null,O,20);
  path('M336 -134 Q208 0 336 134 Q297 0 336 -134Z',A);
  for(let a of [-1,1]) {
   c.save();c.scale(1,a);
   path('M344 124 Q368 122 383 86 L414 112 L411 171 Q365 165 344 124',T,N,7);
   path('M408 124 Q453 171 499 139 L464 107Z','#408D9D',N,6);
   c.restore()
  }
  path('M456 -128 Q376 0 456 128 Q546 0 456 -128Z','#89DCD8',N,7);
  path('M452 -90 Q415 -4 452 95',null,W,7);
  line([[20,0],[935,0]],'#102A4333',3);
 }
 function rays(){
  const col=i===4||i===9||show===1?T:F;
  for(let m of [-1,0,1]){
   const points=[[12,m*71],[162,m*71],[455,m*incoming],[934,-m*endY]];
   c.save();
   const front=i===4?move(.04,.61):1;
   c.beginPath();c.rect(0,-155,960*front,310);c.clip();
   line(points,W,15);line(points,col,7);
   for(let b=0;b<3;b++){
    let x=12+922*((t*.49+b/3)%1);
    let y=m*(x<162?71:x<455?71+(incoming-71)*(x-162)/293:incoming*(focus-x)/(focus-455));
    dot(x,y,7,W,col,4)
   }
   c.restore();
  }
  if(i!==4||p>.59)ping(focus,0,col)
 }
 const zoom=i===6?move(.03,.56):0;
 c.save();c.clip(rect(16,510,1048,766,72,'#FFEACD'));
 group(0-1162*zoom,cy,1+1.24*zoom,0,()=>{
  eye();
  if(i>=8){
   group(162,-650*(1-show),1,0,()=>{
    path('M-54 -190 Q14 0 -54 190 L54 190 Q-14 0 54 -190Z',A,N,9);
    line([[-28,-166],[20,-166]],W,10);
   })
  }
  rays();
  if(i===6){dot(934,0,7,'#E4542C99',F,2,Math.max(4,endY));}
 });
 c.restore();
 if(i===6){
  tag('نقطة',662,613,203);
  line([[662,661],[662,737],[617,843]],N,5);
  tag('بُقعة',850,1179,190,F,W);
  line([[850,1131],[850,1073],[930,982]],N,5)
 }else{
  const text=i===8?'بتفرّق الأشعة':i===5?'تجمّع بدري':i===9?'نقطة واضحة':'الشبكية';
  const xx=i===8?254:i===5?680:795;
  tag(text,xx,598, i===8?396:345);
  line([[xx,646],[xx,684],i===8?[165,699]:i===5?[792,848]:[914,783]],N,6);
  if(i!==8)dot(i===5?792:914,i===5?848:783,9,N);
 }
 if(i===8){
  if(p<.48){
   c.save();c.globalAlpha=1-move(.31,.48);
   rect(50,519,980,737,76,N);
   group(540,890,1.32+.09*sin(t*4),0,()=>{
    path("M-77 -227 Q45 0 -77 227 L77 227 Q-45 0 77 -227Z",A,W,6);
    for(let a of [-1,1]){
     line([[195*a,0],[55*a,0],[93*a,-36]],O,15);
     line([[55*a,0],[93*a,36]],O,15);
    }
   });c.restore()
  }
  tag('أرفع في النص',540,1369,415,N);
 }else if(i===6){
  tag('الضوء اتفرّق تاني',540,1369,519,N)
 }else tag(i===5?'قِصر النظر':i===9?'بالنضّارة':'تركيز سليم',540,1369,382,i===5?N:T);
}
