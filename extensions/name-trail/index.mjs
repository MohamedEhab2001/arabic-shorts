// Optional portrait overlay. Camera and pins share one local Mercator projection.
const demo = {
  places: [{label:'القاهرة',region:'مصر',lon:31.235,lat:30.044},
           {label:'الإسكندرية',region:'مصر',lon:29.92,lat:31.2}],
  shots: [{at:0, focus:0},{at:1.5, focus:1}]
};
const validPoint = p => p && Number.isFinite(p.lon) && Math.abs(p.lon)<=180 &&
  Number.isFinite(p.lat) && Math.abs(p.lat)<=85;
const mercator = lat => Math.asinh(Math.tan(lat*Math.PI/180))*180/Math.PI;
const mix = (a,b,t) => a+(b-a)*t;

export function view(data, seconds) {
  const {places, shots} = data;
  if (!places?.length || !places.every(p=>validPoint(p) && p.label && p.region))
    throw Error('Every place needs a label, region and local Mercator coordinates');
  if (shots?.[0]?.at!==0 || !shots.every((s,i)=>Number.isFinite(s.at) &&
      (!i || shots[i-1].at<s.at) && Number.isInteger(s.focus) && places[s.focus] &&
      (!s.center || validPoint(s.center)) && (s.compare==null || (Number.isInteger(s.compare) && places[s.compare])) && Number.isFinite(s.zoom??240) && (s.zoom??240)>0))
    throw Error('Use ordered shots from zero with valid focus, center and positive zoom');
  const index = Math.max(0, shots.findLastIndex(s=>s.at<=seconds));
  const shot = shots[index], prev = shots[Math.max(0,index-1)];
  const from = prev.center || places[prev.focus], to = shot.center || places[shot.focus];
  const time = Math.max(0,seconds-shot.at);
  const u = Math.min(1,time/Math.min(.58,(shots[index+1]?.at-shot.at || 1)*.65));
  const k = u*u*(3-2*u);
  const zoom = mix(prev.zoom??240,shot.zoom??240,k);
  const x = mix(from.lon,to.lon,k), y = mix(mercator(from.lat),mercator(to.lat),k);
  const project = (lon,lat)=>[540+(lon-x)*zoom,960+(y-mercator(lat))*zoom];
  const seen = [...new Set(shots.slice(0,index+1).map(s=>s.focus))];
  return {index,shot,seen,project,time,zoom};
}

export function draw(ctx,{seconds,props,color}) {
  const data = props.data && Object.keys(props.data).length ? props.data : demo;
  const {shot,seen,project,time,zoom} = view(data,seconds);
  const ink='#082640', gold=color||'#ffce55', white='#fff9e5';
  const box=(x,y,w,h,r,c)=>{
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=c; ctx.fill();
  };
  const text=(s,x,y,size,c,width)=>{
    ctx.font='bold '+size+'px Cairo'; ctx.fillStyle=c; ctx.fillText(s,x,y,width);
  };
  ctx.save();
  const scale=(props.size??1080)/1080;
  ctx.scale(scale,scale); ctx.translate(-540,-960);
  ctx.beginPath(); ctx.rect(0,0,1080,1920); ctx.clip();
  ctx.textAlign='center'; ctx.textBaseline='middle';
  if(data.layers){
    ctx.fillStyle=data.sea||'#1689aa'; ctx.fillRect(0,0,1080,1920);
    ctx.lineCap='round'; ctx.lineJoin='round';
    for (const layer of data.layers){
      ctx.beginPath();
      for (const path of layer.paths){
        path.forEach(([lon,lat],i)=>{
          const [x,y]=project(lon,lat);
          if(i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
        });
        if(layer.fill)ctx.closePath();
      }
      if(layer.fill){ctx.fillStyle=layer.fill;ctx.fill('evenodd');}
      if(layer.stroke){
        ctx.lineWidth=(layer.width??1)*(layer.relative?zoom/240:1);
        ctx.strokeStyle=layer.stroke;ctx.stroke();
      }
    }
  }
  const pins = shot.compare!=null ? [shot.compare,shot.focus] : seen;
  for(const id of pins){
    if(id===shot.focus)continue;
    const p=data.places[id], [x,y]=project(p.lon,p.lat);
    box(x-16,y-16,32,32,16,ink); box(x-10,y-10,20,20,10,gold);
  }
  const active=data.places[shot.focus];
  const [x,y]=project(active.lon,active.lat);
  const pulse=(seconds*1.1)%1;
  ctx.beginPath();ctx.arc(x,y,30+75*pulse,0,Math.PI*2);
  ctx.strokeStyle='rgba(174,54,31,'+(1-pulse)+')';ctx.lineWidth=6;ctx.stroke();
  ctx.save(); ctx.translate(x,y); ctx.scale(1,1+.05*Math.sin(seconds*5));
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-12,-22,-51,-53,-51,-84);
  ctx.arc(0,-84,51,Math.PI,2*Math.PI);ctx.bezierCurveTo(51,-53,12,-22,0,0);
  ctx.fillStyle='#f64c31';ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=7;ctx.stroke();
  box(-23,-107,46,46,23,white);ctx.restore();
  if(shot.sign!==false){
    const top=1145+Math.sin(time*8)*Math.exp(-time*6)*32;
    box(163,top+11,754,226,28,ink);
    box(163,top,754,226,28,white);box(172,top+9,736,208,21,'#00675f');
    for (const side of [196,884]) for(const h of [32,194])box(side-6,top+h-6,12,12,6,white);
    text(active.label,540,top+73,86,white,650);
    text(active.region,540,top+165,48,gold,650);
  }
  if(shot.count!==false){
    box(65,523,170,80,40,ink);
    text(seen.length+' / '+data.places.length,150,561,43,gold,145);
  }
  ctx.restore();
}
