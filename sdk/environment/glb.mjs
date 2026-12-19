// Portable glTF 2.0 writer. No DOM, graphics context or Node-only types.
import {checkCamera} from './kit.mjs'

const require = (ok, message) => { if (!ok) throw new RangeError(message) }
const isVec = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
const pad4 = n => Math.ceil(n / 4) * 4

function linear(color) {
  require(/^#[\da-f]{6}$/i.test(color), 'Invalid sRGB color')
  return [1, 3, 5].map(i => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
  })
}

function cameraMatrix({from, to}) {
  // Cameras face local -Z. Basis vectors are columns, with world Y up.
  const unit = v => v.map(x => x / Math.hypot(...v))
  const z = unit(from.map((a, i) => a - to[i]))
  const x = unit([z[2], 0, -z[0]])
  const y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]]
  return [...x, 0, ...y, 0, ...z, 0, ...from, 1]
}

function pack(doc, blocks, size) {
  doc.buffers = [{byteLength: size}]
  const json = new TextEncoder().encode(JSON.stringify(doc))
  const n = pad4(json.byteLength), offset = 28 + n
  require(offset + size <= 0xffffffff, 'GLB too large')
  const output = new Uint8Array(offset + size), dv = new DataView(output.buffer)
  const word = (at, value) => dv.setUint32(at, value, true)
  word(0, 0x46546c67)
  word(4, 2)
  word(8, output.length)
  word(12, n)
  word(16, 0x4e4f534a)
  output.set(json, 20)
  output.fill(0x20, 20 + json.length, 20 + n)
  word(20 + n, size)
  word(24 + n, 0x004e4942)
  for (const [i, block] of blocks.entries()) output.set(block, offset + doc.bufferViews[i].byteOffset)
  return output
}

