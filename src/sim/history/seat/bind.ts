// seat: lane Z2, what binds a crown (link version 7, BIND_V). AI play-test #6: "Money and Authority hardly bind. 'Pay the lords' was right
// every time, and the succession and free-town cards mostly answer themselves"; bots lost no throne in 48 reigns of 200 years. The diagnosis
// (runs/z2/DIAGNOSIS.md): the chest filled by itself to its brim and no card cost a tenth of it, Authority was lost only by leaving matters
// to the court, and nothing the lords did could end a reign.
//
// So a crown has two ways to get a thing done, and neither is free:
//
//   coin       buys. The lords cost more each time they are paid, more when the chest is full, and more when nobody fears the crown (priceOfLords);
//              each payment quiets fewer of them (coverOf). The court eats a share of a full chest every year, a hoard is worth a throne, wars
//              are dear, a loan has a day on it, and what the crown sells it no longer takes in.
//   Authority  commands (100 - 20 x deference, rulers/deference.ts: the same meter as before). Lost with every new ruler, with wars lost,
//              debts broken, quarrels waited out and orders defied; won back by years, wars won, works finished, gifts, and lords faced down.
//              High, orders are carried out and the lords go home when told to; low, a war or a tax ordered may never happen (obeyOf), the
//              lords keep back a share of the taxes (keptOf), and a coup is likelier (coupOf).
//   the league when Authority is low the lords may swear one. A card says so the year they do, with what it would take to end it; while it
//              stands they may come for the throne, and a throne they take is lost (SeatEnd.Overthrown). A coup without a league is as before:
//              a new house, and the reign goes on.
//
// Everything a card says of these is History.seat.binds, a row per decision. Only in seated runs of link version 7 or later, with a stream of
// its own ('history-bind'): unseated histories and older links never come here (HistoryState.bind null).
import { AccessionHow, BindWhy as Y, CoinWhy as Cw, DecisionKind, EventType, OrderKind, OrderReason, OrderStatus, PurseDeed as Pd, ReckonWhy as Rw, ReignEnd, SeatOptionKey as K, WarOutcome } from '../../../contract.ts'
import type { SeatBind } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'
import { hash01 } from '../../rng.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { RULERS } from '../rulers/params.ts'
import { DeferenceCause, addDeference, deferenceOf, deferenceRelease } from '../rulers/deference.ts'
import { finDefaulted, finRevOrd, finSpend } from '../finance/hooks.ts'
import { FIN } from '../finance/params.ts'
import type { OrdersState } from '../orders/state.ts'
import { polityOrder } from '../orders/hooks.ts'
import { cardOrder } from '../orders/strike.ts'
import { commissionAfford, commissionOf, commissionPick, commissionTown } from '../orders/commission.ts'
import { SEAT } from './params.ts'
import type { SeatState } from './state.ts'
import { isStoryKind } from './stories/params.ts'
import { BIND, coupOf, coverOf, faceOf, hoardOf, keptOf, leaguePriceOf, lordsCarry, oathOf, obeyOf, overLawOf, paysLords, priceOfLords } from './bindParams.ts'

type Order = [number, number, number]
interface Opt { key: number; orders: Order[] }
interface Reckon { kind: number; subject: number; place: number; options: Opt[]; info?: number }

export interface BindState {
  seed: number
  rng: Rng
  rows: SeatBind[]
  /** Per row: the decision's year and kind. */
  rowYear: number[]
  rowKind: number[]
  /** Years the lords were paid, and what is left of the danger of a coup while the last gold is remembered; the lords faced down or feasted until, and their factor. */
  paid: number[]
  cover: number
  quietUntil: number
  quiet: number
  /** The levies armed until; the lords' refusal of last time. */
  armed: number
  /** The loan (years of revenue, as the paper says it), its day (-1 none), the last year one was refused; shares of the revenue given away, each until a year. */
  loan: number
  due: number
  refused: number
  given: { share: number; until: number }[]
  /** The year the lords' charter was signed (-1000 never). */
  rights: number
  /** The league: since when (-1), its last card, the last one's end; they were defied. The year the throne was lost to it (-1). */
  league: number
  leagueCard: number
  leagueOver: number
  defied: number
  fallen: number
  /** A Reckoning asked for this year (-1), and the last year of each. */
  ask: number
  last: number[]
  /** The great work the card of this year offers (-1). */
  work: number
  /** Points moved since the last card, by cause. */
  moved: Map<Y, number>
  /** Merge v7: what moved the chest since the last card, by cause (years of revenue), and what the chest held when it was last looked at (NaN: not yet). */
  coin: Map<Cw, number>
  held: number
  /** Events seen; the reign on the throne; the heir sworn to. */
  seen: number
  reign: number
  /** Ordinary cards a Reckoning still stands in for (seat/watch.ts). */
  owed: number
}
export const createBind = (seed: number, rng: Rng): BindState => ({ seed, rng, rows: [], rowYear: [], rowKind: [], paid: [], cover: 1, quietUntil: -1, quiet: 1, armed: -1, loan: 0, due: -1, refused: -1000, given: [], rights: -1000, league: -1, leagueCard: -1000, leagueOver: -1000, defied: 0, fallen: -1, ask: -1, last: [-1000, -1000, -1000, -1000], work: -1, moved: new Map(), coin: new Map(), held: NaN, seen: 0, reign: -2, owed: 0 })

