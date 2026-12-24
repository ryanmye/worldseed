// lane W3: a followed realm's turning points (AI play-test #4: seed 42's Lekosu defaulted in 2193, was usurped in 2194 and
// came under Soldelem's crown in 2279 without a caption that said so; the hand-over read "it kept the capital"). DOM-free.
//
// Which events of a realm are always beats of its story, how much each weighs (TurnWeight, exposed per entry as
// RealmStory.turn and per beat as StoryPlan.beatTurn), what their captions say, and the words of the hand-over. WHEN a beat
// shows stays the plan's and the director's business (plan.ts, director.ts): withTurns only puts the turning points among the
// plan's beats, with a prominence that keeps them at high speeds, and takes out the ordinary beats that would talk over them.

import { AccessionHow, EventType, PolityEnd, ReignEnd, UnionEnd, WarOutcome, type History, type HistoryEvent } from '../../contract.ts'
import { townAt } from '../battlesData.ts'
import { capitalAt, type PolitiesData } from '../politiesData.ts'
import { rulersOf, type RulersData } from '../rulersData.ts'
import type { StoryPlan } from './plan.ts'

export const TurnKind = { None: 0, Default: 1, Usurped: 2, Bowed: 3, CapitalFell: 4, CivilWar: 5, Partitioned: 6, Union: 7, Ended: 8 } as const
export type TurnKind = (typeof TurnKind)[keyof typeof TurnKind]

/** How much a turning point weighs: 3 the realm loses its own crown (a union under another's, its end), 2 the others. */
export const TurnWeight = { None: 0, Major: 2, Final: 3 } as const
const WEIGHT: Record<number, number> = {
  [TurnKind.Default]: 2, [TurnKind.Usurped]: 2, [TurnKind.Bowed]: 2, [TurnKind.CapitalFell]: 2, [TurnKind.CivilWar]: 2, [TurnKind.Partitioned]: 2,
  [TurnKind.Union]: 3, [TurnKind.Ended]: 3,
}
export const turnWeight = (kind: number): number => WEIGHT[kind] ?? 0
/** The least prominence (years, plan.ts) by weight: weight 2 is kept at 4×, weight 3 at 16× (REALM_STORY.promPerSpeed 6). */
export const TURN_PROMINENCE: readonly number[] = [0, 0, 48, 200]
/** The same kind again within this many years is an ordinary story, not a turning point (a crown that defaults every generation). */
export const TURN_AGAIN = 80
/** Ordinary beats this close to a turning point give way to it (DIRECTOR.dwellYears: what plays by while a caption shows). */
export const TURN_CLEAR = 4

const T = EventType
/** The turning point of realm p that event e is (TurnKind.None: none). `rd` null without rulers. */
export function turnOf(h: History, pd: PolitiesData, rd: RulersData | null, p: number, e: HistoryEvent): TurnKind {
  switch (e.type as number) {
    case T.PolityEnded: return e.value === p ? TurnKind.Ended : TurnKind.None
    case T.UnionFormed: return h.unions && h.unions.junior[e.value] === p ? TurnKind.Union : TurnKind.None
    case T.CrownDefault: return e.value === p ? TurnKind.Default : TurnKind.None
    case T.RulerAcceded: return e.extra === AccessionHow.Usurped && rd?.rulers[e.value]?.polity === p ? TurnKind.Usurped : TurnKind.None
    case T.BecameVassal: return e.extra === 0 && e.value < 1000 && e.settlement === capitalAt(pd, p, e.year) && pd.list[p].endedYear !== e.year ? TurnKind.Bowed : TurnKind.None
    case T.Conquered: return e.settlement >= 0 && e.settlement === capitalAt(pd, p, e.year - 1) && pd.list[p].foundedYear < e.year ? TurnKind.CapitalFell : TurnKind.None
    case T.CivilWar: { const W = h.wars; return e.value >= 0 && e.value < W.count && W.defender[e.value] === p ? TurnKind.CivilWar : TurnKind.None }
    case T.Partitioned: return e.value === p ? TurnKind.Partitioned : TurnKind.None
  }
  return TurnKind.None
}

