// Run in the Vite dev server console: (await import('/scripts/render-tokyo-symbols.ts')).downloadTokyoSymbols()
import * as THREE from 'three'
import { createLandmark } from '../src/components/atlas/landmarks'
import { tokyoSymbols } from '../src/lib/atlas'

// Render the map key from the same miniature geometry as the interactive board.
export function renderTokyoSymbols() {
  const size = 144
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 3 * size
  const context = sheet.getContext('2d')!
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  renderer.setClearColor(0xffffff, 0)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xe0eae2, 2))
  const sun = new THREE.DirectionalLight(0xfff7ea, 2.3)
  sun.position.set(-4, 6, 4)
  scene.add(sun)

  for (const [index, symbol] of tokyoSymbols.entries()) {
    const model = createLandmark(symbol.model)
    scene.add(model)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
    camera.position.set(1.5, 1.3, 2.8)
    camera.lookAt(0, 0.35, 0)
    camera.updateMatrixWorld()
    const bounds = new THREE.Box3()
    model.updateMatrixWorld(true)
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      const vertex = new THREE.Vector3()
      const position = object.geometry.getAttribute('position')
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
        bounds.expandByPoint(vertex)
      }
    })
    const center = bounds.getCenter(new THREE.Vector3())
    const span = bounds.getSize(new THREE.Vector3())
    const radius = Math.max(span.x, span.y) * 0.54
    Object.assign(camera, {left: center.x - radius, right: center.x + radius, bottom: center.y - radius, top: center.y + radius})
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    context.drawImage(renderer.domElement, index % 3 * size, Math.floor(index / 3) * size)
    scene.remove(model)
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      for (const material of [object.material].flat()) material.dispose()
    })
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return sheet.toDataURL('image/webp', 0.94)
}

export function downloadTokyoSymbols() {
  const link = document.createElement('a')
  link.href = renderTokyoSymbols()
  link.download = 'tokyo-symbols.webp'
  link.click()
}
