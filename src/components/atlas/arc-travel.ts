import { MathUtils, type Vector3 } from 'three'
import type { Relief } from './relief'

type Coordinate = { lat: number; lng: number }
type ScreenPoint = { x: number; y: number }

// The line connects the two stays schematically. Sample the survey surface so it
// follows the relief in the oblique view, including the climb into Nagano.
export function createTravelTrace(overlay: HTMLElement, relief: Relief, from: Coordinate, to: Coordinate) {
  const samples = Array.from({ length: 41 }, (_, index) => {
    const fraction = index / 40
    const p = relief.point(MathUtils.lerp(from.lng, to.lng, fraction), MathUtils.lerp(from.lat, to.lat, fraction))
    p.y += 0.05
    return p
  })
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '100%')
  svg.setAttribute('height', '100%')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.pointerEvents = 'none'
  svg.style.overflow = 'hidden'
  const route = document.createElementNS(ns, 'polyline')
  route.setAttribute('fill', 'none')
  route.setAttribute('stroke', '#885545')
  route.setAttribute('stroke-opacity', '0.65')
  route.setAttribute('stroke-dasharray', '3 5')
  route.setAttribute('stroke-width', '1.5')
  const trace = document.createElementNS(ns, 'polyline')
  trace.classList.add('relief-travel-trace')
  trace.setAttribute('fill', 'none')
  trace.setAttribute('stroke', '#ad4e36')
  trace.setAttribute('stroke-width', '2.75')
  trace.setAttribute('stroke-linecap', 'round')
  trace.setAttribute('stroke-linejoin', 'round')
  const marker = document.createElementNS(ns, 'circle')
  marker.classList.add('relief-travel-point')
  marker.setAttribute('r', '5')
  marker.setAttribute('fill', '#ad4e36')
  marker.setAttribute('stroke', '#fff8e9')
  marker.setAttribute('stroke-width', '2')
  svg.append(route, trace, marker)
  overlay.append(svg)

  function draw(progress: number, project: (p: Vector3) => ScreenPoint) {
    const projected = samples.map(project)
    const cursor = progress * (samples.length - 1)
    const index = Math.floor(cursor)
    const a = projected[index], b = projected[Math.min(index + 1, projected.length - 1)]
    const x = MathUtils.lerp(a.x, b.x, cursor - index).toFixed(2)
    const y = MathUtils.lerp(a.y, b.y, cursor - index).toFixed(2)
    const coordinates = projected.map(p => p.x.toFixed(2) + ',' + p.y.toFixed(2))
    route.setAttribute('points', coordinates.join(' '))
    trace.setAttribute('points', [...coordinates.slice(0, index + 1), x + ',' + y].join(' '))
    marker.setAttribute('cx', x)
    marker.setAttribute('cy', y)
  }
  return { samples, draw, dispose: () => svg.remove() }
}
