// lane Y4 (AI play-test #5: "watching is pretty and slow; I would have left at about two minutes": seed 509052's first realm at
// 2:59, its first war at 5:15). The world's story opens with a prologue: the centuries before the first war go by in some
// fourteen seconds under three spoken lines (who lived there, the first realm, how things stood on the eve of the war), then
// normal pace. Nothing is left out of the record: the lines say which years they cover and "From year 0" plays every year.
// Every sentence is read from the History. DOM-free; storyView.ts plays it, prologue.test.ts and runs' scripts measure it.

import { AccessionHow, EventType, type History, type HistoryEvent } from '../../contract.ts'
import { describeEvent, formatInt } from '../format.ts'
import { townAt as townNow } from '../battlesData.ts'
import { capitalAt, polityLives, type PolitiesData } from '../politiesData.ts'
import { withEventNames } from '../renamingData.ts'
import type { NotableIndex, StaticDrama } from './drama.ts'

export const PROLOGUE = {
  /** Seconds of each line: the first sweeps to the first realm, the second on to the eve, the third lets the eve pass slowly. */
  seconds: [5, 5, 4.5] as readonly number[],
  /** Of a run still being simulated (a phone): seconds a line, up to the first realm and after it. */
  earlySeconds: 3.2,
  partSeconds: 4.5,
  /** The prologue ends this many years before the first war, on whose place the camera already is: its caption is next. (12 at
   * first, the director's lead: on a slow device, whose frames move the year little, those took ten seconds.) */
  eve: 2,
  /** The third line's years: it plays by from this many before the end. */
  lastYears: 10,
  /** No prologue when the first war comes sooner than this (it is near enough at the normal pace). */
  least: 150,
  /** What came of the first war is told when it came within this many years. */
  after: 12,
} as const

export interface PrologueLine {
  /** The year the line opens at. */
  from: number
  title: string
  body: string
  /** The settlement the camera goes to (-1: stay). */
  place: number
  /** lane Z4: the event it tells (History.events index), for the captions that come back to it. */
  event?: number
}
export interface Prologue {
  /** The year normal pace takes over. */
  to: number
  /** The first war's event (History.events index). */
  war: number
  lines: PrologueLine[]
  /** The history shown is a part, its first war not in yet: the last lines wait with it. */
  partial: boolean
  /** The first realm's line (-1 none). */
  realm: number
  /** Seconds of the first line instead of its own (a line already up when the rest came in). */
  sweep?: number
}

const T = EventType
/** The world's first war between realms or within one (events index, -1 none yet). */
export function firstWar(h: History): number {
  for (let i = 0; i < h.events.length; i++) { const t = h.events[i].type as number; if (t === T.WarDeclared || t === T.CivilWar) return i }
  return -1
}
/** The chronicle entry that tells event i: the one that holds it (-1). */
export function entryOfEvent(ix: NotableIndex, i: number): number {
  for (let k = 0; k < ix.notableKind.length; k++) for (let q = ix.notableOffsets[k]; q < ix.notableOffsets[k + 1]; q++) if (ix.notableMembers[q] === i) return k
  return -1
}

/**
 * The beats the world's story always tells (plan.ts `must`): its first war, and what came of it: that war's greatest battle or
 * fallen town in the years just after. undefined: no war yet.
 */
export function firstWarBeats(ix: NotableIndex, sd: Pick<StaticDrama, 'score' | 'rep'>): Uint8Array | undefined {
  const h = ix.history, i = firstWar(h), n = i >= 0 ? entryOfEvent(ix, i) : -1
  if (n < 0 || !(sd.score[n] > 0)) return undefined
  const must = new Uint8Array(sd.score.length)
  must[n] = 1
  const w = h.events[i].value, y = h.events[i].year
  let best = -1
  for (let k = 0; k < sd.rep.length; k++) {
    const e = sd.rep[k] >= 0 ? h.events[sd.rep[k]] : null
    if (!e || e.year <= y || e.year > y + PROLOGUE.after || !(sd.score[k] > 0)) continue
    const t = e.type as number
    if (!(t === T.Conquered && e.value === w) && !(t === T.BattleFought && h.battles?.war[e.value] === w)) continue
    if (best < 0 || sd.score[k] > sd.score[best]) best = k
  }
  if (best >= 0) must[best] = 1
  return must
}

