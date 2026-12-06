import * as THREE from 'three'
import type { LandmarkKind } from '@/lib/atlas'
import { Miniature, type XYZ } from './miniature'

const cream = '#efe4c7'
const timber = '#865033'
const tile = '#45585b'
const red = '#b0482e'
const glass = '#528898'

function gardenTree(m: Miniature, x: number, y: number, z: number, size: number, autumn = false) {
  const foliage = autumn ? ['#ba6944', '#d49350', '#e6b15c'] : ['#548263', '#75975e', '#91a968']
  m.rod([x, y, z], [x + 0.03 * size, y + 0.65 * size, z], size * 0.065, timber)
  for (const [dx, dy, dz, r, tint] of [
    [0, 0.68, 0, 0.34, 0], [-0.17, 0.73, 0.08, 0.22, 1],
    [0.15, 0.77, 0.04, 0.23, 0], [0.02, 0.92, -0.01, 0.24, 2],
  ]) {
    const crown = new THREE.IcosahedronGeometry(r * size, 1)
    const pos = crown.getAttribute('position')
    const texture = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const leafCluster = Math.sin(pos.getX(i) * 163 + pos.getY(i) * 97 + pos.getZ(i) * 37)
      texture.fill(0.88 + 0.13 * leafCluster + pos.getY(i) * 0.25, i * 3, i * 3 + 3)
    }
    crown.setAttribute('color', new THREE.Float32BufferAttribute(texture, 3))
    crown.scale(1, 1.12, 1)
    m.add(crown, foliage[tint], [x + dx * size, y + dy * size, z + dz * size])
  }
}

function footpath(m: Miniature, w: number, d: number, center: XYZ = [0, 0, 0]) {
  const [x, y, z] = center
  m.block([x, y + 0.055, z], [w, 0.11, d], '#b9ac95', 0.055)
  m.block([x, y + 0.11, z], [w - 0.035, 0.065, d - 0.035], '#e5d5b3', 0.033)
}

function archedWindow(m: Miniature, x: number, y: number, z: number, w: number, h: number) {
  m.block([x, y + h * 0.43, z], [w + 0.045, h * 0.86, 0.05], cream)
  m.round([x, y + h * 0.83, z], [w * 0.52 + 0.015, h * 0.19, 0.025], cream)
  m.box([x, y + h * 0.44, z + 0.026], [w * 0.80, h * 0.78, 0.03], '#315c6a')
  m.round([x, y + h * 0.82, z + 0.025], [w * 0.40, h * 0.14, 0.016], '#456f77')
  m.box([x, y + h * 0.47, z + 0.045], [0.018, h * 0.85, 0.022], '#bd916a')
}

