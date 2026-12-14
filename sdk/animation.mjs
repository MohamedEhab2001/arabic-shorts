// Seekable on every frame, including parallel and backwards renders.
export function draw(ctx, {phase, color, props}) {
  ctx.rotate(phase*Math.PI*2);
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    ctx.fillStyle=i===0?color:"#102A43";
    ctx.beginPath();
    ctx.arc(props.size*.6,0,12+i*3,0,Math.PI*2);
    ctx.fill();
  }
}