const mine = (s: HistoryState, p: number): BindState | null => (s.bind !== null && p >= 0 && p === s.seatHeld ? s.bind : null)
/** Authority of realm p now, 0..100. */
export const authorityNow = (s: HistoryState, p: number): number => Math.max(0, 100 - (100 * deferenceOf(s, p)) / SEAT.deferFull)
/** p's chest in years of its ordinary revenue (0 without coin). */
export const chestOf = (s: HistoryState, p: number): number => { const R = finRevOrd(s, p); return R > 0 ? s.fin!.treas[p] / R : 0 }
/** Merge v7: the chest of the seat's realm moved by `x` coin for `why` (told on the next card; it moves nothing itself). */
function coinFor(B: BindState, R0: number, x: number, why: Cw): void { if (R0 > 0 && x !== 0) B.coin.set(why, (B.coin.get(why) ?? 0) + x / R0) }
/** finance/system.ts fiscalYear, before the year's coin: what was paid out or came in since the last look. */
export function coinSeen(s: HistoryState, p: number): void {
  const B = mine(s, p)
  if (B === null || s.fin === null) return
  if (Number.isFinite(B.held)) coinFor(B, finRevOrd(s, p), s.fin.treas[p] - B.held, Cw.Paid)
  B.held = s.fin.treas[p]
}
/** finance/system.ts fiscalYear: what the year did to the chest, by cause; and what it holds after. */
export function coinYear(s: HistoryState, p: number, parts: readonly (readonly [Cw, number])[]): void {
  const B = mine(s, p)
  if (B === null || s.fin === null) return
  for (const [w, x] of parts) coinFor(B, finRevOrd(s, p), x, w)
  B.held = s.fin.treas[p]
}
const unpaid = (s: HistoryState, p: number): boolean => s.fin !== null && p < s.fin.pcap && s.fin.unpaid[p] >= 1
/** Times the lords were paid in living memory. */
const timesPaid = (s: HistoryState, B: BindState): number => B.paid.filter((y) => s.year - y < BIND.memory).length
export const lordsPrice = (s: HistoryState, p: number): number => { const B = s.bind!; return priceOfLords(chestOf(s, p), authorityNow(s, p), timesPaid(s, B)) }

/** Authority gained (points > 0) or lost, with its cause for the next card. */
export function shift(s: HistoryState, p: number, points: number, why: Y): void {
  const B = mine(s, p)
  if (B === null || points === 0) return
  const was = authorityNow(s, p)
  if (points < 0) addDeference(s, p, (-points * SEAT.deferFull) / 100, DeferenceCause.Player)
  else { const v = deferenceOf(s, p); if (v > 0) { const run = s.defer!.run[p], fig = s.defer!.figurehead[p]; deferenceRelease(s, p, Math.max(0, 1 - (points * SEAT.deferFull) / 100 / v)); s.defer!.run[p] = run; if (fig && deferenceOf(s, p) >= SEAT.deferDecline / 2) s.defer!.figurehead[p] = 1 } }
  const d = authorityNow(s, p) - was
  if (Math.abs(d) >= 0.5) B.moved.set(why, (B.moved.get(why) ?? 0) + d)
}

/**
 * Merge v7 (polity/war.ts declarations): may p start a war of its own accord? The seat's realm only while its lords act for themselves: Authority
 * below leagueFrom now, and on the last card of an earlier year, so that the meter had said so. Wars ordered, and those of a bond, do not ask.
 */
