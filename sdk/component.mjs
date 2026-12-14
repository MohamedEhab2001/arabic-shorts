// Centred coordinates. Size and timing come from the scene layer.
export function draw(ctx, {color, phase, props}) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.roundRect(-props.size/2,-props.size/2,props.size,props.size,24);
  ctx.fill();
  ctx.fillStyle="#102A43"; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="700 64px Cairo";
  ctx.fillText(String(Math.round(phase*100))+"%",0,0,props.size*.85);
}
