import { useEffect, useRef, useState } from 'react'
import type { AtlasStop } from '@/lib/atlas'
import { createAtlasView, type AtlasPin, type CameraAction } from './atlas-view'
import { makeRelief, type AtlasRegion, type TerrainGrid } from './relief'
import './relief.css'

const grids = new Map<AtlasRegion, TerrainGrid>()

async function loadTerrain(region: AtlasRegion, signal: AbortSignal): Promise<TerrainGrid> {
  const cached = grids.get(region)
  if (cached) return cached
  const response = await fetch(import.meta.env.BASE_URL + 'atlas-data/' + region + '.json', { signal })
  if (!response.ok) throw new Error('Terrain request failed')
  const grid = await response.json() as TerrainGrid
  if (!Array.isArray(grid.heights) || grid.heights.length !== grid.rows * grid.cols) throw new Error('Terrain grid incomplete')
  if (region === 'tokyo') {
    const paper = new Image()
    paper.src = import.meta.env.BASE_URL + 'atlas-data/tokyo-blocks.webp'
    // The board also has a painted fallback for the optional district print.
    await paper.decode().then(() => { grid.blockPrint = paper }, () => {})
  }
  signal.throwIfAborted()
  grids.set(region, grid)
  return grid
}

type AtlasView = ReturnType<typeof createAtlasView>
type Layer = { element: HTMLDivElement; view: AtlasView; stop?: AtlasStop; dispose: () => void }

function makeLayer(container: HTMLElement, grid: TerrainGrid, region: AtlasRegion, pins: AtlasPin[],
  onSelect: (id: string) => void, framePlaces: boolean, stop?: AtlasStop): Layer {
  const element = document.createElement('div')
  element.className = 'relief-stage'
  element.style.opacity = '0'
  element.inert = true
  const labels = document.createElement('div')
  labels.className = 'relief-labels'
  element.append(labels)
  container.append(element)
  try {
    const view = createAtlasView(element, labels, makeRelief(grid, region), pins, onSelect, framePlaces)
    element.dataset.mapStatus = view.isFlat ? 'flat' : 'ready'
    if (view.isFlat) {
      const badge = document.createElement('span')
      badge.className = 'relief-mode'
      badge.textContent = '2D relief'
      element.append(badge)
    }
    return { element, view, stop, dispose() { view.dispose(); element.remove() } }
  } catch (error) {
    element.remove()
    throw error
  }
}

interface Props {
  region: AtlasRegion
  pins: AtlasPin[]
  stop?: AtlasStop
  framePlaces?: boolean
  selectedId?: string
  focusSerial?: number
  onSelect: (id: string) => void
  command?: { type: CameraAction; serial: number }
}

