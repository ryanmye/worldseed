// seat: lane Y2, the ambitions of link version 6 (GOALS_V). Until then a throne asked for no ambition and the six of them had one measure
// for every realm ("take 8 towns", "300 years"), none of them counted in sight (AI play-test #5: 60 words of rule on every card and
// "not yet" after 86 years). Now:
// - the realm is looked at when the seat is taken (goalsOf): which ambitions are within its reach, and how much each asks of it;
// - the first card of a throne (DecisionKind.Ambition) offers two to four of them, and another comes when one is achieved;
// - each is one plain count (goalCount): years a house has kept the throne, towns won, years as the richest realm, thrones held.
// Pure reads of the state (no draw, no event); the choice becomes the seat's first ambition (goalChoice).
import { QUIET_V } from '../presets.ts' // lane v8a
import { AmbitionKind, DEFER_OPTIONS, DecisionKind, EventType, FaithKind, LandmarkRank, LandmarkKind, OrderKind, OrderStatus, SeatOptionKey } from '../../../contract.ts'
import type { SeatGoal } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import type { SeatState } from './state.ts'
import type { Card } from './watch.ts'
import { overlordOf } from '../polity/bonds.ts'
import { bound } from '../polity/policy.ts'
import { atWar } from '../polity/formation.ts' // lane v11
import { MARRIAGE } from '../rulers/params.ts' // lane v11
import { SEAT } from './params.ts'
import { RIVAL_V } from '../presets.ts'

/** The first link version whose thrones ask for an ambition and have a rival. */
export const GOALS_V = RIVAL_V

export const GOAL = {
  /** Endure: the same house on the throne for this long. */
  endureYears: 100,
  /** Unify: a town that counts, the share of those in reach asked for, and its limits. */
  townPop: 150, share: 0.4, min: 3, max: 8, reach: 4,
  /** Riches: offered to the richest realm only when the next has this much of its wealth, to another when it has this much of the richest's. */
  richNext: 0.6, richRise: 0.35,
  /** Monument: a town of this many people could bear a great work before long. */
  workPop: 1200,
  /** The next ambition is asked for this many years after one is achieved. */
  again: 4,
  // ---- lane v11 (link version 11): measured against the realm and its neighbours, so that a goal takes most of a reign and no single blow does it ----
  /** Endure: as long as the oldest house next door has sat, and `outlast` years more, within these limits. */
  outlast: 10, endureMin: 100, endureMax: 140,
  /** Unify: two fifths of the towns in reach, within these limits, from `reach11` of them on; the towns of one crown count for this share of it at most. */
  share11: 0.4, min11: 5, max11: 8, reach11: 8, oneCrown: 0.5,
  /** Riches: years in all, none of them lost by a break; more for a crown that is the richest already; offered to another from this much of the richest's wealth. */
  richYears: 30, richHeld: 50, richRise11: 0.5,
  /** Union: houses of the neighbours joined to ours: this many at least, `more` than are joined already, at most. */
  houses: 2, housesMore: 2, housesMax: 5,
  /** Monument: the steps of a great work (begun, half built, nearly done, finished), and how many works (one for a realm of fewer towns than `small`). */
  steps: 4, works: 2, small: 30,
  /** Faith: the crown kneels 1, the holy city is ours 2, a great temple stands in a town of ours 1. */
  faith: 4,
} as const

const K = SeatOptionKey
/** The option of each ambition on the card, in AmbitionKind order. */
export const AIM_KEYS: readonly number[] = [K.AimEndure, K.AimUnify, K.AimFaith, K.AimRiches, K.AimUnion, K.AimMonument]
/** The order in which those within reach are offered (Endure, always within reach, comes last). */
const OFFER: readonly number[] = [AmbitionKind.Unify, AmbitionKind.Monument, AmbitionKind.Riches, AmbitionKind.Faith, AmbitionKind.Union]

const held = (ps: PolityState, id: number, p: number): boolean => id >= 0 && id < ps.polity.length && ps.polity[id] === p

