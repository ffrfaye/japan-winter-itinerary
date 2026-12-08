import * as THREE from 'three'
import type { Relief } from './relief'

type Rect = { x: number; y: number; w: number; h: number }
type Point = { x: number; y: number }
type Coordinates = { lng: number; lat: number }

// Decorative field rows and tree groups give the regional ground its rural
// character. Their positions are illustrative; roads, water and relief use GSI.
const fieldGroups = [[0.20,0.18,-0.37], [0.72,0.15,0.12], [0.13,0.69,0.31], [0.52,0.85,-0.27], [0.87,0.57,-0.14]]
const groves = [[0.10,0.40], [0.47,0.12], [0.85,0.19], [0.90,0.76], [0.28,0.83]]
const groveOffsets = [[0,0], [-0.019,-0.013], [0.012,0.022], [0.029,0.002], [-0.013,0.020]]

function naritaGround(relief: Relief, airport: Coordinates, width: number, depth: number) {
  const { grid } = relief
  const lngSpan = width / relief.width * (grid.east-grid.west)
  const latSpan = depth / relief.depth * (grid.north-grid.south)
  const west = airport.lng-lngSpan/2, north = airport.lat+latSpan/2
  const ground = document.createElement('canvas')
  ground.width = 640
  ground.height = Math.round(ground.width*depth/width)
  const ctx = ground.getContext('2d')!

  // Tint the low valleys and plateau from the regional GSI elevation samples.
  const wash = document.createElement('canvas')
  wash.width = 88; wash.height = Math.round(wash.width*depth/width)
  const brush = wash.getContext('2d')!
  const pixels = brush.createImageData(wash.width, wash.height)
  const low = relief.top(8), range = relief.top(50)-low
  for (let row = 0; row < wash.height; row++) for (let col = 0; col < wash.width; col++) {
    const at = relief.point(west+(col+0.5)/wash.width*lngSpan, north-(row+0.5)/wash.height*latSpan)
    const t = THREE.MathUtils.clamp((at.y-low)/range,0,1)
    pixels.data.set([202-46*t, 214-22*t, 173-16*t, 255], (row*wash.width+col)*4)
  }
  brush.putImageData(pixels,0,0)
  ctx.beginPath()
  ctx.roundRect(0,0,ground.width,ground.height,ground.width*0.048)
  ctx.clip()
  ctx.drawImage(wash,0,0,ground.width,ground.height)
  const crops = ['#b6c59a','#c9cd98','#aec29a','#c9d4af','#bac7a7']
  for (const [index,[u,v,angle]] of fieldGroups.entries()) {
    ctx.save()
    ctx.translate(u*ground.width,v*ground.height)
    ctx.rotate(angle)
    for (let row=0; row<2; row++) for (let col=0; col<3; col++) {
      const x = (col-1.5)*34 + row*8, y = (row-1)*25
      ctx.fillStyle = crops[(index+row+col)%crops.length]
      ctx.fillRect(x,y,32,23)
      ctx.fillStyle = 'rgba(246,243,201,0.38)'
      for (let i=4; i<23; i+=5) ctx.fillRect(x+1,y+i,30,1)
    }
    ctx.restore()
  }
  ctx.fillStyle = '#8daa90'
  for (const [u,v] of groves) for (const [du,dv] of groveOffsets) {
    ctx.beginPath()
    ctx.ellipse((u+du)*ground.width,(v+dv)*ground.height,8,6,0.35,0,Math.PI*2)
    ctx.fill()
  }

  function trace(line: number[][]) {
    line.forEach(([lng,lat],i) => {
      const x = (lng-west)/lngSpan*ground.width, y = (north-lat)/latSpan*ground.height
      if (i === 0) ctx.moveTo(x,y)
      else ctx.lineTo(x,y)
    })
  }
  ctx.beginPath()
  for (const polygon of grid.water ?? []) for (const ring of polygon) { trace(ring); ctx.closePath() }
  ctx.fillStyle = '#8bc6b7'
  ctx.fill('evenodd')
  ctx.beginPath()
  for (const road of grid.roads ?? []) trace(road)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = '#98aa91'; ctx.lineWidth = 3.4; ctx.stroke()
  ctx.strokeStyle = '#edf0d8'; ctx.lineWidth = 1.9; ctx.stroke()
  return ground
}