export function lordsMarch(s: HistoryState, p: number): boolean {
  const B = mine(s, p)
  if (B === null) return true
  let i = B.rows.length - 1
  while (i >= 0 && B.rowYear[i] >= s.year) i--
  return i >= 0 && B.rows[i].authority < BIND.leagueFrom && authorityNow(s, p) < BIND.leagueFrom
}

// --- What the systems ask --------------------------------------------------------------------------------------------------------

/** rulers/hazards.ts: the factor on the danger of a coup beside the orders' own (seatOverthrow: placateMul while gold holds) and deference's (1 + k). */
export function bindCoup(s: HistoryState, p: number): number {
  const B = mine(s, p)
  if (B === null) return 1
  const a = authorityNow(s, p), k = Math.min(1, (100 - a) / 100)
  let m = (coupOf(a) / (1 + SEAT.deferOverthrow * k)) * hoardOf(chestOf(s, p))
  if (s.orders !== null && polityOrder(s.orders, OrderKind.Placate, p) >= 0) m *= B.cover / SEAT.placateMul
  if (B.quietUntil >= s.year) m *= B.quiet
  return m
}
/** polity/control.ts: the factor on the realm's strength (the levies armed). */
export const bindMass = (s: HistoryState, p: number): number => { const B = mine(s, p); return B !== null && B.armed >= s.year ? BIND.armMass : 1 }
/** finance/system.ts: the share of the year's coin that does not reach the crown. */
export function bindKept(s: HistoryState, p: number): number {
  const B = mine(s, p)
  if (B === null) return 0
  let x = keptOf(authorityNow(s, p))
  for (const g of B.given) if (g.until >= s.year) x += g.share
  return x > 0.75 ? 0.75 : x
}
/** What is said of the heir born in `born` of p's house: -1..1, from the seed alone. */
export const promiseOf = (B: BindState, p: number, born: number): number => 2 * hash01(B.seed ^ 0x5a32, (born + 5000) * 131 + p) - 1
/** rulers/system.ts: the factor on a new ruler's ability in the seat's realm. */
export const bindAbility = (s: HistoryState, p: number, born: number): number => { const B = mine(s, p); return B === null ? 1 : 1 + BIND.promise * promiseOf(B, p, born) }
/** rulers/system.ts: how much likelier a disputed succession is for an heir named against the law. */
export const bindOver = (s: HistoryState, p: number): number => (mine(s, p) === null ? SEAT.designateOver : overLawOf(authorityNow(s, p)))

/** The decision whose card gave order k (-1: given by hand). */
function rowOf(ox: OrdersState, k: number): number {
  for (let j = k - 1; j >= 0 && ox.year[j] === ox.year[k]; j--) if (ox.kind[j] === OrderKind.Choice) return ox.target[j] >> 3
  return -1
}
/** orders/system.ts, at give: the lords do not carry out order k. One draw of this pass's own stream, only where the outcome is open. */
export function bindRefuses(s: HistoryState, ox: OrdersState, k: number): boolean {
  const B = s.bind
  if (B === null || !lordsCarry(ox.kind[k]) || !cardOrder(ox, k)) return false
  const p = ox.kind[k] === OrderKind.Fortify ? s.pol!.polity[ox.actor[k]] : ox.actor[k], d = rowOf(ox, k)
  if (mine(s, p) === null || d < 0 || d >= B.rows.length || isStoryKind(B.rowKind[d])) return false
  if (B.rows[d].obey >= 1 || B.rng.next() < B.rows[d].obey) return false
  shift(s, p, -BIND.left, Y.Left)
  return true
}

/** orders/seatOrders.ts: Placate at give. The price of the card, and what the gold leaves of the danger; null: the old price. */
export function bindPay(s: HistoryState, ox: OrdersState, k: number): number | null {
  const B = mine(s, ox.actor[k]), d = B === null ? -1 : rowOf(ox, k)
  if (B === null) return null
  const kind = d >= 0 && d < B.rows.length ? B.rowKind[d] : -1
  return paysLords(kind) ? (kind === DecisionKind.Reckoning ? leaguePriceOf(B.rows[d].price) : B.rows[d].price) : null
}
export function bindPaid(s: HistoryState, ox: OrdersState, k: number): void {
  const p = ox.actor[k], B = mine(s, p)
  if (B === null) return
  const d = rowOf(ox, k), kind = d >= 0 && d < B.rows.length ? B.rowKind[d] : -1
  if (!paysLords(kind)) { B.cover = SEAT.placateMul; if (kind === DecisionKind.Disaster) shift(s, p, BIND.gift, Y.Gift); return }
  const n = timesPaid(s, B)
  B.cover = coverOf(n)
  B.paid.push(s.year)
  if (n > 0) shift(s, p, -BIND.paid, Y.Paid)
  if (kind === DecisionKind.Reckoning && B.league >= 0 && B.rng.next() < BIND.leaguePaid) endLeague(s, B)
}

