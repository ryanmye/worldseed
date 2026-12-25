// network (lane sn0): pure reads of a shadow network and the realms it lives in, and the quote of every act: what it costs, what it does to
// exposure, its odds. The cards show the quote and the act draws against the same one (network/acts.ts), so a card never lies.
import { NetAfterMode, NetAnswer, NetOffice, NetStage, NetTemper, NetWantKind, NetWay, NetWeakKind, OrderKind, VenueKind } from '../../../contract.ts'
import type { NetPerson } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { tierOf } from '../polity/state.ts'
import { chordCells } from '../orders/hooks.ts'
import type { NetworkState } from './state.ts'
import { DUKE, LAMP, NET, OPEN } from './params.ts'
import { askOf, doorQuote, foes, hoard, isOrder } from './door.ts' // lane z3
import { eyes, homeOf, household, isDuke, lampTalk, landed, lit, peersOdds, peersTalk, rents } from './noble.ts' // lane v10house
import { consentAdd, ours, payMul, priceMul, serves, talks } from './people.ts'

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)

export const livePolity = (ps: PolityState | null, q: number): ps is PolityState => ps !== null && q >= 0 && q < ps.P && ps.pEnded[q] < 0
/** The realm of a town now (-1). */
export const realmOf = (s: HistoryState, id: number): number => (s.pol !== null && id >= 0 && id < s.pol.polity.length ? s.pol.polity[id] : -1)
export const liveTown = (s: HistoryState, id: number): boolean => id >= 0 && id < s.count && s.abandoned[id] < 0 && s.outpost[id] === 0

export const sizeOf = (ps: PolityState, q: number): number => tierOf(ps.pPop[q], ps.pMembers[q], ps.pMulti[q] === 1, ps.worldPop)
export const tierMul = (ps: PolityState, q: number): number => NET.tier[sizeOf(ps, q)] ?? 1
/** lane z3: what our people in realm q cost a year. */
export function payIn(s: HistoryState, nx: NetworkState, q: number): number {
  let t = nx.ear[q] >= 0 && !isOrder(nx) ? NET.informerYear : 0
  if (livePolity(s.pol, q)) for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tPol[i] === q) t += tieYear(s.pol, nx, q, nx.people[nx.tWho[i]])
  if (livePolity(s.pol, q) && lit(nx)) t += LAMP.serve * tierMul(s.pol, q) * ours(nx, q).length // lane v10house
  return t
}

/** What an informer in realm q adds to the purse a year (< 0: costs). */
export const earYear = (s: HistoryState, nx: NetworkState, q: number): number => (lit(nx) ? -LAMP.serve * (livePolity(s.pol, q) ? tierMul(s.pol, q) : 1) : isOrder(nx) ? 0 : -NET.informerYear)

/** The offices held in realm q: a bit per NetOffice (`working`: only by those who serve us now, not taken or away). */
export function officesIn(nx: NetworkState, q: number, working = false): number {
  let m = 0
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tPol[i] === q && (!working || serves(nx.people[nx.tWho[i]]))) m |= 1 << nx.tOff[i]
  return m
}
export const countBits = (m: number): number => { let n = 0; for (; m > 0; m >>= 1) n += m & 1; return n }
/** Realm q is ruled from behind the throne. */
export const controls = (nx: NetworkState, q: number): boolean => countBits(officesIn(nx, q)) >= NET.control

/** The open houses (rows), of realm q (-2: all). */
export function housesIn(s: HistoryState, nx: NetworkState, q = -2): number[] {
  const out: number[] = []
  for (let v = 0; v < nx.vTown.length; v++) if (nx.vClose[v] < 0 && (q === -2 || realmOf(s, nx.vTown[v]) === q)) out.push(v)
  return out
}

/** Wealth a head over the world's settled people. */
export function worldWealth(s: HistoryState): number {
  let w = 0, p = 0
  for (const id of s.living) if (!s.outpost[id]) { w += s.wealth[id]; p += s.pop[id] }
  return p > 0 ? w / p : 0
}

