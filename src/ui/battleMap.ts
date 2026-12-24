// battles: the 2D tactical replay (battles.md 7.2, battles#12): a panel with a canvas, the battle's ground (the cells within
// three hops of its site, projected on the tangent plane: biome colours, rivers, the sea, towns with their names that
// year) drawn once to an offscreen canvas, and per frame the armies' blocks in their polities' colours (battleTimeline.ts).
// Playback: play / pause, speed 0.5..4x, a scrubber with the phases marked, the previous / next battle of the war, Esc
// closes. It redraws only while playing, at the quality's playFps; nothing is drawn at rest. Opened from a battle's
// chronicle line (the replay button) or with the `.` key (the latest battle up to the year shown, at the selected town
// if it saw one).

import './battleMap.css'
import { BattleFlag, BattleKind, BattleWeather, Biome, RIVER_FLOW_THRESHOLD } from '../contract.ts'
import type { History, World } from '../contract.ts'
import { terrainColor } from '../render/palette.ts'
import { battleTitle, battleTurn, captainWords, captainsLine, decidingRows, fromOurSide, groundOf, reliefColour, reliefName, roundMen, sideColours, standingWords, temperClauses } from './battleFormat.ts'
import { battlesOf, townAt } from './battlesData.ts'
import { CONTACT, MOMENT_S, blockAt, buildTimeline, decisiveCut, jitter, momentAt, phaseAt, pivotOf, rateAt, reliefAt, revealedAt, sidesAt } from './battleTimeline.ts'
import type { BlockPose, Cut, Timeline } from './battleTimeline.ts'
import { politiesOf } from './politiesData.ts'
import { addShortcut } from './shortcuts.ts'

export interface BattleMapDeps {
  host: HTMLElement
  history: () => History | null
  world: () => World | null
  /** Moves the timeline to the battle's year (the towns and borders as they were). */
  setYear?: (y: number) => void
  /** Frames per second while playing (render/quality playFps). */
  fps?: () => number
}

export interface BattleOpenOptions {
  /** onboarding: the story director's replay: a smaller panel beside the globe that closes by itself at the end. */
  inline?: boolean
  /** Called once when this replay closes (by hand, by itself, or replaced by another). */
  onDone?: () => void
  /** Lane Y1: called once when the turning point is reached: what tells the winner may show from then on. */
  onReveal?: () => void
  /** Lane Y1: a throne scene (ui/seat/throne/sceneView.ts): the field alone in `host`, the decisive minutes, the seat's realm told as
   * "our men"; `onEnd` when they have played (the field stays until close). The timeline is left to the scene. */
  scene?: { host: HTMLElement; us: number; /** A ruler in it: his standard stands over his line, and goes down with `line` at the end if he falls ('' he lives). */ fall?: { ours: boolean; name: string; line: string } | null; onEnd(): void }
}

export interface BattleMap {
  open(b: number, opts?: BattleOpenOptions): void
  close(): void
  isOpen(): boolean
  /** The battle `.` opens at `year`: the latest battle up to then at settlement `sel` (if any), else anywhere; -1 if none. */
  pick(year: number, sel: number): number
}

const SIZE = 480
const SPAN = 3.2 // cells from the centre to the canvas edge
/** Lane W5: the field is drawn at RES x its logical size (sharp on a phone), the ground once at GROUND_RES x (the view closes in on it). */
const RES = 2
const GROUND_RES = 3
/** Lane W5: the closest view (x), and the room left around the armies (cells). */
const ZOOM_MAX = 2.6
const ZOOM_ROOM = 0.35
const SPEEDS = [0.5, 1, 2, 4]
/** n4b: the figures are drawn this much deeper than their strength alone would make them (legible at the inline size), and at least this big (px). */
const FIG_DEPTH = 2.4
const FIG_MIN_W = 7
const FIG_MIN_H = 12
/** onboarding: an inline replay closes this many ms after its end. */
const INLINE_LINGER_MS = 2500
/** Lane Y1: how long the line of a ruler's fall stands at the end of a scene's replay (s). */
const FALL_S = 2
/** Lane Y1: under "reduce motion" a scene shows two stills, the armies met and the turning point, this long each (ms). */
const STILLS_MS = [2600, 3600] as const

