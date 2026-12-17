// One page per worker. Every seek is absolute, including out-of-order stills.
let style;
window.runtimeReady = import(new URL("./renderer.mjs", document.baseURI)).then(module => { style = module; });
let state;

async function loadAnimations(timeline) {
  let animations = Object.create(null);
  if (timeline.animation) {
    const url = URL.createObjectURL(new Blob([timeline.animation], {type: "text/javascript"}));
    try { animations = await import(url); }
    finally { URL.revokeObjectURL(url); }
  }
  for (const scene of timeline.scenes) {
    for (const el of scene.elements || []) {
      if (el.type === "custom" && typeof animations[el.name] !== "function")
        throw new Error(scene.id + ": missing custom animation " + el.name);
    }
  }
  return animations;
}

window.loadTimeline = async (timeline, fps = 30) => {
  if (typeof style.renderFrame !== "function") throw Error("Style must export renderFrame");
  const animations = await loadAnimations(timeline);
  state?.direction?.dispose();
  state?.overlay?.dispose();
  if(state)await style.dispose?.(state);
  state = { timeline, fps, animations, brand: timeline.brand || {}, theme: timeline.theme || {},
    width: innerWidth, height: innerHeight, stage: document.getElementById("stage") };
  state.plugins = new Map();
  for (const {kind,id} of timeline.extensions || []) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw Error("Invalid extension ID");
    if (kind === "style") continue;
    if (kind === "font") {
      const face = new FontFace("ext-"+id, "url(/extensions/"+id+"/font.ttf)", {weight:"700"});
      document.fonts.add(await face.load());
    } else {
      const mod = await import("/extensions/"+id+"/index.mjs");
      if (typeof mod.draw !== "function") throw Error("Missing draw export: "+id);
      state.plugins.set(id,mod.draw);
    }
  }
  if (timeline.scenes.some(s => s.elements?.some(el => el.type === "component"))) {
    const {prepareComponents} = await import("/library/components.mjs");
    state.drawComponents = await prepareComponents();
  }
  await style.setup?.(state);
  if (timeline.identity || timeline.media) {
    const {prepareIdentity} = await import("./identity.mjs");
    state.overlay = await prepareIdentity(state);
  }
  if (timeline.storytelling) {
    const {prepare} = await import("./storytelling.mjs");
    state.direction = prepare(state);
    if (timeline.storytelling.lines) await document.fonts.load("900 94px Cairo");
  }
  await document.fonts.ready;
};

window.renderAt = async (time, thumbnail = false) => {
  const clock = time;
  if (!thumbnail && state.direction) time = state.direction.sample(clock);
  const {scenes} = state.timeline;
  const scene = scenes.find(s => time < s.end) || scenes.at(-1);
  const seconds = time - scene.start, duration = scene.end - scene.start;
  const progress = Math.min(1, Math.max(0, seconds / duration));
  const render = thumbnail && style.renderThumbnail || style.renderFrame;
  const identity = state.timeline.identity;
  const hasPresenter = !!identity?.presenter && identity.presenter !== "none"
    && (scene.presenter ?? (identity.visibility !== "selected"));
  const frame = {...state, hasPresenter, time, seconds, duration, progress, scene, sceneId: scene.id,
    frame: Math.floor(time * state.fps), theme: {...state.theme, ...scene.theme}, thumbnail};
  if (state.direction) frame.beat = state.timeline.storytelling.beats[scenes.indexOf(scene)];
  await render(frame);
  state.overlay?.draw(frame);
  state.direction?.draw(frame, clock);
};

window.actorDevice = () => state?.actorStage?.device ?? null;
window.disposeStyle = async () => { state?.direction?.dispose(); state?.overlay?.dispose(); await style.dispose?.(state); };