function endLeague(s: HistoryState, B: BindState): void { B.league = -1; B.defied = 0; B.leagueOver = s.year }

export const isBindOrder = (k: number): boolean => k >= OrderKind.Command && k <= OrderKind.Rights
export function bindCheck(s: HistoryState, kd: number, a: number, t: number): number {
  const R = OrderReason, B = s.bind
  if (B === null || mine(s, a) === null) return R.SystemOff
  if (kd !== OrderKind.Purse) return R.None
  const c = chestOf(s, a), coin = finRevOrd(s, a) >= FIN.minRev
  switch (t) {
    case Pd.OpenChest: return c >= BIND.open ? R.None : R.Refused
    case Pd.ArmLevies: return c >= BIND.arm ? R.None : R.Refused
    case Pd.TakeLoan: return coin && B.due < 0 && s.year - B.refused >= BIND.loanAgain && s.year - s.fin!.lastDefault[a] >= BIND.loanAgain ? R.None : R.Refused
    case Pd.PayLenders: return B.due >= 0 && s.fin !== null && s.fin.treas[a] >= B.loan * finRevOrd(s, a) ? R.None : R.Refused
    case Pd.GiveCustoms: return B.due >= 0 ? R.None : R.Refused
  }
  return R.NoTarget
}
export function bindGive(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): number {
  const B = s.bind!, p = ox.actor[k], t = ox.target[k], R0 = finRevOrd(s, p), fin = s.fin
  ox.acted[k] = s.year
  const no = (): number => { ox.reason[k] = OrderReason.Refused; return OrderStatus.Failed }
  const d = rowOf(ox, k)
  if (ox.kind[k] === OrderKind.Command) {
    const x = d >= 0 && d < B.rows.length ? B.rows[d] : null
    if (B.rng.next() >= (x?.face ?? faceOf(authorityNow(s, p), ps.pWars[p] > 0, unpaid(s, p)))) {
      shift(s, p, -BIND.defied, Y.Defied)
      if (B.league >= 0) B.defied++
      else if (ps.pCrisisUntil[p] > s.year) ps.pCrisisUntil[p] += 2
      return no()
    }
    if (ps.pCrisisUntil[p] > s.year + 1) ps.pCrisisUntil[p] = s.year + 1
    shift(s, p, BIND.faced, Y.Faced)
    B.quietUntil = s.year + BIND.faceYears; B.quiet = BIND.faceCover
    if (B.league >= 0) endLeague(s, B)
    return OrderStatus.Fulfilled
  }
  if (ox.kind[k] === OrderKind.Rights) {
    if (B.rng.next() >= BIND.rightsSign) return no() // (too few of them sign: nothing is given, and the league stands)
    B.given.push({ share: BIND.rightsShare, until: s.year + BIND.rightsYears })
    shift(s, p, -BIND.rights, Y.Rights)
    B.rights = s.year
    endLeague(s, B)
    if (ps.pCrisisUntil[p] > s.year + 1) ps.pCrisisUntil[p] = s.year + 1
    return OrderStatus.Fulfilled
  }
  const spend = (x: number): boolean => R0 <= 0 || finSpend(s, p, x * R0, 'other')
  const get = (x: number): void => { if (fin !== null) fin.treas[p] += x }
  switch (t) {
    case Pd.OpenChest: if (!spend(BIND.open)) return no(); shift(s, p, BIND.openGain, Y.Gift); B.quietUntil = s.year + BIND.openYears; B.quiet = BIND.openCover; break
    case Pd.ArmLevies: if (!spend(BIND.arm)) return no(); B.armed = s.year + BIND.armYears; break
    case Pd.TakeLoan: coinSeen(s, p); get(BIND.loan * R0); coinYear(s, p, [[Cw.Loan, BIND.loan * R0]]); B.loan = BIND.owed; B.due = s.year + BIND.loanYears; break
    case Pd.PayLenders: if (!finSpend(s, p, B.loan * R0, 'other')) return no(); B.due = -1; B.loan = 0; break
    case Pd.GiveCustoms: B.given.push({ share: BIND.customs, until: s.year + BIND.customsYears }); B.due = -1; B.loan = 0; break
  }
  return OrderStatus.Fulfilled
}
/** The lenders are not paid: nobody lends again for a generation, and everyone has seen what the crown's word is worth. */
function breakFaith(s: HistoryState, B: BindState, p: number): void {
  B.due = -1; B.loan = 0; B.refused = s.year
  if (s.fin !== null && p < s.fin.pcap) s.fin.stain[p] += FIN.stainRepudiate
  shift(s, p, -BIND.refused, Y.Default)
}

