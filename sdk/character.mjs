// Character API 1. Origin at the portrait centre. Fit inside +/-100.
export function draw(ctx, {time, mouth, accent, ink="#102A43"}) {
  const rounded = (x,y,w,h,r,color) => {
    ctx.fillStyle=color;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  };
  const dot = (x,y,r,color) => {
    ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  };
  ctx.translate(0,4*Math.sin(3*time));
  ctx.rotate(.055*Math.sin(time*2));
  rounded(-78,-74,156,152,34,ink);
  rounded(-74,-79,148,142,31,accent);
  rounded(-66,-73,132,130,25,ink);
  ctx.save();
  ctx.translate(0,-16);
  const blink = Math.max(.045,Math.min(1,Math.abs((time+.6)%3-1.5)*11));
  ctx.scale(1,blink);
  dot(0,0,43,"#fff5e4");
  const x = 9*Math.sin(2*time);
  dot(x,0,31,accent); dot(x,0,18,ink); dot(x+6,-8,6,"white");
  ctx.restore();
  const opening=5+14*Math.min(1,Math.max(0,mouth?.open??0));
  rounded(-16,41-opening/2,32,opening,opening/2,"#fff5e4");
}
