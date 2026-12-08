import * as THREE from 'three'
import type { LandmarkKind } from '@/lib/atlas'
import { Miniature, type XYZ } from './miniature'
import { makeTokyoModel } from './tokyo-models'

const steel = '#495f68'
const glass = '#477b89'
const timber = '#78553f'
const snow = '#f6f4e9'

function spruce(m: Miniature, x: number, z: number, height: number) {
  m.cylinder([x, height * 0.19, z], height * 0.045, height * 0.06, height * 0.38, timber, 7)
  for (let i = 0; i < 3; i++) {
    const h = height * (0.49 - i * 0.05)
    const y = height * (0.17 + i * 0.21)
    m.cylinder([x, y + h / 2, z], 0, h * 0.47, h, i === 0 ? '#365f58' : '#517d6b', 9)
    m.cylinder([x, y + h * 0.71, z], 0, h * 0.31, h * 0.66, snow, 9)
  }
}

// The listing photo shows a cream gable, amber sliding windows and a raised timber veranda.
function alpineCottage(m: Miniature) {
  m.block([0, 0.045, 0.06], [1.53, 0.09, 1.18], '#aebbb0', 0.045)
  m.block([0, 0.095, 0.06], [1.51, 0.055, 1.16], snow)
  const x = -0.08, width = 0.97, depth = 0.65, front = 0.27
  m.box([x, 0.20, -0.055], [width, 0.17, depth], '#9c9686')
  m.box([x, 0.47, -0.055], [width, 0.39, depth], '#e9d7af')
  const half = width / 2
  const triangle = new THREE.Shape()
  triangle.moveTo(-half, 0)
  triangle.lineTo(half, 0)
  triangle.lineTo(0, 0.36)
  triangle.closePath()
  m.add(new THREE.ExtrudeGeometry(triangle, { depth, bevelEnabled: false }), '#f1deba', [x, 0.66, front - depth])
  const pitch = Math.atan2(0.36, half)
  for (const side of [-1, 1]) {
    const roof = new THREE.BoxGeometry(0.68, 0.056, 0.80).rotateZ(-side * pitch)
    m.add(roof, '#425866', [x + side * 0.265, 0.844, -0.055])
    const roofSnow = new THREE.BoxGeometry(0.56, 0.024, 0.76).rotateZ(-side * pitch)
    m.add(roofSnow, '#d9e7e4', [x + side * 0.25, 0.892, -0.055])
  }
  for (const [wx, wy, w, h] of [[-0.36, 0.48, 0.22, 0.23], [0.16, 0.48, 0.28, 0.24], [x, 0.755, 0.34, 0.12]]) {
    m.box([wx, wy, front + 0.009], [w + 0.035, h + 0.03, 0.028], timber)
    m.box([wx, wy, front + 0.026], [w, h, 0.018], '#efbd72')
    m.box([wx, wy, front + 0.044], [0.016, h, 0.018], timber)
  }
  for (const side of [-1, 1]) for (const z of [-0.23, 0.08]) {
    m.box([x + side * half, 0.48, z], [0.025, 0.22, 0.19], timber)
    m.box([x + side * (half + 0.014), 0.49, z], [0.013, 0.18, 0.15], '#daa969')
  }
  m.box([-0.11, 0.425, front + 0.012], [0.17, 0.29, 0.033], '#965d42')
  m.box([x, 0.245, 0.35], [1.075, 0.07, 0.27], timber)
  for (const side of [-1, 1]) {
    const cx = x + side * 0.342
    for (const dx of [-0.148, 0, 0.148]) m.box([cx + dx, 0.342, 0.47], [0.018, 0.18, 0.018], timber)
    m.box([cx, 0.427, 0.47], [0.325, 0.025, 0.025], '#785a43')
    m.box([x + side * 0.193, 0.466, 0.451], [0.029, 0.38, 0.029], timber)
  }
  m.box([x, 0.648, 0.367], [0.49, 0.037, 0.29], '#53666b')
  for (let i = 0; i < 3; i++) m.box([x, 0.13 + i * 0.04, 0.60 - i * 0.049], [0.295, 0.043, 0.063], '#c3bdad')
  spruce(m, 0.58, -0.22, 0.76)
}