export function AtlasScene({ region, pins, stop, framePlaces = false, selectedId, focusSerial, onSelect, command }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const displayed = useRef<Layer | undefined>(undefined)
  const interactive = useRef<AtlasView | undefined>(undefined)
  const skip = useRef<(() => void) | undefined>(undefined)
  const selectHandler = useRef(onSelect)
  const activePin = useRef(selectedId)
  const pendingCommand = useRef<CameraAction | undefined>(undefined)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  selectHandler.current = onSelect
  activePin.current = selectedId

  useEffect(() => {
    return () => {
      displayed.current?.dispose()
      displayed.current = undefined
      interactive.current = undefined
    }
  }, [])

  useEffect(() => {
    const host = container.current
    if (!host) return
    const controller = new AbortController()
    const { signal } = controller
    const countryRequest = new AbortController()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const source = displayed.current
    const origin = source?.stop
    const crossesRegions = origin && stop && origin.region !== stop.region
    let skipped = motion.matches
    let stopTravel: (() => void) | undefined
    let prepared: Layer | undefined
    let retiring: Layer | undefined
    let fade: Animation | undefined

    interactive.current = undefined
    if (source) {
      source.element.inert = true
      source.view.cancelMotion()
    }
    host.dataset.journey = source ? 'preparing' : 'idle'
    setStatus(source ? 'ready' : 'loading')

    function skipTravel() {
      skipped = true
      countryRequest.abort()
      stopTravel?.()
    }
    function motionChanged() {
      if (motion.matches) {
        skipTravel()
        fade?.finish()
      }
    }
    skip.current = skipTravel
    motion.addEventListener('change', motionChanged)

    // Keep the preceding scene painted until its replacement has produced a frame.
    // Only these two layers overlap, including when changing direction mid-journey.
    async function reveal(layer: Layer, interactiveMap: boolean) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      signal.throwIfAborted()
      retiring = displayed.current
      displayed.current = layer
      prepared = undefined
      layer.element.style.opacity = '1'
      layer.element.inert = !interactiveMap
      setStatus('ready')
      if (retiring && !motion.matches) {
        fade = layer.element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-in-out' })
        await fade.finished
        signal.throwIfAborted()
        fade = undefined
      }
      retiring?.dispose()
      retiring = undefined
    }

    const open = async () => {
      // Fetch the destination while the camera is in flight. Capture any rejection
      // immediately, even if the country view finishes its journey later.
      const destination = loadTerrain(region, signal).then(grid => ({ grid }), error => ({ error }))
      try {
        const country = crossesRegions && !skipped
          ? await loadTerrain('japan', countryRequest.signal).catch(() => undefined)
          : undefined
        signal.throwIfAborted()

        if (country && origin && stop && !skipped) {
          try {
            const ends = [origin, stop].map(({ id, name, lat, lng }): AtlasPin => ({ id, label: name, lat, lng, kind: 'stay' }))
            const bridge = makeLayer(host, country, 'japan', ends, () => {}, false)
            prepared = bridge
            bridge.element.classList.add('atlas-travel-bridge')
            host.dataset.journey = 'traveling'
            const arrival = new Promise<void>(resolve => {
              stopTravel = () => { bridge.view.cancelMotion(); resolve() }
              bridge.view.travel(origin, stop, resolve)
            })
            await reveal(bridge, false)
            await arrival
          } catch {
            signal.throwIfAborted()
            // A failed country layer can still hand off to the local diorama.
            prepared?.dispose()
            prepared = undefined
            skipped = true
          } finally {
            stopTravel = undefined
          }
        }

        const result = await destination
        signal.throwIfAborted()
        if ('error' in result) throw result.error
        const local = makeLayer(host, result.grid, region, pins, id => selectHandler.current(id), framePlaces, stop)
        prepared = local
        // Controls and card selections can arrive during the first render frame.
        interactive.current = local.view
        host.dataset.journey = source ? 'landing' : 'idle'
        local.view.select(activePin.current, !!activePin.current)
        if (pendingCommand.current) local.view.command(pendingCommand.current)
        else if (country && !skipped && !activePin.current) local.view.settle()
        pendingCommand.current = undefined
        await reveal(local, true)
        host.dataset.journey = 'idle'
      } catch {
        if (!signal.aborted) {
          prepared?.dispose()
          prepared = undefined
          host.dataset.journey = 'idle'
          setStatus('error')
        }
      }
    }
    void open()
    return () => {
      controller.abort()
      motion.removeEventListener('change', motionChanged)
      skipTravel()
      fade?.cancel()
      prepared?.dispose()
      retiring?.dispose()
      pendingCommand.current = undefined
      skip.current = undefined
    }
  }, [region, pins, stop, framePlaces, retry])

  useEffect(() => {
    if (interactive.current) interactive.current.select(selectedId, true)
    else if (selectedId) skip.current?.()
  }, [selectedId, focusSerial])

  useEffect(() => {
    if (!command) return
    if (interactive.current) interactive.current.command(command.type)
    else {
      pendingCommand.current = command.type
      skip.current?.()
    }
  }, [command])

  return <>
    <div className="atlas-viewport" ref={container} />
    {status === 'loading' && <span className="relief-status" role="status">Opening terrain…</span>}
    {status === 'error' && <div className="relief-status" role="status">Terrain couldn’t load. <button onClick={() => setRetry(n => n + 1)}>Try again</button></div>}
  </>
}