/** Wealth of every realm (the sum of its towns'). */
function wealths(s: HistoryState, ps: PolityState): Float64Array {
  const sum = new Float64Array(ps.pcap)
  for (const id of s.living) { const q = id < ps.polity.length ? ps.polity[id] : -1; if (q >= 0) sum[q] += s.wealth[id] }
  return sum
}

/** The ambitions as realm p finds them now, one row per AmbitionKind. */
export function goalsOf(s: HistoryState, ps: PolityState, p: number): SeatGoal[] {
  const cap = ps.pCapital[p], T = s.terrain
  const out: SeatGoal[] = AIM_KEYS.map((_, kind) => ({ kind: kind as SeatGoal['kind'], need: 1, reach: false, who: -1, n: 0 }))
  if (cap < 0) return out
  const [endure, unify, faith, riches, union, monument] = out
  endure.need = GOAL.endureYears
  endure.reach = s.rul !== null
  // Unify: the towns of the same land that are neither ours nor our vassals'
  const L = T.landmass[s.cell[cap]]
  let big = -1
  for (const id of s.living) {
    if (s.outpost[id]) continue
    if (held(ps, id, p)) { if (big < 0 || s.pop[id] > s.pop[big]) big = id; continue }
    const q = id < ps.polity.length ? ps.polity[id] : -1
    if (s.pop[id] >= GOAL.townPop && T.landmass[s.cell[id]] === L && !(q >= 0 && overlordOf(ps, q) === p)) unify.n++
  }
  unify.need = Math.max(GOAL.min, Math.min(GOAL.max, Math.ceil(GOAL.share * unify.n)))
  unify.reach = unify.n >= GOAL.reach
  // Riches: our rank, and the richest of the others
  const w = wealths(s, ps)
  let top = -1, rank = 1
  for (const q of ps.alive) if (q !== p) { if (w[q] > w[p]) rank++; if (top < 0 || w[q] > w[top]) top = q }
  riches.need = SEAT.richesYears
  riches.n = rank
  riches.who = top
  riches.reach = top >= 0 && (rank === 1 ? w[top] >= GOAL.richNext * w[p] : w[p] >= GOAL.richRise * w[top])
  // Union: a neighbour whose house ours could marry into (the most people)
  const R = s.rul
  union.need = 2
  if (R !== null && p < R.pcap && R.cur[p] >= 0) for (let r = 0; r < ps.relA.length; r++) {
    const a = ps.relA[r], b = ps.relB[r]
    if (a !== p && b !== p) continue
    const q = a === p ? b : a
    if (ps.pEnded[q] >= 0 || ps.relEdges[r].length === 0 || bound(ps, p, q) || q >= R.pcap || R.cur[q] < 0) continue
    const dq = R.rDyn[R.cur[q]]
    if (dq < 0 || dq === R.rDyn[R.cur[p]]) continue
    if (union.who < 0 || ps.pPop[q] > ps.pPop[union.who]) union.who = q
  }
  union.reach = union.who >= 0
  // Faith: a living universal faith whose holy city is ours, or stands at our border
  const rel = s.rel
  faith.need = 2
  if (rel !== null) for (let f = 0; f < rel.kind.length; f++) {
    if (rel.kind[f] !== FaithKind.Universal || rel.endYear[f] >= 0) continue
    const at = rel.holy[f] >= 0 ? rel.holy[f] : rel.foundAt[f]
    if (at < 0 || at >= ps.polity.length || s.abandoned[at] >= 0) continue
    const ours = held(ps, at, p)
    if (ours && p < rel.pcap && rel.state[p] === f) { faith.who = -1; faith.reach = false; break } // (so already: no ambition)
    if (ours || (ps.gNb[at] ?? []).some((u) => held(ps, u, p))) { faith.who = f; faith.reach = true }
  }
  monument.who = big
  monument.reach = s.lm !== null && big >= 0 && s.pop[big] >= GOAL.workPop
  if (s.aims !== null) measured(s, ps, p, out) // lane v11
  return out
}

