// lane Z4 (AI play-test #6: eight "Quiet years" in five minutes, "unrelated headlines"). The world's story as a few threads
// instead of a list. Two halves, both read from the History, pure and DOM-free:
//
// 1. chooseThreads: WHICH entries the world's plan tells. A small cast of realms carries the story (the realms with the most to
//    tell, two or three alive at a time); a war is told whole (its start, its turn, its end) before the next thread opens; a
//    realm of the cast is seen founded, and its fall is always told. plan.ts takes the choice (PlanOptions.chosen) and does the
//    rest as before (speeds, stretches, notices).
// 2. threadLine: the sentence a caption adds when it touches something ALREADY TOLD to this viewer ("Lirkan again: it took Lio Mo
//    in 731", "So ends the war of 701", "Tezu is Uri's grandson"), or the few words that introduce a realm the first time.
import { AccessionHow, EventType, ReignEnd, WarOutcome, type History, type HistoryEvent } from '../../contract.ts'
import { townAt } from '../battlesData.ts'
import { formatInt } from '../format.ts'
import { capitalAt, polityAtYear, snapAfter, statIndex, tierAt, tierWord, type PolitiesData } from '../politiesData.ts'
import { rulersOf, type RulersData } from '../rulersData.ts'
import { arcEntries, findArcs } from './arcs.ts'
import type { NotableIndex, StaticDrama } from './drama.ts'
import { buildStoryPlan, type StoryPlan } from './plan.ts'
import { firstWarBeats } from './prologue.ts'
import { isTrivia, WORLD_GAPS } from './watchPace.ts'

const T = EventType

export const THREADS = {
  /** Years between one thread's last chapter and the next one's first, and how far ahead the next is looked for. */
  gMin: 20,
  window: 45,
  /** A thread scores at least this. */
  theta: 6,
  /** Factors: both sides of the cast, one of them, realms but none of the cast, no realm at all (a plague, a faith). */
  both: 1.7,
  one: 1.35,
  none: 0.5,
  free: 0.8,
  /** The realm of the thread before again (the thread goes on), and a third time running. */
  again: 1.2,
  thrice: 0.75,
  /** The cast: at most this many, each alive beside fewer than `beside` others on average, for at least `life` years. */
  cast: 12,
  beside: 2.2,
  life: 80,
  /** A war told in chapters lasts at least this long; a longer one than `long` may have two turns. */
  warYears: 3,
  long: 14,
} as const

/** The war (History.wars) event e belongs to (-1 none). */
export function warOf(h: History, e: HistoryEvent): number {
  let w = -1
  switch (e.type as number) {
    case T.WarDeclared: case T.PeaceMade: case T.Conquered: case T.SiegeLifted: case T.CivilWar: case T.SuccessionWar: case T.HolyWar: case T.WarBankrupt: case T.OathBroken: case T.Betrayal: w = e.value; break
    case T.GeneralRose: case T.GeneralRecalled: w = e.extra ?? -1; break
    case T.BattleFought: case T.BattleJoined: case T.WingDefected: w = e.value >= 0 && e.value < (h.battles?.count ?? 0) ? h.battles.war[e.value] : -1; break
  }
  return w >= 0 && w < h.wars.count ? w : -1
}

/** The realms that carry the story of h: a flag per polity. */
export function castOf(h: History, pd: PolitiesData, sd: StaticDrama, years: Float64Array, until = h.years): Uint8Array {
  const cast = new Uint8Array(pd.count), weight = new Float64Array(pd.count)
  for (let n = 0; n < sd.score.length && years[n] <= until; n++) {
    if (sd.score[n] < 4) continue
    for (const p of [sd.polA[n], sd.polB[n]]) if (p >= 0) weight[p] += Math.min(15, sd.score[n])
  }
  const end = (p: number) => (pd.list[p].endedYear < 0 ? until : Math.min(until, pd.list[p].endedYear))
  const life = (p: number) => end(p) - pd.list[p].foundedYear
  const picked: number[] = []
  for (const p of Array.from(weight, (_, i) => i).sort((a, b) => weight[b] - weight[a] || a - b)) {
    if (picked.length >= THREADS.cast) break
    if (weight[p] <= 0 || life(p) < THREADS.life) continue
    let over = 0
    for (const q of picked) over += Math.max(0, Math.min(end(p), end(q)) - Math.max(pd.list[p].foundedYear, pd.list[q].foundedYear))
    if (over / life(p) > THREADS.beside) continue
    picked.push(p)
    cast[p] = 1
  }
  return cast
}

