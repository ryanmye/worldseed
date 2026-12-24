// orders: lane R2, a war chosen on a seat card is declared (seat-mode; AI play-test #3 and the bots: "Strike" seldom led to war).
//
// A War order is a nudge (orders/system.ts): the pair's rivalry is read higher and the declaration chance of the ordered side is
// ORDERS.warMul times higher, but polity/war.ts declarations weigh the border with smoothstep(WAR.advLow, WAR.advHigh, adv), so
// a realm under parity at the border never declares, and one just over it (an Opening's 1.25) about one time in four over the
// order's 25 years, a decade later. The bots' aggressive persona chose Strike 9 times on seed 7 and began 1 war.
// A card is the throne's own decision: a War order given by a card (the Choice record of the same year just before it, the
// player's pick or the court's) is declared the year it is given, when it can be: a land border, no truce, no bond between the
// two, not at war already and the realm not at WAR.maxWars. Otherwise it stays the nudge it was. The war is fought by the
// war system's own rules (the defender's allies and protectors may join it: declare), so its risk is the war's.
// A War order given by hand (the Nudge panel, no Choice before it) is unchanged, and a run with no orders never comes here.
import { OrderKind, OrderReason } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { inCrisis, projAt } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { relIdx } from '../polity/relations.ts'
import { bound } from '../polity/policy.ts'
import { WAR } from '../polity/params.ts'
import { declare } from '../polity/war.ts'
import { whyPending } from '../why.ts'
import { rulerWar } from '../rulers/system.ts'
import { holyDrive, holyWarDeclared } from '../religion/system.ts'
import { ORDERS } from './params.ts'
import { SEAT } from '../seat/params.ts'
import { RIVAL_V } from '../presets.ts' // lane Y2
import type { OrdersState } from './state.ts'

/** Order k was given by a seat card: a Choice order of the same year comes just before it (only its card's orders between). */
export function cardOrder(ox: OrdersState, k: number): boolean {
  let j = k - 1
  while (j >= 0 && ox.year[j] === ox.year[k] && ox.kind[j] !== OrderKind.Choice) j--
  return j >= 0 && ox.year[j] === ox.year[k] && ox.kind[j] === OrderKind.Choice
}

/** a's best front over b on relation r: [projected power ratio, b's town there] ([0, -1] when none). */
function bestFront(ps: PolityState, a: number, b: number, r: number): [number, number] {
  const edges = ps.relEdges[r]
  let adv = 0, front = -1
  for (let e = 0; e < edges.length; e += 3) {
    const x = edges[e], y = edges[e + 1], c = edges[e + 2]
    const u = ps.polity[x] === a ? x : y, v = u === x ? y : x
    if (ps.polity[u] !== a || ps.polity[v] !== b) continue
    const z = projAt(ps, a, ps.dist[u] + c) / (projAt(ps, b, ps.dist[v]) + 1e-9)
    if (z > adv) { adv = z; front = v }
  }
  return [adv, front]
}

/**
 * lane Y2: t broke away from a within the last 3 years, and the truce between them was never sworn (a secession sets one of its own: relOath -1).
 * That truce was the Rowotoda bug: "Provinces rise" offers Strike at the realm that has just seceded, which could never be declared, and
 * a relation a few months old has no border edges yet. A crown that marches on its own rebels at once breaks no oath.
 */
export function rebels(s: HistoryState, ps: PolityState, a: number, t: number, r: number): boolean {
  return ps.pParent[t] === a && s.year - ps.pFounded[t] <= 3 && (ps.og === null || (ps.og.relOath[r] ?? -1) < 0)
}
/** As bestFront, over the towns as they stand now (a relation without edges yet). */
function frontNow(s: HistoryState, ps: PolityState, a: number, b: number): number {
  let best = 0
  for (const u of s.living) {
    if (u >= ps.polity.length || ps.polity[u] !== a) continue
    const nb = ps.gNb[u] ?? [], co = ps.gCost[u]
    for (let k = 0; k < nb.length; k++) if (ps.polity[nb[k]] === b) { const z = projAt(ps, a, ps.dist[u] + co[k]) / (projAt(ps, b, ps.dist[nb[k]]) + 1e-9); if (z > best) best = z }
  }
  return best
}

