// Character art API 1. Coordinates are measured from the top left of the
// neutral design board (+y down). Sides refer to the actor, never the camera.
const record = value => Object.prototype.toString.call(value) === '[object Object]';
const positive = n => Number.isFinite(n) && n > 0;
const identifier = key => typeof key === 'string' && /^[\p{L}\d][\p{L}\p{M}\d._-]*$/u.test(key);
const check = (condition, field) => {
  if (!condition) throw new TypeError('Invalid character art: ' + field);
};

function pair(value, field) {
  check(Array.isArray(value) && value.length === 2 &&
    Number.isFinite(value[0]) && Number.isFinite(value[1]), field);
  return value;
}

function lock(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) lock(child);
  }
  return value;
}

function checkStyle(style) {
  check(record(style) && style.wristSeam === false, 'wrist seam');
  const {palette, strokes} = style;
  check(record(palette) && Object.keys(palette).length, 'palette');
  for (const [name, color] of Object.entries(palette))
    check(identifier(name) && typeof color === 'string' && /^#[\da-f]{6}([\da-f]{2})?$/i.test(color),
      'palette.' + name);
  check(record(strokes) && positive(strokes.contour) && positive(strokes.detail)
    && strokes.detail <= strokes.contour, 'line hierarchy');
  for (const [name, value] of Object.entries(strokes))
    check(identifier(name) && Number.isFinite(value) && value >= 0, 'strokes.' + name);
}

function measure(size, landmarks) {
  const [width, height] = pair(size, 'size');
  check(positive(width) && positive(height), 'board size');
  check(record(landmarks), 'landmarks');
  for (const [name, point] of Object.entries(landmarks)) {
    const [x,y] = pair(point, name);
    check(identifier(name) && x >= 0 && x <= width && y >= 0 && y <= height, name);
  }
  const top = landmarks.crown?.[1], chin = landmarks.chin?.[1], base = landmarks.ground?.[1];
  check(top < chin && chin <= base, 'crown, chin and ground');
  const headsTall = (base-top)/(chin-top);
  check(positive(headsTall), 'head ratio');
  return Object.freeze({height:base-top, headHeight:chin-top, headsTall});
}

function indexAccessories(spec) {
  const index = new Map();
  check(Array.isArray(spec.accessories), 'accessories');
  for (const item of spec.accessories) {
    check(record(item) && identifier(item.id) && !index.has(item.id), 'accessory id');
    const {id, at, side} = item;
    check(identifier(at) && Object.hasOwn(spec.landmarks, at), 'attachment for ' + id);
    check(['left', 'right', 'center'].includes(side), 'body side for ' + id);
    const prefix = /^(left|right)(?=[A-Z._-])/.exec(at)?.[1];
    check(!prefix || side === prefix, 'side mismatch for ' + id);
    if (item.offset === undefined) item.offset = [0,0];
    if (item.layer === undefined) item.layer = 'front';
    pair(item.offset, 'offset for ' + id);
    check(['front','back'].includes(item.layer), 'layer for ' + id);
    index.set(id, item);
  }
  return index;
}

export function artDirection(input) {
  check(record(input) && input.version === 1, 'version');
  const spec = structuredClone(input);
  check(identifier(spec.id) && Number.isSafeInteger(spec.revision) && spec.revision > 0, 'identity');
  checkStyle(spec.style);
  const proportions = measure(spec.size, spec.landmarks);
  if (spec.accessories === undefined) spec.accessories = [];
  const items = indexAccessories(spec);
  lock(spec);

  function landmark(name) {
    check(identifier(name) && Object.hasOwn(spec.landmarks, name), 'landmark ' + name);
    return spec.landmarks[name];
  }

  // An animated joint may leave the reference board. Its offset is applied
  // once in the same design units. Camera mirroring belongs to the renderer.
  function attachment(id, pose = {}) {
    check(items.has(id) && record(pose), 'accessory ' + id);
    const {at, side, layer, offset:[dx,dy]} = items.get(id);
    const [x,y] = Object.hasOwn(pose, at) ? pair(pose[at], at) : landmark(at);
    return {id, at, side, layer, point:pair([x+dx, y+dy], 'projected ' + id)};
  }
  return Object.freeze({spec, proportions, landmark, attachment});
}

const faceRanges = {
  gaze:[-1,1], vertical:[-1,1], blink:[0,1], smile:[0,1],
  wide:[0,1], brow:[-12,12], tilt:[-.4,.4], speech:[0,1]
};

function expressionSampler(expressions = {}, ranges = faceRanges) {
  check(record(ranges) && record(expressions) && Object.keys(ranges).length, 'expression map');
  const controls = Object.keys(ranges);
  for (const key of controls) {
    const [min,max] = pair(ranges[key], key);
    check(identifier(key) && min < max, 'control range ' + key);
  }
  for (const [name, values] of Object.entries(expressions)) {
    check(identifier(name) && record(values), 'expression ' + name);
    for (const [key, value] of Object.entries(values)) {
      check(Object.hasOwn(ranges, key) && Number.isFinite(value) &&
        value >= ranges[key][0] && value <= ranges[key][1], name + '.' + key);
    }
  }
  const neutral = Object.fromEntries(controls.map(key => {
    const value = expressions.neutral?.[key] ?? 0;
    check(value >= ranges[key][0] && value <= ranges[key][1], 'neutral.' + key);
    return [key, value];
  }));

  return (name = 'neutral', intensity = 1) => {
    check(identifier(name) && (name === 'neutral' || Object.hasOwn(expressions, name)), 'expression name');
    check(Number.isFinite(intensity) && intensity >= 0 && intensity <= 1, 'expression intensity');
    const result = {...neutral};
    for (const [key, target] of Object.entries(expressions[name] ?? {}))
      result[key] = neutral[key] * (1-intensity) + target * intensity;
    return result;
  };
}

