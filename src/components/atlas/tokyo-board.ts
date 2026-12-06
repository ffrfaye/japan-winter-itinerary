import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Relief } from './relief'

export const tokyoBoardBounds = { west: 139.55, south: 35.525, east: 139.90, north: 35.756 }
const { west, east, south, north } = tokyoBoardBounds

// This window contains the three municipal park parcels and the GSI pond
// polygon. Their surveyed rings, including holes, supply the painted edges.
function withinInokashiraBounds(lng: number, lat: number) {
  return lng >= 139.5685 && lng <= 139.5855 && lat >= 35.6934 && lat <= 35.7026
}

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The printed surface and its relief mask share an extent, so the depressed
// bay and the glazes on its banks register with the surveyed coastline.
export function tokyoCartography(relief: Relief) {
  const image = document.createElement('canvas')
  image.width = 2400
  image.height = Math.round(image.width * (north - south) / ((east - west) * Math.cos((north + south) * Math.PI / 360)))
  const { width, height } = image
  const x = (lng: number) => (lng - west) / (east - west) * width
  const y = (lat: number) => (north - lat) / (north - south) * height
  const ctx = image.getContext('2d')!
  const random = randomSequence(1827)
  function trace(path: Path2D, line: number[][], close: boolean) {
    line.forEach(([lon, lat], i) => {
      if (i === 0) path.moveTo(x(lon), y(lat))
      else path.lineTo(x(lon), y(lat))
    })
    if (close) path.closePath()
  }
  function polygonPaths(polygons: number[][][][] = []) {
    const all = new Path2D(), local = new Path2D()
    for (const polygon of polygons) {
      const inPark = polygon[0]?.every(([lng, lat]) => withinInokashiraBounds(lng, lat))
      for (const ring of polygon) {
        trace(all, ring, true)
        if (inPark) trace(local, ring, true)
      }
    }
    return { all, local }
  }
  const ground = ctx.createLinearGradient(0, 0, width, height)
  ground.addColorStop(0, '#c0d8cf')
  ground.addColorStop(0.58, '#cedfd9')
  ground.addColorStop(1, '#d2e2d7')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, width, height)
  if (relief.grid.blockPrint) {
    // Keep fine roof prints quieter than the solid neighborhood miniatures.
    ctx.globalAlpha = 0.54
    ctx.drawImage(relief.grid.blockPrint, 0, 0, width, height)
    ctx.globalAlpha = 1
  }
  // Subtle paper grain keeps the exposed ground matte beside the glossy water.
  ctx.fillStyle = 'rgba(104,132,99,0.07)'
  for (let i = 0; i < 60000; i++) ctx.fillRect(random() * width, random() * height, 1.5, 1)
  const { all: parks, local: inokashira } = polygonPaths(relief.grid.parks)
  ctx.fillStyle = '#90ba9c'
  ctx.fill(parks, 'evenodd')
  ctx.strokeStyle = '#91ac97'
  ctx.lineWidth = 1.4
  ctx.stroke(parks)

  ctx.fillStyle = '#89b58a'
  ctx.fill(inokashira, 'evenodd')
  ctx.strokeStyle = '#6e997a'
  ctx.lineWidth = 1.3
  ctx.stroke(inokashira)
  ctx.save()
  ctx.clip(inokashira, 'evenodd')
  ctx.fillStyle = '#79a781'
  for (const [lng, lat] of relief.grid.trees ?? []) {
    if (!withinInokashiraBounds(lng, lat)) continue
    ctx.beginPath()
    ctx.ellipse(x(lng), y(lat), 4, 3, -0.4, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()

  const { all: water, local: pond } = polygonPaths(relief.grid.water)
  const mask = document.createElement('canvas')
  mask.width = 512
  mask.height = Math.round(height / width * mask.width)
  const maskContext = mask.getContext('2d')!
  maskContext.scale(mask.width / width, mask.height / height)
  maskContext.fill(water, 'evenodd')
  const waterMask = maskContext.getImageData(0, 0, mask.width, mask.height)

  ctx.save()
  ctx.clip(water, 'evenodd')
  const jade = ctx.createLinearGradient(width * 0.45, 0, width * 0.94, height)
  jade.addColorStop(0, '#86caba')
  jade.addColorStop(0.55, '#73c6b9')
  jade.addColorStop(1, '#4eaaa8')
  ctx.fillStyle = jade
  ctx.fillRect(0, 0, width, height)
  // Rings following the actual banks suggest shallows at the chart scale.
  for (const [stroke, lineWidth] of [['#78c7b9', 20], ['#a8dccc', 8], ['#daead2', 2.8]] as const) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.stroke(water)
  }
  ctx.strokeStyle = 'rgba(224,251,230,0.31)'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  for (let i = 0; i < 4500; i++) {
    const a = random() * width, b = random() * height
    const length = 2 + random() * 16
    ctx.moveTo(a, b)
    ctx.quadraticCurveTo(a + length * 0.5, b - 1.1, a + length, b)
  }
  ctx.stroke()
  ctx.restore()

  // A narrow pale bank leaves the water visible even in the pond's east arm.
  ctx.fillStyle = '#52aaa3'
  ctx.fill(pond, 'evenodd')
  ctx.strokeStyle = '#c7dfba'
  ctx.lineWidth = 1.2
  ctx.stroke(pond)

  const roads = new Path2D()
  for (const road of relief.grid.roads ?? []) trace(roads, road, false)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = '#a6b9b1'
  ctx.lineWidth = 4.7
  ctx.stroke(roads)
  ctx.strokeStyle = '#edf4e9'
  ctx.lineWidth = 3.4
  ctx.stroke(roads)
  return { ...tokyoBoardBounds, image, waterMask }
}

