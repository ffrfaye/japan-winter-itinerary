import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, CalendarDays, ChevronDown, ChevronUp, Hand, MapPin, Minus, Plus, RotateCcw } from 'lucide-react'
import { atlasStops, chapterFromHash, tokyoAirports, tokyoLandmarks, type AtlasChapter, type AtlasPlace } from '@/lib/atlas'
import { DaySheet } from '@/components/DaySheet'
import type { ItineraryDay } from '@/lib/itinerary'
import type { AtlasPin, CameraAction } from './atlas-view'
import { TripArcCards } from './TripArcCards'

const AtlasScene = lazy(() => import('./AtlasScene').then(module => ({ default: module.AtlasScene })))
const overviewPins = ['tokyo', 'yomase'].map(region => {
  const stop = atlasStops.find(stop => stop.region === region)!
  return { id: region, label: region === 'tokyo' ? 'Tokyo' : 'Yomase', lat: stop.lat, lng: stop.lng, kind: 'stay' as const }
})
function placePin(place: AtlasPlace, kind: AtlasPin['kind'] = 'place'): AtlasPin {
  return { id: place.id, label: place.name, lat: place.lat, lng: place.lng, kind, model: place.kind }
}

// Preserve the temple/tower sightline on both Tokyo maps and include both gateway airports.
const tokyoPlaces = [...tokyoLandmarks, ...tokyoAirports]
const arcs = atlasStops.map(stop => {
  const tokyo = stop.region === 'tokyo'
  const stayPin: AtlasPin = {
    id: stop.id, label: stop.stay.shortName, lat: stop.lat, lng: stop.lng, kind: 'stay',
    model: stop.id === 'sumida' ? 'sumida-house' : stop.id === 'kokoro' ? 'asakusa-inn' : 'alpine-cottage',
  }
  const landmarks = tokyo ? tokyoLandmarks.filter(place =>
    stop.places.includes(place) || place.id === 'skytree' || place.id === 'sensoji',
  ) : stop.places
  const pins = [stayPin, ...landmarks.map(place => placePin(place))]
  if (tokyo) pins.push(...tokyoAirports.map(place => placePin(place, 'airport')))
  return { ...stop, pins }
})

function currentChapter() {
  return chapterFromHash(window.location.hash) ?? 'tokyo'
}

