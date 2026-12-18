import * as THREE from 'three'

// World units are yards. A fixed seed keeps the pitch and stands identical on replay.
const HALF = 80 / 3
const TAU = Math.PI * 2
const INK = '#101d26'
const ACCENT = '#c3f757'

function randomSequence(seed) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

function canvas(width, height) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  return el.getContext('2d', { alpha: false })
}

function texture(ctx, repeat = false) {
  const map = new THREE.CanvasTexture(ctx.canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  if (repeat) map.wrapS = THREE.RepeatWrapping
  return map
}

// Condensed athletic numerals, each drawn in a 1 x 1 design square.
const digits = [
  [[.17,0, .83,0, 1,.12, 1,.88, .83,1, .17,1, 0,.88, 0,.12],
   [.31,.15, .69,.15, .69,.85, .31,.85]],
  [[.12,.12, .43,0, .69,0, .69,.84, .93,.84, .93,1, .08,1, .08,.84, .37,.84, .37,.21, .12,.28]],
  [[0,.12, .17,0, .83,0, 1,.12, 1,.43, .3,.77, .3,.85, .71,.85, .71,.74, 1,.74, 1,1, 0,1, 0,.67, .69,.34, .69,.15, .31,.15, .31,.3, 0,.3]],
  [[0,.12, .17,0, .83,0, 1,.12, 1,.39, .86,.5, 1,.6, 1,.88, .83,1, .17,1, 0,.88, 0,.7, .31,.7, .31,.85, .69,.85, .69,.58, .33,.58, .33,.42, .69,.42, .69,.15, .31,.15, .31,.3, 0,.3]],
  [[.49,0, .87,0, .87,.61, 1,.61, 1,.76, .87,.76, .87,1, .55,1, .55,.76, 0,.76, 0,.59],
   [.28,.61, .55,.61, .55,.26]],
  [[0,0, 1,0, 1,.15, .31,.15, .31,.38, .83,.38, 1,.5, 1,.88, .83,1, .17,1, 0,.88, 0,.71, .31,.71, .31,.85, .69,.85, .69,.53, 0,.53]],
]

function polygon(ctx, xy) {
  ctx.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i+1])
  ctx.closePath()
}

function yardNumber(ctx, x, side) {
  const number = Math.min(x, 100 - x) / 10
  ctx.save()
  ctx.translate(x, side * (HALF - 11))
  if (side < 0) ctx.rotate(Math.PI)
  for (let i = 0; i < 2; i++) {
    ctx.save()
    ctx.translate(i ? .23 : -1.48, -1)
    ctx.scale(1.25, 2)
    ctx.beginPath()
    for (const path of digits[i ? 0 : number]) polygon(ctx, path)
    ctx.fill('evenodd')
    ctx.restore()
  }
  if (x !== 50) {
    ctx.scale(Math.sign(x - 50) * side, 1)
    ctx.beginPath()
    polygon(ctx, [1.88,-.84, 2.73,-.58, 1.88,-.32])
    ctx.fill()
  }
  ctx.restore()
}

