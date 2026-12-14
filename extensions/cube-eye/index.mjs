// Character API 1. All poses are seekable, including during parallel rendering.
export function draw(ctx, {time=0,seconds=time,look={},thumbnail=false,mouth,accent="#FF8A24",ink="#102A43"}) {
  const cream="#FFF5E4", orange=accent, dark="#071D34", sun="#FFBE64";
  const {expression:e="curious", motion="natural"}=look;
  const surprise=e==="surprised", focus=e==="serious", wave=e==="smile";
  const a=thumbnail||motion==="still"?0:motion==="calm"?.45:motion==="lively"?1:.76;
  const t=a?time:0, s=a?seconds:.6, {sin,cos,exp,PI}=Math;
  const path=(d,c,k,w=3)=>{
    const p=new Path2D(d);
    if(c){ctx.fillStyle=c;ctx.fill(p)}
    if(k){ctx.strokeStyle=k;ctx.lineWidth=w;ctx.stroke(p)}
    return p;
  };
  const oval=(x,y,w,h,c)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*PI);ctx.fill();
  };
  const line=(d,c,w)=>path(d,null,c,w);
  const bounce=a*exp(-6*s)*sin(15*s), hover=a*sin(4.6*t);
  ctx.save();
  ctx.scale(.91,.91);
  ctx.lineCap=ctx.lineJoin="round";
  oval(0,91,49+4*hover,5+hover,"rgba(16,42,67,.13)");
  ctx.translate(0,-2+4*hover-8*bounce-(surprise?6:0));
  ctx.rotate((surprise?.07:wave?.055:focus?-.04:-.105)+a*.035*sin(t*3)+bounce*.1);
  ctx.scale(1-.055*bounce,1+.08*bounce);
  // Folded lid, side and front share one silhouette.
  path("M-70 -38 Q-70 -48 -60 -52 L-28 -66 Q-20 -70 -10 -68 L56 -59 Q70 -57 70 -43 L70 35 Q70 47 58 52 L36 62 Q29 65 18 64 L-55 55 Q-70 53 -70 39Z",ink,dark,4);
  path("M-68 -39 L-43 -34 L-43 54 L-56 52 Q-68 51 -68 38Z","#1C4665");
  path("M-68 -38 Q-68 -47 -59 -50 L-27 -64 Q-20 -68 -10 -66 L56 -57 Q67 -55 68 -44 L68 -14 Q30 -51 -42 -21 L-68 -27Z",orange);
  path("M-66 -44 L-27 -63 Q-20 -67 -10 -65 L56 -56 L31 -44 Q25 -41 16 -42Z",sun);
  path("M-68 -39 Q-68 -45 -64 -46 L-43 -42 L-43 -21 L-68 -27Z","#E16522");
  line("M-41 -38 L-41 43 Q-41 51 -36 54",dark,3);
  line("M-59 -47 L-25 -62 Q-20 -64 -12 -63 L8 -60",cream,2.4);
  line("M-60 30 L-60 40 Q-60 44 -55 45 L-50 46","#43718A",2.8);
  ctx.translate(11,0);
  // Eye aperture follows the lid, iris stays circular.
  const blink=a?Math.max(0,1-Math.abs((t+.65)%2.81-1.48)*10):0;
  const h=(surprise?36:focus?21:30)*(1-blink);
  ctx.save();ctx.translate(0,-5);ctx.rotate(.06);
  if(h>2){
    const eye=path('M-47 0 Q-4 '+(-2*h)+' 47 0 Q4 '+(2*h)+' -47 0Z',cream,ink,3);
    ctx.clip(eye);
    const x=focus?10:surprise?0:wave?2:-9+14*a*(.5+.5*Math.tanh(9*sin(s*4-2)));
    const y=focus?-5:surprise?1:wave?0:-4;
    oval(x,y,25,25,orange);
    oval(x,y,17,17,dark);
    oval(x-6,y-7,5.7,5.7,"white");oval(x+7,y+4,2.4,2.4,cream);
  }else line("M-40 0 Q0 12 40 0",cream,4);
  ctx.restore();
  ctx.save();ctx.translate(0,-bounce*4);
  line(focus?"M-27 -35 Q-4 -27 22 -35":surprise?"M-19 -43 Q-1 -52 16 -44":wave?"M-24 -37 Q-8 -46 9 -40":"M-32 -34 Q-21 -46 1 -41",dark,4.4);
  ctx.restore();
  for(const x of [-37,30])for(const i of [0,5])line('M'+(x+i)+' 20 l-2 4',orange,2.4);
  const open=Math.min(1,Math.max(0,mouth?.open||0)),wide=mouth?.wide||0;
  ctx.save();ctx.translate(0,33);ctx.rotate(.07);
  if(surprise) oval(0,4,6+wide*3,7+open*5,cream);
  else if(open<.065&&!wave)line(focus?"M-7 5 Q0 1 7 5":"M-11 0 Q0 12 13 -1",cream,3.6);
  else {
    ctx.scale(.8+.35*wide,(wave?.74:.32)+open*.76);
    const lip=path("M-18 0 Q-17 -3 -12 -2 Q0 0 14 -3 Q20 -4 17 2 Q13 18 0 18 Q-13 18 -18 0",dark);
    ctx.clip(lip);oval(0,-2,17,7,cream);oval(2,18,12,7,"#FF875B");
  }
  ctx.restore();ctx.translate(-11,0);
  // Gloves have independent pivots so the wrist stays planted while waving.
  function glove(x,y,angle,side,pose){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(side,1);
    path("M-10 6 L10 6 L11 15 Q0 21 -11 15Z",orange,dark,3);
    const shapes={
      hello:"M-12 6 L-20 -6 C-23 -13 -17 -16 -12 -10 L-9 -7 L-12 -23 C-13 -30 -5 -31 -4 -24 L-2 -14 L-1 -29 C0 -36 8 -34 7 -27 L6 -14 L10 -23 C14 -30 20 -25 17 -19 L13 -8 Q21 -16 23 -10 Q25 -6 16 5 Q6 16 -12 6Z",
      point:"M-12 6 L-21 -4 Q-24 -14 -14 -11 L-7 -6 L-8 -29 C-8 -39 3 -39 3 -29 L4 -14 Q10 -17 13 -11 Q22 -12 18 1 Q14 15 -12 6Z",
      rest:"M-12 6 Q-22 -3 -14 -10 Q-12 -19 -2 -16 Q5 -19 10 -13 Q21 -11 16 1 Q12 14 -12 6Z"
    };
    path(shapes[pose],cream,dark,3);
    line(pose==="rest"?"M-14 -8 Q-1 -11 -4 0 L-9 2":"M-9 -7 Q1 -7 3 1",ink,2.2);
    ctx.restore();
  }
  const k=a*cos(5*t);
  if(wave)glove(-73,30+k*3,-.47,-1,"rest");
  else if(surprise)glove(-70,28+k*2,-.3,-1,"hello");
  else if(focus)glove(-73,25+k*2,-.45,-1,"rest");
  else glove(-15,51+k*2,.78,-1,"rest");
  if(wave)glove(74,-12+3*k,.38+.48*a*sin(13*s),1,"hello");
  else if(focus)glove(76,-2+4*k,.48+.12*k,1,"point");
  else if(surprise)glove(70,27+k*2,.24,1,"hello");
  else glove(73,36+k*4,.45,1,"rest");
  ctx.restore();
}
