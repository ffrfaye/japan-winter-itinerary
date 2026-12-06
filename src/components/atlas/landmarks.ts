import type { LandmarkKind } from '@/lib/atlas'
import { Miniature } from './miniature'
import { makeTokyoModel } from './tokyo-models'

const steel = '#577078'
const glass = '#4e7988'
const timber = '#855a41'
const snow = '#f0f3e7'

function spruce(m: Miniature, x: number, z: number, height: number) {
  m.cylinder([x, height * 0.15, z], 0.025, 0.035, height * 0.30, timber, 7)
  for (let i = 0; i < 3; i++) {
    const h = height * (0.49 - i * 0.05)
    const y = height * (0.17 + i * 0.21)
    m.cylinder([x, y + h / 2, z], 0, h * 0.42, h, '#496e65', 8)
    m.cylinder([x, y + h * 0.65, z], 0, h * 0.31, h * 0.74, snow, 8)
  }
}

function lift(m: Miniature, enclosed: boolean) {
  m.cylinder([-0.38, 0.035, 0], 0.08, 0.11, 0.07, '#a1aaa4')
  m.rod([-0.38, 0.05, 0], [-0.38, 0.81, 0], 0.032, steel)
  m.box([-0.38, 0.82, 0], [0.23, 0.05, 0.12], '#829495')
  m.rod([0.36, 0, 0.02], [0.36, 1, 0.02], 0.027, steel)
  m.box([0.36, 1, 0.02], [0.19, 0.04, 0.12], '#829495')
  m.rod([-0.49, 0.84, 0], [0.44, 1.02, 0.02], 0.01, steel)
  m.rod([0, 0.93, 0], [0, 0.69, 0], 0.014, steel)
  if (enclosed) {
    m.box([0, 0.58, 0], [0.32, 0.21, 0.20], '#a4533f')
    m.box([0, 0.60, 0], [0.328, 0.095, 0.206], glass)
    m.box([0, 0.70, 0], [0.34, 0.032, 0.22], snow)
  } else {
    m.box([0, 0.67, 0], [0.26, 0.12, 0.034], '#596b65')
    m.box([0, 0.61, 0.05], [0.26, 0.028, 0.14], '#9a664d')
  }
  spruce(m, -0.20, -0.15, 0.46)
  spruce(m, 0.45, -0.08, 0.32)
}

function hotSpring(m: Miniature) {
  m.round([0, 0.067, 0], [0.53, 0.065, 0.40], '#8da89d')
  for (let i = 0; i < 9; i++) {
    const angle = i * 2 * Math.PI / 9
    const x = 0.47 * Math.cos(angle), z = 0.34 * Math.sin(angle)
    m.round([x, 0.09, z], [0.13, 0.09, 0.11], '#8a8f83')
    m.round([x, 0.15, z], [0.12, 0.05, 0.10], snow)
  }
  // A seated Japanese macaque, recognizable by its pink face and thick ruff.
  m.round([0.04, 0.23, 0], [0.18, 0.24, 0.16], '#998c76')
  m.round([0.04, 0.46, 0.025], [0.18, 0.17, 0.16], '#afa18a')
  m.round([0.04, 0.46, 0.15], [0.108, 0.10, 0.05], '#bf8272')
  m.round([0.04, 0.42, 0.18], [0.060, 0.046, 0.03], '#c69486')
  for (const x of [-0.005, 0.085]) m.round([x, 0.48, 0.196], [0.015, 0.009, 0.009], '#433e35')
}

export function createLandmark(kind: LandmarkKind) {
  const miniature = new Miniature()
  switch (kind) {
    case 'ropeway': lift(miniature, true); break
    case 'ski': lift(miniature, false); break
    case 'spring': hotSpring(miniature); break
    default: makeTokyoModel(miniature, kind)
  }
  return miniature.finish()
}
