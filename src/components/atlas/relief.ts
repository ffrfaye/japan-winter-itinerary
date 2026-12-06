import * as THREE from 'three'
import { tokyoBoardBounds, tokyoBoardMesh, tokyoCartography, type TokyoCartography } from './tokyo-board'
export { tokyoBoardBounds } from './tokyo-board'

export type AtlasRegion = 'japan' | 'tokyo' | 'yomase'

export interface TerrainGrid {
  west: number
  east: number
  north: number
  south: number
  cols: number
  rows: number
  heights: number[]
  rivers?: number[][][]
  roads?: number[][][]
  water?: number[][][][]
  parks?: number[][][][]
  blockPrint?: HTMLImageElement
  trees?: number[][]
  buildings?: { height: number; ring: number[][]; district?: boolean }[]
}

export const ocean = '#d8e7e6'
const water = -32768

export function makeRelief(grid: TerrainGrid, region: AtlasRegion) {
  const { west, east, north, south, cols, rows, heights } = grid
  const midLat = (north + south) / 2
  const longitudeKm = 111.32 * Math.cos(THREE.MathUtils.degToRad(midLat))
  const scale = 100 / Math.max((east - west) * longitudeKm, (north - south) * 111.1)
  const width = (east - west) * longitudeKm * scale
  const depth = (north - south) * 111.1 * scale
  const exaggeration = { japan: 20, tokyo: 4, yomase: 1.7 }[region]
  const baseline = region === 'yomase' ? 200 : 0
  const top = (height: number) => (region === 'tokyo' ? 0.035 : 0.66) + Math.max(0, height - baseline) * scale * exaggeration / 1000
  const idxAt = (x: number, z: number) => z * cols + x

  function point(lng: number, lat: number) {
    const u = (lng - west) / (east - west)
    const v = (north - lat) / (north - south)
    const x = THREE.MathUtils.clamp(u * (cols - 1), 0, cols - 1)
    const z = THREE.MathUtils.clamp(v * (rows - 1), 0, rows - 1)
    const x0 = Math.floor(x), z0 = Math.floor(z)
    const h = (dx: number, dz: number) => {
      const elevation = heights[idxAt(Math.min(x0 + dx, cols - 1), Math.min(z0 + dz, rows - 1))]
      return elevation === water ? 0 : elevation
    }
    const elevation = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(h(0, 0), h(1, 0), x - x0),
      THREE.MathUtils.lerp(h(0, 1), h(1, 1), x - x0), z - z0,
    )
    return new THREE.Vector3((u - 0.5) * width, top(elevation), (v - 0.5) * depth)
  }

  const colors = region === 'yomase'
    ? [[0, '#b8bd9b'], [400, '#a8b89b'], [850, '#86a38f'], [1200, '#b4c5b6'], [1500, '#d3ddd3'], [1800, '#ecf0e6'], [2400, '#f8f8ef']] as const
    : region === 'tokyo' ? [[0, '#d7d4bc'], [50, '#d3d2b9'], [130, '#bfcab0'], [300, '#acbea6']] as const
    : [[0, '#d3d6a8'], [100, '#bbca9b'], [280, '#9aba90'], [650, '#8eae87'], [1050, '#9fb395'], [1550, '#bbbf9f'], [1900, '#d3ccaf'], [2400, '#e6e3cd'], [2800, '#faf8e8']] as const
  const stops = colors.map(([height, hex]) => ({ height, color: new THREE.Color(hex) }))
  const tint = new THREE.Color()
  function color(height: number) {
    const next = stops.findIndex(stop => height < stop.height)
    if (next <= 0) return tint.copy(stops[next === -1 ? stops.length - 1 : 0].color)
    const a = stops[next - 1], b = stops[next]
    return tint.copy(a.color).lerp(b.color, (height - a.height) / (b.height - a.height))
  }
  return { grid, width, depth, scale, point, top, color, region }
}
export type Relief = ReturnType<typeof makeRelief>

