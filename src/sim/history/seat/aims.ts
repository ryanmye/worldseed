// seat: lane v11 (link version 11, AIMS_V), what moves a reign's ambition. AI play-test #11: "The richest crown" stood at 0 of 25 for 91 years, and in that
// time not one card, and not one answer, said that it would move the count. A goal that only waits is no goal. So:
//
//   the card    when the count has stood still for some years and nobody else asks for the throne's time, the court brings the ambition itself (a Tidings
//               card, TidingWhy.Aim): how far it has come, why it does not move (AimWhy), and up to three answers that would move it, each at its price;
//   the means   the orders the throne already has where they serve (a claim, a march, a match, a work, a faith), and the ones that were missing (OrderKind.Cause):
//                 Ask     a weaker neighbour is told to give up a border town: it does, or it is offended, and everyone has heard it;
//                 Buy     silver for a border town, from a crown that has none;
//                 Fair    halls, roads and a yearly fair at a town of ours: the silver goes into the towns, and their trade grows for a generation;
//                 Tolls   a law: the crown takes less for some years, and what it leaves stays in the towns;
//                 NewAim  the ambition is given up, before the lords, and another taken: the way out of one that cannot be reached.
//
// Every chance a card tells is the one the order draws against (AimState.told). Draws only from a stream of its own ('history-aims'), in seated runs of link version
// 11 or later: unseated histories and older links never come here (HistoryState.aims null).
import { AimWhy as Y, AmbitionKind as Am, BindWhy, CauseDeed as D, LandmarkKind, LandmarkState, OrderKind, OrderReason, OrderStatus, PurseDeed, SeatOptionKey as K, TidingWhy } from '../../../contract.ts'
import type { AimMatter, SeatTiding } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { allied, overlordOf, protectorsOf } from '../polity/bonds.ts'
import { relIdx } from '../polity/relations.ts'
import { cedeTowns } from '../polity/war.ts'
import { believedMass } from '../beliefs/system.ts'
import { finCredit, finRevOrd, finSpend } from '../finance/hooks.ts'
import { tied } from '../rulers/marriage.ts'
import type { OrdersState } from '../orders/state.ts'
import { orderCheck } from '../orders/system.ts'
import { freeTown, marchChance, marchFront } from '../orders/march.ts'
import { strikeBlocked } from '../orders/strike.ts'
import { commissionAfford, commissionOf, commissionPick, commissionTown } from '../orders/commission.ts'
import { BARGAIN } from './bargainParams.ts'
import { BIND } from './bindParams.ts'
import { chestOf, shift } from './bind.ts'
import { SEAT } from './params.ts'
import { doomed, foesOf } from './foes.ts'
import { matchChance } from './rival.ts'
import { joinedHouses, oneCrown } from './goals.ts'
import type { SeatState } from './state.ts'
import { borderAdvantage, contacted, type Option } from './watch.ts'

export { AIM } from './aimParams.ts'
import { AIM } from './aimParams.ts'

export interface AimState {
  rng: Rng
  /** What the last card told of each Cause it offered: the target, its chance and price; and the year. */
  told: Map<number, { odds: number; price: number }>
  toldYear: number
  /** The fair's town and last year; the last year of the lowered tolls. */
  fair: number
  fairUntil: number
  tollsUntil: number
  /** The first ambition's count last year, the year it last moved, and the year of the last card about it. */
  n: number
  moved: number
  asked: number
  /** The ambition is given up: another is asked for at once. */
  dropped: boolean
  /** Cards of it left alone, one after the other. */
  shrugs: number
  /** Towns that came this year by word or silver, and from whom: they count as won (seat/goals.ts wonThisYear takes them); and whose every town won was. */
  came: [number, number][]
  from: Map<number, number>
  /** Wars of ours that are over and have had no card yet (seat/peace.ts). */
  over: number[]
}
export const createAims = (rng: Rng, from: number): AimState => ({ rng, told: new Map(), toldYear: -1, fair: -1, fairUntil: -1, tollsUntil: -1, n: 0, moved: from, asked: from, dropped: false, shrugs: 0, came: [], from: new Map(), over: [] })

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const quarter = (x: number): number => Math.round(x * 4) / 4
export const causeOf = (deed: number, x = 0): number => x * 16 + deed

/** trade.ts: the factor on the year's trade of town id (a fair held in the realm). */
export const aimIncome = (s: HistoryState, id: number): number => (s.aims!.fairUntil >= s.year && s.pol !== null && s.pol.polity[id] === s.seatHeld ? AIM.fairTrade : 1)

