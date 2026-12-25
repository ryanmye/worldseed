// seat: the player's ambitions (SeatOptions.ambitions; seat-mode §3.8), judged yearly while the seat is held (pure reads).
// AmbitionFulfilled 273 is logged once per ambition. Lane N3: Unify's share is 60% (SEAT.unifyShare), and Monument is judged: a great landmark, or a town's great temple, finished by the realm while the
// seat is held (the landmarks' state, SeatState.lm).
// Lane N3b (throne balance r2): the bots found a landmass share barely moves with play (seed 61343's realm peaks at 0.52 under
// every persona; seed 7's from 700 starts at 0.64 Dramatic, met by all, even the one that never decides): Unify is now won by the
// sword: SEAT.unifyTaken towns taken in wars the realm declared since the seat was taken (SeatState.townsTaken), the player having
// led it to war at least once (a war option of its own choosing: SeatState.warChoice), and the realm's share of its
// landmass (vassals count) kept at least min(unifyShare, its share at the seat's year) - unifyKeep, unifyYears running. Monument is
// a great work raised in the seat's time and of its doing: a great landmark begun and finished by the realm while the seat is
// held, following an order of the seat's that leads to it (drivenBy); a town's temple, met by every realm, no longer counts.
// Lane N3c: the patronage order (OrderKind.Commission) is such an order: a work the seat commissioned counts when it is finished.
import { AmbitionKind, DEFER_OPTIONS, EventType, FaithKind, LandmarkKind, LandmarkRank, OrderKind, OrderStatus, SeatOptionKey } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from './state.ts'
import { SEAT } from './params.ts'
import { houseOf } from './system.ts'
import { overlordOf } from '../polity/bonds.ts'
import { commissionOf } from '../orders/commission.ts' // lane v11
import { GOAL, goalCount, wonThisYear } from './goals.ts' // lane Y2
import { aimYear } from './aims.ts' // lane v11

/**
 * lane N3b: the seat itself gave an order of `kind` by `actor` (at `target`, -1 any) acting from a year in [y0, y1]: one chosen on a
 * card (its Choice record not the deferral's) or given by hand; the court's pick on a deferred card is not the player's act.
 */
export function seatOrdered(s: HistoryState, kind: number, actor: number, target: number, y0: number, y1: number): boolean {
  const ox = s.orders
  if (ox === null) return false
  for (let i = 0; i < ox.n; i++) {
    if (ox.kind[i] !== kind || ox.actor[i] !== actor || (target >= 0 && ox.target[i] !== target) || ox.year[i] < y0 || ox.year[i] > y1) continue
    let j = i - 1
    while (j >= 0 && ox.year[j] === ox.year[i] && ox.kind[j] !== OrderKind.Choice) j--
    if (j >= 0 && ox.year[j] === ox.year[i] && ox.kind[j] === OrderKind.Choice && ox.target[j] % 8 === DEFER_OPTIONS.defer) continue
    return true
  }
  return false
}

/**
 * lane N3b: a great work of kind `kind` begun in year `begun` follows an order of the seat's within SEAT.monumentAfter years
 * before it (the player's own act, not the realm's drift): a victory monument a war the seat ordered (Strike, Join the war,
 * Avenge it, Call the bluff), a great temple or monastery a faith it embraced, a library, market hall or guildhall an idea or a
 * crop it sought. Every other great work (the capital's castle and palace, a mausoleum, baths, a lighthouse, a council house)
 * comes to a realm whatever its ruler does and does not count.
 */
export function drivenBy(s: HistoryState, st: SeatState, kind: number, begun: number): boolean {
  const ox = s.orders
  if (ox === null) return false
  const K = LandmarkKind
  const need: number[] | null = kind === K.Monument ? [OrderKind.War] : kind === K.GreatTemple || kind === K.Monastery ? [OrderKind.Faith] : kind === K.Library || kind === K.MarketHall || kind === K.Guildhall ? [OrderKind.Idea, OrderKind.Crop] : null
  if (need === null) return false
  for (const k of need) if (seatOrdered(s, k, k === OrderKind.Idea || k === OrderKind.Crop ? st.people : st.polity, -1, Math.max(st.opts.from + 1, begun - SEAT.monumentAfter), begun)) return true
  return false
}

/**
 * lane N3c: great work `id` was commissioned by the seat itself (OrderKind.Commission at its town, given the year it was begun
 * by a choice of the player's, not a deferral's pick).
 */
export function commissioned(s: HistoryState, st: SeatState, id: number): boolean {
  const lm = st.lm, ox = s.orders
  if (!lm || ox === null) return false
  const k = lm.comOrder.get(id)
  return k !== undefined && seatOrdered(s, OrderKind.Commission, ox.actor[k], ox.target[k], st.opts.from + 1, lm.lBegun[id])
}