/**
 * The turning points among a realm story's entries (`events[n]`: entry n's event, null for a meanwhile entry): per entry its
 * kind, one a year (the weightiest: a union is also a death, a bow and a house's end) and one of a kind within TURN_AGAIN years.
 */
export function findTurns(h: History, pd: PolitiesData, p: number, events: readonly (HistoryEvent | null)[]): Uint8Array {
  const rd = rulersOf(h)
  const kind = new Uint8Array(events.length)
  const byYear = new Map<number, number>()
  for (let n = 0; n < events.length; n++) {
    const e = events[n]
    const k = e ? turnOf(h, pd, rd, p, e) : TurnKind.None
    if (k === TurnKind.None) continue
    kind[n] = k
    const m = byYear.get(e!.year)
    if (m === undefined || k > kind[m]) { if (m !== undefined) kind[m] = 0; byYear.set(e!.year, n) } else kind[n] = 0
  }
  const last = new Map<number, number>()
  for (let n = 0; n < events.length; n++) {
    if (!kind[n] || kind[n] === TurnKind.Ended || kind[n] === TurnKind.Union) continue
    const y = events[n]!.year
    if (y - (last.get(kind[n]) ?? -Infinity) < TURN_AGAIN) { kind[n] = 0; continue }
    last.set(kind[n], y)
  }
  return kind
}

/** `plan` with every turning point among its beats (beatTurn: their weights) and no ordinary beat within TURN_CLEAR years of one. */
export function withTurns(plan: StoryPlan, turns: Uint8Array, sd: { score: Float32Array; cell: Int32Array; scale: Uint8Array }, years: Float64Array): StoryPlan {
  const at: number[] = []
  for (let n = 0; n < turns.length; n++) if (turns[n]) at.push(n)
  // (per-beat flags the scheduler may add, lane W6's beatMust and beatFill, are carried; a beat it must tell stays)
  const flags = Object.entries(plan).filter((x): x is [string, Uint8Array] => /^beat(Must|Fill)$/.test(x[0]) && x[1] instanceof Uint8Array)
  const must = flags.find(([k]) => k === 'beatMust')?.[1]
  type Row = { n: number; b: number; s: number; prom: number; turn: number }
  const rows: Row[] = []
  for (let b = 0; b < plan.beatEntry.length; b++) {
    const n = plan.beatEntry[b]
    if (!turns[n] && !must?.[b] && at.some((m) => Math.abs(years[m] - years[n]) <= TURN_CLEAR)) continue
    rows.push({ n, b, s: plan.beatScore[b], prom: plan.beatProminence[b], turn: turnWeight(turns[n]) })
  }
  for (const n of at) if (!rows.some((r) => r.n === n)) rows.push({ n, b: -1, s: sd.score[n], prom: 0, turn: turnWeight(turns[n]) })
  for (const r of rows) r.prom = Math.max(r.prom, TURN_PROMINENCE[r.turn])
  rows.sort((a, b) => a.n - b.n) // (entries are in year order)
  return {
    ...plan,
    beatEntry: Int32Array.from(rows, (r) => r.n),
    beatYear: Float64Array.from(rows, (r) => years[r.n]),
    beatScore: Float32Array.from(rows, (r) => r.s),
    beatProminence: Float32Array.from(rows, (r) => r.prom),
    beatCell: Int32Array.from(rows, (r) => sd.cell[r.n]),
    beatScale: Uint8Array.from(rows, (r) => sd.scale[r.n]),
    beatTurn: Uint8Array.from(rows, (r) => r.turn),
    ...Object.fromEntries(flags.map(([k, v]) => [k, Uint8Array.from(rows, (r) => (k === 'beatMust' && r.turn ? 1 : r.b >= 0 ? v[r.b] : 0))])),
  }
}