export function TripAtlas() {
  const [chapter, setChapter] = useState<AtlasChapter>(currentChapter)
  const arc = arcs.find(item => item.path === chapter)
  const region = arc?.region ?? 'japan'
  const [selected, setSelected] = useState<string>()
  const [focusSerial, setFocusSerial] = useState(0)
  const [command, setCommand] = useState<{ type: CameraAction; serial: number }>()
  const [trayOpen, setTrayOpen] = useState(false)
  const [day, setDay] = useState<ItineraryDay | null>(null)
  const tray = useRef<HTMLElement>(null)
  const stage = useRef<HTMLElement>(null)
  const arcNav = useRef<HTMLElement>(null)
  const tokyo = region === 'tokyo'
  const pins = arc?.pins ?? overviewPins
  const place = (tokyo ? tokyoPlaces : arc?.places)?.find(item => item.id === selected)
  const stay = arc?.id === selected ? arc : undefined
  const title = arc?.arcTitle ?? 'Japan'
  const caption = place?.detail ?? stay?.description
  const placeDetails = caption && <>
    <div><strong>{place?.name ?? (stay?.region === 'yomase' ? stay.stay.shortName : stay?.name)}</strong>
      {place && <a aria-label={'Official guide to ' + place.name} title="Official guide" href={place.source} target="_blank" rel="noreferrer"><ArrowUpRight /></a>}
    </div>
    <p>{caption}</p>
  </>

  useLayoutEffect(() => {
    const panel = tray.current
    const map = stage.current
    const page = map?.parentElement
    const header = page?.querySelector<HTMLElement>('.itinerary-map-chrome')
    if (!panel || !map || !page || !header) return
    const measure = () => {
      page.style.setProperty('--arc-nav-height', (arcNav.current?.offsetHeight ?? 0) + 'px')
      page.style.setProperty('--map-chrome-bottom', header.offsetTop + header.offsetHeight + 'px')
      map.style.setProperty('--map-tray-height', panel.offsetHeight + 'px')
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    observer.observe(panel)
    if (arcNav.current) observer.observe(arcNav.current)
    return () => observer.disconnect()
  }, [trayOpen])

  useEffect(() => {
    function restore() {
      setChapter(currentChapter())
      setSelected(undefined)
      setCommand(undefined)
      setDay(null)
      if (tray.current) tray.current.scrollTop = 0
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])

  function move(type: CameraAction) {
    if (type === 'reset') setSelected(undefined)
    setCommand(previous => ({ type, serial: (previous?.serial ?? 0) + 1 }))
  }

  function openMap(next: AtlasChapter) {
    window.location.hash = 'itinerary/' + next
  }

  function inspect(id: string) {
    if (region === 'japan' && (id === 'tokyo' || id === 'yomase')) {
      openMap(id)
      return
    }
    if (trayOpen && tray.current?.contains(document.activeElement)) {
      stage.current?.querySelector('canvas')?.focus({ preventScroll: true })
    }
    setSelected(id)
    setFocusSerial(serial => serial + 1)
    setTrayOpen(false)
  }

  return (
    <>
      <nav ref={arcNav} className="trip-arc-nav" aria-label="Trip arcs">
        <div className="trip-arc-switch">
          {arcs.map(item => <a key={item.id} href={'#itinerary/' + item.path}
            aria-current={arc?.id === item.id ? 'step' : undefined}>{item.arcTitle}</a>)}
        </div>
        {arc && <div className="trip-arc-context">
          <h2>{arc.name}</h2>
          <label className="trip-arc-dates">
            <CalendarDays aria-hidden />
            <span>{arc.stay.timelineDates}</span>
            <ChevronDown aria-hidden />
            <select aria-label={'Open a day in ' + arc.arcTitle} value="" onChange={event =>
              setDay(arc.days.find(item => item.id === event.target.value) ?? null)
            }>
              <option value="">Days in {arc.name}</option>
              {arc.days.map(item => <option key={item.id} value={item.id}>{item.short} · {item.title}</option>)}
            </select>
          </label>
        </div>}
      </nav>

      <section ref={stage} className="atlas-map-stage" aria-label={title + ' interactive travel map'}>
        <Suspense fallback={<div className="atlas-wait" role="status">Opening terrain…</div>}>
          <AtlasScene region={region} pins={pins} stop={arc} framePlaces={tokyo} selectedId={selected} focusSerial={focusSerial} command={command} onSelect={inspect} />
        </Suspense>
        <div className="atlas-map-toolbar">
          <div className="atlas-tools" role="group" aria-label="Map controls">
            <button aria-label="Zoom in" title="Zoom in" onClick={() => move('zoomIn')}><Plus /></button>
            <button aria-label="Zoom out" title="Zoom out" onClick={() => move('zoomOut')}><Minus /></button>
            <button aria-label="Reset camera" title="Reset camera" onClick={() => move('reset')}><RotateCcw /></button>
          </div>
          <label className="atlas-map-location">
            <MapPin aria-hidden />
            <select aria-label="Explore maps and places" value={selected ?? (arc ? '' : 'japan')} onChange={event => {
              const value = event.target.value
              if (value === 'japan') openMap('japan')
              else if (!arc) window.location.hash = 'itinerary/' + value
              else if (value) inspect(value)
              else move('reset')
            }}>
              {arc && <>
                <option value="">Places in {arc.name}</option>
                <optgroup label={title}>{pins.map(pin => <option key={pin.id} value={pin.id}>{pin.label}</option>)}</optgroup>
              </>}
              <option value="japan">Japan overview</option>
              {!arc && arcs.map(item => <option key={item.id} value={item.path}>{item.arcTitle} · {item.name}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </label>
          <div className="atlas-gesture"><Hand aria-hidden /> <span>Drag to rotate · Scroll to zoom</span></div>
        </div>
      </section>

      <aside ref={tray} className="trip-panel" aria-label={title + ' trip details'} data-open={trayOpen}>
        <button className="trip-tray-handle" type="button" aria-controls="trip-panel-body" aria-expanded={trayOpen} onClick={() => setTrayOpen(!trayOpen)}>
          Trip details {trayOpen ? <ChevronDown /> : <ChevronUp />}
        </button>
        <div className="trip-panel-body" id="trip-panel-body" key={chapter}>
          {placeDetails && <div className="trip-mobile-caption">{placeDetails}</div>}
          {arc
            ? <TripArcCards arc={arc.id} selectedId={selected} onSelect={inspect} />
            : <section className="trip-route-card">
                <h2>Your route</h2>
                {arcs.map(item => <a key={item.id} href={'#itinerary/' + item.path}>
                  <span>{item.name}</span><small>{item.stay.timelineDates}</small>
                </a>)}
                <button onClick={() => { move('fitRoute'); setTrayOpen(false) }}>Frame travel route</button>
              </section>}
          <small className="atlas-credits">
            Map adapted from <a href="https://maps.gsi.go.jp/vector/" target="_blank" rel="noreferrer">GSI</a>
            {region === 'yomase' && <> · Ropeway © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></>}
            {tokyo && <> · <a href="https://catalog.data.metro.tokyo.lg.jp/dataset/t000008d2000000024" target="_blank" rel="noreferrer">Tokyo park data</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)</>}
          </small>
        </div>
      </aside>
      {placeDetails && <aside className="trip-map-caption" aria-live="polite">{placeDetails}</aside>}
      {day && <DaySheet day={day} onClose={() => setDay(null)} />}
    </>
  )
}
