// network (lane sn0): the network's acts as orders (OrderKind 85-112), given only by a Network seat's cards: the check when a card offers one or it is
// given, and what it does at give. Each is done at once, against the quote the card showed (reads.ts quote), and draws only from the network's
// own stream. Removing a ruler is an abstract hazard: a price, odds, a chance of being traced; its one effect on the world is the end of
// the reign (rulers' R.kill, as an epidemic or a sack does), and the succession follows the rulers' own rules.
import { NetLog, NetPull, OrderKind, OrderReason, OrderStatus, ReignEnd, TieEnd, VenueEnd } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { OrdersState } from '../orders/state.ts'
import type { NetworkState } from './state.ts'
import { NET } from './params.ts'
import { controls, fits, lastHouse, livePolity, liveTown, officesIn, quote, realmOf, removable } from './reads.ts'

export const isNetOrder = (k: number): boolean => k === OrderKind.NetVenue || k === OrderKind.NetInformer || k === OrderKind.NetAssassinate || k === OrderKind.NetBribe
  || k === OrderKind.NetSellIntel || (k >= OrderKind.NetTie && k <= OrderKind.NetRacket)

/** Why a network order could not act now (None when it may). */
export function netCheck(s: HistoryState, kd: number, t: number): number {
  const nx = s.net, R = OrderReason
  if (nx === null || s.pol === null) return R.SystemOff
  if (t < 0) return R.NoTarget
  const lo = t & 7
  if (kd === OrderKind.NetVenue) {
    const id = t >> 3
    if (!liveTown(s, id)) return R.NoTarget
    if (lo === 7) return lastHouse(nx, id) >= 0 ? R.None : R.NoTarget
    if (!fits(s, nx, id, lo)) return R.Unfit
    return quote(s, nx, kd, t).cost <= nx.coin ? R.None : R.TooWeak
  }
  const plain = kd === OrderKind.NetAssassinate || kd === OrderKind.NetBribe || kd === OrderKind.NetSellIntel || kd === OrderKind.NetCutouts
  const q = plain ? t : t >> 3
  if (!livePolity(s.pol, q) || q >= nx.exp.length) return R.NoTarget
  const ear = nx.ear[q] >= 0, off = officesIn(nx, q)
  switch (kd) {
    case OrderKind.NetInformer: if (lo === 0 ? ear : !ear) return R.AlreadyDone; break
    case OrderKind.NetTie: case OrderKind.NetRecommend: if (lo > 4) return R.NoTarget; if (off & (1 << lo)) return R.AlreadyDone; break
    case OrderKind.NetRetrench: if (!(off & (1 << lo))) return R.NoTarget; break
    case OrderKind.NetAssassinate: if (!ear) return R.Unknown; if (removable(s, q) < 0) return R.NoTarget; break // (it takes someone inside)
    case OrderKind.NetSellIntel: if (!ear) return R.Unknown; break
    case OrderKind.NetCutouts: if (nx.low[q] > s.year + 1) return R.AlreadyDone; break
    case OrderKind.NetRacket: if (!controls(nx, q)) return R.NotMember; break
  }
  return quote(s, nx, kd, t).cost <= nx.coin ? R.None : R.TooWeak
}

export function netLog(s: HistoryState, nx: NetworkState, kind: number, polity: number, a = -1, b = -1, d = -1): void {
  nx.log.push({ year: s.year, kind, polity, a, b, d })
}

export function openHouse(s: HistoryState, nx: NetworkState, town: number, kind: number, d = -1): void {
  nx.vTown.push(town); nx.vKind.push(kind); nx.vOpen.push(s.year); nx.vClose.push(-1); nx.vEnd.push(-1)
  netLog(s, nx, NetLog.Opened, realmOf(s, town), nx.vTown.length - 1, kind, d)
}
export function closeHouse(s: HistoryState, nx: NetworkState, v: number, end: number, d = -1): void {
  nx.vClose[v] = s.year; nx.vEnd[v] = end
  netLog(s, nx, NetLog.Closed, realmOf(s, nx.vTown[v]), v, end, d)
}
export function loseTie(s: HistoryState, nx: NetworkState, i: number, end: number, d = -1): void {
  nx.tTo[i] = s.year; nx.tEnd[i] = end
  netLog(s, nx, NetLog.TieLost, nx.tPol[i], i, end, d)
}
function addTie(s: HistoryState, nx: NetworkState, q: number, office: number, placed: number, d: number): void {
  nx.tPol.push(q); nx.tOff.push(office); nx.tFrom.push(s.year); nx.tTo.push(-1); nx.tEnd.push(-1)
  netLog(s, nx, NetLog.Tied, q, nx.tPol.length - 1, placed, d)
}

