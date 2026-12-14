// Local coordinates are centred on each illustration. All animation is seekable.
export const ink="#21172e", paper="#fff6db", red="#ff5045", gold="#ffca28",
  green="#22de9c", lilac="#b5a1ff", blue="#5740ef", pink="#ff9ac5";
const tau=Math.PI*2;
let c, titleFont;
export function bind(ctx, font){
  titleFont=font==="Alexandria"?"Alexandria":font==="Cairo"?"Cairo":"Title";
  c=ctx; c.lineJoin=c.lineCap="round";
}
export function place(x,y,r,s,draw){
  c.save(); c.translate(x,y); c.rotate(r); c.scale(s,s); draw(); c.restore();
}
function paint(fill,w,edge){
  if(fill){c.fillStyle=fill;c.fill();}
  if(w){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
export function oval(x,y,a,b,color,w=12,edge=ink){
  c.beginPath();c.ellipse(x,y,a,b,0,0,tau);paint(color,w,edge);
}
export function box(x,y,w,h,r,color,line=12,edge=ink){
  c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);paint(color,line,edge);
}
export function path(d,color,w=12,edge=ink){
  const p=new Path2D(d);
  if(color){c.fillStyle=color;c.fill(p);}
  if(w){c.lineWidth=w;c.strokeStyle=edge;c.stroke(p);}
}
export function bodyText(str,x,y,size,color=ink,width=930){
  text(str,x,y,size,color,width,0,ink,true);
}
export function text(str,x,y,size,color=ink,width=930,stroke=0,edge=ink,body=false){
  c.font=titleFont==="Alexandria" ? "700 "+size+"px "+(body?"Cairo":"Alexandria") : size+"px "+titleFont;
  c.textBaseline="middle";c.textAlign="center";
  c.direction=/[\u0600-\u06ff]/.test(str)?"rtl":"ltr";
  if(stroke){c.strokeStyle=edge;c.lineWidth=stroke;c.strokeText(str,x,y,width);}
  c.fillStyle=color;c.fillText(str,x,y,width);
}
export function star(x,y,r,color=gold,n=12,spin=0){
  c.beginPath();
  for(let i=0;i<2*n;i++){
    const a=i*Math.PI/n+spin,v=r*(i%2?.76:1);
    c.lineTo(x+Math.cos(a)*v,y+Math.sin(a)*v);
  }
  c.closePath();paint(color,10,ink);
}
export function shine(x,y,s){
  place(x,y,0,s,()=>path("M0 -55 Q7 -7 43 0 Q7 7 0 55 Q-7 7 -43 0 Q-7 -7 0 -55",paper,6));
}
export function eyes(t,look=0){
  for(const a of [-1,1]){
    oval(44*a,0,43,58,paper,9);
    oval(44*a+look,Math.sin(t*5)*5,17,26,ink,0);
    oval(44*a+look+5,-9,6,8,paper,0);
  }
}
export function envelope(t,color=green){
  box(9,20,530,346,40,ink);
  box(0,0,530,346,40,color);
  path("M-246 156L-57 -4Q0 -41 57 -4L246 156",null);
  path("M-258 -149L-28 18Q0 40 28 18L258 -149Q-261 -149 -258 -149",null);
  place(0,-74+Math.sin(t*9)*7,.02,.96,()=>eyes(t,19*Math.cos(5*t)));
  path("M-36 57Q0 90 36 57Q0 144 -36 57",paper,8);
}
export function pizza(t){
  oval(0,13,205,205,ink);
  oval(0,0,205,205,"#df7a35");oval(0,0,177,177,red,7);oval(0,0,161,161,gold,0);
  for(let i=0;i<8;i++)place(0,0,i*tau/8,1,()=>{
    path("M0 0L0 -201",null,6);
    oval(44,-108,30,30,"#ec403a",6);
    oval(35,-118,7,6,"#ff987a",0);
    oval(20,-54,12,12,green,4);
    path("M52 -149l13 4M21 -186l20 3",null,7,paper);
  });
}
export function slice(t){
  path("M-204 -160Q0 -267 204 -160L65 106Q49 124 41 104L40 171Q26 212 10 171L8 146L-27 217Z",gold);
  path("M-211 -121Q-273 -143 -223 -207Q0 -314 223 -207Q272 -152 205 -121Q0 -208 -211 -121","#f09940");
  for(const [x,y] of [[-119,-91],[113,-99],[-24,112],[0,-118]])oval(x,y,32,32,red,7);
  place(-6,-44,0,.88,()=>eyes(t,12*Math.sin(t*7)));
  path("M-44 23Q0 41 42 21Q1 94 -44 23",paper,8);
}
export function coin(t){
  oval(0,10,105,105,ink);oval(0,0,105,105,gold);
  oval(0,0,81,81,"#ffac18",6);
  text("$",0,10,157,paper,120,8);
  shine(65,-70,.62+.22*Math.sin(t*10));
}
export function store(t){
  box(12,22,655,495,25,ink);box(0,0,655,495,25,gold);
  box(0,54,554,312,15,ink);
  for(let i=-2;i<3;i++)box(i*103,53,10,285,0,"#483759",0);
  place(0,100+Math.sin(6*t)*18,0,.88,()=>{
    box(0,129,284,185,88,red);
    oval(0,0,117,111,"#ffae76");
    place(0,-12,0,.73,()=>eyes(t,11));
    path("M0 44Q-47 11 -78 57Q-45 74 0 55Q44 77 78 57Q45 8 0 44",ink,5);
    path("M-89 -76L-94 -113C-170 -121 -148 -231 -71 -209C-51 -277 57 -271 68 -205C154 -230 161 -116 95 -110L92 -76Z",paper);
  });
  box(0,219,712,70,10,red);
  box(0,274,652,45,4,paper);
  for(let i=-4;i<=4;i++){
    const x=i*82;
    path("M"+(x-41)+" -186 l"+(28-i*7)+" -102 h75 l"+(-21+i*7)+" 102 q-41 65 -82 0",i%2?red:paper,8);
  }
  place(0,-303,.11*Math.sin(3*t),.57,()=>pizza(t));
}
export function scooter(t){
  for(const x of [-185,199])place(x,99,t*12,1,()=>{
    oval(0,0,78,78,ink);oval(0,0,52,52,paper,7);
    path("M-44 0H44M0 -44V44",null,9);oval(0,0,16,16,gold,5);
  });
  box(-202,-135,216,170,16,gold);
  place(-199,-124,-.15,.29,()=>slice(t));
  path("M-271 74Q-259 -64 -99 -64L-47 41H61L141 -132L202 -114L152 44Q144 88 72 88H-12L-68 67Z",red);
  path("M95 -132H193L224 27M112 64Q195 -59 292 62Z",red);
  oval(203,-126,29,36,gold,9);
  path("M-81 -132L13 -91L2 9H42",null,46);
  path("M-103 -148L-34 -298L41 -256L5 -112Z",green);
  path("M-13 -237L38 -166L121 -137",null,48);
  path("M-13 -237L38 -166L121 -137",null,26,green);
  oval(0,-337,100,94,"#ffb87d");
  place(54,-336,0,.56,()=>eyes(t,13));
  path("M-107 -299Q-157 -454 -1 -449Q82 -447 117 -366H-34L-34 -295Z",red);
  path("M-84 -385Q-67 -422 -25 -421",null,14,paper);
}
export function slip(t,amount,label){
  path("M-284 -340H284V302L241 337L200 302L160 337L120 302L80 337L40 302L0 337L-40 302L-80 337L-120 302L-160 337L-200 302L-240 337L-284 302Z",paper);
  place(0,-219,.1,.37,()=>pizza(t));
  for(let i=-4;i<=4;i++)box(i*56,-108,33,7,1,ink,0);
  bodyText(label,0,-33,72,ink,510);
  text(amount,0,106,173,ink,510);
  for(let i=0;i<47;i++)box(-229+i*10,233,2+(i*17%7),76,0,ink,0);
}
