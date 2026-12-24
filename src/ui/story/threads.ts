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
import { beatKept, buildStoryPlan, type StoryPlan } from './plan.ts'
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
  /** The entries' scores by the cast (what fills a stretch, and the notices, are of its realms too). */
  weighed: Float32Array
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
  return { beats, nov, hold, cast, weighed: sd.score.map((x, n) => (x > 0 ? x * factor(n) : 0)), arcs: { arcOf, phase, payoffOf: Int32Array.from(payoff) } }
}

/** The world's story of `ix` (storyView.ts, watchStats.ts, watchTold.ts). */
export function worldStoryPlan(ix: NotableIndex, sd: StaticDrama, pd: PolitiesData | null, focus?: ReadonlySet<number>): StoryPlan {
  const h = ix.history
  const minor = Uint8Array.from(sd.rep, (i) => (i >= 0 && isTrivia(h, h.events[i]) ? 1 : 0))
  const must = firstWarBeats(ix, sd)
  if (!pd) return buildStoryPlan(sd, ix.notableYear, { focus, until: h.years, arcs: arcEntries(findArcs(h), sd.rep), minor, gaps: WORLD_GAPS, must })
  const c = chooseThreads(ix, pd, sd, minor, focus, must)
  return fewerNotes(h, sd, c.cast, buildStoryPlan({ ...sd, score: c.weighed }, ix.notableYear, { focus, until: h.years, arcs: c.arcs, minor, gaps: WORLD_GAPS, must, chosen: c, hold: c.hold }), focus)
}

/** The notices left of a plan: of the cast (or of the greatest), none that a caption tells, and no more than one per NOTE_YEARS
 * years (119 in 5 minutes before: each another realm's headline). */
const NOTE_YEARS = 30, NOTE_ANY = 30
function fewerNotes(h: History, sd: StaticDrama, cast: Uint8Array, plan: StoryPlan, focus?: ReadonlySet<number>): StoryPlan {
  const same = (n: number, b: number) => {
    const x = h.events[sd.rep[n]], z = h.events[sd.rep[b]]
    if (!x || !z || Math.abs(x.year - z.year) > 1) return false
    return sd.rep[n] === sd.rep[b] || (x.settlement >= 0 && x.settlement === z.settlement) || (sd.cat[n] === sd.cat[b] && (sd.polA[n] === sd.polA[b] || sd.polA[n] === sd.polB[b])) || (warOf(h, x) >= 0 && warOf(h, x) === warOf(h, z))
  }
  const ok = Array.from(plan.noteEntry, (_, k) => k).filter((k) => {
    const n = plan.noteEntry[k], a = sd.polA[n], b = sd.polB[n]
    if (!((a >= 0 && (cast[a] || focus?.has(a))) || (b >= 0 && (cast[b] || focus?.has(b))) || sd.score[n] >= NOTE_ANY)) return false
    return !plan.beatEntry.some((m) => same(n, m))
  })
  const kept: number[] = []
  for (const k of ok.slice().sort((a, b) => plan.noteScore[b] - plan.noteScore[a] || a - b)) if (kept.every((q) => Math.abs(plan.noteYear[q] - plan.noteYear[k]) >= NOTE_YEARS)) kept.push(k)
  kept.sort((a, b) => a - b)
  return { ...plan, noteEntry: Int32Array.from(kept, (k) => plan.noteEntry[k]), noteYear: Float64Array.from(kept, (k) => plan.noteYear[k]), noteScore: Float32Array.from(kept, (k) => plan.noteScore[k]) }
}

/** Whether a beat of `plan` after beat b, kept at `speed`, tells more of war w. */
export function moreOfWar(h: History, sd: StaticDrama, plan: StoryPlan, b: number, speed: number, w: number): boolean {
  for (let i = b + 1; i < plan.beatEntry.length && plan.beatYear[i] <= h.wars.endYear[w] + 1; i++) {
    const e = h.events[sd.rep[plan.beatEntry[i]]]
    if (!e || !beatKept(plan, i, speed)) continue
    if (warOf(h, e) === w || ((e.type as number) === T.PolityEnded && e.year === h.wars.endYear[w] && (e.value === h.wars.attacker[w] || e.value === h.wars.defender[w]))) return true
  }
  return false
}