/** The decision behind order k (the Choice given just before it the same year), -1. */
function decisionOf(ox: OrdersState, k: number): number {
  for (let j = k - 1; j >= 0 && ox.year[j] === ox.year[k]; j--) if (ox.kind[j] === OrderKind.Choice) return ox.target[j] >> 3
  return -1
}

/** A network order is given (ordersBegin; its check has passed): done at once. Returns its status; the reason of a failure is set on ox. */
export function netGive(s: HistoryState, ox: OrdersState, k: number): number {
  const nx = s.net!
  const kd = ox.kind[k], t = ox.target[k], lo = t & 7, d = decisionOf(ox, k)
  const u = quote(s, nx, kd, t)
  ox.acted[k] = s.year
  nx.coin += u.gain - u.cost
  const refused = (): number => { ox.reason[k] = OrderReason.Refused; return OrderStatus.Failed }
  switch (kd) {
    case OrderKind.NetVenue: {
      const id = t >> 3, q = realmOf(s, id)
      if (lo === 7) closeHouse(s, nx, lastHouse(nx, id), VenueEnd.Closed, d)
      else openHouse(s, nx, id, lo, d)
      if (q >= 0) nx.exp[q] = u.exposure
      return OrderStatus.Fulfilled
    }
    case OrderKind.NetInformer: {
      const q = t >> 3
      nx.waver[q] = -1
      if (lo !== 1) nx.ear[q] = lo === 0 ? s.year : -1
      nx.exp[q] = u.exposure
      netLog(s, nx, NetLog.Informer, q, -1, lo === 0 ? 1 : lo === 1 ? 4 : 0, d)
      return OrderStatus.Fulfilled
    }
    case OrderKind.NetTie: case OrderKind.NetRecommend: {
      const q = t >> 3
      if (nx.rng.next() < u.odds) { addTie(s, nx, q, lo, kd === OrderKind.NetTie ? 0 : 1, d); nx.exp[q] = u.exposure; return OrderStatus.Fulfilled }
      nx.coin += u.cost / 2 // (half the purse comes back)
      nx.exp[q] = u.traced
      netLog(s, nx, NetLog.Refused, q, lo, kd === OrderKind.NetTie ? 0 : 1, d)
      return refused()
    }
    case OrderKind.NetRetrench: {
      const q = t >> 3
      for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tPol[i] === q && nx.tOff[i] === lo) loseTie(s, nx, i, TieEnd.LetGo, d)
      nx.exp[q] = u.exposure
      return OrderStatus.Fulfilled
    }
    case OrderKind.NetAssassinate: {
      const reign = removable(s, t)
      const done = nx.rng.next() < u.odds
      const traced = nx.rng.next() < Math.min(1, u.trace + (done ? 0 : NET.traceMiss))
      nx.strikes[t].push(s.year)
      if (done) { s.rul!.kill[t] = ReignEnd.Murdered; nx.cheap[t] = s.year + NET.cheapYears } // (the reign ends at this year's rulers' step)
      nx.exp[t] = traced ? u.traced : u.exposure
      netLog(s, nx, NetLog.Struck, t, reign, (done ? 1 : 0) + (traced ? 2 : 0), d)
      return done ? OrderStatus.Fulfilled : refused()
    }
    case OrderKind.NetBribe:
      netLog(s, nx, NetLog.Silence, t, Math.round(nx.exp[t] - u.exposure), -1, d)
      nx.exp[t] = u.exposure
      return OrderStatus.Fulfilled
    case OrderKind.NetCutouts:
      nx.low[t] = s.year + NET.lowYears
      netLog(s, nx, NetLog.LowBegan, t, -1, -1, d)
      return OrderStatus.Fulfilled
    case OrderKind.NetSellIntel:
      nx.exp[t] = u.exposure
      netLog(s, nx, NetLog.Sold, t, Math.round(u.gain), -1, d)
      return OrderStatus.Fulfilled
    case OrderKind.NetRacket:
      nx.exp[t >> 3] = u.exposure
      netLog(s, nx, NetLog.Pulled, t >> 3, lo <= NetPull.Levy ? lo : NetPull.Calm, -1, d)
      return OrderStatus.Fulfilled
  }
  return OrderStatus.Fulfilled
}
