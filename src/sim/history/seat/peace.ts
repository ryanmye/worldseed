// seat: lane v11 (link version 11, AIMS_V), the end of a war. AI play-test #11: a war struck for one town ("Madomupo, 900 people, back under the crown") was
// closed by the court within the year as won, without that town, and the player read of it seven years later under another card. So every war of the seat's
// realm that ends has a card of its own (a Tidings card, TidingWhy.WarOver) in the year it ends, whoever ended it: what was won and lost, whether it brought
// what it was fought for, and the last thing that can still be settled:
//
//   Ask, Buy   the town it was fought for, or the largest it cost us, asked for at the table or bought back;
//   Silver     the beaten pay for the war, and remember it;
//   Mend       a friendly peace: the bad blood falls to a part of what it was, and the lords who wanted more grumble;
//   Widows     the crown looks after those the war left behind;
//   and a monument to a victory, where the chest can bear one.
//
// The card draws nothing; what it offers are Cause orders (seat/aims.ts), with the chances it told.
import { CauseDeed as D, DecisionKind, EventType, LandmarkKind, OrderKind, OrderReason, SeatOptionKey as K, TidingWhy, TroubleWhy, WarKind } from '../../../contract.ts'
import type { SeatTiding } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { finRevOrd } from '../finance/hooks.ts'
import { commissionAfford, commissionOf, commissionPick } from '../orders/commission.ts'
import { orderCheck } from '../orders/system.ts'
import { AIM, askOdds, buyTerms, causeOf, silverOf } from './aims.ts'
import { cameOut, chestOf } from './bind.ts'
import type { SeatState } from './state.ts'
import type { Card, Option } from './watch.ts'

const foeOf = (ps: PolityState, w: number, p: number): number => (ps.wAtt[w] === p ? ps.wDef[w] : ps.wDef[w] === p ? ps.wAtt[w] : -1)

/** The town war w was fought for (-1 none that the record names): what the card that began it was about, or what the rival came for. */
function goalOf(s: HistoryState, st: SeatState, ps: PolityState, p: number, w: number): number {
  const ox = s.orders, foe = foeOf(ps, w, p)
  if (s.rival !== null) for (const x of s.rival.runs) if (x.polity === foe && x.us === p && x.start <= ps.wStart[w] && x.want >= 0 && ps.wAtt[w] === foe && (x.end < 0 || x.end >= ps.wStart[w])) return x.want
  if (ox === null || ps.wAtt[w] !== p) return -1
  for (let k = ox.n - 1; k >= 0; k--) {
    if (ox.kind[k] !== OrderKind.War || ox.actor[k] !== p || ox.target[k] !== foe || ox.year[k] > ps.wStart[w] || ox.year[k] < ps.wStart[w] - 5) continue
    let j = k - 1
    while (j >= 0 && ox.year[j] === ox.year[k] && ox.kind[j] !== OrderKind.Choice) j--
    if (j < 0 || ox.kind[j] !== OrderKind.Choice) return -1
    const d = ox.target[j] >> 3, kind = st.dKind[d]
    if (kind === DecisionKind.Revolt || kind === DecisionKind.Commune) return st.dSubject[d]
    if (kind === DecisionKind.Rival) return s.rival?.runs.find((x) => x.polity === foe)?.want ?? -1
    return -1
  }
  return -1
}
/** The largest town of ours that war w cost us (-1 none). */
function lostIn(s: HistoryState, ps: PolityState, p: number, w: number): number {
  const falls = new Map<number, number>(), foe = foeOf(ps, w, p)
  for (const e of s.events) if (e.type === EventType.Conquered && e.value === w && e.settlement >= 0) falls.set(e.settlement, (falls.get(e.settlement) ?? 0) + 1)
  let best = -1
  for (const [t, n] of falls) if (n % 2 === 1 && ps.polity[t] === foe && (best < 0 || s.pop[t] > s.pop[best])) best = t
  return best
}