function liftTower(m: Miniature, x: number, height: number) {
  m.cylinder([x, 0.087, -0.07], 0.095, 0.13, 0.135, '#a4b1ac', 8)
  m.cylinder([x, height / 2, -0.07], 0.034, 0.056, height, steel, 8)
  m.box([x, height, -0.07], [0.14, 0.064, 0.35], steel)
  for (const z of [-0.197, 0.06]) m.box([x, height + 0.035, z], [0.18, 0.044, 0.066], '#879c9c')
}

function liftCables(m: Miniature) {
  for (const [x, height] of [[-0.58, 0.88], [0.58, 1.18]]) liftTower(m, x, height)
  for (const z of [-0.197, 0.06]) m.rod([-0.65, 0.90, z], [0.65, 1.233, z], 0.014, steel)
}

function ropeway(m: Miniature) {
  m.block([0, 0.053, 0], [1.58, 0.106, 0.86], '#aab8b1', 0.05)
  m.block([0, 0.11, 0], [1.55, 0.045, 0.83], snow, 0.022)
  // The lower terminal opens toward the ropeway, leaving the red car in view at the platform.
  m.block([-0.36, 0.195, -0.035], [0.69, 0.185, 0.62], '#b3ac9b')
  m.box([-0.44, 0.50, -0.17], [0.48, 0.48, 0.31], '#d0c6ae')
  m.box([-0.44, 0.56, -0.17], [0.49, 0.15, 0.324], glass)
  for (const x of [-0.64, -0.08]) for (const z of [-0.28, 0.22]) {
    m.box([x, 0.53, z], [0.044, 0.60, 0.044], steel)
  }
  m.block([-0.33, 0.852, -0.035], [0.87, 0.106, 0.68], '#586d73')
  m.block([-0.33, 0.919, -0.035], [0.84, 0.042, 0.65], snow, 0.02)
  const railTip: XYZ = [0.59, 0.891, 0.09]
  const farSocket: XYZ = [railTip[0], railTip[1], railTip[2] - 0.034]
  const nearSocket: XYZ = [railTip[0], railTip[1], railTip[2] + 0.034]
  m.rod([-0.34, 0.764, 0.09], railTip, 0.018, steel)
  m.rod(farSocket, nearSocket, 0.023, steel)
  // A pair of hanger arms and panoramic windows distinguish the enclosed aerial tram.
  m.rod([0.20, 0.839, 0.09], [0.30, 0.713, 0.09], 0.022, steel)
  m.rod([0.41, 0.87, 0.09], [0.30, 0.713, 0.09], 0.022, steel)
  m.block([0.30, 0.514, 0.09], [0.54, 0.33, 0.33], '#bf4c3d', 0.055)
  m.block([0.30, 0.562, 0.09], [0.549, 0.171, 0.337], glass, 0.04)
  for (const z of [-0.082, 0.262]) for (const x of [0.142, 0.30, 0.458]) {
    m.box([x, 0.562, z], [0.016, 0.17, 0.012], '#d4cfb8')
  }
  m.block([0.30, 0.69, 0.09], [0.56, 0.054, 0.347], '#e4ded0', 0.024)
  spruce(m, 0.57, -0.248, 0.55)
  return { farSocket, nearSocket }
}

function chair(m: Miniature, x: number, z: number, seat: string) {
  const height = 1.066 + x * 0.255
  m.rod([x, height, z], [x, height - 0.15, z - 0.055], 0.019, steel)
  for (const side of [-1, 1]) {
    m.rod([x, height - 0.15, z - 0.055], [x + side * 0.145, height - 0.24, z - 0.055], 0.013, steel)
    m.rod([x + side * 0.145, height - 0.24, z - 0.055], [x + side * 0.145, height - 0.38, z], 0.013, steel)
  }
  m.block([x, height - 0.306, z - 0.06], [0.32, 0.14, 0.045], seat, 0.02)
  m.block([x, height - 0.38, z + 0.011], [0.32, 0.046, 0.164], seat, 0.02)
  m.rod([x - 0.144, height - 0.29, z + 0.055], [x + 0.144, height - 0.29, z + 0.055], 0.015, steel)
}

