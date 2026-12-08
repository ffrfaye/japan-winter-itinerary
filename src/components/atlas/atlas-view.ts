import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { tokyoSymbols, type LandmarkKind } from '@/lib/atlas'
import { createSkiMiniature } from './ski-miniatures'
import { createRyuooRopeway } from './ryuoo-ropeway'
import { graticule, localMapDetails, neighborhoodMesh, ocean, setTokyoMiniatureFootprints, terrainMesh, tokyoBoardBounds, type Relief } from './relief'

import { createTokyoInspection } from './tokyo-inspection'
import { naritaInset, projectedBox, placeModelLabel, printedTabletop, contactShadow } from './tokyo-composition'
import { createTravelTrace } from './arc-travel'
import { getLandmarkArrival, type LandmarkArrival } from './landmark-arrivals'

export type AtlasPin = { id: string; label: string; lat: number; lng: number; kind?: 'stay' | 'place' | 'option' | 'airport'; model?: LandmarkKind }
export type CameraAction = 'reset' | 'zoomIn' | 'zoomOut' | 'fitRoute'
type MapLabel = {
  text: string; lng: number; lat: number; water?: boolean
  focus?: { id: string; lng: number; lat: number }[]
}
const islandLabels: MapLabel[] = [
  { text: 'Hokkaido', lng: 142.6, lat: 43.42 }, { text: 'Honshu', lng: 140.9, lat: 39.1 },
  { text: 'Kyushu', lng: 130.55, lat: 32.42 }, { text: 'Shikoku', lng: 133.55, lat: 33.64 },
  { text: 'Sea of Japan', lng: 133.5, lat: 38.9, water: true },
  { text: 'Pacific Ocean', lng: 141.4, lat: 32.9, water: true },
]
function disposeTree(root: THREE.Object3D) {
  const resources = new Set<{ dispose(): void }>()
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      resources.add(obj.geometry)
      if (obj instanceof THREE.InstancedMesh) resources.add(obj)
      const material = obj.material
      for (const m of Array.isArray(material) ? material : [material]) resources.add(m)
    }
  })
  resources.forEach(resource => resource.dispose())
}

// A hillshaded map of the same grid also works on devices without WebGL.
function rasterRelief(relief: Relief) {
  const { rows, cols, heights } = relief.grid
  const image = document.createElement('canvas')
  image.width = cols
  image.height = rows
  const context = image.getContext('2d')!
  const pixels = context.createImageData(cols, rows)
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i]
    if (h === -32768) continue
    const left = heights[i % cols ? i - 1 : i], above = heights[i >= cols ? i - cols : i]
    const slope = (h - Math.max(0, left) + h - Math.max(0, above)) / 1250
    const c = relief.color(h).convertLinearToSRGB().multiplyScalar(1 + THREE.MathUtils.clamp(slope, -0.27, 0.24))
    pixels.data.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4)
  }
  context.putImageData(pixels, 0, 0)
  return image
}