// A separate model tile keeps the airport east of the city while leaving enough
// space on the main board to distinguish Asakusa from the east bank of the river.
export function naritaInset(relief: Relief, east: number, north: number, airport: Coordinates) {
  const center = relief.point(east, north)
  const width = 8.8 * relief.scale, depth = 7.2 * relief.scale
  center.x += width * 0.68
  center.z += depth * 0.42
  center.y = 0.04
  const group = new THREE.Group()
  const base = new THREE.Shape()
  const x = -width / 2, y = -depth / 2, r = width * 0.06
  base.moveTo(x + r, y)
  base.lineTo(-x - r, y); base.quadraticCurveTo(-x, y, -x, y + r)
  base.lineTo(-x, -y - r); base.quadraticCurveTo(-x, -y, -x - r, -y)
  base.lineTo(x + r, -y); base.quadraticCurveTo(x, -y, x, -y - r)
  base.lineTo(x, y + r); base.quadraticCurveTo(x, y, x + r, y)
  const geometry = new THREE.ExtrudeGeometry(base, { depth: 0.76, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, -0.84, 0)
  const vertices = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
  for (let i=0; i<vertices.count; i++) uv.setXY(i,vertices.getX(i)/width+0.5,0.5-vertices.getZ(i)/depth)
  const ground = naritaGround(relief, airport, width, depth)
  const texture = new THREE.CanvasTexture(ground)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const top = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.94 })
  top.addEventListener('dispose', () => texture.dispose())
  const tile = new THREE.Mesh(geometry, [
    top, new THREE.MeshStandardMaterial({ color: '#d3d6bd', roughness: 0.82 }),
  ])
  tile.castShadow = tile.receiveShadow = true
  group.add(tile)
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),
    new THREE.MeshLambertMaterial(), groves.length*groveOffsets.length)
  const crown = new THREE.Object3D()
  const leaves = [0x7ba18a,0x8cad8b,0x769b85,0x98b58a,0x83a783]
  for (const [i,[u,v]] of groves.entries()) for (const [j,[du,dv]] of groveOffsets.entries()) {
    const radius = (0.095+0.014*((i+j)%4))*relief.scale
    crown.position.set((u+du-0.5)*width,0.8*radius,(v+dv-0.5)*depth)
    crown.scale.set(radius,radius*1.23,radius*0.9)
    crown.rotation.y = (i+j)*1.1
    crown.updateMatrix()
    const instance = i*groveOffsets.length+j
    trees.setMatrixAt(instance,crown.matrix)
    trees.setColorAt(instance,new THREE.Color(leaves[(i+j)%leaves.length]))
  }
  trees.castShadow = trees.receiveShadow = true
  group.add(trees)
  group.position.copy(center)
  return { group, center, width, depth, ground }
}

const displaySizes: Record<string, [number, number]> = {
  // Kilometres on the board. Both the silhouette and its footprint must fit.
  tower: [5.7, 3.15], temple: [2.26, 2.58], museum: [2.7, 4.0],
  planets: [2.15, 3.97], borderless: [2.67, 4.0],
  'sumida-house': [1.6, 2.12], 'asakusa-inn': [1.9, 2.2],
  haneda: [2.65, 5.9], narita: [2.4, 5.25],
}

// Crowded miniatures stand just beside their coordinates, with a copper line
// from the actual pin to the display base.
const modelOffsetsKm: Record<string, [number, number]> = {
  skytree: [0.70, 0.38], sumida: [1.02, -1.10], kokoro: [-1.25, -1.08], sensoji: [-1.18, 0.95],
  // Leave the surveyed park and pond visible beside the enlarged museum.
  ghibli: [0.72, 3.0],
  // Expose the Toyosu quay beside the enlarged Planets miniature.
  planets: [2.85, -1.1],
}

export function tokyoModelPosition(id: string, anchor: THREE.Vector3, relief: Relief) {
  const at = anchor.clone(), offset = modelOffsetsKm[id]
  if (offset) {
    at.x += offset[0] * relief.scale
    at.z += offset[1] * relief.scale
    const g = relief.grid
    const lng = g.west + (at.x / relief.width + 0.5) * (g.east - g.west)
    const lat = g.north - (at.z / relief.depth + 0.5) * (g.north - g.south)
    at.y = relief.point(lng, lat).y + 0.02
  }
  return at
}

export function positionTokyoLandmark(object: THREE.Object3D, id: string, kind: string, anchor: THREE.Vector3, relief: Relief) {
  const [height, width] = displaySizes[kind] ?? [1.8, 3]
  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())
  object.scale.setScalar(relief.scale * Math.min(height / Math.max(0.01, size.y), width / Math.max(0.01, size.x, size.z)))
  object.position.copy(anchor)
  if (!modelOffsetsKm[id]) return
  object.position.copy(tokyoModelPosition(id, anchor, relief))
  const group = new THREE.Group()
  const from = anchor.clone(), to = object.position.clone()
  from.y += 0.055; to.y += 0.055
  const material = new THREE.MeshBasicMaterial({ color: '#ba8757' })
  const curve = new THREE.LineCurve3(from, to)
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.027, 6, false), material))
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.036, 16), material)
  ring.position.copy(from)
  group.add(ring)
  return group
}

// Project each physical model's bounds into the map so captions can clear
// the miniature itself even while the camera is rotating.
export function projectedBox(box: THREE.Box3, project: (p: THREE.Vector3) => Point): Rect {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  const corner = new THREE.Vector3()
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = project(corner.set(x, y, z))
    left = Math.min(left, p.x); top = Math.min(top, p.y)
    right = Math.max(right, p.x); bottom = Math.max(bottom, p.y)
  }
  return { x: left, y: top, w: right-left, h: bottom-top }
}

