// lane split: the map beside a decision card (decisionCard.ts): the camera goes to what the card is about, in the part of the window the card
// leaves free; the two realms are lit and the towns that matter named; an option looked at is drawn on it (cardPlaces.ts says what). The marks are
// one small SVG over the globe, placed again only on a frame the globe itself draws (frame(), called by main.ts), so a still map costs nothing.
import * as THREE from 'three'
import type { History, World } from '../../contract.ts'
import { surfaceRadius } from '../../render/globe.ts'
import { flat, placeFlat } from '../../render/mapProjection.ts'
import { reliefRadius } from '../../render/terrainHeight.ts'
import { requestRender } from '../../render/invalidate.ts'
import { getFreeViewportInset, holdFreeViewport, laidOutViewport, type ViewportInset } from '../overlay.ts'
import type { CardModel } from './cardModel.ts'
import { polityWord } from './seatFormat.ts'
import { cardPlaces, type CardPlaces, type CardView, type MarkKind, type PlaceMark } from './cardPlaces.ts'

export interface CardStage {
  /** Following the story waits; `cell` >= 0: fly there (0 seconds: at once). */
  look(cell: number, dist: number, seconds: number): void
  /** Light two realms and name these towns (the value: the side the name takes first, labels.ts setFocus). */
  light(us: number, them: number, towns: ReadonlyMap<number, number>): void
  /** The realm that holds each cell (null: not known yet). */
  realms(): Int16Array | null
  /** The map is the app's again. */
  release(): void
}
export interface CardMapDeps {
  camera: THREE.PerspectiveCamera
  planetGroup: THREE.Object3D
  world(): World | null
  stage(): CardStage | null
  wake(): void
}
export interface CardMap {
  readonly open: boolean
  /** Its marks and its buttons (the card puts them on its screen). */
  readonly root: HTMLElement
  /** Card d of h stands; `free`: what the card leaves of the window. */
  show(h: History, d: number, model: CardModel, free: ViewportInset): void
  /** The card takes more or less of the window; `again`: the window itself changed, so the view is framed anew. */
  setFree(free: ViewportInset, again?: boolean): void
  /** Draw what option i means (-1: the card's own marks). */
  option(i: number): void
  hide(): void
  /** After the globe has drawn a frame. */
  frame(): void
  /** A tap on the free map (main.ts), taken by the phone's sheet. */
  onTap: (() => void) | null
}