const count = (n: number, one: string, many: string) => `${n === 1 ? 'one' : formatInt(n)} ${n === 1 ? one : many}`
/** "12,300", "some" figures: two or three figures kept. */
const round = (x: number) => formatInt(x < 1000 ? Math.round(x / 10) * 10 : x < 1e5 ? Math.round(x / 100) * 100 : Math.round(x / 1e4) * 1e4)
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)

/** People alive and settlements at `year` (the snapshot at or before it). */
function worldAt(h: History, year: number): { places: number; people: number } {
  const N = h.settlements.length, s = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval)))
  let places = 0, people = 0
  for (let i = 0; i < N; i++) { const p = h.population[s * N + i]; if (p > 0) { places++; people += p } }
  return { places, people }
}

/** Line 1: who lived there at the start. */
function firstLine(h: History, realm: HistoryEvent | null): PrologueLine {
  const w = worldAt(h, 0)
  const peoples = new Set(h.settlements.filter((s) => s.foundedYear <= 0).map((s) => s.people)).size
  const until = realm ? ` It stays so for ${formatInt(realm.year)} years.` : ''
  return { from: 0, title: 'Before the first crown', body: `Year 0: ${count(w.places, 'settlement', 'settlements')} of ${count(peoples, 'people', 'peoples')}, some ${round(w.people)} people in all. There is no king anywhere.${until}`, place: -1 }
}
/** Line 2: the first realm. */
function realmLine(h: History, pd: PolitiesData, e: HistoryEvent): PrologueLine {
  const text = withEventNames(e.year, () => describeEvent(h, e))
  const heir = h.rulers?.find((r) => r.polity === e.value && r.acceded === e.year)
  return { from: e.year, title: `${e.year}: the first realm`, body: `${text}.${heir ? ` Its first ruler is ${heir.name}.` : ''}`, place: capitalAt(pd, e.value, e.year) >= 0 ? capitalAt(pd, e.value, e.year) : e.settlement, event: h.events.indexOf(e) }
}
/** lane Y4: on a phone the first war is still being simulated while the prologue plays: more of what the early years hold, so that
 * something is always told. Before the first realm: the first peoples to meet. */
function earlyLines(h: History, before: number): PrologueLine[] {
  const e = h.events.find((x) => (x.type as number) === T.FirstContact)
  if (!e || e.year < 40 || e.year > before - 40) return []
  return [{ from: e.year, title: `${e.year}: strangers meet`, body: `${withEventNames(e.year, () => describeEvent(h, e))}: the first two of the world’s peoples to know of each other.`, place: e.settlement }]
}
/** And at the end of the part that is in: its largest place, how far the peoples have spread. */
function lateLines(h: History, y: number, y2: number): PrologueLine[] {
  const N = h.settlements.length, s = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)))
  let best = -1
  for (let i = 0; i < N; i++) if (h.population[s * N + i] > 0 && (best < 0 || h.population[s * N + i] > h.population[s * N + best])) best = i
  if (best < 0) return []
  const year = Math.floor(s * h.snapshotInterval), w = worldAt(h, y2), town = withEventNames(year, () => townNow(h, best, year)), w0 = worldAt(h, 0)
  return [
    { from: y, title: `The largest place on earth: ${town}`, body: `By ${year} some ${round(h.population[s * N + best])} people live there.`, place: best },
    { from: y2, title: `${w.places} settlements where there were ${w0.places}`, body: `${round(w0.people)} people have become ${round(w.people)}, and still there has been no war.`, place: -1 },
  ]
}

