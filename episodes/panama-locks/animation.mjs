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

// Natural Earth 1:10m land and lakes (Lago Gatun), simplified and projected
// at 9.16 N, 79.81 W. The navigation line is schematic.
const coast = 'M1681,2343 1708,2365 1702,2371 1668,2367 1649,2377 1657,2414 1641,2423 1640,2445 1619,2447 1592,2391 1597,2370 1607,2371 1616,2297 1635,2275 1663,2284ZM1626,2097 1663,2133 1674,2112 1682,2118 1676,2138 1688,2146 1686,2158 1666,2180 1607,2136ZM2126,1407 2141,1454 2131,1470 2082,1487 2066,1480 2035,1444 2010,1362 1803,1254 1721,1235 1675,1198 1686,1150 1685,1090 1672,1072 1643,1069 1643,1057 1676,1055 1702,1041 1729,992 1739,992 1753,1014 1768,1013 1840,972 1847,959 1803,969 1766,1004 1745,981 1729,981 1674,1043 1625,1057 1632,1080 1670,1100 1675,1133 1651,1180 1629,1199 1557,1178 1539,1154 1535,1172 1509,1181 1383,1159 1332,1167 1332,1156 1293,1168 1204,1159 1169,1178 1141,1168 1055,1192 1041,1216 997,1243 992,1281 975,1286 1008,1351 962,1311 932,1254 922,1254 934,1326 926,1360 903,1377 868,1363 796,1376 774,1388 782,1417 707,1396 718,1428 691,1424 665,1437 631,1483 624,1513 631,1608 652,1630 633,1683 609,1711 570,1725 567,1744 514,1764 534,1784 588,1796 717,1734 712,1759 596,1858 455,1901 438,1951 406,1961 348,2002 333,2031 288,2073 115,2188 -65,2282 -111,2301 -186,2311 -229,2301 -283,2321 -347,2297 -356,2286 -348,2278 -364,2284 -369,2311 -497,2429 -509,2458 -504,2610 -519,2648 -493,2660 -474,2722 -460,2736 -306,2796 -273,2854 -229,2965 16,3173 159,3356 252,3538 250,3569 226,3630 214,3643 136,3654 -1093,3654 -1093,1373 -1049,1363 -971,1263 -899,1194 -784,1133 -759,1107 -554,1013 -399,963 -218,949 -127,904 -72,898 38,862 83,836 240,680 275,612 314,596 324,597 330,611 330,687 352,706 384,699 407,623 438,644 427,590 438,599 449,590 429,562 444,547 526,568 567,634 551,552 590,503 663,469 690,426 727,401 748,322 789,299 781,291 750,302 741,292 822,222 876,217 947,189 975,197 991,243 975,252 975,262 990,269 997,285 1019,262 1083,285 1095,241 1114,261 1137,252 1284,276 1435,322 1508,331 1566,307 1630,312 1686,296 1858,278 1879,291 1879,308 1852,323 1832,319 1817,331 1726,344 1708,373 1721,461 1790,472 1886,466 1930,483 1964,517 2043,516 2052,501 2098,504 2142,495 2155,480 2173,484 2173,1455ZM882,1825 881,1840 866,1830 852,1837 861,1804ZM1717,1813 1701,1794 1709,1769 1728,1787ZM940,1511 961,1528 959,1546 918,1534 916,1510 927,1500 942,1502ZM2027,2058 2040,2122 2059,2126 2070,2147 2050,2193 2072,2234 2035,2309 2007,2300 1974,2306 1967,2288 1937,2330 1933,2357 1948,2376 1951,2407 1973,2415 1962,2431 1924,2405 1926,2382 1906,2330 1868,2311 1859,2294 1883,2228 1859,2191 1873,2159 1851,2073 1857,2050 1892,2059 1955,2032 1976,2061 1985,2026ZM2104,2194 2074,2180 2082,2151 2106,2170ZM1785,2034 1852,2003 1823,2033 1850,2045 1844,2071 1828,2047 1802,2049ZM1704,1992 1726,1983 1726,2004 1707,2014Z';
const gatun = 'M745,963 796,941 787,973 758,1006 725,1024 691,1036 611,1037 567,1025 562,1048 545,1057 557,1091 545,1091 545,1079 535,1079 536,1090 523,1112 535,1112 522,1122 523,1133 501,1112 491,1133 481,1112 472,1114 470,1123 459,1102 449,1102 438,1112 446,1095 459,1079 470,1102 478,1094 501,1091 517,1079 539,1044 558,1029 523,992 513,992 497,1005 481,992 470,992 470,1014 453,1006 442,992 440,975 449,959 416,927 410,948 394,959 390,937 377,929 362,933 362,959 354,971 384,1014 373,1025 394,1069 349,1057 336,1062 352,1091 342,1091 320,1057 309,1057 326,1091 338,1157 315,1185 293,1131 283,1136 278,1149 286,1167 277,1168 276,1178 240,1110 234,1079 222,1079 212,1090 201,1079 193,1102 202,1122 234,1156 234,1167 219,1162 190,1133 201,1162 192,1173 177,1164 169,1133 134,1162 125,1178 104,1144 131,1128 166,1078 190,1069 179,1057 209,1032 221,1027 234,1036 279,996 291,1006 320,959 311,925 333,842 330,808 351,792 362,764 401,783 420,779 444,754 449,715 456,706 514,673 513,665 523,665 557,687 538,717 540,771 535,786 553,789 583,778 599,786 599,797 538,811 508,825 490,827 449,818 456,854 481,872 481,850 490,840 523,850 515,864 470,895 481,901 545,872 523,916 535,916 553,905 570,931 587,998 612,1006 688,1006 715,1001Z';
export function lakeMap({progress:p}) {
  const z=.43+.57*ramp(p,0,.39);
  const route='M352 523 L375 643 L376 698 L341 780 L359 822 L428 885 L544 948 L658 963 L740 1056 L841 1148 L903 1265 L959 1370';
  const label=(x,y,size,color,value)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Cairo" font-weight="900" font-size="${size}" fill="${color}">${value}</text>`;
  return `<defs>${grad('sea','#08365a','#14769c')}${grad('lagoon','#00bfce','#00699d')}</defs>
    ${rect(0,0,1080,1920,'url(#sea)')}
    <g stroke="#fff" stroke-opacity=".07">${repeat(18,i=>`<path d="M0 ${i*120}h1080 M${i*120} 0v1920"/>`)}</g>
    <g transform="translate(540 935) scale(${z}) translate(-540 -935)" stroke-linejoin="round">
      <path d="${coast}" fill="#f6cb79" stroke="#ffeaba" stroke-width="6"/>
      <path d="${gatun}" fill="url(#lagoon)" stroke="#fff8da" stroke-width="8"/>
      <path d="${route}" fill="none" stroke="#007b9d" stroke-width="19" stroke-linecap="round"/>
      <path d="${route}" fill="none" stroke="white" stroke-width="7" pathLength="100" stroke-dasharray="2 1.6" stroke-dashoffset="${-p*16}"/>
    </g>
    ${rect(346,185,388,102,gold,28)}
    ${label(540,257,57,ink,'قناة بنما')}
    <g opacity="${1-ramp(p,.40,.46)}">${label(362,417,45,foam,'البحر الكاريبي')}</g>
    <g opacity="${ramp(p,.21,.35)}">
      <path d="M684 657 L575 790 L450 844" fill="none" stroke="${ink}" stroke-width="9"/>
      <circle cx="450" cy="844" r="15" fill="#fff" stroke="${ink}" stroke-width="7"/>
      ${rect(542,548,436,117,ink,26)}
      ${label(760,629,61,'white','بحيرة جاتون')}
    </g>
    <g opacity="${ramp(p,.46,.55)}">
      ${rect(66,302,422,202,ink,32)}
      ${label(277,399,84,gold,'26 متر')}
      ${label(277,468,41,'white','فوق سطح البحر')}
    </g>`;
}