export function exportGLB(world) {
  const {seed, look, version, solids = [], lights = [], camera} = world
  require(world.meshes?.length, 'Empty scene')
  const ids = new Set()
  for (const {id, min, max} of solids) {
    require(typeof id === 'string' && id.trim() && !ids.has(id) && isVec(min) && isVec(max)
      && min.every((n, i) => n < max[i]), 'Invalid solid')
    ids.add(id)
  }
  const scene = {nodes: [], extras: {unit:'metre', up:'Y', version, seed, look, solids, lights, camera}}
  const doc = {asset:{version:'2.0'}, scene:0, scenes:[scene], nodes:[], meshes:[], materials:[],
    accessors:[], bufferViews:[]}
  const groups = new Map(), materials = new Map(), extensions = new Set(), blocks = []
  let size = 0
  function node(obj) {
    scene.nodes.push(doc.nodes.length)
    doc.nodes.push(obj)
  }
  function material({color, metal = 0, rough = .84, glow = 0}) {
    const rgb = linear(color)
    require([metal, rough, glow].every(Number.isFinite) && Math.min(metal, rough, glow) >= 0
      && Math.max(metal, rough) <= 1, 'Invalid material')
    const key = JSON.stringify([rgb, metal, rough, glow])
    if (!materials.has(key)) {
      const value = {doubleSided:true, pbrMetallicRoughness:{
        baseColorFactor:[...rgb, 1], metallicFactor:metal, roughnessFactor:rough}}
      if (glow) value.emissiveFactor = rgb.map(x => x * Math.min(glow, 1))
      if (glow > 1) {
        extensions.add('KHR_materials_emissive_strength')
        value.extensions = {KHR_materials_emissive_strength:{emissiveStrength:glow}}
      }
      materials.set(key, doc.materials.length)
      doc.materials.push(value)
    }
    return materials.get(key)
  }
  function accessor(count, type, componentType, bytes, bounds = {}) {
    const bufferView = blocks.length
    const target = type === 'SCALAR' ? 34963 : 34962
    blocks.push(new Uint8Array(bytes.buffer))
    doc.bufferViews.push({buffer:0, byteOffset:size, byteLength:bytes.byteLength, target})
    size += pad4(bytes.byteLength)
    return doc.accessors.push({bufferView, count, type, componentType, ...bounds}) - 1
  }
  // Merge only equal surfaces inside the same named group. Indices remain
  // local to each primitive. Bounds reflect the actual encoded float32 values.
  function primitive(parts, material) {
    const n = parts.reduce((s, p) => s + p.positions.length / 3, 0)
    const length = parts.reduce((s, p) => s + p.indices.length, 0)
    const wide = n > 65535, stride = wide ? 4 : 2
    const positions = new DataView(new ArrayBuffer(n * 12))
    const normals = new DataView(new ArrayBuffer(n * 12))
    const indices = new DataView(new ArrayBuffer(length * stride))
    const min = [Infinity,Infinity,Infinity], max = min.map(x => -x)
    let base = 0, cursor = 0
    for (const part of parts) {
      const p = part.positions, a = part.normals
      for (let i = 0; i < p.length; i += 3) {
        const magnitude = Math.hypot(a[i], a[i + 1], a[i + 2])
        require(Number.isFinite(magnitude), 'Invalid normal')
        for (let j = 0; j < 3; j++) {
          const v = Math.fround(p[i+j]), at = 12 * base + 4 * (i+j)
          require(Number.isFinite(v), 'Invalid vertex')
          positions.setFloat32(at, v, true)
          // Degenerate profiles or unused vertices can have no defined normal.
          normals.setFloat32(at, magnitude ? a[i+j] / magnitude : Number(j === 1), true)
          min[j] = Math.min(min[j], v)
          max[j] = Math.max(max[j], v)
        }
      }
      for (const i of part.indices) {
        require(Number.isInteger(i) && i >= 0 && i < p.length / 3, 'Invalid triangle index')
        if (wide) indices.setUint32(cursor, base + i, true)
        else indices.setUint16(cursor, base + i, true)
        cursor += stride
      }
      base += p.length / 3
    }
    return {attributes:{POSITION:accessor(n,'VEC3',5126,positions,{min,max}),
      NORMAL:accessor(n,'VEC3',5126,normals)}, indices:accessor(length,'SCALAR',wide ? 5125 : 5123,indices), material}
  }
  for (const part of world.meshes) {
    const {positions, normals, indices, group = 'architecture'} = part
    require(typeof group === 'string' && positions?.length && !(positions.length % 3)
      && normals?.length === positions.length && indices?.length && !(indices.length % 3), 'Invalid mesh')
    if (!groups.has(group)) groups.set(group, new Map())
    const byMaterial = groups.get(group), id = material(part)
    if (!byMaterial.has(id)) byMaterial.set(id, [])
    byMaterial.get(id).push(part)
  }
  for (const [name, batches] of groups) {
    const primitives = Array.from(batches, ([id, parts]) => primitive(parts, id))
    node({name, mesh:doc.meshes.length, extras:{group:name}})
    doc.meshes.push({name, primitives})
  }
  if (camera) {
    checkCamera(camera)
    doc.cameras = [{type:'perspective', perspective:{yfov:camera.fov * Math.PI / 180, znear:.04, zfar:132}}]
    node({name:'Camera', camera:0, matrix:cameraMatrix(camera)})
  }
  if (lights.length) {
    extensions.add('KHR_lights_punctual')
    doc.extensions = {KHR_lights_punctual:{lights:lights.map(({at, color, power, range}, light) => {
      require(isVec(at) && [power, range].every(x => Number.isFinite(x) && x > 0), 'Invalid light')
      node({translation:at, extensions:{KHR_lights_punctual:{light}}})
      return {type:'point', color:linear(color), intensity:power * (look === 'night' ? 1 : look === 'sunset' ? .45 : .035), range}
    })}}
  }
  if (extensions.size) doc.extensionsUsed = [...extensions]
  return pack(doc, blocks, size)
}
