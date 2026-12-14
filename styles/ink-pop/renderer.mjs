import {bind,ink,paper,red,gold,green,lilac,blue,pink,place,oval,box,path,text,bodyText,star,shine,eyes,envelope,pizza,slice,coin,store,scooter,slip} from "./art.mjs";

const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>1-(1-clamp(n))**3;
const pop=n=>1+2.6*(clamp(n)-1)**3+1.6*(clamp(n)-1)**2;
const palette={alert:green, unread:lilac, cash:gold, shop:paper, ask:blue, ride:green, stamp:pink,
  calendar:blue, offer:red, ad:gold, bill:lilac, send:gold, delivered:green, read:pink, quiz:blue, total:green};
let ctx,footer;
export async function setup({stage,width,height,brand,timeline}){
  stage.width=width;stage.height=height;
  ctx=stage.getContext("2d"); bind(ctx,timeline.theme?.font);
  footer=document.querySelector("footer");
  footer.style.setProperty("--accent",brand.accent || gold);
  for(const sc of timeline.scenes)if(!Object.hasOwn(palette,sc.shot))throw Error("Unsupported shot "+sc.shot);
  const paired=timeline.theme?.font==="Alexandria";
  footer.style.fontWeight=paired?"700":"900";
  await Promise.all([document.fonts.load(paired?"700 132px Alexandria":"132px Title"),
    document.fonts.load(footer.style.fontWeight+" 59px Cairo")]);
}
function burst(t){
  ctx.save();ctx.globalAlpha=.11;
  place(540,877,t*.14,1,()=>{
    for(let i=0;i<22;i++)place(0,0,i*Math.PI/11,1,()=>path("M0 0L-112 -1650H112Z",paper,0));
  });
  ctx.restore();
}
function tag(label,x,y,r,color,size=79,w=500){
  place(x,y,r,1,()=>{
    box(7,12,w,size*1.42,20,ink,8);
    box(0,0,w,size*1.42,20,color,9);
    bodyText(label,0,7,size,ink,w-42);
  });
}
function title(label,y=400,size=152,color=paper){
  text(label,540,y+13,size,ink,942,27);
  text(label,540,y,size,color,942,22);
}
function traffic(t){
  for(let i=0;i<14;i++){
    const x=1190-(i*279+t*1100)%1450;
    box(x,600+(i*143)%600,80+i*8,9,4,paper,0);
  }
  box(540,1190,1120,23,0,ink,0);
  for(let i=0;i<6;i++)box(i*235-(t*1280)%235,1252,120,20,5,paper,0);
}
function clouds(t){
  for(let i=0;i<7;i++){
    const s=.42+(i%4)*.12;
    place((i*321+188)%1060,1410-(t*(160+15*i)+i*159)%1040,t*.42+i,s,()=>coin(t));
  }
}
function countGrid(t,u,n){
  const k=Math.floor(100*ease(u*2));
  for(let i=0;i<100;i++){
    const x=234+(i%10)*68, y=759+Math.floor(i/10)*55;
    const selected=i<n && i<k;
    place(x,y,0,selected?1+.1*Math.sin(i*.55-t*8):.89,()=>{
      box(0,0,53,39,6,selected?(n===1?gold:ink):paper,4);
      path("M-24 -14L0 3L24 -14",null,4,selected && n>1?paper:ink);
    });
  }
}
function score(frame){
  const {time:t,progress:p,scene:{shot,headline,badge}}=frame;
  const n=frame.scene.envelopes;
  tag(headline,540,330,-.05,paper,90,472);
  place(540,567,.02,.79+.21*pop(p*4),()=>text(badge,0,0,277,ink,895));
  countGrid(t,p,n);
  if(n===1){
    place(227+259*ease(p*3),752+159*ease(p*3),-.25,.32+.68*pop(p*3),()=>{
      path("M93 99L253 266",null,68);
      oval(0,0,157,157,paper,21);
      place(0,0,0,.43,()=>envelope(t,gold));
    });
  }
  bodyText("كل ظرف = ١٠٠ رسالة",540,1332,52);
}
function draw(frame){
  const {progress:p,seconds:s,time:t,scene:{shot,headline:h,badge:b,choices}}=frame;
  const wave=Math.sin(t*6), entry=pop(s*3.4);
  switch(shot){
    case "alert":
      title(h,372,152);
      place(540,907+26*wave,-.11+.06*wave,1.21+.13*entry,()=>envelope(t,paper));
      place(804,672,.17,.92+.12*wave,()=>{star(0,0,164,gold);text(b,0,0,88,ink,210);});
      place(245,1097,-.35,.69,()=>slice(t));
      break;
    case "unread":
      place(540,870,.13*(1-p),1.75-.3*p,()=>envelope(t,paper));
      place(869,579,.15,.39+.61*entry,()=>{oval(0,0,102,102,red);text(b,0,7,142,paper);});
      tag(h,515,1150,-.12,gold,124,705);
      break;
    case "cash":
      clouds(t);
      if(p<.63){
        title(b,354,147);
        place(540,1065,.09,1.2,()=>envelope(t));
        for(let i=0;i<3;i++){
          const a=clamp((s-i*.15)*1.3);
          if(a>0)place(540+(i-1)*253*a,960-385*Math.sin(a*2.5),a*4,.9*pop(a*3),()=>coin(t));
        }
      }else{
        place(540,856,-.1, .8+.2*pop((p-.63)*6),()=>{
          star(0,0,523,pink,14,t*.14);
          text(h,0,5,285,ink,770);
        });
      }
      break;
    case "shop":
      for(let i=0;i<11;i++)for(let j=0;j<3;j++)if((i+j)%2)box(i*108,391+j*108,109,109,0,red,0);
      place(540,893+6*wave,0,.82+.22*entry+.04*p,()=>store(t));
      for(const side of [-1,1]){
        const u=clamp((p-.28)*1.6);
        if(u>0)place(540+side*(760-440*ease(u*2)),824-182*Math.sin(u*Math.PI)+side*67,side*(.45-u*.65),.45*pop(u*3),()=>envelope(t));
      }
      tag(h,540,342,-.048,gold,99,610);
      if(b&&p>.32)tag(b,540,1270-107*(1-ease((p-.32)*5)),.038,green,69,790);
      break;
    case "ask":
      place(537,980+15*wave,-.17+.06*wave,1.33,()=>slice(t));
      for(let i=0;i<3;i++)text("؟",148+i*355,618-93*Math.sin(t*6+i),137,gold,115,13);
      place(540,392,-.055,.81+.19*entry,()=>{
        path("M-366 -105H366Q444 -105 444 -22V45Q444 112 370 112H202L150 193L123 112H-366Q-444 112 -444 44V-26Q-444 -105 -366 -105",paper);
        text(h,0,12,133,ink,810);
      });
      break;
    case "ride":
      traffic(t);
      place(530-820*(1-ease(p*3))+930*clamp((p-.77)/.23)**3,975+8*Math.sin(t*22),-.04,1.13,()=>scooter(t));
      title(h,396,164,gold);
      break;
    case "stamp":
      place(540,832,-.08,1.12,()=>slip(t,"0",h));
      if(p>.31)place(534,894,-.22,1+1.2*(1-ease((p-.31)*7)),()=>{
        box(0,0,728,250,17,green,17);text(b,0,14,191);
      });
      break;
    case "calendar":
      place(540,855,-.06,.85+.15*entry,()=>{
        for(let i=3;i>=0;i--)box(0,14*i,744,655,43,paper);
        box(0,-230,744,190,30,red);text(h,0,-218,105,paper);
        for(const i of [-1,1])box(i*217,-331,56,114,27,gold);
        const day=1+Math.floor(6*ease(p*1.35));
        text(day===7?b:String(day),0,110,240,ink,624);
        if(day<7){
          const flip=p*9%1;
          place(-340-760*flip,128-flip*290,-.7*flip,1,()=>{
            box(344,0,706,419,18,paper,8);
            text(String(day),344,0,220);
          });
        }
      });
      break;
    case "offer":
      title(h,360,148);
      place(532-188*ease((p-.37)*5),770+16*wave,t*.94,1.47-.25*ease(p),()=>pizza(t));
      if(p>.46)place(737,1055,-t*1.3,1.2*pop((p-.46)*4.2),()=>pizza(t));
      if(p>.72)place(361,1150,-.15,pop((p-.72)*7),()=>{
        star(0,0,202,gold);text(b,0,10,123,ink,299);
      });
      break;
    case "ad":
      place(540,808,-.16+.08*wave,.89+.11*entry,()=>{
        box(0,0,832,500,41,red);
        for(let i=0;i<11;i++)box(140,-213+43*i,7,24,0,paper,0);
        text("%",275,24,193,paper,215);
        text(b,-122,21,136,paper,461);
      });
      tag(h,534,1168,.08,paper,101,677);
      break;
    case "bill":
      place(540,875,-.045,.98,()=>slip(t,"",p<.42?b:""));
      place(539,988-460*(1-ease(p*3)),.085,.67,()=>envelope(t));
      if(p<.42)title(h,369,134);
      else{
        tag(b,540,375,.036,gold,91,749);
        for(let i=0;i<5;i++){
          const u=clamp((p-.42)*2.75-i*.13);
          if(u>0)place(540+340*Math.sin(i*3.9)*u,989+360*u-373*Math.sin(u*3.14),t*4,.8,()=>coin(t));
        }
      }
      break;
    case "send":case "delivered":case "read":score(frame);break;
    case "quiz":
      title(h,376,146,gold);
      if(frame.hasPresenter) frame.presenterPose="explain";
      choices.forEach((label,i)=>{
        const a=ease((p-i*.13)*5);
        if(frame.hasPresenter)tag(label,745+700*(1-a),665+240*i,.035*Math.sin(i*4+t*6),paper,117,429);
        else tag(label,540+1050*(1-a),660+260*i,.06*Math.sin(i*4+t*6),paper,145,708);
      });
      break;
    case "total":
      if(p<.46){
        clouds(t);title(h,381,118);
        place(540,926,-.05,.67+.33*entry,()=>{
          star(0,0,461,gold,16,t*.2);text(b,0,22,245,ink,780);
        });
      }else{
        place(540,830,-.07,1.16+.05*wave,()=>slip(t,"0","طلبات البيتزا"));
        place(173,1117,.15,.70,()=>slice(t));
        tag(b,647,1121,.06,gold,94,493);
        title(h,347,112);
      }
      break;
  }
}
export function renderFrame(frame){
  const {scene,brand,time,timeline}=frame;
  const bg=timeline.theme?.background || palette[scene.shot];
  box(540,960,1080,1920,0,bg,0);
  burst(time);
  for(let i=0;i<7;i++)shine(58+i%2*951,343+i*171,.37+.24*Math.sin(time*6+i));
  draw(frame);
  box(540,154,239,80,40,ink,0);
  text(brand.name,540,161,53,paper,192);
  box(540,1731,817,10,5,ink,0);
  const w=817*time/timeline.duration;
  if(w>0)box(131.5+w/2,1731,w,10,5,paper,0);
  const cap=scene.captions.find(a=>time>=a.start&&time<a.end);
  footer.innerHTML=cap&&timeline.showCaptions!==false?"<span>"+cap.html+"</span>":"";
  for(const i of footer.querySelectorAll("i")) i.classList.toggle("on",time>=+i.dataset.a&&time<+i.dataset.b);

}
export function renderThumbnail(frame){
  renderFrame(frame); footer.innerHTML="";
}
