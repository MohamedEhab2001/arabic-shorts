// All coordinates are relative to the component centre. No mutable clock.
function label(ctx, text, size, color, width = 940) {
  ctx.font = `bold ${size}px Cairo`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0, width);
}

function tank(ctx, w, h, progress, color, time, water) {
  const left = -w / 2, top = -h / 2, y = h / 2 - h * progress;
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, Math.min(24, w / 2, h / 2));
  ctx.fillStyle = "#061729c9";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(left, y, w, h * progress);
  if (!water || !progress) return;
  // Generalized from the Panama lock. Foam and moving reflections follow the surface.
  ctx.fillStyle = "#cefff4";
  ctx.fillRect(left, y, w, 6);
  ctx.fillStyle = "#affffb4d";
  for (let i = 0; i < 45; i++) {
    const x = left + (i * 37 + time * (12 + i % 7)) % (w - 52);
    ctx.fillRect(x, y + 10 + (i * 73 % 279) / 290 * (h * progress - 12), 12 + i % 8 * 5, 3);
  }
}

export const components = {
  "water.fill"(ctx, p, f) {
    tank(ctx, p.width, p.height, f.motion.lerp(p.from, p.to, f.phase), f.color, f.seconds, true);
  },
  "indicator.level"(ctx, p, f) {
    const level = f.motion.lerp(p.from, p.to, f.phase);
    ctx.save();
    tank(ctx, p.width, p.height, level, f.color, f.seconds, false);
    ctx.restore();
    ctx.translate(p.width / 2 + 92, (.5 - level) * p.height);
    label(ctx, Math.round(100 * level) + "%", 44, f.color, 155);
  },
  "text.title"(ctx, p, f) {
    label(ctx, p.text, p.size, f.color, p.width);
  },
  "number.counter"(ctx, p, f) {
    const value = Math.round(f.motion.lerp(p.from, p.to, f.phase));
    const locale = f.timeline.digits === "eastern" ? "ar-EG" : "en-US";
    label(ctx, value.toLocaleString(locale) + p.suffix, p.size, f.color);
  },
  "progress.bar"(ctx, p, f) {
    ctx.beginPath();
    ctx.roundRect(-p.width / 2, -p.height / 2, p.width, p.height, p.height / 2);
    ctx.fillStyle = "#8095af55";
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = f.color;
    ctx.fillRect(-p.width / 2, -p.height / 2, p.width * f.phase, p.height);
  },
  "marker.pulse"(ctx, p, f) {
    const wave = (f.seconds * p.frequency) % 1;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha *= 1 - wave;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * (1 + 2 * wave), 0, Math.PI * 2);
    ctx.stroke();
  },
};

export const entrances = {
  none() {},
  fade(ctx, t, motion) { ctx.globalAlpha *= motion.ease("power2.out", t); },
  slideUp(ctx, t, motion) {
    entrances.fade(ctx, t, motion);
    ctx.translate(0, 90 * (1 - motion.ease("power2.out", t)));
  },
  pop(ctx, t, motion) {
    const {a, s} = motion.popIn(t * .45);
    ctx.globalAlpha *= a;
    ctx.scale(s, s);
  },
  float(ctx, t, motion, seconds) { ctx.translate(0, 12 * Math.sin(seconds * 3)); },
};

export async function prepareComponents() {
  if (!window.MOTION) await import("../engine/motion.js");
  const motion = window.MOTION;
  await document.fonts.load("bold 68px Cairo");
  return function draw(ctx, frame) {
    for (const el of frame.scene.elements) {
      if (el.type !== "component") continue;
      const start = el.in ?? 0, end = el.out ?? 1;
      if (frame.progress < start || (end < 1 && frame.progress >= end)) continue;
      const seconds = (frame.progress - start) * frame.duration;
      const progress = motion.clamp((frame.progress - start) / (end - start));
      const phase = motion.ease(el.ease, progress);
      const color = el.props.color ?? frame.brand.accent ?? "#ffffff";
      ctx.save();
      ctx.translate(el.x, el.y);
      entrances[el.enter](ctx, motion.clamp(seconds / .45), motion, seconds);
      const local = {...frame, motion, seconds, phase, color};
      if (el.name.startsWith("ext.")) {
        frame.plugins.get(el.name.slice(4))(ctx, {...local, props:el.props});
      } else components[el.name](ctx, el.props, local);
      ctx.restore();
    }
  };
}