export interface Chosen {
  beats: number[]
  nov: number[]
  /** Per entry: a chapter that is not passed over at the speeds it is kept. */
  hold: Uint8Array
  /** Wars as arcs, for plan.ts (an opening told has its end told too), the other arcs (arcs.ts) after them. */
  arcs: { arcOf: Int32Array; phase: Uint8Array; payoffOf: Int32Array }
  cast: Uint8Array
}

interface Episode { beats: number[]; from: number; to: number; s: number; war: number }

/** The threads the world's plan tells. */
export function chooseThreads(ix: NotableIndex, pd: PolitiesData, sd: StaticDrama, minor: Uint8Array, focus?: ReadonlySet<number>, must?: Uint8Array): Chosen {
  const h = ix.history, years = ix.notableYear, E = sd.score.length, W = h.wars
  const cast = castOf(h, pd, sd, years)
  const ev = (n: number): HistoryEvent | null => (sd.rep[n] >= 0 ? h.events[sd.rep[n]] : null)
  const type = (n: number) => (ev(n)?.type ?? -1) as number
  const factor = (n: number) => {
    const a = sd.polA[n], b = sd.polB[n], c = (a >= 0 && cast[a] ? 1 : 0) + (b >= 0 && b !== a && cast[b] ? 1 : 0)
    const f = c === 2 ? THREADS.both : c === 1 ? THREADS.one : a < 0 && b < 0 ? THREADS.free : THREADS.none
    return f * (focus && ((a >= 0 && focus.has(a)) || (b >= 0 && focus.has(b))) ? 1.5 : 1)
  }
  // ---- the episodes: each war with its chapters, and every other entry on its own
  const ofWar = new Map<number, number[]>(), ends = new Map<number, number[]>() // (ends: a realm's end, by year)
  for (let n = 0; n < E; n++) {
    const e = ev(n)
    if (!e || !(sd.score[n] > 0)) continue
    const w = warOf(h, e)
    if (w >= 0) { let a = ofWar.get(w); if (!a) ofWar.set(w, (a = [])); a.push(n) }
    else if (type(n) === T.PolityEnded) { let a = ends.get(e.year); if (!a) ends.set(e.year, (a = [])); a.push(n) }
  }
  const warArcs: { open: number; mid: number[]; end: number }[] = []
  const episodes: Episode[] = []
  const inWar = new Uint8Array(E)
  for (const [w, list] of ofWar) {
    const y0 = W.startYear[w], y1 = W.endYear[w] < 0 ? h.years : W.endYear[w]
    const best = (xs: number[]) => xs.reduce((b, n) => (b < 0 || sd.score[n] > sd.score[b] ? n : b), -1)
    const isEnd = (n: number) => type(n) === T.PeaceMade || type(n) === T.WarBankrupt
    const falls = (ends.get(y1) ?? []).filter((n) => ev(n)!.value === W.attacker[w] || ev(n)!.value === W.defender[w])
    const open = best(list.filter((n) => years[n] <= y0 + 1 && !isEnd(n) && type(n) !== T.BattleFought && type(n) !== T.Conquered))
    const end = falls.length ? best(falls) : best(list.filter((n) => isEnd(n) && years[n] >= y0))
    const top = best([...list, ...falls])
    if (list.every((n) => minor[n]) && !falls.length) continue
    for (const n of list) inWar[n] = 1
    if (open >= 0 && end >= 0 && years[end] - years[open] >= THREADS.warYears) {
      const mid: number[] = []
      const between = list.filter((n) => n !== open && n !== end && !isEnd(n) && years[n] > years[open] && years[n] < years[end] && !minor[n]).sort((a, b) => sd.score[b] - sd.score[a] || a - b)
      for (const n of between) if (mid.length < (years[end] - years[open] >= THREADS.long ? 2 : 1) && mid.every((m) => Math.abs(years[m] - years[n]) >= 4)) mid.push(n)
      mid.sort((a, b) => a - b)
      const beats = [open, ...mid, end]
      episodes.push({ beats, from: years[open], to: years[end], s: Math.max(...beats.map((n) => sd.score[n] * factor(n))) * (mid.length ? 1.15 : 1), war: w })
      warArcs.push({ open, mid, end })
    } else if (top >= 0) episodes.push({ beats: [top], from: years[top], to: years[top], s: sd.score[top] * factor(top), war: w })
  }
  for (let n = 0; n < E; n++) if (sd.score[n] > 0 && !minor[n] && !inWar[n]) episodes.push({ beats: [n], from: years[n], to: years[n], s: sd.score[n] * factor(n), war: -1 })
  episodes.sort((a, b) => a.from - b.from || a.beats[0] - b.beats[0])

  // ---- one thread after the other
  const beats: number[] = [], nov: number[] = []
  const hold = new Uint8Array(E), isBeat = new Uint8Array(E)
  const catAt: { y: number; cat: number; type: number }[] = []
  let prev: number[] = [], prev2: number[] = []
  const variety = (n: number, y: number) => {
    let c = 0, t = 0
    for (let i = catAt.length - 1; i >= 0 && y - catAt[i].y < 700; i--) {
      if (catAt[i].cat === sd.cat[n]) c += Math.exp(-(y - catAt[i].y) / 90)
      if (catAt[i].type === sd.type[n]) t += Math.exp(-(y - catAt[i].y) / 250)
    }
    return (1 + 0.6 * Math.exp(-t)) / (1 + 0.45 * c)
  }
  const polsOf = (x: Episode) => [...new Set(x.beats.flatMap((n) => [sd.polA[n], sd.polB[n]]))].filter((p) => p >= 0)
  const take = (x: Episode, s: number) => {
    for (const n of x.beats) if (!isBeat[n]) { beats.push(n); nov.push(n === x.beats[0] ? Math.max(s, 0.01) : Math.max(0.01, 0.8 * s)); isBeat[n] = 1; if (x.beats.length > 1) hold[n] = 1 }
    const lead = x.beats.reduce((a, n) => (sd.score[n] > sd.score[a] ? n : a), x.beats[0])
    catAt.push({ y: x.from, cat: sd.cat[lead], type: sd.type[lead] })
    prev2 = prev
    prev = polsOf(x)
  }
  const last = Math.min(h.years, E > 0 ? years[E - 1] : 0)
  let tb = -THREADS.gMin - 1, lo = 0
  while (tb + THREADS.gMin < last) {
    const a = tb + THREADS.gMin, b = a + THREADS.window
    while (lo < episodes.length && episodes[lo].from <= a) lo++
    let best: Episode | null = null, bestS = 0
    for (let i = lo; i < episodes.length && episodes[i].from <= b; i++) {
      const x = episodes[i]
      const lead = x.beats.reduce((m, n) => (sd.score[n] > sd.score[m] ? n : m), x.beats[0])
      const ps = polsOf(x).filter((p) => cast[p])
      const again = ps.some((p) => prev.includes(p)), thrice = ps.some((p) => prev.includes(p) && prev2.includes(p))
      let s = x.s * variety(lead, x.from) * (thrice ? THREADS.thrice : again ? THREADS.again : 1)
      if (must && x.beats.some((n) => must[n])) s += 1e4
      if (s > bestS) { bestS = s; best = x }
    }
    if (best && bestS >= THREADS.theta) { take(best, Math.min(bestS, 100)); tb = best.to } else tb += THREADS.window
  }

  // ---- the cast: seen founded, and its fall told
  const pol = (n: number, p: number) => sd.polA[n] === p || sd.polB[n] === p
  const put = (n: number, s: number) => { let k = beats.length; while (k > 0 && beats[k - 1] > n) k--; beats.splice(k, 0, n); nov.splice(k, 0, s); isBeat[n] = 1 }
  const drop = (n: number) => { const k = beats.indexOf(n); if (k >= 0) { beats.splice(k, 1); nov.splice(k, 1); isBeat[n] = 0; hold[n] = 0 } }
  beats.map((n, i) => [n, nov[i]] as const).sort((a, b) => a[0] - b[0]).forEach(([n, s], i) => { beats[i] = n; nov[i] = s })
  const birth = new Map<number, number>(), death = new Map<number, number>()
  for (let n = 0; n < E; n++) {
    if (!(sd.score[n] > 0)) continue
    const t = type(n), e = ev(n)
    if ((t === T.PolityFounded || t === T.Seceded) && !birth.has(e!.value)) birth.set(e!.value, n)
    else if (t === T.PolityEnded) death.set(e!.value, n)
  }
  const near = (y: number, d: number) => beats.filter((n) => Math.abs(years[n] - y) <= d)
  for (let p = 0; p < pd.count; p++) {
    const told = beats.filter((n) => pol(n, p)).length
    if (!cast[p] ? told < 2 : told < 1) continue
    const d = death.get(p)
    if (d !== undefined && !isBeat[d]) {
      // (whatever lone caption stood at that very time gives way to it)
      for (const n of near(years[d], 1)) if (!hold[n] && !must?.[n]) drop(n)
      put(d, Math.max(8, sd.score[d]))
      hold[d] = 1
    }
    const b = birth.get(p)
    if (cast[p] && b !== undefined && !isBeat[b] && near(years[b], 7).length === 0) put(b, sd.score[b])
  }

  // ---- arcs for plan.ts: the wars, then the others where no war claims the entry
  const base = arcEntries(findArcs(h), sd.rep)
  const arcOf = base.arcOf.slice(), phase = base.phase.slice()
  const payoff = Array.from(base.payoffOf)
  for (const w of warArcs) {
    const k = payoff.length
    for (const n of [w.open, ...w.mid, w.end]) { if (arcOf[n] >= 0 && payoff[arcOf[n]] === n) payoff[arcOf[n]] = -1; arcOf[n] = k }
    phase[w.open] = 0
    for (const n of w.mid) phase[n] = 2
    phase[w.end] = 3
    payoff.push(isBeat[w.open] ? w.end : -1)
  }
  return { beats, nov, hold, cast, arcs: { arcOf, phase, payoffOf: Int32Array.from(payoff) } }
}

