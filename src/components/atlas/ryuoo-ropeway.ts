import * as THREE from 'three'
import { ryuooStations } from '../../data/ryuoo-ropeway'
import type { Relief } from './relief'

// Both intermediate OSM nodes are mapped pylons. Heights, cable sag and the
// upper station building are illustrative at this regional scale.
// © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright
// https://www.openstreetmap.org/way/455838288 (December 2026 extract)
const alignment = [
  ryuooStations.lower,
  { lat: 36.7832711, lng: 138.4585000 },
  { lat: 36.7794125, lng: 138.4700874 },
  ryuooStations.upper,
]

type DisplayStation = { bounds: THREE.Box3; railMount?: THREE.Vector3[] }

export function createRyuooRopeway(relief: Relief, scene?: THREE.Scene, lower?: DisplayStation) {
  const ground = alignment.map(({ lat, lng }) => relief.point(lng, lat))
  const scale = relief.scale
  const start = ground[0], end = ground[ground.length - 1]
  const along = end.clone().sub(start).setY(0).normalize()
  const across = new THREE.Vector3(along.z, 0, -along.x)
  const steel = '#526962'

  if (scene) {
    const supports = ground.slice(1, -1).map((base, index) => ({
      base, head: base.clone().addScaledVector(THREE.Object3D.DEFAULT_UP, scale * [0.075, 0.085][index]),
    })).filter(({ base }) => {
      // The illustrated lower station can cover a nearby surveyed pylon.
      const box = lower?.bounds
      return !box || base.x < box.min.x || base.x > box.max.x || base.z < box.min.z || base.z > box.max.z
    })
    function crossarm(center: THREE.Vector3) {
      return [-1, 1].map(side => center.clone().addScaledVector(across, side * scale * 0.014))
    }
    const rail = lower?.railMount
    const departure = rail ? [...rail].sort((a, b) => a.dot(across) - b.dot(across))
      : crossarm(start.clone().addScaledVector(THREE.Object3D.DEFAULT_UP, scale * 0.055))
    const arms = [departure, ...supports.map(({ head }) => crossarm(head)),
      crossarm(end.clone().addScaledVector(THREE.Object3D.DEFAULT_UP, scale * 0.065))]
    const wires: number[] = []
    for (let span = 1; span < arms.length; span++) {
      const segments = 16
      for (let wire = 0; wire < 2; wire++) {
        const a = arms[span - 1][wire], b = arms[span][wire]
        const sag = Math.min(a.distanceTo(b) * 0.018, scale * 0.025)
        let last = a
        for (let step = 1; step <= segments; step++) {
          const t = step / segments
          const p = a.clone().lerp(b, t)
          p.y -= 4 * t * (1 - t) * sag
          wires.push(last.x, last.y, last.z, p.x, p.y, p.z)
          last = p
        }
      }
    }
    const cable = new THREE.BufferGeometry()
    cable.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3))
    scene.add(new THREE.LineSegments(cable, new THREE.LineBasicMaterial({ color: steel })))

    // One instanced box mesh supplies the pylons and the small summit station.
    // The selectable resort miniature represents the lower station.
    const parts: { matrix: THREE.Matrix4; color: string }[] = []
    const upright = new THREE.Vector3(0, 1, 0)
    const heading = new THREE.Quaternion().setFromAxisAngle(upright, Math.atan2(along.x, along.z))
    function block(at: THREE.Vector3, width: number, height: number, depth: number, color: string) {
      parts.push({ matrix: new THREE.Matrix4().compose(at, heading, new THREE.Vector3(width, height, depth).multiplyScalar(scale)), color })
    }
    for (const { base, head } of supports) {
      for (const side of [-1, 1]) {
        const foot = base.clone().addScaledVector(across, side * scale * 0.017).addScaledVector(upright, -0.025 * scale)
        const joint = head.clone().addScaledVector(across, side * scale * 0.009)
        const leg = joint.clone().sub(foot)
        const size = new THREE.Vector3(0.007 * scale, leg.length(), 0.007 * scale)
        const tilt = new THREE.Quaternion().setFromUnitVectors(upright, leg.normalize())
        parts.push({ matrix: new THREE.Matrix4().compose(foot.lerp(joint, 0.5), tilt, size), color: steel })
      }
      block(head, 0.047, 0.007, 0.018, steel)
    }
    block(end, 0.100, 0.16, 0.145, '#adb4aa')
    block(end.clone().addScaledVector(upright, 0.059 * scale), 0.104, 0.021, 0.148, '#6a8681')
    block(end.clone().addScaledVector(upright, 0.084 * scale), 0.116, 0.012, 0.164, '#e7ece4')
    const structures = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length)
    parts.forEach(({ matrix, color }, i) => {
      structures.setMatrixAt(i, matrix)
      structures.setColorAt(i, new THREE.Color(color))
    })
    structures.castShadow = structures.receiveShadow = true
    scene.add(structures)
  }

  return {
    drawFlat(ctx: CanvasRenderingContext2D, project: (p: THREE.Vector3) => { x: number; y: number }) {
      const points = ground.map(project)
      const a = points[0], b = points[points.length - 1]
      const pixelsPerKm = Math.hypot(b.x - a.x, b.y - a.y) / (end.clone().sub(start).setY(0).length() / scale)
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      for (const p of points.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.strokeStyle = steel
      ctx.lineWidth = Math.max(1, pixelsPerKm * 0.012)
      ctx.stroke()
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const armLength = Math.max(1.5, pixelsPerKm * 0.024)
      const dx = -Math.sin(angle) * armLength, dy = Math.cos(angle) * armLength
      ctx.beginPath()
      for (const p of points.slice(1, -1)) {
        ctx.moveTo(p.x - dx, p.y - dy)
        ctx.lineTo(p.x + dx, p.y + dy)
      }
      ctx.stroke()
      ctx.translate(b.x, b.y)
      ctx.rotate(angle)
      const length = Math.max(3.5, pixelsPerKm * 0.15)
      ctx.fillStyle = '#edf2ec'
      ctx.fillRect(-length / 2, -length / 3, length, length * 2 / 3)
      ctx.strokeRect(-length / 2, -length / 3, length, length * 2 / 3)
      ctx.restore()
    },
  }
}