/** A followed realm's plan with the rest of war w after `year` in it (its greatest day, its end): "Follow" pressed on a war's caption
 * keeps to that war too. The plan as it is when nothing of the war is to come. */
export function withWar(h: History, plan: StoryPlan, sd: StaticDrama, years: Float64Array, w: number, year: number): StoryPlan {
  const type = (n: number) => h.events[sd.rep[n]].type as number
  const rest = Array.from(sd.rep, (_, n) => n).filter((n) => sd.rep[n] >= 0 && years[n] > year && warOf(h, h.events[sd.rep[n]]) === w)
  const isEnd = (n: number) => type(n) === T.PeaceMade || type(n) === T.WarBankrupt
  const best = (xs: number[]) => xs.reduce((b, n) => (b < 0 || sd.score[n] > sd.score[b] ? n : b), -1)
  const end = best(rest.filter(isEnd)), mid = best(rest.filter((n) => !isEnd(n) && (end < 0 || years[n] < years[end]))), want = [mid, end].filter((n) => n >= 0)
  if (!want.length) return plan
  const rows = Array.from(plan.beatEntry, (n, b) => ({ n, b })).filter((x) => !want.includes(x.n))
  for (const n of want) rows.push({ n, b: -1 })
  rows.sort((a, b) => a.n - b.n)
  const flag = (xs: Uint8Array | undefined, held: number) => Uint8Array.from(rows, (x) => (x.b < 0 ? held : (xs?.[x.b] ?? 0)))
  return {
    ...plan,
    beatEntry: Int32Array.from(rows, (x) => x.n),
    beatYear: Float64Array.from(rows, (x) => years[x.n]),
    beatScore: Float32Array.from(rows, (x) => (x.b < 0 ? sd.score[x.n] : plan.beatScore[x.b])),
    beatProminence: Float32Array.from(rows, (x) => (x.b < 0 ? Infinity : plan.beatProminence[x.b])),
    beatCell: Int32Array.from(rows, (x) => sd.cell[x.n]),
    beatScale: Uint8Array.from(rows, (x) => sd.scale[x.n]),
    beatMust: flag(plan.beatMust, 1),
    ...(plan.beatHold ? { beatHold: flag(plan.beatHold, 0) } : {}),
    ...(plan.beatFill ? { beatFill: flag(plan.beatFill, 0) } : {}),
    ...(plan.beatTurn ? { beatTurn: flag(plan.beatTurn, 0) } : {}),
  }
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
    case T.RulerAcceded: case T.ReignEnded: add(h.rulers?.[e.value]?.polity ?? -1); return out
    case T.DynastyFounded: case T.DynastyEnded: add(h.rulers?.[e.extra ?? -1]?.polity ?? -1); return out // (its throne's, not its town's owner before)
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
    case T.DynastyFounded: return h.rulers?.[e.extra ?? -1]?.polity === p ? `came under House ${h.dynasties?.[e.value]?.name ?? ''} in ${y}` : null
    case T.DynastyEnded: return h.rulers?.[e.extra ?? -1]?.polity === p ? `lost its ruling house in ${y}` : null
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
  for (const seen = new Set<number>(); q >= 0 && q < rd.R && k <= 3 && !seen.has(q); q = rd.rulers[q].parent, k++) {
    seen.add(q)
    if (!named(q)) continue
    const f = x.female
    const kin = k === 1 ? (f ? 'daughter' : 'son') : k === 2 ? (f ? 'granddaughter' : 'grandson') : (f ? 'great-granddaughter' : 'great-grandson')
    return `${us}, on the throne of ${rd.pd.names[p]}, is ${rd.title[q]}’s ${kin}`
  }
  return null
}