// Intersect the DEM with the land mask, sharing coastal vertices across faces.
// The separate side wall keeps the top's shoreline normals smooth.
export function terrainMesh(relief: Relief, layers: MapDetails[]) {
  const board = layers.find((layer): layer is TokyoCartography => "waterMask" in layer)
  if (board) return tokyoBoardMesh(relief, board)
  const { grid, width, depth, top, color } = relief
  const { rows, cols } = grid
  // Regional water polygons resolve Tokyo Bay's piers and inlets more finely
  // than the sampled DEM. Give them a continuous surface at sea level.
  const heights = relief.region === 'tokyo' && grid.water?.length
    ? grid.heights.map(h => h === water ? 0 : h) : grid.heights
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const walls: number[] = [], wallColors: number[] = []
  const rawIndex = new Int32Array(rows * cols).fill(-1)
  const midpoints = new Map<number, number>()
  const wallTints = [new THREE.Color('#9caba0'), new THREE.Color('#d1c8a5'), new THREE.Color('#b9b799')]
  const bottom = relief.region === 'tokyo' ? -0.012 : -0.34
  function add(x: number, z: number, h: number) {
    const k = positions.length / 3
    positions.push((x / (cols - 1) - 0.5) * width, top(h), (z / (rows - 1) - 0.5) * depth)
    const c = color(h)
    colors.push(c.r, c.g, c.b)
    return k
  }
  function land(i: number) {
    if (rawIndex[i] === -1) rawIndex[i] = add(i % cols, Math.floor(i / cols), heights[i])
    return rawIndex[i]
  }
  function coast(a: number, b: number) {
    const key = Math.min(a, b) * heights.length + Math.max(a, b)
    const existing = midpoints.get(key)
    if (existing !== undefined) return existing
    const i = add(((a % cols) + (b % cols)) / 2, (Math.floor(a / cols) + Math.floor(b / cols)) / 2, 0)
    midpoints.set(key, i)
    return i
  }
  function wall(a: number, b: number) {
    const [ax, ay, az] = positions.slice(a * 3, a * 3 + 3)
    const [bx, by, bz] = positions.slice(b * 3, b * 3 + 3)
    const levels = [0, 0.2, 0.31, 1]
    for (let layer = 0; layer < 3; layer++) {
      const al = bottom + (ay - bottom) * levels[layer], ah = bottom + (ay - bottom) * levels[layer + 1]
      const bl = bottom + (by - bottom) * levels[layer], bh = bottom + (by - bottom) * levels[layer + 1]
      walls.push(ax, al, az, bx, bl, bz, ax, ah, az, ax, ah, az, bx, bl, bz, bx, bh, bz)
      const tint = wallTints[layer]
      for (let n = 0; n < 6; n++) wallColors.push(tint.r, tint.g, tint.b)
    }
  }
  function triangle(a: number, b: number, c: number) {
    if (heights[a] !== water && heights[b] !== water && heights[c] !== water) {
      indices.push(land(a), land(b), land(c))
      return
    }
    if (heights[a] === water && heights[b] === water && heights[c] === water) return
    const corners = [a, b, c], polygon: number[] = [], shore: number[] = []
    for (let i = 0; i < 3; i++) {
      const first = corners[i], next = corners[(i + 1) % 3]
      if (heights[first] !== water) polygon.push(land(first))
      if ((heights[first] === water) !== (heights[next] === water)) {
        const v = coast(first, next)
        polygon.push(v)
        shore.push(v)
      }
    }
    for (let i = 2; i < polygon.length; i++) indices.push(polygon[0], polygon[i - 1], polygon[i])
    wall(shore[0], shore[1])
  }
  for (let z = 0; z < rows - 1; z++) {
    for (let x = 0; x < cols - 1; x++) {
      const nw = z * cols + x
      triangle(nw, nw + cols, nw + 1)
      triangle(nw + 1, nw + cols, nw + cols + 1)
    }
  }
  function border(a: number, b: number) {
    if (heights[a] !== water) wall(land(a), heights[b] !== water ? land(b) : coast(a, b))
    else if (heights[b] !== water) wall(coast(a, b), land(b))
  }
  for (let x = 0; x < cols - 1; x++) {
    border(x, x + 1)
    border(x + (rows - 1) * cols, x + 1 + (rows - 1) * cols)
  }
  for (let z = 0; z < rows - 1; z++) {
    border(z * cols, (z + 1) * cols)
    border(z * cols + cols - 1, (z + 1) * cols + cols - 1)
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const surface = new THREE.Mesh(geo, material)
  surface.castShadow = true
  surface.receiveShadow = true
  const edge = new THREE.BufferGeometry()
  edge.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3))
  edge.setAttribute('color', new THREE.Float32BufferAttribute(wallColors, 3))
  edge.computeVertexNormals()
  const rim = new THREE.Mesh(edge, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  rim.castShadow = true
  const group = new THREE.Group()
  group.add(surface, rim)
  for (const [level, details] of layers.entries()) {
    const uv = new Float32Array(positions.length / 3 * 2)
    for (let i = 0; i < uv.length / 2; i++) {
      const lng = grid.west + (positions[i * 3] / width + 0.5) * (grid.east - grid.west)
      const lat = grid.north - (positions[i * 3 + 2] / depth + 0.5) * (grid.north - grid.south)
      uv[i * 2] = (lng - details.west) / (details.east - details.west)
      uv[i * 2 + 1] = (lat - details.south) / (details.north - details.south)
    }
    const overlayGeo = new THREE.BufferGeometry()
    overlayGeo.setAttribute('position', geo.getAttribute('position'))
    overlayGeo.setIndex(geo.index)
    overlayGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const texture = new THREE.CanvasTexture(details.image)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    const ink = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    })
    ink.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        'if (any(lessThan(vMapUv, vec2(0.0))) || any(greaterThan(vMapUv, vec2(1.0)))) discard;\n#include <map_fragment>')
    }
    const cartography = new THREE.Mesh(overlayGeo, ink)
    cartography.renderOrder = level + 1
    group.add(cartography)
    ink.addEventListener('dispose', () => texture.dispose())
  }
  return group
}