const directions = [[1,0], [-1,0], [0,1], [0,-1], [1,-1], [-1,-1], [-1,1], [1,1]]
const preferences: Record<string, number[]> = {
  sumida:[4,3,0], skytree:[0,7,4], kokoro:[5,1,3], sensoji:[1,6,2], narita:[3,4,0,2],
  haneda:[2,7,0], ghibli:[1,3,6], borderless:[6,1,2], planets:[7,0,2],
}

export function placeModelLabel(id: string, model: Rect, width: number, height: number, occupied: Rect[], w: number, h: number): Rect {
  const cx = model.x + model.w / 2, cy = model.y + model.h / 2
  const order = [...new Set([...(preferences[id] ?? []), ...directions.keys()])]
  let best = {x:cx, y:cy, w:width, h:height}, lowest = Infinity
  function intersection(a: Rect, b: Rect) {
    return Math.max(0, Math.min(a.x+a.w+3, b.x+b.w) - Math.max(a.x-3, b.x))
         * Math.max(0, Math.min(a.y+a.h+3, b.y+b.h) - Math.max(a.y-3, b.y))
  }
  for (const gap of [5, 14, 26, 44, 68, 96, 135]) {
    for (const [rank, index] of order.entries()) {
      const [dx,dy] = directions[index]
      const x = cx + dx * (model.w / 2 + width / 2 + gap) - width / 2
      const y = cy + dy * (model.h / 2 + height / 2 + gap) - height / 2
      const r = {x:THREE.MathUtils.clamp(x, 6, w-width-6), y:THREE.MathUtils.clamp(y, 6, h-height-6), w:width, h:height}
      let score = gap + rank * 2 + Math.abs(r.x-x) + Math.abs(r.y-y)
      for (const obstacle of occupied) score += Math.min(width*height, intersection(r, obstacle)) * 5
      if (score < lowest) { best = r; lowest = score }
    }
  }
  return best
}

// A paler print of the same GSI cartography sits underneath the raised city.
export function printedTabletop(relief: Relief) {
  const { grid } = relief
  const page = document.createElement('canvas')
  page.width = 1900
  page.height = Math.round(page.width * relief.depth / relief.width)
  const ctx = page.getContext('2d')!
  function trace(line: number[][], path: Path2D) {
    for (let i = 0; i < line.length; i++) {
      const x = (line[i][0] - grid.west) / (grid.east - grid.west) * page.width
      const y = (grid.north - line[i][1]) / (grid.north - grid.south) * page.height
      if (!i) path.moveTo(x,y)
      else path.lineTo(x,y)
    }
  }
  const roads = new Path2D(), water = new Path2D()
  for (const line of grid.roads ?? []) trace(line, roads)
  for (const polygon of grid.water ?? []) {
    for (const ring of polygon) {trace(ring,water); water.closePath()}
  }
  ctx.fillStyle = 'rgba(149,178,178,0.26)'
  ctx.fill(water,'evenodd')
  ctx.lineWidth = 1.2
  ctx.strokeStyle = 'rgba(149,163,152,0.24)'
  ctx.stroke(roads)
  // Fade the geographic extract into the surrounding paper at its edges.
  ctx.globalCompositeOperation = 'destination-in'
  for (const [ex,ey] of [[page.width,0],[0,page.height]]) {
    const fade = ctx.createLinearGradient(0,0,ex,ey)
    fade.addColorStop(0,'transparent'); fade.addColorStop(0.08,'black')
    fade.addColorStop(0.92,'black'); fade.addColorStop(1,'transparent')
    ctx.fillStyle = fade; ctx.fillRect(0,0,page.width,page.height)
  }
  const texture = new THREE.CanvasTexture(page)
  texture.colorSpace = THREE.SRGBColorSpace
  const paper = new THREE.MeshBasicMaterial({ map:texture, transparent:true, depthWrite:false })
  paper.addEventListener('dispose', () => texture.dispose())
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(relief.width, relief.depth),paper)
  mesh.rotation.x = -Math.PI/2
  mesh.position.y = -1.52
  mesh.renderOrder = -1
  return mesh
}

// A broad contact shadow, with a tighter dark band at the foot of each board,
// suggests the area light of a tabletop display at every orbit angle.
export function contactShadow(center: THREE.Vector3, width: number, depth: number, softness: number) {
  const image = document.createElement('canvas')
  image.width = 320
  image.height = Math.round(320 * depth/width)
  const ctx = image.getContext('2d')!
  const border = 28
  for (const [blur,alpha] of [[15,0.17],[5,0.12]]) {
    ctx.filter = 'blur(' + blur + 'px)'
    ctx.fillStyle = 'rgba(56,77,73,' + alpha + ')'
    ctx.fillRect(border,border,image.width-2*border,image.height-2*border)
  }
  const map = new THREE.CanvasTexture(image)
  map.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map,transparent:true,depthWrite:false })
  mat.addEventListener('dispose',()=>map.dispose())
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width + softness, depth + softness),mat)
  shadow.rotation.x = -Math.PI/2
  shadow.position.set(center.x + softness*0.07,-1.48,center.z + softness*0.08)
  return shadow
}
