export function dot({ctx, width, height, progress, props}) {
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, props.radius * progress, 0, 2 * Math.PI);
  ctx.fill();
}