// --- A neighbour's town ----------------------------------------------------------------------------------------------------------

/** The town of q's on our border that is most worth asking for: never its capital, nor one of its last (`only`: this one, wherever on q's border with us it lies). */
export function theirTown(s: HistoryState, ps: PolityState, p: number, q: number, only = -1): number {
  const r = relIdx(ps, p, q)
  if (r < 0 || ps.pMembers[q] < AIM.leave) return -1
  let best = -1
  const E = ps.relEdges[r]
  for (let e = 0; e < E.length; e += 3) for (const v of [E[e], E[e + 1]]) {
    if (ps.polity[v] !== q || v === ps.pCapital[q] || s.outpost[v] || s.pop[v] < AIM.town || (only >= 0 && v !== only)) continue
    if (best < 0 || s.pop[v] > s.pop[best]) best = v
  }
  return best
}
const might = (s: HistoryState, ps: PolityState, p: number, q: number): number => armyOf(s, ps, p, q) / (ps.pMass[p] + 1e-9)
/** The chance that q gives up town v when we tell it to: by its army beside ours, its friends, and what the town is to it. */
export function askOdds(s: HistoryState, ps: PolityState, p: number, q: number, v: number): number {
  const share = s.pop[v] / (ps.pPop[q] + 1e-9)
  return clamp((AIM.ask - AIM.askArmy * might(s, ps, p, q)) * (protectorsOf(ps, q).some((x) => x !== p && ps.pEnded[x] < 0) ? AIM.askFriend : 1) * (share > AIM.much ? AIM.askMuch : 1), 0, AIM.askMax)
}
/** What q would want for town v (years of our revenue), and the chance that it sells: a crown short of silver, more; one that hates us, less. */
export function buyTerms(s: HistoryState, ps: PolityState, p: number, q: number, v: number): { price: number; odds: number } {
  const r = relIdx(ps, p, q), f = s.fin, share = s.pop[v] / (ps.pPop[q] + 1e-9)
  const short = chestOf(s, q) < 1, owes = f !== null && q < f.pcap && f.debt[q] > 0.5 * f.revOrd[q]
  return {
    price: clamp(quarter(AIM.price + AIM.priceTown * (s.pop[v] / (ps.pPop[p] + 1e-9))), AIM.price, AIM.priceMax),
    odds: clamp((AIM.sell + (short ? AIM.sellShort : 0) + (owes ? AIM.sellOwes : 0) - AIM.sellCold * Math.min(1, r >= 0 ? ps.relR[r] : 0)) * (share > AIM.much ? AIM.askMuch : 1), 0.05, AIM.sellMax),
  }
}
/**
 * The army of realm q as a card of p's tells it (lanes words10 and v11; AI play-test #11: "They are weaker than we are" beside 9 chances in 10 to lose): the strength came from
 * the spies and the chance from the true armies. From link version 11 both come from the captains, who are right; before it, what the spies believe.
 */
export const armyOf = (s: HistoryState, ps: PolityState, p: number, q: number): number => (s.aims !== null ? ps.pMass[q] : believedMass(s, ps, p, q))
/** What a beaten realm q can pay us (years of our revenue). */
export function silverOf(s: HistoryState, p: number, q: number): number { const R = finRevOrd(s, p), f = s.fin; return R > 0 && f !== null && q < f.pcap ? Math.min(AIM.silverMax, Math.floor((4 * AIM.silver * f.treas[q]) / R) / 4) : 0 }
const open = (ps: PolityState, p: number, q: number): boolean => q >= 0 && q !== p && ps.pEnded[q] < 0 && !atWar(ps, p, q) && !bound(ps, p, q) && !allied(ps, p, q)

// --- The orders (orders/seatOrders.ts) ---------------------------------------------------------------------------------------------