function yawDegrees(angle) {
  check(Number.isFinite(angle), 'yaw');
  return ((angle % 360) + 360) % 360;
}

function pitchDegrees(angle) {
  check(Number.isFinite(angle) && Math.abs(angle) <= 90, 'pitch');
  return angle;
}

function axis(values, normalize) {
  check(Array.isArray(values) && values.length, 'coverage');
  const angles = new Set(Array.from(values, normalize));
  check(angles.size === values.length, 'duplicate coverage');
  return angles;
}

function nearest(angles, query, limit, circular = false) {
  let best, distance = Infinity;
  for (const angle of angles) {
    const delta = Math.abs(angle - query);
    const current = circular ? Math.min(delta, 360-delta) : delta;
    if (current < distance) {
      best = angle;
      distance = current;
    }
  }
  check(distance <= limit, 'missing matching view');
  return best;
}

// The caller declares the required grid, so omitting a drawing cannot silently
// reduce coverage. Each identifier denotes one drawing on the same revision.
export function referenceLibrary(input, library, {yaws, pitches=[0], maxYaw=22.5, maxPitch=15}) {
  const art = artDirection(input);
  const {spec} = art;
  const {views, expressions, ranges} = structuredClone(library);
  const horizontal = axis(yaws, yawDegrees), vertical = axis(pitches, pitchDegrees);
  check([maxYaw,maxPitch].every(n => Number.isFinite(n) && n >= 0 && n <= 90), 'angle limits');
  check(Array.isArray(views) && views.length === horizontal.size * vertical.size, 'incomplete coverage');
  const grid = new Map(), ids = new Set();

  for (const entry of views) {
    check(record(entry) && identifier(entry.id) && !ids.has(entry.id), 'view id');
    ids.add(entry.id);
    const {yaw, pitch=0, attachments={}, rig=spec.id, revision=spec.revision} = entry;
    check(rig === spec.id && revision === spec.revision, 'view revision');
    const x = yawDegrees(yaw), y = pitchDegrees(pitch);
    const key = x + '/' + y;
    check(horizontal.has(x) && vertical.has(y) && !grid.has(key), 'duplicate or unexpected view');
    check(record(attachments) && Object.keys(attachments).length === spec.accessories.length &&
      spec.accessories.every(({id}) => Object.hasOwn(attachments, id) &&
        ['front','back','hidden'].includes(attachments[id])), 'view attachments for ' + entry.id);
    grid.set(key, lock({...entry, pitch, attachments, rig, revision}));
  }

  function view(yaw, pitch=0) {
    const x = nearest(horizontal, yawDegrees(yaw), maxYaw, true);
    const y = nearest(vertical, pitchDegrees(pitch), maxPitch);
    return grid.get(x + '/' + y);
  }

  function attachment(id, yaw, pitch=0, pose={}) {
    const anchor = art.attachment(id, pose);
    return {...anchor, layer:view(yaw, pitch).attachments[id]};
  }
  return Object.freeze({view, attachment, expression:expressionSampler(expressions, ranges)});
}

// Contacts are authored in the prop's local 2D bounding box. Load is relative
// effort for artists, not mass. A contact may use any project-defined digit.
export function gripLibrary(input, library) {
  const {spec} = artDirection(input);
  const {hands, grips} = structuredClone(library);
  check(record(hands) && Array.isArray(grips) && grips.length, 'grip library');
  for (const [name, digits] of Object.entries(hands)) {
    check(identifier(name) && Array.isArray(digits) && digits.length &&
      new Set(digits).size === digits.length && [...digits].every(identifier), 'digits for ' + name);
  }

  const entries = new Map();
  for (const item of grips) {
    check(record(item) && identifier(item.id) && !entries.has(item.id), 'grip id');
    const {id, type, load, contacts, rig=spec.id, revision=spec.revision} = item;
    check(rig === spec.id && revision === spec.revision, 'grip revision');
    check(identifier(type) && Number.isFinite(load) && load >= 0 && load <= 1, 'type or load for ' + id);
    check(Array.isArray(contacts) && contacts.length, 'contacts for ' + id);
    const used = new Set(), seen = new Set();
    for (const contact of contacts) {
      check(record(contact), 'contact');
      const {hand, digit, at, layer} = contact;
      check(identifier(hand) && Object.hasOwn(hands, hand) && hands[hand].includes(digit), 'contact digit');
      check(pair(at, 'contact').every(v => v >= 0 && v <= 1), 'contact location');
      check(layer === 'front' || layer === 'back', 'contact layer');
      const key = [hand, digit, ...at, layer].join('/');
      check(!seen.has(key), 'duplicate contact');
      seen.add(key);
      used.add(hand);
    }
    check(used.size <= 2, 'too many hands for ' + id);
    entries.set(id, lock({...item, rig, revision, hands:[...used]}));
  }

  function grip(id) {
    check(entries.has(id), 'unknown grip');
    return entries.get(id);
  }

  function project(id, box) {
    check(Array.isArray(box) && box.length === 4 && Number.isFinite(box[0]) &&
      Number.isFinite(box[1]) && positive(box[2]) && positive(box[3]), 'prop bounds');
    const [left, top, width, height] = box;
    return grip(id).contacts.map(contact => {
      const [x,y] = contact.at;
      return {...contact, point:pair([left + width*x, top + height*y], 'projected contact')};
    });
  }
  return Object.freeze({grip, project});
}