/** The world's story of `ix` (storyView.ts, watchStats.ts, watchTold.ts). */
export function worldStoryPlan(ix: NotableIndex, sd: StaticDrama, pd: PolitiesData | null, focus?: ReadonlySet<number>): StoryPlan {
  const h = ix.history
  const minor = Uint8Array.from(sd.rep, (i) => (i >= 0 && isTrivia(h, h.events[i]) ? 1 : 0))
  const must = firstWarBeats(ix, sd)
  if (!pd) return buildStoryPlan(sd, ix.notableYear, { focus, until: h.years, arcs: arcEntries(findArcs(h), sd.rep), minor, gaps: WORLD_GAPS, must })
  const c = chooseThreads(ix, pd, sd, minor, focus, must)
  return buildStoryPlan(sd, ix.notableYear, { focus, until: h.years, arcs: c.arcs, minor, gaps: WORLD_GAPS, must, chosen: c, hold: c.hold })
}

// ---------- the words ----------

/** A caption as this viewer was shown it. */
export interface Told {
  /** History.events index. */
  event: number
  year: number
  /** All the words of the caption (whom it named). */
  text: string
}
export interface ThreadLine {
  text: string
  /** It refers to something told before (false: it introduces a realm). */
  again: boolean
}

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const about = (x: number) => formatInt(x < 1000 ? Math.max(10, Math.round(x / 10) * 10) : x < 1e5 ? Math.round(x / 100) * 100 : Math.round(x / 1e4) * 1e4)
const plural = (n: number, w: string) => `${formatInt(n)} ${w}${n === 1 ? '' : 's'}`

