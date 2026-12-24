// The story director in the app (experience-whatif-director-sagas §2.4–2.5): built by the history view, it scores the
// history's chronicle entries (drama.ts), plans the beats (plan.ts), runs "Follow the story" (director.ts) and the
// notices, and words captions from the existing saga scenes or the chronicle's own lines (one wording source).
// Off by default: Follow is the H key, the timeline's Follow button (a touch target on phones) or follow=1 in the
// address; notices come with Follow, or on their own from the View menu's "Story notices" toggle.
// onboarding (EVALUATION §4 Lane 4): Follow is on by default for a first visit (ui/onboard.ts decides initialOn); it
// opens on the people's heartland (the most populous place a century on) and goes back there through quiet stretches;
// the director fast-forwards those stretches (director.ts pacing); every flight brings its place into daylight (the
// planet turns under the fixed sun, so no beat is framed on the night side); the top battles of the run play their 2D
// replay inline as their year comes; the timeline shows the time left; a caption's Share links to the moment.

import * as THREE from 'three'
import { EventType, type History, type World } from '../../contract.ts'
import { surfaceRadius } from '../../render/globe.ts'
import type { CameraFly } from '../../render/cameraFly.ts'
import type { Chronicle } from '../chronicle.ts'
import { EntryKind, type HistoryIndex } from '../historyIndex.ts'
import type { LayerToggle } from '../overlay.ts'
import type { Timeline } from '../timeline.ts'
import { decadeOf, generateSaga, type SagaSubject } from '../sagas/index.ts'
import { Ctx } from '../sagas/facts.ts'
import { conversionScene, landfallScene, plagueScene, sackScene, SCENE_T, workScene, type Scene } from '../sagas/scenes.ts'
import { Voice } from '../sagas/voice.ts'
import { OMEN_T } from '../sagas/omens.ts'
import { addShortcut } from '../shortcuts.ts'
import { loadFlag, saveFlag } from '../panels.ts'
import { buildStaticDrama, createDramaCtx, DRAMA_CAT_NAMES, type StaticDrama } from './drama.ts'
import { beatKept, type StoryPlan } from './plan.ts'
import { createDirector, DIRECTOR, DirectorState, dwellSecondsAt, dwellSlowAt, type Director } from './director.ts'
import { SUN_DIRECTION, SunMode, sunState } from '../../render/sun.ts'
import { flat } from '../../render/mapProjection.ts'
import { battlesOf, battleWeight, townAt } from '../battlesData.ts'
import type { BattleOpenOptions } from '../battleMap.ts'
import { battleSummary, battleTitle, decidingShort, describeBattle } from '../battleFormat.ts'
import { contextChanged, registerContext } from '../contextPanel.ts'
import { createDramaStrip } from './dramaStrip.ts'
import { createStoryCard, type Caption, type CaptionMore, type StoryCard } from './storyCard.ts'
import { buildRealmStory, defaultRealm, EntryKindR, REALM_AUTO, REALM_PACE, type RealmStory } from './realmFollow.ts' // lane N4d: follow one realm
import { handoverLine, thenLine, turnCaption } from './realmTurns.ts' // lane W3
import { runTold } from './running.ts' // lane Y4
import { createRealmChip } from './realmChip.ts'
import { describeEvent } from '../format.ts'
import { withEventNames } from '../renamingData.ts'
import { promUnitOf } from './plan.ts'
import { castOf, moreOfWar, realmsOf, threadLine, warEndLine, warEndOwed, warOf, withWar, worldStoryPlan, type Told } from './threads.ts' // lane Z4
import { freeSeconds, GLANCE, glanceFor, type Glance, type GlanceKind } from './glance.ts' // lane Z4
import { capitalAt, politiesOf } from '../politiesData.ts'
import { buildPrologue, firstWar, PROLOGUE, prologueYear, type Prologue } from './prologue.ts' // lane Y4

export interface StoryViewDeps {
  /** The overlay root (the card and notices go in it). */
  host: HTMLElement
  canvas: HTMLCanvasElement
  camera: THREE.PerspectiveCamera
  planetGroup: THREE.Group
  fly: CameraFly
  timeline: Timeline
  chronicle: Chronicle
  /** Stops the globe's turn before a flight (historyView deps.onFly, without suspending the director). */
  stopSpin(): void
  cityEngaged(): boolean
  /** The register of the Sagas panel (legend or chronicle). */
  legend(): boolean
  openSaga(subject: SagaSubject): void
  /** causes: the caption's "Why?" opens the Why panel on the beat's event (absent: no button). */
  openWhy?(event: number): void
  addLayerToggle?(t: LayerToggle): HTMLInputElement
  setUrlParam(name: string, value: string | null): void
  requestRender(): void
  wake(): void
  /** Follow on when the first history shows (follow=1, or a first visit: ui/onboard.ts followByDefault). */
  initialOn: boolean
  /** battles: the 2D replay (inline: the director's own, closing by itself); whether one is open. */
  openBattle?(b: number, opts?: BattleOpenOptions): void
  battleOpen?(): boolean
  /** lane W6: whether the address starts playback (play=0: Follow opens on and paused); a link's year still being simulated. */
  initialPlay?: boolean
  holding?(): boolean
  /** The timeline's playback, paused by a replay, goes on after it (Follow still on). */
  play?(): void
  /** lane Y1: the throne's scenes are shown. */
  scenesOn?(): boolean
  /** Merge r6d: the replay under way has told (or stopped hiding) its winner. */
  unveiled?(): void
  /** n4c: quiet the map's moving layers (travellers, trade, expeditions) while a strip jump's caption shows (play-test 2: a busy map). */
  quiet?(on: boolean): void
  /** ui-additions 2: the right column, where the story's battle is the context panel while it is told (absent: none). */
  contextHost?: HTMLElement
  /** lane N4d: the realm followed changed (-1: the whole world): the chronicle's realm filter (its entries), the context
   * panel's realm card. */
  onRealm?(polity: number, entries: Int32Array | null, name: string, changed: boolean): void
  /** lane N4d: follow=realm:<id> from the address (null: none). */
  initialRealm?: number | null
  /** lane Y4: the history shown is the early part of a longer run still being simulated. */
  partial?(): boolean
  /** lane Y4: the year the run under way has reached. */
  simYear?(): number
  /** lane Y4: whether the world's story may open with its prologue (prologue=0 in the address: every year from 0). */
  prologue?: boolean
  /** lane Y4: lowers a phone's sheet to its grip. */
  lowerPanels?(): void
}

export interface StoryView {
  /** The history shown changed (or grew, `extend`). */
  commit(h: History | null, w: World | null, ix: HistoryIndex | null, extend: boolean): void
  /** n4b: a decision card's Show me flew away: following resumes once `stillOpen` says the card has closed. */
  resumeAfter(stillOpen: () => boolean): void
  /** Polities whose stories get the focus factor (the selection); rebuilds the plan when it changes. */
  setFocus(polities: readonly number[]): void
  /** A camera move the director did not make (a panel's fly-to, a pick): suspend following. */
  userMoved(): void
  tick(dt: number, year: number): void
  /** Merge r6d: the year of the battle whose replay still hides its winner (Infinity none): the chronicle waits before it. */
  readonly veiledYear: number
  /** lane Y1: a throne scene's flight to settlement `id` (into daylight), its place ringed and named until `stageEnd`; following waits. */
  stageFly(id: number, dist: number, seconds: number, year: number): void
  stagePulse(id: number): void
  stageEnd(): void
  readonly director: Director
  /** onboarding: whether Follow turns on when the history shows (the start page's play path sets it before Start). */
  setFollowOnShow(on: boolean): void
  /** lane Y4: whether h, the part of a run shown first, is about to open with a prologue that has no war to end on yet. */
  prologueDue(h: History): boolean
  /** lane Y4: the prologue plays, or ended less than OPENING_MS ago. */
  readonly opening: boolean
  /** The current plan and static scores (tests, perf=1 tools). */
  debug(): { plan: StoryPlan | null; drama: StaticDrama | null }
  /**
   * lane N4d: follow one realm (its own smaller events; the world's greatest as "meanwhile" notes), turning Follow on; null
   * follows the whole world again. Seated, Follow follows the seat's realm unless the player chose otherwise (the seat
   * lanes call this through historyView.followRealm).
   */
  followRealm(polity: number | null): void
  /** The realm followed (-1: the whole world). */
  readonly realm: number
}

/** One symbol per category for the notices. */
const CAT_ICON: readonly string[] = ['⚔', '♛', '♜', '✦', '☠', '⚓', '⌂', '✎', '⚖', '☁', '⚑', '☞']
/** Notices: at most one new per this many real seconds; one expires when its year is this far behind. */
const NOTICE_EVERY = 2
const NOTICE_EXPIRE_YEARS = 30
const NOTICE_TEXT_MAX = 110