export type TokyoCartography = ReturnType<typeof tokyoCartography>

export function tokyoBoardMesh(relief: Relief, details: TokyoCartography) {
  const group = new THREE.Group()
  const nw = relief.point(west, north), se = relief.point(east, south)
  const width = se.x - nw.x, depth = se.z - nw.z
  const cx = (nw.x + se.x) / 2, cz = (nw.z + se.z) / 2
  // A shallow glazed lip around the top and a contrasting foot let the board
  // read as a physical object from every orbit angle.
  function slab(w: number, d: number, h: number, centerY: number, color: number, bevel: number) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, bevel),
      new THREE.MeshStandardMaterial({ color, roughness: 0.77 }))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.position.set(cx, centerY, cz)
    group.add(mesh)
  }
  slab(width + 0.12, depth + 0.12, 0.23, -1.30, 0xabb8b3, 0.09)
  slab(width + 0.28, depth + 0.28, 0.90, -0.77, 0xe1e5da, 0.11)
  slab(width + 0.24, depth + 0.24, 0.075, -0.35, 0xb7c8bf, 0.032)
  slab(width + 0.24, depth + 0.24, 0.29, -0.195, 0xe2e6dc, 0.07)

  const texture = new THREE.CanvasTexture(details.image)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const { waterMask } = details
  const shape = new THREE.PlaneGeometry(width, depth, 250, 184)
  shape.rotateX(-Math.PI / 2)
  const coords = shape.getAttribute('position')
  const uv = shape.getAttribute('uv')
  const pondLevel = relief.point(139.5775, 35.6998).y
  for (let i = 0; i < coords.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    const lng = west + u * (east - west), lat = south + v * (north - south)
    const p = relief.point(lng, lat)
    const col = Math.round(u * (waterMask.width - 1)), row = Math.round((1 - v) * (waterMask.height - 1))
    const wet = waterMask.data[4 * (row * waterMask.width + col) + 3] / 255
    const waterLevel = withinInokashiraBounds(lng, lat) ? pondLevel : -0.045
    coords.setY(i, THREE.MathUtils.lerp(p.y, waterLevel, wet))
  }
  shape.computeVertexNormals()
  const material = new THREE.MeshLambertMaterial({ map: texture })
  material.addEventListener('dispose', () => texture.dispose())
  const top = new THREE.Mesh(shape, material)
  top.position.set(cx, 0, cz)
  top.castShadow = top.receiveShadow = true
  group.add(top)
  const rimVertices: number[] = []
  const segments = shape.parameters.widthSegments, rows = shape.parameters.heightSegments
  function edge(a: number, b: number) {
    const x = coords.getX(a), z = coords.getZ(a), h = coords.getY(a)
    const x1 = coords.getX(b), z1 = coords.getZ(b), h1 = coords.getY(b)
    rimVertices.push(x,-0.07,z, x1,-0.07,z1, x,h,z, x1,-0.07,z1, x1,h1,z1, x,h,z)
  }
  for (let col = 0; col < segments; col++) {
    edge(col+1,col)
    edge(rows*(segments+1)+col,rows*(segments+1)+col+1)
  }
  for (let row=0; row<rows; row++) {
    edge(row*(segments+1),(row+1)*(segments+1))
    edge((row+1)*(segments+1)+segments,row*(segments+1)+segments)
  }
  const rimGeometry = new THREE.BufferGeometry()
  rimGeometry.setAttribute('position',new THREE.Float32BufferAttribute(rimVertices,3))
  rimGeometry.computeVertexNormals()
  const rim = new THREE.Mesh(rimGeometry,new THREE.MeshLambertMaterial({color:0xb7cbbd,side:THREE.DoubleSide}))
  rim.position.set(cx,0,cz)
  group.add(rim, parkTrees(relief))
  return group
}