// ---------- the captions ----------

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const nYears = (n: number) => `${n} year${n === 1 ? '' : 's'}`
const list = (xs: readonly string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
/** The union in which p was the junior in force at `year` or ended that year (-1). */
function unionUnder(h: History, p: number, year: number): number {
  const U = h.unions
  if (!U) return -1
  for (let u = U.count - 1; u >= 0; u--) if (U.junior[u] === p && U.startYear[u] <= year && (U.endYear[u] < 0 || U.endYear[u] >= year)) return u
  return -1
}
/** The reign of p that ended in `year` (the last begun of them), -1. */
function endedReign(rd: RulersData, p: number, year: number): number {
  let best = -1
  for (const r of rd.rulers) if (r.polity === p && r.ended === year && (best < 0 || r.acceded > rd.rulers[best].acceded)) best = r.id
  return best
}
const DEATH: Record<number, string> = {
  [ReignEnd.Natural]: 'died', [ReignEnd.Battle]: 'fell in battle', [ReignEnd.Sack]: 'was killed when the capital fell',
  [ReignEnd.Overthrown]: 'was overthrown and killed', [ReignEnd.Deposed]: 'was driven from the throne', [ReignEnd.Plague]: 'died of the plague', [ReignEnd.Murdered]: 'died suddenly',
}

/** The caption of a turning point of realm p: the event's own words, from the realm's side (null: the chronicle's line does). */
export function turnCaption(h: History, pd: PolitiesData, p: number, kind: number, e: HistoryEvent): { title: string; body: string } | null {
  const us = pd.names[p], y = e.year
  const nameOf = (q: number) => (q >= 0 && q < pd.count ? (pd.names[q] === us && q !== p ? `the rival ${us}` : pd.names[q]) : 'another realm')
  const rd = rulersOf(h)
  switch (kind) {
    case TurnKind.Default: {
      const pct = Math.round((e.extra ?? 0) * 100)
      const lost = e.other >= 0 ? ` The lenders of ${townAt(h, e.other, y)} lost most.` : ''
      return { title: `The crown of ${us} cannot pay`, body: `In ${y} ${us} stopped paying its lenders${pct >= 1 ? ` and wrote off ${pct}% of what it owed` : ''}.${lost}` }
    }
    case TurnKind.Usurped: {
      const now = rd?.rulers[e.value]
      if (!rd || !now) return null
      const o = endedReign(rd, p, y)
      const old = o >= 0 && o !== now.id ? rd.rulers[o] : null
      const house = old && old.dynasty >= 0 ? (old.dynasty === now.dynasty ? ', of the same house,' : ', of another house,') : ''
      const first = old ? `${rd.title[o]} ${DEATH[old.end] ?? 'lost the throne'} in ${y}, aged ${y - old.born}, and ` : `In ${y} `
      const contested = h.events.some((x) => x.year === y && x.type === T.SuccessionCrisis && x.value === p) ? ' The succession is disputed, and the great lords take sides.' : ''
      return { title: `${rd.title[now.id]} seizes the throne of ${us}`, body: `${first}${rd.title[now.id]}${house} took the crown by force.${contested}` }
    }
    case TurnKind.Bowed: {
      const W = h.wars
      let war = -1
      for (let w = 0; w < W.count && war < 0; w++) if (W.endYear[w] === y && ((W.attacker[w] === p && W.defender[w] === e.value) || (W.defender[w] === p && W.attacker[w] === e.value))) war = w
      const q = nameOf(e.value)
      return { title: `${us} bows to ${q}`, body: `${war >= 0 ? `The war begun in ${W.startYear[war]} ended on ${q}’s terms` : `No war was fought: ${us} gave way to a stronger neighbour`}. From ${y} ${us} is its vassal: it keeps its own ruler, and sends ${q} a share of its grain and revenue.` }
    }
    case TurnKind.CapitalFell: {
      const W = h.wars, w = e.value
      const foe = w >= 0 && w < W.count ? (W.attacker[w] === p ? W.defender[w] : W.attacker[w]) : -1
      const now = capitalAt(pd, p, y)
      const town = townAt(h, e.settlement, y)
      const next = now >= 0 && now !== e.settlement ? ` The court of ${us} went on at ${townAt(h, now, y)}.` : ''
      return { title: `${town}, the capital of ${us}, falls`, body: `${cap(nameOf(foe))} took the city in ${y}.${next}` }
    }
    case TurnKind.Union: {
      const U = h.unions
      if (!U || !rd) return null
      const q = nameOf(U.senior[e.value])
      const r = e.extra ?? -1
      const o = endedReign(rd, p, y)
      const old = o >= 0 && o !== r ? rd.rulers[o] : null
      const last = old && old.dynasty >= 0 && h.events.some((x) => x.year === y && x.type === T.DynastyEnded && x.value === old.dynasty)
      const first = old ? `${rd.title[o]}${last ? `, the last crowned head of House ${rd.dynasties[old.dynasty]?.name ?? ''},` : ''} ${DEATH[old.end] ?? 'left the throne'} in ${y}. ` : ''
      const who = r >= 0 && r < rd.R ? `${rd.title[r]}, who ruled ${q},` : `the ruler of ${q}`
      return { title: `The crown of ${us} passes to ${q}`, body: `${first}Through a marriage claim ${who} took this throne too. ${us} is still a realm of its own, but no longer has a ruler of its own.` }
    }
    case TurnKind.CivilWar: {
      const W = h.wars, w = e.value
      const foe = w >= 0 && w < W.count ? W.attacker[w] : -1
      const at = townAt(h, e.settlement, y), seat = e.other >= 0 ? townAt(h, e.other, y) : ''
      const o = foe >= 0 && rd ? rd.rulers.find((r) => r.polity === foe && r.acceded === y) : undefined
      const who = o ? `${rd!.title[o.id]} rose at ${at}` : `A rival court rose at ${at}`
      const end = foe >= 0 && W.endYear[w] >= 0 && W.outcome[w] !== WarOutcome.Ongoing ? ` The war lasted ${W.endYear[w] > y ? nYears(W.endYear[w] - y) : 'less than a year'}.` : ''
      return { title: `Civil war in ${us}`, body: `${who} in ${y} and claimed the crown${seat ? ` against ${seat}` : ''}.${end}` }
    }
    case TurnKind.Partitioned: {
      const heirs = (pd.children[p] ?? []).filter((c) => pd.list[c].foundedYear === y).map((c) => nameOf(c))
      return { title: `${us} is divided among heirs`, body: `In ${y} the realm was shared out${heirs.length > 0 ? `: ${list(heirs.slice(0, 4))}${heirs.length > 4 ? ' and others' : ''} went ${heirs.length > 1 ? 'their own ways' : 'its own way'}` : ''}. ${us} kept the capital’s share.` }
    }
    case TurnKind.Ended: {
      const x = pd.list[p]
      const age = y - x.foundedYear
      const taker = successorAfter(h, pd, p)
      const q = nameOf(taker)
      const u = unionUnder(h, p, y)
      const at = capitalAt(pd, p, y - 1)
      const town = at >= 0 ? townAt(h, at, y) : 'its capital'
      let how: string
      if (u >= 0 && h.unions!.end[u] === UnionEnd.Merged) how = `The two crowns had shared one ruler since ${h.unions!.startYear[u]}; in ${y} ${us} was merged into ${q}.`
      else if (x.endCause === PolityEnd.Conquered) how = `${town}, its capital, fell${taker >= 0 ? ` to ${q}` : ''} in ${y}, and no court was left to carry on.`
      else if (x.endCause === PolityEnd.Absorbed) how = `In ${y} it submitted whole${taker >= 0 ? ` to ${q}` : ''}.`
      else if (x.endCause === PolityEnd.Reunified) how = `In ${y} ${taker >= 0 ? q : 'a realm'}, of its own lineage, took it back.`
      else if (x.endCause === PolityEnd.Fragmented) {
        const heirs = (pd.children[p] ?? []).filter((c) => pd.list[c].foundedYear === y).map((c) => pd.names[c])
        how = `In ${y} it broke apart${heirs.length > 0 ? `: ${list(heirs.slice(0, 4))}${heirs.length > 4 ? ' and others' : ''} rose in its place` : ''}.`
      } else how = `By ${y} its towns had emptied.`
      return { title: `The end of ${us}`, body: `${how} ${us} was founded in ${x.foundedYear} and stood ${nYears(age)}.` }
    }
  }
  return null
}

/** The next turning point within the years a caption at `year` shows for (TURN_CLEAR), as a sentence ('' none): told even when the playback runs past it. */
export function thenLine(h: History, pd: PolitiesData, p: number, next: { kind: number; e: HistoryEvent } | null, year: number): string {
  if (!next || next.e.year <= year || next.e.year - year > TURN_CLEAR) return ''
  const c = turnCaption(h, pd, p, next.kind, next.e)
  if (!c) return ''
  const n = next.e.year - year
  const t = c.title
  // (a title that opens with "The" is lowered; a name keeps its capital)
  return ` ${n === 1 ? 'The next year' : `${['', '', 'Two', 'Three', 'Four'][n] ?? n} years later`}, ${t.startsWith('The ') ? `the ${t.slice(4)}` : t}.`
}

// ---------- the hand-over ----------

export type SuccessorWhy = 'conquered' | 'inherited' | 'absorbed' | 'reunified' | 'capital' | 'heir'

/** Who took realm p at its end by the record: the senior crown of its union, or the holder of the conqueror's (or absorber's) capital (-1). */
export function successorAfter(h: History, pd: PolitiesData, p: number): number {
  const x = pd.list[p]
  if (!x || x.endedYear < 0) return -1
  const y = x.endedYear
  const u = unionUnder(h, p, y)
  if (u >= 0 && h.unions!.end[u] === UnionEnd.Merged) return h.unions!.senior[u]
  if (x.endCause !== PolityEnd.Conquered && x.endCause !== PolityEnd.Absorbed && x.endCause !== PolityEnd.Reunified) return -1
  const e = h.events.find((v) => v.type === T.PolityEnded && v.value === p)
  if (!e || e.other < 0) return -1
  for (let q = 0; q < pd.count; q++) if (q !== p && pd.list[q].foundedYear <= y && (pd.list[q].endedYear < 0 || pd.list[q].endedYear >= y) && capitalAt(pd, q, y) === e.other) return q
  return -1
}

/** Why the story passes to q at p's end (`fallback`: what the towns say when the record names another taker, or none). */
export function whyPasses(h: History, pd: PolitiesData, p: number, q: number, fallback: SuccessorWhy): SuccessorWhy {
  if (successorAfter(h, pd, p) !== q) return fallback === 'conquered' ? 'capital' : fallback
  const u = unionUnder(h, p, pd.list[p].endedYear)
  if (u >= 0 && h.unions!.end[u] === UnionEnd.Merged) return 'inherited'
  const c = pd.list[p].endCause
  return c === PolityEnd.Conquered ? 'conquered' : c === PolityEnd.Absorbed ? 'absorbed' : c === PolityEnd.Reunified ? 'reunified' : fallback
}

/** "The story passes to Soldelem, which inherited its crown". */
export function handoverLine(name: string, why: SuccessorWhy | 'seat'): string {
  const how: Record<SuccessorWhy | 'seat', string> = {
    conquered: ', which conquered it', inherited: ', which inherited its crown', absorbed: ', which absorbed it', reunified: ', which took it back',
    capital: ', which holds its old capital', heir: ', the largest of its heirs', seat: ', your realm now',
  }
  return `The story passes to ${name}${how[why]}`
}

