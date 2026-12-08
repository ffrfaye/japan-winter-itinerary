import { Vector3 } from 'three'
import { ryuooStations } from '@/data/ryuoo-ropeway'
import type { Relief } from './relief'

type Inset = { center: Vector3; width: number; depth: number }
export type LandmarkArrival = {
  direction: Vector3
  points: Vector3[]
  companion?: string
  label?: { text: string; point: Vector3 }
}

export function getLandmarkArrival(id: string, relief: Relief, portrait: boolean, inset?: Inset): LandmarkArrival | undefined {
  const { point } = relief
  switch (id) {
    case 'planets':
      // Fit the open harbor beyond the west quay and the channel at Toyosu's
      // southern tip. The label touches the quay in the board's GSI water polygon.
      return {
        direction: portrait ? new Vector3(-0.5, 1.2, 1) : new Vector3(1, 1.35, 0.43),
        points: [point(139.762, 35.643), point(139.777, 35.637)],
        label: { text: 'Toyosu waterfront', point: point(139.77715, 35.641) },
      }
    case 'narita': {
      if (!inset) return
      // On phones, fit the runway and fields inside the larger inset tile.
      const extent = portrait ? 0.35 : 0.5
      const points = [-1, 1].flatMap(x => [-1, 1].map(z => new Vector3(
        inset.center.x + x*inset.width*extent, inset.center.y, inset.center.z + z*inset.depth*extent)))
      return { direction: new Vector3(0.45, 1.05, 1), points }
    }
    case 'ghibli':
      return {
        direction: portrait ? new Vector3(-0.64, 1.5, 1) : new Vector3(-0.52, 1.45, 1),
        points: [point(139.57400, 35.70239), point(139.58532, 35.69980)],
        label: { text: 'Inokashira Park', point: point(139.57400, 35.69970) },
      }
    case 'skytree':
    case 'sensoji':
      return {
        direction: id === 'skytree' ? new Vector3(0.74, 1.02, 1) : new Vector3(-0.24, 0.88, 1),
        points: [point(139.79723, 35.708), point(139.80320, 35.714)],
        companion: id === 'skytree' ? 'sensoji' : 'skytree',
      }
    case 'haneda':
      return {
        direction: portrait ? new Vector3(-1, 1.14, 0.55) : new Vector3(0.52, 1, 1),
        points: [point(139.80141, 35.54818), point(139.852, 35.564), point(139.818, 35.573)],
      }
    case 'borderless':
      // Look into the open side of the gallery cutaway, with Toyosu beyond it.
      return {
        direction: portrait ? new Vector3(-1, 1.26, 0.40) : new Vector3(-0.85, 1.12, 0.85),
        companion: 'planets',
        points: [point(139.775, 35.644)],
      }
    case 'sumida':
      return {
        direction: new Vector3(0.25, 0.87, 1),
        companion: 'skytree',
        points: [point(139.80954, 35.726)],
      }
    case 'kokoro':
      return {
        direction: new Vector3(-0.75, 1.25, 0.95),
        companion: 'sensoji',
        points: [point(139.80211, 35.713)],
      }
    case 'ski':
      // Look from the valley toward the ropeway east of the cottage's neighborhood.
      return {
        direction: portrait ? new Vector3(-1, 1.24, 0.52) : new Vector3(-0.48, 1.18, 1),
        points: [point(138.4521, 36.7829)],
        companion: 'ryuoo',
      }
    case 'ryuoo': {
      const summit = point(ryuooStations.upper.lng, ryuooStations.upper.lat)
      // Look across the cable from its southern side, with the terminal in front.
      return {
        direction: portrait ? new Vector3(-0.8, 1.5, 1) : new Vector3(-0.4, 1.12, 1),
        points: [],
        label: { text: 'SORA terrace · 1,770 m', point: summit },
      }
    }
    case 'shiga':
      // The ponds sit west of Hasuike. From the northwest the lakes and the
      // lower spring stack down a tall screen without hiding the lift.
      return {
        direction: portrait ? new Vector3(-0.65, 1.4, -1) : new Vector3(-0.26, 1.4, 1),
        points: [point(138.4850, 36.7170), point(138.4811, 36.7213), point(138.4819, 36.7269)],
        companion: 'jigokudani',
        label: { text: 'Biwaike Pond', point: portrait ? point(138.4830, 36.7210) : point(138.4821, 36.7257) },
      }
    case 'jigokudani':
      // Look up the Yokoyu valley from downstream, past the spring to its far wall.
      return {
        direction: new Vector3(-0.8, portrait ? 1.6 : 1.35, 0.9),
        points: [point(138.4408, 36.7310), point(138.4612, 36.7331), point(138.4657, 36.7435)],
        companion: 'shiga',
        label: { text: 'Yokoyu valley', point: point(138.4340, 36.7331) },
      }
    case 'madarao':
      // Keep the summit clear of the chairlift silhouette on both aspect ratios.
      return {
        direction: portrait ? new Vector3(-0.6, 1.4, 1) : new Vector3(0.65, 1.15, -1),
        points: [point(138.2821, 36.8442), point(138.3003, 36.8515)],
        label: { text: 'Mount Madarao', point: point(138.2742, 36.8372) },
      }
  }
}