/** The realms event e is about. */
export function realmsOf(h: History, pd: PolitiesData, e: HistoryEvent): number[] {
  const out: number[] = []
  const add = (p: number) => { if (p >= 0 && p < pd.count && !out.includes(p)) out.push(p) }
  const w = warOf(h, e)
  switch (e.type as number) {
    case T.PolityFounded: case T.PolityEnded: case T.Partitioned: case T.Seceded: add(e.value); break
    case T.RulerAcceded: case T.ReignEnded: add(h.rulers?.[e.value]?.polity ?? -1); break
  }
  if (w >= 0) { add(h.wars.attacker[w]); add(h.wars.defender[w]) }
  const y = Math.max(0, e.year - 1)
  if (e.settlement >= 0 && e.settlement < h.settlements.length) add(polityAtYear(pd, e.settlement, y))
  if (e.other >= 0 && e.other < h.settlements.length && w < 0) add(polityAtYear(pd, e.other, y))
  return out
}

/** What realm p did or suffered in event e, in the past tense without its subject ("took Lio Mo in 731"); null: nothing to say of p. */
export function deed(h: History, pd: PolitiesData, p: number, e: HistoryEvent): string | null {
  const y = e.year, W = h.wars, w = warOf(h, e)
  const nm = (q: number) => (q >= 0 && q < pd.count ? pd.names[q] : 'another realm')
  const town = e.settlement >= 0 && e.settlement < h.settlements.length ? townAt(h, e.settlement, y) : ''
  const at = (id: number) => (id >= 0 && id < h.settlements.length ? polityAtYear(pd, id, Math.max(0, y - 1)) : -1)
  const att = w >= 0 && W.attacker[w] === p, def = w >= 0 && W.defender[w] === p
  const foe = att ? W.defender[w] : def ? W.attacker[w] : -1
  switch (e.type as number) {
    case T.PolityFounded: case T.Seceded: {
      if (e.value === p) { const o = at(e.other); return o >= 0 && o !== p ? `broke away from ${nm(o)} in ${y}` : `was founded in ${y}` }
      return at(e.other) === p ? `lost ${nm(e.value)} in ${y}` : null
    }
    case T.WarDeclared: case T.OathBroken: case T.HolyWar: case T.SuccessionWar: return att ? `made war on ${nm(foe)} in ${y}` : def ? `was attacked by ${nm(foe)} in ${y}` : null
    case T.CivilWar: return def ? `was torn by civil war in ${y}` : att ? `rose against ${nm(foe)} in ${y}` : null
    case T.PeaceMade: {
      if (!att && !def) return null
      const o = W.outcome[w], aWon = o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || o === WarOutcome.Tribute || o === WarOutcome.Vassalage
      if (aWon) return att ? `won its war with ${nm(foe)} in ${y}` : `lost its war with ${nm(foe)} in ${y}`
      if (o === WarOutcome.DefenderGains) return def ? `beat off ${nm(foe)} in ${y}` : `lost its war on ${nm(foe)} in ${y}`
      return `fought ${nm(foe)} to no end until ${y}`
    }
    case T.WarBankrupt: return at(e.settlement) === p ? `ran out of money for its war in ${y}` : att || def ? `outlasted ${nm(foe)}’s treasury in ${y}` : null
    case T.Conquered: {
      if (!att && !def) return null
      return at(e.settlement) === p ? `lost ${town} in ${y}` : `took ${town} in ${y}`
    }
    case T.BattleFought: {
      const B = h.battles, b = e.value
      if (!B || b < 0 || b >= B.count || (B.attacker[b] !== p && B.defender[b] !== p)) return null
      return `${(B.winner[b] === 0) === (B.attacker[b] === p) ? 'won' : 'lost'} the battle at ${townAt(h, B.target[b], y)} in ${y}`
    }
    case T.BecameVassal: {
      if ((e.extra ?? 0) !== 0) return at(e.settlement) === p ? `threw off its overlord in ${y}` : null
      const q = e.value % 1000
      return q === p ? `made ${nm(at(e.settlement))} bow in ${y}` : at(e.settlement) === p ? `bowed to ${nm(q)} in ${y}` : null
    }
    case T.ReignEnded: return h.rulers?.[e.value]?.polity === p && (e.extra === ReignEnd.Overthrown || e.extra === ReignEnd.Deposed) ? `saw its ruler overthrown in ${y}` : null
    case T.RulerAcceded: return h.rulers?.[e.value]?.polity === p && e.extra === AccessionHow.Usurped ? `had its throne seized in ${y}` : null
    case T.GeneralSeized: return at(e.settlement) === p ? `had its throne seized by a general in ${y}` : null
    case T.DynastyFounded: return at(e.settlement) === p || capitalAt(pd, p, y) === e.settlement ? `came under House ${h.dynasties?.[e.value]?.name ?? ''} in ${y}` : null
    case T.DynastyEnded: return at(e.settlement) === p ? `lost its ruling house in ${y}` : null
    case T.CrownDefault: case T.Repudiation: return e.value === p || at(e.settlement) === p ? `failed its lenders in ${y}` : null
    case T.Partitioned: return e.value === p ? `was divided among heirs in ${y}` : null
    case T.Sacked: return at(e.settlement) === p ? `saw ${town} sacked in ${y}` : null
    case T.CityStricken: return at(e.settlement) === p ? `buried the plague dead of ${town} in ${y}` : null
    case T.LandmarkCompleted: return at(e.settlement) === p ? `finished its great work at ${town} in ${y}` : null
    case T.UnionFormed: return at(e.settlement) === p ? `passed under ${nm(at(e.other))}’s crown in ${y}` : at(e.other) === p ? `gained the crown of ${nm(at(e.settlement))} in ${y}` : null
  }
  return null
}