/** A year's takings of a house of `kind` at town id. */
export function takings(s: HistoryState, id: number, kind: number, mean: number): number {
  const at = realmOf(s, id)
  const k = s.pop[id] / 100 + (at >= 0 && s.pol!.pCapital[at] === id ? NET.court : 0)
  const rich = mean > 0 && s.pop[id] > 0 ? clamp(s.wealth[id] / s.pop[id] / mean, NET.richMin, NET.richMax) : 1
  const cap = at >= 0 && s.pol!.pCapital[at] === id && (kind === VenueKind.GamingHouse || kind === VenueKind.MusicHouse) ? NET.capitalMul : 1
  return NET.rate[kind] * (k / (1 + k / NET.sizeHalf)) * rich * cap
}

/** What a year of official x costs (more with every other we have there). */
export const tieYear = (ps: PolityState, nx: NetworkState, q: number, x: NetPerson, others = countBits(officesIn(nx, q)) - 1): number => (isOrder(nx) ? 0 : x.pay ?? 1) * NET.tieYear * tierMul(ps, q) * payMul(x) * (1 + NET.yearMore * Math.max(0, others))
/** What a house takes of its trade: less while we lie low, while it is watched, and while its back rooms are empty. */
export const houseMul = (s: HistoryState, nx: NetworkState, v: number, q: number): number =>
  (q >= 0 && nx.low[q] > s.year ? NET.lowTake : 1) * (q >= 0 && nx.watched[q] === v ? NET.watchTake : 1) * (nx.vQuiet[v] > s.year ? NET.watchTake : 1)

/** How the ruler of q hunts (NetTemper): one we struck at, and they know it, hunts for that; else by who they are. */
export function temperOf(s: HistoryState, nx: NetworkState, q: number): number {
  const R = s.rul
  if (R === null || q < 0 || q >= R.pcap || R.cur[q] < 0) return NetTemper.Easy
  if ((nx.strikes[q] ?? []).some((x) => x.traced && s.year - x.year <= NET.avenge)) return NetTemper.Avenger
  const r = R.cur[q]
  return R.rPiety[r] >= 0.72 ? NetTemper.Pious : R.rWar[r] >= 0.62 ? NetTemper.Wrathful : R.rAbility[r] >= 1.12 ? NetTemper.Patient : NetTemper.Easy
}
export const hunts = (s: HistoryState, nx: NetworkState, q: number): boolean => s.rul !== null && q >= 0 && q < s.rul.pcap && nx.hunter[q] >= 0 && nx.hunter[q] === s.rul.cur[q]
/** A gaming house of ours stands in realm q (debts are made there). */
const gaming = (s: HistoryState, nx: NetworkState, q: number): boolean => housesIn(s, nx, q).some((v) => nx.vKind[v] === VenueKind.GamingHouse)
const cutsNow = (s: HistoryState, nx: NetworkState): number => Math.min(3, nx.cuts.filter((y) => s.year - y <= NET.cutMemory).length)

/** The year's takings and upkeep as things stand. */
export function books(s: HistoryState, nx: NetworkState): { income: number; upkeep: number } {
  const mean = worldWealth(s)
  let income: number = NET.trade, upkeep = 0
  let alms = isOrder(nx) ? OPEN.alms : 1 // lane z3
  if (isDuke(nx)) { income = rents(s, nx); upkeep = household(s, nx); alms = DUKE.steward } // lane v10house: rents, not a trade
  if (nx.open !== null) for (const x of nx.open.trade) if (x.until >= s.year) income += x.add
  const realms: number[] = []
  for (const v of housesIn(s, nx)) {
    const q = realmOf(s, nx.vTown[v])
    income += takings(s, nx.vTown[v], nx.vKind[v], mean) * houseMul(s, nx, v, q) * alms
    upkeep += NET.keep[nx.vKind[v]]
    if (realms.indexOf(q) < 0) realms.push(q)
  }
  upkeep += realms.length * (realms.length + 1)
  const ps = s.pol
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && livePolity(ps, nx.tPol[i])) {
    const q = nx.tPol[i], x = nx.people[nx.tWho[i]]
    upkeep += tieYear(ps, nx, q, x)
    if (nx.tOff[i] === NetOffice.Treasurer && serves(x)) income += NET.skim * tierMul(ps, q)
  }
  for (let q = 0; q < nx.ear.length; q++) if (nx.ear[q] >= 0 && !isOrder(nx)) upkeep += NET.informerYear
  if (lit(nx)) for (const x of ours(nx)) if (livePolity(ps, x.polity)) upkeep += LAMP.serve * tierMul(ps, x.polity) // lane v10house
  upkeep += (lit(nx) ? LAMP.poor : NET.hoard) * (nx.coin > 0 ? nx.coin : 0)
  return { income, upkeep }
}

