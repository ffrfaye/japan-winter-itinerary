import * as THREE from 'three'
import { ryuooStations } from '@/data/ryuoo-ropeway'
import type { LandmarkKind } from '@/lib/atlas'
import type { AtlasPin } from './atlas-view'
import { createLandmark } from './landmarks'
import type { Relief } from './relief'

const widthsKm: Partial<Record<LandmarkKind, number>> = {
  'alpine-cottage': 1.23, ropeway: 1.2, ski: 1.85, 'woodland-lift': 1.85, spring: 1.0,
}

export function createSkiMiniature(pin: AtlasPin, relief: Relief) {
  const kind = pin.model
  if (!kind || !widthsKm[kind]) throw new Error('Missing ski miniature for ' + pin.id)
  const model = createLandmark(kind)
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3())
  const scale = widthsKm[kind] * relief.scale / size.x
  model.scale.setScalar(scale)

  const object = new THREE.Group()
  const anchor = relief.point(pin.lng, pin.lat)
  object.position.copy(anchor)
  object.userData.atlasPin = pin.id
  if (kind === 'ropeway') {
    const upper = relief.point(ryuooStations.upper.lng, ryuooStations.upper.lat)
    object.rotation.y = Math.atan2(anchor.z - upper.z, upper.x - anchor.x)
  }

  const cos = Math.cos(object.rotation.y), sin = Math.sin(object.rotation.y)
  function groundAt(x: number, z: number) {
    const dx = cos * x + sin * z, dz = -sin * x + cos * z
    const lng = pin.lng + dx / relief.width * (relief.grid.east - relief.grid.west)
    const lat = pin.lat - dz / relief.depth * (relief.grid.north - relief.grid.south)
    return relief.point(lng, lat).y - anchor.y
  }

  // Reserve level ground for the cottage facade and the bathing macaque. At these
  // two valley sites the outer garden and pool stones nest into the uphill slope.
  const valley = kind === 'alpine-cottage' || kind === 'spring' || kind === 'ropeway'
  const innerRadius = kind === 'spring' ? 0.46 : valley ? 0.62 : 1
  const exponent = kind === 'alpine-cottage' || kind === 'ropeway' ? 18 : 2
  const edge: THREE.Vector2[] = []
  const lip = scale * (valley ? 0.012 : 0.024)
  let top = 0
  for (let i = 0; i < 48; i++) {
    const angle = 2 * Math.PI * i / 48
    const a = Math.cos(angle), b = Math.sin(angle)
    const r = (Math.abs(a) ** exponent + Math.abs(b) ** exponent) ** (-1 / exponent)
    const x = a * r * (size.x * scale / 2 + lip)
    const z = b * r * (size.z * scale / 2 + lip)
    edge.push(new THREE.Vector2(x, z))
    for (let ring = 1; ring <= 6; ring++) top = Math.max(top, groundAt(x * ring * innerRadius / 6, z * ring * innerRadius / 6))
  }
  model.position.y = top
  object.add(model)
  const positions = [0, top, 0], colors: number[] = [], indices: number[] = []
  const cap = new THREE.Color(valley ? '#b7c4b8' : '#e0e7df')
  const stone = new THREE.Color(valley ? '#657b76' : '#99a9a0')
  const earth = new THREE.Color(valley ? '#9baea0' : '#99a9a0')
  colors.push(cap.r, cap.g, cap.b)
  for (const [i, p] of edge.entries()) {
    const drop = Math.max(0, top - groundAt(p.x, p.y))
    const bankWidth = valley ? Math.min(scale * 0.24, lip * 2 + drop * 0.68) : lip * 2.6
    const out = p.clone().normalize().multiplyScalar(bankWidth)
    const foot = p.clone().add(out)
    const footY = groundAt(foot.x, foot.y) - Math.max(lip * 2, 0.025 * relief.scale)
    const shoulder = p.clone().addScaledVector(out, 0.33)
    const shoulderY = top - Math.max(0, top - footY) * 0.48
    positions.push(p.x, top, p.y, shoulder.x, shoulderY, shoulder.y, foot.x, footY, foot.y)
    colors.push(cap.r, cap.g, cap.b, stone.r, stone.g, stone.b, earth.r, earth.g, earth.b)
    const v = 1 + i * 3, next = 1 + ((i + 1) % edge.length) * 3
    indices.push(0, next, v, v, next, next + 1, v, next + 1, v + 1,
      v + 1, next + 1, next + 2, v + 1, next + 2, v + 2)
  }
  const bank = new THREE.BufferGeometry()
  bank.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  bank.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  bank.setIndex(indices)
  bank.computeVertexNormals()
  object.add(new THREE.Mesh(bank, new THREE.MeshLambertMaterial({ vertexColors: true })))
  object.traverse(part => { if (part instanceof THREE.Mesh) part.castShadow = part.receiveShadow = true })
  object.updateMatrixWorld(true)
  const railMount = kind === 'ropeway'
    ? ['nearSocket', 'farSocket'].map(name => model.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()))
    : undefined
  // Use the visible model for callouts and camera framing. The skirt extends below ground.
  return { id: pin.id, object, bounds: new THREE.Box3().setFromObject(model, true), railMount }
}
