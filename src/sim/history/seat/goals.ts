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
  return out
}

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
  if (s.aims !== null) { s.aims.dropped = false; s.aims.n = 0; s.aims.moved = s.year; s.aims.asked = s.year } // lane v11
}
/** The option a Choice record names (a deferral: the court's pick). */
export const answered = (st: SeatState, d: number, o: number): number => (o === DEFER_OPTIONS.defer ? st.dCourt[d] : o)

/** The towns won this year: conquered in any war of the realm's, or taken by its levies' march; a town counts once. */
export function wonThisYear(s: HistoryState, st: SeatState, ps: PolityState, p: number, from: number): void {
  for (let e = from; e < s.events.length; e++) {
    const x = s.events[e], w = x.value
    // (merge v6: `from` is 0 until the first ambition is chosen; the wars of earlier reigns had counted, 6 of 8 towns in the first year)
    if (x.type !== EventType.Conquered || x.year < s.year || s.year <= st.opts.from || !held(ps, x.settlement, p)) continue
    if (w >= 0 && w < ps.wAtt.length && (ps.wAtt[w] === p || ps.wDef[w] === p) && !(s.seatRules >= QUIET_V && st.homeTowns.has(x.settlement))) st.wonTowns.add(x.settlement)
  }
  const ox = s.orders
  if (ox !== null) for (let i = 0; i < ox.n; i++) if (ox.kind[i] === OrderKind.March && ox.actor[i] === p && ox.acted[i] === s.year && ox.status[i] === OrderStatus.Fulfilled && !(s.seatRules >= QUIET_V && st.homeTowns.has(ox.target[i]))) st.wonTowns.add(ox.target[i])
  if (s.aims !== null) { for (const v of s.aims.came) if (held(ps, v, p) && !st.homeTowns.has(v)) st.wonTowns.add(v); s.aims.came = [] } // lane v11: towns that came by word or silver
  // lane v8a (link version 8): the realm's own towns, lost to a civil war or a rising and taken back, are no conquest
  if (s.seatRules >= QUIET_V) for (const id of s.living) if (held(ps, id, p) && !st.wonTowns.has(id)) st.homeTowns.add(id)
}

/** How far ambition `kind` has come this year (its count of SeatGoal.need). `run`: the years running so far, for Riches. */
export function goalCount(s: HistoryState, st: SeatState, ps: PolityState, p: number, kind: number, run: number): number {
  switch (kind) {
    case AmbitionKind.Endure: return s.year - Math.max(st.houseSince, st.goalFrom)
    case AmbitionKind.Unify: { let n = 0; for (const id of st.wonTowns) if (held(ps, id, p)) n++; return n } // (won, and still ours)
    case AmbitionKind.Riches: {
      const w = wealths(s, ps)
      for (const q of ps.alive) if (q !== p && w[q] > w[p]) return 0
      return ps.alive.length > 1 && s.year > st.opts.from ? run + 1 : 0
    }
    case AmbitionKind.Faith: {
      const rel = s.rel
      let best = 0
      if (rel !== null) for (let f = 0; f < rel.kind.length; f++) {
        if (rel.kind[f] !== FaithKind.Universal || rel.endYear[f] >= 0) continue
        const at = rel.holy[f] >= 0 ? rel.holy[f] : rel.foundAt[f]
        const ours = held(ps, at, p) ? 1 : 0
        best = Math.max(best, ours + (ours && p < rel.pcap && rel.state[p] === f ? 1 : 0))
      }
      return best
    }
    case AmbitionKind.Union: {
      const R = s.rul
      if (R === null || st.house < 0) return 0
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