/** How war w came out, in words. */
function outcome(h: History, pd: PolitiesData, w: number, full = true): string {
  const W = h.wars, a = pd.names[W.attacker[w]], d = pd.names[W.defender[w]]
  const n = W.taken[w], towns = full && n > 0 ? `, ${plural(n, 'town')} changing hands` : ''
  switch (W.outcome[w]) {
    case WarOutcome.AttackerGains: return `${a} comes out ahead${towns}`
    case WarOutcome.DefenderGains: return `${d} comes out ahead${towns}`
    case WarOutcome.Conquest: return `${a} has taken all of ${d}`
    case WarOutcome.Tribute: return `${d} pays tribute to ${a}`
    case WarOutcome.Vassalage: return `${d} bows to ${a}`
    case WarOutcome.Reunified: return 'the realm is whole again'
    default: return `neither side wins${towns}`
  }
}

/** Realm p's own trouble that event e is, for "the third time": 0 none, 1 a ruler thrown down, 2 a default, 3 a civil war. */
function trouble(h: History, pd: PolitiesData, p: number, e: HistoryEvent): number {
  switch (e.type as number) {
    case T.ReignEnded: return h.rulers?.[e.value]?.polity === p && (e.extra === ReignEnd.Overthrown || e.extra === ReignEnd.Deposed) ? 1 : 0
    case T.CrownDefault: return e.value === p || (e.settlement >= 0 && capitalAt(pd, p, e.year) === e.settlement) ? 2 : 0
    case T.CivilWar: return e.value >= 0 && e.value < h.wars.count && h.wars.defender[e.value] === p ? 3 : 0
  }
  return 0
}
const TROUBLE = ['', 'a ruler of $ is thrown down', '$ fails its lenders', 'civil war breaks out in $']
const KIN = /’s (great-)?(grand)?(son|daughter)/

export interface LineOptions {
  /** The realms that carry the story (castOf): introduced at their first caption. */
  cast?: Uint8Array
  /** The realm followed (every caption is about it: that is not said). */
  focus?: number
  /** Whether a later caption tells more of war w (else the last word on it is said here). */
  moreOf?(war: number): boolean
}

/** The most characters of a gold line: two lines of a phone's strip (390 px). */
export const LINE_MAX = 94
const OPENS = new Set<number>([T.WarDeclared, T.CivilWar, T.SuccessionWar, T.HolyWar, T.OathBroken, T.GeneralRose])
/** The war whose end no caption will tell once event i's is gone (-1 none): the view says it when its last year comes (warEndLine),
 * never before; a caption of that very year says it itself, unless it is the war's start. */
export function warEndOwed(h: History, i: number, moreOf: (war: number) => boolean): number {
  const e = h.events[i], w = warOf(h, e), t = e.type as number
  if (w < 0 || t === T.PeaceMade || t === T.WarBankrupt || h.wars.endYear[w] < e.year || (h.wars.endYear[w] === e.year && !OPENS.has(t))) return -1
  return moreOf(w) ? -1 : w
}
/** "The war of 884 is over: Lirkati comes out ahead, 2 towns changing hands". */
export const warEndLine = (h: History, pd: PolitiesData, w: number) => `The war of ${h.wars.startYear[w]} is over: ${outcome(h, pd, w)}`