/** The wars of the seat's that ended this year wait for their card (events from `from` on). */
export function peaceSeen(s: HistoryState, ps: PolityState, p: number, from: number): void {
  const T = s.aims
  if (T === null) return
  for (let e = from; e < s.events.length; e++) { const x = s.events[e]; if (x.type === EventType.PeaceMade && x.value >= 0 && x.value < ps.wAtt.length && foeOf(ps, x.value, p) >= 0 && !T.over.includes(x.value)) T.over.push(x.value) }
}
/** The card of the wars that are over (null: none is). */
export function peaceCard(s: HistoryState, st: SeatState, ps: PolityState, p: number): Card | null {
  const T = s.aims, Q = st.quiet
  if (T === null || Q === null || T.over.length === 0) return null
  // the war it is about: the one we began, else the deadliest; the others that ended with it are told in it
  const w = [...T.over].sort((a, b) => Number(ps.wAtt[b] === p) - Number(ps.wAtt[a] === p) || ps.wDead[b] - ps.wDead[a] || a - b)[0]
  const q = foeOf(ps, w, p), won = cameOut(s, ps, p, w), chest = chestOf(s, p), live = ps.pEnded[q] < 0, civil = ps.wKind[w] === WarKind.CivilWar
  let goal = goalOf(s, st, ps, p, w)
  if (goal < 0 || ps.polity[goal] === p) { const v = lostIn(s, ps, p, w); if (v >= 0) goal = v }
  const holder = goal >= 0 && goal < ps.polity.length ? ps.polity[goal] : -1
  const xs: Option[] = [], deeds: NonNullable<SeatTiding['deeds']> = []
  const put = (key: number, orders: Option['orders'], odds = 1, price = 0): void => {
    if (xs.length >= 3 || !orders.every(([kd, a, t]) => orderCheck(s, kd, a, t) === OrderReason.None)) return
    xs.push({ key, orders })
    deeds.push({ target: orders[0][2], odds, price, of: q })
  }
  const can = (x: number): boolean => finRevOrd(s, p) <= 0 || chest >= x
  if (live && goal >= 0 && holder === q && goal !== ps.pCapital[q]) {
    const c = Math.max(0.05, Math.min(AIM.tableMax, askOdds(s, ps, p, q, goal) + AIM.table * won)), b = buyTerms(s, ps, p, q, goal)
    if (won >= 0 && c >= AIM.askFrom) put(K.AskTown, [[OrderKind.Cause, p, causeOf(D.Ask, goal)]], c)
    if (can(b.price)) put(K.BuyTown, [[OrderKind.Cause, p, causeOf(D.Buy, goal)]], b.odds, b.price)
  }
  if (live && won > 0 && !civil) { const y = silverOf(s, p, q); if (y >= 0.25) put(K.TakeSilver, [[OrderKind.Cause, p, causeOf(D.Silver, q)]], AIM.silverOdds, y) }
  if (won > 0 && s.lm !== null && commissionOf(s, p) < 0 && commissionPick(s, p, ps.pCapital[p]) === LandmarkKind.Monument && commissionAfford(s, ps, p, 1.25)) put(K.Commission, [[OrderKind.Commission, p, ps.pCapital[p]]])
  if (live && !civil) put(K.MendPeace, [[OrderKind.Cause, p, causeOf(D.Mend, q)]])
  if (can(AIM.widows)) put(K.PayWidows, [[OrderKind.Cause, p, causeOf(D.Widows)]], 1, AIM.widows)
  if (xs.length === 0) put(K.LowerTolls, [[OrderKind.Cause, p, causeOf(D.Tolls)]])
  Q.over = {
    d: -1, year: s.year, why: TidingWhy.WarOver, foe: q, other: LandmarkKind.Monument, town: goal >= 0 ? goal : ps.pCapital[p], n: 0, born: -1, female: false, strength: 0, strength2: 0, match: 0, match2: 0, trouble: TroubleWhy.None,
    peace: { war: w, also: T.over.filter((x) => x !== w), won: won as -1 | 0 | 1, goal, holder }, deeds,
  }
  return { kind: DecisionKind.Tidings, subject: q, place: goal >= 0 ? goal : ps.pCapital[p], info: Q.runs.length, options: [...xs, { key: K.StayOut, orders: [] }] }
}
