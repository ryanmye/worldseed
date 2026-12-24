// network (lane sn0): pure reads of a shadow network and the realms it lives in, and the quote of every act: what it costs, what it does to
// exposure, its odds. The cards show the quote and the act draws against the same one (network/acts.ts), so a card never lies.
import { NetOffice, NET_OFFICE_COUNT, OrderKind, VenueKind } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { tierOf } from '../polity/state.ts'
import { chordCells } from '../orders/hooks.ts'
import type { NetworkState } from './state.ts'
import { NET } from './params.ts'

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)

export const livePolity = (ps: PolityState | null, q: number): ps is PolityState => ps !== null && q >= 0 && q < ps.P && ps.pEnded[q] < 0
/** The realm of a town now (-1). */
export const realmOf = (s: HistoryState, id: number): number => (s.pol !== null && id >= 0 && id < s.pol.polity.length ? s.pol.polity[id] : -1)
export const liveTown = (s: HistoryState, id: number): boolean => id >= 0 && id < s.count && s.abandoned[id] < 0 && s.outpost[id] === 0

export const tierMul = (ps: PolityState, q: number): number => NET.tier[tierOf(ps.pPop[q], ps.pMembers[q], ps.pMulti[q] === 1, ps.worldPop)] ?? 1

/** The offices held in realm q: a bit per NetOffice. */
export function officesIn(nx: NetworkState, q: number): number {
  let m = 0
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tPol[i] === q) m |= 1 << nx.tOff[i]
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

/** The year's takings and upkeep as things stand. */
export function books(s: HistoryState, nx: NetworkState): { income: number; upkeep: number } {
  const mean = worldWealth(s)
  let income = NET.trade, upkeep = 0
  const realms: number[] = []
  for (const v of housesIn(s, nx)) {
    const q = realmOf(s, nx.vTown[v])
    income += takings(s, nx.vTown[v], nx.vKind[v], mean) * (q >= 0 && nx.low[q] > s.year ? NET.lowTake : 1)
    upkeep += NET.keep[nx.vKind[v]]
    if (realms.indexOf(q) < 0) realms.push(q)
  }
  upkeep += realms.length * (realms.length + 1)
  const ps = s.pol
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && livePolity(ps, nx.tPol[i])) {
    upkeep += NET.tieYear * tierMul(ps, nx.tPol[i])
    if (nx.tOff[i] === NetOffice.Treasurer) income += NET.skim * tierMul(ps, nx.tPol[i])
  }
  for (let q = 0; q < nx.ear.length; q++) if (nx.ear[q] >= 0) upkeep += NET.informerYear
  upkeep += NET.hoard * (nx.coin > 0 ? nx.coin : 0)
  return { income, upkeep }
}

/** Exposure in realm q a year from now, from x, with nothing done. */
export function exposureNext(s: HistoryState, nx: NetworkState, q: number, x: number, year = s.year): number {
  const m = officesIn(nx, q)
  let g = NET.tieDrip * countBits(m)
  for (const v of housesIn(s, nx, q)) g += NET.drip[nx.vKind[v]]
  if (s.rul !== null && q < s.rul.pcap && nx.hunter[q] >= 0 && nx.hunter[q] === s.rul.cur[q]) g *= NET.hunterMul
  if (m & (1 << NetOffice.Spymaster)) g *= NET.spyMul
  const low = nx.low[q] > year
  if (low) g *= NET.lowMul
  return x * (low ? NET.lowKeep : NET.expKeep) + g
}

/** The chance of a raid in a year at exposure x. */
export function raidChance(nx: NetworkState, q: number, x: number): number {
  if (x < NET.asked) return 0
  const u = (x - NET.asked) / (NET.known - NET.asked)
  return clamp((NET.raid0 + NET.raid1 * u * u) * (officesIn(nx, q) & (1 << NetOffice.Judge) ? NET.judgeMul : 1), 0, 1)
}

/** The ruler of q who could be removed (reign id), -1: none, or a throne another realm's ruler sits on. */
export function removable(s: HistoryState, q: number): number {
  const R = s.rul
  if (R === null || q < 0 || q >= R.pcap || R.cur[q] < 0 || R.union[q] >= 0 || R.kill[q] !== 0) return -1
  return R.rDyn[R.cur[q]] < 0 && s.gov === null ? -1 : R.cur[q]
}

const tieYearly = (m: number, office: number): number => m * ((office === NetOffice.Treasurer ? NET.skim : 0) - NET.tieYear)

export interface Quote { cost: number; gain: number; /** What it adds to the purse a year (< 0: costs). */ yearly: number; odds: number; trace: number; /** Exposure in the realm after it (and when it is traced or refused). */ exposure: number; traced: number }