/** lane v11: the houses of p's neighbours that are joined to its own: by a marriage that held (it ended by age alone, if it ended), or because it is the same house. */
export function joinedHouses(s: HistoryState, ps: PolityState, p: number): number[] {
  const R = s.rul, out: number[] = []
  const dyn = (q: number): number => (R !== null && q < R.pcap && R.cur[q] >= 0 ? R.rDyn[R.cur[q]] : -1), own = dyn(p)
  if (R === null || own < 0) return out
  for (const q of ps.alive) if (q !== p && dyn(q) === own) out.push(q)
  for (let m = 0; m < R.mA.length; m++) {
    const us = R.mA[m] === p ? 0 : R.mB[m] === p ? 1 : -1, q = us === 0 ? R.mB[m] : R.mA[m]
    if (us < 0 || ps.pEnded[q] >= 0 || out.includes(q) || atWar(ps, p, q) || (R.mEnd[m] >= 0 && R.mEnd[m] - R.mYear[m] < MARRIAGE.years)) continue
    if ((us === 0 ? R.mDA[m] : R.mDB[m]) === own && (us === 0 ? R.mDB[m] : R.mDA[m]) === dyn(q)) out.push(q)
  }
  return out
}
/** How many towns of one crown count for an ambition of `need` towns. */
export const oneCrown = (need: number): number => Math.ceil(GOAL.oneCrown * need)
/** lane v11: what the ambitions ask of this realm among these neighbours. */
function measured(s: HistoryState, ps: PolityState, p: number, out: SeatGoal[]): void {
  const [endure, unify, faith, riches, union, monument] = out, R = s.rul
  const near = new Set<number>()
  for (let r = 0; r < ps.relA.length; r++) { const q = ps.relA[r] === p ? ps.relB[r] : ps.relB[r] === p ? ps.relA[r] : -1; if (q >= 0 && ps.pEnded[q] < 0 && ps.relEdges[r].length > 0) near.add(q) }
  // the house next door that has sat longest
  if (R !== null) for (const q of near) {
    if (q >= R.pcap || R.cur[q] < 0) continue
    const h = R.rDyn[R.cur[q]]
    let since = s.year
    for (let r = 0; r < R.rPolity.length; r++) if (R.rPolity[r] === q && R.rDyn[r] === h && R.rAcc[r] < since) since = R.rAcc[r]
    if (h >= 0 && s.year - since > endure.n) { endure.n = s.year - since; endure.who = q }
  }
  endure.need = Math.max(GOAL.endureMin, Math.min(GOAL.endureMax, Math.ceil((endure.n + GOAL.outlast) / 5) * 5))
  // towns: of two crowns at least, or free ones
  let free = 0
  const crowns = new Set<number>(), L = s.terrain.landmass[s.cell[ps.pCapital[p]]]
  for (const id of s.living) if (!s.outpost[id] && s.pop[id] >= GOAL.townPop && s.terrain.landmass[s.cell[id]] === L) { const q = ps.polity[id] ?? -1; if (q < 0) free++; else if (q !== p && overlordOf(ps, q) !== p) crowns.add(q) }
  unify.need = Math.max(GOAL.min11, Math.min(GOAL.max11, Math.ceil(GOAL.share11 * unify.n)))
  unify.reach = unify.n >= GOAL.reach11 && (crowns.size >= 2 || free >= unify.need - oneCrown(unify.need))
  riches.need = riches.n === 1 ? GOAL.richHeld : GOAL.richYears
  if (riches.n !== 1 && riches.who >= 0) { const w = wealths(s, ps); riches.reach = w[p] >= GOAL.richRise11 * w[riches.who] }
  const joined = joinedHouses(s, ps, p), courts = [...near].filter((q) => R !== null && q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] >= 0 && !bound(ps, p, q))
  const most = new Set([...joined, ...courts]).size
  union.n = joined.length
  union.need = Math.min(GOAL.housesMax, Math.max(GOAL.houses, joined.length + GOAL.housesMore))
  union.reach = most >= union.need && union.who >= 0
  faith.need = GOAL.faith
  monument.n = ps.pMembers[p] < GOAL.small ? 1 : GOAL.works
  monument.need = GOAL.steps * monument.n
}
/** lane v11: a great temple stands in a town of p's. */
const templeStands = (s: HistoryState, ps: PolityState, p: number): boolean => { const lm = s.lm; if (lm === null) return false; for (const id of s.living) if (id < lm.seen && ps.polity[id] === p && (lm.has[id] & (1 << LandmarkKind.GreatTemple)) !== 0) return true; return false }