/** Exposure in realm q a year from now, from x, with nothing done (the silence that wears off included). */
export function exposureNext(s: HistoryState, nx: NetworkState, q: number, x: number, year = s.year, owed = nx.owed[q] ?? 0): number {
  let n = 0, talk = 0
  for (const y of ours(nx, q)) if (serves(y)) { if (y.role < 5) n++; if (y.weak === NetWeakKind.Talk) talk++ }
  let g = NET.tieDrip * n * (n + 1) / 2 + (NET.talkMul - 1) * talk
  for (const v of housesIn(s, nx, q)) if (nx.vQuiet[v] <= year) g += NET.drip[nx.vKind[v]]
  if (nx.open !== null) { if (nx.open.front[q] >= year) g *= OPEN.frontMul; g += hoard(s, nx, q) + OPEN.foe * foes(nx, q) } // lane z3
  if (nx.open !== null && nx.open.deep !== null) g += eyes(s, nx, q, year) + lampTalk(nx) // lane v10house
  if (hunts(s, nx, q)) g *= NET.hunterMul
  if (officesIn(nx, q, true) & (1 << NetOffice.Spymaster)) g *= NET.spyMul
  const low = nx.low[q] > year, stage = nx.stage[q] ?? 0
  g += NET.huntFeed * stage * (nx.friend[q] >= 0 ? 0 : 1)
  if (low) g *= NET.lowMul
  return x * (low ? NET.lowKeep : stage > 0 ? NET.huntKeep : NET.expKeep) + g + NET.backShare * owed
}

/** The chance a year that the watched house is raided. */
export function raidChance(s: HistoryState, nx: NetworkState, q: number): number {
  const v = nx.watched[q] ?? -1
  if (v < 0 || nx.vClose[v] >= 0 || nx.vQuiet[v] > s.year) return 0
  return clamp(NET.watchRaid[nx.stage[q]] * (officesIn(nx, q, true) & (1 << NetOffice.Judge) ? NET.judgeMul : 1) * (temperOf(s, nx, q) === NetTemper.Wrathful ? NET.wrathMul : 1) * (landed(nx) !== null && homeOf(s, nx) === q ? DUKE.raid : 1), 0, 1)
}

/** The price of silence in realm q now: dearer each time lately, by the ruler's temper, and by how much the crown knows. */
export function silencePrice(s: HistoryState, nx: NetworkState, q: number, m: number): number {
  const t = temperOf(s, nx, q)
  return (NET.silence + NET.silencePer * Math.min(NET.known, nx.exp[q])) * m * (1 + NET.silenceMore * nx.bribes[q]) * (t === NetTemper.Pious ? 1.7 : t === NetTemper.Avenger ? 1.5 : t === NetTemper.Easy ? 0.85 : 1)
    * (nx.stage[q] >= NetStage.Known ? NET.silenceKnown : 1)
}

/** The ruler of q who could be removed (reign id), -1: none, or a throne another realm's ruler sits on. */
export function removable(s: HistoryState, q: number): number {
  const R = s.rul
  if (R === null || q < 0 || q >= R.pcap || R.cur[q] < 0 || R.union[q] >= 0 || R.kill[q] !== 0) return -1
  return R.rDyn[R.cur[q]] < 0 && s.gov === null ? -1 : R.cur[q]
}

export interface Quote {
  cost: number; gain: number
  /** What it adds to the purse a year (< 0: costs). */
  yearly: number
  /** Chance it comes off (-1: certain); chance it is traced to us when it does, and when it does not (-1). */
  odds: number; trace: number; missed: number
  /** Exposure in the realm after it, and when it is refused, fails or is traced (-1); how much of a fall comes back within some years. */
  exposure: number; traced: number; back: number
  /** The person it is about (-1). */
  who: number
  /** lane z3: a detail (the kind of a house). */
  detail?: number
}