function chairlift(m: Miniature, wooded: boolean) {
  m.round([0, 0.067, -0.08], [0.81, 0.102, 0.44], snow)
  liftCables(m)
  chair(m, wooded ? -0.18 : 0.04, 0.06, wooded ? '#b46a31' : '#34768c')
  if (wooded) {
    spruce(m, 0.44, -0.28, 0.99)
    spruce(m, -0.47, -0.27, 0.77)
    spruce(m, 0.65, 0.14, 0.62)
    spruce(m, -0.67, 0.08, 0.50)
  } else {
    // A low glazed terminal gives the open highland chair a different silhouette.
    m.block([-0.49, 0.232, -0.10], [0.46, 0.33, 0.39], '#b69e77')
    m.box([-0.49, 0.314, -0.10], [0.47, 0.115, 0.40], glass)
    m.block([-0.49, 0.414, -0.10], [0.54, 0.10, 0.46], '#526d77')
    m.block([-0.49, 0.47, -0.10], [0.51, 0.049, 0.43], snow)
    spruce(m, 0.54, -0.29, 0.48)
  }
}

function hotSpring(m: Miniature) {
  m.round([0, 0.071, 0], [0.55, 0.073, 0.415], '#5d9d98')
  for (const [r, x, z] of [[0.215, 0.04, 0.02], [0.103, -0.24, 0.06]]) {
    const ring = new THREE.TorusGeometry(r, 0.009, 5, 24, Math.PI * 1.6).rotateX(-Math.PI / 2).scale(1, 1, 0.78)
    m.add(ring, '#aed3c2', [x, 0.149, z])
  }
  for (let i = 0; i < 11; i++) {
    const angle = i * 2 * Math.PI / 11
    const x = 0.48 * Math.cos(angle), z = 0.35 * Math.sin(angle)
    const radius = i % 3 === 0 ? 0.15 : 0.12
    m.round([x, 0.115, z], [radius, radius * 0.75, 0.11], i % 2 ? '#798780' : '#8c9080')
    m.round([x, 0.166, z], [radius * 0.92, radius * 0.34, 0.104], snow)
  }
  // The seated macaque's ruff, folded arms and bare pink face read against the snowy stones.
  m.round([0.045, 0.25, 0], [0.2, 0.226, 0.162], '#947f69')
  for (const side of [-1, 1]) {
    m.round([0.045 + side * 0.145, 0.247, 0.076], [0.075, 0.103, 0.08], '#a5937b')
    m.round([0.045 + side * 0.155, 0.485, 0.045], [0.055, 0.068, 0.065], '#b99581')
  }
  m.round([0.045, 0.47, 0.025], [0.175, 0.167, 0.15], '#b3a18b')
  m.round([0.045, 0.472, 0.153], [0.115, 0.099, 0.046], '#c77b6d')
  m.round([0.045, 0.424, 0.181], [0.063, 0.045, 0.036], '#d59c86')
  for (const x of [-0.005, 0.095]) m.round([x, 0.491, 0.191], [0.017, 0.011, 0.009], '#493f34')
}

export function createLandmark(kind: LandmarkKind) {
  const miniature = new Miniature()
  let mounts: Record<string, XYZ> | undefined
  switch (kind) {
    case 'alpine-cottage': alpineCottage(miniature); break
    case 'ropeway': mounts = ropeway(miniature); break
    case 'ski': chairlift(miniature, false); break
    case 'woodland-lift': chairlift(miniature, true); break
    case 'spring': hotSpring(miniature); break
    default: makeTokyoModel(miniature, kind)
  }
  return miniature.finish(mounts)
}