/** The card that asks what the reign is for: in the seat's first year when its link names none, and again some years after one was achieved. */
export function ambitionCard(s: HistoryState, st: SeatState, ps: PolityState, p: number): Card | null {
  if (st.goals === null || s.rul === null) return null
  const amb = st.opts.ambitions ?? []
  if (amb.length > 0) {
    if (s.aims?.dropped !== true && (st.goalAsked < 0 || st.ambitionYear[0] < 0 || s.year - st.ambitionYear[0] < GOAL.again)) return null // (lane v11: or it was given up)
    st.goals = goalsOf(s, ps, p).map((g, k) => (amb.includes(k as SeatGoal['kind']) ? { ...st.goals![k], reach: false } : g))
  } else if (st.goalAsked >= 0 && s.year - st.goalAsked < SEAT.minGap) return null
  const kinds = OFFER.filter((k) => st.goals![k].reach).slice(0, 3)
  if (st.goals[AmbitionKind.Endure].reach) kinds.push(AmbitionKind.Endure)
  if (kinds.length < 2) return null
  return { kind: DecisionKind.Ambition, subject: p, place: ps.pCapital[p], info: amb.length, options: kinds.map((k) => ({ key: AIM_KEYS[k], orders: [] })) }
}

/** The Ambition card's answer (read with the Choice record the year after it): it becomes the seat's first ambition. */
export function goalChoice(s: HistoryState, st: SeatState, d: number, option: number): void {
  if (st.goals === null || st.dKind[d] !== DecisionKind.Ambition || option < 0 || st.optStart[d] + option >= st.optStart[d + 1]) return
  const k = AIM_KEYS.indexOf(st.optKey[st.optStart[d] + option])
  if (k < 0 || st.opts.ambitions?.includes(k as SeatGoal['kind'])) return
  st.opts.ambitions = [k as SeatGoal['kind'], ...(st.opts.ambitions ?? [])]
  st.ambitionYear.unshift(-1)
  st.ambitionRun.unshift(0)
  st.wonTowns = new Set()
  st.homeTowns = new Set()
  st.goalFrom = s.year
  if (s.aims !== null) { s.aims.from.clear(); s.aims.dropped = false; s.aims.n = 0; s.aims.moved = s.year; s.aims.asked = s.year } // lane v11
}
/** The option a Choice record names (a deferral: the court's pick). */
export const answered = (st: SeatState, d: number, o: number): number => (o === DEFER_OPTIONS.defer ? st.dCourt[d] : o)