export function createAtlasView(host: HTMLElement, overlay: HTMLElement, relief: Relief, pins: AtlasPin[], onSelect: (id: string) => void, framePlaces = false) {
  const national = relief.region === 'japan'
  const tokyo = relief.region === 'tokyo'
  const skiing = relief.region === 'yomase'
  const frameTokyoPlaces = tokyo && framePlaces && pins.length > 0
  host.dataset.region = relief.region
  const canvas = document.createElement('canvas')
  let renderer: THREE.WebGLRenderer | undefined
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' }) } catch { /* Use the canvas relief renderer. */ }
  let mapCanvas = canvas
  if (!renderer) mapCanvas = document.createElement('canvas')
  mapCanvas.setAttribute('role', 'img')
  mapCanvas.setAttribute('aria-label', renderer ? 'Interactive topographic relief. Arrow keys rotate, and plus or minus zooms.' + (!national ? ' Shift and arrow keys pan.' : '') : 'Topographic relief. Arrow keys pan, and plus or minus zooms.')
  mapCanvas.tabIndex = 0
  mapCanvas.className = 'relief-canvas'
  host.prepend(mapCanvas)
  // Measure the portion available for framing. The canvas still extends under the trip cards.
  const framingArea = document.createElement('div')
  framingArea.setAttribute('aria-hidden', 'true')
  framingArea.style.inset = 'var(--map-inset-top, 0px) var(--map-inset-right, 0px) var(--map-inset-bottom, 0px) var(--map-inset-left, 0px)'
  overlay.append(framingArea)
  const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 0.1, 1800)
  const scene = new THREE.Scene()
  const tabletopColor = skiing ? '#e3e9e6' : tokyo ? '#e3e8e4' : ocean
  scene.background = new THREE.Color(tabletopColor)
  const naritaPin = tokyo ? pins.find(pin => pin.id === 'narita') : undefined
  const inset = naritaPin && naritaInset(relief, tokyoBoardBounds.east, tokyoBoardBounds.north, naritaPin)
  const points = pins.map(pin => pin.id === 'narita' && inset ? inset.center : relief.point(pin.lng, pin.lat))
  const gestureSurface = renderer ? mapCanvas : host
  const controls = new OrbitControls(camera, gestureSurface)
  controls.enablePan = !national || !renderer
  controls.enableRotate = !!renderer
  controls.zoomToCursor = true
  controls.screenSpacePanning = false
  if (!renderer) { controls.mouseButtons.LEFT = THREE.MOUSE.PAN; controls.touches.ONE = THREE.TOUCH.PAN }
  controls.enableDamping = false
  controls.minZoom = 0.65
  controls.minPolarAngle = renderer ? Math.PI*0.025 : 0
  controls.maxPolarAngle = Math.PI * 0.375
  controls.rotateSpeed = 0.7
  controls.zoomSpeed = 0.9

  const touchMode = window.matchMedia('(hover: none), (pointer: coarse)')
  const home = new THREE.Vector3()
  const framePoints: THREE.Vector3[] = []
  const skiEdges: THREE.Vector3[] = []
  if (national) {
    const { rows, cols, heights } = relief.grid
    for (let row = 0; row < rows; row += 3) for (let col = 0; col < cols; col += 3) {
      const h = heights[row * cols + col]
      if (h !== -32768) framePoints.push(new THREE.Vector3((col / (cols - 1) - 0.5) * relief.width, relief.top(h), (row / (rows - 1) - 0.5) * relief.depth))
    }
  } else if (tokyo) {
    if (frameTokyoPlaces) {
      framePoints.push(...points)
    } else {
      for (const lng of [tokyoBoardBounds.west, tokyoBoardBounds.east]) {
        for (const lat of [tokyoBoardBounds.north, tokyoBoardBounds.south]) framePoints.push(relief.point(lng,lat))
      }
    }
    if (inset) for (const dx of [-1,1]) for (const dz of [-1,1]) {
      framePoints.push(inset.center.clone().add(new THREE.Vector3(dx * inset.width/2, 0, dz * inset.depth/2)))
    }
  } else {
    framePoints.push(...points)
    const { west, east, south, north, rows, cols } = relief.grid
    for (let row = 0; row < rows; row++) {
      const lat = THREE.MathUtils.lerp(north, south, row / (rows - 1))
      skiEdges.push(relief.point(west, lat), relief.point(east, lat))
    }
    for (let col = 0; col < cols; col++) {
      const lng = THREE.MathUtils.lerp(west, east, col / (cols - 1))
      skiEdges.push(relief.point(lng, north), relief.point(lng, south))
    }
  }
  const homeDirection = new THREE.Vector3(), span = new THREE.Vector3()
  const overviewDistance = 150
  let portrait: boolean | undefined
  let framedSkiBoard = false
  function fitDirection(isPortrait: boolean) {
    new THREE.Box3().setFromPoints(framePoints).getCenter(home)
    if (!renderer) homeDirection.set(0, 1, 0.00001)
    else if (tokyo) homeDirection.set(-1,1,1)
    else if (skiing) homeDirection.set(isPortrait ? 0.24 : -0.35, isPortrait ? 1.08 : 0.94, 1)
    else if (isPortrait) homeDirection.set(-0.29, 1.5, 1)
    else homeDirection.set(0.29, 1.08, 1)
    homeDirection.normalize()
    const homeCamera = new THREE.OrthographicCamera()
    homeCamera.position.copy(home).addScaledVector(homeDirection, overviewDistance)
    homeCamera.lookAt(home)
    homeCamera.updateMatrixWorld()
    const bounds = new THREE.Box3().setFromPoints(framePoints.map(p => p.clone().applyMatrix4(homeCamera.matrixWorldInverse)))
    // Fit the cut edges on larger screens. On a phone, give the five stops
    // the clear space between the trip header and the bottom tray.
    if (framedSkiBoard) {
      for (const point of skiEdges) bounds.expandByPoint(point.clone().applyMatrix4(homeCamera.matrixWorldInverse))
    }
    if (frameTokyoPlaces && inspection) {
      // Include the displaced plinths and full silhouettes in each arc's reset view.
      for (const actor of inspection.actors) bounds.union(actor.bounds.clone().applyMatrix4(homeCamera.matrixWorldInverse))
    }
    for (const actor of skiMiniatures) bounds.union(actor.bounds.clone().applyMatrix4(homeCamera.matrixWorldInverse))
    home.add(new THREE.Vector3((bounds.max.x + bounds.min.x) / 2, (bounds.max.y + bounds.min.y) / 2, 0).applyQuaternion(homeCamera.quaternion))
    bounds.getSize(span)
  }
  let w = 1, h = 1, selected = '', disposed = false, frame = 0
  let visibleWidth = 1, visibleHeight = 1
  let framedWidth = 1, framedHeight = 1
  let insetObstacles: Rect[] = []
  const target = home.clone()
  let motion = 0, hovered = ''
  let overviewRoute: THREE.Mesh | undefined
  let travelTrace: ReturnType<typeof createTravelTrace> | undefined
  let travelProgress = 0
  let buttonZoom: number | undefined
  let maxMapZoom = 1
  let pinchGround: THREE.Vector3 | undefined
  const fingers = new Map<number,{x:number;y:number}>()
  function stopMotion() {
    cancelAnimationFrame(motion); motion = 0; buttonZoom = undefined
    if (travelTrace) {
      travelTrace.dispose()
      travelTrace = undefined
      if (overviewRoute) overviewRoute.visible = true
    }
  }
  const mapLabels: MapLabel[] = national ? islandLabels : tokyo ? [
    { text: 'Tokyo Bay', lng: 139.85, lat: 35.572, water: true, focus: [
      { id: 'haneda', lng: 139.833, lat: 35.574 },
      { id: 'planets', lng: 139.769, lat: 35.642 },
    ] },
  ] : []
  function mapName(text: string, className: string) {
    const el = document.createElement('span')
    el.className = className
    el.textContent = text
    el.setAttribute('aria-hidden', 'true')
    overlay.append(el)
    return el
  }
  const textLabels = mapLabels.map(label => ({
    el: mapName(label.text, label.water ? 'relief-water-name' : 'relief-island-name'),
    point: relief.point(label.lng, label.lat),
    focus: label.focus?.map(at => ({ id: at.id, point: relief.point(at.lng, at.lat) })),
  }))
  // Alternate stretches of the surveyed river let the lettering clear the
  // miniature silhouettes and the phone controls as the camera turns.
  const sumidaRiver = tokyo ? {
    el: mapName('Sumida River', 'relief-water-name relief-river-name'),
    stem: document.createElement('i'),
    atAsakusa: [relief.point(139.79795, 35.709), relief.point(139.80211, 35.713)],
    upstream: [relief.point(139.80965, 35.728), relief.point(139.81208, 35.734)],
    downstream: [relief.point(139.79283, 35.700), relief.point(139.79485, 35.704)],
    anchors: [relief.point(139.79967, 35.711), relief.point(139.79026, 35.697), relief.point(139.80954, 35.726)],
  } : undefined
  if (sumidaRiver) sumidaRiver.el.append(sumidaRiver.stem)
  let selectedFeature: LandmarkArrival['label']
  const featureName = !national ? {
    el: mapName('', 'relief-feature-name'),
    stem: document.createElement('i'),
  } : undefined

  const labels = pins.map((pin, index) => {
    const el = document.createElement('button')
    el.type = 'button'
    el.textContent = pin.label
    if (tokyo && pin.id === 'narita') {
      const note = document.createElement('small')
      note.textContent = 'Inset · 51 km from Sumida'
      el.append(note)
    }
    el.className = 'relief-pin'
    el.dataset.kind = pin.kind ?? 'place'
    el.dataset.pinId = pin.id
    el.setAttribute('aria-label', 'Explore ' + pin.label)
    el.onclick = e => { if (renderer || e.detail === 0) onSelect(pin.id) }
    const dot = document.createElement('span'), leader = document.createElement('span')
    dot.className = 'relief-dot'
    dot.onclick = e => { if (renderer || e.detail === 0) onSelect(pin.id) }
    leader.className = 'relief-leader'
    for (const item of [dot,leader]) { item.dataset.kind = el.dataset.kind; item.dataset.pinId = pin.id }
    for (const item of [el,dot]) {
      item.onpointerenter = () => setHover(pin.id)
      item.onpointerleave = () => setHover('')
    }
    el.onfocus = () => setHover(pin.id)
    el.onblur = () => setHover('')
    overlay.append(leader, dot, el)
    return { pin, point: points[index], dot, leader, el }
  })
  const layers = [relief.region === 'tokyo' ? localMapDetails(relief, pins, true) : undefined, localMapDetails(relief, pins)]
    .filter(layer => layer !== undefined)
  const compass = document.createElement('span'), north = document.createElement('i')
  compass.className = 'relief-compass'
  compass.textContent = 'N'
  compass.setAttribute('aria-label', 'North')
  compass.append(north)
  const scaleBar = document.createElement('span')
  scaleBar.className = 'relief-scale'
  overlay.append(compass, scaleBar)
  const skiMiniatures = skiing && renderer ? pins.flatMap(pin =>
    pin.model ? [createSkiMiniature(pin, relief)] : [],
  ) : []
  for (const actor of skiMiniatures) scene.add(actor.object)
  const ropeway = skiing ? createRyuooRopeway(relief, renderer ? scene : undefined,
    skiMiniatures.find(actor => actor.id === 'ryuoo')) : undefined
  const inspection = tokyo ? createTokyoInspection(scene,relief,pins,points,!!renderer) : undefined
  const pickableModels = inspection?.models ?? skiMiniatures.map(actor => actor.object)
  let keyLight: THREE.DirectionalLight | undefined
  if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    const fill = new THREE.HemisphereLight(0xf6fcff, skiing ? 0xc4d2cf : tokyo ? 0xc7d4cf : 0xc1ba9c, national ? 1.48 : 1.69)
    scene.add(fill)
    const sun = new THREE.DirectionalLight(tokyo ? 0xfffcf5 : 0xfff5e2, tokyo ? 1.92 : 2.05)
    sun.position.set(-55, 76, -60)
    if (skiing) {
      sun.position.set(-54, 86, 45)
      sun.shadow.intensity = 0.42
    }
    sun.castShadow = true
    keyLight = sun
    Object.assign(sun.shadow.camera, { left: -84, right: 84, top: 84, bottom: -84, near: 1, far: 250 })
    if (tokyo) {
      const middle = relief.point((tokyoBoardBounds.east+tokyoBoardBounds.west)/2,(tokyoBoardBounds.north+tokyoBoardBounds.south)/2)
      sun.target.position.copy(middle)
      sun.position.copy(middle).add(new THREE.Vector3(-32,50,24))
      scene.add(sun.target)
      sun.shadow.intensity = 0.45
      sun.shadow.radius = 3
      Object.assign(sun.shadow.camera, {left:-34, right:34, top:34, bottom:-34})
    }
    const shadowSize = tokyo ? 2048 : 1024
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    sun.shadow.normalBias = 0.055
    sun.shadow.bias = -0.0003
    scene.add(sun)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.ShadowMaterial({ opacity: 0.16 }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = tokyo ? -1.50 : -0.43
    shadow.receiveShadow = true
    scene.add(terrainMesh(relief, layers))
    if (national) scene.add(shadow)
    else disposeTree(shadow)
    if (tokyo) {
      scene.add(printedTabletop(relief))
      const nw = relief.point(tokyoBoardBounds.west,tokyoBoardBounds.north)
      const se = relief.point(tokyoBoardBounds.east,tokyoBoardBounds.south)
      scene.add(contactShadow(nw.clone().lerp(se,0.5), se.x-nw.x, se.z-nw.z, 7))
      if (inset) {
        inset.group.attach(contactShadow(inset.center,inset.width,inset.depth,1.7))
        scene.add(inset.group)
      }
    } else if (skiing) {
      scene.add(contactShadow(new THREE.Vector3(), relief.width, relief.depth, relief.width * 0.22))
    } else scene.add(graticule(relief))
    if (relief.grid.buildings?.length) scene.add(neighborhoodMesh(relief))
    if (national && points.length === 2) {
      const path = []
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        const p = relief.point(THREE.MathUtils.lerp(pins[0].lng, pins[1].lng, t), THREE.MathUtils.lerp(pins[0].lat, pins[1].lat, t))
        p.y += 0.19 + 0.38 * Math.sin(Math.PI * t)
        path.push(p)
      }
      overviewRoute = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 48, 0.14, 6, false), new THREE.MeshBasicMaterial({ color: '#c65b43' }))
      scene.add(overviewRoute)
    }
  }
  const flatSymbols = tokyo && !renderer ? pins.flatMap(pin => {
    const index = tokyoSymbols.findIndex(symbol => symbol.id === pin.id)
    if (index < 0) return []
    const el = document.createElement('button')
    el.type = 'button'
    el.className = 'relief-flat-symbol'
    el.dataset.pinId = pin.id
    el.dataset.kind = pin.kind ?? 'place'
    el.onpointerenter = () => setHover(pin.id)
    el.onpointerleave = () => setHover('')
    el.tabIndex = -1
    el.setAttribute('aria-hidden','true') // The adjacent text button provides the keyboard target.
    el.style.backgroundImage = 'url(' + import.meta.env.BASE_URL + 'atlas-data/tokyo-symbols.webp)'
    el.style.backgroundPosition = ((index%3)*50) + '% ' + (Math.floor(index/3)*50) + '%'
    el.onclick = e => { if (e.detail === 0) onSelect(pin.id) }
    overlay.append(el)
    return [{pin,el}]
  }) : []
  const flat = renderer ? undefined : rasterRelief(relief)
  const context = renderer ? null : mapCanvas.getContext('2d')
  const flatTethers = renderer ? [] : inspection?.actors.flatMap(actor => {
    const site = labels.find(label => label.pin.id === actor.pin.id)?.point
    return site && (site.x !== actor.position.x || site.z !== actor.position.z)
      ? [{ site, display: actor.position }] : []
  }) ?? []
  const screenPoint = (p: THREE.Vector3) => {
    const v = p.clone().project(camera)
    return { x: (v.x + 1) * w / 2, y: (1 - v.y) * h / 2 }
  }
  function drawFlat() {
    if (!context || !flat) return
    context.fillStyle = tabletopColor
    context.fillRect(0, 0, w, h)
    const a = screenPoint(new THREE.Vector3(-relief.width / 2, 0, -relief.depth / 2))
    const b = screenPoint(new THREE.Vector3(relief.width / 2, 0, relief.depth / 2))
    context.strokeStyle = '#bdd3d3'
    context.lineWidth = 0.55
    const gridSize = Math.max(22, Math.min(w,h) / 7 * camera.zoom)
    context.beginPath()
    for (let x = a.x % gridSize; x <= w; x += gridSize) { context.moveTo(x, 0); context.lineTo(x, h) }
    for (let y = a.y % gridSize; y <= h; y += gridSize) { context.moveTo(0, y); context.lineTo(w, y) }
    if (!skiing) context.stroke()
    context.save()
    if (tokyo) {
      const nw = screenPoint(relief.point(tokyoBoardBounds.west,tokyoBoardBounds.north))
      const se = screenPoint(relief.point(tokyoBoardBounds.east,tokyoBoardBounds.south))
      context.beginPath(); context.roundRect(nw.x,nw.y,se.x-nw.x,se.y-nw.y,4); context.clip()
    }
    context.drawImage(flat, a.x, a.y, b.x - a.x, b.y - a.y)
    for (const details of layers) {
      const nw = screenPoint(relief.point(details.west, details.north)), se = screenPoint(relief.point(details.east, details.south))
      context.drawImage(details.image, nw.x, nw.y, se.x - nw.x, se.y - nw.y)
    }
    context.restore()
    ropeway?.drawFlat(context, screenPoint)
    if (inset) {
      const center = screenPoint(inset.center)
      const px = w * camera.zoom / (camera.right - camera.left)
      context.drawImage(inset.ground, center.x-inset.width*px/2, center.y-inset.depth*px/2, inset.width*px, inset.depth*px)
    }
    for (const { site, display } of flatTethers) {
      const a = screenPoint(site), b = screenPoint(display)
      context.strokeStyle = context.fillStyle = '#ad7d50'
      context.lineWidth = 1
      context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke()
      context.beginPath(); context.arc(a.x, a.y, 2, 0, 2*Math.PI); context.fill()
    }
    if (national && !travelTrace && points.length === 2) {
      const [start, end] = points.map(screenPoint)
      context.beginPath(); context.moveTo(start.x, start.y); context.lineTo(end.x, end.y)
      context.strokeStyle = '#ba563e'; context.lineWidth = 2; context.stroke()
    }
  }
  type Rect = { x: number; y: number; w: number; h: number }
  function overlaps(a: Rect, b: Rect) {
    return a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x && a.y < b.y + b.h + 3 && a.y + a.h + 3 > b.y
  }
  function render() {
    if (disposed) return
    const pivot = controls.target
    const viewHeight = (camera.top-camera.bottom)/camera.zoom
    if (fingers.size === 2 && pinchGround) {
      // Match the actual viewport midpoint even on pages scrolled below the map header.
      const [a,b] = [...fingers.values()]
      const rect = mapCanvas.getBoundingClientRect()
      const at = screenPoint(pinchGround)
      const dx = (at.x - ((a.x+b.x)/2-rect.left))*viewHeight/h
      const dy = (((a.y+b.y)/2-rect.top) - at.y)*viewHeight/h
      const shift = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(dx)
      shift.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy)
      camera.position.add(shift)
      pivot.add(shift)
    }
    if (tokyo && keyLight) {
      // Keep the overview lighting and all raised miniatures inside the shadow volume.
      const radius = Math.max(11,viewHeight*1.15)
      keyLight.target.position.copy(pivot)
      keyLight.position.copy(pivot).add(new THREE.Vector3(-32,50,24))
      Object.assign(keyLight.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius})
      keyLight.shadow.normalBias = Math.min(0.045,radius*0.00085)
      keyLight.shadow.camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    if (renderer) renderer.render(scene, camera)
    else drawFlat()
    travelTrace?.draw(travelProgress, screenPoint)
    const origin = screenPoint(home), polar = screenPoint(home.clone().add(new THREE.Vector3(0, 0, -1)))
    north.style.transform = 'rotate(' + Math.atan2(polar.x-origin.x, origin.y-polar.y) + 'rad)'
    const kmPerPixel = (camera.right - camera.left) / (w * camera.zoom * relief.scale)
    // An orthographic zoom is continuous across the print's detail limit. Past
    // this point the camera magnifies the same surveyed board and its miniatures.
    const mapZoom = Math.min(camera.zoom,maxMapZoom)
    const magnification = camera.zoom/mapZoom
    const mode = magnification > 1.00001 ? 'magnify' : 'map'
    host.dataset.zoomMode = scaleBar.dataset.mode = mode
    host.dataset.zoom = camera.zoom.toFixed(4)
    host.dataset.mapZoom = mapZoom.toFixed(4)
    host.dataset.maxMapZoom = maxMapZoom.toFixed(4)
    host.dataset.magnification = magnification.toFixed(4)
    if (mode === 'magnify') {
      scaleBar.style.removeProperty('width')
      const factor = Number(magnification.toFixed(2))
      scaleBar.textContent = '1 km detail · ' + factor + '×'
      scaleBar.setAttribute('aria-label','Magnifying the 1 kilometer map detail by ' + factor + ' times')
    } else {
      const ideal = Math.max(1,kmPerPixel * rulerPixels())
      const magnitude = 10 ** Math.floor(Math.log10(ideal))
      const km = (ideal/magnitude >= 5 ? 5 : ideal/magnitude >= 2 ? 2 : 1) * magnitude
      scaleBar.style.width = km/kmPerPixel + 'px'
      scaleBar.textContent = km + ' km'
      scaleBar.setAttribute('aria-label','Map scale bar, ' + km + ' kilometers')
    }
    const modelRects = new Map<string, Rect>()
    if (inspection && renderer) for (const actor of inspection.actors) modelRects.set(actor.pin.id,projectedBox(actor.bounds,screenPoint))
    for (const actor of skiMiniatures) modelRects.set(actor.id, projectedBox(actor.bounds, screenPoint))
    for (const { pin, el } of flatSymbols) {
      const actor = inspection!.actors.find(a => a.pin.id === pin.id)!
      const p = screenPoint(actor.position)
      const side = actor.flatSize/(relief.scale*kmPerPixel)
      const rect = {x:p.x-side/2, y:p.y-side*0.78, w:side, h:side}
      el.style.width = el.style.height = side + 'px'
      el.style.transform = 'translate(' + rect.x + 'px,' + rect.y + 'px)'
      modelRects.set(pin.id,rect)
    }
    const occupied: Rect[] = [...modelRects.values(), ...insetObstacles]
    const stage = host.closest('.atlas-map-stage') ?? host.parentElement
    if (stage) {
      const stageRect = host.getBoundingClientRect()
      for (const item of stage.querySelectorAll('[data-map-obstacle],.atlas-tools,.atlas-map-location,.atlas-gesture,.atlas-elevation,.relief-compass,.relief-scale')) {
        const rect = item.getBoundingClientRect()
        if (rect.width && rect.height)
          occupied.push({x:rect.left-stageRect.left,y:rect.top-stageRect.top,w:rect.width,h:rect.height})
      }
    }
    for (const label of labels) {
      const p = screenPoint(label.point)
      occupied.push({x:p.x-5, y:p.y-6, w:10, h:12})
    }
    const priority = (pin: AtlasPin) => (pin.id === hovered ? 8 : 0) + (pin.id === selected ? 4 : 0) + (tokyo && pin.id === 'narita' ? 2 : 0)
    const ordered = [...labels].sort((a,b) => priority(b.pin) - priority(a.pin))
    for (const { pin, el, dot, leader, point } of ordered) {
      const model = modelRects.get(pin.id)
      const p = model ? { x:model.x + model.w/2, y:model.y + model.h*0.65 } : screenPoint(point)
      const visible = p.x >= 4 && p.x <= w - 4 && p.y >= 6 && p.y <= h - 22
      el.hidden = dot.hidden = leader.hidden = !visible
      if (!visible) continue
      if (model) dot.hidden = true
      const width = el.offsetWidth, height = el.offsetHeight
      const leftFirst = pin.id === 'yomase' || (!national && p.x < w * 0.45)
      const dx = leftFirst ? -1 : 1
      const offsets = national ? [[dx, -8], [dx, 15], [-dx, -8]] : [[dx, -21], [-dx, -21], [dx, 20], [-dx, 20], [dx, -49], [-dx, 44], [dx, 63]]
      const candidate = (direction: number, offsetY: number): Rect => ({
        x: THREE.MathUtils.clamp(p.x + (direction > 0 ? 13 : -width - 13), 5, w - width - 5),
        y: THREE.MathUtils.clamp(p.y + offsetY - height / 2, 5, h - height - 5),
        w: width, h: height,
      })
      const visibleCallout = national || pin.id === hovered
        || el.matches(':focus-visible') || (touchMode.matches && pin.id === selected)
      let rect = candidate(dx,-8)
      if (visibleCallout) {
        rect = !national
          ? placeModelLabel(pin.id, model ?? {x:p.x-4,y:p.y-4,w:8,h:8}, width,height,occupied,w,h)
          : offsets.map(([d,y]) => candidate(d,y)).find(r => occupied.every(o => !overlaps(r,o))) ?? rect
        occupied.push(rect)
      }
      el.style.transform = 'translate(' + rect.x + 'px,' + rect.y + 'px)'
      dot.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%,-50%)'
      const lineX = THREE.MathUtils.clamp(p.x, rect.x, rect.x + width)
      const lineY = THREE.MathUtils.clamp(p.y, rect.y + 4, rect.y + height - 4)
      const startX = model ? THREE.MathUtils.clamp(lineX,model.x+model.w*0.34,model.x+model.w*0.66) : p.x
      const startY = model ? THREE.MathUtils.clamp(lineY,model.y+model.h*0.36,model.y+model.h*0.68) : p.y
      leader.style.transform = 'translate(' + startX + 'px,' + startY + 'px) rotate(' + Math.atan2(lineY-startY, lineX-startX) + 'rad)'
      leader.style.width = Math.hypot(lineX-startX,lineY-startY) + 'px'
    }
    // The bounding boxes of tall miniatures include open ground and water. Check
    // focus labels against the actual silhouettes and the UI.
    const focusObstacles = renderer ? occupied.slice(modelRects.size) : occupied
    for (const label of textLabels) {
      const focus = label.focus?.find(at => at.id === selected)
      const p = screenPoint(focus?.point ?? label.point)
      const lw = label.el.offsetWidth || 60, lh = 13
      const rect = {x:p.x-lw/2,y:p.y-lh/2,w:lw,h:lh}
      const obstacles = focus ? focusObstacles : occupied
      const obscured = rect.x < 4 || rect.x + lw > w - 4 || p.y < 38 || p.y > h - 40
        || obstacles.some(o => overlaps(o,rect)) || (focus && miniatureCoversText(p.x, p.y, lw, 0))
      label.el.style.visibility = obscured ? 'hidden' : 'visible'
      label.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%,-50%)'
      if (focus && !obscured) focusObstacles.push(rect)
    }
    if (sumidaRiver) positionRiverName(sumidaRiver, focusObstacles)
    if (featureName) {
      featureName.el.hidden = !selectedFeature
      if (selectedFeature) placePointName(featureName.el, featureName.stem, selectedFeature.point, focusObstacles)
    }
  }

  function miniatureCoversText(x: number, y: number, dx: number, dy: number) {
    return renderer && [-0.45, 0, 0.45].some(t => pickOnMap(x+t*dx, y+t*dy))
  }

  function placePointName(el: HTMLElement, stem: HTMLElement, point: THREE.Vector3, obstacles: Rect[]) {
    const p = screenPoint(point), width = el.offsetWidth, height = el.offsetHeight
    el.style.visibility = 'hidden'
    if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) return false
    const hit = renderer && pickOnMap(p.x, p.y)
    if (hit && hit.point.project(camera).z < point.clone().project(camera).z) return false
    for (const [dx, dy] of [[0,-1], [0,1], [-1,-1], [1,-1], [-1,1], [1,1]]) {
      const cx = p.x + dx*(width/2+7), cy = p.y + dy*(height/2+23)
      const r = {x:cx-width/2, y:cy-height/2, w:width, h:height}
      if (r.x < 5 || r.x+width > w-5 || r.y < 5 || r.y+height > h-5
        || obstacles.some(o => overlaps(o,r)) || miniatureCoversText(cx, cy, width, 0)) continue
      const x = THREE.MathUtils.clamp(p.x,r.x,r.x+width), y = dy < 0 ? r.y+height : r.y
      el.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)'
      stem.style.transform = 'translate(' + (x-r.x) + 'px,' + (y-r.y) + 'px) rotate(' + Math.atan2(p.y-y,p.x-x) + 'rad)'
      stem.style.width = Math.hypot(p.x-x,p.y-y) + 'px'
      el.style.visibility = 'visible'
      return true
    }
    return false
  }

  function positionRiverName({ el, stem, atAsakusa, upstream, downstream, anchors }: NonNullable<typeof sumidaRiver>, obstacles: Rect[]) {
    el.hidden = selected !== 'sensoji' && selected !== 'skytree'
    if (el.hidden) return
    const width = el.offsetWidth, height = el.offsetHeight
    const reaches = selected === 'skytree' ? [atAsakusa, downstream, upstream] : [upstream, atAsakusa, downstream]
    stem.hidden = true
    el.style.visibility = 'hidden'
    for (const [start, end] of reaches) {
      const a = screenPoint(start), b = screenPoint(end)
      const x = (a.x+b.x)/2, y = (a.y+b.y)/2
      // Keep the lettering upright on either side of a full orbit.
      const angle = a.x <= b.x ? Math.atan2(b.y-a.y, b.x-a.x) : Math.atan2(a.y-b.y, a.x-b.x)
      const cos = Math.cos(angle), sin = Math.sin(angle)
      const rw = width*Math.abs(cos) + height*Math.abs(sin), rh = height*Math.abs(cos) + width*Math.abs(sin)
      const rect = {x:x-rw/2, y:y-rh/2, w:rw, h:rh}
      if (rect.x < 4 || rect.x+rw > w-4 || rect.y < 8 || rect.y+rh > h-8
        || obstacles.some(o => overlaps(o,rect)) || miniatureCoversText(x, y, width*cos, width*sin)) continue
      el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + angle + 'rad)'
      el.style.visibility = 'visible'
      return
    }
    // A phone can expose a sliver of water too short for the whole river name.
    for (const point of anchors) {
      const p = screenPoint(point)
      if (obstacles.some(r => p.x >= r.x && p.x <= r.x+r.w && p.y >= r.y && p.y <= r.y+r.h)) continue
      if (placePointName(el, stem, point, obstacles)) {
        stem.hidden = false
        return
      }
    }
  }
  // Coalesce pointer and size changes into one draw. A stationary map stays idle.
  function redraw() {
    if (disposed || frame) return
    frame = requestAnimationFrame(() => { frame = 0; render() })
  }
  function orient() {
    target.copy(home)
    camera.position.copy(target).addScaledVector(homeDirection, overviewDistance)
    camera.lookAt(target)
    controls.target.copy(target)
    controls.update()
  }
  function rulerPixels() { return visibleWidth > 500 ? 78 : 50 }
  function resize() {
    w = Math.max(1, host.clientWidth); h = Math.max(1, host.clientHeight)
    visibleWidth = Math.max(1, framingArea.clientWidth)
    visibleHeight = Math.max(1, framingArea.clientHeight)
    const left = framingArea.offsetLeft, top = framingArea.offsetTop
    const right = left + visibleWidth, bottom = top + visibleHeight
    insetObstacles = [
      { x: 0, y: 0, w: left, h }, { x: right, y: 0, w: w-right, h },
      { x: 0, y: 0, w, h: top }, { x: 0, y: bottom, w, h: h-bottom },
    ].filter(rect => rect.w > 0 && rect.h > 0)
    const aspect = visibleWidth / visibleHeight
    const modelsResized = inspection?.resize(visibleWidth)
    if (modelsResized && inspection && renderer) setTokyoMiniatureFootprints(scene,inspection.footprints)
    const previousFullBoard = framedSkiBoard
    framedSkiBoard = skiing && visibleWidth >= 600
    if (portrait !== (aspect < 1.25) || previousFullBoard !== framedSkiBoard || (frameTokyoPlaces && modelsResized)) {
      const isOverview = portrait === undefined || (camera.zoom === 1 && controls.target.distanceToSquared(home)<0.001
        && camera.position.clone().sub(home).normalize().distanceToSquared(homeDirection)<0.001)
      portrait = aspect < 1.25
      fitDirection(portrait)
      if (isOverview) orient()
    }
    const minimum = national ? 12 : tokyo ? 5.8 : 24
    framedHeight = Math.max(minimum, span.y * (skiing ? (framedSkiBoard ? 1.06 : 1.35) : tokyo ? 1.22 : 1.18),
      span.x / aspect * (skiing ? (framedSkiBoard ? 1.05 : 1.18) : tokyo ? 1.08 : 1.16))
    framedWidth = framedHeight * aspect
    const unitsPerPixel = framedHeight / visibleHeight
    const halfW = w * unitsPerPixel / 2, halfH = h * unitsPerPixel / 2
    Object.assign(camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH })
    maxMapZoom = unitsPerPixel * rulerPixels() / relief.scale
    controls.maxZoom = national ? Math.min(13, maxMapZoom*4) : maxMapZoom*4
    camera.zoom = Math.min(camera.zoom,controls.maxZoom)
    // A view offset keeps the orbit target at the center of the clear area at every zoom.
    camera.setViewOffset(w, h, (w-left-right)/2, (h-top-bottom)/2, w, h)
    if (renderer) renderer.setSize(w, h)
    else { mapCanvas.width = w; mapCanvas.height = h }
    redraw()
  }
  function flyTo(end: THREE.Vector3, endZoom: number, milliseconds = tokyo ? 820 : 460,
    arrivalOffset?: THREE.Vector3, path: 'map' | 'direct' = 'map') {
    stopMotion()
    const from = controls.target.clone()
    const offset = camera.position.clone().sub(from)
    const startOrbit = new THREE.Spherical().setFromVector3(offset)
    const endOrbit = arrivalOffset && new THREE.Spherical().setFromVector3(arrivalOffset)
    const turn = endOrbit ? THREE.MathUtils.euclideanModulo(endOrbit.theta - startOrbit.theta + Math.PI, 2*Math.PI) - Math.PI : 0
    const startZoom = camera.zoom
    const travel = from.distanceTo(end)
    if (travel < 1e-7 && startZoom === endZoom && (!arrivalOffset || offset.distanceToSquared(arrivalOffset) < 1e-12)) return
    const width0 = framedHeight/startZoom, width1 = framedHeight/endZoom
    const useMapFlight = path === 'map' && !!inspection && travel > Math.min(width0,width1)*0.16
    const r0 = useMapFlight ? -Math.asinh((width1**2-width0**2+4*travel**2)/(4*width0*travel)) : 0
    const r1 = useMapFlight ? -Math.asinh((width1**2-width0**2-4*travel**2)/(4*width1*travel)) : 0
    clearZoomLock()
    const began = performance.now()
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : milliseconds
    function step(now: number) {
      if (disposed) return
      const t = duration ? Math.min(1, (now - began) / duration) : 1
      const eased = t * t * (3 - 2 * t)
      const r = THREE.MathUtils.lerp(r0,r1,eased)
      const fraction = useMapFlight && t < 1 ? width0/(2*travel)*(Math.cosh(r0)*Math.tanh(r)-Math.sinh(r0)) : eased
      target.lerpVectors(from,end,THREE.MathUtils.clamp(fraction,0,1))
      if (endOrbit) {
        offset.setFromSphericalCoords(THREE.MathUtils.lerp(startOrbit.radius, endOrbit.radius, eased),
          THREE.MathUtils.lerp(startOrbit.phi, endOrbit.phi, eased), startOrbit.theta + turn*eased)
      }
      camera.position.copy(target).add(offset)
      controls.target.copy(target)
      const zoom = useMapFlight ? startZoom*Math.cosh(r)/Math.cosh(r0) : startZoom*(endZoom/startZoom)**eased
      camera.zoom = t === 1 ? endZoom : zoom
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      controls.update()
      redraw()
      motion = t < 1 ? requestAnimationFrame(step) : 0
      if (!motion) buttonZoom = undefined
    }
    step(began)
  }
  function settle() {
    stopMotion()
    orient()
    camera.zoom = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.87
    camera.updateProjectionMatrix()
    redraw()
    flyTo(home, 1, 480, undefined, 'direct')
  }

  function travel(from: Pick<AtlasPin, 'lat' | 'lng'>, to: Pick<AtlasPin, 'lat' | 'lng'>, onLand: () => void) {
    stopMotion()
    if (!national || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onLand()
      return
    }
    clearZoomLock()
    const start = relief.point(from.lng, from.lat), end = relief.point(to.lng, to.lat)
    const trace = createTravelTrace(overlay, relief, from, to)
    travelTrace = trace
    if (overviewRoute) overviewRoute.visible = false

    const direction = homeDirection.clone()
    const worldToView = new THREE.Matrix4().lookAt(direction, new THREE.Vector3(), camera.up).transpose()
    const extent = new THREE.Box3().setFromPoints(trace.samples.map(p => p.clone().applyMatrix4(worldToView)))
      .getSize(new THREE.Vector3())
    const started = performance.now()
    function advance(now: number) {
      if (disposed || travelTrace !== trace) return
      const t = THREE.MathUtils.clamp((now - started) / 1600, 0, 1)
      const eased = t * t * (3 - 2 * t)
      const terminalZoom = Math.min(controls.maxZoom, Math.min(framedWidth, framedHeight) / (80 * relief.scale))
      // At mid-flight both ends and the surrounding mountains fit inside the clear viewport.
      const wideZoom = Math.min(terminalZoom / 1.5, framedWidth / (extent.x + 100 * relief.scale),
        framedHeight / (extent.y + 100 * relief.scale))
      camera.zoom = terminalZoom * (wideZoom / terminalZoom) ** (Math.sin(Math.PI * t) ** 2)
      travelProgress = eased
      controls.target.lerpVectors(start, end, eased)
      camera.position.copy(controls.target).addScaledVector(direction, overviewDistance)
      camera.lookAt(controls.target)
      camera.updateProjectionMatrix()
      // Present the exact departure/arrival pose before the local board fades across it.
      cancelAnimationFrame(frame)
      frame = 0
      render()
      if (t < 1) motion = requestAnimationFrame(advance)
      else {
        motion = 0
        onLand()
      }
    }
    advance(started)
  }
  function command(action: CameraAction) {
    const previous = buttonZoom ?? camera.zoom
    stopMotion()
    clearZoomLock()
    setHover('')
    if (action === 'fitRoute' && national && points.length > 1) {
      camera.updateMatrixWorld()
      const route = new THREE.Box3().setFromPoints(points.map(p => p.clone().applyMatrix4(camera.matrixWorldInverse)))
      const size = route.getSize(new THREE.Vector3())
      const buffer = 220 * relief.scale
      const fit = Math.min(framedWidth / (size.x + buffer), framedHeight / (size.y + buffer))
      flyTo(new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()), THREE.MathUtils.clamp(fit, 1, controls.maxZoom))
      return
    }
    if (action === 'reset') {
      // Zooming over a roof can move the orbit pivot. Restore the full overview pose.
      flyTo(home, 1, 820, homeDirection.clone().multiplyScalar(overviewDistance), 'direct')
    } else {
      const next = THREE.MathUtils.clamp(previous * (action === 'zoomIn' ? 1.4 : 1/1.4), controls.minZoom, controls.maxZoom)
      const crossesLimit = (previous < maxMapZoom && next > maxMapZoom) || (previous > maxMapZoom && next < maxMapZoom)
      const zoom = crossesLimit ? maxMapZoom : next
      flyTo(controls.target.clone(),zoom,170)
      if (motion) buttonZoom = zoom
    }
  }
  function frameArrival(viewDirection: THREE.Vector3, models: THREE.Box3[], geographicPoints: THREE.Vector3[]) {
    // Fit the full miniatures and their geographic context at the landing angle.
    // The canvas fallback uses the same landmarks and shoreline in its north-up view.
    const direction = renderer ? viewDirection : homeDirection
    const viewToWorld = new THREE.Matrix4().lookAt(direction, new THREE.Vector3(), camera.up)
    const worldToView = viewToWorld.clone().transpose()
    const frame = new THREE.Box3()
    for (const box of models) frame.union(box.clone().applyMatrix4(worldToView))
    for (const point of geographicPoints) frame.expandByPoint(point.clone().applyMatrix4(worldToView))
    const size = frame.getSize(new THREE.Vector3())
    const center = frame.getCenter(new THREE.Vector3()).applyMatrix4(viewToWorld)
    const zoom = Math.min(framedWidth*0.8/size.x, framedHeight*0.72/size.y)
    const offset = renderer ? direction.clone().setLength(camera.position.distanceTo(controls.target)) : undefined
    // The ski landing can magnify the fixed relief to show a station and its
    // cable together. Zooming uses the same 1 km print as manual inspection.
    const arrivalLimit = skiing ? controls.maxZoom : maxMapZoom
    flyTo(center, THREE.MathUtils.clamp(zoom, controls.minZoom, arrivalLimit), 900, offset)
  }

  function modelBounds(id: string) {
    if (inspection) return inspection.actors.find(actor => actor.pin.id === id)?.bounds
    return skiMiniatures.find(actor => actor.id === id)?.bounds
  }

  function select(id: string | undefined, focus: boolean) {
    stopMotion()
    selected = id ?? ''
    selectedFeature = undefined
    setHover('')
    labels.forEach(l => {
      const active = String(l.pin.id === selected)
      l.el.setAttribute('aria-pressed',active); l.dot.dataset.active = active; l.leader.dataset.active = active
    })
    const entry = labels.find(l => l.pin.id === id)
    if (entry && focus && !national) {
      // A card selection can collapse the phone tray before ResizeObserver runs.
      if (visibleHeight !== framingArea.clientHeight || visibleWidth !== framingArea.clientWidth) resize()
      const bounds = modelBounds(entry.pin.id)
      const arrival = getLandmarkArrival(entry.pin.id, relief, visibleWidth < visibleHeight, inset)
      if (arrival) {
        const models = bounds ? [bounds] : []
        const pointsToFit = [entry.point, ...arrival.points]
        if (arrival.companion) {
          const companion = labels.find(label => label.pin.id === arrival.companion)
          if (companion) {
            pointsToFit.push(companion.point)
            const box = modelBounds(companion.pin.id)
            if (box) models.push(box)
          }
        }
        selectedFeature = arrival.label
        if (selectedFeature && featureName) {
          pointsToFit.push(selectedFeature.point)
          featureName.el.classList.toggle('relief-park-name', entry.pin.id === 'ghibli')
          featureName.el.replaceChildren(selectedFeature.text, featureName.stem)
        }
        frameArrival(arrival.direction, models, pointsToFit)
      } else if (bounds) {
        camera.updateMatrixWorld()
        const projected = projectedBox(bounds,screenPoint)
        const fit = camera.zoom*Math.min(visibleWidth*0.56/Math.max(1,projected.w),visibleHeight*0.58/Math.max(1,projected.h))
        flyTo(bounds.getCenter(new THREE.Vector3()),THREE.MathUtils.clamp(fit,1,controls.maxZoom))
      } else flyTo(entry.point,Math.min(controls.maxZoom,Math.max(2.6,camera.zoom)))
    }
    redraw()
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault(); command(e.key === '-' ? 'zoomOut' : 'zoomIn')
    } else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
      stopMotion()
      clearZoomLock()
      setHover('')
      e.preventDefault()
      if (controls.enablePan && (e.shiftKey || !renderer)) {
        controls.pan(e.key === 'ArrowLeft' ? 35 : e.key === 'ArrowRight' ? -35 : 0, e.key === 'ArrowUp' ? 35 : e.key === 'ArrowDown' ? -35 : 0)
        controls.update()
        return
      }
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') s.theta += e.key === 'ArrowLeft' ? -0.15 : 0.15
      else s.phi = THREE.MathUtils.clamp(s.phi + (e.key === 'ArrowUp' ? -0.12 : 0.12), controls.minPolarAngle, controls.maxPolarAngle)
      camera.position.setFromSpherical(s).add(controls.target)
      controls.update()
    }
  }
  function setHover(id: string) {
    if (hovered === id) return
    hovered = id
    for (const {pin,el,dot,leader} of labels)
      for (const item of [el,dot,leader]) item.dataset.hover = String(pin.id === id)
    for (const {pin,el} of flatSymbols) el.dataset.hover = String(pin.id === id)
    mapCanvas.style.cursor = id ? 'pointer' : ''
    redraw()
  }
  function clearZoomLock() { pinchGround = undefined }
  const ray = new THREE.Raycaster()
  function pick(x: number,y: number) {
    const rect = mapCanvas.getBoundingClientRect()
    return pickOnMap(x-rect.left,y-rect.top)
  }
  function pickOnMap(x: number,y: number) {
    ray.setFromCamera(new THREE.Vector2(x/w*2-1,1-y/h*2),camera)
    const intersection = ray.intersectObjects(pickableModels,true)[0]
    let picked: THREE.Object3D | null = intersection?.object ?? null
    while (picked && !picked.userData.atlasPin) picked = picked.parent
    if (picked && intersection) return { id:picked.userData.atlasPin as string, point:intersection.point }
  }
  let press: { x:number; y:number; id:number } | undefined
  function onWheel(e: WheelEvent) {
    controls.zoomSpeed = national ? 0.9 : e.ctrlKey ? 1 : 2.4
    setHover('')
    // Slide the orbit pivot along the view ray to the actual object height.
    // This preserves its projection while making subsequent rotation feel local.
    const hit = renderer && pick(e.clientX,e.clientY)
    if (hit) alignPivotHeight(hit.point.y)
  }
  function alignPivotHeight(y: number) {
    const direction = camera.getWorldDirection(new THREE.Vector3())
    if (Math.abs(direction.y)>0.01) controls.target.addScaledVector(direction,(y-controls.target.y)/direction.y)
  }
  function pointerDown(event: PointerEvent) {
    controls.zoomSpeed = 1
    clearZoomLock()
    press = event.isPrimary && event.button===0 ? {x:event.clientX,y:event.clientY,id:event.pointerId} : undefined
    if (event.pointerType==='touch') {
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY})
      if (fingers.size===2) {
        const [a,b]=[...fingers.values()]
        const x = (a.x+b.x)/2, y = (a.y+b.y)/2
        const hit = renderer && pick(x,y)
        const rect = mapCanvas.getBoundingClientRect()
        ray.setFromCamera(new THREE.Vector2((x-rect.left)/w*2-1,1-(y-rect.top)/h*2),camera)
        const ground = new THREE.Plane(new THREE.Vector3(0,1,0),-controls.target.y)
        pinchGround = hit ? hit.point : ray.ray.intersectPlane(ground,new THREE.Vector3()) ?? undefined
        if (pinchGround) alignPivotHeight(pinchGround.y)
      }
    }
    setHover('')
  }
  function pointerMove(e: PointerEvent) {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if (!renderer || e.buttons || e.pointerType==='touch') return
    const id=pick(e.clientX,e.clientY)?.id ?? ''
    setHover(id)
  }
  function pointerUp(e: PointerEvent) {
    const start=press
    press=undefined
    fingers.delete(e.pointerId)
    if (!start || e.pointerId!==start.id || Math.hypot(e.clientX-start.x,e.clientY-start.y)>5) return
    // In the flat view OrbitControls captures the pointer on the stage, including
    // gestures begun on an HTML sprite. Only a tap should activate the sprite.
    const element = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-pin-id]')
    const id = renderer ? pick(e.clientX,e.clientY)?.id : element && host.contains(element) && element.dataset.pinId
    if (id) onSelect(id)
  }
  function pointerCancel(e: PointerEvent) { fingers.delete(e.pointerId); press=undefined; clearZoomLock();setHover('') }
  function pointerLeave() { setHover('') }
  function startGesture() { stopMotion();setHover('') }
  gestureSurface.addEventListener('wheel',onWheel,{capture:true,passive:true})
  gestureSurface.addEventListener('pointermove',pointerMove)
  gestureSurface.addEventListener('pointerleave',pointerLeave)
  gestureSurface.addEventListener('pointercancel',pointerCancel)
  gestureSurface.addEventListener('pointerdown', pointerDown, true)
  gestureSurface.addEventListener('pointerup', pointerUp)
  controls.addEventListener('start', startGesture)
  controls.addEventListener('change', redraw)
  mapCanvas.addEventListener('keydown', onKey)
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  observer.observe(framingArea)
  return {
    command, select, travel, settle, isFlat: !renderer,
    cancelMotion() { stopMotion(); redraw() },
    dispose() {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      stopMotion()
      controls.removeEventListener('start', startGesture)
      controls.removeEventListener('change', redraw)
      controls.dispose()
      mapCanvas.removeEventListener('keydown', onKey)
      gestureSurface.removeEventListener('pointerdown', pointerDown, true)
      gestureSurface.removeEventListener('pointerup', pointerUp)
      gestureSurface.removeEventListener('wheel',onWheel,true)
      gestureSurface.removeEventListener('pointermove',pointerMove)
      gestureSurface.removeEventListener('pointerleave',pointerLeave)
      gestureSurface.removeEventListener('pointercancel',pointerCancel)
      disposeTree(scene)
      if (!renderer && inset) disposeTree(inset.group)
      renderer?.dispose()
      renderer?.forceContextLoss()
      mapCanvas.remove()
      overlay.replaceChildren()
    },
  }
}