/** onboarding: a place this lit or less (cos of the sun's angle from its zenith) is turned into the day before a beat. */
const DAY_MIN = 0.42
/** The camera ends this far east of the sun's meridian (radians): lit, with some relief from the low sun to its west. */
const DAY_OFFSET = THREE.MathUtils.degToRad(35)
/** The heartland shot: its distance, the years ahead it looks for the most populous place, and its least real interval (s). */
const HEART_DIST = 2.05
const HEART_AHEAD = 100
const HEART_EVERY = 20
/** Before this year the heartland shot frames the leading people's hearth (glowing, render/peopleWash.ts). */
const HEART_HEARTH_YEARS = 250
/** n4c: a caption goes once the year shown is this far from its own (lane R3, play-test 3: "1982" still up at 1988). */
const CAPTION_LAG_YEARS = DIRECTOR.captionLagYears
/** lane W6: the most real seconds one frame takes off a caption (a long stall, or a wake from sleep, does not eat it whole). */
const WALL_DT_MAX = 1.5
/** lane Z4: the notice of a look in a quiet stretch (glance.ts; plan notes are 0..), and the one after a story followed for a while. */
const LOOK_NOTICE = -7
const BACK_NOTICE = -8
/** lane Z4: "Follow <realm>" on a caption keeps to it this many years; a notice is gone to when this many seconds are free. */
const FOLLOW_YEARS = 150
const NOTE_LOOK_SECONDS = 3
/** The top battles of a run that play their replay inline while following. */
const TOP_BATTLES = 3

/** A caption as the story shows it: its year and its pin. */
type ShownCaption = Caption & { year: number; pinCell: number; pinLabel: string; event?: number }

/** lane Y1: the rows of a battle's summary that may show before its turning point. */
const UNVEILED: ReadonlySet<string> = new Set(['Battle', 'Attackers', 'Defenders', 'Ground'])

