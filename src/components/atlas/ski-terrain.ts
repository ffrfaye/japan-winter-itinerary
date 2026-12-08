import * as THREE from 'three'
import { ryuooStations } from '@/data/ryuoo-ropeway'
import type { Relief } from './relief'

type Fir = { x: number; y: number; z: number; height: number; spread: number; turn: number; shade: number }
type Site = { lng: number; lat: number }

// The contours use the same two triangles per DEM cell as the 3D surface.
function drawContours(ctx: CanvasRenderingContext2D, { grid, width, depth }: Relief) {
  const { cols, rows, heights } = grid
  const dx = width / (cols - 1), dz = depth / (rows - 1)
  const major = new Path2D(), minor = new Path2D()
  function triangle(a: number, b: number, c: number) {
    const low = Math.min(heights[a], heights[b], heights[c])
    const high = Math.max(heights[a], heights[b], heights[c])
    if (low < 0) return
    for (let height = (Math.floor(low / 250) + 1) * 250; height <= high; height += 250) {
      const path = height % 500 === 0 ? major : minor
      let started = false
      for (const [i, j] of [[a, b], [b, c], [c, a]]) {
        if ((heights[i] < height) === (heights[j] < height)) continue
        const t = (height - heights[i]) / (heights[j] - heights[i])
        const x = THREE.MathUtils.lerp(i % cols, j % cols, t) * dx
        const z = THREE.MathUtils.lerp(Math.floor(i / cols), Math.floor(j / cols), t) * dz
        if (started) path.lineTo(x, z)
        else path.moveTo(x, z)
        started = true
      }
    }
  }
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const nw = row * cols + col
      triangle(nw, nw + cols, nw + 1)
      triangle(nw + 1, nw + cols, nw + cols + 1)
    }
  }
  ctx.lineWidth = 0.038
  ctx.strokeStyle = '#50716e36'
  ctx.stroke(minor)
  ctx.lineWidth = 0.055
  ctx.strokeStyle = '#54737346'
  ctx.stroke(major)
}

export function skiCartography(relief: Relief, pins: readonly Site[]) {
  const { grid, width, depth } = relief
  const { west, east, north, south, rows, cols, heights } = grid
  const xAt = (lng: number) => (lng - west) / (east - west) * width
  const zAt = (lat: number) => (north - lat) / (north - south) * depth
  function paths(lines: number[][][], close = false) {
    const path = new Path2D()
    for (const line of lines) {
      if (!line.length) continue
      path.moveTo(xAt(line[0][0]), zAt(line[0][1]))
      for (const [lng, lat] of line.slice(1)) path.lineTo(xAt(lng), zAt(lat))
      if (close) path.closePath()
    }
    return path
  }
  const roads = paths(grid.roads ?? [])
  const lakes = paths((grid.water ?? []).flat(), true)
  const image = document.createElement('canvas')
  image.width = 2304
  image.height = Math.round(image.width * depth / width)
  const ctx = image.getContext('2d')!
  ctx.scale(image.width / width, image.height / depth)
  ctx.lineCap = ctx.lineJoin = 'round'
  drawContours(ctx, relief)
  ctx.fillStyle = '#84b6bd'
  ctx.fill(lakes, 'evenodd')
  ctx.strokeStyle = '#65979c'
  ctx.lineWidth = 0.10
  ctx.stroke(lakes)
  ctx.strokeStyle = '#9a9b87'
  ctx.lineWidth = 0.14
  ctx.stroke(roads)
  ctx.strokeStyle = '#fff1d6'
  ctx.lineWidth = 0.087
  ctx.stroke(roads)

  // The groves are illustrative. Clear surveyed features and the display
  // miniatures first so trees never sit in a pond, building or road.
  const mask = document.createElement('canvas')
  mask.width = 448
  mask.height = Math.round(mask.width * depth / width)
  const stencil = mask.getContext('2d')!
  stencil.scale(mask.width / width, mask.height / depth)
  stencil.fill(lakes, 'evenodd')
  stencil.lineWidth = 0.75
  stencil.stroke(lakes)
  stencil.stroke(roads)
  const buildings = paths((grid.buildings ?? []).map(b => b.ring), true)
  stencil.fill(buildings)
  stencil.stroke(buildings)
  for (const pin of pins) {
    stencil.beginPath()
    stencil.arc(xAt(pin.lng), zAt(pin.lat), 3.4, 0, 2 * Math.PI)
    stencil.fill()
  }
  // Clear a corridor around the mapped cable and space for the summit model.
  const { lower, upper } = ryuooStations
  stencil.beginPath()
  stencil.moveTo(xAt(lower.lng), zAt(lower.lat))
  stencil.lineTo(xAt(upper.lng), zAt(upper.lat))
  stencil.lineCap = 'round'
  stencil.lineWidth = relief.scale * 0.64
  stencil.stroke()
  stencil.beginPath()
  stencil.arc(xAt(upper.lng), zAt(upper.lat), relief.scale * 0.62, 0, 2 * Math.PI)
  stencil.fill()
  const exclusion = stencil.getImageData(0, 0, mask.width, mask.height).data
  let seed = 50403
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const firs: Fir[] = []
  // Compact stands and open glades of different lengths follow the terrain.
  // Leave enough space between stems for even the widest neighboring crown.
  ctx.fillStyle = '#536f621b'
  ctx.beginPath()
  for (let patch = 0; patch < 390; patch++) {
    const cx = random() * width, cz = random() * depth
    const bearing = random() * Math.PI, length = 0.8 + random() * 2.1
    const count = 2 + Math.floor(random() * 12)
    for (let n = 0; n < count; n++) {
      const a = random() * 2 * Math.PI, r = Math.sqrt(random())
      const along = Math.cos(a) * r * length, across = Math.sin(a) * r * 0.95
      const x = cx + along * Math.cos(bearing) - across * Math.sin(bearing)
      const z = cz + along * Math.sin(bearing) + across * Math.cos(bearing)
      if (x < 0.8 || z < 0.8 || x > width - 0.8 || z > depth - 0.8) continue
      const px = Math.floor(x / width * mask.width), pz = Math.floor(z / depth * mask.height)
      if (exclusion[(pz * mask.width + px) * 4 + 3]) continue
      const col = Math.round(x / width * (cols - 1)), row = Math.round(z / depth * (rows - 1))
      const i = row * cols + col, elevation = heights[i]
      if (elevation < 580 || elevation > 1940 || Math.abs(heights[i+1] - heights[i-1]) > 255 || Math.abs(heights[i+cols] - heights[i-cols]) > 285) continue
      const p = relief.point(west + x / width * (east - west), north - z / depth * (north - south))
      const height = 0.30 + random() ** 1.6 * 0.78
      const spread = height * (0.73 + random() * 0.45)
      const turn = random() * Math.PI * 2
      firs.push({ x: p.x, y: p.y, z: p.z, height, spread, turn, shade: 0.79 + random() * 0.21 })
      const crown = 0.28 * spread
      const clearance = Math.ceil((crown + 0.35) * mask.width / width)
      for (let dz = -clearance; dz <= clearance; dz++) {
        for (let dx = -clearance; dx <= clearance; dx++) {
          if (dx*dx + dz*dz <= clearance*clearance) exclusion[((pz+dz)*mask.width + px+dx)*4+3] = 255
        }
      }
      ctx.moveTo(x + crown, z)
      ctx.ellipse(x, z, crown, crown * 0.72, turn, 0, 2 * Math.PI)
    }
  }
  ctx.fill()
  return { image, west, east, north, south, firs }
}