/** What an ordinary card's answer does to Authority beside its orders (seat/system.ts, with its Choice record). */
export function bindChoice(s: HistoryState, st: SeatState, d: number, o: number, failed: boolean): void {
  const p = st.dPolity[d], B = mine(s, p)
  if (B === null || o < 0 || st.optStart[d] + o >= st.optStart[d + 1]) return
  const i = st.optStart[d] + o, key = st.optKey[i], kind = st.dKind[d]
  if (isStoryKind(kind) || kind === DecisionKind.Rival) return
  if (kind === DecisionKind.Crisis && key === K.Endure && (st.dInfo[d] ?? -1) < 1000) shift(s, p, -BIND.waited, Y.Waited)
  if (key === K.Levy && !failed) shift(s, p, -BIND.tax, Y.Tax)
  if (key === K.Purge || key === K.RecallGeneral) shift(s, p, -BIND.purge, Y.Purge)
  if (kind === DecisionKind.Reckoning && key === K.Purge && !failed && B.league >= 0) endLeague(s, B)
  if (key === K.NameHeir && !failed && st.orderTarget[st.orderStart[i]] !== st.dInfo[d]) shift(s, p, -BIND.law, Y.Law)
  if (key === K.MarchOn && failed) shift(s, p, -BIND.beaten, Y.Beaten)
}

// --- The year --------------------------------------------------------------------------------------------------------------------

/**
 * Merge v7 (AI play-test: "the war ends even" beside "a war lost −10"): who came out of war w the better by the towns that changed hands for
 * good, the rule of its report (ui/seat/throne/warEnd.ts warResult): 1 we did, -1 they did, 0 even; null: no town did, or the terms say it.
 */
function townsSay(s: HistoryState, ps: PolityState, p: number, w: number): number | null {
  const o = ps.wOutcome[w], foe = ps.wAtt[w] === p ? ps.wDef[w] : ps.wAtt[w]
  if (o === WarOutcome.Conquest || o === WarOutcome.Tribute || o === WarOutcome.Vassalage || ps.pEnded[foe] >= 0) return null
  const falls = new Map<number, number>()
  for (const e of s.events) if (e.type === EventType.Conquered && e.value === w && e.settlement >= 0) falls.set(e.settlement, (falls.get(e.settlement) ?? 0) + 1)
  let nl = 0, ng = 0, L = 0, G = 0
  for (const [t, n] of falls) { if (n % 2 === 0) continue; if (ps.polity[t] === p) { ng++; G += s.pop[t] } else if (ps.polity[t] === foe) { nl++; L += s.pop[t] } }
  if (nl + ng === 0) return null
  const k = nl === ng ? 2 : 1.25
  return ng >= nl && G >= k * L ? 1 : nl >= ng && L >= k * G ? -1 : 0
}

/** lane v11: who came out of war w the better: 1 we did, -1 they did, 0 nobody; as Authority has it (bindYear). */
export function cameOut(s: HistoryState, ps: PolityState, p: number, w: number): number {
  const t = townsSay(s, ps, p, w)
  if (t !== null) return t
  const o = ps.wOutcome[w], up = o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || o === WarOutcome.Tribute || o === WarOutcome.Vassalage || o === WarOutcome.Reunified
  return up || o === WarOutcome.DefenderGains ? (up === (ps.wAtt[w] === p) ? 1 : -1) : 0
}