export function causeCheck(s: HistoryState, a: number, t: number): number {
  const R = OrderReason, T = s.aims, ps = s.pol
  if (T === null || ps === null || a !== s.seatHeld) return R.SystemOff
  const deed = t % 16, x = Math.floor(t / 16), c = chestOf(s, a)
  switch (deed) {
    case D.Ask: case D.Buy: {
      if (x < 0 || x >= ps.polity.length || s.abandoned[x] >= 0) return R.NoTarget
      const q = ps.polity[x]
      if (!(open(ps, a, q) || (q >= 0 && ps.pEnded[q] < 0 && overlordOf(ps, q) === a)) || x === ps.pCapital[q]) return R.NoTarget // (lane v11: one that bowed to us at a war's end can be asked too)
      return deed === D.Ask || c >= buyTerms(s, ps, a, q, x).price ? R.None : R.Refused
    }
    case D.Fair: return x < 0 || x >= ps.polity.length || ps.polity[x] !== a ? R.NotMember : T.fairUntil >= s.year ? R.AlreadyDone : c >= AIM.fairCost ? R.None : R.Refused
    case D.Tolls: return T.tollsUntil >= s.year ? R.AlreadyDone : s.bind === null ? R.SystemOff : R.None
    case D.NewAim: return R.None
    case D.Silver: case D.Mend: return x >= 0 && x < ps.pcap && x !== a && ps.pEnded[x] < 0 && !atWar(ps, a, x) && (deed === D.Mend || silverOf(s, a, x) > 0) ? R.None : R.NoTarget
    case D.Widows: return c >= AIM.widows || finRevOrd(s, a) <= 0 ? R.None : R.Refused
  }
  return R.NoTarget
}
export function causeGive(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): number {
  const T = s.aims!, p = ox.actor[k], t = ox.target[k], deed = t % 16, x = Math.floor(t / 16), told = T.toldYear === s.year - 1 ? T.told.get(t) : undefined, R0 = finRevOrd(s, p)
  ox.acted[k] = s.year
  T.shrugs = 0
  const no = (): number => { ox.reason[k] = OrderReason.Refused; return OrderStatus.Failed }
  const spend = (y: number): boolean => R0 <= 0 || finSpend(s, p, y * R0, 'other')
  switch (deed) {
    case D.Ask: {
      const q = ps.polity[x], r = relIdx(ps, p, q)
      ox.product[k] = x
      if (T.rng.next() >= (told?.odds ?? askOdds(s, ps, p, q, x))) {
        if (r >= 0) ps.relR[r] = Math.min(2, ps.relR[r] + AIM.askAnger)
        shift(s, p, -AIM.askLoss, BindWhy.Snubbed)
        return no()
      }
      if (r >= 0) ps.relR[r] = Math.min(2, ps.relR[r] + AIM.askSore)
      cedeTowns(s, ps, q, p, [x])
      won(s, x, q)
      return OrderStatus.Fulfilled
    }
    case D.Buy: {
      const q = ps.polity[x], y = told ?? buyTerms(s, ps, p, q, x)
      ox.product[k] = x
      if (T.rng.next() >= y.odds) { spend(AIM.envoys); return no() }
      if (!spend(y.price)) return no()
      finCredit(s, q, y.price * R0, 'subsidy')
      cedeTowns(s, ps, q, p, [x], 0.1)
      won(s, x, q)
      return OrderStatus.Fulfilled
    }
    case D.Fair: {
      if (!spend(AIM.fairCost)) return no()
      // (the silver is spent in the towns: the fair's own gets half of it, the others the rest by their size)
      let all = 0
      for (const id of s.living) if (ps.polity[id] === p && !s.outpost[id]) all += s.pop[id]
      for (const id of s.living) if (ps.polity[id] === p && !s.outpost[id]) s.wealth[id] += AIM.fairCost * R0 * ((id === x ? 0.5 : 0) + (0.5 * s.pop[id]) / Math.max(1, all))
      T.fair = x
      T.fairUntil = s.year + AIM.fairYears
      ox.product[k] = x
      return OrderStatus.Fulfilled
    }
    case D.Tolls: s.bind!.given.push({ share: AIM.tolls, until: s.year + AIM.tollYears }); T.tollsUntil = s.year + AIM.tollYears; for (const id of s.living) if (ps.polity[id] === p) ps.unrest[id] *= AIM.tollCalm; return OrderStatus.Fulfilled
    case D.NewAim: T.dropped = true; shift(s, p, -AIM.drop, BindWhy.Gave); return OrderStatus.Fulfilled
    case D.Silver: {
      const y = told ?? { odds: AIM.silverOdds, price: silverOf(s, p, x) }, r = relIdx(ps, p, x), sum = Math.min(s.fin?.treas[x] ?? 0, y.price * R0)
      if (r >= 0) ps.relR[r] = Math.min(2, ps.relR[r] + AIM.silverAnger)
      if (T.rng.next() >= y.odds || !finSpend(s, x, sum, 'other')) return no()
      finCredit(s, p, sum, 'subsidy')
      return OrderStatus.Fulfilled
    }
    case D.Mend: {
      const r = relIdx(ps, p, x)
      if (r >= 0) { ps.relR[r] *= AIM.mend; ps.relTruce[r] = Math.max(ps.relTruce[r], s.year) + AIM.mendYears }
      shift(s, p, -AIM.mendLoss, BindWhy.Soft)
      return OrderStatus.Fulfilled
    }
    case D.Widows:
      if (!spend(AIM.widows)) return no()
      shift(s, p, AIM.widowsGain, BindWhy.Gift)
      for (const id of s.living) if (ps.polity[id] === p) ps.unrest[id] *= AIM.widowsCalm
      return OrderStatus.Fulfilled
  }
  return no()
}
const won = (s: HistoryState, v: number, q: number): void => { s.aims!.came.push([v, q]) }