// One continuous, pentagonal crown with uneven boughs and a windward dusting
// of snow. The exposed trunk and three drooping skirts share one outer shell.
export function skiForestMesh(firs: readonly Fir[]) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const evergreen = new THREE.Color('#436b5e'), snow = new THREE.Color('#dce7e1'), trunk = new THREE.Color('#756d5d')
  const tint = new THREE.Color()
  const rings = [
    { y: -0.12, radius: 0.04, frost: 0.00 },
    { y: 0.21, radius: 0.04, frost: 0.00 },
    { y: 0.16, radius: 0.27, frost: 0.03 },
    { y: 0.48, radius: 0.11, frost: 0.23 },
    { y: 0.43, radius: 0.21, frost: 0.13 },
    { y: 0.71, radius: 0.08, frost: 0.42 },
    { y: 0.66, radius: 0.14, frost: 0.34 },
  ]
  for (const [level, { y, radius, frost }] of rings.entries()) {
    for (let side = 0; side < 5; side++) {
      const a = side * 2 * Math.PI / 5
      const r = radius * (0.91 + 0.09 * Math.cos(2*a + level * 0.7))
      positions.push(y*0.044 + r*Math.cos(a), y + radius*0.34*Math.sin(2*a), r*Math.sin(a))
      // Break up the snow line across the crown so each rotation reads differently.
      if (level < 2) tint.copy(trunk)
      else tint.lerpColors(evergreen, snow, frost * (0.98 + 0.69*Math.sin(a + 0.8)))
      colors.push(tint.r, tint.g, tint.b)
      if (level > 0) {
        const lo = (level-1)*5 + side, next = (level-1)*5 + (side+1)%5
        indices.push(lo, lo+5, next, next, lo+5, next+5)
      }
    }
  }
  const tip = positions.length / 3
  positions.push(0.065, 1, -0.018)
  colors.push(snow.r, snow.g, snow.b)
  for (let side = 0; side < 5; side++) indices.push(tip-5+side, tip, tip-5+(side+1)%5)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const grove = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), firs.length)
  const transform = new THREE.Object3D()
  firs.forEach(({ x, y, z, height, spread, turn, shade }, i) => {
    transform.position.set(x, y, z)
    transform.scale.set(spread, height, spread)
    transform.rotation.y = turn
    transform.updateMatrix()
    grove.setMatrixAt(i, transform.matrix)
    grove.setColorAt(i, tint.setScalar(shade))
  })
  grove.receiveShadow = true
  return grove
}