/** The reign of p at `year` (the last begun by then), -1. */
function reignAt(rd: RulersData, p: number, year: number): number {
  const h = rd.history, a = h.reignOffsets[p], b = h.reignOffsets[p + 1]
  let r = -1
  for (let i = a; i < b; i++) { const x = rd.rulers[h.reignIds[i]]; if (x.acceded <= year && (r < 0 || x.acceded >= rd.rulers[r].acceded)) r = x.id }
  return r >= 0 && (rd.rulers[r].ended < 0 || rd.rulers[r].ended >= year) ? r : -1
}
const word = (text: string, name: string) => { const i = text.indexOf(name); return i >= 0 && !/[\p{L}\d]/u.test(text[i + name.length] ?? ' ') && !/ [IVX]/.test(text.slice(i + name.length, i + name.length + 2)) && !/\p{L}/u.test(text[i - 1] ?? ' ') }
/** "Tezu is Uri's grandson": the ruler of p at `year`, of the blood of one already named (null none). */
function kinOf(rd: RulersData, p: number, year: number, told: readonly Told[], text: string): string | null {
  const r = reignAt(rd, p, year)
  if (r < 0) return null
  const x = rd.rulers[r], us = rd.title[r]
  const named = (q: number) => told.some((t) => t.year >= rd.rulers[q].acceded && word(t.text, rd.title[q]))
  if (named(r) && !word(text, us)) return null
  if (named(r)) return x.acceded < year - 1 ? `${us} has now ruled ${plural(Math.round(year - x.acceded), 'year')}` : null
  let q = x.parent, k = 1
  for (const seen = new Set<number>(); q >= 0 && q < rd.R && k <= 6 && !seen.has(q); q = rd.rulers[q].parent, k++) {
    seen.add(q)
    if (!named(q)) continue
    const f = x.female
    const kin = k === 1 ? (f ? 'daughter' : 'son') : k === 2 ? (f ? 'granddaughter' : 'grandson') : k === 3 ? (f ? 'great-granddaughter' : 'great-grandson') : 'descendant'
    return `${us}, on the throne of ${rd.pd.names[p]}, is ${rd.title[q]}’s ${kin}`
  }
  return null
}