/** Line 3: the realms on the eve of the first war, and the thrones already taken by force. */
function eveLine(h: History, pd: PolitiesData, from: number, war: HistoryEvent): PrologueLine {
  const y = Math.floor(from)
  let realms = 0
  for (let p = 0; p < pd.count; p++) if (pd.list[p].foundedYear <= y && polityLives(pd, p, y)) realms++
  const taken = (h.rulers ?? []).filter((r) => r.how === AccessionHow.Usurped && r.acceded <= y).length
  const w = worldAt(h, y)
  const s = [`${cap(count(realms, 'realm now rules', 'realms now share'))} a world of ${round(w.people)} people.`]
  if (taken > 0) s.push(`${cap(count(taken, 'throne has', 'thrones have'))} been taken by force.`)
  s.push(war.type === T.CivilWar ? 'No realm has yet gone to war, with another or with itself.' : 'But no realm has yet made war on another.')
  return { from, title: `${y}: the eve of the first war`, body: s.join(' '), place: war.settlement >= 0 && war.settlement < h.settlements.length ? war.settlement : -1 }
}

/**
 * The prologue of history h (null: none, the first war comes soon enough). `partial`: h is the early part of a longer run
 * still being simulated and holds no war yet: the lines it can already say, `to` its end (built again when more is in).
 */
export function buildPrologue(h: History, pd: PolitiesData | null, partial = false): Prologue | null {
  // (merge r6d: the first 500 years of a third of the worlds have no realm, and so no `pd`: their early lines need none)
  if ((!pd && !partial) || h.settlements.length === 0 || h.seat) return null
  const w = firstWar(h)
  if (w < 0 && !partial) return null
  const war = w >= 0 ? h.events[w] : null
  if (war && war.year < PROLOGUE.least) return null
  const to = war ? war.year - PROLOGUE.eve : h.years
  const realm = h.events.find((e) => (e.type as number) === T.PolityFounded && e.year < (war ? to - PROLOGUE.lastYears : to)) ?? null
  const lines = [firstLine(h, realm)]
  if (partial) lines.push(...earlyLines(h, realm ? realm.year : to))
  const at = realm && pd ? lines.length : -1
  if (realm && pd) lines.push(realmLine(h, pd, realm))
  if (partial && !war) { const a = realm ? realm.year : lines[lines.length - 1].from; lines.push(...lateLines(h, Math.round(a + 0.5 * (to - a)), Math.round(a + 0.8 * (to - a)))) }
  if (war && pd) lines.push(eveLine(h, pd, to - PROLOGUE.lastYears, war))
  return { to, war: w, lines, partial, realm: at }
}

const ease = (x: number) => x * x * (3 - 2 * x)
/** The year shown `t` seconds into line `k` of p (from year `a`: the line's own, or where a rebuilt prologue took over), and
 * whether the line is over. The last line of a part never is: it waits for the rest. */
export function prologueYear(p: Prologue, k: number, t: number, a = p.lines[k].from): { year: number; over: boolean } {
  const end = k === p.lines.length - 1
  if (p.war < 0) {
    // (a part: line by line to the realm, then nearer and nearer its end, so that the year still moves while the rest comes)
    const next = end ? p.to : p.lines[k + 1].from, len = k < p.realm ? PROLOGUE.earlySeconds : PROLOGUE.partSeconds
    if (end) return { year: Math.max(a, p.to - 1 - (p.to - 1 - a) * Math.exp(-t / (2 * len))), over: false }
    const x = Math.min(1, t / len)
    return { year: a + (next - a) * x, over: x >= 1 }
  }
  const b = end ? p.to : p.lines[k + 1].from
  const x = Math.min(1, t / (end ? PROLOGUE.seconds[2] : k === 0 && p.sweep ? p.sweep : PROLOGUE.seconds[Math.min(k, 1)]))
  return { year: a + (b - a) * (end ? x : ease(x)), over: x >= 1 }
}