/** What an act of the network costs, risks and does now (the target packed as OrderKind says). Pure. */
export function quote(s: HistoryState, nx: NetworkState, kind: number, target: number): Quote {
  const ps = s.pol
  const packed = kind === OrderKind.NetInformer || kind === OrderKind.NetTie || kind === OrderKind.NetRecommend || kind === OrderKind.NetRetrench || kind === OrderKind.NetRacket
  const q = kind === OrderKind.NetVenue ? realmOf(s, target >> 3) : packed ? target >> 3 : target
  const lo = target & 7
  const x = q >= 0 && q < nx.exp.length ? nx.exp[q] : 0
  const m = livePolity(ps, q) ? tierMul(ps, q) : 1
  const o: Quote = { cost: 0, gain: 0, yearly: 0, odds: -1, trace: -1, exposure: x, traced: -1 }
  const hunted = q >= 0 && s.rul !== null && q < s.rul.pcap && nx.hunter[q] >= 0 && nx.hunter[q] === s.rul.cur[q]
  const cheap = q >= 0 && nx.cheap[q] >= s.year ? NET.cheapMul : 1
  switch (kind) {
    case OrderKind.NetVenue:
      if (lo === 7) {
        const v = lastHouse(nx, target >> 3)
        if (v >= 0) { o.gain = NET.open[nx.vKind[v]] / 2; o.exposure = Math.max(0, x - 6 - 5 * NET.drip[nx.vKind[v]]) }
      } else {
        const abroad = housesIn(s, nx, q).length === 0
        o.cost = NET.open[lo] * (abroad ? NET.abroadMul : 1)
        o.exposure = x + NET.xOpen
        const realms = new Set(housesIn(s, nx).map((v) => realmOf(s, nx.vTown[v]))).size
        o.yearly = takings(s, target >> 3, lo, worldWealth(s)) - NET.keep[lo] - (abroad ? 2 * (realms + 1) : 0)
      }
      break
    case OrderKind.NetInformer:
      o.cost = lo === 0 ? NET.informer * m : lo === 1 ? NET.payMore * m : 0
      o.yearly = lo === 0 ? -NET.informerYear : lo === 2 ? NET.informerYear : 0
      o.exposure = x + (lo === 0 ? NET.xInformer : lo === 2 ? NET.xDropped : 0)
      break
    case OrderKind.NetTie:
      o.cost = NET.tie * m * cheap
      o.yearly = tieYearly(m, lo)
      o.odds = clamp((nx.ear[q] >= 0 ? NET.tieOdds : NET.tieBlind) - (hunted ? NET.tieHunter : 0), 0.05, 0.95)
      o.exposure = x + NET.xTie
      o.traced = x + NET.xRefused
      break
    case OrderKind.NetRecommend:
      o.cost = NET.tie * m * NET.placeMul * cheap
      o.yearly = tieYearly(m, lo)
      o.odds = clamp(NET.placeOdds - (hunted ? NET.tieHunter : 0), 0.05, 0.95)
      o.exposure = x + NET.xPlace
      o.traced = x + NET.xPlace
      break
    case OrderKind.NetRetrench: o.yearly = -tieYearly(m, lo); o.exposure = x + NET.xDropped; break
    case OrderKind.NetAssassinate: {
      const n = countBits(officesIn(nx, q)), seen = clamp(x / NET.known, 0, 1)
      let guard = 0
      for (const y of nx.strikes[q] ?? []) if (s.year - y <= NET.guardYears) guard++
      o.cost = NET.strike * m
      o.odds = clamp(NET.hit0 + NET.hitTie * n + (officesIn(nx, q) & (1 << NetOffice.Marshal) ? NET.hitMarshal : 0) - NET.hitSeen * seen - NET.hitGuard * guard, NET.hitMin, NET.hitMax)
      o.trace = clamp(NET.trace0 + NET.traceSeen * seen - NET.traceTie * n, NET.traceMin, NET.traceMax)
      o.exposure = x + NET.xStrike
      o.traced = x + NET.xTraced
      break
    }
    case OrderKind.NetBribe:
      o.cost = (NET.silence + NET.silencePer * x) * m
      o.exposure = Math.max(0, x - NET.silenceOff)
      break
    case OrderKind.NetCutouts: break
    case OrderKind.NetSellIntel: o.gain = NET.sell * m; o.exposure = x + NET.xSell; break
    case OrderKind.NetRacket: o.gain = lo === 3 ? NET.levy * m : 0; o.exposure = x + (NET.xPull[lo] ?? 0); break
  }
  return o
}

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
    if (s.outpost[id] || (abroad ? r < 0 || inside.has(r) : r !== q)) continue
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
export const OFFICES = NET_OFFICE_COUNT