export function graticule(relief: Relief) {
  const { west, east, north, south } = relief.grid
  const step = { japan: 2, tokyo: 0.1, yomase: 0.05 }[relief.region]
  const vertices: number[] = []
  function line(lng1: number, lat1: number, lng2: number, lat2: number) {
    const a = relief.point(lng1, lat1), b = relief.point(lng2, lat2)
    vertices.push(a.x, -0.39, a.z, b.x, -0.39, b.z)
  }
  for (let lng = Math.ceil(west / step) * step - 14 * step; lng <= east + 14 * step; lng += step)
    line(lng, north + 14 * step, lng, south - 14 * step)
  for (let lat = Math.ceil(south / step) * step - 14 * step; lat <= north + 14 * step; lat += step)
    line(west - 14 * step, lat, east + 14 * step, lat)
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#789c9e', transparent: true, opacity: 0.19, depthWrite: false }))
}

// Draw the GSI vector layers once. A single overlay follows the terrain mesh
// and keeps the local road network inexpensive to orbit on a phone.
type MapDetails = { image: HTMLCanvasElement; north: number; south: number; west: number; east: number }
export function localMapDetails(relief: Relief, _pins: { lat: number; lng: number }[], coarse = false): MapDetails | undefined {
  if (relief.region === 'tokyo') return coarse ? undefined : tokyoCartography(relief)
  const { grid } = relief
  if (!grid.roads?.length && !grid.water?.length) return
  const image = document.createElement('canvas')
  const { west, east, south, north } = grid
  image.width = coarse ? 1400 : 3072
  image.height = Math.min(3072, Math.round(image.width * (north - south) / ((east - west) * Math.cos((north + south) / 2 * Math.PI / 180))))
  const ctx = image.getContext('2d')!
  // Leave a clear border so texture clamping stays transparent outside the crop.
  ctx.beginPath(); ctx.rect(2, 2, image.width - 4, image.height - 4); ctx.clip()
  function trace(line: number[][]) {
    for (let i = 0; i < line.length; i++) {
      const x = (line[i][0] - west) / (east - west) * image.width
      const y = (north - line[i][1]) / (north - south) * image.height
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
  }
  ctx.fillStyle = '#97bdc5'
  ctx.strokeStyle = '#8fb1ae'
  ctx.lineWidth = 0.7
  for (const polygon of grid.water ?? []) {
    ctx.beginPath()
    for (const ring of polygon) { trace(ring); ctx.closePath() }
    ctx.fill('evenodd')
    ctx.stroke()
  }
  ctx.beginPath()
  for (const road of grid.roads ?? []) trace(road)
  ctx.strokeStyle = '#b9b593'
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.strokeStyle = '#f3edda'
  ctx.lineWidth = 1.45
  ctx.stroke()
  return { image, west, east, north, south }
}

export function neighborhoodMesh(relief: Relief) {
  const positions: number[] = [], colors: number[] = []
  const tokyo = relief.region === 'tokyo'
  const buildings: { bounds: THREE.Box3; first: number; roofEnd: number; end: number }[] = []
  const facades = tokyo ? ['#f1eee5','#d8e4df','#d3ddde','#e9e9db','#e8d3c2'].map(c => new THREE.Color(c)) : [new THREE.Color('#ccd0c9'), new THREE.Color('#c2c7c2'), new THREE.Color('#ded5c3')]
  const roofs = tokyo ? ['#829fa8','#cc9b8e','#97a8b9','#a6b8ad','#bcc1b0','#89a3a2'].map(c => new THREE.Color(c)) : [new THREE.Color('#a8b5b2'), new THREE.Color('#c1bfb0'), new THREE.Color('#a0aeae')]
  const snow = new THREE.Color('#e6e8dd')
  function face(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: THREE.Color) {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b)
  }
  for (const [index, building] of (relief.grid.buildings ?? []).entries()) {
    if (building.ring.length < 3) continue
    if (relief.region === 'tokyo' && building.ring.some(([lng,lat]) => lng < tokyoBoardBounds.west ||
      lng > tokyoBoardBounds.east || lat < tokyoBoardBounds.south || lat > tokyoBoardBounds.north)) continue
    const base = building.ring.map(([lng, lat]) => relief.point(lng, lat))
    // At city scale, small urban blocks need a wider silhouette. Expand around
    // the surveyed centroid and preserve the orientation of each site.
    if (tokyo) {
      const bounds = new THREE.Box3().setFromPoints(base)
      const midpoint = bounds.getCenter(new THREE.Vector3())
      const area = (bounds.max.x - bounds.min.x) * (bounds.max.z - bounds.min.z)
      const targetWidth = building.district ? 0.31 : 0.17
      const factor = THREE.MathUtils.clamp(targetWidth * relief.scale / Math.sqrt(Math.max(0.001, area)),
        1.12, building.district ? 3.8 : 2.4)
      for (const p of base) {
        p.x = midpoint.x + (p.x - midpoint.x) * factor
        p.z = midpoint.z + (p.z - midpoint.z) * factor
      }
    }
    const magnification = tokyo ? (building.district ? 15 : 8) : 2.8
    const high = Math.max(...base.map(v => v.y)) + building.height / 1000 * relief.scale * magnification
    const top = base.map(v => new THREE.Vector3(v.x, high, v.z))
    const roof = relief.region === 'yomase' ? snow : roofs[index % roofs.length]
    const triangles = THREE.ShapeUtils.triangulateShape(top.map(v => new THREE.Vector2(v.x, -v.z)), [])
    const first = positions.length / 3
    for (const [a,b,c] of triangles) face(top[a],top[b],top[c],roof)
    const roofEnd = positions.length / 3
    const facade = facades[index % facades.length]
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      face(base[i], base[j], top[i], facade)
      face(base[j], top[j], top[i], facade)
    }
    if (tokyo) {
      const bounds = new THREE.Box3().setFromPoints(base)
      bounds.min.y = bounds.max.y = 0
      buildings.push({ bounds, first, roofEnd, end: positions.length / 3 })
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}))
  if (tokyo) {
    const vertices = geometry.getAttribute('position')
    const order = vertices.count > 65535 ? new Uint32Array(vertices.count) : new Uint16Array(vertices.count)
    for (let i = 0; i < order.length; i++) order[i] = i
    const index = new THREE.BufferAttribute(order, 1).setUsage(THREE.DynamicDrawUsage)
    geometry.setIndex(index)
    const triangle = new THREE.Triangle()
    // Keep an entire illustrated building or omit it. Its roof triangles give
    // the exact ground footprint even for a diagonal or concave block.
    mesh.userData.clearPlinths = (plinths: readonly THREE.Box3[]) => {
      let count = 0
      for (const building of buildings) {
        const overlaps = plinths.some(plinth => {
          if (!plinth.intersectsBox(building.bounds)) return false
          for (let i = building.first; i < building.roofEnd; i += 3) {
            triangle.a.set(vertices.getX(i), 0, vertices.getZ(i))
            triangle.b.set(vertices.getX(i + 1), 0, vertices.getZ(i + 1))
            triangle.c.set(vertices.getX(i + 2), 0, vertices.getZ(i + 2))
            if (plinth.intersectsTriangle(triangle)) return true
          }
          return false
        })
        if (!overlaps) for (let i = building.first; i < building.end; i++) order[count++] = i
      }
      geometry.setDrawRange(0, count)
      index.needsUpdate = true
    }
  }
  mesh.receiveShadow = mesh.castShadow = true
  return mesh
}

/** Clear the fixed base of each display model whenever its responsive size changes. */
export function setTokyoMiniatureFootprints(scene: THREE.Object3D, footprints: readonly THREE.Box3[]) {
  const plinths = footprints.map(footprint => {
    const flat = footprint.clone()
    flat.min.y = flat.max.y = 0
    return flat
  })
  scene.traverse(object => object.userData.clearPlinths?.(plinths))
}