/** The year's news for Authority, the loan's day and the lords' league (before the seat's year: it may take the throne). */
export function bindYear(s: HistoryState, st: SeatState): void {
  const B = s.bind, ps = s.pol, R = s.rul
  if (B === null) return
  const from = B.seen
  B.seen = s.events.length
  B.ask = -1
  const p = st.polity
  if (ps === null || p < 0 || st.lostYear >= 0 || s.year <= st.opts.from || ps.pEnded[p] >= 0 || mine(s, p) === null) { if (R !== null && p >= 0 && p < R.pcap) B.reign = R.cur[p]; return }
  const cap = ps.pCapital[p]
  let toppled = false
  for (let e = from; e < s.events.length; e++) {
    const x = s.events[e]
    if (x.year < s.year) continue
    switch (x.type) {
      case EventType.ReignEnded: if (R !== null && x.value >= 0 && R.rPolity[x.value] === p && (x.extra === ReignEnd.Overthrown || x.extra === ReignEnd.Deposed)) toppled = true; break
      case EventType.PeaceMade: {
        const w = x.value
        if (w < 0 || w >= ps.wAtt.length || (ps.wAtt[w] !== p && ps.wDef[w] !== p)) break
        const o = ps.wOutcome[w], att = ps.wAtt[w] === p, t = townsSay(s, ps, p, w)
        if (t !== null) { if (t !== 0) shift(s, p, t > 0 ? BIND.warWon : -BIND.warLost, t > 0 ? Y.WarWon : Y.WarLost); break }
        const up = o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || o === WarOutcome.Tribute || o === WarOutcome.Vassalage
        if (up || o === WarOutcome.DefenderGains) shift(s, p, up === att ? BIND.warWon : -BIND.warLost, up === att ? Y.WarWon : Y.WarLost)
        break
      }
      case EventType.CrownDefault: case EventType.Repudiation: if (x.value === p) shift(s, p, -BIND.fault, Y.Default); break
      case EventType.BecameVassal: if (x.extra === 0 && x.settlement === cap) shift(s, p, -BIND.bowed, Y.Bowed); break
      case EventType.CapitalMoved: if (x.value === p && ps.pWars[p] > 0) shift(s, p, -BIND.capital, Y.Capital); break
      case EventType.OrderFulfilled: if (s.orders !== null && s.orders.kind[x.value] === OrderKind.Commission && s.orders.actor[x.value] === p) shift(s, p, BIND.work, Y.Work); break
    }
  }
  if (unpaid(s, p)) shift(s, p, -BIND.unpaid, Y.Unpaid)
  else if (s.defer !== null && deferenceOf(s, p) > 0) s.defer.value[p] *= BIND.year
  // a new ruler: the lords obey the crown, not yet the one who wears it
  if (R !== null && p < R.pcap && R.cur[p] !== B.reign) {
    const r = R.cur[p]
    if (B.reign !== -2 && r >= 0) {
      const how = R.rHow[r], child = s.year - R.rBorn[r] < RULERS.majority
      const sworn = s.orders !== null && s.orders.kind.some((k, i) => k === OrderKind.Designate && s.orders!.actor[i] === p && s.orders!.target[i] === R.rBorn[r] && s.orders!.status[i] === OrderStatus.Fulfilled)
      const lost = how === AccessionHow.Usurped || how === AccessionHow.Conquered ? BIND.usurper : ps.pCrisisUntil[p] > s.year && !child ? BIND.disputed : (child ? BIND.child : BIND.heir) - (sworn ? BIND.heir - BIND.sworn : 0)
      shift(s, p, -lost, Y.NewRuler)
    }
    B.reign = r
  }
  const a = authorityNow(s, p)
  if (B.league >= 0) {
    // a throne that falls while the league stands falls to it
    if (toppled) { B.fallen = s.year; return }
    if (a >= BIND.leagueEnd && B.rng.next() < BIND.fade) endLeague(s, B)
    else if (s.year - B.league >= 2 && R !== null && R.kill[p] === 0 && B.rng.next() < perilOf(s, B, ps, p)) {
      if (B.rng.next() < BIND.held + (BIND.heldAuth * a) / 100) { endLeague(s, B); shift(s, p, BIND.faced, Y.Faced) }
      else R.kill[p] = ReignEnd.Overthrown // (the ruler falls at the rulers' next year, and the throne with him)
    }
  } else if (R !== null && p < R.pcap && R.cur[p] >= 0 && R.rDyn[R.cur[p]] >= 0 && R.union[p] < 0 && ps.pMembers[p] >= BIND.leagueTowns && s.year - B.leagueOver >= BIND.leagueRest && a < BIND.leagueFrom) {
    const weak = (BIND.leagueFrom - a) / BIND.leagueFrom, ab = R.rAbility[R.cur[p]]
    const c = (BIND.league * weak + (unpaid(s, p) ? BIND.leagueUnpaid : 0) + (ps.pCrisisUntil[p] > s.year ? BIND.leagueCrisis : 0) + (finDefaulted(s, p) || s.year - B.refused < 20 ? BIND.leagueDefault : 0)) * (ab < 0.95 ? 1.5 : 1) * (B.quietUntil >= s.year ? 0.5 : 1)
    if (B.rng.next() < c) { B.league = s.year; B.defied = 0; B.leagueCard = -1000 }
  }
  // what the throne is asked about its chest, its debts and its lords
  const chest = chestOf(s, p), coin = finRevOrd(s, p) >= FIN.minRev, rest = (w: Rw, n: number) => s.year - B.last[w] >= n
  if (B.league >= 0 && s.year - B.leagueCard >= BIND.leagueAgain) B.ask = Rw.League
  else if (B.due >= 0 && s.year >= B.due) B.ask = Rw.Due
  else if (coin && chest < BIND.empty && (ps.pWars[p] > 0 || unpaid(s, p)) && rest(Rw.Empty, BIND.emptyEvery)) B.ask = Rw.Empty
  else if (coin && chest >= BIND.full && ps.pWars[p] === 0 && rest(Rw.Full, BIND.fullEvery)) B.ask = Rw.Full
}
/** The chance a year that the league comes for the throne. */
const perilOf = (s: HistoryState, B: BindState, ps: PolityState, p: number): number => BIND.come + (BIND.comeWeak * (100 - authorityNow(s, p))) / 100 + (unpaid(s, p) ? BIND.comeUnpaid : 0) + (ps.pWars[p] > 0 ? BIND.comeWar : 0) + BIND.defiedCome * B.defied

