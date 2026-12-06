import * as THREE from 'three'
import type { AtlasPin } from './atlas-view'
import { createLandmark } from './landmarks'
import { positionTokyoLandmark, tokyoModelPosition } from './tokyo-composition'
import type { Relief } from './relief'

// Use the ground plinth, so a projecting roof or aircraft wing can still
// overhang the surrounding town. Input models are normalized at the origin.
function plinthBounds(model: THREE.Group) {
  const full = new THREE.Box3().setFromObject(model)
  const top = THREE.MathUtils.lerp(full.min.y,full.max.y,0.03)
  const plinth = new THREE.Box3()
  const point = new THREE.Vector3()
  model.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return
    const vertices = part.geometry.getAttribute('position')
    for (let i=0; i<vertices.count; i++) {
      point.fromBufferAttribute(vertices,i).applyMatrix4(part.matrixWorld)
      if (point.y <= top) plinth.expandByPoint(point)
    }
  })
  return plinth
}

/** The museum-style miniatures and their copper locator lines are fixed to the board. */
export function createTokyoInspection(
  scene: THREE.Scene, relief: Relief, pins: AtlasPin[], anchors: THREE.Vector3[], webgl: boolean,
) {
  const actors = pins.flatMap((pin, index) => {
    if (!pin.model) return []
    const position = tokyoModelPosition(pin.id, anchors[index], relief)
    const model = webgl ? createLandmark(pin.model) : undefined
    const bounds = new THREE.Box3()
    const localPlinth = model && plinthBounds(model)
    if (model) {
      model.userData.atlasPin = pin.id
      model.traverse(part => {
        if (part instanceof THREE.Mesh) part.castShadow = part.receiveShadow = true
      })
      const tether = positionTokyoLandmark(model, pin.id, pin.model, anchors[index], relief)
      scene.add(model)
      if (tether) scene.add(tether)
    }
    const spriteWidth = (pin.model === 'tower' ? 4.6 : pin.kind === 'stay' ? 2.2 : 3) * relief.scale
    return [{ pin, position, model, bounds, localPlinth, footprint: localPlinth?.clone(),
      originalScale: model?.scale.x ?? 1, spriteWidth, flatSize: spriteWidth }]
  })
  const models = actors.flatMap(actor => actor.model ? [actor.model] : [])
  const footprints = actors.flatMap(actor => actor.footprint ? [actor.footprint] : [])
  let previousBoost: number | undefined

  function resize(width: number) {
    const mobileBoost = 1 + THREE.MathUtils.clamp((600-width)/900,0,0.28)
    if (mobileBoost === previousBoost) return false
    previousBoost = mobileBoost
    for (const actor of actors) {
      const boost = actor.pin.id === 'narita' ? 1 : mobileBoost
      actor.flatSize = actor.spriteWidth * boost
      if (actor.model) {
        actor.model.scale.setScalar(actor.originalScale * boost)
        actor.bounds.setFromObject(actor.model)
        if (actor.localPlinth) actor.footprint!.copy(actor.localPlinth).applyMatrix4(actor.model.matrixWorld)
      } else {
        const { x, y, z } = actor.position, s = actor.flatSize
        actor.bounds.set(new THREE.Vector3(x-s/2,y,z-s*0.78),new THREE.Vector3(x+s/2,y,z+s*0.22))
      }
    }
    return true
  }
  return { actors, models, footprints, resize }
}
