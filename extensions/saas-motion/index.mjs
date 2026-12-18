// Time in scene seconds. Values outside the interval hold at the nearest key.
export function ramp(t, start, duration) {
  if (![t,start,duration].every(Number.isFinite) || duration <= 0)
    throw new RangeError("Expected finite time, start and positive duration");
  const u = Math.max(0, Math.min(1, (t-start)/duration));
  return u*u*(3-2*u);
}

// Each line enters from behind a separate mask. Shape full Arabic runs together.
export function heading(ctx, t, {lines, width, size, font="Alexandria", colors,
                                 delay=.13, duration=.45, direction="rtl"}) {
  if (!Array.isArray(lines) || !lines.length || !colors?.length || !(width>0 && size>0))
    throw new TypeError("Provide lines, colors and positive width and size");
  const leading = size*1.45;
  lines.forEach((line,i) => {
    const u = ramp(t, delay*i, duration);
    if (!u) return;
    ctx.save();
    ctx.translate(0,(i-(lines.length-1)/2)*leading);
    ctx.beginPath();
    ctx.rect(-width/2-4,-leading/2,width+8,leading);
    ctx.clip();
    ctx.globalAlpha *= u;
    ctx.direction = direction;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 " + size + "px " + font;
    ctx.fillStyle = colors[i%colors.length];
    ctx.fillText(String(line),0,(1-u)*leading,width);
    ctx.restore();
  });
}

export function draw(ctx,{seconds, color, props}) {
  const {size, data:d={}} = props;
  const t = seconds - (d.start ?? 0);
  const mode = d.mode ?? "heading";
  if (mode === "heading") {
    return heading(ctx,t,{lines:["Aa"],colors:[color],...d,width:size,size:d.fontSize ?? size*.26});
  }
  if (!["focus","wipe"].includes(mode)) throw new RangeError("Unknown motion mode");
  const k = ramp(t,0,d.duration ?? .55);
  if (!k) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0,0,k*size/2,0,2*Math.PI);
  if (mode === "focus") {
    ctx.strokeStyle = color;
    ctx.lineWidth = size*.04;
    ctx.globalAlpha *= 1-k;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}