/** The card of the crown's reckoning this year (seat/watch.ts), null none. */
export function reckonCard(s: HistoryState, st: SeatState, ps: PolityState, p: number): Reckon | null {
  const B = s.bind
  if (B === null || B.ask < 0) return null
  B.work = -1
  const cap = ps.pCapital[p], purse = (key: number, t: number): Opt => ({ key, orders: [[OrderKind.Purse, p, t]] })
  const can = (o: Opt): boolean => bindCheck(s, OrderKind.Purse, p, o.orders[0][2]) === OrderReason.None
  const card = (options: Opt[]): Reckon => ({ kind: DecisionKind.Reckoning, subject: p, place: cap, info: B.ask, options })
  switch (B.ask) {
    case Rw.Full: {
      const a = authorityNow(s, p), amb = st.opts.ambitions?.[0] ?? -1
      const xs: [number, Opt][] = [[1.1 - a / 100, purse(K.OpenChest, Pd.OpenChest)], [0.15 + (s.rival?.cur ? 0.35 : 0) + (amb === 1 ? 0.4 : 0), purse(K.ArmLevies, Pd.ArmLevies)]]
      if (s.lm !== null && commissionOf(s, p) < 0 && commissionAfford(s, ps, p, SEAT.patronageTreasury)) { const t = commissionTown(s, ps, p); if (t >= 0 && commissionPick(s, p, t) >= 0) { B.work = commissionPick(s, p, t); xs.push([amb === 5 ? 9 : 0.45, { key: K.Commission, orders: [[OrderKind.Commission, p, t]] }]) } }
      xs.sort((x, y) => y[0] - x[0])
      return card([...xs.map(([, o]) => o).filter((o) => o.key === K.Commission || can(o)).slice(0, 3), { key: K.Retrench, orders: [] }])
    }
    case Rw.Empty: return card([purse(K.TakeLoan, Pd.TakeLoan), ...(s.orders === null || polityOrder(s.orders, OrderKind.Levy, p) < 0 ? [{ key: K.Levy, orders: [[OrderKind.Levy, p, -1] as Order] }] : []), { key: K.Retrench, orders: [] }].filter((o) => o.orders.length === 0 || o.orders[0][0] !== OrderKind.Purse || can(o)))
    case Rw.Due: return card([...[purse(K.PayLenders, Pd.PayLenders), purse(K.GiveCustoms, Pd.GiveCustoms)].filter(can), { key: K.RepudiateDebts, orders: [] }])
    case Rw.League: {
      const purged = s.orders !== null && polityOrder(s.orders, OrderKind.Purge, p) >= 0
      // (a charter is signed once in its time: lords who have one and swear again want the crown)
      return card([...(s.year - B.rights >= BIND.rightsYears ? [{ key: K.GrantRights, orders: [[OrderKind.Rights, p, -1] as Order] }] : []), ...(chestOf(s, p) >= leaguePriceOf(lordsPrice(s, p)) ? [{ key: K.Placate, orders: [[OrderKind.Placate, p, -1] as Order] }] : []), { key: K.FaceDown, orders: [[OrderKind.Command, p, -1]] }, ...(purged ? [] : [{ key: K.Purge, orders: [[OrderKind.Purge, p, -1] as Order] }]), { key: K.Endure, orders: [] }])
    }
  }
  return null
}