/** lane v11: the steps of the great works of the seat's doing since the ambition was taken: GOAL.steps for one that stands, and for the one under way as far as it has come. */
function workSteps(s: HistoryState, st: SeatState, p: number): number {
  const lm = st.lm, ox = s.orders
  if (!lm) return 0
  let n = 0
  for (let j = 0; j < lm.lDone.length; j++) if (lm.lDone[j] >= st.goalFrom && lm.lPol[j] === p && lm.lRank[j] === LandmarkRank.Great && lm.lBegun[j] > st.opts.from && lm.lKind[j] !== LandmarkKind.Castle && lm.lKind[j] !== LandmarkKind.Palace && (commissioned(s, st, j) || drivenBy(s, st, lm.lKind[j], lm.lBegun[j]))) n += GOAL.steps
  const k = commissionOf(s, p), id = k >= 0 ? ox!.product[k] : -1
  if (id >= 0 && lm.lDone[id] < 0) { const part = 1 - (lm.lDue[id] - s.year) / Math.max(1, ox!.reach[k]); n += part >= 0.8 ? 3 : part >= 0.5 ? 2 : 1 }
  return n
}

/** lane N3b: the options that lead the realm to war (Unify asks for one chosen by the player). */
const WAR_KEYS: readonly number[] = [SeatOptionKey.Strike, SeatOptionKey.FightOn, SeatOptionKey.JoinWar, SeatOptionKey.Avenge, SeatOptionKey.CallBluff, SeatOptionKey.MarchOn, SeatOptionKey.PressOn]