const tmp = new THREE.Vector3()
const tmp2 = new THREE.Vector3()
const ease3 = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function createStoryView(deps: StoryViewDeps): StoryView {
  let history: History | null = null
  let world: World | null = null
  let index: HistoryIndex | null = null
  let drama: StaticDrama | null = null
  let plan: StoryPlan | null = null
  let focusKey = ''
  let focus = new Set<number>()
  // lane N4d: the realm followed (its story replaces the world's while set), the world's own drama and plan
  let realm: RealmStory | null = null
  /** The realm asked for (-1 none); 'seat': the seat's realm while seated, unless the player chose (explicit). */
  let realmWanted = deps.initialRealm ?? -1
  let realmExplicit = realmWanted >= 0 || realmWanted === REALM_AUTO
  let worldDrama: StaticDrama | null = null
  /** The story the director's plan tells (-1 the world's, else the realm's polity). */
  let planStory = -1
  let worldPlan: StoryPlan | null = null
  /** The entry years of the story told (the realm's own entries, else the chronicle's). */
  const yearsOf = (): Float64Array | null => (realm ? realm.years : index ? index.notableYear : null)
  /** Entry `entry` of the story told, worded (a realm entry: its event's chronicle line when that is its own, else the event's line). */
  const describeEntry = (entry: number, year: number) => {
    if (!realm) return deps.chronicle.describe(entry, year)
    const k = realm.worldEntry[entry]
    const h = history!
    const rep = realm.drama.rep[entry]
    // (the chronicle's line when its entry is this event alone or the realm's own group (a succession, its risings, a
    // conversion): an entry that gathers the world's foundings or trade of a decade is worded from the event itself)
    const own = (kd: number) => kd === EntryKind.Single || kd === EntryKind.Rulers || kd === EntryKind.Faiths || kd === EntryKind.Revolts
    if (k >= 0 && index && (realm.kind[entry] === EntryKindR.Meanwhile || index.notableOffsets[k + 1] - index.notableOffsets[k] === 1 || own(index.notableKind[k]))) return deps.chronicle.describe(k, year)
    if (rep < 0) return null
    const e = h.events[rep]
    return { year: String(e.year), text: withEventNames(e.year, () => describeEvent(h, e)), target: e.settlement }
  }
  const reduceQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  const reducedMotion = () => reduceQuery?.matches ?? false

  // ---------- geometry ----------
  /** World-space position of cell `cell` on the surface into `out`. */
  const cellWorld = (cell: number, out: THREE.Vector3) => {
    const w = world!
    const P = w.grid.positions
    const r = surfaceRadius(w, cell)
    deps.planetGroup.updateWorldMatrix(true, false)
    return out.set(P[cell * 3] * r, P[cell * 3 + 1] * r, P[cell * 3 + 2] * r).applyMatrix4(deps.planetGroup.matrixWorld)
  }
  const validCell = (cell: number) => !!world && cell >= 0 && cell < world.grid.cellCount
  let flights = 0
  /** Daylight framing is possible: the globe (not the flat map) under a fixed sun (follow and full light it anyway). */
  const daylightFraming = () => flat.t === 0 && sunState.mode === SunMode.Fixed
  /** How lit the place at world point `p` is (cos of the sun's zenith angle there). */
  const lightAt = (p: THREE.Vector3) => p.dot(SUN_DIRECTION) / Math.max(1e-9, p.length())
  /** The planet's turn toward the day (eased with the flight): rotation.y from a to b over `len` seconds. */
  const turn = { active: false, a: 0, b: 0, t: 0, len: 1 }
  const flyTo = (cell: number, dist: number, seconds: number) => {
    if (!validCell(cell)) return
    flights++
    deps.stopSpin()
    cellWorld(cell, tmp)
    turn.active = false
    if (daylightFraming() && lightAt(tmp) < DAY_MIN) {
      // turn the planet about its axis so the place comes round to DAY_OFFSET east of the sun's meridian (its latitude
      // is kept); the camera flies to where it will be
      const az = Math.atan2(tmp.x, tmp.z)
      const sunAz = Math.atan2(SUN_DIRECTION.x, SUN_DIRECTION.z)
      const d = wrapPi(sunAz + DAY_OFFSET - az)
      const r0 = deps.planetGroup.rotation.y
      const c = Math.cos(d), sn = Math.sin(d)
      tmp.set(tmp.x * c + tmp.z * sn, tmp.y, -tmp.x * sn + tmp.z * c)
      if (seconds <= 0) {
        deps.planetGroup.rotation.y = r0 + d
        deps.planetGroup.updateMatrixWorld(true)
      } else Object.assign(turn, { active: true, a: r0, b: r0 + d, t: 0, len: seconds })
    }
    deps.fly.flyTo(tmp, dist, seconds)
    deps.requestRender()
    deps.wake()
  }
  const stepTurn = (dt: number) => {
    if (!turn.active) return
    turn.t = Math.min(1, turn.t + dt / turn.len)
    deps.planetGroup.rotation.y = turn.a + (turn.b - turn.a) * ease3(turn.t)
    deps.planetGroup.updateMatrixWorld(true)
    if (turn.t >= 1) turn.active = false
    deps.requestRender()
    deps.wake()
  }
  /** On the near side and within half the view's half-angle of its centre. */
  const inView = (cell: number) => {
    if (!validCell(cell)) return true
    cellWorld(cell, tmp)
    const C = deps.camera.position
    if (tmp.dot(C) / (tmp.length() * C.length()) < 0.25) return false // the far side of the globe
    if (daylightFraming() && lightAt(tmp) < DAY_MIN) return false // in view but in the dark: fly (and turn it into the day)
    tmp2.copy(tmp).sub(C).normalize()
    const look = tmp.copy(C).negate().normalize()
    const half = THREE.MathUtils.degToRad(deps.camera.fov) / 2
    return Math.acos(Math.max(-1, Math.min(1, tmp2.dot(look)))) < 0.5 * half
  }
  const pulse = (cell: number) => {
    if (!validCell(cell)) return
    cellWorld(cell, tmp).project(deps.camera)
    const rect = deps.canvas.getBoundingClientRect()
    const host = deps.host.getBoundingClientRect()
    card.pulseAt(rect.left - host.left + ((tmp.x + 1) / 2) * rect.width, rect.top - host.top + ((1 - tmp.y) / 2) * rect.height)
  }

  // ---------- captions ----------
  const sceneOf = (c: Ctx, v: Voice, i: number, legend: boolean): Scene | null => {
    const t = history!.events[i].type as number
    try {
      if (t === EventType.Sacked) return sackScene(c, v, i)
      if (t === EventType.CityStricken) return plagueScene(c, v, i, legend)
      if (t === EventType.Landfall) return landfallScene(c, v, i)
      if (t === EventType.RulerConverted) return conversionScene(c, v, i)
      if (t === EventType.LandmarkCompleted) return workScene(c, v, i)
      if (t === EventType.BattleFought) return battleCaption(history!, history!.events[i].value) // n5: what decided it
    } catch (err) {
      console.warn('story: scene failed', err)
    }
    return null
  }
  /** n5: a battle's caption names what decided it ("The Battle of Vebena Ford: the defenders held the ford"). */
  const battleCaption = (h: History, b: number): Scene | null => {
    if (!h.battles || b < 0 || b >= h.battles.count) return null
    const why = decidingShort(h, b)
    return { kind: 'battle', year: h.battles.year[b], score: 0, title: battleTitle(h, b) + (why ? `: ${why}` : ''), text: describeBattle(h, b), place: h.battles.target[b] }
  }
  const subjectOf = (entry: number, target: number): SagaSubject | null => {
    const h = history
    if (!h || !drama) return null
    const p = drama.polA[entry]
    if (p >= 0 && p < (h.polities?.length ?? 0)) return { kind: 'state', id: p }
    if (target >= 0 && target < h.settlements.length) return { kind: 'city', id: target }
    return null
  }
  /**
   * n4b: Read more: the subject's saga where it tells this moment (its paragraphs naming the year, else its latest), and
   * the decade's chronicle when that is short; `lead` (the chronicle's line when the title is a scene's) first.
   */
  function moreOf(subject: SagaSubject | null, year: number, lead: string): CaptionMore | null {
    const h = history
    if (!h) return null
    const Y = Math.max(0, Math.min(h.years, Math.ceil(year)))
    const legend = deps.legend()
    const yr = new RegExp(`\\b${Math.floor(year)}\\b`)
    const out: string[] = lead ? [lead] : []
    const take = (s: SagaSubject, max: number) => {
      try {
        const saga = generateSaga(h, world, s, legend, Y)
        let ps = saga.paragraphs.filter((p) => yr.test(p))
        if (ps.length === 0) ps = saga.paragraphs.slice(-1)
        if (ps.length === 0 && saga.epigraph) ps = [saga.epigraph]
        for (const p of ps.slice(-max)) if (!out.includes(p)) out.push(p)
      } catch (err) {
        console.warn('story: read more failed', err)
      }
    }
    if (subject) take(subject, 2)
    if (out.join(' ').length < 240) take(decadeOf(Math.floor(year)), 1)
    const s = subject ?? decadeOf(Math.floor(year))
    return { paragraphs: out, open: () => deps.openSaga(s) }
  }
  /** lane W3: the words of turning point `entry` of realm story `r`, and of the next one when it comes while the caption shows. */
  function turnTold(r: RealmStory, entry: number): { title: string; body: string } | null {
    const h = history!, pd = politiesOf(h)
    if (!pd) return null
    const e = h.events[r.drama.rep[entry]]
    const c = turnCaption(h, pd, r.polity, r.turnKind[entry], e)
    return c ? { title: c.title, body: c.body + thenOf(r, entry) } : null
  }
  /** The turning point that comes while the caption of `entry` shows, in a sentence ('' none). */
  function thenOf(r: RealmStory, entry: number): string {
    const h = history!, pd = politiesOf(h)
    let n = entry + 1
    while (n < r.turnKind.length && !r.turnKind[n]) n++
    const next = n < r.turnKind.length ? { kind: r.turnKind[n], e: h.events[r.drama.rep[n]] } : null
    return pd ? thenLine(h, pd, r.polity, next, h.events[r.drama.rep[entry]].year) : ''
  }
  // ---------- lane Z4: what this viewer was told, and how a caption goes on from it ----------
  let told: Told[] = []
  let cast: Uint8Array | undefined
  /** The sentence that ties entry `entry` (its words `text`) to what was told before. */
  function threadOf(entry: number, text: string): string {
    const h = history!, pd = politiesOf(h), rep = drama!.rep[entry]
    if (!pd || rep < 0) return ''
    const own = realm && realm.kind[entry] !== EntryKindR.Meanwhile ? realm.polity : -1
    const b = plan ? plan.beatEntry.indexOf(entry) : -1
    try {
      return threadLine(h, pd, told, rep, text, { cast: realm ? undefined : cast, focus: own, ...(b >= 0 ? { moreOf: (w) => moreOfWar(h, drama!, plan!, b, deps.timeline.speed, w) } : {}) })?.text ?? ''
    } catch (err) {
      console.warn('story: thread failed', err)
      return ''
    }
  }
  /** "Follow <realm>": the realm of entry `entry` whose story goes on longest, kept to for a while (null: none, seated, or one is followed). */
  function followOf(entry: number, year: number): Caption['follow'] {
    const h = history!, pd = politiesOf(h), rep = drama!.rep[entry]
    if (!pd || realm || h.seat || rep < 0) return null
    let best = -1, bestS = 0
    for (const p of realmsOf(h, pd, h.events[rep])) {
      const left = (pd.list[p].endedYear < 0 ? h.years : pd.list[p].endedYear) - year
      const s = left < 25 ? 0 : Math.min(left, FOLLOW_YEARS) * (cast?.[p] ? 2 : 1)
      if (s > bestS) { bestS = s; best = p }
    }
    if (best < 0) return null
    return { label: `Follow ${pd.names[best]}`, title: `Keep to ${pd.names[best]} for some ${FOLLOW_YEARS} years: its smaller events too. Then the whole world again`, run: () => followAWhile(best, warOf(h, h.events[rep]), Math.floor(year)) }
  }
  /** The year a story followed from a caption gives way to the whole world again (Infinity: not such a one). */
  let followUntil = Infinity
  /** The war on whose caption Follow was pressed, from that year: told to its end. */
  let followWar: { w: number; year: number } | null = null
  function followAWhile(p: number, w = -1, warYear = 0) {
    const year = deps.timeline.year
    followWar = w >= 0 ? { w, year: warYear } : null
    setRealm(p, true, true)
    followUntil = realm ? year + FOLLOW_YEARS : Infinity
    if (!director.on) setFollow(true)
    else if (director.state === DirectorState.Suspended) director.resume()
    if (!deps.timeline.playing) deps.play?.()
    window.setTimeout(() => deps.lowerPanels?.(), 0) // (a phone: the realm's card waits in the sheet)
  }
  function backToWorld() {
    const p = realm!.polity, name = politiesOf(history!)!.names[p]
    setRealm(-1, false)
    realmExplicit = false
    card.addNotice({ id: BACK_NOTICE, icon: '◉', text: `The whole world again. Go: on with ${name}`, key: BACK_NOTICE, go: () => { card.pruneNotices((id) => id !== BACK_NOTICE); followAWhile(p) } })
    window.setTimeout(() => card.pruneNotices((id) => id !== BACK_NOTICE), 9000)
  }

  /** The wars whose end is still to be said, each with the year of its last caption. */
  const owed = new Map<number, number>()
  const OWED_NOTICE = -100
  function syncOwed(year: number) {
    if (owed.size === 0 || !director.on || !deps.timeline.playing) return
    const h = history!, pd = politiesOf(h)
    for (const [w, from] of owed) {
      const end = h.wars.endYear[w]
      const ended = told.some((t) => { const e = h.events[t.event], k = e.type as number; return (k === EventType.PeaceMade || k === EventType.WarBankrupt) && e.value === w })
      if (!pd || ended || year < from - 1 || year > end + NOTICE_EXPIRE_YEARS) { owed.delete(w); continue }
      if (year < end || (shownCap && (shownCap[0].event ?? -1) >= 0 && warOf(h, h.events[shownCap[0].event!]) === w)) continue
      owed.delete(w)
      const at = h.events.find((e) => (e.type as number) === EventType.PeaceMade && e.value === w)?.settlement ?? -1
      const cell = at >= 0 ? h.settlements[at].cell : -1, id = OWED_NOTICE - w
      card.addNotice({ id, icon: '⚔', text: warEndLine(h, pd, w), key: id, go() { director.suspend(); if (Math.abs(deps.timeline.year - end) > 5) deps.timeline.setYear(end); if (cell >= 0) flyTo(cell, DIRECTOR.dist[1], reducedMotion() ? 0 : 0.9) } })
      window.setTimeout(() => card.pruneNotices((x) => x !== id), 9000)
      if (director.state === DirectorState.Idle && validCell(cell) && freeNow(year) >= NOTE_LOOK_SECONDS) lookAt(cell, at, year)
      return
    }
  }

  /** The caption of entry `entry` told at `year`. */
  function captionOf(entry: number, year: number, cell: number, scale: number) {
    const h = history!
    const line = describeEntry(entry, year)
    const rep = drama!.rep[entry]
    const legend = deps.legend()
    let scene: Scene | null = null
    if (rep >= 0) {
      const c = new Ctx(h, world, Math.min(h.years, Math.ceil(year)))
      const v = new Voice(world?.seed ?? 0, `story:${entry}`, legend, SCENE_T, OMEN_T)
      scene = sceneOf(c, v, rep, legend)
      // a town taken (a capital, a holy city, a realm's last) is told by its sack that year, when it was sacked
      const e = h.events[rep]
      const t = e.type as number
      if (!scene && index && (t === EventType.Conquered || t === EventType.HolyCityFell || t === EventType.PolityEnded) && e.settlement >= 0 && e.settlement < index.count) {
        for (let q = index.eventOffsets[e.settlement], end = index.eventOffsets[e.settlement + 1]; q < end && !scene; q++) {
          const i = index.eventList[q]
          const x = h.events[i]
          if (x.year === e.year && x.settlement === e.settlement && (x.type as number) === EventType.Sacked) scene = sceneOf(c, v, i, legend)
        }
      }
    }
    const yearText = line?.year ?? String(Math.floor(year))
    const subject = subjectOf(entry, line?.target ?? -1)
    // n4b: the place pinned on the globe (the line's town, else a town on the beat's cell) and its name then
    let pinId = line && line.target >= 0 && line.target < h.settlements.length ? line.target : -1
    if (pinId < 0 && cell >= 0) pinId = h.settlements.findIndex((st) => st.cell === cell && st.foundedYear <= year)
    const pinCell = pinId >= 0 ? h.settlements[pinId].cell : cell
    const pinLabel = pinId >= 0 ? townAt(h, pinId, Math.floor(year)) : '' // n4c: as the chronicle says it that year
    // battles: a beat told by a battle offers its replay
    const be = rep >= 0 ? h.events[rep] : null
    const battle = be && (be.type as number) === EventType.BattleFought && deps.openBattle && h.battles && be.value >= 0 && be.value < h.battles.count ? be.value : -1
    // lane W3: a followed realm's turning point is told from its side, with the one that comes hard on it (realmTurns.ts)
    const turn = realm && rep >= 0 && realm.turnKind[entry] ? turnTold(realm, entry) : null
    // lane Y4: a repeat of one kind says so ("defaults again: the third time in 90 years")
    const pd = realm && rep >= 0 && realm.kind[entry] !== EntryKindR.Meanwhile ? politiesOf(h) : null
    const run = pd ? runTold(h, pd, realm!.polity, h.events[rep]) : null
    const text = turn?.body ?? (scene ? scene.text : '')
    const title = run?.title ?? turn?.title ?? scene?.title ?? line?.text ?? ''
    return {
      event: rep,
      thread: turn || run ? '' : threadOf(entry, title),
      follow: followOf(entry, Math.floor(year)),
      eyebrow: realm && realm.kind[entry] === EntryKindR.Meanwhile ? `Meanwhile · ${yearText}` : `${DRAMA_CAT_NAMES[drama!.cat[entry]] ?? 'Story'} · ${yearText}`,
      title,
      body: run ? (run.whole ? run.body + (turn ? thenOf(realm!, entry) : '') : run.body + text) : text,
      more: () => moreOf(subject, year, scene && line && scene.title !== line.text ? line.text : ''),
      pinCell,
      pinLabel,
      why: rep >= 0 && deps.openWhy ? () => deps.openWhy!(rep) : null, // causes:
      show: reducedMotion() && validCell(cell) ? () => flyTo(cell, [1.8, 2.3, 2.8][scale] ?? 2.3, 0) : null,
      battle: battle >= 0 ? () => replay(battle, false) : null,
      battleId: battle,
      share: () => shareMoment(year),
      year, // n4c: the caption's year (it is cleared once the view runs CAPTION_LAG_YEARS past it)
    }
  }

  // ---------- onboarding: share, the heartland, the top battles, the time left ----------
  /** A link to this moment: the address as it is (seed, orders, preset...), at `year`, following the story. */
  function shareMoment(year: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('year', String(Math.max(0, Math.floor(year) - 5)))
    url.searchParams.set('follow', realm ? `realm:${realm.polity}` : '1')
    url.searchParams.delete('intro')
    url.searchParams.delete('play') // (lane W6: play=0 opens paused; a shared moment plays)
    const text = url.toString()
    const nav = navigator as Navigator & { share?: (d: { url: string; title?: string }) => Promise<void> }
    if (typeof nav.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      nav.share({ url: text, title: 'worldseed' }).catch(() => {})
      return
    }
    const done = () => card.flash('Link copied')
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => window.prompt('A link to this moment', text))
    else window.prompt('A link to this moment', text)
  }
  /** The cell of the most populous place `ahead` years on from `year` (where the story will be): -1 none. */
  function heartCell(year: number, ahead = HEART_AHEAD): number {
    const h = history
    if (!h || h.settlements.length === 0) return -1
    // lane N4d: following a realm, its capital
    if (realm) {
      const pd = politiesOf(h)
      const cap = pd ? capitalAt(pd, realm.polity, year) : -1
      if (cap >= 0) return h.settlements[cap].cell
    }
    const N = h.settlements.length
    const s = Math.max(0, Math.min(h.snapshotCount - 1, Math.round(Math.min(h.years, year + ahead) / h.snapshotInterval)))
    let best = -1, bestPop = 0
    for (let id = 0; id < N; id++) {
      const p = h.population[s * N + id]
      if (p > bestPop) {
        bestPop = p
        best = id
      }
    }
    if (best < 0) return -1
    // the first centuries: the hearth (an original tribe's place) of the people the most populous place belongs to
    if (year < HEART_HEARTH_YEARS) {
      const people = h.settlements[best].people
      for (let id = 0; id < N; id++) {
        const st = h.settlements[id]
        if (st.parent < 0 && st.people === people && !st.outpost) return st.cell
      }
    }
    return h.settlements[best].cell
  }
  let heartClock = HEART_EVERY
  /** Fly to the heartland unless it is already in view (lit); `force` ignores the interval. */
  function heartShot(year: number, force: boolean) {
    if (!force && heartClock < HEART_EVERY) return
    if (deps.cityEngaged()) return
    const cell = heartCell(year)
    if (cell < 0 || inView(cell)) return
    heartClock = 0
    flyTo(cell, HEART_DIST, reducedMotion() ? 0 : 2.2)
  }
  /** The run's top battles (battleWeight), in order of year; the ones already replayed this session. */
  let topBattles: number[] = []
  const replayed = new Set<number>()
  let replaying = false
  function replay(b: number, auto: boolean) {
    const h = history
    if (!h || !deps.openBattle || b < 0 || b >= (h.battles?.count ?? 0)) return
    replayed.add(b)
    if (auto) director.suspend()
    flyTo(h.battles.site[b], DIRECTOR.dist[0], reducedMotion() ? 0 : 1.2)
    replaying = true
    // lane Y1: a battle played of itself is not told before its turning point: the caption that has the outcome waits, the panel beside
    // it says who meets whom (asked for from its caption, the outcome has been read already)
    veiled = auto
    ctxBattle = -1
    setContextBattle(b)
    const unveil = () => {
      if (!veiled) return
      veiled = false
      deps.unveiled?.()
      ctxBattle = -1
      setContextBattle(b)
      if (heldCap) { const [c, loose] = heldCap; heldCap = null; showCap(c, loose) } else if (veilShown) hideCap()
      veilShown = false
    }
    if (auto) veilCaption(b)
    deps.openBattle(b, {
      inline: auto,
      onReveal: unveil,
      onDone: () => {
        replaying = false
        unveil()
        if (!captionBattle) setContextBattle(-1)
        if (auto && director.on) {
          director.resume()
          deps.play?.()
        }
      },
    })
  }
  // lane Y1: a replay under way whose winner is not told yet, the caption held back meanwhile
  let veiled = false, veilShown = false
  let heldCap: [ShownCaption, boolean] | null = null
  /** The caption shown while battle b plays: who meets whom, in place of any caption of that year (which returns at the turning point). */
  function veilCaption(b: number) {
    const h = history!, B = h.battles, pd = politiesOf(h)
    if (shownCap && Math.floor(shownCap[0].year) === B.year[b]) heldCap = shownCap
    if (!heldCap) return
    const name = (p: number) => pd?.names[p] ?? 'the enemy', t = battleTitle(h, b)
    const st = h.settlements[B.target[b]]
    veilShown = true
    showCap({ ...heldCap[0], eyebrow: `Battle · ${B.year[b]}`, title: t.charAt(0).toUpperCase() + t.slice(1), body: `The men of ${name(B.attacker[b])} meet the men of ${name(B.defender[b])}. The day is still in the balance.`, more: () => null, why: null, battle: null, thread: '', follow: null, event: -1, pinCell: st?.cell ?? -1, pinLabel: st ? townAt(h, B.target[b], B.year[b]) : '' }, heldCap[1])
  }
  // the battle being told (a replay, or a caption about a battle) as the right column's context panel
  let ctxBattle = -1
  const ctxRoot = document.createElement('section')
  ctxRoot.className = 'panel context-battle hidden'
  ctxRoot.setAttribute('aria-label', 'The battle')
  if (deps.contextHost) {
    deps.contextHost.insertBefore(ctxRoot, deps.contextHost.querySelector(':scope > .chronicle'))
    registerContext({ id: 'battle', priority: 6, root: ctxRoot, active: () => ctxBattle >= 0 })
  }
  function setContextBattle(b: number) {
    if (b === ctxBattle || !deps.contextHost) return
    ctxBattle = b
    const h = history
    ctxRoot.replaceChildren()
    if (b >= 0 && h && b < (h.battles?.count ?? 0)) {
      const eb = document.createElement('div')
      eb.className = 'cb-eyebrow'
      eb.textContent = `Battle · ${h.battles.year[b]}`
      const t = document.createElement('h3')
      t.className = 'cb-title'
      t.textContent = battleTitle(h, b)
      const p = document.createElement('p')
      p.className = 'cb-text'
      p.textContent = veiled ? 'The day is still in the balance.' : describeBattle(h, b)
      // n5: the battle at a glance (ground, weather, what decided it)
      const dl = document.createElement('div')
      dl.className = 'cb-summary'
      for (const [k, v] of battleSummary(h, b)) {
        if (veiled && !UNVEILED.has(k)) continue // lane Y1
        const pair = document.createElement('span'), dt = document.createElement('b')
        pair.className = 'cb-pair'
        dt.textContent = k
        pair.append(dt, ' ' + v)
        dl.appendChild(pair)
      }
      ctxRoot.append(eb, t, dl, p)
      if (deps.openBattle && !veiled) {
        const w = document.createElement('button')
        w.type = 'button'
        w.className = 'btn'
        w.textContent = 'Watch the battle'
        w.addEventListener('click', () => replay(b, false))
        ctxRoot.appendChild(w)
      }
    }
    ctxRoot.classList.toggle('hidden', ctxBattle < 0)
    contextChanged()
  }
  /** lane Y1: battle b is one of the seat's own realm. */
  function ofSeat(b: number): boolean {
    const p = history?.seat ? seatRealm(history.battles.year[b]) : -1
    return p >= 0 && (history!.battles.attacker[b] === p || history!.battles.defender[b] === p)
  }
  function battlesDue(prev: number, year: number) {
    if (!history || topBattles.length === 0 || replaying || deps.battleOpen?.()) return
    const Y = history.battles.year
    for (const b of topBattles) {
      if (replayed.has(b)) continue
      if (deps.scenesOn?.() && ofSeat(b)) continue // lane Y1: the throne's scenes show the seat's own battles
      if (realm && history.battles.attacker[b] !== realm.polity && history.battles.defender[b] !== realm.polity) continue // lane N4d
      if (Y[b] > prev && Y[b] <= year + 1e-6) {
        replay(b, true)
        return
      }
    }
  }
  /** Real seconds of story from `year` to the run's end at this speed (beats' captions, quiet stretches fast-forwarded). */
  function secondsLeft(year: number): number {
    const p = plan, h = history
    if (!p || !h) return 0
    const speed = deps.timeline.speed
    const base = Math.max(1e-6, speed * DIRECTOR.yps1x)
    const pc = realm ? REALM_PACE : DIRECTOR // lane N4d
    const k = Math.min(pc.ffFactor, Math.max(1, DIRECTOR.ffMaxYps / base))
    const quiet = Math.max(pc.ffYears * Math.max(1, speed), (DIRECTOR.leadSeconds + 3 * DIRECTOR.ffEase) * base * k)
    const gapTime = (g: number) => (k > 1.05 && g > quiet ? (g - 4.5 * base) / (k * base) + 4.5 : g / base)
    let t = 0
    let at = year
    const endY = realm ? Math.min(h.years, realm.endYear) : h.years
    for (let b = 0; b < p.beatYear.length; b++) {
      const y = p.beatYear[b]
      if (y < at || y > h.years || !beatKept(p, b, speed)) continue
      t += gapTime(y - at) + dwellSecondsAt(speed) + DIRECTOR.slowOut
      at = y + dwellSecondsAt(speed) * dwellSlowAt(speed) * base
    }
    if (endY > at) t += gapTime(endY - at)
    return t
  }
  let progressClock = 1
  /**
   * n4b: the estimate is the plan's story time at the chosen speed, scaled by how fast the story has really gone so far:
   * the real seconds of following against the story seconds the model says they took (a slow device, the director's
   * dwells, cards), summed over every stretch of playback since the history showed. Without that the estimate stayed at
   * the model's figure while the story ran several times slower (play-test #1: "~7 min" frozen for minutes).
   */
  const pace = { k: 1, real: 0, model: 0, t0: 0, model0: -1 }
  const PACE_MIN_S = 4
  function syncProgress(dt: number, year: number) {
    progressClock += dt
    if (progressClock < 1) return
    progressClock = 0
    // (lane Y4: no time left is said of a run whose end is still being simulated)
    if (!director.on || !history || year >= history.years - 1 || deps.partial?.()) {
      card.setProgress('')
      pace.model0 = -1
      return
    }
    const sec0 = secondsLeft(year)
    const now = performance.now()
    if (!deps.timeline.playing || director.state === DirectorState.Suspended || deps.timeline.intro) pace.model0 = -1
    else if (pace.model0 < 0) Object.assign(pace, { t0: now, model0: sec0 })
    else if (now - pace.t0 >= PACE_MIN_S * 1000) {
      const used = pace.model0 - sec0
      // (a jump or a speed change moves the model's figure by more than the time that passed: not a sample)
      if (used > 0 && used < 4 * (now - pace.t0) / 1000 + 30) {
        pace.real += (now - pace.t0) / 1000
        pace.model += used
        if (pace.model > 6) pace.k = Math.max(0.5, Math.min(8, pace.real / pace.model))
      }
      Object.assign(pace, { t0: now, model0: sec0 })
    }
    const sec = sec0 * pace.k
    const min = Math.max(1, Math.round(sec / 60))
    const ff = director.fastForward ? '⏩ ' : ''
    card.setProgress(`${ff}~${min} min`, `${director.fastForward ? 'Quiet years go by fast. ' : ''}About ${min} ${min === 1 ? 'minute' : 'minutes'} of story to year ${history.years} at this speed`)
  }

  // ---------- the director ----------
  let card: StoryCard
  const director = createDirector({
    timeline: deps.timeline,
    flyTo,
    inView,
    pulse,
    reducedMotion,
    cityEngaged: deps.cityEngaged,
    showCaption(b) {
      if (!plan) return
      const c = captionOf(plan.beatEntry[b], plan.beatYear[b], plan.beatCell[b], plan.beatScale[b])
      showCap(c, false)
      // lane Z4: a war no later caption ends: its end is owed, and said when its year comes
      const w = history && c.event !== undefined && c.event >= 0 ? warEndOwed(history, c.event, (q) => moreOfWar(history!, drama!, plan!, b, deps.timeline.speed, q)) : -1
      if (w >= 0) owed.set(w, plan.beatYear[b])
      captionBattle = c.battleId >= 0
      if (captionBattle) setContextBattle(c.battleId)
    },
    hideCaption: () => {
      hideCap()
      if (captionBattle && !replaying) setContextBattle(-1)
      captionBattle = false
    },
    onState(s) {
      card.setPaused(s === DirectorState.Suspended)
      // n4b: a caption the director did not show (a drama-strip jump) goes once following goes on
      if (s !== DirectorState.Suspended && looseCaption) hideCap()
      syncButton()
    },
  })
  card = createStoryCard({
    host: deps.host,
    onToggle: () => setFollow(!director.on),
    // n4b: Resume follows again and plays on (a strip jump or a card paused the timeline)
    onResume: () => {
      director.resume()
      if (!deps.timeline.playing) deps.play?.()
    },
    onNext: () => (pro ? proNext() : director.state === DirectorState.Dwell ? director.next() : hideCap()),
    onClose: () => (pro ? endPrologue() : director.state === DirectorState.Dwell ? director.next() : hideCap()),
    // n4b: reading an expanded caption holds the story there (the timeline pauses, and plays on when the reading ends)
    onReading: (on) => {
      if (on && deps.timeline.playing) {
        heldByReading = true
        deps.timeline.pause()
      } else if (!on && heldByReading) {
        heldByReading = false
        deps.play?.()
      }
    },
  })
  let heldByReading = false
  // n4b: the caption shown, its place pinned on the globe while it shows; `loose`: not the director's (a strip jump)
  let pinCell = -1
  let pinLabel = ''
  let looseCaption = false
  /** n4c: the year of the caption shown (NaN none). */
  let capYear = NaN
  /** lane Y1: the caption shown, as given. */
  let shownCap: [ShownCaption, boolean] | null = null
  function showCap(c: ShownCaption, loose: boolean) {
    // (a caption of the battle's year that comes while its replay is undecided waits for the turning point)
    if (veiled && !veilShown && history && ctxBattle >= 0 && Math.floor(c.year) === history.battles.year[ctxBattle]) {
      shownCap = [c, loose]
      veilCaption(ctxBattle)
      return
    }
    shownCap = [c, loose]
    if (c.event !== undefined && c.event >= 0) { // lane Z4
      told = told.filter((t) => t.event !== c.event)
      told.push({ event: c.event, year: history!.events[c.event].year, text: `${c.title} ${c.thread ?? ''} ${c.body}` })
    }
    endLook()
    card.showCaption(c)
    capYear = c.year
    deps.quiet?.(loose) // n4c: a jump's caption: the moving layers step back while it shows
    pinCell = c.pinCell
    pinLabel = c.pinLabel
    looseCaption = loose
    syncPin()
  }
  function hideCap() {
    capYear = NaN
    shownCap = null
    heldCap = null
    deps.quiet?.(false)
    card.hideCaption()
    pinCell = -1
    looseCaption = false
    card.hidePin()
  }
  function syncPin() {
    if (pinCell < 0 || !validCell(pinCell) || flat.t > 0.01) {
      card.hidePin()
      return
    }
    cellWorld(pinCell, tmp)
    const C = deps.camera.position
    if (tmp.dot(C) / (tmp.length() * C.length()) < 0.2) {
      card.hidePin()
      return
    }
    tmp.project(deps.camera)
    const rect = deps.canvas.getBoundingClientRect()
    const host = deps.host.getBoundingClientRect()
    const x = rect.left - host.left + ((tmp.x + 1) / 2) * rect.width
    const y = rect.top - host.top + ((1 - tmp.y) / 2) * rect.height
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) card.hidePin()
    else card.pinAt(x, y, pinLabel)
  }
  /** n4b: a drama-strip jump: the strongest story at the peak is captioned and framed (following lets go). */
  function jumpTo(y: number) {
    director.suspend()
    deps.timeline.pause()
    const h = history
    let best = -1
    if (h && drama && index) {
      const NY = yearsOf()!
      // the peak's year is the strip's smoothed maximum: look a few years either side of it
      const lo = y - 4, hi = y + 10
      let a = 0, b = NY.length
      while (a < b) { const m = (a + b) >> 1; if (NY[m] < lo) a = m + 1; else b = m }
      // (a story with a place first: the jump is framed there)
      let bs = 0
      for (let k = a; k < NY.length && NY[k] <= hi; k++) {
        const sc = drama.score[k] * (drama.cell[k] >= 0 ? 4 : 1)
        if (sc > bs) { bs = sc; best = k }
      }
    }
    if (best < 0 || !h || !drama || !index) {
      deps.timeline.setYear(Math.min(y, deps.timeline.years))
    } else {
      const ey = yearsOf()![best]
      deps.timeline.setYear(Math.min(Math.ceil(ey), deps.timeline.years))
      const cell = drama.cell[best], scale = drama.scale[best]
      if (cell >= 0) flyTo(cell, Math.min(DIRECTOR.dist[scale] ?? 2.3, 2.3), reducedMotion() ? 0 : 1.2)
      showCap(captionOf(best, Math.ceil(ey), cell, scale), true)
    }
    deps.requestRender()
    deps.wake()
  }
  deps.timeline.addControl(card.button)
  deps.timeline.addControl(card.progress)
  // ui-additions 3: the drama strip over the slider; a click jumps to the peak there (following lets go)
  // (a beat's peak: its caption shows there, as the director would show it (n1, play-test 1); any other peak: the strongest
  // story near it, framed and captioned (n4b jumpTo))
  const strip = createDramaStrip((y, b) => {
    if (b >= 0 && plan && b < plan.beatEntry.length) {
      director.suspend()
      deps.timeline.pause()
      deps.timeline.setYear(Math.min(y, deps.timeline.years))
      const cell = plan.beatCell[b], scale = plan.beatScale[b]
      showCap(captionOf(plan.beatEntry[b], plan.beatYear[b], cell, scale), true)
      if (cell >= 0) flyTo(cell, DIRECTOR.dist[scale] ?? DIRECTOR.dist[1], reducedMotion() ? 0 : 1.2)
      deps.requestRender()
      deps.wake()
      return
    }
    jumpTo(y)
  })
  deps.timeline.addAboveSlider(strip.root)
  director.setPacing(true)
  const syncButton = () => card.setButton(director.on, !!plan)
  syncButton()

  let notesOn = loadFlag('worldseed.story.notices', false)
  deps.addLayerToggle?.({ key: 'storyNotices', label: 'Story notices', group: 'people', checked: notesOn, title: 'Short notices of the great events as they happen (always on while following the story, H)', onChange: (on) => { notesOn = on; saveFlag('worldseed.story.notices', on); if (!on && !director.on) card.clearNotices() } })

  function setFollow(on: boolean, play = true) {
    if (on && !plan) return
    // lane N4d: seated, Follow follows the seat's realm (unless the player chose)
    if (on && !director.on && !realmExplicit && seatRealm(deps.timeline.year) >= 0 && (realm?.polity ?? -1) !== seatRealm(deps.timeline.year)) {
      setRealm(seatRealm(deps.timeline.year), false)
      if (!plan) return
    }
    // (the first playback to the end of the initial history is the timeline's intro, at its own faster rate: following
    // ends it, and playback goes on at the chosen speed)
    if (on && deps.timeline.intro) deps.timeline.setSoftStop(null)
    // lane N4d: a realm not founded yet: its story starts at its founding
    if (on && realm && history) {
      const pd = politiesOf(history)
      const f0 = pd ? pd.list[realm.polity].foundedYear : 0
      if (deps.timeline.year < f0 - 2) deps.timeline.setYear(Math.max(0, f0 - 2))
    }
    director.setOn(on)
    deps.timeline.setBeats(on && plan ? plan.beatYear : null, on && plan ? plan.beatProminence : null, promUnitOf(plan))
    deps.setUrlParam('follow', on ? (realm ? `realm:${realm.polity}` : '1') : null)
    syncRealmChip()
    if (on && play && !deps.timeline.playing) deps.timeline.play()
    // the opening shot: where the people are (unless a beat is about to be flown to)
    if (on && plan) {
      const b = director.state === DirectorState.Idle ? nextBeatAfter(deps.timeline.year) : -1
      if (b < 0 || plan.beatYear[b] - deps.timeline.year > 3 * DIRECTOR.leadSeconds * deps.timeline.speed * DIRECTOR.yps1x) heartShot(deps.timeline.year, true)
    }
    if (!on) card.setProgress('')
    if (!on && !notesOn) card.clearNotices()
    syncButton()
    deps.requestRender()
    deps.wake()
  }
  addShortcut({ keys: ['h', 'H'], label: 'H', description: 'Follow the story (the camera goes to the great events)', group: 'View', run: () => {
    if (!plan) return false
    setFollow(!director.on)
  } })
  let pendingOn = deps.initialOn
  /** lane W6: a link with play=0 opens following but paused (the start page's paths play). */
  let openPaused = deps.initialPlay === false
  const nextBeatAfter = (year: number) => {
    if (!plan) return -1
    for (let b = 0; b < plan.beatYear.length; b++) if (plan.beatYear[b] >= year && beatKept(plan, b, deps.timeline.speed)) return b
    return -1
  }

  // user input on the globe suspends following
  const onInput = () => {
    turn.active = false
    if (pro) { pro.still = true; return } // (lane Y4: the camera is the viewer's; the prologue tells on)
    director.suspend()
  }
  deps.canvas.addEventListener('pointerdown', onInput)
  deps.canvas.addEventListener('wheel', onInput, { passive: true })

  // ---------- notices ----------
  let noteCursor = 0
  let noteClock = NOTICE_EVERY
  let lastYear = 0
  /** Visible notices by id (the note's index in the plan), for expiry. */
  const shownNotes = new Set<number>()
  const resetNotes = (year: number) => {
    card.clearNotices()
    shownNotes.clear()
    noteCursor = 0
    if (plan) while (noteCursor < plan.noteYear.length && plan.noteYear[noteCursor] <= year) noteCursor++
  }
  function notices(dt: number, year: number) {
    if (!plan || !drama) return
    noteClock += dt
    if (year < lastYear - 1e-6 || year - lastYear > 50) resetNotes(year)
    lastYear = year
    // expired: their year is long behind (or ahead, after scrubbing back)
    if (shownNotes.size > 0) {
      const p = plan
      card.pruneNotices((id) => {
        if (id < 0) return true
        const keep = year - p.noteYear[id] <= NOTICE_EXPIRE_YEARS && p.noteYear[id] <= year + 1
        if (!keep) shownNotes.delete(id)
        return keep
      })
    }
    if (!deps.timeline.playing) return
    // the due ones; at most one new per NOTICE_EVERY seconds (the rest wait, and expire if they wait too long)
    while (noteCursor < plan.noteYear.length && plan.noteYear[noteCursor] <= year) {
      if (year - plan.noteYear[noteCursor] > NOTICE_EXPIRE_YEARS) {
        noteCursor++
        continue
      }
      if (noteClock < NOTICE_EVERY) break
      const k = noteCursor++
      const entry = plan.noteEntry[k]
      const line = deps.chronicle.describe(entry, year)
      if (!line || !line.text) continue
      noteClock = 0
      shownNotes.add(k)
      const cell = drama.cell[entry]
      const scale = drama.scale[entry]
      const noteYear = plan.noteYear[k]
      const text = line.text.length > NOTICE_TEXT_MAX ? `${line.text.slice(0, NOTICE_TEXT_MAX - 1).replace(/\s+\S*$/, '')}…` : line.text
      card.addNotice({
        id: k,
        icon: CAT_ICON[drama.cat[entry]] ?? '•',
        text,
        key: drama.key[entry],
        go() {
          director.suspend()
          if (Math.abs(deps.timeline.year - noteYear) > 5) deps.timeline.setYear(noteYear)
          flyTo(cell, [1.8, 2.3, 2.8][scale] ?? 2.3, reducedMotion() ? 0 : 0.9)
        },
      })
      // lane Z4: nothing else to look at: the camera goes there of itself
      if (director.on && director.state === DirectorState.Idle && validCell(cell) && freeNow(year) >= NOTE_LOOK_SECONDS) lookAt(cell, drama.rep[entry] >= 0 ? history!.events[drama.rep[entry]].settlement : -1, year)
      break
    }
  }

  // ---------- lane Z4: the looks of a quiet stretch (glance.ts) ----------
  // (they take the place of "Quiet years: nothing great until 1971": eight in five minutes, once over a kingdom's fall)
  let look: Glance | null = null
  let looking = false
  /** The beat before which a look was sought (-2 none yet), real seconds idle, and since the last look. */
  let lookBeat = -2, idleFor = 0, lookClock: number = GLANCE.every
  const lookKinds: GlanceKind[] = []
  const lookPlaces = new Set<number>()
  /** Real seconds of playback before the next caption's flight. */
  const freeNow = (year: number) => {
    const b = nextBeatAfter(year)
    return freeSeconds(year, b >= 0 ? plan!.beatYear[b] : deps.timeline.years, Math.max(1e-6, deps.timeline.speed * DIRECTOR.yps1x), DIRECTOR.leadSeconds)
  }
  /** The camera to `cell`, ringed, and named when settlement `place` is there. */
  function lookAt(cell: number, place: number, year: number) {
    lookClock = 0
    looking = true
    if (!inView(cell)) { if (!reducedMotion()) flyTo(cell, DIRECTOR.dist[1], 1.5) }
    pinCell = cell
    pinLabel = place >= 0 && history!.settlements[place].cell === cell ? townAt(history!, place, Math.floor(year)) : ''
    syncPin()
  }
  function endLook() {
    look = null
    lookBeat = -2
    idleFor = 0
    if (!looking) return
    looking = false
    card.pruneNotices((id) => id !== LOOK_NOTICE)
    if (!shownCap) { pinCell = -1; card.hidePin() }
  }
  function syncLook(dt: number, year: number) {
    if (!director.on || !plan || !history || director.state !== DirectorState.Idle || replaying) { if (look || looking || idleFor > 0) endLook(); return }
    if (!deps.timeline.playing) return
    idleFor += dt
    lookClock += dt
    const b = nextBeatAfter(year)
    if (!look && lookBeat !== b && idleFor >= GLANCE.delay && lookClock >= GLANCE.every && freeNow(year) >= GLANCE.least - GLANCE.delay) {
      lookBeat = b
      const until = (b >= 0 ? plan.beatYear[b] : deps.timeline.years) - (DIRECTOR.leadSeconds + GLANCE.lead) * deps.timeline.speed * DIRECTOR.yps1x
      const pd = politiesOf(history), met = new Set<number>(realm ? [realm.polity] : pd ? told.flatMap((t) => realmsOf(history!, pd, history!.events[t.event])) : [])
      try { look = glanceFor(history, pd, index?.trade ?? null, year, until, met, lookKinds, lookPlaces, realm ? realm.polity : -1) } catch (err) { console.warn('story: look failed', err) }
    }
    if (!look || year < look.year) return
    const g = look, cell = history.settlements[g.place].cell
    look = null
    lookBeat = -2
    lookKinds.push(g.kind)
    lookPlaces.add(g.place)
    card.pruneNotices((id) => id !== LOOK_NOTICE)
    card.addNotice({ id: LOOK_NOTICE, icon: g.icon, text: g.text, key: LOOK_NOTICE, go() { director.suspend(); flyTo(cell, DIRECTOR.dist[0], reducedMotion() ? 0 : 0.9) } })
    lookAt(cell, g.place, year)
  }

  // ---------- lane Y4: the prologue (prologue.ts) ----------
  let pro: { p: Prologue; k: number; t: number; a: number; year: number; still: boolean; partial: boolean } | null = null
  /** (following turns on a frame or two after playback has begun: up to this year it is still the start) */
  const PRO_START = 20
  /** The first war's captions, after the prologue: nothing is laid over them. */
  const OPENING_MS = 14_000
  let proEnded = -Infinity
  let proMay = deps.prologue !== false
  function startPrologue(): boolean {
    if (!proMay || pro || realm || !history || !deps.timeline.playing || deps.timeline.year >= PRO_START) return false
    proMay = false
    const partial = deps.partial?.() ?? false
    const p = buildPrologue(history, politiesOf(history), partial)
    if (!p) return false
    deps.timeline.setYear(0)
    pro = { p, k: 0, t: 0, a: 0, year: 0, still: false, partial }
    proLine()
    return true
  }
  function proLine() {
    const l = pro!.p.lines[pro!.k]
    const cell = l.place >= 0 && history ? history.settlements[l.place].cell : -1
    const h = history!
    showCap({
      eyebrow: 'Prologue', title: l.title, body: l.body, more: null, pinCell: cell, pinLabel: l.place >= 0 ? townAt(h, l.place, Math.floor(l.from)) : '',
      show: null, year: NaN, event: l.event ?? -1,
      alt: { label: 'From year 0', title: 'Watch every year from the start instead', run: () => { endPrologue(); deps.timeline.setYear(0); director.resume(); deps.play?.() } }, prologue: true,
    }, false)
    if (!pro!.still && cell >= 0 && !inView(cell)) flyTo(cell, DIRECTOR.dist[1], reducedMotion() ? 0 : 1.8)
  }
  /** On to the prologue's next line, or to its end. */
  function proNext() {
    if (!pro) return
    const { p } = pro
    if (pro.k + 1 >= p.lines.length) {
      if (p.war >= 0 && deps.timeline.year < p.to) deps.timeline.setYear(p.to)
      endPrologue()
      return
    }
    pro.k++
    pro.t = 0
    pro.a = pro.year = p.lines[pro.k].from
    deps.timeline.setYear(pro.year)
    proLine()
  }
  /** Normal pace from the year shown. */
  function endPrologue() {
    if (!pro) return
    pro = null
    proEnded = performance.now()
    hideCap()
    deps.timeline.setSlow(1, 0.4)
    resetNotes(deps.timeline.year)
    lastYear = tickYear = deps.timeline.year
    progressClock = 1
  }
  /** A frame of the prologue: the year by the wall clock (a slow device skips years, it does not take longer). */
  function tickPrologue(wall: number, year: number) {
    const s = pro!
    // (the user scrubbed, stepped or jumped, turned following off or took the globe or another story: let go)
    if (deps.timeline.scrubbing || Math.abs(year - s.year) > 40 + s.p.to * 0.1 || !director.on || realm) { endPrologue(); return }
    if (!deps.timeline.playing || deps.cityEngaged()) { if (Math.abs(year - s.year) > 5) endPrologue(); return } // (paused; stepped away from it: let go)
    if (s.p.war < 0 && !(deps.partial?.() ?? false)) { endPrologue(); return } // (no more is coming: play on from here)
    s.t += wall
    const at = prologueYear(s.p, s.k, s.t, s.a)
    if (at.over) { proNext(); return }
    // (every line of the part told, and the first war not in yet: how far the telling has got, as it goes)
    const reached = deps.simYear?.() ?? 0
    if (s.p.war < 0 && s.k === s.p.lines.length - 1 && s.t > PROLOGUE.partSeconds && reached > (history?.years ?? 0)) card.retell(`The chroniclers have reached year ${reached}`, 'They write on to the first war, and the story goes on from there.')
    const step = Math.max(0, at.year - s.year)
    s.year = at.year
    // (the timeline's own rate follows, for the map's pulses; the year itself is set)
    deps.timeline.setSlow(Math.max(0.01, Math.min(20, step / Math.max(1e-3, wall) / (deps.timeline.speed * DIRECTOR.yps1x))), 0)
    if (Math.abs(year - at.year) > 0.2) deps.timeline.setYear(Math.min(at.year, deps.timeline.years))
  }
  /** The history grew while the prologue ran: on to the first war, now that it is in, from the line and the year shown. */
  function regrowPrologue() {
    if (!pro || !history) return
    const p = buildPrologue(history, politiesOf(history))
    if (!p) { endPrologue(); return }
    const year = deps.timeline.year, at = pro.p.lines[pro.k]
    // (what was told stays told: the line shown, then those of the whole prologue that come after the year reached)
    const seen = pro.p.lines.slice(0, pro.k).some((l) => l.from === p.lines[1]?.from) || at.from >= (p.lines[1]?.from ?? 0)
    const rest = p.lines.filter((l, i) => i > 0 && (l.from > year || (i === 1 && !seen)))
    pro.p = { ...p, lines: [at, ...rest], sweep: Math.max(2.5, PROLOGUE.seconds[0] - pro.t) }
    pro.k = 0
    pro.partial = false
    pro.a = pro.year = year
    pro.t = 0
  }

  // ---------- plan ----------
  function rebuildPlan() {
    drama = worldDrama // (lane N4d: the world's; a realm's story is built over it below)
    if (!index || !drama || !history) {
      plan = null
    } else {
      // lane Z4: a few threads told whole, not a list (threads.ts; arcs, small news and long stretches as lanes N3 and W6 had them)
      const pd = politiesOf(history)
      plan = worldStoryPlan(index, drama, pd, focus)
      cast = pd ? castOf(history, pd, drama, index.notableYear) : undefined
    }
    // lane N4d: following a realm, its own story (the world's drama and plan give its meanwhile notes)
    worldDrama = drama
    worldPlan = plan
    realm = null
    if (realmWanted === REALM_AUTO && history) {
      // the start page's "or follow one realm": the realm of the run (most people at its peak, long-lived), from its founding
      const pd = politiesOf(history)
      realmWanted = pd ? defaultRealm(pd, 0, history.years) : -1
      // (lane R3, play-test 3: it opened 16 years after the founding: the playback ran on before the pick; the story starts
      // at the founding, whatever year is shown when the pick is made)
      if (realmWanted >= 0 && pd) deps.timeline.setYear(Math.max(0, pd.list[realmWanted].foundedYear - 2))
    }
    if (realmWanted >= 0 && index && worldDrama && worldPlan && history) {
      try {
        realm = buildRealmStory(index, realmWanted, { drama: worldDrama, plan: worldPlan })
      } catch (err) {
        console.warn('story: realm story failed', err)
      }
      if (realm) {
        drama = realm.drama
        if (followWar) realm = { ...realm, plan: withWar(history, realm.plan, realm.drama, realm.years, followWar.w, followWar.year) } // lane Z4
        plan = realm.plan
      }
    }
    director.setPacing(true, realm ? REALM_PACE : undefined)
    // (another story (the world's, or another realm's): its entries are not the old plan's, so nothing in progress carries on)
    const storyId = realm ? realm.polity : -1
    if (storyId !== planStory) director.setPlan(null)
    planStory = storyId
    director.setPlan(plan)
    strip.setData(drama, yearsOf(), plan ? plan.beatYear : null, plan ? plan.beatScore : null, plan ? plan.beatEntry : null)
    if (director.on) deps.timeline.setBeats(plan ? plan.beatYear : null, plan ? plan.beatProminence : null, promUnitOf(plan))
    syncRealmChip()
    notifyRealm()
    resetNotes(deps.timeline.year)
    syncButton()
  }

  // ---------- lane N4d: following one realm ----------
  const realmChip = createRealmChip(() => setRealm(-1, true))
  deps.timeline.addControl(realmChip.root)
  /** The seat's realm at `year` (-1: not seated, or no realm then). */
  function seatRealm(year: number): number {
    const st = history?.seat
    if (!st) return -1
    const i = Math.floor(year) - st.seat.from
    return i >= 0 && i < st.polityAt.length ? st.polityAt[i] : -1
  }
  let escAdded = false
  /** Follow realm `p` (-1: the whole world); `explicit`: the player's choice (the seat's default no longer applies). */
  function setRealm(p: number, explicit: boolean, aWhile = false) {
    if (explicit && !aWhile) { followUntil = Infinity; followWar = null } // (lane Z4)
    if (explicit) realmExplicit = true
    const pd = history ? politiesOf(history) : null
    if (p === REALM_AUTO && !history) {
      realmWanted = p
      pendingOn = true
      return
    }
    if (p >= 0 && (!pd || p >= pd.count)) p = -1
    if (p === realmWanted && (p < 0 || realm)) return
    realmWanted = p
    hideCap()
    card.clearNotices()
    if (worldDrama) rebuildPlan()
    if (director.on) deps.setUrlParam('follow', realm ? `realm:${realm.polity}` : '1')
    // a realm not founded yet: its story starts at its founding
    if (realm && history && pd && deps.timeline.year < pd.list[realm.polity].foundedYear - 2) deps.timeline.setYear(Math.max(0, pd.list[realm.polity].foundedYear - 2))
    if (director.on && realm) heartShot(deps.timeline.year, true)
    syncRealmChip()
    deps.requestRender()
    deps.wake()
  }
  let notified = -1
  let notifiedStory: RealmStory | null = null
  /** The realm's listeners (the chronicle's filter, the context panel's realm card) and Esc, once per realm story built. */
  function notifyRealm() {
    const p = realm ? realm.polity : -1
    if (p === notified && realm === notifiedStory) return
    const changed = p !== notified
    notified = p
    notifiedStory = realm
    const pd = history ? politiesOf(history) : null
    if (!escAdded && p >= 0) {
      // (lane R3, play-test 3: one Esc closed the Why panel and left the realm too: Esc closes the topmost thing only, so
      // this one comes last, once no popup, panel, replay or selection is left to close; the Factions panel leaves the
      // realm's own card to it, politiesPanel keepOnEsc)
      escAdded = true
      addShortcut({ keys: ['Escape'], label: 'Esc', description: 'Follow the whole world again (while following one realm, once nothing else is open)', group: 'View', last: true, run: () => {
        if (!realm || !director.on || deps.cityEngaged() || deps.battleOpen?.() || card.reading) return false
        setRealm(-1, true)
      } })
    }
    deps.onRealm?.(p, realm ? realm.chronicleEntries : null, realm && pd ? pd.names[p] : '', changed)
  }
  function syncRealmChip() {
    const pd = history ? politiesOf(history) : null
    realmChip.set(realm && pd && director.on ? pd.names[realm.polity] : null, realm && pd ? pd.css[realm.polity] : undefined)
  }
  /** The realm's end: the story passes to its successor (the seat's next realm while seated), else to the whole world. */
  function realmEnded(year: number) {
    // lane Z4: followed for a while from a caption: the world again, between two captions
    if (realm && year >= followUntil && director.state === DirectorState.Idle) {
      followUntil = Infinity
      followWar = null
      backToWorld()
      return
    }
    if (!realm || !history || year < realm.endYear) return
    // lane W6 (play-test 4: a realm's end had no caption): its last captions are told before the story passes on
    if (deps.timeline.playing && (director.state === DirectorState.Lead || director.state === DirectorState.Dwell)) return
    const pd = politiesOf(history)
    if (!pd) return
    const old = pd.names[realm.polity]
    const seatNext = !realmExplicit ? seatRealm(year + 1) : -1
    const next = seatNext >= 0 && seatNext !== realm.polity ? { polity: seatNext, why: 'seat' as const } : realm.successor
    if (!next) {
      setRealm(-1, false)
      realmChip.note(`${old} is no more: following the world`, 6)
      return
    }
    setRealm(next.polity, false)
    realmChip.note(handoverLine(pd.names[next.polity], next.why), 7) // (lane W3: in the words of the realm's own end)
  }
  if (realmWanted >= 0 || realmWanted === REALM_AUTO) pendingOn = true

  let tickYear = 0
  let tickAt = performance.now()
  let captionBattle = false
  /** lane Y1: following was suspended by a throne scene. */
  let staged = false
  /** n4b: Show me on a decision card: resume following once this says the card has closed. */
  let peekOpen: (() => boolean) | null = null
  const api: StoryView = {
    director,
    commit(h, w, ix, extend) {
      history = h
      world = w
      index = ix
      drama = worldDrama = h && ix ? buildStaticDrama(ix, createDramaCtx(h)) : null
      const bd = h ? battlesOf(h) : null
      // (lane Y4: of a part, its "greatest" battle is any skirmish: a siege of 400 men took the screen for half a minute)
      topBattles = bd && deps.openBattle && !deps.partial?.() ? Array.from({ length: h!.battles.count }, (_, b) => b).filter((b) => bd.siegeOf[b] < 0 || bd.sieges[bd.siegeOf[b]].rows[bd.sieges[bd.siegeOf[b]].rows.length - 1] === b).sort((a, b) => battleWeight(bd.B, b) - battleWeight(bd.B, a) || a - b).slice(0, TOP_BATTLES) : []
      if (!extend) {
        replayed.clear()
        hideCap()
        card.clearNotices()
        told = []
        owed.clear()
        lookKinds.length = 0
        lookPlaces.clear()
        followUntil = Infinity
        followWar = null
      }
      rebuildPlan()
      if (pro && extend) regrowPrologue()
      else if (pro) endPrologue()
      if (!h && director.on) setFollow(false)
    },
    setFocus(polities) {
      const next = new Set(polities.filter((p) => p >= 0))
      const key = [...next].sort((a, b) => a - b).join(',')
      if (key === focusKey) return
      focusKey = key
      focus = next
      if (worldDrama) rebuildPlan()
    },
    resumeAfter(stillOpen) {
      peekOpen = director.on ? stillOpen : null
    },
    get veiledYear() { return veiled && history && ctxBattle >= 0 ? history.battles.year[ctxBattle] : Infinity },
    stageFly(id, dist, seconds, year) {
      const st = history?.settlements[id]
      if (!history || !st) return
      if (director.on && director.state !== DirectorState.Suspended) { staged = true; director.suspend() }
      hideCap()
      flyTo(st.cell, dist, seconds)
      pinCell = st.cell
      pinLabel = townAt(history, id, year)
    },
    stagePulse(id) {
      const st = history?.settlements[id]
      if (st) pulse(st.cell)
    },
    stageEnd() {
      pinCell = -1
      card.hidePin()
      if (staged) { staged = false; if (director.on && director.state === DirectorState.Suspended) director.resume() }
    },
    userMoved: () => {
      turn.active = false
      if (pro) endPrologue()
      director.suspend()
    },
    setFollowOnShow(on) {
      pendingOn = on
      openPaused = false
    },
    tick(dt, year) {
      if (pendingOn && plan && !deps.holding?.()) {
        pendingOn = false
        setFollow(true, !openPaused)
        openPaused = false
        startPrologue() // lane Y4
        if (seatRealm(deps.timeline.year) < 0) window.setTimeout(() => deps.lowerPanels?.(), 0) // (after the panels a followed realm opens)
      }
      stepTurn(dt)
      strip.setRange(deps.timeline.years)
      const wasFf = director.fastForward
      const prevYear = tickYear
      tickYear = year
      // lane W6: captions run on the wall clock. A frame's dt is capped (0.1 s, so the year never leaps on a slow device); with
      // it a caption stayed up for 60 frames, over a minute at one frame a second, and the year looked frozen.
      const now = performance.now()
      const wall = Math.min(WALL_DT_MAX, (now - tickAt) / 1000)
      tickAt = now
      if (pro) {
        heartClock += dt
        tickPrologue(wall, year)
        if (pinCell >= 0) syncPin()
        card.setProgress(pro ? 'Prologue' : '', 'The centuries before the first war, in a few seconds; then normal pace')
        return
      }
      director.tick(Math.max(dt, director.state === DirectorState.Dwell ? wall : 0))
      syncOwed(year)
      syncLook(dt, year)
      if (director.on) {
        heartClock += dt
        // a quiet stretch begins: back to where the people are (lane Z4: unless there is something to look at)
        if (director.fastForward && !wasFf && !look && !looking) heartShot(year, false)
        if (deps.timeline.playing && director.state !== DirectorState.Suspended && year > prevYear && year - prevYear < 50) battlesDue(prevYear, year)
      }
      syncProgress(dt, year)
      realmChip.tick(dt)
      if (realm && director.on) realmEnded(year)
      if (pinCell >= 0) syncPin()
      // n4c (play-test 2: "WAR · 1890" still up at 1900): a caption the view has run well past goes (the director's, as Next)
      if (Number.isFinite(capYear) && Math.abs(year - capYear) > CAPTION_LAG_YEARS && !card.reading) {
        if (director.state === DirectorState.Dwell) director.next()
        else hideCap()
      }
      if (peekOpen && !peekOpen()) {
        peekOpen = null
        if (director.state === DirectorState.Suspended) director.resume()
      }
      if (director.on || notesOn) notices(dt, year)
      if (card.button.disabled !== !plan) syncButton()
    },
    get opening() {
      return !!pro || performance.now() - proEnded < OPENING_MS
    },
    prologueDue: (h) => pendingOn && proMay && !openPaused && realmWanted === -1 && !!buildPrologue(h, politiesOf(h), true) && firstWar(h) < 0,
    debug: () => ({ plan, drama }),
    followRealm(p) {
      setRealm(p ?? -1, true)
      if (plan && !director.on) setFollow(true)
    },
    get realm() {
      return realm ? realm.polity : -1
    },
  }
  if (new URLSearchParams(location.search).get('perf') === '1') {
    // measurement and checks (perf=1): the director's state, the beat it is on, flights made, the plan's size
    ;(window as unknown as { __worldseedStory: unknown }).__worldseedStory = {
      state: () => director.state,
      beat: () => (director.beat >= 0 && plan ? { index: director.beat, year: plan.beatYear[director.beat], entry: plan.beatEntry[director.beat], cell: plan.beatCell[director.beat] } : null),
      flights: () => flights,
      beats: () => (plan ? Array.from(plan.beatYear) : []),
      notes: () => plan?.noteYear.length ?? 0,
      follow: (on: boolean) => setFollow(on),
      secondsLeft: () => ({ model: secondsLeft(deps.timeline.year), pace: pace.k }), // n4b
      realm: () => (realm ? { polity: realm.polity, beats: realm.plan.beatYear.length, end: realm.endYear } : null), // lane N4d
      followRealm: (p: number | null) => api.followRealm(p),
    }
  }
  return api
}