/** Decision d (kind, info) was put to the player: its row. */
export function bindShown(s: HistoryState, st: SeatState, d: number, kind: number, info: number): void {
  const B = s.bind, ps = s.pol, p = st.polity
  if (B === null) return
  const R = s.rul
  const promise: number[] = []
  if (kind === DecisionKind.Heir) for (let i = st.heirStart[d]; i < st.heirStart[d + 1]; i++) promise.push(promiseOf(B, p, st.heirBorn[i]))
  const a = authorityNow(s, p), n = timesPaid(s, B)
  if (p >= 0) coinSeen(s, p)
  B.rows.push({
    authority: a, moved: [...B.moved].map(([w, x]) => [w, Math.round(x)] as [Y, number]).filter(([, x]) => x !== 0), obey: obeyOf(a), face: ps !== null && p >= 0 ? faceOf(a, ps.pWars[p] > 0, unpaid(s, p)) : 0, kept: p >= 0 ? bindKept(s, p) : 0,
    spent: [...B.coin].map(([w, x]) => [w, Math.round(10 * x) / 10] as [Cw, number]).filter(([, x]) => x !== 0),
    chest: chestOf(s, p), price: p >= 0 ? lordsPrice(s, p) : 0, paid: n, cover: coverOf(n), owed: B.due >= 0 ? B.loan : 0, due: B.due,
    work: kind === DecisionKind.Reckoning && B.work >= 0 ? B.work : -1, league: B.league, rights: s.year - B.rights < BIND.rightsYears ? B.rights : -1, peril: B.league >= 0 && ps !== null && p >= 0 && R !== null ? perilOf(s, B, ps, p) * (1 - BIND.held - (BIND.heldAuth * a) / 100) : 0, promise,
  })
  B.rowYear.push(s.year); B.rowKind.push(kind)
  B.moved.clear(); B.coin.clear()
  if (kind !== DecisionKind.Reckoning) return
  B.last[info] = s.year
  if (info === Rw.League) B.leagueCard = s.year
  B.owed = Math.min(3, B.owed + 1)
}
/** What a cautious court does with a reckoning it is left (seat/watch.ts record). */
export function bindCourt(opts: readonly Opt[], info: number): number {
  const at = (...ks: number[]) => { for (const k of ks) { const i = opts.findIndex((o) => o.key === k); if (i >= 0) return i } return opts.length - 1 }
  return info === Rw.Due ? at(K.PayLenders, K.GiveCustoms) : info === Rw.League ? at(K.GrantRights, K.Placate) : info === Rw.Empty ? at(K.Levy, K.Retrench) : at(K.Retrench)
}
/** The lenders' day was let go by (the option without orders of their card, or no answer to it). */
export function bindUnpaidLenders(s: HistoryState, st: SeatState, d: number, o: number): void {
  const B = s.bind, p = st.dPolity[d]
  if (B === null || st.dKind[d] !== DecisionKind.Reckoning || st.dInfo[d] !== Rw.Due || o < 0 || B.due < 0 || mine(s, p) === null) return
  if (st.optKey[st.optStart[d] + o] === K.RepudiateDebts) breakFaith(s, B, p)
}
/** The law's heir and the best of the others, for the succession card (seat/choices6.ts): [law's promise, whether known]. */
export function heirWorth(s: HistoryState, p: number, born: number): number { const B = mine(s, p); return B === null || s.year - born < BIND.known ? 0 : promiseOf(B, p, born) }
/** The price of the lords' oath now. */
export const oathNow = (s: HistoryState, p: number): number => oathOf(lordsPrice(s, p))
export const copyBinds = (B: BindState): SeatBind[] => B.rows.map((x) => ({ ...x, moved: x.moved.map((m) => [...m] as [Y, number]), spent: x.spent.map((m) => [...m] as [Cw, number]), promise: x.promise.slice() }))