/** The sentences event `i` adds for a viewer told `told` (in the order shown); `text`: the caption's own words. null: nothing to add. */
export function threadLine(h: History, pd: PolitiesData, told: readonly Told[], i: number, text: string, opts: LineOptions = {}): ThreadLine | null {
  const e = h.events[i], y = e.year, W = h.wars, focus = opts.focus ?? -1, type = e.type as number
  const before = told.filter((t) => t.event !== i && t.event >= 0 && t.year <= y)
  const evs = before.map((t) => h.events[t.event])
  const w = warOf(h, e), rd = rulersOf(h)
  const out: string[] = []
  let again = false
  /** The first of the wordings that still fits (the fullest first). */
  const say = (s: string | readonly string[], ref: boolean) => {
    const x = (typeof s === 'string' ? [s] : s).find((v) => out.join(' ').length + v.length + 2 <= LINE_MAX)
    if (!x || out.length >= 3) return false
    out.push(`${cap(x)}.`)
    again ||= ref
    return true
  }
  const pols = realmsOf(h, pd, e).filter((p) => p !== focus)
  const met = (p: number) => evs.some((x) => realmsOf(h, pd, x).includes(p))
  /** What was told of p, latest first, one per kind of deed. */
  const deeds = (p: number, but = w) => {
    const xs: string[] = []
    for (let k = evs.length - 1; k >= 0; k--) { if (but >= 0 && warOf(h, evs[k]) === but) continue; const d = deed(h, pd, p, evs[k]); if (d && !xs.some((x) => x.split(' in ')[0] === d.split(' in ')[0])) xs.push(d) }
    return xs
  }
  const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  const openTold = w >= 0 && evs.some((x) => warOf(h, x) === w)
  const ends = w >= 0 && (type === T.PeaceMade || type === T.WarBankrupt)
  const fallen = type === T.PolityEnded ? e.value : -1

  // 1 the war: its turn or its end; which of the two realms' wars it is
  if (ends) {
    const len = y - W.startYear[w]
    const head = `${openTold ? 'So ends' : 'It ends'} the war of ${W.startYear[w]}`, after = len > 0 ? `, after ${plural(len, 'year')}` : ''
    say([`${head}${after}: ${outcome(h, pd, w)}`, `${head}${after}: ${outcome(h, pd, w, false)}`, `${head}: ${outcome(h, pd, w, false)}`, `${head}${after}`], openTold)
  } else if (w >= 0) {
    if (W.endYear[w] === y && !OPENS.has(type) && opts.moreOf && !opts.moreOf(w)) say([`The war of ${W.startYear[w]} ends this year: ${outcome(h, pd, w)}`, `The war of ${W.startYear[w]} ends this year: ${outcome(h, pd, w, false)}`, `The war of ${W.startYear[w]} ends this year`], openTold)
    else if (openTold && y > W.startYear[w]) say(`The war of ${W.startYear[w]} is in its ${nth(y - W.startYear[w] + 1)} year`, true)
    else if (y > W.startYear[w]) say(`The war began in ${W.startYear[w]}`, false)
    if (!openTold && type !== T.CivilWar) {
      const a = W.attacker[w], d = W.defender[w], past: number[] = []
      for (let q = 0; q < W.count; q++) if (q !== w && W.startYear[q] < W.startYear[w] && ((W.attacker[q] === a && W.defender[q] === d) || (W.attacker[q] === d && W.defender[q] === a))) past.push(q)
      if (past.length > 0 && past.length < 12) {
        const l = past[past.length - 1], known = evs.some((x) => past.includes(warOf(h, x)))
        say(`${known ? 'Again these two: their' : 'Their'} ${nth(past.length + 1)} war${W.endYear[l] >= 0 ? `; the last ended in ${W.endYear[l]}` : ''}`, known)
      }
    }
  }
  // 2 the end of a realm: its life, in what was told of it; whom its conqueror took before it
  if (fallen >= 0) {
    const age = y - pd.list[fallen].foundedYear
    const fw = evs.map((x) => warOf(h, x)).find((q) => q >= 0 && W.endYear[q] === y && (W.attacker[q] === fallen || W.defender[q] === fallen))
    const ds = deeds(fallen, fw ?? w)
    if (!ds.length || !say([(ds.length > 1 ? [ds[ds.length - 1], ds[0]] : ds), [ds[ds.length - 1]], [ds[0]]].map((x) => `${pd.names[fallen]} ${join(x)}; it stood ${plural(age, 'year')}`), true)) say(`${pd.names[fallen]} had stood ${plural(age, 'year')}`, false)
    if (fw !== undefined) say(`So ends the war of ${W.startYear[fw]}`, true)
    const taker = pols.find((p) => p !== fallen)
    const prey = taker === undefined ? [] : evs.filter((x, k) => evs.indexOf(x) === k && (x.type as number) === T.PolityEnded && x.value !== fallen && realmsOf(h, pd, x).includes(taker)).map((x) => pd.names[x.value])
    if (taker !== undefined && prey.length) say([3, 2, 1].map((k) => `${pd.names[taker]} has swallowed ${join(prey.slice(-k))} before it`), true)
  }
  // 3 a throne taken: the house that held it, and who has it now
  const old = !rd ? undefined : type === T.ReignEnded && trouble(h, pd, pols[0] ?? focus, e) === 1 ? rd.rulers[e.value] : type === T.DynastyEnded ? rd.rulers[e.extra ?? -1] : undefined
  if (rd && old) {
    const next = rd.rulers.find((x) => x.predecessor === old.id)
    const house = (d: number) => rd.dynasties[d]?.name ?? ''
    if (next && next.dynasty >= 0 && old.dynasty >= 0 && next.dynasty !== old.dynasty && !text.includes(house(next.dynasty))) {
      let first = old
      for (let q = old.predecessor; q >= 0 && rd.rulers[q].dynasty === old.dynasty; q = rd.rulers[q].predecessor) first = rd.rulers[q]
      say(`House ${house(old.dynasty)} had held the crown since ${first.acceded}; ${rd.title[next.id]} of House ${house(next.dynasty)} ${type === T.DynastyEnded && next.how !== AccessionHow.Usurped ? 'has it now' : 'takes it'}`, before.some((t) => word(t.text, `House ${house(old.dynasty)}`)))
    }
  }
  // the same trouble again (counted in the record, from the first time it was told)
  for (const p of pols) {
    const k = trouble(h, pd, p, e), f = k ? evs.find((x) => trouble(h, pd, p, x) === k && x.year < y) : undefined
    if (!f) continue
    const ys = new Set<number>()
    for (const x of h.events) { if (x.year > y) break; if (x.year >= f.year && trouble(h, pd, p, x) === k) ys.add(x.year) }
    say(`The ${nth(ys.size)} time since ${f.year} that ${TROUBLE[k].replace('$', pd.names[p])}`, true)
  }
  // 4 a person of the blood of one already named (not twice running)
  if (rd && !before.slice(-2).some((t) => KIN.test(t.text))) for (const p of [...pols, ...(focus >= 0 ? [focus] : [])]) { if (p === fallen) continue; const k = kinOf(rd, p, y, before, text); if (k && say(k, true)) break }
  // 5 a realm met before (a war's own chapters say it in 1)
  if (!openTold && out.length < 2) for (const p of pols) {
    if (p === fallen || !met(p) || out.some((s) => s.includes(pd.names[p]) && again)) continue
    const ds = deeds(p).filter((d) => { const y0 = d.match(/\d+$/)?.[0]; return (!y0 || !out.some((s) => s.includes(y0))) && !before.slice(-4).some((t) => t.text.includes(d)) }) // (no year twice, nor what was just said)
    const last = evs.reduce<HistoryEvent | null>((a, x) => (realmsOf(h, pd, x).includes(p) ? x : a), null)
    if (ds.length) say(evs.length % 2 || !last || deed(h, pd, p, last) !== ds[0] ? `${pd.names[p]} again: it ${ds[0]}` : `We last met ${pd.names[p]} when it ${ds[0]}`, true)
  }
  // 6 a realm of the cast, or a side of a war, the first time: who they are
  if (!openTold) {
    const fresh = pols.filter((p) => p !== fallen && !met(p) && (opts.cast?.[p] || w >= 0))
    const who = fresh.slice(0, 2).map((p) => {
      const s = snapAfter(pd, y), k = statIndex(pd, p, s), r = rd ? reignAt(rd, p, y) : -1
      const pop = k >= 0 ? pd.alivePop[k] : 0
      if (!(pop > 0)) return []
      const a = tierWord(pd, p, tierAt(pd, p, s), y).toLowerCase()
      return [`${pd.names[p]}: ${/^[aeiou]/.test(a) ? 'an' : 'a'} ${a} of some ${about(pop)}${r >= 0 ? ` under ${rd!.title[r]}` : ''}`, `${pd.names[p]}: ${about(pop)} people${r >= 0 ? ` under ${rd!.title[r]}` : ''}`]
    }).filter((x) => x.length)
    if (who.length) say([who.map((x) => x[0]).join('; '), who.map((x) => x[1]).join('; '), ...who[0]], false)
  }
  return out.length ? { text: out.join(' '), again } : null
}
const nth = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`
