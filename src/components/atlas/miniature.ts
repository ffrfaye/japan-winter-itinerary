import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type XYZ = [number, number, number]
// Bake each miniature into one mesh for inexpensive rendering on phones.
export class Miniature {
  private readonly parts: THREE.BufferGeometry[] = []

  add(geometry: THREE.BufferGeometry, color: string, center: XYZ) {
    geometry.translate(...center)
    const rgb = new THREE.Color(color)
    const colors = new Float32Array(geometry.getAttribute('position').count * 3)
    const paint = geometry.getAttribute('color')
    for (let i = 0; i < colors.length; i += 3) {
      const shade = paint ? paint.getX(i / 3) : 1
      colors[i] = rgb.r * shade
      colors[i + 1] = rgb.g * shade
      colors[i + 2] = rgb.b * shade
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(geometry)
  }

  box(center: XYZ, size: XYZ, color: string) {
    this.add(new THREE.BoxGeometry(...size), color, center)
  }

  block(center: XYZ, size: XYZ, color: string, radius = 0.025) {
    this.add(new RoundedBoxGeometry(...size, 1, radius), color, center)
  }

  round(center: XYZ, size: XYZ, color: string) {
    this.add(new THREE.SphereGeometry(1, 12, 8).scale(...size), color, center)
  }

  cylinder(center: XYZ, top: number, bottom: number, height: number, color: string, sides = 16) {
    const geometry = new THREE.CylinderGeometry(top, bottom, height, sides)
    if (sides === 4) geometry.rotateY(Math.PI / 4)
    this.add(geometry, color, center)
  }

  rod(from: XYZ, to: XYZ, radius: number, color: string) {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const axis = b.clone().sub(a)
    const geometry = new THREE.CylinderGeometry(radius, radius, axis.length(), 7)
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    this.add(geometry, color, a.lerp(b, 0.5).toArray())
  }

  finish(mounts?: Record<string, XYZ>) {
    const pieces = this.parts.map(part => part.index ? part.toNonIndexed() : part)
    const geometry = mergeGeometries(pieces)!
    pieces.forEach((part, index) => { if (part !== this.parts[index]) part.dispose() })
    this.parts.forEach(part => part.dispose())
    geometry.computeBoundingBox()
    const bounds = geometry.boundingBox!
    const center = bounds.getCenter(new THREE.Vector3())
    const baseY = bounds.min.y
    const scale = 1 / (bounds.max.y - bounds.min.y)
    geometry.translate(-center.x, -baseY, -center.z)
    geometry.scale(scale, scale, scale)
    const group = new THREE.Group()
    group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })))
    for (const [name, point] of Object.entries(mounts ?? {})) {
      const mount = new THREE.Object3D()
      mount.name = name
      mount.position.set(point[0] - center.x, point[1] - baseY, point[2] - center.z).multiplyScalar(scale)
      group.add(mount)
    }
    return group
  }
}