/** What an act of the network costs, risks and does now (the target packed as OrderKind says). Pure. */
export function quote(s: HistoryState, nx: NetworkState, kind: number, target: number): Quote {
  const ps = s.pol, K = OrderKind
  if (kind === K.NetDoor) { const o: Quote = { cost: 0, gain: 0, yearly: 0, odds: -1, trace: -1, missed: -1, exposure: 0, traced: -1, back: 0, who: -1 }; doorQuote(s, nx, target >> 3, target & 7, o); return o } // lane z3
  const byPerson = kind === K.NetSave || kind === K.NetWant || kind === K.NetTie ? target >> 3 : kind === K.NetCutLoose ? target : -1
  const x8 = kind === K.NetHost || kind === K.NetInformer || kind === K.NetRecommend || kind === K.NetRetrench || kind === K.NetRacket || kind === K.NetFocus || kind === K.NetRelocate || kind === K.NetAfter
  const q = byPerson >= 0 ? nx.people[byPerson]?.polity ?? -1 : kind === K.NetVenue ? realmOf(s, target >> 3) : x8 ? target >> 3 : target
  const lo = target & 7
  const x = q >= 0 && q < nx.exp.length ? nx.exp[q] : 0
  const live = livePolity(ps, q), m = live ? tierMul(ps, q) : 1
  const o: Quote = { cost: 0, gain: 0, yearly: 0, odds: -1, trace: -1, missed: -1, exposure: x, traced: -1, back: 0, who: byPerson }
  const cheap = q >= 0 && nx.cheap[q] >= s.year ? NET.cheapMul : 1
  const n = q >= 0 ? countBits(officesIn(nx, q)) : 0
  const yearly = (y: NetPerson, others: number): number => (live ? (y.role === NetOffice.Treasurer ? NET.skim * m : 0) - tieYear(ps, nx, q, y, others) - (lit(nx) ? LAMP.serve * m : 0) : 0)
  switch (kind) {
    case K.NetVenue:
      if (lo === 7) {
        const v = lastHouse(nx, target >> 3)
        if (v >= 0) { o.gain = NET.open[nx.vKind[v]] / 2; o.exposure = Math.max(0, x - 5 - 4 * NET.drip[nx.vKind[v]]); o.yearly = NET.keep[nx.vKind[v]] - takings(s, target >> 3, nx.vKind[v], worldWealth(s)) * houseMul(s, nx, v, q) }
      } else {
        const abroad = housesIn(s, nx, q).length === 0
        o.cost = NET.open[lo] * (abroad ? NET.abroadMul : 1)
        o.exposure = x + NET.xOpen
        const realms = new Set(housesIn(s, nx).map((v) => realmOf(s, nx.vTown[v]))).size
        o.yearly = takings(s, target >> 3, lo, worldWealth(s)) - NET.keep[lo] - (abroad ? 2 * (realms + 1) : 0)
      }
      break
    case K.NetInformer:
      o.cost = NET.informer * m
      o.yearly = earYear(s, nx, q)
      o.exposure = x + NET.xInformer
      break
    case K.NetTie: {
      const y = nx.people[byPerson]
      if (y === undefined) break
      if (nx.open !== null) { // lane z3
        if (lo === NetWay.Begin) break
        const a = askOf(s, nx, y, lo)
        o.cost = a.cost; o.yearly = a.yearly; o.odds = a.odds; o.exposure = x + a.exposure; o.traced = x + a.traced
        break
      }
      const want = lo === NetWay.Want, lean = lo === NetWay.Lean
      o.cost = NET.tie * m * (1 + NET.tieMore * n) * priceMul(y) * cheap * (want ? NET.wantMul : lean ? (y.weak === NetWeakKind.Debts && gaming(s, nx, q) ? NET.leanDebts : NET.leanMul) : 1)
      o.yearly = yearly(y, n)
      o.odds = clamp((want ? NET.wantOdds : 0) + (nx.ear[q] >= 0 ? NET.tieOdds : NET.tieBlind) + consentAdd(y, n, nx.stage[q]) - (hunts(s, nx, q) ? NET.tieHunter : 0) - NET.cutOdds * cutsNow(s, nx), 0.08, 0.93)
      o.exposure = x + NET.xTie
      o.traced = x + NET.xRefused + NET.xRefusedMore * n + (lean ? NET.xLean : 0)
      if (lo === NetWay.Begin) { o.cost = 0; o.exposure = x } // (what a purse would cost is on the next card)
      break
    }
    case K.NetHost: // lane z3
      if (lo === 7) break
      if (lo === 2 || lo === 3) { // lane v10house: a duke before its peers: the chance after it
        o.odds = Math.min(DUKE.peersBest, peersOdds(nx, q) + (lo === 2 ? DUKE.xDine : DUKE.xLand))
        if (lo === 2) o.cost = DUKE.dine * m; else o.yearly = -(1 - DUKE.landLeft) * rents(s, nx)
        break
      }
      if (lo === 0) { o.cost = OPEN.evening * m; o.exposure = x + OPEN.xEvening } else o.cost = OPEN.name * m
      break
    case K.NetRecommend:
      o.cost = NET.tie * m * (1 + NET.tieMore * n) * NET.placeMul * cheap
      o.yearly = live ? (lo === NetOffice.Treasurer ? NET.skim * m : 0) - (lit(nx) ? LAMP.serve * m : isOrder(nx) ? 0 : NET.tieYear * m * (1 + NET.yearMore * n)) : 0
      o.odds = clamp(NET.placeOdds - (hunts(s, nx, q) ? NET.tieHunter : 0) - NET.cutOdds * cutsNow(s, nx) + (nx.friend[q] >= 0 ? 0.15 : 0) + (landed(nx) !== null ? DUKE.putForward - peersTalk(s, nx, q, n)[0] : 0), 0.08, 0.93)
      o.exposure = x + NET.xPlace + (landed(nx) !== null ? peersTalk(s, nx, q, n)[1] : 0)
      o.traced = x + NET.xPlace
      break
    case K.NetRetrench: {
      const i = nx.tPol.findIndex((p, j) => nx.tTo[j] < 0 && p === q && nx.tOff[j] === lo)
      if (i >= 0) { const y = nx.people[nx.tWho[i]]; o.who = y.id; o.yearly = -yearly(y, n - 1) }
      o.exposure = x + NET.xDropped
      break
    }
    case K.NetAssassinate: {
      const seen = clamp(x / NET.known, 0, 1), off = officesIn(nx, q, true)
      const guard = attempts(s, nx, q)
      const grudges = ours(nx, q).filter((y) => serves(y) && y.want === NetWantKind.Grudge).length
      const duke = landed(nx) !== null && homeOf(s, nx) === q // lane v10house: riders of its own, and the first name that everyone says
      o.cost = NET.strike * m
      o.odds = clamp(NET.hit0 + NET.hitTie * countBits(off) + (off & (1 << NetOffice.Marshal) ? NET.hitMarshal : 0) + NET.hitGrudge * Math.min(2, grudges) + (duke ? DUKE.hit : 0) - NET.hitSeen * seen - NET.hitGuard * guard, NET.hitMin, NET.hitMax)
      o.trace = clamp(NET.trace0 + NET.traceSeen * seen - NET.traceTie * countBits(off) + (duke ? DUKE.traced : 0), NET.traceMin, NET.traceMax)
      o.missed = Math.min(1, o.trace + NET.traceMiss)
      o.exposure = x + NET.xStrike
      o.traced = x + NET.xTraced
      break
    }
    case K.NetBribe:
      o.cost = silencePrice(s, nx, q, m)
      o.exposure = Math.max(0, Math.min(NET.known, x) - NET.silenceOff)
      o.back = NET.silenceBack * (Math.min(NET.known, x) - o.exposure)
      break
    case K.NetSellIntel: o.gain = NET.sell * m; o.exposure = x + NET.xSell; break
    case K.NetRacket: o.gain = lo === 3 ? NET.levy * m : lo === 6 ? OPEN.masons * m : 0; o.exposure = x + (NET.xPull[lo] ?? (lo === 5 ? OPEN.xAlly : OPEN.xBuild)); break
    case K.NetSave: {
      const y = nx.people[byPerson]
      if (y === undefined) break
      if (lo === 0) {
        o.cost = NET.saveCost * m
        o.odds = clamp(NET.saveOdds + (officesIn(nx, q, true) & (1 << NetOffice.Judge) ? NET.saveJudge : 0) - (temperOf(s, nx, q) === NetTemper.Wrathful ? 0.15 : 0), 0.1, 0.95)
        o.traced = x + NET.xSaveFail
      } else {
        o.cost = NET.familyCost * m
        o.odds = clamp(1 - talks(y) + (y.weak === NetWeakKind.Family ? 0.4 : 0.22), 0.05, 0.95)
        o.traced = x + NET.xTalk
      }
      break
    }
    case K.NetCutLoose: o.exposure = Math.max(0, x + NET.xCut); break
    case K.NetWant:
      if (lo === NetAnswer.Pay) o.cost = NET.payMore * m
      else if (lo === NetAnswer.Calm) o.cost = NET.calmCost * m
      else if (lo === NetAnswer.Promise) o.odds = nx.people[byPerson]?.want === NetWantKind.Rank ? 0.75 : 0.5
      else if (lo === NetAnswer.Hold) { o.odds = clamp(0.35 + 0.6 * (nx.people[byPerson]?.loyal ?? 0), 0, 0.95); o.traced = x + NET.xBetray }
      else if (lo === NetAnswer.LetGo) o.exposure = x + NET.xDropped
      break
    case K.NetRelocate:
      if (lo === 0) { o.cost = NET.emptyCost * m; o.exposure = Math.max(0, x - NET.emptyOff) }
      else {
        for (const v of housesIn(s, nx, q)) o.gain += NET.open[nx.vKind[v]] / 2
        o.exposure = NET.fledLeft
      }
      break
    case K.NetSacrifice: o.cost = NET.masterCost * m; o.exposure = Math.min(x, NET.masterLeft); break
    case K.NetAfter:
      if (lo === NetAfterMode.Cover) { o.cost = NET.coverCost * m; o.exposure = Math.max(0, x - NET.coverOff) }
      else if (lo === NetAfterMode.StandBehind) o.cost = NET.standCost * m
      else if (lo === NetAfterMode.KeepAway) o.exposure = Math.max(0, x - NET.awayOff)
      else if (lo === NetAfterMode.Spoils) { o.gain = NET.spoils * m; o.exposure = x + 6 }
      else if (lo === NetAfterMode.SendFor) { o.cost = NET.sendCost * m; o.yearly = earYear(s, nx, q) }
      break
  }
  return o
}
/** Our attempts on the rulers of q that the palace guard remembers. */
export const attempts = (s: HistoryState, nx: NetworkState, q: number): number => (nx.strikes[q] ?? []).filter((y) => s.year - y.year <= NET.guardYears).length

