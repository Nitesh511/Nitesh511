import * as THREE from 'three'
import fontUrl from './DelaGothicOne.woff2'
import nameUrl from './Anton.woff2'

const SPARKS = 1108 // GitHub contributions in the last year
const LOOP = 10 // seconds
const recording = new URLSearchParams(location.search).has('record')
const calm = !recording && matchMedia('(prefers-reduced-motion: reduce)').matches

const BLUE = new THREE.Color('#2f8bff'), RED = new THREE.Color('#ff2f4a'), PURPLE = new THREE.Color('#9a4dff'), PALE = new THREE.Color('#f4ecff')
const clamp = x => Math.min(1, Math.max(0, x))
const ease = x => ((x = clamp(x)), x * x * x * (x * (x * 6 - 15) + 10))
const step = (a, b, t) => ease((t - a) / (b - a))
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const onSphere = () => {
  const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z)
  return new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a))
}

// Finds the dot spacing that writes the name with as many sparks as possible.
function namePoints(lines) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })
  const row = lines.length > 1 ? 560 : 420
  c.width = 1600; c.height = row * lines.length
  g.font = '100px Anton'; g.letterSpacing = '4px'
  const widest = Math.max(...lines.map(l => g.measureText(l).width))
  g.font = `${Math.min(row * 1.05, (100 * 1500) / widest)}px Anton`; g.letterSpacing = '14px'; g.textAlign = 'center'; g.textBaseline = 'middle'
  lines.forEach((l, i) => g.fillText(l, 800, row / 2 + i * row))
  const px = g.getImageData(0, 0, c.width, c.height).data
  const sample = gap => {
    const out = []
    for (let y = gap / 2, r = 0; y < c.height; y += gap * 0.87, r++)
      for (let x = (r % 2) * gap * 0.5; x < c.width; x += gap)
        if (px[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 140) out.push([x, y])
    return out
  }
  let gap = 5, found = sample(gap)
  while (found.length > SPARKS) found = sample((gap += 0.1))
  const unit = lines.length > 1 ? 205 : 100 // smaller on phones
  return Object.assign(found.map(([x, y]) => new THREE.Vector3((x - 800) / unit, (c.height / 2 - y) / unit, 0)), { dot: (gap / unit) * 1.5 })
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'), f = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.18, 'rgba(255,255,255,.55)'); f.addColorStop(0.5, 'rgba(255,255,255,.12)'); f.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = f; g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

async function main() {
  const face = new FontFace('Dela', `url(${fontUrl})`)
  document.fonts.add(await face.load())
  document.fonts.add(await new FontFace('Anton', `url(${nameUrl})`).load())
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: recording })
  document.body.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0b0620')
  scene.fog = new THREE.Fog('#0b0620', 16, 34)
  const camera = new THREE.PerspectiveCamera(36, 2, 0.1, 80)
  const world = new THREE.Group(); scene.add(world)

  // Sparks
  const portrait = innerWidth < innerHeight
  const name = namePoints(portrait ? ['NITESH', 'KARKI'] : ['NITESH KARKI'])
  const sparks = Array.from({ length: SPARKS }, (_, i) => {
    const home = name[i]
    const a = rnd() * 6.283, r = 7.6 + rnd() * 2.4
    return {
      home: home ? home.clone().setZ((rnd() - 0.5) * 0.12) : new THREE.Vector3(r * Math.cos(a), (rnd() - 0.5) * 0.5, r * Math.sin(a) * 0.6),
      named: !!home, red: i % 2, ball: onSphere().multiplyScalar(0.55 + 0.45 * Math.cbrt(rnd())), burst: onSphere(), far: 3 + rnd() * 5, lag: rnd(), spin: 1 + Math.floor(rnd() * 3), size: 0.8 + rnd() * 0.5,
    }
  })
  const pos = new Float32Array(SPARKS * 3), col = new Float32Array(SPARKS * 3), size = new Float32Array(SPARKS)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float scale;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(.62,.5,d)+.35*pow(max(0.,1.-d),2.);if(a<.01)discard;gl_FragColor=vec4(c*a,a);\n#include <colorspace_fragment>\n}',
  })
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; world.add(points)

  // Energy balls, shock rings and lights
  const tex = glowTexture()
  const glow = color => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); world.add(s); return s }
  const gBlue = glow(BLUE), gRed = glow(RED), gPurple = glow(PURPLE), gCore = glow(PALE)
  const lBlue = new THREE.PointLight(BLUE, 0, 0, 1.6), lRed = new THREE.PointLight(RED, 0, 0, 1.6), lPurple = new THREE.PointLight(PURPLE, 0, 0, 1.4)
  world.add(lBlue, lRed, lPurple, new THREE.HemisphereLight('#6a4bd0', '#12082e', 0.9))
  const ring = tilt => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: '#c79bff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.set(...tilt); world.add(m); return m }
  const rings = [ring([1.45, 0, 0]), ring([1.2, 0.5, 0]), ring([1.7, -0.45, 0])]

  // Floating rocks. They have no light of their own, so the energy paints them.
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8f86b8', roughness: 0.85, flatShading: true })
  const rocks = Array.from({ length: 54 }, () => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, bump = {}
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join()
      const b = (bump[k] ??= 0.7 + rnd() * 0.5)
      p.setXYZ(i, p.getX(i) * b, p.getY(i) * b * 0.75, p.getZ(i) * b)
    }
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, rockMat), a = rnd() * 6.283, r = 4 + rnd() * 9
    const y = (rnd() < 0.72 ? -1 : 1) * (2.5 + rnd() * 1.7)
    m.scale.setScalar(0.12 + Math.pow(rnd(), 2.2) * 0.75)
    m.userData = { x: r * Math.cos(a) * 1.05, y, z: r * Math.sin(a) * 0.55 - 1.5, turn: rnd() < 0.5 ? 1 : -1, tilt: rnd() * 6.283, phase: rnd() * 6.283 }
    world.add(m); return m
  })

  const label = document.getElementById('label'), v = new THREE.Vector3(), c = new THREE.Color()
  const drag = { x: 0, y: 0 }

  // t runs from 0 to 1 and the last frame meets the first.
  function draw(t) {
    const tau = t * Math.PI * 2
    const leave = step(0.3, 0.46, t), meet = step(0.5, 0.64, t), boom = step(0.69, 0.76, t), build = step(0.74, 0.94, t)
    const angle = 3.1416 + leave * 0.6 + meet * 7.2, apart = (portrait ? 2.2 : 3.7) * (1 - meet)
    const bx = Math.cos(angle) * apart, by = Math.sin(angle) * apart * 0.35, bz = Math.sin(angle) * apart * 0.7
    const ballSize = 0.95 + 0.35 * meet - 0.5 * step(0.64, 0.69, t)
    const show = leave * (1 - boom)

    sparks.forEach((s, i) => {
      const side = s.red ? -1 : 1, whirl = tau * 6 * s.spin * 0.5, cs = Math.cos(whirl), sn = Math.sin(whirl)
      const X = side * bx + (s.ball.x * cs - s.ball.z * sn) * ballSize, Y = side * by + s.ball.y * ballSize, Z = side * bz + (s.ball.x * sn + s.ball.z * cs) * ballSize
      const go = step(0.28 + s.lag * 0.07, 0.4 + s.lag * 0.07, t)
      const land = step(0.76 + s.lag * 0.07, 0.88 + s.lag * 0.09, t)
      const wave = 0.05 * Math.sin(tau * 2 + s.home.x * 0.9)
      if (t < 0.69) v.set(X, Y, Z).lerp(v.clone().set(s.home.x, s.home.y + wave, s.home.z), 1 - go), v.z += Math.sin(go * Math.PI) * (s.lag - 0.3) * 4
      else {
        v.copy(s.burst).multiplyScalar(s.far * boom).add({ x: X * (1 - boom), y: Y * (1 - boom), z: Z * (1 - boom) })
        v.lerp({ x: s.home.x, y: s.home.y + wave, z: s.home.z }, land)
      }
      v.toArray(pos, i * 3)
      const inName = t < 0.69 ? 1 - go : land
      c.copy(s.red ? RED : BLUE).lerp(PURPLE, meet).lerp(s.named ? PALE : PURPLE, inName)
      if (s.named) c.lerp(PURPLE, inName * 0.28 * (0.5 + 0.5 * Math.sin(tau * 2 - s.home.x * 0.8)))
      c.toArray(col, i * 3)
      size[i] = s.size * (s.named ? 0.17 + 0.05 * inName : 0.13)
      if (s.named && inName > 0.5) size[i] = size[i] + (name.dot - size[i]) * (inName - 0.5) * 2
    })
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = true

    gBlue.position.set(bx, by, bz); gRed.position.set(-bx, -by, -bz)
    const single = show * (1 - meet * 0.85)
    gBlue.scale.setScalar(5.4 * single + 0.001); gRed.scale.copy(gBlue.scale)
    const charge = step(0.58, 0.68, t) * (1 - step(0.7, 0.8, t))
    gPurple.scale.setScalar(0.001 + charge * 9 + boom * (1 - step(0.72, 0.86, t)) * 9)
    gCore.scale.setScalar(0.001 + charge * 3.4 + step(0.68, 0.7, t) * (1 - step(0.7, 0.8, t)) * 7)
    gPurple.material.opacity = 1; gPurple.position.z = gCore.position.z = -0.4
    lBlue.position.copy(gBlue.position); lRed.position.copy(gRed.position); lPurple.position.set(0, 0, 1.5)
    lBlue.intensity = lRed.intensity = 70 * single
    lPurple.intensity = 26 * (1 - leave) + 150 * charge + 26 * build
    rings.forEach((r, i) => { const k = step(0.685 + i * 0.012, 0.86 + i * 0.02, t); r.scale.setScalar(0.4 + k * (4.6 + i * 0.9)); r.material.opacity = t > 0.685 ? 0.9 * (1 - k) : 0 })

    rocks.forEach(m => {
      const u = m.userData, push = Math.sin(step(0.69, 1, t) * Math.PI) * 0.9
      m.position.set(u.x * (1 + push * 0.12), u.y * (1 + push * 0.16) + 0.14 * Math.sin(tau + u.phase), u.z)
      m.rotation.set(u.tilt, u.turn * tau + u.tilt, u.tilt * 2)
    })

    const shake = charge * 0.05
    const sway = Math.sin(tau) * 0.2
    world.rotation.set(drag.y, drag.x, 0)
    const near = Math.max(14.6, 19 / (0.65 * camera.aspect)) // step back on narrower screens
    const dist = portrait ? 25 : near + 0.9 * Math.sin(tau - 1)
    if (!portrait) { scene.fog.near = near + 1.4; scene.fog.far = near + 19.4 }
    camera.position.set(Math.sin(sway) * dist + shake * Math.sin(t * 900), 0.7 + 0.35 * Math.cos(tau) + shake * Math.cos(t * 1100), Math.cos(sway) * dist)
    camera.lookAt(0, -0.1, 0)
    label.style.opacity = Math.max(1 - step(0.28, 0.34, t), step(0.92, 0.98, t))
    renderer.render(scene, camera)
  }

  function fit() {
    renderer.setPixelRatio(recording ? 1 : Math.min(devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix()
    mat.uniforms.scale.value = (renderer.domElement.height / 2) * camera.projectionMatrix.elements[5]
  }
  fit()
  window.draw = draw
  if (recording) return draw(0)

  let t = 0, last = performance.now(), held = null
  addEventListener('resize', () => { fit(); if (calm) draw(0) })
  addEventListener('pointerdown', e => (held = [e.clientX, e.clientY]))
  addEventListener('pointerup', () => (held = null)); addEventListener('pointercancel', () => (held = null))
  addEventListener('pointermove', e => {
    if (!held) return
    drag.x += (e.clientX - held[0]) * 0.006; drag.y = Math.max(-1, Math.min(1, drag.y + (e.clientY - held[1]) * 0.006)); held = [e.clientX, e.clientY]
    if (calm) draw(0)
  })
  if (calm) return draw(0)
  renderer.setAnimationLoop(now => {
    t = (t + Math.min(0.1, (now - last) / 1000) / LOOP) % 1; last = now
    if (!held) { drag.x *= 0.97; drag.y *= 0.97 }
    draw(t)
  })
}
main()
