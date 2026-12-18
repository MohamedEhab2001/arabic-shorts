// Camera-space WebGL compositor. Treat both canvas textures as display RGB so
// the authored ink and palette survive the trip through the browser unchanged.
const fragmentShader = `
  uniform sampler2D plate;
  uniform sampler2D subject;
  uniform vec2 resolution;
  uniform vec2 ray;
  uniform vec3 gains;
  uniform float seconds;
  uniform bool prelit;
  uniform float occlusion;
  varying vec2 coord;

  float opacity(vec2 uv) {
    return texture2D(subject, uv).a;
  }

  // Move the entire cell grid continuously. Each particle stays inside its cell
  // and its brightness is stable on seek, including when time runs backwards.
  float dust(vec2 p, float size) {
    vec2 grid = p * 14.0 + vec2(-0.24, -0.42) * seconds;
    vec2 id = floor(grid);
    vec3 h = fract(vec3(id.xyx) * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    vec3 seed = fract((h.xxy + h.yzz) * h.zyx);
    vec2 d = fract(grid) - (0.18 + 0.64 * seed.xy);
    float r = (0.75 + 1.4 * seed.z) * 14.0 / size;
    return (1.0 - smoothstep(0.0, r, length(d))) * seed.z;
  }

  void main() {
    vec2 uv = coord;
    float size = min(resolution.x, resolution.y);
    vec2 p = (uv - 0.5) * resolution / size;
    vec2 across = vec2(-ray.y, ray.x);
    float band = dot(p, across) + 0.055;
    float beam = 1.0 - smoothstep(0.07, 0.34, abs(band));
    float streak = 1.0 - smoothstep(0.0, 0.045, abs(band - 0.255));
    float key = gains.x * (0.78 * beam + 0.28 * streak + 0.12);
    float fill = gains.z;

    vec2 delta = ray * max(1.0, size * 0.004) / resolution;
    vec2 lateral = across * max(1.0, size * 0.004) / resolution;
    vec4 fg = texture2D(subject, uv);
    vec3 pigment = fg.rgb / max(0.001, fg.a);
    float edge = 1.0 - (0.5 * opacity(uv - 0.7 * delta)
                      + 0.25 * opacity(uv - delta + 0.52 * lateral)
                      + 0.25 * opacity(uv - delta - 0.52 * lateral));
    vec2 shadowUV = uv - 3.0 * delta;
    float shadow = (opacity(shadowUV) + opacity(shadowUV + 1.4 * lateral)
                  + opacity(shadowUV - 1.4 * lateral) + opacity(shadowUV + 1.4 * delta)
                  + opacity(shadowUV - 1.4 * delta)) * 0.2;

    vec3 warm = vec3(1.0, 0.65, 0.28);
    vec3 bg = texture2D(plate, uv).rgb;
    if (prelit) {
      // The subject is premultiplied and already has a key, rim and bounce.
      // Use the projected silhouette only to soften its shadow on the set.
      bg *= 1.0 - 0.38 * occlusion * shadow;
      gl_FragColor = vec4(fg.rgb + bg * (1.0 - fg.a), 1.0);
      return;
    }
    bg *= vec3(0.77, 0.78, 0.85) * fill + vec3(0.22, 0.16, 0.085) * key;
    bg *= 1.0 - 0.32 * shadow * min(1.0, key);
    vec3 ink = pigment * (vec3(0.72, 0.73, 0.83) * fill + vec3(0.42, 0.29, 0.10) * key);
    ink += warm * gains.y * edge * (0.22 + 0.34 * key);
    vec3 rgb = mix(bg, ink, fg.a);

    float haze = gains.x * (0.095 * beam + 0.04 * streak);
    haze *= clamp(0.66 - 0.54 * dot(p, ray), 0.0, 1.0);
    rgb += warm * haze * (1.0 - fg.a * 0.78);
    rgb += warm * dust(p, size) * haze * 5.0 * (1.0 - fg.a);
    vec2 q = uv - vec2(0.5, 0.54);
    rgb *= 1.0 - 0.20 * smoothstep(0.035, 0.56, dot(q, q));
    gl_FragColor = vec4(rgb, 1.0);
  }
`

export function makeAdvanced(THREE, width, height) {
  const renderer = new THREE.WebGLRenderer({preserveDrawingBuffer:true, antialias:false})
  renderer.setSize(width, height, false)
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw Error(['Shot shader failed', gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join('\n'))
  }
  const gl = renderer.getContext()
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const uniforms = {
    plate:{value:null}, subject:{value:null},
    prelit:{value:false}, occlusion:{value:0},
    resolution:{value:new THREE.Vector2(width, height)},
    ray:{value:new THREE.Vector2()}, gains:{value:new THREE.Vector3()}, seconds:{value:0}
  }
  const material = new THREE.ShaderMaterial({
    uniforms, fragmentShader, depthTest:false, depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `
  })
  const geometry = new THREE.PlaneGeometry(2, 2)
  scene.add(new THREE.Mesh(geometry, material))

  function update(uniform, canvas) {
    if (canvas.width !== width || canvas.height !== height) throw Error('Mismatched layer resolution')
    if (!uniform.value) {
      const texture = new THREE.CanvasTexture(canvas)
      texture.generateMipmaps = false
      texture.minFilter = THREE.LinearFilter
      texture.premultiplyAlpha = true
      uniform.value = texture
    }
    uniform.value.image = canvas
    uniform.value.needsUpdate = true
  }

  function draw(backgroundCanvas, subjectCanvas, lights = {}, time = 0, look = null) {
    if (gl.isContextLost()) throw Error('WebGL context lost')
    const {angle = 47, key = 1, rim = 1, fill = 1} = lights
    const a = angle * Math.PI / 180
    uniforms.prelit.value = Boolean(look)
    if (look) {
      const az = (look.azimuth ?? -45) * Math.PI / 180
      const el = (look.elevation ?? 31) * Math.PI / 180
      uniforms.ray.value.set(-Math.sin(az) * Math.cos(el), -Math.sin(el))
      uniforms.occlusion.value = look.ao ?? .32
    } else {
      uniforms.ray.value.set(Math.cos(a), -Math.sin(a))
    }
    uniforms.gains.value.set(key, rim, fill)
    uniforms.seconds.value = time
    update(uniforms.plate, backgroundCanvas)
    update(uniforms.subject, subjectCanvas)
    renderer.render(scene, camera)
    if (gl.isContextLost()) throw Error('WebGL context lost')
    return renderer.domElement
  }

  draw.dispose = () => {
    uniforms.plate.value?.dispose()
    uniforms.subject.value?.dispose()
    geometry.dispose()
    material.dispose()
    renderer.dispose()
  }
  return draw
}