/**
 * lane Y2: why a card's war of a on t could not be declared now (OrderReason.None: it could). The rules of seatStrike below. In links of
 * version 6 and later no card offers a war this forbids, and one given all the same (a truce sworn, a border lost or an army broken in the
 * year between the card and the order) fails at once with this reason, which the next card tells: until then it stayed "in force" as a
 * nudge for 25 years (`slack`: an army a little less than the one the card was written for still marches),
 * and a player who had read "War is declared at once" saw nothing happen (AI play-test #5, Rowotoda 1455).
 */
export function strikeBlocked(s: HistoryState, ps: PolityState, a: number, t: number, slack = 1): number {
  const r = relIdx(ps, a, t), R = OrderReason
  if (atWar(ps, a, t)) return R.AlreadyDone
  if (r >= 0 && rebels(s, ps, a, t, r)) return ps.pWars[a] >= WAR.maxWars ? R.Busy : frontNow(s, ps, a, t) <= 0 ? R.NoBorder : frontNow(s, ps, a, t) < SEAT.strikeAdv * slack ? R.TooWeak : R.None
  if (r < 0 || ps.relEdges[r].length === 0) return R.NoBorder
  if (s.year < ps.relTruce[r] || bound(ps, a, t)) return R.Truce
  if (ps.pWars[a] >= WAR.maxWars) return R.Busy
  return bestFront(ps, a, t, r)[0] < SEAT.strikeAdv * slack || bestFront(ps, t, a, r)[0] * slack >= SEAT.openRevWeak ? R.TooWeak : R.None
}

/** At give (ordersBegin): a card's War order a -> t is declared now when it can be. Returns true when it was. */
export function seatStrike(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): boolean {
  if (ox.kind[k] !== OrderKind.War || !cardOrder(ox, k)) return false
  const a = ox.actor[k], t = ox.target[k]
  const r = relIdx(ps, a, t)
  const reb = s.seatRules >= RIVAL_V && r >= 0 && rebels(s, ps, a, t, r) // lane Y2
  if (reb) ps.relTruce[r] = s.year
  if (r < 0 || (ps.relEdges[r].length === 0 && !reb) || s.year < ps.relTruce[r] || bound(ps, a, t) || atWar(ps, a, t) || ps.pWars[a] >= WAR.maxWars) return false
  // (the coordinator's follow-up: seed 1's old power struck the realm its broken-away town went over to and was gone in 4 years:
  // an Opening is vetted at the border (seat/levers.ts), the other cards' war options are not, so a war is declared at once only
  // when the realm is not hopeless at the border: its best front at least SEAT.strikeAdv of theirs, theirs below SEAT.openRevWeak x
  // ours; otherwise the order stays the nudge it was)
  const [adv, front] = bestFront(ps, a, t, r)
  const [rev] = bestFront(ps, t, a, r)
  if (s.seatRules < RIVAL_V && (adv < SEAT.strikeAdv || rev >= SEAT.openRevWeak)) return false // (lane Y2: later links are asked before, strikeBlocked)
  if (ps.why) {
    // (causes: the best front, as the declarations weigh it; the order's flag)
    const e = ps.pExh[a] > 1 ? 1 : ps.pExh[a]
    whyPending(ps.why, ps.relR[r] + ORDERS.warRivalry, adv, e, ORDERS.warMul, inCrisis(s, ps, t), s.rul !== null ? rulerWar(s.rul, a) : 1, s.rel !== null ? holyDrive(s, s.rel, a, t) : 1, true, front, 1)
  }
  const w0 = ps.wKind.length
  declare(s, ps, r, a, t)
  if (s.rel !== null) holyWarDeclared(s, s.rel, a, t, w0)
  return true
}