/** The towns won this year: conquered in any war of the realm's, or taken by its levies' march; a town counts once. */
export function wonThisYear(s: HistoryState, st: SeatState, ps: PolityState, p: number, from: number): void {
  for (let e = from; e < s.events.length; e++) {
    const x = s.events[e], w = x.value
    // (merge v6: `from` is 0 until the first ambition is chosen; the wars of earlier reigns had counted, 6 of 8 towns in the first year)
    if (x.type !== EventType.Conquered || x.year < s.year || s.year <= st.opts.from || !held(ps, x.settlement, p)) continue
    if (w >= 0 && w < ps.wAtt.length && (ps.wAtt[w] === p || ps.wDef[w] === p) && !(s.seatRules >= QUIET_V && st.homeTowns.has(x.settlement))) { st.wonTowns.add(x.settlement); s.aims?.from.set(x.settlement, ps.wAtt[w] === p ? ps.wDef[w] : ps.wAtt[w]) } // (lane v11: whose it was)
  }
  const ox = s.orders
  if (ox !== null) for (let i = 0; i < ox.n; i++) if (ox.kind[i] === OrderKind.March && ox.actor[i] === p && ox.acted[i] === s.year && ox.status[i] === OrderStatus.Fulfilled && !(s.seatRules >= QUIET_V && st.homeTowns.has(ox.target[i]))) st.wonTowns.add(ox.target[i])
  if (s.aims !== null) { for (const [v, q] of s.aims.came) if (held(ps, v, p) && !st.homeTowns.has(v)) { st.wonTowns.add(v); s.aims.from.set(v, q) } s.aims.came = [] } // lane v11: towns that came by word or silver
  // lane v8a (link version 8): the realm's own towns, lost to a civil war or a rising and taken back, are no conquest
  if (s.seatRules >= QUIET_V) for (const id of s.living) if (held(ps, id, p) && !st.wonTowns.has(id)) st.homeTowns.add(id)
}

/** How far ambition `kind` has come this year (its count of SeatGoal.need). `run`: the years running so far, for Riches. */
export function goalCount(s: HistoryState, st: SeatState, ps: PolityState, p: number, kind: number, run: number): number {
  switch (kind) {
    case AmbitionKind.Endure: return s.year - Math.max(st.houseSince, st.goalFrom)
    case AmbitionKind.Unify: if (s.aims !== null) { // lane v11: a town won and held counts, but no more than half of what is asked from one crown
      const by = new Map<number, number>(), most = oneCrown(st.goals![kind].need)
      let n = 0
      for (const id of st.wonTowns) if (held(ps, id, p)) { const q = s.aims.from.get(id) ?? -1, k = by.get(q) ?? 0; if (q < 0 || k < most) n++; by.set(q, k + 1) }
      return n
    } else { let n = 0; for (const id of st.wonTowns) if (held(ps, id, p)) n++; return n } // (won, and still ours)
    case AmbitionKind.Riches: {
      const w = wealths(s, ps)
      for (const q of ps.alive) if (q !== p && w[q] > w[p]) return s.aims !== null ? run : 0 // (lane v11: the years are counted in all)
      return ps.alive.length > 1 && s.year > st.opts.from ? run + 1 : 0
    }
    case AmbitionKind.Faith: {
      const rel = s.rel
      let best = 0
      if (rel !== null) for (let f = 0; f < rel.kind.length; f++) {
        if (rel.kind[f] !== FaithKind.Universal || rel.endYear[f] >= 0) continue
        const at = rel.holy[f] >= 0 ? rel.holy[f] : rel.foundAt[f]
        const ours = held(ps, at, p) ? 1 : 0
        if (s.aims !== null) { const kneels = p < rel.pcap && rel.state[p] === f ? 1 : 0; best = Math.max(best, 2 * ours + kneels + (kneels && templeStands(s, ps, p) ? 1 : 0)); continue } // lane v11
        best = Math.max(best, ours + (ours && p < rel.pcap && rel.state[p] === f ? 1 : 0))
      }
      return best
    }
    case AmbitionKind.Union: {
      const R = s.rul
      if (R === null || st.house < 0) return 0
      if (s.aims !== null) return joinedHouses(s, ps, p).length // lane v11
      let n = 0
      for (const q of ps.alive) if (q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] === st.house) n++
      return n
    }
    case AmbitionKind.Monument: {
      // a great work begun and finished by the realm since the ambition was taken, one that a crown decides on (not the capital's castle or palace)
      const lm = st.lm
      if (!lm) return 0
      for (let j = 0; j < lm.lDone.length; j++) if (lm.lDone[j] === s.year && lm.lPol[j] === p && lm.lRank[j] === LandmarkRank.Great && lm.lBegun[j] > st.opts.from && lm.lKind[j] !== LandmarkKind.Castle && lm.lKind[j] !== LandmarkKind.Palace) return 1
      return 0
    }
  }
  return 0
}
