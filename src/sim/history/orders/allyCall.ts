// orders: lane W1, an ally called to a war under way (seat-mode, link version 4: presets.ts WAR_HONESTY_V).
//
// The Ally order is a nudge: it lifts the chance of an alliance at the next slow step (every POLITY.slowStep years), and an ally
// comes only when a war is declared (polity/war.ts declare). Sought once the enemy is over the border it did nothing for that war,
// and the card offered it only against a sworn rival of the enemy (rivalry >= ALLIANCE.threat), so AI play-test #4 never saw it.
// Given by a card while the realm is at war, the envoys now get their answer at once: a realm that borders the enemy, is free to
// march and has reason to fear or hate it comes with chance callChance (one draw of the orders' stream), as an ally and into the
// war; or it says no. A hand-given Ally order, one given at peace, and every run of an older link stay the nudge they were.
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { ally, allied, overlordOf } from '../polity/bonds.ts'
import { bound } from '../polity/policy.ts'
import { relIdx, relationOf } from '../polity/relations.ts'
import { WAR } from '../polity/params.ts'
import { declare } from '../polity/war.ts'
import { threatOf } from '../polity/align.ts'
import { linkAlly, repFactor } from '../polity/oaths.ts'
import { beliefJoin } from '../beliefs/deception.ts'
import { WarKind } from '../../../contract.ts'
import { smoothstep } from '../../util.ts'
import { SEAT } from '../seat/params.ts'
import { WAR_HONESTY_V } from '../presets.ts'
import type { OrdersState } from './state.ts'
import { cardOrder } from './strike.ts'

/** The chance that x, asked by p, takes the field against p's enemy q now (0: it cannot or would not). Pure. */
export function callChance(s: HistoryState, ps: PolityState, p: number, q: number, x: number): number {
  if (x === p || x === q || ps.pEnded[x] >= 0 || ps.pWars[x] >= WAR.maxWars || atWar(ps, x, p) || atWar(ps, x, q) || bound(ps, x, q) || bound(ps, x, p) || overlordOf(ps, x) >= 0) return 0
  if (allied(ps, x, q) || allied(ps, x, p)) return 0
  const r = relIdx(ps, x, q)
  if (r < 0 || ps.relEdges[r].length === 0 || s.year < ps.relTruce[r]) return 0
  const e = ps.pExh[x] > 1 ? 1 : ps.pExh[x]
  const c = SEAT.callBase + SEAT.callRival * smoothstep(0.2, 1, ps.relR[r]) + SEAT.callFear * threatOf(s, ps, q, x) - SEAT.callCold * smoothstep(0.1, 0.7, relationOf(ps, p, x))
  if (c <= 0) return 0
  const out = c * smoothstep(0.1, 0.5, ps.pMass[x] / (ps.pMass[q] + 1e-9)) * (1 - e) * (repFactor(ps.og, p, x) ?? 1)
  return out > SEAT.callMax ? SEAT.callMax : out
}

/** The realm likeliest to make a difference if called against q: [realm, its chance], [-1, 0] when none is worth the envoys. */
export function callableAlly(s: HistoryState, ps: PolityState, p: number, q: number, contacted: (x: number) => boolean): [number, number] {
  let best = -1, bc = 0, bw = 0
  for (const x of ps.alive) {
    const c = callChance(s, ps, p, q, x)
    if (c < SEAT.callMin || !contacted(x)) continue
    const m = ps.pMass[x] / (ps.pMass[q] + 1e-9)
    const w = c * (m > 1 ? 1 : m)
    if (w > bw) { best = x; bc = c; bw = w }
  }
  return [best, bc]
}

/**
 * At give: Ally order k (a -> x) from a card while a is at war. Returns 1 when x came (allied, and at war with the enemy), 0 when it
 * refused, -1 when this is no such call (the order stays the nudge it was).
 */
export function seatAllyCall(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): number {
  if (s.seatRules < WAR_HONESTY_V || !cardOrder(ox, k)) return -1
  const p = ox.actor[k], x = ox.target[k]
  let q = -1, war = -1, best = 0
  for (const w of ps.activeWars) {
    const z = ps.wAtt[w] === p ? ps.wDef[w] : ps.wDef[w] === p ? ps.wAtt[w] : -1
    if (z < 0 || ps.wKind[w] !== WarKind.Conquest) continue
    const c = callChance(s, ps, p, z, x)
    if (c > best) { best = c; q = z; war = w }
  }
  if (q < 0) return -1
  if (ox.rng.next() >= best) return 0
  ally(s, ps, p < x ? p : x, p < x ? x : p, q)
  const wj = ps.wKind.length
  if (ps.og !== null) linkAlly(ps.og, wj, war)
  if (s.bel !== null) beliefJoin(s, ps, s.bel, x, p, q, wj) // (a pact made in secret comes to light at once)
  declare(s, ps, relIdx(ps, x, q), x, q, WarKind.Conquest, true)
  return 1
}