// This is baked once, so details like paint wear have no per-frame shader cost.
function fieldMap() {
  const ctx = canvas(4096, 2048)
  const rand = randomSequence(493)
  const rect = (color, x, z, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, z, w, h)
  }
  ctx.setTransform(32, 0, 0, 32, 14 * 32, 32 * 32)
  rect('#345d46', -14, -32, 128, 64)
  rect('#edece0', -12, -HALF - 2, 124, 2 * HALF + 4)
  for (let i = 0; i < 20; i++) {
    rect(i % 2 ? '#407e43' : '#448547', i * 5, -HALF, 5, HALF * 2)
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(side < 0 ? -5 : 105, 0)
    ctx.rotate(side * Math.PI / 2)
    rect(INK, -HALF, -5, 2 * HALF, 10)
    ctx.beginPath()
    ctx.rect(-HALF, -5, 2 * HALF, 10)
    ctx.clip()
    for (let x = -26; x < 26; x += 2) {
      ctx.beginPath()
      polygon(ctx, [x-1,5, x+3,-5, x+3.3,-5, x-.7,5])
      ctx.fillStyle = '#192b35'
      ctx.fill()
    }
    ctx.scale(1.04, 1.25)
    ctx.font = 'italic 900 5.5px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = .12
    ctx.strokeStyle = '#f9f9f0'
    ctx.fillStyle = '#f9f9f0'
    ctx.strokeText('FOOTBALL GOD', 0, .28, 47)
    ctx.fillText('FOOTBALL GOD', 0, .28, 47)
    rect(ACCENT, -22, 2.74, 44, .13)
    ctx.restore()
  }
  const white = '#f1f2e7'
  for (let x = 0; x <= 100; x += 5) {
    const width = x === 0 || x === 100 ? .23 : .116
    rect(white, x - width / 2, -HALF, width, HALF * 2)
  }
  for (const side of [-1, 1]) {
    for (let x = 1; x < 100; x++) {
      if (x % 5) {
        rect(white, x - .056, side * 3.0833, .112, side * .667)
        rect(white, x - .056, side * (HALF - .36), .112, -side * .667)
      } else {
        rect(white, x - .33, side * 3.0833, .66, side * .105)
      }
    }
    for (let x = 10; x <= 90; x += 10) yardNumber(ctx, x, side)
    rect(white, side > 0 ? 97.94 : 1.94, -.33, .12, .66)
    rect('#283839', 25, side * (HALF + 3.8), 50, side * 1.55)
    for (let x = -10; x < 110; x += 2) {
      rect(white, x, side * (HALF + 3.25), 1, side * .105)
    }
    for (let x = -10; x < 110; x += 1) {
      rect('#b1bcb8', x, side * (HALF + 1.91), .95, side * .05)
    }
  }
  // Divots are denser between the hashes, with alternating light and dark edges.
  ctx.save()
  for (let i = 0; i < 4600; ++i) {
    const x = rand() * 100
    const z = (rand() + rand() - 1) * HALF
    const w = .032 + rand() * .18
    const h = .016 + rand() * .055
    rect('rgba(24,49,27,.25)', x, z, w, h)
    rect('rgba(214,202,116,.15)', x + w * .28, z + h, w * .7, h * .65)
  }
  ctx.restore()
  // Grass mottling at three frequencies. Small noise tiles keep the large canvas on the GPU.
  ctx.resetTransform()
  const noise = canvas(256, 256)
  const tile = noise.createImageData(256, 256)
  for (let p = 0; p < tile.data.length; p += 4) {
    const v = Math.floor((rand() + rand()) * 127.5)
    tile.data[p] = tile.data[p+1] = tile.data[p+2] = v
    tile.data[p+3] = 255
  }
  noise.putImageData(tile, 0, 0)
  ctx.globalCompositeOperation = 'overlay'
  for (const [x, y, alpha] of [[18, 12, .046], [3, 2, .105], [1, 1, .29]]) {
    ctx.setTransform(x, 0, 0, y, 0, 0)
    ctx.fillStyle = ctx.createPattern(noise.canvas, 'repeat')
    ctx.globalAlpha = alpha
    ctx.fillRect(0, 0, 4096/x, 2048/y)
  }
  ctx.resetTransform()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  const falloff = ctx.createLinearGradient(0, 0, 0, 2048)
  falloff.addColorStop(0, 'rgba(12,28,33,.29)')
  falloff.addColorStop(.22, 'rgba(12,28,33,0)')
  falloff.addColorStop(.78, 'rgba(12,28,33,0)')
  falloff.addColorStop(1, 'rgba(12,28,33,.29)')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 4096, 2048)
  return texture(ctx)
}

const shirts = ['#24344d', '#752937', '#c23743', '#e2ded1', '#222935', '#a92d40', '#384d68', '#52668a', '#18232d', '#bd4046']
const skin = ['#8b5033', '#4b302b', '#d69b75', '#c3855e', '#a06a4a']