// --- The card ------------------------------------------------------------------------------------------------------------------------

/** The year's count of the first ambition, after it is judged (seat/ambitions.ts): when it last moved. */
export function aimYear(s: HistoryState, st: SeatState): void {
  const T = s.aims
  if (T === null || (st.opts.ambitions ?? []).length === 0) return
  const n = st.ambitionRun[0] ?? 0
  if (n !== T.n) { T.n = n; T.moved = s.year; T.shrugs = 0 }
}
/** The ambition stands still, and it is time to say so (`late`: the quiet has lasted). */
export function aimStill(s: HistoryState, st: SeatState, late: boolean): number {
  const T = s.aims, a = st.opts.ambitions?.[0]
  if (T === null || st.goals === null || a === undefined || a === Am.Endure || st.ambitionYear[0] >= 0 || !st.goals[a]) return -1
  const still = s.year - T.moved
  return still >= AIM.still && s.year - T.asked >= (late ? AIM.againLate : AIM.again) + AIM.shrug * T.shrugs ? still : -1
}

export interface AimAsk { row: Partial<SeatTiding>; options: Option[]; own: number }
/** The card of an ambition that stands still: why, and what would move it. null: it has nothing to offer. */
export function aimAsk(s: HistoryState, st: SeatState, ps: PolityState, p: number, still: number): AimAsk | null {
  const T = s.aims!, a = st.opts.ambitions![0], g = st.goals![a], y = s.year, k = st.people, cap = ps.pCapital[p], chest = chestOf(s, p), R = s.rul
  const xs: { o: Option; v: number }[] = [], deeds: NonNullable<SeatTiding['deeds']> = []
  const war = ps.pWars[p] > 0, can = (x: number, left: number): boolean => (s.fin === null || !(finRevOrd(s, p) > 0) || chest >= x + left)
  const ok = (o: Option): boolean => o.orders.every(([kd, x, t]) => orderCheck(s, kd, x, t) === OrderReason.None)
  const put = (v: number, key: number, orders: Option['orders'], odds = -1, price = 0, of = -1): void => {
    const o = { key, orders }
    if (!ok(o)) return
    xs.push({ o, v })
    if (orders[0][0] === OrderKind.Cause || orders[0][0] === OrderKind.Marry) deeds.push({ target: orders[0][2], odds, price, of })
  }
  // the neighbours we know
  const near: { q: number; m: number; r: number }[] = []
  for (let r = 0; r < ps.relA.length; r++) {
    const q = ps.relA[r] === p ? ps.relB[r] : ps.relB[r] === p ? ps.relA[r] : -1
    if (q >= 0 && ps.relEdges[r].length > 0 && ps.pEnded[q] < 0 && contacted(s, ps, k, q)) near.push({ q, r, m: might(s, ps, p, q) })
  }
  const strikes = (q: number): boolean => !war && ps.pExh[p] < SEAT.claimExh && open(ps, p, q) && borderAdvantage(ps, p, q) >= SEAT.claimAdv && strikeBlocked(s, ps, p, q) === OrderReason.None && !doomed(foesOf(s, ps, p, q, (z) => contacted(s, ps, k, z)))
  /** Every way to one town of q's (or to its best). */
  const reach = (q: number, only: number, worth: number): void => {
    if (!open(ps, p, q)) return
    const v = theirTown(s, ps, p, q, only)
    if (v < 0) return
    const c = askOdds(s, ps, p, q, v), b = buyTerms(s, ps, p, q, v)
    if (c >= AIM.askFrom) put(worth * c * 3, K.AskTown, [[OrderKind.Cause, p, causeOf(D.Ask, v)]], c, 0, q)
    if (b.odds >= AIM.sellFrom && can(b.price, AIM.leave1)) put(worth * b.odds * 2, K.BuyTown, [[OrderKind.Cause, p, causeOf(D.Buy, v)]], b.odds, b.price, q)
  }
  let why: number = Y.Asleep, foe = -1, other = -1, town = cap, x = 0, z = 0
  const arm = (): void => { if (xs.length === 0 && s.bind !== null && s.bind.armed < y && can(BIND.arm, AIM.leave1)) put(0.3, K.ArmLevies, [[OrderKind.Purse, p, PurseDeed.ArmLevies]]) }
  switch (a) {
    case Am.Unify: {
      const most = oneCrown(g.need), had = (q: number): number => { let n = 0; for (const [v, by] of T.from) if (by === q && ps.polity[v] === p) n++; return n }
      const all = near.filter((n) => open(ps, p, n.q)), free = all.filter((n) => had(n.q) < most) // (a crown that has given all that counts is no way on)
      let truce = Infinity
      for (const n of free) { if (y < ps.relTruce[n.r]) truce = Math.min(truce, ps.relTruce[n.r]); reach(n.q, -1, 1); if (strikes(n.q)) put(1.2, K.Strike, [[OrderKind.War, p, n.q]]) }
      let best = -1, bw = 0
      for (const u of s.living) if (ps.polity[u] === p) for (const v of ps.gNb[u] ?? []) if (freeTown(s, ps, v) && s.pop[v] >= SEAT.marchPop / 2 && s.know.known[k * s.terrain.cellCount + s.cell[v]] >= 0) { const w = marchChance(marchFront(s, ps, p, v)[0]) * s.pop[v]; if (w > bw) { bw = w; best = v } }
      if (best >= 0 && !war && marchFront(s, ps, p, best)[0] >= SEAT.marchMin) { town = best; put(1.5, K.MarchOn, [[OrderKind.March, p, best]]) }
      why = all.length > 0 && free.length === 0 ? Y.Spent : near.length === 0 ? (best >= 0 ? Y.Asleep : Y.Nobody) : free.length === 0 ? Y.Truce : free.every((n) => y < ps.relTruce[n.r]) ? Y.Truce : free.every((n) => n.m >= 1) ? Y.Strong : Y.Asleep
      if (why === Y.Truce) x = Number.isFinite(truce) ? truce : 0
      foe = (why === Y.Strong ? [...free].sort((m, n) => m.m - n.m) : why === Y.Truce ? free.filter((n) => ps.relTruce[n.r] === truce) : why === Y.Spent ? all : free)[0]?.q ?? near[0]?.q ?? -1
      arm()
      break
    }
    case Am.Riches: {
      const w = new Float64Array(ps.pcap)
      for (const id of s.living) if (ps.polity[id] >= 0) w[ps.polity[id]] += s.wealth[id]
      for (const q of ps.alive) if (q !== p && (foe < 0 || w[q] > w[foe])) foe = q
      why = Y.Richer
      x = foe >= 0 ? w[p] / (w[foe] + 1e-9) : 1
      let fair = cap
      for (const id of s.living) if (ps.polity[id] === p && !s.outpost[id] && (fair < 0 || s.through[id] > s.through[fair])) fair = id
      town = fair
      if (can(AIM.fairCost, 0.25)) put(3, K.HoldFair, [[OrderKind.Cause, p, causeOf(D.Fair, fair)]], 1, AIM.fairCost)
      if (chest >= 1) put(2, K.LowerTolls, [[OrderKind.Cause, p, causeOf(D.Tolls)]], 1, 0)
      if (foe >= 0 && strikes(foe)) put(1.6, K.Strike, [[OrderKind.War, p, foe]])
      for (const n of near) reach(n.q, -1, n.q === foe ? 1.2 : 0.8)
      break
    }
    case Am.Union: {
      const joined = joinedHouses(s, ps, p)
      const courts = near.filter((n) => !atWar(ps, p, n.q) && !joined.includes(n.q) && R !== null && n.q < R.pcap && !tied(R, p, n.q)).map((n) => ({ ...n, c: matchChance(s, ps, p, n.q, 1) })).filter((n) => n.c >= AIM.matchFrom).sort((m, n) => n.c - m.c || m.q - n.q)
      if (can(BARGAIN.dowry, 0.25)) for (const n of courts.slice(0, 3)) put(1 + n.c, K.OfferMatch, [[OrderKind.Marry, p, n.q]], n.c)
      foe = courts[0]?.q ?? near[0]?.q ?? -1
      why = near.length === 0 ? Y.Nobody : xs.length === 0 ? Y.NoHouse : Y.Asleep
      break
    }
    case Am.Faith: {
      const rel = s.rel, f = g.who
      if (rel === null || f < 0 || rel.endYear[f] >= 0) { why = Y.NoCity; break }
      const at = rel.holy[f] >= 0 ? rel.holy[f] : rel.foundAt[f], q = ps.polity[at] ?? -1
      town = at; foe = q
      why = q === p ? Y.OtherFaith : Y.NoCity
      if (rel.state[p] !== f) put(1.5, K.Embrace, [[OrderKind.Faith, p, f]])
      if (q >= 0 && q !== p) { reach(q, at, 2); if (strikes(q)) put(1.3, K.Strike, [[OrderKind.War, p, q]]) }
      else if (q < 0 && !war && freeTown(s, ps, at) && marchFront(s, ps, p, at)[0] >= SEAT.marchMin) put(2, K.MarchOn, [[OrderKind.March, p, at]])
      { const v = q === p && rel.state[p] === f && s.lm !== null && !war ? commissionTown(s, ps, p) : -1; if (v >= 0 && commissionPick(s, p, v) === LandmarkKind.GreatTemple) { put(2, K.Commission, [[OrderKind.Commission, p, v]]); other = LandmarkKind.GreatTemple; town = v } }
      arm()
      break
    }
    case Am.Monument: {
      const c = commissionOf(s, p), ox = s.orders, id = c >= 0 && ox !== null ? ox.product[c] : -1
      if (id >= 0 && s.lm!.lState[id] !== LandmarkState.Unfinished && s.lm!.lDone[id] < 0) { return null } // (the masons are at work: nothing to ask)
      const v = s.lm !== null ? commissionTown(s, ps, p) : -1, kind = v >= 0 ? commissionPick(s, p, v) : -1
      z = SEAT.commissionDown; x = chest
      if (v >= 0) town = v
      why = Y.Asleep
      if (v >= 0 && kind >= 0 && commissionAfford(s, ps, p, 1) && !war) { put(3, K.Commission, [[OrderKind.Commission, p, v]]); other = kind }
      else {
        why = war ? Y.Strong : v < 0 || kind < 0 ? Y.NoPlace : Y.Poor
        if (why === Y.Poor) {
          put(1.5, K.Levy, [[OrderKind.Levy, p, -1]])
        }
      }
      break
    }
  }
  const seen = new Set<number>()
  xs.sort((m, n) => n.v - m.v)
  // (no more than two of one kind: three doors to one house are no choice)
  const picked = xs.filter(({ o }) => { const n = xs.filter((m) => m.o.key === o.key && seen.has(m.o.orders[0][2])).length; if (n >= (o.key === K.OfferMatch ? 2 : 1)) return false; seen.add(o.orders[0][2]); return true }).map(({ o }) => o).slice(0, 3)
  const moves = picked.some((o) => o.key !== K.ArmLevies && o.key !== K.TakeLoan && o.key !== K.Levy)
  // the way out: an ambition that cannot be moved, or has not been for a generation
  if (still >= (moves ? AIM.dropLate : AIM.dropFrom)) { if (picked.length > 2) picked.pop(); put(0, K.NewAim, [[OrderKind.Cause, p, causeOf(D.NewAim)]], 1, 0); picked.push(xs[xs.length - 1].o) }
  if (picked.length === 0) return null
  const aim: AimMatter = { kind: a, n: st.ambitionRun[0] ?? 0, need: g.need, still, why: why as AimMatter['why'], x, y: z }
  return { row: { foe, other, town, n: 0, strength: foe >= 0 ? might(s, ps, p, foe) : 0, match: 0, aim, deeds: deeds.filter((d) => picked.some((o) => o.orders[0][2] === d.target)) }, options: picked, own: K.StayOut }
}
/** The card was put to the player: what it told is what the orders draw against. */
export function aimShown(s: HistoryState, x: SeatTiding): void {
  const T = s.aims
  if (T === null) return
  if (x.deeds) { T.told = new Map(x.deeds.map((d) => [d.target, { odds: d.odds, price: d.price }])); T.toldYear = s.year }
  if (x.why === TidingWhy.WarOver) T.over = []
  if (x.why === TidingWhy.Aim) { T.asked = s.year; T.shrugs = Math.min(3, T.shrugs + 1) }
}