const FLY_S = 1
/** The nearest and the farthest the camera goes by itself. */
const NEAR = 1.3, WIDE = 2.7
/** The share of the free map, from its middle, that the towns of a view may reach: names need room at the sides. */
const REACH_X = 0.36, REACH_Y = 0.36
const LIFT = 0.004
const NS = 'http://www.w3.org/2000/svg'
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const svg = (tag: string, attrs: Record<string, string | number>, ...kids: SVGElement[]): SVGElement => { const e = document.createElementNS(NS, tag) as SVGElement; for (const k in attrs) e.setAttribute(k, String(attrs[k])); e.append(...kids); return e }
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export function createCardMap(deps: CardMapDeps): CardMap {
  const root = document.createElement('div')
  root.className = 'seat-map'
  const art = svg('svg', { class: 'seat-map-art', 'aria-hidden': 'true' })
  const buttons = document.createElement('div')
  buttons.className = 'seat-map-views'
  buttons.setAttribute('role', 'group')
  buttons.setAttribute('aria-label', 'Places on the map')
  root.append(art, buttons)

  let open = false
  let places: CardPlaces | null = null
  let hist: History | null = null
  let shown = -1
  /** The view the camera was last sent to. */
  let view = 0
  let free: ViewportInset = { left: 0, right: 0, top: 0, bottom: 0 }
  let slide = 0
  /** An option's marks lie outside the free map: the camera goes there after a moment's look. */
  let dwell = 0
  let anchors: { el: SVGElement; dir: THREE.Vector3 }[] = []
  let path: { els: SVGElement[]; head: SVGElement | null; from: number; to: number } | null = null
  /** The two realms' names, set where their land shows once the map stands still. */
  const names = svg('g', { class: 'seat-realms' })
  let nameAnchors: { el: SVGElement; dir: THREE.Vector3 }[] = [], settle = 0
  const dirs = new Map<number, THREE.Vector3>()

  // ---------- where things are ----------
  function dirOf(t: number): THREE.Vector3 {
    let v = dirs.get(t)
    if (!v) { const P = deps.world()!.grid.positions, c = hist!.settlements[t].cell; dirs.set(t, (v = new THREE.Vector3(P[c * 3], P[c * 3 + 1], P[c * 3 + 2]).normalize())) }
    return v
  }
  function groundOf(t: number): THREE.Vector3 { return dirOf(t).clone().multiplyScalar(surfaceRadius(deps.world()!, hist!.settlements[t].cell) + LIFT) }
  const mvp = new THREE.Matrix4(), inv = new THREE.Matrix4(), cam = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector4()
  const at = { x: 0, y: 0, seen: false }
  function begin() {
    deps.planetGroup.updateWorldMatrix(true, false)
    deps.camera.updateMatrixWorld()
    mvp.multiplyMatrices(deps.camera.projectionMatrix, deps.camera.matrixWorldInverse).multiply(deps.planetGroup.matrixWorld)
    deps.camera.getWorldPosition(cam).applyMatrix4(inv.copy(deps.planetGroup.matrixWorld).invert())
  }
  /** Where a place is on the window (as labels.ts places its name). */
  function project(p: THREE.Vector3) {
    const r = p.length()
    v3.copy(p).multiplyScalar(r > 1 ? reliefRadius(r) / r : 1)
    const facing = v3.x * (cam.x - v3.x) + v3.y * (cam.y - v3.y) + v3.z * (cam.z - v3.z)
    if (flat.t > 0) placeFlat(v3)
    v4.set(v3.x, v3.y, v3.z, 1).applyMatrix4(mvp)
    at.seen = v4.w > 1e-6 && (flat.t >= 0.5 || facing > 0.02)
    at.x = (v4.x / v4.w + 1) * 0.5 * window.innerWidth
    at.y = (1 - v4.y / v4.w) * 0.5 * window.innerHeight
  }

  // ---------- the camera ----------
  /** The middle of a view and the distance from which its towns fill the free map. */
  function framing(v: CardView | undefined): { dir: THREE.Vector3; dist: number } | null {
    if (!v || v.towns.length === 0) return null
    const pts = v.towns.map(dirOf), dir = new THREE.Vector3(), east = new THREE.Vector3(), north = new THREE.Vector3()
    if (v.centre >= 0) dir.copy(dirOf(v.centre))
    else { for (const p of pts) dir.add(p); dir.normalize() }
    const axes = () => { east.set(dir.z, 0, -dir.x).normalize(); north.crossVectors(dir, east).normalize() }
    for (let k = 0; k < 3 && v.centre < 0; k++) {
      axes()
      const xs = pts.map((p) => p.dot(east)), ys = pts.map((p) => p.dot(north))
      dir.addScaledVector(east, (Math.min(...xs) + Math.max(...xs)) / 2).addScaledVector(north, (Math.min(...ys) + Math.max(...ys)) / 2).normalize()
    }
    axes()
    const H = window.innerHeight, w = Math.max(80, window.innerWidth - free.left - free.right), hh = Math.max(80, H - free.top - free.bottom)
    const f = H / 2 / Math.tan(THREE.MathUtils.degToRad(deps.camera.fov) / 2)
    const fits = (D: number) => pts.every((p) => { const c = p.dot(dir); return Math.abs(p.dot(east)) * f <= (D - c) * w * REACH_X && Math.abs(p.dot(north)) * f <= (D - c) * hh * REACH_Y })
    let lo = NEAR, hi = WIDE
    if (fits(lo)) return { dir, dist: Math.max(lo, 1.42) }
    for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m }
    return { dir, dist: Math.max(1.42, hi) }
  }
  function cellNear(dir: THREE.Vector3): number {
    const P = deps.world()!.grid.positions
    let best = -2, c = 0
    for (let i = 0, k = 0; k < P.length; i++, k += 3) { const x = P[k] * dir.x + P[k + 1] * dir.y + P[k + 2] * dir.z; if (x > best) { best = x; c = i } }
    return c
  }
  /** The camera already looks that way, within `off` (radians, from half the globe's radius above it). */
  function there(f: ReturnType<typeof framing>, off: number): boolean {
    if (!f) return true
    begin()
    const D = cam.length()
    return cam.clone().normalize().dot(f.dir) > Math.cos((off * (D - 1)) / 0.5) && D > 0.72 * (f.dist - 1) + 1 && D < 1.4 * (f.dist - 1) + 1
  }
  function fly(v: CardView | undefined, force = true) {
    const f = framing(v)
    if (f) deps.stage()?.look(!force && there(f, 0.04) ? -1 : cellNear(f.dir), f.dist, reduced() ? 0 : FLY_S)
  }
  function go(i: number, force: boolean) { view = i; fly(places?.views[i], force); sync() }
  function inSight(t: number): boolean {
    begin()
    project(groundOf(t))
    return at.seen && at.x > free.left + 16 && at.x < window.innerWidth - free.right - 16 && at.y > free.top + 16 && at.y < window.innerHeight - free.bottom - 16
  }
  /** The free part of the window goes to `to` over the flight, not in one step. */
  function moveInset(to: ViewportInset, then: ViewportInset | null) {
    cancelAnimationFrame(slide)
    let mine = getFreeViewportInset()
    const from = { ...getFreeViewportInset() }, t0 = performance.now(), ms = reduced() ? 0 : FLY_S * 1000
    const step = () => {
      const t = ms > 0 ? Math.min(1, (performance.now() - t0) / ms) : 1, e = ease(t), mix = (a: number, b: number) => a + (b - a) * e
      if (getFreeViewportInset() !== mine) return // (a scene has taken the view meanwhile)
      if (t >= 1) { holdFreeViewport(then); deps.wake(); return }
      holdFreeViewport({ left: mix(from.left, to.left), right: mix(from.right, to.right), top: mix(from.top, to.top), bottom: mix(from.bottom, to.bottom) })
      mine = getFreeViewportInset()
      slide = requestAnimationFrame(step)
    }
    step()
  }

  // ---------- the marks ----------
  const RING: Record<MarkKind, number> = { place: 9, strike: 11, lost: 11, hold: 11, tie: 10, gain: 11, risk: 11 }
  function markOf(m: PlaceMark): SVGElement {
    const r = RING[m.kind], g = svg('g', { class: `seat-mark mark-${m.kind}` }, svg('circle', { r, class: 'halo' }), svg('circle', { r }), svg('circle', { r: 3, class: 'dot' }))
    if (m.kind === 'lost') { g.lastElementChild!.remove(); g.append(svg('path', { d: 'M-4.5-4.5L4.5 4.5M4.5-4.5L-4.5 4.5' })) }
    if (m.kind === 'hold') g.append(svg('circle', { r: r + 4 }))
    if (m.tag) { const t = svg('text', { y: r + 16, 'text-anchor': 'middle' }); t.textContent = m.tag; g.append(t) }
    return g
  }
  function draw() {
    art.replaceChildren(names)
    anchors = []
    path = null
    if (!places) return
    const o = shown >= 0 ? places.options[shown] : undefined
    if (o?.line && (o.line.war || inSight(o.line.from))) {
      const cls = o.line.war ? 'war' : 'tie', halo = svg('path', { class: 'seat-line halo' }), e = svg('path', { class: `seat-line ${cls}` }), head = o.line.war ? svg('path', { class: 'seat-line war', d: 'M-11-8L0 0L-11 8' }) : null
      art.append(halo, e, ...(head ? [head] : []))
      path = { els: [halo, e], head, from: o.line.from, to: o.line.to }
    }
    const done = new Set<number>()
    const put = (m: PlaceMark) => { if (done.has(m.town)) return; done.add(m.town); const e = markOf(m); art.append(e); anchors.push({ el: e, dir: groundOf(m.town) }) }
    for (const m of o?.marks ?? []) put(m)
    for (const m of places.marks) put(m)
    for (const t of o?.towns ?? []) if (!done.has(t)) { done.add(t); const e = svg('g', { class: 'seat-mark mark-dot' }, svg('circle', { r: 6 }), svg('circle', { r: 2.5, class: 'dot' })); art.append(e); anchors.push({ el: e, dir: groundOf(t) }) }
    const dot = (t: number) => { if (done.has(t)) return; done.add(t); const e = svg('g', { class: 'seat-mark' }, svg('circle', { r: 3, class: 'dot' })); art.append(e); anchors.push({ el: e, dir: groundOf(t) }) }
    if (o?.line) dot(o.line.from)
    for (const t of places.names) dot(t)
    const named = new Set<number>([...(o?.line ? [o.line.from] : []), ...places.names, ...places.marks.map((m) => m.town), ...(o?.marks.map((m) => m.town) ?? []), ...(o?.towns.slice(0, 3) ?? [])])
    // (a name stands away from the arrow that comes to its town)
    begin()
    const l = o?.line && curve(o.line.from, o.line.to), left = l && l.x0 > l.x1 + 0.4 * Math.abs(l.y1 - l.y0)
    deps.stage()?.light(places.us, places.them, new Map([...named].map((t) => [t, left && t === o!.line!.to ? 1 : 0])))
    requestRender()
    deps.wake()
    place()
  }
  /** Each realm's name goes where most of its land lies clear in the free map: its cells sorted into squares of the window, then the square with the most room round it. */
  function nameRealms() {
    const cells = deps.stage()?.realms(), W = deps.world()
    names.replaceChildren()
    nameAnchors = []
    if (!open || !places || !cells || !W || !hist?.polities) return
    begin()
    const pitch = (Math.sqrt((4 * Math.PI) / cells.length) * window.innerHeight) / 2 / Math.tan(THREE.MathUtils.degToRad(deps.camera.fov) / 2) / Math.max(0.05, cam.length() - 1)
    const S = Math.max(24, 1.15 * pitch), x0 = free.left + 10, y0 = free.top + 10, nx = Math.floor((window.innerWidth - free.right - 10 - x0) / S), ny = Math.floor((window.innerHeight - free.bottom - 10 - y0) / S)
    if (nx < 3 || ny < 2) return
    // (-9: no cell's middle fell in it; -8: more than one realm, or a town)
    const who = new Int32Array(nx * ny).fill(-9), cell = new Int32Array(nx * ny), P = W.grid.positions, p = new THREE.Vector3()
    for (let i = 0; i < cells.length; i++) {
      if (flat.t < 0.5 && (P[i * 3] * cam.x + P[i * 3 + 1] * cam.y + P[i * 3 + 2] * cam.z) < 1.001) continue // (behind the limb)
      project(p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]))
      const x = Math.floor((at.x - x0) / S), y = Math.floor((at.y - y0) / S)
      if (!at.seen || x < 0 || y < 0 || x >= nx || y >= ny) continue
      const k = y * nx + x
      if (who[k] === -9) { who[k] = cells[i]; cell[k] = i } else if (who[k] !== cells[i]) who[k] = -8
    }
    // (clear of the towns and their names)
    for (const a of anchors) { project(a.dir); const y = Math.floor((at.y - y0) / S); for (let x = Math.floor((at.x - 96 - x0) / S); x <= Math.floor((at.x + 96 - x0) / S); x++) if (x >= 0 && x < nx && y >= 0 && y < ny) who[y * nx + x] = -8 }
    // (and of every arrow an option may draw, so that a name stays where it is while the options are looked at)
    for (const o of Object.values(places.options)) {
      const l = o.line && curve(o.line.from, o.line.to)
      if (l) for (let t = 0; t <= 1; t += 0.04) { const u = 1 - t, x = Math.floor((u * u * l.x0 + 2 * u * t * l.cx + t * t * l.x1 - x0) / S), y = Math.floor((u * u * l.y0 + 2 * u * t * l.cy + t * t * l.y1 - y0) / S); if (x >= 0 && x < nx && y >= 0 && y < ny) who[y * nx + x] = -8 }
    }
    for (const q of [places.us, places.them]) {
      if (q < 0 || !hist.polities[q]) continue
      const text = polityWord(hist, q).toUpperCase(), need = Math.max(1, Math.round((text.length * 12) / 2 / S))
      let best = 0, k0 = -1
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const mine = (dx: number, dy: number) => x + dx >= 0 && x + dx < nx && y + dy >= 0 && y + dy < ny && (who[(y + dy) * nx + x + dx] === q || (who[(y + dy) * nx + x + dx] === -9 && (dx !== 0 || dy !== 0)))
        let w = -1, v = 0
        while (w < need && mine(w + 1, 0) && mine(-w - 1, 0)) w++
        if (w < Math.max(0, need - 1)) continue
        while (v < 4 && mine(0, v + 1) && mine(0, -v - 1)) v++
        const z = 4 * w + 3 * v - Math.hypot(x - nx / 2, y - ny / 2) / nx
        if (z > best) { best = z; k0 = y * nx + x }
      }
      if (k0 < 0) continue
      const g = svg('g', {}), t = svg('text', { 'text-anchor': 'middle', dy: '0.35em', class: q === places.us ? 'ours' : 'theirs' }), i = cell[k0]
      t.textContent = text
      g.append(t)
      names.append(g)
      nameAnchors.push({ el: g, dir: new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) })
    }
    for (const a of nameAnchors) { project(a.dir); a.el.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`) }
  }
  /** A gentle bow between two towns, on the window (null: one of them is behind the globe, or they are too close for one). */
  function curve(from: number, to: number): { x0: number; y0: number; x1: number; y1: number; cx: number; cy: number } | null {
    project(groundOf(from))
    const x0 = at.x, y0 = at.y, a = at.seen
    project(groundOf(to))
    const x1 = at.x, y1 = at.y, L = Math.hypot(x1 - x0, y1 - y0)
    if (!a || !at.seen || L <= 34) return null
    const up = x1 >= x0 ? 1 : -1, bow = Math.min(46, 0.16 * L)
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2 + (up * (y1 - y0) * bow) / L, cy: (y0 + y1) / 2 - (up * (x1 - x0) * bow) / L }
  }
  function place() {
    if (!open) return
    window.clearTimeout(settle)
    settle = window.setTimeout(nameRealms, 220)
    begin()
    for (const a of [...anchors, ...nameAnchors]) {
      project(a.dir)
      a.el.style.display = at.seen ? '' : 'none'
      if (at.seen) a.el.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`)
    }
    if (path) {
      const l = curve(path.from, path.to)
      for (const e of [...path.els, path.head]) if (e) e.style.display = l ? '' : 'none'
      if (l) {
        const { x0, y0, x1, y1, cx, cy } = l
        const a0 = Math.atan2(cy - y0, cx - x0), a1 = Math.atan2(y1 - cy, x1 - cx), ex = x1 - 18 * Math.cos(a1), ey = y1 - 18 * Math.sin(a1)
        for (const e of path.els) e.setAttribute('d', `M${(x0 + 14 * Math.cos(a0)).toFixed(1)} ${(y0 + 14 * Math.sin(a0)).toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`)
        path.head?.setAttribute('transform', `translate(${ex.toFixed(1)} ${ey.toFixed(1)}) rotate(${((a1 * 180) / Math.PI).toFixed(1)})`)
      }
    }
    sync()
  }
  /** The buttons: which view the camera has; a lone one shows only once the map was moved away from it. */
  function sync() {
    if (!places) return
    const near = places.views.map((v) => there(framing(v), 0.1)), lone = places.views.length < 2
    ;[...buttons.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(near[i] && (lone || i === view || !near[view]))) })
    buttons.classList.toggle('away', lone && near[0] === true)
  }

  const api: CardMap = {
    get open() { return open },
    root,
    onTap: null,
    show(h, d, model, f) {
      open = true
      hist = h
      free = f
      shown = -1
      names.replaceChildren()
      nameAnchors = []
      dirs.clear()
      const W = deps.world()
      places = W && deps.stage() ? cardPlaces(h, d, model, (t) => { const v = dirOf(t); return [v.x, v.y, v.z] }) : null
      buttons.replaceChildren(...(places?.views ?? []).map((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'seat-map-view'; b.textContent = v.label; b.addEventListener('click', () => go(i, true)); return b }))
      moveInset(f, f)
      draw()
      go(0, false)
    },
    setFree(f, again = false) {
      if (!open) return
      free = f
      moveInset(f, f)
      if (again) go(view, true)
    },
    option(i) {
      if (!open || i === shown) return
      shown = i
      draw()
      window.clearTimeout(dwell)
      const o = places?.options[i], line = o?.line?.war ? [o.line.from, o.line.to] : [], all = [...new Set([...(o?.marks ?? []).map((x) => x.town), ...line])]
      const lies = line.length ? line.every(inSight) : all.some(inSight)
      if (all.length && !lies) dwell = window.setTimeout(() => fly({ label: '', towns: all, centre: all.length === 1 ? all[0] : -1 }), 350)
    },
    hide() {
      if (!open) return
      open = false
      window.clearTimeout(dwell)
      places = null
      art.replaceChildren()
      buttons.replaceChildren()
      anchors = []
      nameAnchors = []
      window.clearTimeout(settle)
      path = null
      moveInset(laidOutViewport(), null)
      deps.stage()?.release()
    },
    frame: () => { if (open) place() },
  }
  return api
}