function parkTrees(relief: Relief) {
  const coords = relief.grid.trees ?? []
  const group = new THREE.Group()
  if (!coords.length) return group
  const random = randomSequence(3340)
  const foliage = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial(), coords.length)
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.2, 1, 5),
    new THREE.MeshLambertMaterial({color: 0x948572}), coords.length)
  const dummy = new THREE.Object3D()
  const tints = [0x76ae94, 0x649783, 0x96b989, 0x669b86, 0x89af94]
  const tint = new THREE.Color()
  const trees: { x: number; z: number; radius: number }[] = []
  coords.forEach(([lng, lat], i) => {
    const anchor = relief.point(lng, lat)
    // Smaller crowns reveal the narrow pond between the two banks of trees.
    const canopyScale = withinInokashiraBounds(lng, lat) ? 0.43 : 1
    const r = (0.068 + random() * 0.095) * relief.scale * canopyScale
    trees.push({x: anchor.x, z: anchor.z, radius: r})
    dummy.position.copy(anchor)
    dummy.position.y += r * 0.65
    dummy.rotation.set(0, random() * 6.28, 0)
    dummy.scale.set(r * 0.18, r * 1.25, r * 0.18)
    dummy.updateMatrix()
    trunks.setMatrixAt(i,dummy.matrix)
    dummy.position.y += r * 0.93
    dummy.scale.set(r, r * (0.98 + random() * 0.34), r * 0.86)
    dummy.updateMatrix()
    foliage.setMatrixAt(i,dummy.matrix)
    foliage.setColorAt(i,tint.setHex(tints[i%tints.length]))
  })
  foliage.castShadow = foliage.receiveShadow = true
  const crowns = foliage.instanceMatrix.array.slice(), stems = trunks.instanceMatrix.array.slice()
  const crownColors = foliage.instanceColor!.array.slice()
  group.userData.clearPlinths = (plinths: readonly THREE.Box3[]) => {
    let count = 0
    trees.forEach(({x, z, radius}, i) => {
      const overlaps = plinths.some(plinth => {
        const dx = x - THREE.MathUtils.clamp(x, plinth.min.x, plinth.max.x)
        const dz = z - THREE.MathUtils.clamp(z, plinth.min.z, plinth.max.z)
        return dx * dx + dz * dz <= radius * radius
      })
      if (overlaps) return
      foliage.instanceMatrix.array.set(crowns.subarray(i * 16, i * 16 + 16), count * 16)
      trunks.instanceMatrix.array.set(stems.subarray(i * 16, i * 16 + 16), count * 16)
      foliage.instanceColor!.array.set(crownColors.subarray(i * 3, i * 3 + 3), count * 3)
      count++
    })
    foliage.count = trunks.count = count
    foliage.instanceColor!.needsUpdate = true
    foliage.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true
  }
  group.add(trunks,foliage)
  return group
}