function standsMap() {
  const ctx = canvas(2048, 512)
  const rand = randomSequence(7123)
  const pick = palette => palette[Math.floor(rand() * palette.length)]
  ctx.fillStyle = '#161e27'
  ctx.fillRect(0, 0, 2048, 512)
  for (let row = 0; row < 16; ++row) {
    const y = (row + 1) * 32
    ctx.fillStyle = '#353841'
    ctx.fillRect(0, y - 9, 2048, 3)
    for (let i = 0; i < 64; ++i) {
      const x = i * 32 + 16
      if (i % 32 < 2) {
        ctx.fillStyle = '#56565a'
        ctx.fillRect(x - 16, y - 32, 32, 32)
        ctx.fillStyle = '#323840'
        for (let j = 0; j < 3; ++j) ctx.fillRect(x - 16, y - 30 + j * 11, 32, 4)
        continue
      }
      const sy = y - 18 - rand() * 7
      const sx = x + rand() * 5 - 2.5
      ctx.fillStyle = '#121c28'
      ctx.fillRect(x-14, y-23, 28, 23)
      if (rand() < .055) continue
      const shirt = pick(shirts)
      const face = pick(skin)
      ctx.fillStyle = shirt
      ctx.beginPath()
      ctx.ellipse(sx, sy + 17, 12, 13, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(0,0,0,.38)'
      ctx.fillRect(sx-10, sy+19, 20, 8)
      if (rand() < .17) {
        ctx.strokeStyle = face
        ctx.lineWidth = 3.5
        ctx.beginPath()
        ctx.moveTo(sx-10, sy+12)
        ctx.lineTo(sx-15, sy - 8)
        ctx.moveTo(sx+10, sy+12)
        ctx.lineTo(sx+15, sy - 6)
        ctx.stroke()
      }
      ctx.fillStyle = face
      ctx.beginPath()
      ctx.ellipse(sx, sy, 5.5, 7, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = rand() < .33 ? pick(shirts) : '#201c1e'
      ctx.fillRect(sx-5, sy-7, 11, 4)
      if (rand() < .32) {
        ctx.fillStyle = '#cfcac5'
        ctx.fillRect(sx-3, sy+11, 5, 6)
      }
    }
  }
  return texture(ctx, true)
}

function ribbonMap() {
  const ctx = canvas(2048, 128)
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, 2048, 128)
  for (let i = 0; i < 2; ++i) {
    const x = i * 1024
    ctx.fillStyle = i ? '#eef1ef' : ACCENT
    ctx.fillRect(x, 0, 2, 128)
    ctx.font = 'italic 900 73px Arial, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillText('FOOTBALL GOD', x+62, 68, 690)
    for (let j = 0; j < 3; j++) {
      const a = x + 756 + j * 62
      ctx.beginPath()
      polygon(ctx, [a,27, a+37,27, a+63,64, a+37,101, a,101, a+26,64])
      ctx.fill()
    }
  }
  return texture(ctx, true)
}

// Walk a rounded rectangle clockwise, retaining local normals for parallel tiers.
function perimeter() {
  const points = []
  let length = 0
  const add = (x, z, nx, nz) => {
    const prev = points.at(-1)
    if (prev) length += Math.hypot(x - prev.x, z - prev.z)
    points.push({ x, z, nx, nz, length })
  }
  for (let k = 0; k < 4; ++k) {
    const cx = k < 2 ? 104 : -4
    const cz = k === 0 || k === 3 ? -22 : 22
    for (let j = 0; j <= 16; ++j) {
      const a = (k - 1 + j / 16) * Math.PI / 2
      const nx = Math.cos(a), nz = Math.sin(a)
      add(cx + 15 * nx, cz + 15 * nz, nx, nz)
    }
  }
  const first = points[0]
  add(first.x, first.z, first.nx, first.nz)
  return points
}

function batch(group, name, geometry, luminous = false) {
  const items = []
  const dummy = new THREE.Object3D()
  function add(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    items.push([dummy.matrix.clone(), color])
  }
  add.flush = () => {
    const material = luminous ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial()
    const mesh = new THREE.InstancedMesh(geometry, material, items.length)
    mesh.name = name
    const c = new THREE.Color()
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, c.set(color))
    })
    group.add(mesh)
  }
  return add
}