/** Ambitions of the year (after the seat is resolved; the seat is held). */
export function seatAmbitions(s: HistoryState, st: SeatState): void {
  const amb = st.opts.ambitions
  if (!amb || amb.length === 0) return
  const ps = s.pol
  const p = st.polity
  const cap = ps !== null && p >= 0 ? ps.pCapital[p] : -1
  // lane Y2 (link version 6): one plain count each, over what the ambition asks of this realm (goals.ts)
  if (st.goals) { // (absent in a bare test state)
    if (ps === null || p < 0 || st.goals.length === 0) return
    wonThisYear(s, st, ps, p, st.ambSeen)
    st.ambSeen = s.events.length
    for (let i = 0; i < amb.length; i++) {
      const met = st.ambitionYear[i] >= 0
      if (!met && i > 0 && s.aims !== null) continue // lane v11: given up
      let n = met ? st.goals[amb[i]].need : goalCount(s, st, ps, p, amb[i], st.ambitionRun[i])
      if (!met && amb[i] === AmbitionKind.Monument && s.aims !== null) n = workSteps(s, st, p) // lane v11
      else if (!met && amb[i] === AmbitionKind.Monument && n > 0) { const lm = st.lm!; n = 0; for (let j = 0; j < lm.lDone.length; j++) if (lm.lDone[j] === s.year && lm.lPol[j] === p && lm.lRank[j] === LandmarkRank.Great && (commissioned(s, st, j) || drivenBy(s, st, lm.lKind[j], lm.lBegun[j]))) n = 1 }
      st.ambitionRun[i] = n
      if (i === 0 && st.ambitionAt !== null) st.ambitionAt[s.year - st.opts.from] = n
      if (met || n < st.goals[amb[i]].need) continue
      st.ambitionYear[i] = s.year
      s.events.push({ year: s.year, type: EventType.AmbitionFulfilled, settlement: cap, other: -1, value: amb[i], extra: s.year - st.opts.from })
    }
    aimYear(s, st) // lane v11
    return
  }
  // (lane N3b: towns the realm took in war this year: Conquered events whose town is now the realm's)
  // (in wars the realm declared; and the seat must have led it to war itself at least once: a war option chosen on a card, not
  // left to the court, SeatState.warChoice)
  if (ps !== null && p >= 0) for (let e = st.ambSeen; e < s.events.length; e++) {
    const x = s.events[e], w = x.value
    if (x.type !== EventType.Conquered || s.year <= st.opts.from || x.settlement < 0 || x.settlement >= ps.polity.length || ps.polity[x.settlement] !== p) continue
    if (w >= 0 && w < ps.wAtt.length && ps.wAtt[w] === p) st.townsTaken++
  }
  // (lane W1: and the free towns its levies marched on this year and took)
  if (s.orders !== null) { const ox = s.orders; for (let i = 0; i < ox.n; i++) if (ox.kind[i] === OrderKind.March && ox.actor[i] === p && ox.acted[i] === s.year && ox.status[i] === OrderStatus.Fulfilled) st.townsTaken++ }
  if (!st.warChoice && s.orders !== null) {
    const ox = s.orders
    for (let i = 0; i < ox.n && !st.warChoice; i++) {
      if (ox.kind[i] !== OrderKind.Choice || ox.year[i] > s.year || ox.year[i] <= st.opts.from) continue
      const d = Math.floor(ox.target[i] / 8), o = ox.target[i] % 8
      if (d < 0 || d + 1 >= st.optStart.length || o === DEFER_OPTIONS.defer) continue
      const at = st.optStart[d] + o
      if (at < st.optStart[d + 1] && WAR_KEYS.indexOf(st.optKey[at]) >= 0) st.warChoice = true
    }
  }
  st.ambSeen = s.events.length
  for (let i = 0; i < amb.length; i++) {
    if (st.ambitionYear[i] >= 0) continue
    let ok = false
    switch (amb[i]) {
      case AmbitionKind.Endure: ok = s.year - st.opts.from >= SEAT.endureYears; break
      case AmbitionKind.Unify: {
        if (ps === null || cap < 0) break
        const L = s.terrain.landmass[s.cell[cap]]
        let all = 0, ours = 0, towns = 0
        for (const id of s.living) {
          if (s.outpost[id] || s.terrain.landmass[s.cell[id]] !== L) continue
          all += s.pop[id]
          const q = id < ps.polity.length ? ps.polity[id] : -1
          if (q === p) { ours += s.pop[id]; towns++ }
          else if (q >= 0 && overlordOf(ps, q) === p) ours += s.pop[id] // (lane N3: a vassal's or tributary's land is unified under us too)
        }
        const share = all > 0 ? ours / all : 0
        if (st.share0 < 0) st.share0 = share
        const keep = (st.share0 < SEAT.unifyShare ? st.share0 : SEAT.unifyShare) - SEAT.unifyKeep
        const now = towns >= SEAT.unifyTowns && st.warChoice && st.townsTaken >= SEAT.unifyTaken && share >= keep
        if (s.year > st.opts.from) st.ambitionRun[i] = now ? st.ambitionRun[i] + 1 : 0 // (lane R4: as Riches)
        ok = st.ambitionRun[i] >= SEAT.unifyYears
        break
      }
      case AmbitionKind.Faith: {
        const rel = s.rel
        if (rel === null || ps === null || p < 0) break
        for (let f = 0; f < rel.kind.length && !ok; f++) {
          if (rel.kind[f] !== FaithKind.Universal) continue
          const at = rel.holy[f] >= 0 ? rel.holy[f] : rel.foundAt[f]
          if (at >= 0 && at < ps.polity.length && ps.polity[at] === p && (rel.foundYear[f] === s.year || (p < rel.pcap && rel.state[p] === f))) ok = true
        }
        break
      }
      case AmbitionKind.Riches: {
        if (ps === null || p < 0) break
        const sum = new Float64Array(ps.pcap)
        for (const id of s.living) { const q = id < ps.polity.length ? ps.polity[id] : -1; if (q >= 0) sum[q] += s.wealth[id] }
        let top = true
        for (const q of ps.alive) if (q !== p && sum[q] > sum[p]) { top = false; break }
        // (lane R4: the seat's own year is not a year of it: play-test #3 "25 years running" met 24 years into the seat)
        if (s.year > st.opts.from) st.ambitionRun[i] = top ? st.ambitionRun[i] + 1 : 0
        ok = st.ambitionRun[i] >= SEAT.richesYears
        break
      }
      case AmbitionKind.Monument: {
        // lane N3b: a great landmark begun after the seat was taken and finished this year by the realm, not a castle or palace
        // (the capital's guarantee); a town's temple (lesser) no longer counts: every realm finished one
        const lm = st.lm
        if (ps === null || p < 0 || !lm) break
        for (let j = 0; j < lm.lDone.length && !ok; j++) {
          if (lm.lDone[j] !== s.year || lm.lPol[j] !== p || lm.lRank[j] !== LandmarkRank.Great || lm.lBegun[j] <= st.opts.from) continue
          if (lm.lKind[j] !== LandmarkKind.Castle && lm.lKind[j] !== LandmarkKind.Palace && (commissioned(s, st, j) || drivenBy(s, st, lm.lKind[j], lm.lBegun[j]))) ok = true
        }
        break
      }
      case AmbitionKind.Union: {
        if (ps === null || st.house < 0) break
        let n = 0
        for (const q of ps.alive) if (houseOf(s, q) === st.house) n++
        ok = n >= 2
        break
      }
    }
    if (ok) {
      st.ambitionYear[i] = s.year
      s.events.push({ year: s.year, type: EventType.AmbitionFulfilled, settlement: cap, other: -1, value: amb[i], extra: s.year - st.opts.from })
    }
  }
}