/** How war w came out, in words. */
function outcome(h: History, pd: PolitiesData, w: number): string {
  const W = h.wars, a = pd.names[W.attacker[w]], d = pd.names[W.defender[w]]
  const n = W.taken[w], towns = n > 0 ? `, ${plural(n, 'town')} changing hands` : ''
  switch (W.outcome[w]) {
    case WarOutcome.AttackerGains: return `${a} wins${towns}`
    case WarOutcome.DefenderGains: return `${d} wins${towns}`
    case WarOutcome.Conquest: return `${a} has taken all of ${d}`
    case WarOutcome.Tribute: return `${d} pays tribute to ${a}`
    case WarOutcome.Vassalage: return `${d} bows to ${a}`
    case WarOutcome.Reunified: return 'the realm is whole again'
    default: return `neither side wins${towns}`
  }
}

/** The sentences event `i` adds for a viewer told `told` (in the order shown); `text`: the caption's own words; `focus`: the
 * realm followed (every caption is about it: that is not said). null: nothing to add. */
export function threadLine(h: History, pd: PolitiesData, told: readonly Told[], i: number, text: string, cast?: Uint8Array, focus = -1): ThreadLine | null {
  const e = h.events[i], y = e.year, W = h.wars
  const before = told.filter((t) => t.event !== i && t.event >= 0 && t.year <= y)
  const evs = before.map((t) => h.events[t.event])
  const w = warOf(h, e), rd = rulersOf(h)
  const out: string[] = []
  let again = false
  const say = (s: string, ref: boolean) => { if (out.length < 2 && out.join(' ').length + s.length < 190) { out.push(`${cap(s)}.`); again ||= ref; return true } return false }
  const pols = realmsOf(h, pd, e).filter((p) => p !== focus)
  const met = (p: number) => evs.some((x) => realmsOf(h, pd, x).includes(p))
  // the end of a realm: its life, in what was told of it
  const fallen = (e.type as number) === T.PolityEnded ? e.value : -1
  const deeds = (p: number, max: number, notWar: number) => {
    const xs: string[] = []
    for (let k = evs.length - 1; k >= 0 && xs.length < 8; k--) { if (notWar >= 0 && warOf(h, evs[k]) === notWar) continue; const d = deed(h, pd, p, evs[k]); if (d && !xs.includes(d) && !xs.some((x) => x.split(' in ')[0] === d.split(' in ')[0])) xs.push(d) }
    // (the latest, and before it the first told: how it began)
    const pick = xs.length > max ? [xs[0], ...xs.slice(-(max - 1))].slice(0, max) : xs
    return pick.reverse()
  }
  const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  // 1 the war: its turn or its end, when its start was told
  const openTold = w >= 0 && evs.some((x) => warOf(h, x) === w)
  const ends = w >= 0 && ((e.type as number) === T.PeaceMade || (e.type as number) === T.WarBankrupt)
  if (w >= 0 && ends) {
    const len = y - W.startYear[w]
    say(`${openTold ? 'So ends' : 'It ends'} the war of ${W.startYear[w]}${len > 0 ? `, after ${plural(len, 'year')}` : ''}: ${outcome(h, pd, w)}`, openTold)
  } else if (openTold && y > W.startYear[w]) say(`The war of ${W.startYear[w]} is in its ${nth(y - W.startYear[w] + 1)} year`, true)
  if (fallen >= 0) {
    const ds = deeds(fallen, 3, -1), age = y - pd.list[fallen].foundedYear
    const fw = evs.map((x) => warOf(h, x)).find((q) => q >= 0 && W.endYear[q] === y && (W.attacker[q] === fallen || W.defender[q] === fallen))
    if (ds.length) say(`${pd.names[fallen]} ${join(ds)}; it stood ${plural(age, 'year')}`, true)
    else say(`${pd.names[fallen]} had stood ${plural(age, 'year')}`, false)
    if (fw !== undefined) say(`So ends the war of ${W.startYear[fw]}`, true)
  }
  // 2 a person of the blood of one already named
  if (rd) for (const p of [...pols, ...(focus >= 0 ? [focus] : [])]) { if (p === fallen) continue; const k = kinOf(rd, p, y, before, text); if (k && say(k, true)) break }
  // 3 a realm met before (not in this war's own chapters, which 1 tells)
  if (!openTold) for (const p of pols) {
    if (p === fallen || !met(p) || out.length >= 2) continue
    const ds = deeds(p, 2, w)
    if (ds.length) say(`${pd.names[p]} again: it ${join(ds)}`, true)
  }
  // 4 a realm of the cast, or a side of a war, the first time: who they are
  if (!openTold) {
    const fresh = pols.filter((p) => p !== fallen && !met(p) && (cast?.[p] || w >= 0))
    const who = fresh.slice(0, 2).map((p) => {
      const s = snapAfter(pd, y), k = statIndex(pd, p, s), r = rd ? reignAt(rd, p, y) : -1
      const pop = k >= 0 ? pd.alivePop[k] : 0
      if (!(pop > 0)) return ''
      const a = tierWord(pd, p, tierAt(pd, p, s), y).toLowerCase()
      return `${pd.names[p]} is ${/^[aeiou]/.test(a) ? 'an' : 'a'} ${a} of some ${about(pop)} people${r >= 0 ? ` under ${rd!.title[r]}` : ''}`
    }).filter(Boolean)
    if (who.length) say(who.join('; '), false)
  }
  return out.length ? { text: out.join(' '), again } : null
}
const nth = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`