function buildBowl(group, box, glow, head) {
  const path = perimeter()
  const crowd = standsMap(), signage = ribbonMap()
  const surface = new THREE.MeshLambertMaterial({ vertexColors: true })
  const seats = new THREE.MeshBasicMaterial({ vertexColors: true, map: crowd })
  const ribbon = new THREE.MeshBasicMaterial({ vertexColors: true, map: signage })
  const led = new THREE.MeshBasicMaterial({ vertexColors: true })
  const buffers = new Map()
  function strip(mat, d0, h0, d1, h1, tint, repeats = 1) {
    if (!buffers.has(mat)) buffers.set(mat, { position: [], color: [], uv: [], index: [] })
    const { position, color, uv, index } = buffers.get(mat)
    const c = new THREE.Color(tint)
    let dist = 0
    const d = (d0 + d1) * .5
    let lastX, lastZ
    const length = path.at(-1).length + TAU * d
    path.forEach(({ x, z, nx, nz }, i) => {
      const px = x + nx*d, pz = z + nz*d
      if (i) dist += Math.hypot(px - lastX, pz - lastZ)
      lastX = px
      lastZ = pz
      const u = repeats * dist / length
      const a = position.length / 3
      position.push(x + nx*d0, h0, z + nz*d0, x + nx*d1, h1, z + nz*d1)
      color.push(c.r, c.g, c.b, c.r, c.g, c.b)
      uv.push(u, 0, u, 1)
      if (i) index.push(a-2, a, a+1, a+1, a-1, a-2)
    })
  }
  // Field-level padding, low row of seats, club windows, upper bowl and cantilever.
  strip(surface, 0, -.1, 0, 1.4, '#16242e')
  strip(ribbon, -.04, .32, -.04, 1.16, '#ffffff', 27)
  strip(surface, 0, 1.4, 2.2, 1.55, '#61707c')
  strip(surface, 2.2, 1.55, 2.2, 2.6, '#313d46')
  strip(seats, 2.2, 2.6, 15.6, 11.2, '#ffffff', 11)
  strip(surface, 15.6, 11.2, 15.6, 15.7, '#182332')
  strip(ribbon, 15.5, 11.4, 15.5, 12.73, '#ffffff', 23)
  strip(led, 15.5, 12.85, 15.5, 12.98, '#b6e7f0')
  strip(surface, 15.6, 15.7, 12.1, 16.4, '#475260')
  strip(surface, 12.1, 16.4, 12.1, 17.4, '#1c2834')
  strip(led, 12, 17.25, 12, 17.42, '#dce6ef')
  strip(seats, 12.1, 17.4, 25.3, 28.6, '#e6e9ef', 12)
  strip(surface, 25.3, 28.6, 25.3, 31, '#121d29')
  strip(ribbon, 25.2, 29.12, 25.2, 30.8, '#eef2f8', 22)
  strip(seats, 25.3, 31, 39, 43.2, '#b5c3d6', 14)
  strip(surface, 39, 43.2, 39, 46, '#242f40')
  strip(surface, 41, 49.4, 9.5, 45.7, '#3d4957')
  strip(surface, 9.5, 45.7, 9.5, 47.7, '#212c3a')
  strip(led, 9.4, 46, 9.4, 46.18, '#f1f7ff')
  strip(surface, 9.5, 47.7, 41, 50.5, '#5b6876')
  for (const [mat, b] of buffers) {
    const geometry = new THREE.BufferGeometry()
    for (const attr of ['position', 'color', 'uv']) {
      geometry.setAttribute(attr, new THREE.Float32BufferAttribute(b[attr], attr === 'uv' ? 2 : 3))
    }
    geometry.setIndex(b.index)
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.name = mat === seats ? 'Packed stands' : mat === ribbon ? 'Ribbon display' : 'Bowl'
    group.add(mesh)
  }

  const rand = randomSequence(4213)
  const pick = palette => palette[Math.floor(rand() * palette.length)]
  // Interpolate along each curve and straight in world space to place real parallax
  // geometry in front of the crowd texture, with lights and girders high overhead.
  for (let i = 1; i < path.length; ++i) {
    const a = path[i-1], b = path[i]
    const count = Math.max(1, Math.round((b.length - a.length) / .68))
    for (let j = 0; j < count; ++j) {
      const t = (j + .5) / count
      const nx = THREE.MathUtils.lerp(a.nx, b.nx, t)
      const nz = THREE.MathUtils.lerp(a.nz, b.nz, t)
      const x = THREE.MathUtils.lerp(a.x, b.x, t)
      const z = THREE.MathUtils.lerp(a.z, b.z, t)
      const yaw = Math.atan2(nx, nz)
      const local = (fn, color, along, up, out, w, h, d, pitch = 0) =>
        fn(color, x + nx*out + nz*along, up, z + nz*out - nx*along, w, h, d, pitch, yaw)
      const seat = Math.round((a.length + (b.length - a.length)*t) / .68)
      if (seat % 32 > 1 && rand() < .97) {
        const rise = rand() * .21 + (rand() < .14 ? .26 : 0)
        const shirt = pick(shirts)
        local(box, shirt, 0, 2.02+rise*.5, 1.04, .48, .76+rise, .33)
        local(head, pick(skin), 0, 2.51+rise, 1, .25, .31, .27)
        local(box, rand() < .35 ? shirt : '#241e1f', 0, 2.63+rise, 1, .25, .1, .28)
        if (rand() < .16) {
          local(box, shirt, .28, 2.42+rise, 1, .125, .72, .13, -.19)
        }
      }
      if (j % 4 === 0) {
        const windowLight = rand() < .3 ? '#9a9178' : '#354757'
        local(glow, windowLight, 0, 14.22, 15.48, 2.49, 1.68, .07)
        local(box, '#526370', 0, .7, 0, .035, 1.4, .07)
      }
      if (j % 12 === 0 && (count > 6 || i % 3 === 0)) {
        local(box, '#293745', 0, 46.85, 25.22, .46, 1.14, 31.6, -.117)
        local(box, '#384754', 0, 45.7, 39.4, .75, 6.1, .75)
        local(box, '#14202c', 0, 44.67, 11, 7.5, 1.86, .62, -.55)
        for (let col = 0; col < 10; ++col) {
          for (const row of [-1, 1]) {
            local(glow, '#f3fbff', (col - 4.5)*.717, 44.47 + row*.345, 10.58 - row*.21, .63, .64, .16, -.55)
          }
        }
      }
    }
  }
}