function skytree(m: Miniature) {
  const enamel = '#dfe5de', truss = '#a9bdc4', cobalt = '#49778c'
  footpath(m, 2.48, 1.37)
  // A miniature of the low-rise station and shops beneath the three tower feet.
  m.block([0.48, 0.26, -0.12], [1.22, 0.27, 0.69], '#d5c9b4', 0.04)
  m.block([0.54, 0.34, -0.12], [1.09, 0.13, 0.72], glass, 0.035)
  m.block([0.50, 0.43, -0.12], [1.18, 0.08, 0.75], enamel, 0.025)
  for (let i = 0; i < 5; i++) m.box([0.20 + i * 0.18, 0.34, 0.25], [0.027, 0.115, 0.028], enamel)
  m.block([0.68, 0.49, -0.18], [0.43, 0.09, 0.24], '#b4b4a7')
  m.block([-0.80, 0.15, 0.30], [0.55, 0.07, 0.44], '#97a36e')
  gardenTree(m, -0.91, 0.15, 0.26, 0.46)
  gardenTree(m, 0.87, 0.15, 0.41, 0.34)
  const stages = [[0.16, 0.55], [0.64, 0.43], [1.13, 0.32], [1.58, 0.24], [2.06, 0.19], [2.47, 0.15]]
  const leg = (i: number, stage: number[]): XYZ => {
    const angle = i * Math.PI * 2 / 3 + Math.PI / 2
    return [-0.14 + stage[1] * Math.cos(angle), stage[0], stage[1] * Math.sin(angle)]
  }
  for (let j = 1; j < stages.length; j++) {
    for (let i = 0; i < 3; i++) {
      const a = leg(i, stages[j - 1]), b = leg(i, stages[j])
      m.rod(a, b, j < 3 ? 0.065 : 0.042, enamel)
      m.rod(a, leg(i + 1, stages[j]), 0.026, truss)
      m.rod(leg(i + 1, stages[j - 1]), b, 0.023, enamel)
      m.rod(b, leg(i + 1, stages[j]), 0.026, cobalt)
    }
  }
  m.cylinder([-0.14, 1.63, 0], 0.072, 0.139, 3.03, '#90acb9')
  for (const [y, r] of [[2.48, 0.35], [3.20, 0.245]]) {
    m.cylinder([-0.14, y, 0], r, r * 0.55, 0.17, enamel, 30)
    m.cylinder([-0.14, y + 0.109, 0], r * 0.96, r, 0.077, cobalt, 30)
    m.cylinder([-0.14, y + 0.157, 0], r * 0.91, r * 0.99, 0.039, '#e8dec5', 30)
    m.cylinder([-0.14, y + 0.196, 0], r * 0.50, r * 0.90, 0.04, truss, 30)
  }
  m.cylinder([-0.14, 3.29, 0], 0.066, 0.133, 1.24, enamel)
  m.cylinder([-0.14, 3.82, 0], 0.054, 0.073, 0.43, cobalt)
  m.cylinder([-0.14, 4.13, 0], 0.017, 0.053, 0.57, enamel)
  for (let i = 0; i < 4; i++) m.cylinder([-0.14, 3.8 + i * 0.115, 0], 0.064 - i * 0.008, 0.065 - i * 0.008, 0.024, '#a7b7b6')
}

