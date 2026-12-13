// A side cutaway of one chamber. All dimensions are illustrative.
// The hull sits on the free surface. Only equal-level gates may open.
const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join("");
const rect = (x,y,w,h,c,r=0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const group = (x,y,s,content) => `<g transform="translate(${x} ${y}) scale(${s})">${content}</g>`;
const ramp = (p,a,b) => .5-.5*Math.cos(Math.PI*Math.max(0, Math.min(1,(p-a)/(b-a))));
const grad = (id,a,b) => `<linearGradient id="${id}" x2="0%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const ink = '#102d46', foam='#cefff4', gold='#ffcd52';

function vessel(x,y,s,t) {
  const colors = ['#ef6047','#f8ad3c','#1da8ab','#d54b3d','#198193','#ffe294','#3188b3'];
  const freight = repeat(7,i=>repeat([2,3,3,3,2,3,2][i],j=>
    group(-145+i*49,-86-28*j,1,rect(0,0,47,26,colors[(i+3*j)%7],2)+
      rect(1,1,45,3,'#ffffff55')+repeat(7,k=>rect(4+k*6,5,2,20,'#1b304533')))));
  return group(x,y+2*Math.sin(t*3),s,`
    <ellipse rx="297" ry="17" fill="#042540" opacity=".36"/>
    <path d="M-245 -70v-86h21v86" fill="${ink}"/>
    ${rect(-245,-148,21,21,'#f25c39')}
    ${rect(-212,-132,56,82,'#ffedcd')}
    ${rect(-220,-147,73,23,'#fff9e8',3)}
    ${repeat(5,i=>rect(-216+i*13,-141,10,10,ink))}
    ${repeat(3,j=>repeat(4,i=>rect(-207+i*13,-116+j*17,6,7,ink)))}
    <path d="M-192 -146v-56m-16 30h31m-24 -12h18M229 -66v-49" fill="none" stroke="${ink}" stroke-width="4"/>
    <path d="M-191 -200q17 ${Math.sin(t*6)*6} 35 -1v15q-20 4 -35 0" fill="#f25342"/>
    ${freight}
    <path d="M-267 -64H190l17 -12H279l-40 70Q234 9 203 10H-236Z" fill="${ink}"/>
    <path d="M-249 -18H245L228 7H-237Z" fill="#f45240"/>
    <path d="M-267 -64H190l17 -12H278" fill="none" stroke="${gold}" stroke-width="5"/>
    ${repeat(14,i=>rect(-233+i*19,-49,8,6,'#ffefb1',2))}
    <text x="175" y="-32" text-anchor="middle" font-family="Cairo" font-size="21" font-weight="900" fill="#fff7e6">نَوْرَس</text>
    <path d="M-275 1Q-265 -10 -238 1T-187 2 M184 2q29 6 55 -6t31 6" stroke="${foam}" stroke-width="5" fill="none"/>`);
}

function landscape(t) {
  return `<defs>
    ${grad('sky','#18689b','#ffdd97')}${grad('ocean','#17c6c0','#044472')}
    ${grad('base','#24435a','#091f39')}${grad('hill','#217f79','#0d374a')}
    <pattern id="hatch" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
      ${rect(0,0,9,26,'#a2e4ef14')}</pattern>
    </defs>
    ${rect(0,0,1080,960,'url(#sky)')}
    <circle cx="814" cy="510" r="151" fill="#ffda8733"/><circle cx="814" cy="510" r="116" fill="#ffedaf"/>
    ${repeat(8,i=>group((i*393+t*(6+i))%1500-250,156+(i*113)%409,.5+(i%3)*.28,
      '<path d="M0 0Q1 -21 45 -21Q94 -98 144 -30Q183 -49 203 -16Q256 -13 266 0Z" fill="#fff9e2" opacity=".45"/>'))}
    ${repeat(4,i=>group(310+i*67+t*6,490+Math.sin(i*3.5)*68,.75+(i%2)*.28,
      `<path d="M-23 ${-12+8*Math.sin(4*t+i)}Q-9 -9 0 3Q8 -10 24 ${-9+8*Math.sin(4*t+i)}" stroke="#234660" stroke-width="4" fill="none"/>`))}
    <path d="M0 518L180 660L300 602L610 767L843 598L935 633L1080 497V1000H0Z" fill="#438e92"/>
    <path d="M0 572Q136 596 309 731L651 821Q855 735 1080 562V1110H0Z" fill="url(#hill)"/>
    ${repeat(50,i=>`<circle cx="${i*23}" cy="${828-154*Math.abs(i-24)/24+16*Math.sin(i*11)}" r="${35+i%5*5}" fill="#165661"/>`)}
    ${rect(0,810,1080,1110,'url(#base)')}
    ${rect(0,815,1080,390,'url(#hatch)')}
    ${rect(0,799,1080,12,'#ffd191')}
    ${repeat(12,i=>rect(i*96,774,5,26,ink))}${rect(0,773,1080,4,ink)}
    ${group(57,735,1,rect(0,0,92,64,'#fee1a4')+rect(-8,-8,108,12,'#e56640')+repeat(3,i=>rect(8+i*27,8,21,21,ink)))}
    ${rect(0,1180,1080,740,'url(#base)')}${rect(0,1180,1080,16,'#748999')}
    ${rect(0,1196,1080,730,'url(#hatch)')}`;
}

function water(x,w,y,t) {
  return rect(x,y,w,1180-y,'url(#ocean)')+rect(x,y,w,6,foam)+
    repeat(45,i=>rect(x+(i*37+t*(12+i%7))%(w-52),y+10+(i*73%279)/290*(1168-y),
      12+i%8*5,3,'#affffb4d',2));
}

function gate(x,open) {
  const h=390;
  return group(x,790,1,`
    ${rect(-25,-47,50,29,ink,7)}
    ${rect(-16,-40,32,15,open>.9?'#68ffb9':'#ff574a',6)}
    <g transform="scale(${1-open} 1)">
    ${rect(-25,0,50,h,'#112b44')}${rect(-17,0,34,h,'#45728a')}
    ${repeat(8,i=>`<path d="M-18 ${i*48}l36 47h-36l36 -47Z" stroke="#193b52" fill="none" stroke-width="5"/>`)}
    ${rect(-31,0,62,14,gold)}${rect(-24,0,5,h,'#fdcc65')}</g>`);
}

function flow(t,amount) {
  // Culvert under the chamber, feeding upward through the floor.
  const path="M1030 937V1530Q1030 1570 990 1570H306Q256 1570 256 1520V1155M540 1570V1155M824 1570V1155";
  return `<g opacity="${amount}" fill="none" stroke-linejoin="round">
    <path d="${path}" stroke="#061e35" stroke-width="53"/>
    <path d="${path}" stroke="#138ea7" stroke-width="35"/>
    <path d="${path}" stroke="#a6ffff" stroke-dasharray="18 32" stroke-dashoffset="${-180*t}" stroke-width="9"/>
    ${[256,540,824].map(x=>repeat(9,i=>{
      const a=(t*1.35+i*.139)%1;
      return `<circle cx="${x+Math.sin(9*a+i)*23}" cy="${1150-110*a}" r="${3+4*a}" stroke="white" stroke-width="3" opacity="${1-a}"/>`;
    })).join('')}</g>`;
}

export function lock({progress:p, time:t, props:{mode}}) {
  const down=mode==='down', hook=mode==='hook', fill=mode==='fill';
  const low=1075, high=830;
  let level=0, left=0, right=0, x=540;
  if (mode==='enter') {
    x=30+510*ramp(p,0,.71);
    left=1-ramp(p,.72,.93);
  } else if (mode==='exit') {
    level=1;
    right=ramp(p,.22,.48);
    x+=510*ramp(p,.5,1);
  } else if (down) {
    level=1-ramp(p,.08,.68);
    right=ramp(p,.68,.82);
    x+=375*ramp(p,.82,1);
  } else {
    level=ramp(p,.02,.94);
  }
  const y=low-(low-high)*level;
  const scale=hook? 1.32-.23*ramp(p,0,1):1;
  const current=landscape(t)+water(0,188,down?high:low,t)+water(188,704,y,t)+
    water(892,188,down?low:high,t)+vessel(x,y,1.03,t)+gate(188,left)+gate(892,right);
  const arrows=repeat(3,i=>`<path d="M-36 19L0 -8L36 19" transform="translate(0 ${i*32})"
    fill="none" stroke="${gold}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"
    opacity="${.6+.39*Math.sin(6*t+i*1.5)}"/>`);
  const indicator=group(536,y-334+10*Math.sin(4*t),down?-1:1,arrows);
  return group(540-540*scale,930-930*scale,scale,current)+
    (fill?flow(t,ramp(p,0,.15)*(1-ramp(p,.8,1))):'')+
    (hook || fill || (down && p<.69)?indicator:'');
}

export function sailing({time,progress}) {
  return vessel(170+755*progress,1100,.9,time);
}