function buildEquipment(group, box, cylinder) {
  // Soft contact shadows keep sideline props grounded outside the play's shadow map.
  const contactPos = [], contactUV = [], contactIndex = []
  function contact(x, z, w, d) {
    const i = contactPos.length / 3
    contactPos.push(x-w,.012,z+d, x+w,.012,z+d, x+w,.012,z-d, x-w,.012,z-d)
    contactUV.push(0,0, 1,0, 1,1, 0,1)
    contactIndex.push(i,i+1,i+2,i+2,i+3,i)
  }
  const yellow = '#ffdb18'
  for (const side of [-1, 1]) {
    const x = side < 0 ? -10 : 110
    const base = x + side * 2.2
    contact(base, 0, .9, .9)
    cylinder(INK, base, 1.03, 0, .57, 2.06, .57)
    cylinder(ACCENT, base, 1.91, 0, .585, .085, .585)
    cylinder(yellow, base, 2.19, 0, .175, .57, .175)
    cylinder(yellow, x, 10/3, 0, .14, 37/6 + .135, .14, Math.PI/2)
    // Sweep the support from the padded stanchion to the crossbar.
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(base, 2.41, 0), new THREE.Vector3(base, 10/3, 0),
      new THREE.Vector3(base - side * .86, 10/3, 0), new THREE.Vector3(x, 10/3, 0)
    )
    const support = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, .09, 8), new THREE.MeshLambertMaterial({ color: yellow }))
    group.add(support)
    for (const s of [-1, 1]) {
      cylinder(yellow, x, 55/6, s * 37/12, .106, 35/3, .106)
      box('#f67227', x + .28, 14.92, s * 37/12, .62, .098, .026, 0, .04, -.14)
      for (const end of [x, x - 10*side]) {
        box('#ff641d', end, .25, s * (HALF + .06), .135, .5, .135)
        contact(end, s * (HALF + .06), .32, .28)
      }
    }

    // Benches, silver bleacher supports and equipment trunks.
    for (const mid of [30, 41, 59, 70]) {
      contact(mid, side * 32.75, 5.8, 1.17)
      contact(mid, side * 34.8, 2.14, 1.19)
      box('#b4c2c9', mid, .48, side * 32.75, 8, .1, .74)
      box('#8f9fa8', mid, .88, side * 33.12, 8, .6, .12, side*.14)
      for (const dx of [-3.45, 0, 3.45]) {
        box('#596572', mid + dx, .24, side * 32.75, .15, .48, .57)
      }
      box('#192631', mid, .52, side * 34.8, 2.45, 1, 1.1)
      box('#7c8990', mid, 1.02, side * 34.8, 2.5, .1, 1.14)
      for (const dx of [-.87, 0, .87]) {
        cylinder('#ef5721', mid + dx, 1.52, side * 34.8, .74, .9, .74)
        cylinder('#f5f4e9', mid + dx, 1.95, side * 34.8, .79, .1, .79)
      }
    }
  }

  const ctx = canvas(1024, 128)
  ctx.fillStyle = '#fa641e'
  ctx.fillRect(0, 0, 1024, 128)
  ctx.font = '900 97px Arial, sans-serif'
  ctx.fillStyle = '#1d1d1e'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const pos = [], uv = [], index = []
  for (let n = 0; n <= 5; ++n) ctx.fillText(n ? String(n*10) : 'G', (n + .5) * 160, 69, 143)
  for (const side of [-1, 1]) {
    for (let x = 0; x <= 100; x += 10) {
      const z = side * (HALF+2.36)
      contact(x, z+side*.24, .88, .58)
      const n = Math.min(x, 100 - x)/10
      const i = pos.length / 3
      pos.push(x + side*.46,.02,z, x - side*.46,.02,z, x - side*.46,.75,z+side*.22, x + side*.46,.75,z+side*.22)
      const u = n*160/1024, v = u+160/1024
      uv.push(u,0, v,0, v,1, u,1)
      index.push(i,i+1,i+2,i+2,i+3,i)
      box('#cf561d', x, .37, z+side*.36, .91, .74, .095, -side*.31)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture(ctx) })))

  const shade = canvas(64, 64)
  const fade = shade.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0, '#fff')
  fade.addColorStop(.4, '#d6d6d6')
  fade.addColorStop(1, '#000')
  shade.fillStyle = fade
  shade.fillRect(0, 0, 64, 64)
  const shadowGeometry = new THREE.BufferGeometry()
  shadowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(contactPos, 3))
  shadowGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(contactUV, 2))
  shadowGeometry.setIndex(contactIndex)
  const shadow = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({
    color: '#071321', alphaMap: new THREE.CanvasTexture(shade.canvas),
    transparent: true, opacity: .55, depthWrite: false,
  }))
  shadow.name = 'Equipment shadows'
  group.add(shadow)
}

export function buildStadium(scene) {
  const group = new THREE.Group()
  group.name = 'Football God | Stadium'
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(128, 64), new THREE.MeshLambertMaterial({ map: fieldMap() }))
  turf.name = 'Turf'
  turf.rotation.x = -Math.PI / 2
  turf.position.x = 50
  turf.receiveShadow = true
  group.add(turf)

  const box = batch(group, 'Architecture and equipment', new THREE.BoxGeometry())
  const glow = batch(group, 'Suite windows and floodlights', new THREE.BoxGeometry(), true)
  const head = batch(group, 'Front row faces', new THREE.IcosahedronGeometry(.5, 0))
  const cylinder = batch(group, 'Posts and padding', new THREE.CylinderGeometry(.5, .5, 1, 12))
  box('#334440', 50, -.14, 0, 142, .25, 76)
  buildBowl(group, box, glow, head)
  buildEquipment(group, box, cylinder)
  for (const add of [box, glow, head, cylinder]) add.flush()
  scene.add(group)
  return group
}