// Tiered hip roofs dip between the raised corners of each eave.
function templeRoof(m: Miniature, x: number, y: number, z: number, radius: number, rise: number) {
  const segments = 6
  const rings = [1, 0.85, 0.58, 0.29]
  const lifts = [0, 0.12, 0.38, 1]
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  const positions: number[] = [], indices: number[] = []
  for (let side = 0; side < 4; side++) {
    const from = corners[side], to = corners[(side + 1) % 4], base = positions.length / 3
    for (const [level, ring] of rings.entries()) {
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        const curl = rise * 0.47 * Math.pow(Math.abs(2 * t - 1), 2.5) * Math.pow(ring, 3)
        positions.push((from[0] + (to[0] - from[0]) * t) * radius * ring,
          lifts[level] * rise + curl, (from[1] + (to[1] - from[1]) * t) * radius * ring)
        if (level && j) {
          const q = base + level * (segments + 1) + j
          indices.push(q - segments - 2, q, q - segments - 1, q - segments - 2, q - 1, q)
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  // A broad sunlit roof edge keeps the tiers legible after zooming out.
  m.add(geo.clone().translate(0, -0.033, 0).scale(1.025, 1, 1.025), '#9e8b69', [x, y, z])
  m.add(geo, tile, [x, y, z])
  for (const [cx, cz] of corners) {
    const end: XYZ = [x + cx * radius, y + rise * 0.48, z + cz * radius]
    const elbow: XYZ = [x + cx * radius * 0.68, y + rise * 0.39, z + cz * radius * 0.68]
    m.rod(end, elbow, radius * 0.024, '#71847d')
    m.rod(elbow, [x + cx * radius * 0.29, y + rise, z + cz * radius * 0.29], radius * 0.024, '#71847d')
  }
  m.box([x, y - 0.035, z], [radius * 1.81, 0.08, radius * 1.81], '#744630')
}

function pagoda(m: Miniature) {
  footpath(m, 2.38, 1.85)
  const x = -0.23, z = -0.105
  m.block([x, 0.23, z], [1.29, 0.17, 1.20], '#a59b8d', 0.04)
  for (let i = 0; i < 5; i++) {
    const y = 0.31 + 0.435 * i, r = 0.69 - i * 0.074
    m.box([x, y + 0.12, z], [r * 1.18, 0.26, r * 1.18], red)
    m.box([x, y + 0.115, z], [r * 1.20, 0.12, r * 1.20], '#f2d7b5')
    for (const delta of [-0.50, 0, 0.50]) {
      m.box([x + delta * r, y + 0.12, z], [0.039, 0.26, r * 1.23], red)
      m.box([x, y + 0.12, z + delta * r], [r * 1.23, 0.26, 0.039], red)
    }
    m.box([x, y + 0.056, z], [r * 1.37, 0.033, r * 1.37], '#97402f')
    m.box([x, y + 0.19, z], [r * 1.29, 0.029, r * 1.29], '#a95734')
    templeRoof(m, x, y + 0.28, z, r, 0.19)
  }
  m.cylinder([x, 2.66, z], 0.018, 0.048, 0.63, '#b38b49')
  for (let i = 0; i < 7; i++) m.cylinder([x, 2.45 + i * 0.064, z], 0.052 - 0.004 * i, 0.079 - 0.004 * i, 0.028, '#c5a361')
  const gx = 0.61, gz = 0.39
  for (const d of [-0.20, 0.20]) m.cylinder([gx + d, 0.41, gz], 0.051, 0.058, 0.53, red)
  m.box([gx, 0.62, gz], [0.59, 0.083, 0.22], red)
  templeRoof(m, gx, 0.66, gz, 0.33, 0.14)
  m.round([gx, 0.48, gz], [0.098, 0.14, 0.095], '#d85b37')
  gardenTree(m, 0.70, 0.15, -0.58, 0.69)
  gardenTree(m, -0.88, 0.15, 0.55, 0.44)
}

function museum(m: Miniature) {
  footpath(m, 2.70, 1.95)
  m.block([-0.14, 0.57, -0.17], [1.78, 0.87, 1.05], '#e8a25c', 0.10)
  m.block([-0.16, 1.02, -0.17], [1.82, 0.12, 1.09], '#9a7552', 0.052)
  m.block([-0.16, 1.10, -0.17], [1.72, 0.13, 1.01], '#88a35e', 0.063)
  // Low brass railing and ivy break up the roofline along the park facade.
  m.rod([-0.91, 1.32, 0.29], [0.47, 1.32, 0.29], 0.013, '#98805b')
  for (let i = 0; i < 9; i++) {
    const x = -0.9 + i * 0.17
    m.rod([x, 1.13, 0.29], [x, 1.32, 0.29], 0.011, '#98805b')
  }
  for (const [x,y] of [[-0.64,0.98],[-0.61,0.89],[-0.57,0.80],[-0.58,0.73],[-0.50,0.87],[-0.46,0.92]]) {
    m.round([x, y, 0.365], [0.064,0.064,0.035], '#7d915b')
  }
  // Colorful volumes, small arched windows and a planted roof at Inokashira Park.
  m.cylinder([0.68, 0.73, 0.05], 0.37, 0.37, 1.18, '#e5b763', 24)
  m.cylinder([0.68, 1.34, 0.05], 0.41, 0.39, 0.095, '#426c6d', 24)
  m.round([0.68, 1.37, 0.05], [0.405, 0.32, 0.405], '#66a49d')
  m.cylinder([0.68, 1.72, 0.05], 0.012, 0.036, 0.125, '#a57442')
  // The bright open spiral stair is visible beside the rooftop garden.
  const sx = -0.99, sz = -0.10
  for (let i = 0; i < 13; i++) {
    const angle = i * 0.58
    const tread = new THREE.BoxGeometry(0.32, 0.028, 0.105).translate(0.12, 0, 0).rotateY(angle)
    m.add(tread, '#a8653e', [sx, 0.23 + i * 0.075, sz])
    const a: XYZ = [sx + 0.26 * Math.cos(angle), 0.38 + i * 0.075, sz - 0.26 * Math.sin(angle)]
    if (i < 12) m.rod(a, [sx + 0.26 * Math.cos(angle + 0.58), a[1] + 0.075, sz - 0.26 * Math.sin(angle + 0.58)], 0.015, '#a8593e')
  }
  m.rod([sx, 0.14, sz], [sx, 1.30, sz], 0.025, '#ad6b42')
  m.cylinder([-0.82, 0.51, 0.37], 0.29, 0.29, 0.74, '#ce7953', 24)
  m.round([-0.82, 0.87, 0.37], [0.315, 0.175, 0.315], '#6b8d77')
  for (const x of [-0.43, -0.11, 0.20]) archedWindow(m, x, 0.29, 0.36, 0.175, 0.38)
  archedWindow(m, -0.82, 0.29, 0.65, 0.16, 0.28)
  for (const y of [0.41, 0.88]) {
    for (let i = 0; i < 7; i++) {
      const angle = i * 2 * Math.PI / 7
      const sin = Math.sin(angle), cos = Math.cos(angle)
      const frame: XYZ = [0.68 + sin * 0.368, y, 0.05 + cos * 0.368]
      m.add(new THREE.BoxGeometry(0.145, 0.235, 0.03).rotateY(angle), cream, frame)
      m.add(new THREE.BoxGeometry(0.111, 0.195, 0.023).rotateY(angle), '#4a6b72',
        [frame[0] + 0.019 * sin, y, frame[2] + 0.019 * cos])
      m.add(new THREE.BoxGeometry(0.135, 0.022, 0.025).rotateY(angle), '#c39c6b',
        [frame[0] + 0.027 * sin, y + 0.024, frame[2] + 0.027 * cos])
    }
  }
  m.cylinder([0.68, 0.69, 0.05], 0.378, 0.378, 0.039, '#d39f54', 24)
  m.block([-0.12, 0.44, 0.56], [0.38, 0.62, 0.14], '#91815d', 0.065)
  m.block([-0.12, 0.39, 0.64], [0.25, 0.52, 0.04], '#3c6d64', 0.022)
  m.round([-0.12, 0.74, 0.58], [0.28, 0.09, 0.22], '#81a99a')
  // Rooftop iron guardian with long arms and round, offset eyes.
  const iron = '#685c48'
  m.round([-0.28, 1.52, -0.18], [0.145, 0.205, 0.108], iron)
  m.round([-0.28, 1.72, -0.14], [0.112, 0.072, 0.098], '#786953')
  m.round([-0.29, 1.73, -0.051], [0.077, 0.039, 0.024], '#8d8068')
  m.round([-0.32, 1.739, -0.033], [0.029, 0.027, 0.017], '#ab704d')
  m.round([-0.25, 1.724, -0.033], [0.017, 0.015, 0.012], '#b68560')
  for (const sign of [-1, 1]) {
    const x = -0.28 + sign * 0.128
    m.round([x, 1.61, -0.15], [0.081,0.086,0.079], '#7c6e57')
    m.rod([x, 1.60, -0.15], [x + sign * 0.06, 1.40, -0.105], 0.05, iron)
    m.round([x + sign * 0.06, 1.39, -0.105], [0.048,0.050,0.048], '#97876a')
    m.rod([x + sign * 0.06, 1.38, -0.105], [x + sign * 0.11, 1.19, -0.052], 0.054, iron)
    m.rod([-0.28 + sign * 0.07, 1.37, -0.18], [-0.28 + sign * 0.10, 1.16, -0.11], 0.053, iron)
  }
  m.block([-0.12, 0.168, 0.83], [0.38,0.07,0.15], '#b79b73')
  m.block([-0.12, 0.206, 0.75], [0.34,0.075,0.13], '#d3b98d')
  for (const [x,z] of [[0.24,0.62],[-0.53,0.72]]) {
    m.cylinder([x,0.22,z],0.072,0.051,0.155,'#b06b4b')
    m.round([x,0.325,z], [0.088,0.079,0.077],'#708e58')
  }
  for (const [x, z, r] of [[-0.68,-0.38,0.15], [-0.77,-0.18,0.09], [0.14,0.13,0.10]]) {
    m.round([x, 1.18, z], [r, r * 0.75, r * 0.84], '#719158')
  }
  gardenTree(m, 0.99, 0.15, -0.55, 0.96)
  gardenTree(m, -1.12, 0.15, -0.48, 0.84, true)
}

function planets(m: Miniature) {
  // A cutaway inspired by the garden's ovoid sculptures and mirrored water.
  footpath(m, 2.62, 2.10)
  m.block([0, 0.19, 0.02], [2.47, 0.13, 1.95], '#768d65', 0.064)
  m.block([-0.05, 0.26, 0.06], [2.11, 0.08, 1.64], '#76aaa8', 0.04)
  m.block([0.10, 0.36, -0.75], [1.71, 0.39, 0.35], '#435d67', 0.06)
  m.block([0.06, 0.59, -0.75], [1.85, 0.09, 0.42], '#d9d6bd', 0.04)
  // Moss and tufts frame the installation like the garden floor.
  for (const [x,z,r] of [[-0.99,-0.47,0.28], [-0.93,0.09,0.24], [0.78,-0.34,0.24], [0.31,0.67,0.23], [0.57,0.71,0.18]]) {
    m.round([x, 0.31, z], [r, r * 0.38, r * 0.91], '#7d9967')
    m.round([x + r * 0.3, 0.34, z + r * 0.1], [r * 0.50,r * 0.33,r * 0.45], '#99ac72')
  }
  for (const [x, z, size, color] of [
    [-0.63, -0.28, 0.71, '#9b9ad0'], [0.08, -0.13, 0.83, '#c49bc4'],
    [0.64, 0.19, 0.59, '#94c6c0'], [-0.32, 0.43, 0.53, '#dbac95'], [-0.76, 0.40, 0.35, '#ada4c4'],
  ] as const) {
    const egg = new THREE.SphereGeometry(1, 24, 18)
    const normals = egg.getAttribute('normal')
    const reflection = new Float32Array(normals.count * 3)
    for (let i = 0; i < normals.count; i++) {
      const y = normals.getY(i)
      const skyline = 0.13 + 0.08 * Math.sin(Math.atan2(normals.getZ(i), normals.getX(i)) * 3)
      const shade = y > skyline ? 1.02 + y * 0.35 : 0.59 + (1 + y) * 0.20
      reflection.fill(shade, i * 3, i * 3 + 3)
    }
    egg.setAttribute('color', new THREE.Float32BufferAttribute(reflection, 3))
    m.add(egg.scale(size * 0.30, size * 0.53, size * 0.30), color, [x, 0.28 + size * 0.48, z])
  }
  for (let i = 0; i < 5; i++) m.block([0.98, 0.30, 0.74 - i * 0.31], [0.28, 0.07, 0.18], '#d3c5a2', 0.03)
}

function borderless(m: Miniature) {
  // The Azabudai site is underground. Show its light-filled cutaway beneath a planted roof.
  footpath(m, 2.58, 1.91)
  m.block([0, 0.22, -0.04], [2.40, 0.21, 1.61], '#424357', 0.08)
  m.block([0, 0.63, -0.75], [2.27, 0.87, 0.19], '#314956', 0.08)
  m.block([0.99, 0.61, -0.14], [0.23, 0.86, 1.28], '#bfa37f', 0.055)
  m.block([0.18, 1.09, -0.56], [1.91, 0.16, 0.65], '#bcab87', 0.075)
  m.block([0.18, 1.17, -0.56], [1.84, 0.10, 0.60], '#779665', 0.05)
  const lights = ['#f5d078', '#e99e89', '#d8a2c1', '#9cc8cf']
  for (let i = 0; i < 6; i++) {
    const x = -0.84 + i * 0.32, z = -0.16 + (i % 2) * 0.32
    const h = 0.40 + Math.sin((i + 1) * 1.4) * 0.15
    m.rod([x, 0.32, z], [x, 0.32 + h, z], 0.008, '#6a6862')
    for (let ray = 0; ray < 3; ray++) {
      const end = -0.55 + ray * 0.11
      m.rod([x + ray * 0.017, 0.35, end], [x + 0.29 + ray * 0.019, 0.97, -0.64], 0.013, lights[(i + ray) % 4])
    }
    m.round([x, 0.32 + h, z], [0.141, 0.144, 0.141], lights[i % 4])
    m.round([x + 0.08, 0.32 + h * 0.43, z + 0.15], [0.083, 0.086, 0.083], lights[(i + 1) % 4])
  }
  gardenTree(m, 0.64, 1.23, -0.56, 0.45)
  gardenTree(m, -0.30, 1.23, -0.57, 0.32)
}

function airplane(m: Miniature, x: number, y: number, z: number, tailColor: string) {
  // Nose points east. Wings sweep back toward the tail and carry paired engines.
  m.round([x, y, z], [0.65, 0.090, 0.107], '#f5efdb')
  m.round([x + 0.43, y + 0.045, z], [0.10, 0.047, 0.078], '#546f77')
  for (const side of [-1, 1]) {
    const wing = new THREE.Shape()
    wing.moveTo(-0.19, 0.035)
    wing.lineTo(0.17, 0.035)
    wing.lineTo(-0.21, 0.65)
    wing.lineTo(-0.34, 0.66)
    wing.closePath()
    const geometry = new THREE.ExtrudeGeometry(wing, { depth: 0.025, bevelEnabled: false })
    geometry.rotateX(side * Math.PI / 2)
    m.add(geometry, '#e5e6d6', [x, y, z])
    m.round([x + 0.042, y - 0.064, z + side * 0.31], [0.114, 0.056, 0.052], '#a7babb')
    m.rod([x - 0.40, y + 0.015, z], [x - 0.61, y + 0.047, z + 0.25 * side], 0.044, tailColor)
    for (let i = 0; i < 6; i++) m.round([x + 0.24 - i * 0.095, y + 0.019, z + side * 0.103], [0.022, 0.020, 0.008], '#56717b')
  }
  const fin = new THREE.Shape()
  fin.moveTo(-0.55, 0.03); fin.lineTo(-0.29, 0.03); fin.lineTo(-0.54, 0.31); fin.lineTo(-0.61, 0.32); fin.closePath()
  m.add(new THREE.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: false }), tailColor, [x, y, z - 0.02])
}

function airport(m: Miniature, onBay: boolean) {
  // Haneda's airfield sits on the bay; Narita's lies inland. The terminal
  // and runway are diagrammatic, so the aircraft remains identifiable at map scale.
  footpath(m, 3.17, 2.42)
  m.block([0, 0.16, 0], [3.10, 0.10, 2.36], onBay ? '#7bb5ba' : '#829967', 0.05)
  m.block([0, 0.228, 0.04], [2.90, 0.085, 2.04], '#b8afa0', 0.04)
  m.block([0, 0.278, 0.23], [2.79, 0.04, 0.88], '#697478', 0.02)
  for (let i = 0; i < 9; i++) {
    const x = -1.25 + i * 0.31
    m.box([x, 0.303, 0.23], [0.15, 0.012, 0.045], cream)
  }
  for (const x of [-1.24, 1.24]) for (let i = 0; i < 4; i++) {
    m.box([x, 0.305, -0.01 + i * 0.16], [0.21, 0.012, 0.055], '#e4ddc8')
  }
  m.block([0.25, 0.43, -0.67], [1.63, 0.39, 0.48], '#81969d', 0.075)
  m.block([0.25, 0.49, -0.67], [1.67, 0.15, 0.51], '#4d7485', 0.06)
  if (onBay) {
    for (let i = 0; i < 4; i++) m.round([-0.34 + i * 0.39, 0.64, -0.67], [0.26, 0.14, 0.31], '#dfdfcf')
  } else {
    m.block([0.25, 0.66, -0.67], [1.81, 0.10, 0.62], '#dedbc8', 0.05)
    for (let i = 0; i < 3; i++) m.block([-0.37 + i * 0.54, 0.49, -0.33], [0.17, 0.13, 0.30], '#b7bbad', 0.045)
    gardenTree(m, 1.26, 0.23, -0.73, 0.39)
  }
  const cx = -1.05, cz = -0.58
  m.cylinder([cx, 0.55, cz], 0.105, 0.15, 0.64, '#d5c6a6', 12)
  m.cylinder([cx, 0.90, cz], 0.255, 0.15, 0.12, '#8c9994', 8)
  m.cylinder([cx, 1.00, cz], 0.245, 0.255, 0.12, '#4c7888', 8)
  m.cylinder([cx, 1.09, cz], 0.21, 0.27, 0.075, cream, 8)
  m.rod([cx, 1.10, cz], [cx, 1.33, cz], 0.020, '#91634b')
  m.round([cx, 1.34, cz], [0.040, 0.040, 0.040], '#b96043')
  for (let i = 0; i < 7; i++) m.box([-0.43 + i * 0.215, 0.49, -0.408], [0.032, 0.15, 0.021], '#b7c9c4')
  // Gate equipment, runway lights and the taxiway on the apron.
  for (let i = 0; i < 10; i++) {
    m.cylinder([-1.23 + i * 0.275, 0.319, 0.637], 0.025, 0.026, 0.02, '#d5aa64', 8)
  }
  m.rod([-1.27, 0.281, -0.31], [0.99, 0.281, -0.31], 0.012, '#e1be6f')
  m.rod([0.99, 0.281, -0.31], [1.21, 0.281, -0.12], 0.012, '#e1be6f')
  m.block([0.85, 0.32, -0.23], [0.21, 0.085, 0.093], '#cd8946', 0.023)
  if (onBay) {
    for (let i = 0; i < 3; i++) m.rod([-1.26 + i * 0.80, 0.219, 1.09], [-1.02 + i * 0.80, 0.219, 1.09], 0.014, '#bfdbd1')
  }
  airplane(m, 0.04, 0.48, 0.39, onBay ? '#3e8695' : '#ac5041')
}

function residence(m: Miniature, inn: boolean) {
  footpath(m, 1.77, 1.60)
  const width = inn ? 0.90 : 1.10, floors = inn ? 4 : 2
  const h = 0.46, base = 0.15, top = base + floors * h
  m.block([0, (base + top) / 2, -0.08], [width, floors * h, 0.90], inn ? '#dad2b9' : '#e6d4b2', 0.035)
  for (let floor = 0; floor < floors; floor++) {
    const y = base + floor * h
    m.box([0, y + 0.26, 0.378], [width * 0.70, 0.25, 0.045], '#507075')
    m.box([0, y + 0.26, 0.411], [0.034, 0.28, 0.022], timber)
    m.box([-width * 0.51, y + 0.26, -0.08], [0.035, 0.18, 0.36], '#55767a')
    if (floor && inn) {
      m.box([0, y + 0.082, 0.44], [width * 1.04, 0.065, 0.22], '#b4b3a3')
      m.box([0, y + 0.16, 0.53], [width * 1.01, 0.13, 0.03], '#788983')
      m.box([0, y + 0.235, 0.53], [width * 1.03, 0.024, 0.035], cream)
    }
  }
  if (inn) {
    m.block([0, top, -0.08], [width * 1.13, 0.12, 1.03], '#607374', 0.035)
    m.block([0.15, top + 0.15, -0.19], [0.44, 0.24, 0.46], '#b4b9a9', 0.055)
    m.block([-0.13, 0.48, 0.50], [0.40, 0.12, 0.27], '#965639', 0.035)
  } else {
    const shape = new THREE.Shape()
    shape.moveTo(-0.64, 0); shape.lineTo(0, 0.44); shape.lineTo(0.64, 0); shape.closePath()
    m.add(new THREE.ExtrudeGeometry(shape, { depth: 1.09, bevelEnabled: false }), tile, [0, top, -0.62])
    for (let course = 1; course <= 4; course++) {
      const d = 0.12 * course
      for (const side of [-1,1]) m.rod([d*side,top+0.44-d*0.68,-0.625], [d*side,top+0.44-d*0.68,0.46], 0.009, '#66797b')
    }
    m.rod([0, top + 0.44, -0.63], [0, top + 0.44, 0.48], 0.033, '#8a9385')
    m.block([-0.30, 0.72, 0.50], [0.41, 0.10, 0.30], '#99765a', 0.035)
  }
  m.box([-0.23, 0.35, 0.42], [0.22, 0.38, 0.055], timber)
  gardenTree(m, 0.61, 0.14, 0.32, inn ? 0.63 : 0.87)
  m.round([-0.65, 0.29, 0.09], [0.13, 0.18, 0.15], '#81a170')
}

type TokyoKind = Exclude<LandmarkKind, 'ski' | 'spring' | 'ropeway'>

export function makeTokyoModel(m: Miniature, kind: TokyoKind) {
  switch (kind) {
    case 'tower': return skytree(m)
    case 'temple': return pagoda(m)
    case 'museum': return museum(m)
    case 'planets': return planets(m)
    case 'borderless': return borderless(m)
    case 'haneda': return airport(m, true)
    case 'narita': return airport(m, false)
    case 'sumida-house': return residence(m, false)
    case 'asakusa-inn': return residence(m, true)
  }
}