export function createBattleMap(deps: BattleMapDeps): BattleMap {
  const root = document.createElement('div')
  root.className = 'battle-map hidden'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'Battle replay')
  const title = document.createElement('div')
  title.className = 'bm-title'
  const sub = document.createElement('div')
  sub.className = 'bm-sub'
  const canvas = document.createElement('canvas')
  canvas.width = SIZE * RES; canvas.height = SIZE * RES
  canvas.className = 'bm-canvas'
  const bar = document.createElement('div')
  bar.className = 'bm-bar'
  const btn = (label: string, aria: string): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', aria); return b }
  const prev = btn('‹', 'Previous battle of the war'), play = btn('▶', 'Play or pause'), next = btn('›', 'Next battle of the war'), close = btn('×', 'Close the replay')
  const speed = btn('1×', 'Speed')
  const skip = btn('⏭', 'Skip to the outcome') // n4b
  skip.title = 'Skip to the outcome'
  const scrub = document.createElement('input')
  scrub.type = 'range'; scrub.min = '0'; scrub.max = '1000'; scrub.value = '0'; scrub.className = 'bm-scrub'; scrub.setAttribute('aria-label', 'Replay time')
  // lane W5: the turning point marked over the scrubber
  const track = document.createElement('span')
  track.className = 'bm-track'
  const mark = document.createElement('i')
  mark.className = 'bm-mark'
  mark.title = 'The turning point'
  track.append(scrub, mark)
  const phase = document.createElement('span')
  phase.className = 'bm-phase'
  bar.append(prev, play, speed, track, skip, next, close)
  // n4b: the sides, by colour
  const sides = document.createElement('div')
  sides.className = 'bm-sides'
  const note = document.createElement('div')
  note.className = 'bm-note'
  note.textContent = 'A stylised field: one cell is some 150 km on the globe. Figures as the chroniclers give them.'
  // n5: the terrain and weather legend, and what decided the day
  const legend = document.createElement('div')
  legend.className = 'bm-legend'
  root.append(title, sub, sides, canvas, legend, bar, phase, note) // (n4b: the side legend; n5: the ground and weather legend)
  deps.host.appendChild(root)
  const ctx = canvas.getContext('2d')
  const ground = document.createElement('canvas')
  ground.width = SIZE * GROUND_RES; ground.height = SIZE * GROUND_RES

  let battle = -1
  let tl: Timeline | null = null
  let t = 0, playing = false, si = 1, last = 0, raf = 0
  let inline = false, onDone: (() => void) | null = null, lingerTimer = 0
  // lane Y1: the scene being played, its cut of the day; whether the turning point has been seen
  let scene: BattleOpenOptions['scene'] | null = null, cut: Cut | null = null, revealed = true, onReveal: (() => void) | null = null
  let stills: number[] = []
  /** How far the ruler's fall has been told (0 not yet .. 1). */
  let fallen = 0
  /** A line of the replay from the seat's side: "the attackers" are our men or the enemy's. */
  const said = (text: string): string => {
    const h = deps.history()
    if (!scene || !h || !tl) return text
    const B = h.battles, usAtt = B.attacker[battle] === scene.us
    const foe = `the men of ${politiesOf(h)?.names[usAtt ? B.defender[battle] : B.attacker[battle]] ?? 'the enemy'}`
    const out = fromOurSide(text, usAtt, foe)
    return out.charAt(0).toUpperCase() + out.slice(1)
  }
  /** What names the winner, or a relief not yet on the field, shows once it has been seen on the field. */
  function reveal(): void {
    if (!tl) return
    root.classList.toggle('bm-relief-due', !!tl.turn && tl.turn.kind === 'joined' && !revealed && t < tl.turn.t - 2)
    if (revealed || !revealedAt(tl, t)) return
    revealed = true
    root.classList.remove('bm-veiled', 'bm-relief-due')
    const f = onReveal
    onReveal = null
    f?.()
  }
  const pose: BlockPose = { x: 0, y: 0, depth: 0, facing: 1, alive: 1 }
  const px = SIZE / (2 * SPAN)
  const toX = (x: number): number => SIZE / 2 + x * px
  const toY = (y: number): number => SIZE / 2 - y * px

  const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  let towns: { x: number; y: number; name: string }[] = []
  /** Lane W5: the close view: its centre (cells) and scale, fitted to the armies as they stand engaged. */
  let view = { x: CONTACT, y: 0, z: 2 }
  function fitView(tl: Timeline): void {
    let y0 = Infinity, y1 = -Infinity
    for (const b of tl.blocks) { y0 = Math.min(y0, b.y - b.half); y1 = Math.max(y1, b.y + b.half) }
    view = { x: CONTACT, y: (y0 + y1) / 2, z: Math.min(ZOOM_MAX, SPAN / (Math.max(0.75, (y1 - y0) / 2) + ZOOM_ROOM)) }
  }
  /** The camera at time t: the whole country while the armies deploy, closing in over the advance. */
  function camera(tl: Timeline, t: number): { x: number; y: number; z: number } {
    const adv = tl.phases[1]
    const k = still() ? 1 : Math.min(1, Math.max(0, (t - 0.8) / (adv.t1 - 0.8)))
    const e = k * k * (3 - 2 * k)
    const p = pivotOf(tl).t, u = (t - p) / 1.2
    const punch = !still() && u > 0 && u < 1 ? 1 + 0.08 * Math.sin(Math.PI * u) : 1
    return { x: view.x * e, y: view.y * e, z: (1 + (view.z - 1) * e) * punch }
  }

  /** Lane W5: what stands on the field itself, from the battle's terrain flags: trees about a wood, reeds and pools in a marsh, the strand, grass on open ground. */
  function drawField(g: CanvasRenderingContext2D, tl: Timeline, fl: number, land: (x: number, y: number) => boolean): void {
    const b = tl.battle
    const at = (i: number, k: number): [number, number] => [0.1 + 1.25 * jitter(b + k, 2 * i), 1.35 * jitter(b + k, 2 * i + 1)]
    /** (off the ground the lines fight over) */
    const clear = (x: number, y: number) => land(x, y) && (Math.abs(x - 0.1) > 0.48 || Math.abs(y) > 0.95)
    if (fl & BattleFlag.Wood) {
      for (let i = 0; i < 150; i++) {
        const [x, y] = at(i, 300)
        if (!clear(x, y)) continue
        const r = px * (0.035 + 0.012 * jitter(i, b))
        g.fillStyle = 'rgba(8,24,12,0.45)'; g.beginPath(); g.ellipse(toX(x) + r * 0.5, toY(y) + r * 0.9, r, r * 0.45, 0, 0, 2 * Math.PI); g.fill()
        g.fillStyle = i % 3 ? '#1f4a26' : '#2b5d2e'; g.beginPath(); g.arc(toX(x), toY(y), r, 0, 2 * Math.PI); g.fill()
        g.fillStyle = 'rgba(150,190,110,0.35)'; g.beginPath(); g.arc(toX(x) - r * 0.3, toY(y) - r * 0.3, r * 0.45, 0, 2 * Math.PI); g.fill()
      }
    } else if (!tl.naval) {
      g.strokeStyle = 'rgba(245,240,200,0.22)'; g.lineWidth = 0.6
      for (let i = 0; i < 130; i++) { const [x, y] = at(i, 500), X = toX(x), Y = toY(y); if (!land(x, y)) continue; g.beginPath(); g.moveTo(X - 1.4, Y - 2); g.lineTo(X, Y); g.lineTo(X + 1.4, Y - 2); g.stroke() }
    }
    if (fl & BattleFlag.Marsh) {
      for (let i = 0; i < 34; i++) {
        const [x, y] = at(i, 700), X = toX(x), Y = toY(y)
        if (!land(x, y)) continue
        g.fillStyle = 'rgba(70,110,120,0.75)'; g.beginPath(); g.ellipse(X, Y, px * 0.075, px * 0.03, 0, 0, 2 * Math.PI); g.fill()
        g.strokeStyle = '#b9b46a'; g.lineWidth = 0.7
        for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(X + k * 1.6, Y); g.lineTo(X + k * 2.4, Y - px * 0.06); g.stroke() }
      }
    }
    if (fl & BattleFlag.Coast) {
      // the strand behind the attackers' line
      g.fillStyle = 'rgba(226,206,150,0.55)'; g.beginPath(); g.ellipse(toX(-1.05), toY(0), px * 0.32, px * 1.3, 0, 0, 2 * Math.PI); g.fill()
      g.strokeStyle = 'rgba(240,248,255,0.8)'; g.lineWidth = 1
      for (let i = 0; i < 3; i++) { g.beginPath(); for (let k = -12; k <= 12; k++) { const X = toX(-1.2 - 0.09 * i + 0.025 * Math.sin(k * 1.3 + i)), Y = toY(k * 0.1); if (k === -12) g.moveTo(X, Y); else g.lineTo(X, Y) } g.stroke() }
    }
    if (tl.weather === BattleWeather.Snow) { g.fillStyle = 'rgba(240,245,252,0.5)'; g.fillRect(0, 0, SIZE, SIZE) }
  }

  function drawGround(h: History, w: World, tl: Timeline, year: number): void {
    const g = ground.getContext('2d')
    if (!g) return
    g.setTransform(GROUND_RES, 0, 0, GROUND_RES, 0, 0)
    g.fillStyle = '#1d3a55'
    g.fillRect(0, 0, SIZE, SIZE)
    const P = w.grid.positions
    const { neighborOffsets: off, neighbors: nb } = w.grid
    const site = h.battles.site[tl.battle]
    // the cells within 3 hops
    const seen = new Set<number>([site])
    let ring = [site]
    for (let k = 0; k < 4; k++) { const nx: number[] = []; for (const c of ring) for (let q = off[c]; q < off[c + 1]; q++) { const j = nb[q]; if (!seen.has(j)) { seen.add(j); nx.push(j) } } ring = nx }
    const loc = (c: number): [number, number] => {
      const dx = P[3 * c] - tl.origin[0], dy = P[3 * c + 1] - tl.origin[1], dz = P[3 * c + 2] - tl.origin[2]
      return [(dx * tl.ex[0] + dy * tl.ex[1] + dz * tl.ex[2]) / tl.cell, (dx * tl.ey[0] + dy * tl.ey[1] + dz * tl.ey[2]) / tl.cell]
    }
    const col = new Uint8Array(3)
    const cells = [...seen]
    for (const c of cells) {
      const [x, y] = loc(c)
      if (w.elevation[c] < 0) g.fillStyle = '#244a6b'
      else { terrainColor(w, c, col, 0, 255); const shade = 1 - 0.25 * Math.min(1, Math.max(0, w.elevation[c])); g.fillStyle = `rgb(${col[0] * shade | 0}, ${col[1] * shade | 0}, ${col[2] * shade | 0})` }
      g.beginPath(); g.arc(toX(x), toY(y), px * 0.62, 0, 2 * Math.PI); g.fill()
    }
    // n5 terrain cues: the shore's surf, woods, high ground (cells above their neighbours' mean), the mud of a wet field
    const B = h.battles, b = tl.battle, fl = B.flags[b]
    const isLand = (c: number) => w.elevation[c] >= 0
    for (const c of cells) {
      const [x, y] = loc(c)
      const cx = toX(x), cy = toY(y)
      if (!isLand(c)) {
        let shore = false
        for (let q = off[c]; q < off[c + 1]; q++) if (isLand(nb[q])) shore = true
        if (shore) { g.strokeStyle = 'rgba(230,240,250,0.35)'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.arc(cx, cy, px * 0.5, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]) }
        continue
      }
      const bm = w.biome[c]
      if (bm === Biome.TemperateForest || bm === Biome.Taiga || bm === Biome.Rainforest) {
        g.fillStyle = bm === Biome.Taiga ? 'rgba(20,52,38,0.85)' : 'rgba(26,66,30,0.8)'
        for (let i = 0; i < 4; i++) {
          const tx = cx + 0.3 * px * jitter(c, 2 * i), ty = cy + 0.3 * px * jitter(c, 2 * i + 1), r = px * 0.07
          g.beginPath(); g.moveTo(tx, ty - 2 * r); g.lineTo(tx + r, ty + r); g.lineTo(tx - r, ty + r); g.closePath(); g.fill()
        }
      }
      let m = 0, k = 0
      for (let q = off[c]; q < off[c + 1]; q++) { m += Math.max(0, w.elevation[nb[q]]); k++ }
      const rise = k > 0 ? w.elevation[c] - m / k : 0
      if (rise > 0.015 || bm === Biome.Mountain) {
        g.strokeStyle = 'rgba(60,40,20,0.55)'; g.lineWidth = 1.2
        for (let i = 0; i < 2; i++) { const hx = cx + (i - 0.5) * px * 0.28, hy = cy - px * 0.12; g.beginPath(); g.moveTo(hx - px * 0.1, hy + px * 0.08); g.lineTo(hx, hy - px * 0.06); g.lineTo(hx + px * 0.1, hy + px * 0.08); g.stroke() }
      }
    }
    if (tl.mud) {
      // n4c (play-test 2: drawn faintly): a dark churned field, standing water and ruts across the line of advance
      g.fillStyle = 'rgba(74,50,26,0.55)'
      g.beginPath(); g.ellipse(SIZE / 2, SIZE / 2, px * 1.2, px * 1.4, 0, 0, 2 * Math.PI); g.fill()
      g.strokeStyle = 'rgba(40,26,12,0.6)'; g.lineWidth = 2
      for (let i = 0; i < 7; i++) { const yy = SIZE / 2 + px * 1.1 * jitter(b, 80 + i); g.beginPath(); g.moveTo(SIZE / 2 - px * 0.9, yy); g.quadraticCurveTo(SIZE / 2, yy + px * 0.08 * jitter(b, 90 + i), SIZE / 2 + px * 0.9, yy + px * 0.05); g.stroke() }
      g.fillStyle = 'rgba(140,165,190,0.7)'
      for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(SIZE / 2 + px * 0.9 * jitter(b, 40 + i), SIZE / 2 + px * 1.15 * jitter(b, 60 + i), px * 0.11, px * 0.045, 0, 0, 2 * Math.PI); g.fill() }
      g.fillStyle = '#f1e6d2'; g.font = 'italic 11px system-ui, sans-serif'; g.textAlign = 'center'
      g.strokeStyle = 'rgba(20,14,8,0.85)'; g.lineWidth = 3
      g.font = 'italic 6px system-ui, sans-serif'; g.lineWidth = 1.5; g.strokeText('mud', toX(-0.5), toY(-0.75)); g.fillText('mud', toX(-0.5), toY(-0.75)) // (small: the view closes in on it)
    }
    // rivers (pale ice when frozen)
    g.strokeStyle = tl.frozen ? '#d9eef8' : '#5d9fd0'
    for (const c of cells) {
      if (w.elevation[c] < 0 || w.flow[c] < RIVER_FLOW_THRESHOLD) continue
      const to = w.riverTo[c]
      if (to < 0) continue
      const [x0, y0] = loc(c), [x1, y1] = loc(to)
      g.lineWidth = Math.min(5, 1 + Math.sqrt(w.flow[c] / RIVER_FLOW_THRESHOLD))
      g.beginPath(); g.moveTo(toX(x0), toY(y0)); g.lineTo(toX(x1), toY(y1)); g.stroke()
    }
    const local = cells.map((c) => [c, ...loc(c)] as const)
    drawField(g, tl, fl, (x, y) => { let best = -1, bd = Infinity; for (const [c, cx, cy] of local) { const q = (cx - x) ** 2 + (cy - y) ** 2; if (q < bd) { bd = q; best = c } } return best >= 0 && isLand(best) })
    // the ground the defenders stood on: a hill or a pass under their line, the ford across the attack axis
    if (fl & (BattleFlag.Hill | BattleFlag.Pass)) {
      g.fillStyle = 'rgba(120,90,50,0.35)'
      for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(toX(0.5), toY(0), px * (0.42 - 0.09 * i), px * (1.15 - 0.2 * i), 0, 0, 2 * Math.PI); g.fill(); g.strokeStyle = 'rgba(70,45,20,0.45)'; g.lineWidth = 0.8; g.stroke() } // (lane W5: rising ground, in contours)
      g.strokeStyle = 'rgba(70,45,20,0.6)'; g.lineWidth = 1
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(toX(0.2), toY(i * 0.25)); g.lineTo(toX(0.3), toY(i * 0.25)); g.stroke() }
    }
    if (fl & BattleFlag.Ford) {
      // n4c (play-test 2: drawn faintly): a broad river with its banks, the shallows of the ford across the line of advance
      const river = () => { g.beginPath(); g.moveTo(toX(0.05), toY(-1.6)); g.bezierCurveTo(toX(0.18), toY(-0.5), toX(-0.08), toY(0.5), toX(0.05), toY(1.6)) }
      g.lineCap = 'round'
      g.strokeStyle = 'rgba(30,45,60,0.8)'; g.lineWidth = Math.max(10, px * 0.26); river(); g.stroke()
      g.strokeStyle = tl.frozen ? 'rgba(235,248,255,0.98)' : 'rgba(80,150,215,1)'; g.lineWidth = Math.max(7, px * 0.2); river(); g.stroke()
      // the shallows: pale stones across the crossing
      g.fillStyle = tl.frozen ? 'rgba(200,220,235,0.9)' : 'rgba(225,215,180,0.9)'
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(toX(0.06 + 0.035 * i), toY(0.05 * i), px * 0.035, px * 0.025, 0, 0, 2 * Math.PI); g.fill() }
      g.lineCap = 'butt'
      g.font = 'italic bold 12px system-ui, sans-serif'; g.textAlign = 'center'
      const lab = tl.frozen ? 'the river, frozen' : 'the ford'
      g.strokeStyle = 'rgba(10,20,30,0.9)'; g.lineWidth = 3; g.strokeText(lab, toX(0.05), toY(-1.7))
      g.fillStyle = '#eaf4fb'; g.fillText(lab, toX(0.05), toY(-1.7))
    }
    if (tl.siege) {
      // the walls: a crenellated ring at the defenders' line
      g.strokeStyle = '#d8cbb0'; g.lineWidth = 4
      g.beginPath(); g.arc(toX(0.9), toY(0), px * 0.62, Math.PI * 0.62, Math.PI * 1.38); g.stroke()
      g.fillStyle = '#d8cbb0'
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.62 + 0.76 * i / 8); g.fillRect(toX(0.9) + Math.cos(a) * px * 0.62 - 3, toY(0) + Math.sin(a) * px * 0.62 - 3, 6, 6) }
    }
    // towns of that year (the names are drawn over the field per frame, at one size whatever the view)
    towns = []
    for (let id = 0; id < h.settlements.length; id++) {
      const st = h.settlements[id]
      if (!seen.has(st.cell) || st.foundedYear > year || (st.abandonedYear >= 0 && st.abandonedYear <= year)) continue
      const [x, y] = tl.siege && id === B.target[b] ? [0.95, 0] : loc(st.cell) // (lane W5: a besieged town stands behind its walls)
      towns.push({ x, y, name: townAt(h, id, year) }) // n4c: the name as said that year (the chronicle's)
    }
  }

  /** n5: the day's weather over the field (rain streaks, snow, a fog veil that thins as the lines meet, heat shimmer). */
  function drawWeather(tl: Timeline, t: number, kind: string): void {
    if (!ctx) return
    const b = tl.battle
    switch (tl.weather) {
      case BattleWeather.Rain: {
        // n4c (play-test 2: faint): a grey pall and dense, long streaks
        ctx.fillStyle = 'rgba(40,50,70,0.22)'; ctx.fillRect(0, 0, SIZE, SIZE)
        ctx.strokeStyle = 'rgba(205,220,245,0.8)'; ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let i = 0; i < 170; i++) {
          const x0 = ((jitter(b, i) + 1) / 2) * (SIZE + 60) - 30, y0 = ((((jitter(i, b) + 1) / 2) * SIZE + t * 420 * (0.8 + 0.2 * jitter(i, 7))) % (SIZE + 30)) - 15
          ctx.moveTo(x0, y0); ctx.lineTo(x0 - 7, y0 + 19)
        }
        ctx.stroke()
        break
      }
      case BattleWeather.Snow: {
        ctx.fillStyle = 'rgba(245,248,255,0.85)'
        for (let i = 0; i < 110; i++) {
          const x0 = ((jitter(b, i) + 1) / 2) * SIZE + 8 * Math.sin(t * 1.3 + i), y0 = ((((jitter(i, b) + 1) / 2) * SIZE + t * 40 * (0.7 + 0.3 * jitter(i, 5))) % SIZE)
          ctx.beginPath(); ctx.arc(x0, y0, 1.2 + 0.8 * ((jitter(i, 11) + 1) / 2), 0, 2 * Math.PI); ctx.fill()
        }
        ctx.fillStyle = 'rgba(230,238,250,0.12)'; ctx.fillRect(0, 0, SIZE, SIZE)
        break
      }
      case BattleWeather.Fog: {
        // thick before the lines meet, thinner after
        const a = kind === 'deploy' || kind === 'advance' ? 0.6 : kind === 'clash' || kind === 'flank' ? 0.4 : 0.28
        const gr = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.08, SIZE / 2, SIZE / 2, SIZE * 0.7)
        gr.addColorStop(0, `rgba(222,226,230,${(a * 0.75).toFixed(3)})`); gr.addColorStop(1, `rgba(222,226,230,${Math.min(0.9, a + 0.2).toFixed(3)})`)
        ctx.fillStyle = gr; ctx.fillRect(0, 0, SIZE, SIZE)
        ctx.fillStyle = 'rgba(240,242,245,0.18)'
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(((jitter(b, 90 + i) + 1) / 2) * SIZE + 10 * Math.sin(t * 0.3 + i), ((jitter(90 + i, b) + 1) / 2) * SIZE, SIZE * 0.22, SIZE * 0.06, 0, 0, 2 * Math.PI); ctx.fill() }
        break
      }
      case BattleWeather.Heat: {
        ctx.fillStyle = 'rgba(255,170,70,0.12)'; ctx.fillRect(0, 0, SIZE, SIZE)
        ctx.strokeStyle = 'rgba(255,230,190,0.25)'; ctx.lineWidth = 1
        for (let i = 0; i < 7; i++) {
          const y0 = SIZE * (0.12 + 0.12 * i)
          ctx.beginPath()
          for (let x = 0; x <= SIZE; x += 12) { const y = y0 + 3 * Math.sin(x / 18 + t * 3 + i); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) }
          ctx.stroke()
        }
        break
      }
    }
    if (tl.winter && tl.weather !== BattleWeather.Snow) { ctx.fillStyle = 'rgba(210,225,245,0.12)'; ctx.fillRect(0, 0, SIZE, SIZE) }
  }

  function frame(): void {
    const h = deps.history()
    if (!ctx || !h || !tl) return
    const pd = politiesOf(h)
    const B = h.battles
    const [colA, colD] = sideColours(pd?.css[B.attacker[battle]], pd?.css[B.defender[battle]])
    const colJ = tl.turn && tl.turn.kind === 'joined' ? reliefColour(pd?.css[tl.turn.third], colA, colD) : colA // lane R5: the relief's colours; lane W5: told apart from both sides
    const ph = phaseAt(tl, t)
    const cam = camera(tl, t), z = cam.z
    const sx = (x: number): number => SIZE / 2 + (x - cam.x) * px * z
    const sy = (y: number): number => SIZE / 2 - (y - cam.y) * px * z
    ctx.setTransform(RES, 0, 0, RES, 0, 0)
    ctx.fillStyle = '#1d3a55'; ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.drawImage(ground, sx(-SPAN), sy(SPAN), SIZE * z, SIZE * z)
    const ui = Math.min(1.6, Math.max(1, SIZE / (canvas.clientWidth || SIZE))) // (lane W5: the text keeps its size on a phone's small field)
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'
    for (const w of towns) {
      const X = sx(w.x), Y = sy(w.y)
      ctx.fillStyle = '#f4ecd8'; ctx.strokeStyle = '#2a2116'; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.rect(X - 4, Y - 4, 8, 8); ctx.fill(); ctx.stroke()
    }
    const [a, d] = sidesAt(h, tl, t), left = reliefAt(tl, t)
    // lane W5: the fallen, along the line where they met
    if (!tl.naval) {
      const reach = Math.max(0.2, ...tl.blocks.filter((q) => !q.group).map((q) => Math.abs(q.y)))
      for (const [side, lost] of [[0, 1 - a], [1, 1 - d]] as const) {
        ctx.strokeStyle = side === 0 ? colA : colD
        const n = Math.round(90 * lost)
        for (let i = 0; i < n; i++) {
          const X = sx(CONTACT + (side === 0 ? -0.07 : 0.07) + 0.12 * jitter(battle + side, 900 + i)), Y = sy(reach * jitter(battle + side, 1100 + i))
          ctx.lineWidth = 3.6; const c: string = side === 0 ? colA : colD; ctx.strokeStyle = 'rgba(0,0,0,0.6)'
          ctx.beginPath(); ctx.moveTo(X - 4, Y - 2.5); ctx.lineTo(X + 4, Y + 2.5); ctx.stroke()
          ctx.strokeStyle = c; ctx.lineWidth = 1.6; ctx.stroke()
        }
      }
    }
    // dust in the clash
    if (ph.kind === 'clash' || ph.kind === 'flank') {
      const R = px * z * 0.8, X = sx(CONTACT), Y = sy(0)
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R)
      gr.addColorStop(0, 'rgba(230,215,180,0.4)'); gr.addColorStop(1, 'rgba(230,215,180,0)')
      ctx.save(); ctx.translate(X, Y); ctx.scale(0.5, 1.2); ctx.fillStyle = gr; ctx.fillRect(-R, -R, 2 * R, 2 * R); ctx.restore()
    }
    const fz = Math.sqrt(z)
    for (let i = 0; i < tl.blocks.length; i++) {
      const bl = tl.blocks[i]
      blockAt(h, tl, i, t, pose)
      if (pose.hidden) continue
      const cx = sx(pose.x), cy = sy(pose.y)
      const w = Math.max(FIG_MIN_W * fz, FIG_DEPTH * pose.depth * px * fz), hgt = Math.max(FIG_MIN_H, 2 * bl.half * px * z * (0.4 + 0.6 * pose.alive))
      const cs = pose.colour ?? bl.side
      ctx.fillStyle = cs === 0 ? colA : cs === 1 ? colD : colJ
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 1.2
      if (tl.naval) { ctx.beginPath(); ctx.ellipse(cx, cy, hgt / 3, w, 0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke() }
      else {
        ctx.fillRect(cx - w / 2, cy - hgt / 2, w, hgt)
        if (cs === 2) hatch(ctx, cx - w / 2, cy - hgt / 2, w, hgt) // lane W5: never by colour alone
        ctx.strokeRect(cx - w / 2, cy - hgt / 2, w, hgt)
      }
      // the facing: a tick on the front edge
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillRect(cx + (pose.facing > 0 ? w / 2 - 3 : -w / 2), cy - hgt / 2, 3, hgt)
    }
    drawWeather(tl, t, ph.kind)
    ctx.font = `${Math.round(12 * ui)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'
    for (const w of towns) { // (over the blocks and the weather: the town fought for is often under the lines)
      const X = sx(w.x), Y = sy(w.y) - 8
      ctx.strokeStyle = 'rgba(20,16,10,0.85)'; ctx.lineWidth = 3; ctx.strokeText(w.name, X, Y)
      ctx.fillStyle = '#fbf6ea'; ctx.fillText(w.name, X, Y)
    }
    // the advance arrow
    if (ph.kind === 'advance' || ph.kind === 'deploy') {
      ctx.strokeStyle = colA; ctx.lineWidth = 3
      ctx.beginPath(); ctx.moveTo(sx(-0.75), sy(0)); ctx.lineTo(sx(-0.5), sy(0)); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(sx(-0.4), sy(0)); ctx.lineTo(sx(-0.5), sy(0.07)); ctx.lineTo(sx(-0.5), sy(-0.07)); ctx.closePath(); ctx.fillStyle = colA; ctx.fill()
    }
    // lane W5: a moment of the day: the field darkens about it, a ring marks the place, its line stands over the field
    const mo = fallen > 0 ? null : momentAt(tl, t)
    if (mo) {
      const u = (t - mo.t) / MOMENT_S, fade = Math.min(1, u * 8, (1 - u) * 5)
      const X = sx(mo.x), Y = sy(mo.y)
      if (mo.pivot) {
        const gr = ctx.createRadialGradient(X, Y, SIZE * 0.16, X, Y, SIZE * 0.6)
        gr.addColorStop(0, 'rgba(8,6,10,0)'); gr.addColorStop(1, `rgba(8,6,10,${(0.62 * fade).toFixed(3)})`)
        ctx.fillStyle = gr; ctx.fillRect(0, 0, SIZE, SIZE)
      }
      const rr = still() ? 46 : 26 + 60 * Math.min(1, u * 1.6)
      ctx.strokeStyle = `rgba(255,236,190,${(fade * (still() ? 0.9 : Math.max(0, 1 - u * 1.4))).toFixed(3)})`; ctx.lineWidth = mo.pivot ? 4 : 2.5
      ctx.beginPath(); ctx.arc(X, Y, rr, 0, 2 * Math.PI); ctx.stroke()
      const hh = (mo.pivot ? 56 : 38) * ui, top = SIZE - hh - 18
      ctx.globalAlpha = fade
      ctx.fillStyle = 'rgba(14,12,18,0.86)'; ctx.fillRect(0, top, SIZE, hh)
      ctx.fillStyle = mo.pivot ? '#ffcf87' : 'rgba(255,255,255,0.35)'; ctx.fillRect(0, top, SIZE, 2)
      if (mo.pivot) { ctx.font = `600 ${Math.round(12 * ui)}px system-ui, sans-serif`; ctx.fillStyle = '#ffcf87'; ctx.fillText('The turning point', SIZE / 2, top + 18 * ui) }
      let fs = Math.round(19 * ui)
      const told = said(mo.text)
      do ctx.font = `600 ${fs}px system-ui, sans-serif`; while (ctx.measureText(told).width > SIZE - 24 && --fs > 12)
      ctx.fillStyle = '#fff6e4'; ctx.fillText(told, SIZE / 2, top + (mo.pivot ? 43 : 26) * ui)
      ctx.globalAlpha = 1
    }
    // lane Y1: the ruler's standard over the middle of his line, until it goes down
    if (scene?.fall) {
      const f = scene.fall, side = (B.attacker[battle] === scene.us) === f.ours ? 0 : 1
      const own = tl.blocks.map((q, i) => [q, i] as const).filter(([q]) => q.side === side && !q.group)
      const mid = own[own.length >> 1]
      if (mid) {
        blockAt(h, tl, mid[1], t, pose)
        const X = sx(pose.x), Y = sy(pose.y), up = still() ? (fallen > 0 ? 0 : 1) : 1 - Math.min(1, fallen * 3), H = 46 * ui
        ctx.save()
        ctx.translate(X, Y); ctx.rotate((side === 0 ? -1 : 1) * (1 - up) * 1.45)
        ctx.strokeStyle = '#1a130a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -H); ctx.stroke()
        ctx.strokeStyle = '#f0d79a'; ctx.lineWidth = 2; ctx.stroke()
        const d = side === 0 ? -1 : 1
        ctx.fillStyle = side === 0 ? colA : colD
        ctx.beginPath(); ctx.moveTo(0, -H); ctx.lineTo(d * 26 * ui, -H + 7 * ui); ctx.lineTo(0, -H + 15 * ui); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = '#f0d79a'; ctx.lineWidth = 1.5; ctx.stroke()
        ctx.restore()
        if (up > 0.5) {
          ctx.font = `600 ${Math.round(12 * ui)}px system-ui, sans-serif`
          ctx.strokeStyle = 'rgba(20,16,10,0.9)'; ctx.lineWidth = 3; ctx.strokeText(f.name, X, Y - H - 6)
          ctx.fillStyle = '#ffe9b8'; ctx.fillText(f.name, X, Y - H - 6)
        }
      }
      if (fallen > 0) {
        const k = still() ? 1 : Math.min(1, fallen * 4), hh = 56 * ui, top = SIZE - hh - 18
        ctx.fillStyle = `rgba(8,6,10,${(0.55 * k).toFixed(3)})`; ctx.fillRect(0, 0, SIZE, SIZE)
        ctx.globalAlpha = k
        ctx.fillStyle = 'rgba(14,12,18,0.92)'; ctx.fillRect(0, top, SIZE, hh)
        ctx.fillStyle = '#e2806a'; ctx.fillRect(0, top, SIZE, 2)
        let fs = Math.round(22 * ui)
        do ctx.font = `700 ${fs}px system-ui, sans-serif`; while (ctx.measureText(f.line).width > SIZE - 24 && --fs > 12)
        ctx.fillStyle = '#fff6e4'; ctx.fillText(f.line, SIZE / 2, top + hh / 2 + fs * 0.35)
        ctx.globalAlpha = 1
      }
    }
    // lane W5: the men standing on each side, as one bar (the relief's hatched, beside the side it came to)
    {
      const jm = left === null ? 0 : (B.menJ?.[battle] ?? 0) * left, am = B.menA[battle] * a, dm = B.menD[battle] * d
      const k = (SIZE - 16) / Math.max(1, am + dm + jm)
      const segs: [number, string, boolean][] = [[am, colA, false], [dm, colD, false]]
      if (jm > 0) segs.splice(1, 0, [jm, colJ, true])
      ctx.fillStyle = 'rgba(10,10,14,0.75)'; ctx.fillRect(6, 6, SIZE - 12, 14)
      let X = 8
      for (const [m, c, hat] of segs) { const w = m * k; ctx.fillStyle = c; ctx.fillRect(X, 8, w, 10); if (hat) hatch(ctx, X, 8, w, 10); X += w; ctx.fillStyle = 'rgba(10,10,14,0.9)'; if (X < SIZE - 9) ctx.fillRect(X - 1, 8, 2, 10) }
    }
    const label: Record<string, string> = { deploy: tl.weather === BattleWeather.Fog ? 'The armies grope through the fog' : 'The armies deploy', advance: tl.ford ? (tl.frozen ? 'The attackers cross the ice' : 'The attackers force the crossing') : tl.siege ? 'The assault on the walls' : tl.mud ? 'The attackers slog through the mud' : 'The attackers advance', clash: 'The lines clash', flank: 'A flank is turned', break: (tl.winner === 0 ? 'The defenders' : 'The attackers') + ' break', rout: 'The rout', end: tl.winner === 0 ? 'The attackers hold the field' : 'The defenders hold the field' }
    let lab = label[ph.kind]
    const tr = tl.turn
    if (tr && (ph.kind === 'clash' || ph.kind === 'flank') && t >= tr.t - 2 && t < tr.t + 2.5) lab = tr.kind === 'joined' ? (t < tr.t ? `A relief comes up beside ${tr.side === 0 ? 'the attackers' : 'the defenders'}` : 'The relief falls on the enemy') : (t < tr.t ? 'The lines clash' : `A wing of ${tr.side === 0 ? 'the defenders' : 'the attackers'} goes over`) // lane R5
    // lane W5: the relief is counted beside the side it came to
    const jw = left === null ? '' : ` and ${standingWords(B.menJ?.[battle] ?? 0, left)} of the relief`
    phase.textContent = `${said(lab)} · ${standingWords(B.menA[battle], a)}${tr?.side === 0 ? jw : ''} against ${standingWords(B.menD[battle], d)}${tr?.side === 1 ? jw : ''} still standing`
    scrub.value = String(Math.round((t / tl.seconds) * 1000))
    reveal()
  }

  /** Lane W5: a light diagonal hatch over a rectangle: the relief's mark beside its colour. */
  function hatch(c: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number): void {
    if (w <= 0) return
    c.save(); c.beginPath(); c.rect(x, y, w, hh); c.clip()
    for (const [col, lw] of [['rgba(0,0,0,0.75)', 2]] as const) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let k = -hh; k < w; k += 7) { c.moveTo(x + k, y + hh); c.lineTo(x + k + hh, y) } c.stroke() }
    c.restore()
  }

  function tick(now: number): void {
    raf = 0
    if (!playing || !tl) return
    const fps = deps.fps ? deps.fps() : 30
    if (now - last >= 1000 / fps - 1) {
      const dt = last > 0 ? Math.min(cut ? 1 : 0.25, (now - last) / 1000) : 0
      last = now
      t += dt * (cut ? cut.rate(t) : SPEEDS[si] * (still() ? 1 : rateAt(tl, t))) // (lane W5: the turning point plays slowly)
      if (cut && t >= cut.to) { // lane Y1: the scene's minutes are over; who fell is told on the field, and its result follows
        t = cut.to
        if (scene?.fall?.line && fallen < 1) fallen = Math.min(1, fallen + dt / FALL_S)
        else playing = false
        frame()
        if (playing) raf = requestAnimationFrame(tick)
        else scene?.onEnd()
        return
      }
      if (t >= tl.seconds) {
        t = tl.seconds; playing = false; play.textContent = '▶'
        if (inline) lingerTimer = window.setTimeout(() => api.close(), INLINE_LINGER_MS)
      }
      frame()
    }
    if (playing) raf = requestAnimationFrame(tick)
  }
  function setPlaying(on: boolean): void {
    playing = on
    play.textContent = on ? '❚❚' : '▶'
    if (on && tl && t >= tl.seconds) t = 0
    last = 0
    if (on && !raf) raf = requestAnimationFrame(tick)
  }

  function neighbour(dir: number): void {
    const h = deps.history()
    const bd = battlesOf(h)
    if (!h || !bd || battle < 0) return
    const rows = bd.byWar.get(h.battles.war[battle]) ?? []
    const i = rows.indexOf(battle) + dir
    if (i >= 0 && i < rows.length) api.open(rows[i])
  }

  play.addEventListener('click', () => { window.clearTimeout(lingerTimer); setPlaying(!playing) })
  speed.addEventListener('click', () => { si = (si + 1) % SPEEDS.length; speed.textContent = `${SPEEDS[si]}×` })
  prev.addEventListener('click', () => neighbour(-1))
  next.addEventListener('click', () => neighbour(1))
  close.addEventListener('click', () => api.close())
  // n4b: past the long clash to the break (or, from there on, to the end)
  skip.addEventListener('click', () => {
    if (!tl) return
    window.clearTimeout(lingerTimer)
    const brk = tl.phases.find((p) => p.kind === 'break')
    t = brk && t < brk.t0 - 0.6 ? brk.t0 - 0.5 : tl.seconds
    if (t >= tl.seconds) { t = tl.seconds; frame(); if (playing) setPlaying(false); if (inline) lingerTimer = window.setTimeout(() => api.close(), INLINE_LINGER_MS) }
    else { frame(); if (!playing) setPlaying(true) }
  })
  scrub.addEventListener('input', () => { if (!tl) return; t = (Number(scrub.value) / 1000) * tl.seconds; frame() })
  addShortcut({ keys: ['Escape'], label: 'Esc', description: 'Close the battle replay', group: 'Panels', first: true, run: () => { if (battle < 0 || scene) return false; api.close(); return true } })

  const finish = () => {
    window.clearTimeout(lingerTimer)
    for (const x of stills) window.clearTimeout(x)
    stills = []
    onReveal = null
    if (scene) { scene = null; cut = null; root.classList.remove('bm-scene'); deps.host.appendChild(root) }
    lingerTimer = 0
    const done = onDone
    onDone = null
    done?.()
  }
  const api: BattleMap = {
    open(b: number, opts?: BattleOpenOptions) {
      const h = deps.history(), w = deps.world()
      if (!h || !w || b < 0 || b >= h.battles.count) return
      finish()
      inline = opts?.inline ?? false
      onDone = opts?.onDone ?? null
      root.classList.toggle('bm-inline', inline)
      battle = b
      tl = buildTimeline(h, w, b)
      const year = h.battles.year[b]
      onReveal = opts?.onReveal ?? null
      revealed = false
      root.classList.add('bm-veiled')
      scene = opts?.scene ?? null
      cut = scene ? decisiveCut(tl) : null
      if (scene) { root.classList.add('bm-scene'); scene.host.appendChild(root) } else deps.setYear?.(year)
      fitView(tl)
      drawGround(h, w, tl, year)
      mark.style.left = `${(100 * pivotOf(tl).t / tl.seconds).toFixed(1)}%`
      const B = h.battles
      const pd = politiesOf(h)
      title.textContent = `${battleTitle(h, b)}, ${year}`
      const nameOf = (p: number): string => pd?.names[p] ?? 'the enemy'
      sub.textContent = B.kind[b] === BattleKind.Naval
        ? `Some ${roundMen(B.menA[b])} ships of ${nameOf(B.attacker[b])} against ${roundMen(B.menD[b])} of ${nameOf(B.defender[b])}`
        : `Some ${roundMen(B.menA[b])} of ${nameOf(B.attacker[b])} against perhaps ${roundMen(B.menD[b])} of ${nameOf(B.defender[b])}`
      const rel = battleTurn(h, b)
      if (rel && rel.kind === 'joined') { // lane W5; lane Y1: said once it is on the field
        const e = document.createElement('span')
        e.className = 'bm-of-relief'
        e.textContent = `; ${reliefName(h, b)}, some ${roundMen(rel.men)}, beside ${rel.toDef ? 'the defenders' : 'the attackers'}`
        sub.appendChild(e)
      }
      // n4b: the side legend (attackers first), in the colours the figures are drawn in
      sides.replaceChildren()
      const cols = sideColours(pd?.css[B.attacker[b]], pd?.css[B.defender[b]])
      for (const [p, role, col, cmd] of [[B.attacker[b], 'attacking', cols[0], B.cmdA[b]], [B.defender[b], 'defending', cols[1], B.cmdD[b]]] as const) {
        const chip = document.createElement('span')
        chip.className = 'bm-side'
        const sw = document.createElement('i')
        sw.style.background = col
        const led = captainsLine(h, b) ? captainWords(h, cmd) : '' // lane W5: the captains, where a temperament is on record
        chip.append(sw, `${nameOf(p)} (${role}${led ? `, under ${led}` : ''})`)
        sides.appendChild(chip)
      }
      if (tl.turn && tl.turn.kind === 'joined' && tl.turn.third >= 0) { // lane R5: the relief, in its own colours
        const chip = document.createElement('span')
        chip.className = 'bm-side bm-of-relief'
        const sw = document.createElement('i')
        sw.className = 'bm-hatch'
        sw.style.backgroundColor = reliefColour(pd?.css[tl.turn.third], cols[0], cols[1])
        chip.append(sw, `${nameOf(tl.turn.third)} (relief)`)
        sides.appendChild(chip)
      }
      // n5: the legend: ground, weather, what decided it
      legend.replaceChildren()
      const chip = (k: string, v: string, cls: string) => { const e = document.createElement('span'); e.className = `bm-chip ${cls}`; const s = document.createElement('b'); s.textContent = k; e.append(s, ' ' + v); (cls === 'bm-chip-ground' || cls === 'bm-chip-weather' ? legend : verdict).appendChild(e) }
      // lane Y1: what decided the day keeps its room under the field, and is not to be read before the turning point
      const verdict = document.createElement('span')
      verdict.className = 'bm-verdict'
      if (B.kind[b] !== BattleKind.Naval) chip('Ground', groundOf(h, b), 'bm-chip-ground')
      const tlx = tl
      const wx = ['clear', 'rain', 'fog', 'snow', 'heat'][tlx.weather] ?? 'clear'
      chip('Weather', wx + (tlx.winter ? ', winter' : '') + (tlx.mud ? ', mud' : '') + (tlx.frozen ? ', the river frozen' : ''), 'bm-chip-weather')
      const temper = temperClauses(h, b)
      if (temper.length) chip('Captains', temper.join('; '), 'bm-chip-captains') // lane W5
      // n4c: ranked by their share of the odds, the numbers included (decidingRows)
      for (const [k, v] of decidingRows(h, b)) chip(k, v, k === 'Decided by' ? 'bm-chip-why' : k === 'Also' ? 'bm-chip-also' : 'bm-chip-con')
      legend.appendChild(verdict)
      root.classList.remove('hidden')
      t = cut ? cut.from : 0
      fallen = 0
      if (cut && still()) {
        // lane Y1, "reduce motion": the armies met, then the turning point, as stills
        const p = pivotOf(tl).t + 0.4
        setPlaying(false)
        frame()
        const met = STILLS_MS[0], turned = met + STILLS_MS[1], fall = scene?.fall?.line ? 1000 * FALL_S : 0
        stills = [window.setTimeout(() => { t = p; frame() }, met), window.setTimeout(() => scene?.onEnd(), turned + fall)]
        if (fall) stills.push(window.setTimeout(() => { if (cut) { t = cut.to; fallen = 1; frame() } }, turned))
        return
      }
      frame()
      setPlaying(true)
    },
    close() {
      battle = -1; tl = null
      setPlaying(false)
      root.classList.add('hidden')
      finish()
    },
    isOpen: () => battle >= 0,
    pick(year: number, sel: number) {
      const h = deps.history()
      const bd = battlesOf(h)
      if (!h || !bd) return -1
      const B = h.battles
      if (sel >= 0) {
        const rows = bd.byTarget.get(sel)
        if (rows) for (let i = rows.length - 1; i >= 0; i--) if (B.year[rows[i]] <= year) return rows[i]
      }
      for (let b = B.count - 1; b >= 0; b--) if (B.year[b] <= year) return b
      return -1
    },
  }
  return api
}