/** The last house opened at town id that is open, -1. */
export function lastHouse(nx: NetworkState, id: number): number {
  for (let v = nx.vTown.length - 1; v >= 0; v--) if (nx.vTown[v] === id && nx.vClose[v] < 0) return v
  return -1
}

/** Town id can take a house of `kind` (one of each kind a town). */
export function fits(s: HistoryState, nx: NetworkState, id: number, kind: number): boolean {
  if (!liveTown(s, id) || kind < 0 || kind > VenueKind.MusicHouse || s.pop[id] < 100 * NET.needs[kind]) return false
  for (let v = 0; v < nx.vTown.length; v++) if (nx.vTown[v] === id && nx.vKind[v] === kind && nx.vClose[v] < 0) return false
  return true
}

/** The best house to open: in realm q (`abroad` false), or in a realm we are not in that our people have met. [town, kind], [-1, -1] none. */
export function bestHouse(s: HistoryState, nx: NetworkState, q: number, abroad: boolean, people: number): [number, number] {
  const mean = worldWealth(s)
  const at = q >= 0 && s.pol !== null && s.pol.pCapital[q] >= 0 ? s.pol.pCapital[q] : nx.town
  const N = s.terrain.cellCount
  const inside = new Set(housesIn(s, nx).map((v) => realmOf(s, nx.vTown[v])))
  let bt = -1, bk = -1, bs = 0
  for (const id of s.living) {
    const r = realmOf(s, id)
    if (s.outpost[id] || nx.exile[r] >= 0 || (abroad ? r < 0 || r === q || inside.has(r) : r !== q)) continue
    if (abroad && (people < 0 || s.know.known[people * N + s.cell[id]] < 0)) continue
    for (let k = 0; k <= VenueKind.MusicHouse; k++) {
      if (!fits(s, nx, id, k)) continue
      const net = takings(s, id, k, mean) - NET.keep[k]
      const score = net / ((NET.open[k] + 20) * (1 + chordCells(s, s.cell[at], s.cell[id]) * s.terrain.n / 1.12 / NET.farCells))
      if (net > 0 && score > bs) { bs = score; bt = id; bk = k }
    }
  }
  return [bt, bk]
}
