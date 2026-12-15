// All effects are functions of absolute time. No timers or dependence on prior seeks.
export function prepare(state) {
  const {timeline, brand, stage, width:w, height:h} = state;
  const plan = timeline.storytelling;
  const accent = brand.accent || "#ffb43c";
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  document.body.append(layer);
  const ctx = layer.getContext("2d");
  const previousScale = stage.style.scale;
  const bridge = plan.loop === "seamless" ? timeline.duration - .48 : Infinity;

  function title() {
    const card = plan.thumbnail === "card";
    const y = card ? h * .53 : h * .16;
    ctx.fillStyle = "rgba(7,21,43,.94)";
    ctx.beginPath();
    ctx.roundRect(card ? 64 : 0, y, card ? w-128 : w, 324, card ? 42 : 0);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(w/2-88, y, 176, 11);
    ctx.font = '900 94px Cairo, sans-serif';
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    plan.lines.forEach((text,i) => {
      ctx.fillStyle = i ? accent : "white";
      ctx.fillText(text, w/2, y+101+125*i, w-192);
    });
  }

  function draw(frame, clock) {
    ctx.clearRect(0, 0, w, h);
    stage.style.scale = previousScale;
    if (frame.thumbnail) {
      if (plan.lines) title();
      return;
    }
    const i = timeline.scenes.indexOf(frame.scene);
    const {cut, pulses} = plan.cuts[i];
    const t = frame.seconds;
    const opening = i === 0 && t < .65;
    const ease = Math.max(0, 1-t/.65) ** 3;
    ctx.fillStyle = accent;
    if (opening && plan.hook === "mystery-reveal") {
      ctx.beginPath();
      ctx.rect(0,0,w,h);
      // Keep the central 90% of the title and caption bands readable.
      const radius = 1 - .37*ease;
      ctx.ellipse(w/2,h/2,w*radius,h*.83*radius,0,0,2*Math.PI);
      ctx.fill("evenodd");
    }
    const zoom = (opening && plan.hook === "punch-in") || cut === "zoom";
    if (zoom && ease) stage.style.scale = String(1 + .065*ease);
    if (cut === "reveal" && t < .32) {
      const edge = w*.14*(1-t/.32)**2;
      ctx.fillRect(0,0,edge,h);
      ctx.fillRect(w-edge,0,edge,h);
    }
    const pulse = pulses.find(p => p <= frame.time && frame.time < p+.55);
    if (pulse !== undefined || (cut === "highlight" && t < .55)) {
      const strength = Math.sin(Math.PI*(pulse === undefined ? t : frame.time-pulse)/.55);
      ctx.lineWidth = 34*strength + .01;
      ctx.strokeStyle = accent;
      ctx.strokeRect(0,0,w,h);
      if (pulse !== undefined) stage.style.scale = String(1 + .025*strength);
    }
    // A short brand wipe hides the cut to the opening in the silent tail.
    if (clock >= bridge) {
      const k = Math.min(1,(clock-bridge)/.4);
      ctx.fillRect(w*Math.max(0,2*k-1),0,w*(1-Math.abs(2*k-1)),h);
    }
  }
  return {
    sample: t => t >= bridge+.2 ? 0 : t,
    draw,
    dispose() { stage.style.scale = previousScale; layer.remove(); }
  };
}
