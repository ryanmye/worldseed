// network (lane sn0): the network's acts as orders (OrderKind 85-116), given only by a Network seat's cards: the check when a card offers one or it is
// given, and what it does at give. Each is done at once, against the quote the card showed (reads.ts quote), and draws only from the network's
// own stream. Removing a ruler is an abstract hazard: a price, odds, a chance of being traced; its one effect on the world is the end of
// the reign (rulers' R.kill, as an epidemic or a sack does), and the succession follows the rulers' own rules.
import { DecisionKind, NetAfterMode, NetAnswer, NetDeed, NetLog, NetMood, NetOrigin, NobleLog, NetPull, NetStage, NetTaleId, NetWantKind, NetWay, NetWeakKind, OrderKind, OrderReason, OrderStatus, ReignEnd, TieEnd, VenueEnd } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { OrdersState } from '../orders/state.ts'
import type { NetworkState } from './state.ts'
import { DUKE, LAMP, NET, OPEN } from './params.ts'
import { heirHeld, homeOf, lampBy, landed, loseLand, nobleLog, tieBack } from './noble.ts' // lane v10house
import { EAR, doorShut, fillOffices, holderOf, makeInformer, ours, placeOwn } from './people.ts'
import { askOf, dukeLoyal, dukePay, doorGive, doorOpen, orderFaith, waysOf } from './door.ts' // lane z3
import { bestHouse, controls, fits, housesIn, lastHouse, livePolity, liveTown, officesIn, quote, realmOf, removable } from './reads.ts'

const K = OrderKind
const KINDS: ReadonlySet<number> = new Set([K.NetVenue, K.NetFocus, K.NetInformer, K.NetAssassinate, K.NetBribe, K.NetSellIntel, K.NetCutLoose, K.NetSave, K.NetWant, K.NetRelocate, K.NetTie, K.NetRecommend, K.NetCutouts, K.NetRetrench, K.NetRacket, K.NetSacrifice, K.NetAfter, K.NetDoor, K.NetHost])
export const isNetOrder = (k: number): boolean => KINDS.has(k)

/** A matter for the player, kept until the year's one card is free (at most `years`). */
export function matter(s: HistoryState, nx: NetworkState, kind: number, polity: number, info: number, years: number = NET.matterYears): void {
  if (nx.matters.some((m) => m.kind === kind && m.polity === polity && m.info === info)) return
  nx.matters.push({ kind, polity, info, until: s.year + years })
}

/** Someone in realm q is being got to know (one approach at a time). */
export const courting = (nx: NetworkState, q: number): boolean => nx.matters.some((m) => m.kind === DecisionKind.NetApproach && m.polity === q)

/** Why a network order could not act now (None when it may). */
export function netCheck(s: HistoryState, kd: number, t: number): number {
  const nx = s.net, R = OrderReason
  if (nx === null || s.pol === null) return R.SystemOff
  if (t < 0) return R.NoTarget
  const lo = t & 7
  const paid = (): number => (quote(s, nx, kd, t).cost <= nx.coin ? R.None : R.TooWeak)
  if (kd === K.NetDoor) return nx.open === null ? R.SystemOff : doorOpen(s, nx, t >> 3, lo) ? paid() : R.AlreadyDone // lane z3
  if (kd === K.NetHost) {
    if (nx.open === null) return R.SystemOff
    if (lo === 7) return nx.open.origin >= 0 ? R.AlreadyDone : t >> 3 === NetOrigin.Order && orderFaith(s, nx) < 0 ? R.NoTarget : t >> 3 === NetOrigin.Duke && (nx.open.deep === null || nx.open.deep.noble === null || !liveTown(s, nx.open.deep.noble.town)) ? R.NoTarget : R.None
    if (lo === 2 || lo === 3) return landed(nx) === null || homeOf(s, nx) !== t >> 3 || nx.stage[t >> 3] !== NetStage.Known ? R.NoTarget : nx.open.deep!.plea > 0 ? R.AlreadyDone : paid() // lane v10house: before the peers
    if (!livePolity(s.pol, t >> 3) || lo > 1 || housesIn(s, nx, t >> 3).length === 0) return R.NoTarget
    return (lo === 0 ? nx.open.favour : nx.open.front)[t >> 3] >= s.year ? R.AlreadyDone : paid()
  }
  if (kd === K.NetVenue) {
    const id = t >> 3
    if (!liveTown(s, id)) return R.NoTarget
    if (lo === 7) return lastHouse(nx, id) >= 0 ? R.None : R.NoTarget
    return fits(s, nx, id, lo) ? paid() : R.Unfit
  }
  if (kd === K.NetSave || kd === K.NetWant || kd === K.NetCutLoose) {
    const x = nx.people[kd === K.NetCutLoose ? t : t >> 3]
    if (x === undefined || x.from < 0 || x.to >= 0) return R.NoTarget
    if ((kd !== K.NetWant) !== (x.mood === NetMood.Taken)) return R.AlreadyDone
    return paid()
  }
  if (kd === K.NetTie) {
    const x = nx.people[t >> 3]
    if (x === undefined || x.role === EAR || (lo > NetWay.Lean && nx.open === null) || !livePolity(s.pol, x.polity) || holderOf(nx, x.polity, x.role) !== x.id) return R.NoTarget
    if (officesIn(nx, x.polity) & (1 << x.role)) return R.AlreadyDone
    if (doorShut(x, s.year)) return R.Refused
    if (lo === NetWay.Begin) return courting(nx, x.polity) ? R.AlreadyDone : R.None
    if (nx.open !== null) return waysOf(nx, x).includes(lo > 4 ? lo - 4 : lo) ? paid() : R.Unknown // lane z3
    if (lo !== NetWay.Purse && nx.ear[x.polity] < 0) return R.Unknown // (it takes someone inside to know what they want, and where they are weak)
    return lo === NetWay.Lean && x.weak === NetWeakKind.None ? R.NoTarget : paid()
  }
  const plain = kd === K.NetAssassinate || kd === K.NetBribe || kd === K.NetSellIntel || kd === K.NetCutouts || kd === K.NetSacrifice
  const q = plain ? t : t >> 3
  if (!livePolity(s.pol, q) || q >= nx.exp.length) return R.NoTarget
  const ear = nx.ear[q] >= 0, off = officesIn(nx, q)
  switch (kd) {
    case K.NetInformer: if (ear) return R.AlreadyDone; break
    case K.NetRecommend: if (lo > 4) return R.NoTarget; if (off & (1 << lo)) return R.AlreadyDone; break
    case K.NetRetrench: if (!(off & (1 << lo))) return R.NoTarget; break
    case K.NetAssassinate: if (!ear) return R.Unknown; if (removable(s, q) < 0) return R.NoTarget; break // (it takes someone inside)
    case K.NetSellIntel: if (!ear) return R.Unknown; break
    case K.NetCutouts: if (nx.low[q] > s.year + 1) return R.AlreadyDone; break
    case K.NetRacket: if (!controls(nx, q)) return R.NotMember; break
    case K.NetFocus: if (lo === 2 && nx.exile[q] < 0) return R.AlreadyDone; break
    case K.NetRelocate:
      if (lo === 0) { if (nx.watched[q] < 0) return R.NoTarget }
      else if (housesIn(s, nx, q).length === 0) return R.NoTarget
      else if (housesIn(s, nx).length === housesIn(s, nx, q).length && refuge(s, nx, q)[0] < 0) return R.NoTarget // (somewhere to go)
      break
    case K.NetSacrifice: if (ours(nx, q).length === 0 || housesIn(s, nx).length < 2) return R.NoTarget; break
    case K.NetAfter: if (lo === NetAfterMode.SendFor && (ear || gotAway(nx, q) < 0)) return R.NoTarget; break
  }
  return paid()
}

/** Where a network with no house elsewhere would open its next one on leaving q, with half of its houses' worth: [town, kind]. */
function refuge(s: HistoryState, nx: NetworkState, q: number): [number, number] {
  const home = housesIn(s, nx, q)[0]
  const [t, k] = bestHouse(s, nx, q, true, home === undefined ? -1 : s.people[nx.vTown[home]])
  return t >= 0 && NET.open[k] * NET.abroadMul <= nx.coin + quote(s, nx, K.NetRelocate, q * 8 + 1).gain ? [t, k] : [-1, -1]
}
/** The best of those lost when q shut us out, who could be sent for (-1). */
function gotAway(nx: NetworkState, q: number): number {
  let best = -1
  for (const x of nx.people) if (x.polity === q && x.from >= 0 && x.end === TieEnd.Purged && x.source === 0 && (best < 0 || x.loyal > nx.people[best].loyal)) best = x.id
  return best
}

export function netLog(s: HistoryState, nx: NetworkState, kind: number, polity: number, a = -1, b = -1, d = -1): void {
  nx.log.push({ year: s.year, kind, polity, a, b, d })
}

export function openHouse(s: HistoryState, nx: NetworkState, town: number, kind: number, d = -1): void {
  nx.vTown.push(town); nx.vKind.push(kind); nx.vOpen.push(s.year); nx.vClose.push(-1); nx.vEnd.push(-1); nx.vQuiet.push(-1)
  netLog(s, nx, NetLog.Opened, realmOf(s, town), nx.vTown.length - 1, kind, d)
}
export function closeHouse(s: HistoryState, nx: NetworkState, v: number, end: number, d = -1): void {
  nx.vClose[v] = s.year; nx.vEnd[v] = end
  for (let q = 0; q < nx.watched.length; q++) if (nx.watched[q] === v) nx.watched[q] = -1
  netLog(s, nx, NetLog.Closed, realmOf(s, nx.vTown[v]), v, end, d)
}
/** One of ours is ours no more: an official's office is lost with them (unless they keep it), an informer's ear too. */
export function losePerson(s: HistoryState, nx: NetworkState, id: number, end: number, d = -1): void {
  const x = nx.people[id]
  x.to = s.year; x.end = end; x.mood = NetMood.Calm
  if (x.role === EAR) { nx.ear[x.polity] = -1; nx.earWho[x.polity] = -1; netLog(s, nx, NetLog.Left, x.polity, id, end, d); return }
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tWho[i] === id) { nx.tTo[i] = s.year; nx.tEnd[i] = end; netLog(s, nx, NetLog.TieLost, x.polity, i, end, d) }
  if (end !== TieEnd.LetGo && end !== TieEnd.Unpaid && nx.holder[x.polity * 5 + x.role] === id) nx.holder[x.polity * 5 + x.role] = -1
}
function hire(s: HistoryState, nx: NetworkState, id: number): void {
  const x = nx.people[id]
  x.from = s.year; x.to = -1; x.end = -1; x.mood = NetMood.Calm; x.moodAt = s.year - 5
}
export function addTie(s: HistoryState, nx: NetworkState, q: number, office: number, who: number, placed: number, d: number): void {
  hire(s, nx, who)
  nx.tPol.push(q); nx.tOff.push(office); nx.tFrom.push(s.year); nx.tTo.push(-1); nx.tEnd.push(-1); nx.tWho.push(who)
  netLog(s, nx, NetLog.Tied, q, nx.tPol.length - 1, placed, d)
}
export function hireEar(s: HistoryState, nx: NetworkState, q: number, who: number): void { hire(s, nx, who); nx.ear[q] = s.year; nx.earWho[q] = who; if (nx.open !== null && nx.open.seasonAt[q] < 0) nx.open.seasonAt[q] = s.year - OPEN.seasonYears + OPEN.seasonFirst }
export function setStage(s: HistoryState, nx: NetworkState, q: number, stage: number): void {
  if (nx.stage[q] === stage) return
  netLog(s, nx, NetLog.Stage, q, stage, nx.stage[q])
  nx.stage[q] = stage; nx.stageAt[q] = s.year
  if (stage < NetStage.Watched) nx.watched[q] = -1
  nx.known[q] = stage === NetStage.Known ? s.year : -1
  if (stage >= NetStage.Missing && nx.open !== null && nx.open.deep !== null) heirHeld(s, nx, q) // lane v10house
}
/** The others see what became of one of ours. */
export function remember(nx: NetworkState, dl: number, but: number): void {
  for (const x of ours(nx)) if (x.id !== but) { x.loyal += dl * (x.weak === NetWeakKind.Pride ? 1.4 : 1); if (x.loyal < 0) x.loyal = 0; if (x.loyal > 1) x.loyal = 1 }
}

/** One approach over, the list of the court comes back to the table some years on. */
function nextName(s: HistoryState, nx: NetworkState, q: number, years: number): void {
  if (officesIn(nx, q) !== 0x1f && !nx.matters.some((y) => y.kind === DecisionKind.NetPick && y.polity === q)) nx.matters.push({ kind: DecisionKind.NetPick, polity: q, info: -1, from: s.year + years, until: s.year + years + 5 })
}
/** The decision behind order k (the Choice given just before it the same year), -1. */
function decisionOf(ox: OrdersState, k: number): number {
  for (let j = k - 1; j >= 0 && ox.year[j] === ox.year[k]; j--) if (ox.kind[j] === K.Choice) return ox.target[j] >> 3
  return -1
}

/** A network order is given (ordersBegin; its check has passed): done at once. Returns its status; the reason of a failure is set on ox. */
export function netGive(s: HistoryState, ox: OrdersState, k: number): number {
  const nx = s.net!
  const kd = ox.kind[k], t = ox.target[k], lo = t & 7, d = decisionOf(ox, k)
  const u = quote(s, nx, kd, t), draw = nx.rng
  ox.acted[k] = s.year
  nx.coin += u.gain - u.cost
  const DONE = OrderStatus.Fulfilled
  const refused = (): number => { ox.reason[k] = OrderReason.Refused; return OrderStatus.Failed }
  switch (kd) {
    case K.NetDoor: return doorGive(s, nx, t >> 3, lo, u, d) ? DONE : refused() // lane z3
    case K.NetHost: {
      const o = nx.open!, q = t >> 3
      if (lo === 7) { o.origin = q; o.faith = q === NetOrigin.Order ? orderFaith(s, nx) : -1; o.doorAt = s.year; if (q === NetOrigin.Duke) { nx.coin += DUKE.coin0 - NET.coin0; o.deep!.kin = DUKE.kin0; o.deep!.kinAt = s.year } return DONE }
      if (lo === 2 || lo === 3) { o.deep!.plea = lo === 2 ? DUKE.xDine : DUKE.xLand; if (lo === 3) o.deep!.given++; nobleLog(s, nx, lo === 2 ? NobleLog.Dined : NobleLog.GaveLand, q, -1, d); return DONE } // lane v10house
      if (lo === 0) o.favour[q] = s.year + OPEN.favourYears
      else o.front[q] = s.year + OPEN.frontYears
      lampBy(nx, lo === 0 ? LAMP.evening : LAMP.alms) // lane v10house
      nx.exp[q] = u.exposure
      netLog(s, nx, NetLog.Hosted, q, lo, nx.vTown[housesIn(s, nx, q)[0]] ?? nx.town, d)
      return DONE
    }
    case K.NetVenue: {
      const id = t >> 3, q = realmOf(s, id)
      if (lo === 7) closeHouse(s, nx, lastHouse(nx, id), VenueEnd.Closed, d)
      else openHouse(s, nx, id, lo, d)
      if (q >= 0) nx.exp[q] = u.exposure
      return DONE
    }
    case K.NetFocus: {
      const q = t >> 3
      nx.focus = q
      if (nx.open !== null && (lo === 1 || lo === 3)) nx.matters = nx.matters.filter((m) => m.kind !== DecisionKind.NetPick || m.polity !== q) // lane z3: now, not when the season comes round
      if (lo === 3) nx.cheap[q] = Math.max(nx.cheap[q], s.year + NET.cheapYears) // (merge v6: a word used: the card's promise, whatever the word was; a new reign's court is cheaper by itself)
      if (lo === 1 || lo === 3) { fillOffices(s, nx, q); matter(s, nx, DecisionKind.NetPick, q, -1, nx.open !== null ? 6 : 1) } // (lane z3: the season waits its turn)
      else if (lo === 2) { nx.exile[q] = -1; nx.road[q] = -1; nx.exp[q] = Math.min(nx.exp[q], 10); nx.hunter[q] = -1; setStage(s, nx, q, NetStage.Quiet); netLog(s, nx, NetLog.Returned, q, -1, -1, d) }
      else netLog(s, nx, NetLog.Turned, q, -1, -1, d)
      return DONE
    }
    case K.NetInformer: {
      const q = t >> 3
      hireEar(s, nx, q, makeInformer(s, nx, q))
      nx.exp[q] = u.exposure
      netLog(s, nx, NetLog.Informer, q, nx.earWho[q], 1, d)
      return DONE
    }
    case K.NetTie: {
      const x = nx.people[t >> 3], q = x.polity
      if (lo === NetWay.Begin) {
        nx.matters.push({ kind: DecisionKind.NetApproach, polity: q, info: x.id, from: s.year + NET.approachYears - 1, until: s.year + NET.approachYears + 4 })
        if (nx.cheap[q] >= s.year) nx.cheap[q] = Math.max(nx.cheap[q], s.year + NET.approachYears + 1) // (the price they were thinking of)
        nx.until[x.id] = Math.max(nx.until[x.id], s.year + NET.approachYears + 1)
        netLog(s, nx, NetLog.Approach, q, x.id, 1, d)
        return DONE
      }
      if (nx.open !== null) { // lane z3: the season's asks: each against what the card showed, whatever came of the one before
        const way = lo > 4 ? lo - 4 : lo, together = (): number => { let n = 0; for (let j = k; j < ox.kind.length && ox.year[j] === s.year && ox.kind[j] === K.NetTie; j++) n++; return n }
        if (nx.open.asked[0] !== s.year || nx.open.asked[1] !== q) nx.open.asked = [s.year, q, officesIn(nx, q), together()]
        const a = askOf(s, nx, x, lo, nx.open.asked[3])
        const loyal0 = x.loyal
        if (draw.next() < a.odds) {
          x.loyal = Math.min(1, Math.max(0.1, x.loyal + (way === NetWay.Want ? NET.wantLoyal : way === NetWay.Lean ? NET.leanLoyal : 0)))
          if (way === NetWay.Want) x.pay = OPEN.wantYear[x.want]
          if (landed(nx) !== null) { x.pay = dukePay(way); x.loyal = Math.min(1, Math.max(0.1, loyal0 + dukeLoyal(way))); if (way === NetWay.Purse) { nx.open.deep!.kin--; x.kin = true; tieBack(nx, NetTaleId.Kin, x.id, s.year + DUKE.kinBack) } else if (way === NetWay.Lean && a.paper === undefined) tieBack(nx, NetTaleId.Grown, x.id, s.year + DUKE.grownBack) } // lane v10house
          else if (way === NetWay.Lean) lampBy(nx, LAMP.lean)
          addTie(s, nx, q, x.role, x.id, 0, d)
          delete x.owes; delete x.paper
          nx.exp[q] += a.exposure
          return DONE
        }
        nx.coin += u.cost / 2
        nx.exp[q] += a.traced
        x.refused = s.year
        lampBy(nx, LAMP.refused + (way === NetWay.Lean ? LAMP.lean : 0)) // lane v10house
        if (way === NetWay.Lean) x.foe = s.year // (they speak against us while they are in office)
        netLog(s, nx, NetLog.Refused, q, x.id, 0, d)
        return refused()
      }
      if (draw.next() < u.odds) {
        x.loyal = Math.min(1, Math.max(0.1, x.loyal + (lo === NetWay.Want ? NET.wantLoyal : lo === NetWay.Lean ? NET.leanLoyal : 0)))
        addTie(s, nx, q, x.role, x.id, 0, d)
        nextName(s, nx, q, NET.nextYears)
        nx.exp[q] = u.exposure
        return DONE
      }
      nx.coin += u.cost / 2 // (half the purse comes back)
      nx.exp[q] = u.traced
      x.refused = s.year
      nextName(s, nx, q, NET.nextRefused)
      netLog(s, nx, NetLog.Refused, q, x.id, 0, d)
      return refused()
    }
    case K.NetRecommend: {
      const q = t >> 3
      if (draw.next() < u.odds) { addTie(s, nx, q, lo, placeOwn(s, nx, q, lo), 1, d); nx.exp[q] = u.exposure; return DONE }
      nx.coin += u.cost / 2
      nx.exp[q] = u.traced
      netLog(s, nx, NetLog.Refused, q, lo, 1, d)
      return refused()
    }
    case K.NetRetrench: {
      const q = t >> 3
      losePerson(s, nx, u.who, TieEnd.LetGo, d)
      nx.exp[q] = u.exposure
      return DONE
    }
    case K.NetAssassinate: {
      const reign = removable(s, t)
      const done = draw.next() < u.odds
      const traced = draw.next() < (done ? u.trace : u.missed)
      nx.strikes[t].push({ year: s.year, done, traced })
      if (done) { s.rul!.kill[t] = ReignEnd.Murdered; nx.cheap[t] = s.year + NET.cheapYears } // (the reign ends at this year's rulers' step)
      else if (traced) nx.friend[t] = -1 // (no friend of ours any more)
      nx.exp[t] = traced ? u.traced : u.exposure
      lampBy(nx, LAMP.strike) // lane v10house
      if (traced && nx.open !== null && nx.open.deep !== null) heirHeld(s, nx, t)
      netLog(s, nx, NetLog.Struck, t, reign, (done ? 1 : 0) + (traced ? 2 : 0), d)
      matter(s, nx, DecisionKind.NetAftermath, t, traced ? (done ? NetDeed.DoneTraced : NetDeed.FailedTraced) : done ? NetDeed.DoneUnseen : NetDeed.FailedUnseen, 1)
      return done ? DONE : refused()
    }
    case K.NetBribe:
      netLog(s, nx, NetLog.Silence, t, Math.round(Math.min(NET.known, nx.exp[t]) - u.exposure), Math.round(u.back), d)
      nx.exp[t] = u.exposure
      nx.owed[t] += u.back
      nx.bribes[t]++
      if (nx.stage[t] === NetStage.Known) setStage(s, nx, t, NetStage.Missing)
      return DONE
    case K.NetCutouts:
      nx.low[t] = s.year + NET.lowYears
      netLog(s, nx, NetLog.LowBegan, t, -1, -1, d)
      return DONE
    case K.NetSellIntel:
      nx.exp[t] = u.exposure
      netLog(s, nx, NetLog.Sold, t, Math.round(u.gain), -1, d)
      return DONE
    case K.NetSave: {
      const x = nx.people[t >> 3], q = x.polity, well = draw.next() < u.odds
      if (well) {
        x.mood = lo === 0 ? NetMood.Calm : NetMood.Away; x.moodAt = s.year; x.saved = s.year
        x.loyal = 1
        remember(nx, lo === 0 ? 0.12 : 0.06, x.id)
        lampBy(nx, LAMP.saved) // lane v10house
        netLog(s, nx, NetLog.Saved, q, x.id, lo === 0 ? 1 : 2, d)
        return DONE
      }
      nx.exp[q] = u.traced
      netLog(s, nx, NetLog.Saved, q, x.id, 0, d)
      losePerson(s, nx, x.id, TieEnd.Taken)
      return refused()
    }
    case K.NetCutLoose: {
      const x = nx.people[t], q = x.polity
      nx.exp[q] = u.exposure
      nx.cuts.push(s.year)
      netLog(s, nx, NetLog.CutLoose, q, t, -1, d)
      losePerson(s, nx, t, TieEnd.CutLoose)
      remember(nx, -0.2, t)
      lampBy(nx, LAMP.cut) // lane v10house
      return DONE
    }
    case K.NetWant: return answer(s, nx, nx.people[t >> 3].id, lo, u, d) ? DONE : refused()
    case K.NetRelocate: {
      const q = t >> 3
      if (lo === 0) {
        const v = nx.watched[q]
        nx.vQuiet[v] = s.year + NET.emptyYears
        nx.watched[q] = -1
        nx.exp[q] = u.exposure
        netLog(s, nx, NetLog.Emptied, q, v, -1, d)
        return DONE
      }
      const [rt, rk] = housesIn(s, nx).length === housesIn(s, nx, q).length ? refuge(s, nx, q) : [-1, -1]
      const list = housesIn(s, nx, q)
      if (landed(nx) !== null && homeOf(s, nx) === q) loseLand(s, nx, NobleLog.LeftBehind) // lane v10house
      netLog(s, nx, NetLog.Fled, q, list.length, -1, d)
      if (rt >= 0) { nx.coin -= NET.open[rk] * NET.abroadMul; openHouse(s, nx, rt, rk, d); nx.focus = realmOf(s, rt) }
      for (const v of list) closeHouse(s, nx, v, VenueEnd.Closed)
      for (const x of ours(nx, q)) losePerson(s, nx, x.id, TieEnd.Purged)
      nx.exp[q] = u.exposure; nx.owed[q] = 0
      setStage(s, nx, q, NetStage.Quiet)
      exiled(s, nx, q)
      return DONE
    }
    case K.NetSacrifice: {
      let x = ours(nx, t)[0]
      for (const y of ours(nx, t)) if (y.loyal < x.loyal) x = y
      const v = housesIn(s, nx, t).pop() ?? -1
      nx.exp[t] = u.exposure
      nx.cuts.push(s.year)
      netLog(s, nx, NetLog.Given, t, x.id, v, d)
      losePerson(s, nx, x.id, TieEnd.Given)
      if (v >= 0) closeHouse(s, nx, v, VenueEnd.Raided)
      remember(nx, -0.25, x.id)
      lampBy(nx, LAMP.given) // lane v10house
      setStage(s, nx, t, NetStage.Watched)
      return DONE
    }
    case K.NetRacket: {
      const q = t >> 3
      nx.exp[q] = u.exposure
      if (lo === NetPull.War) for (let j = k - 1; j >= 0 && ox.year[j] === ox.year[k]; j--) if (ox.kind[j] === K.War) { nx.wars.push({ polity: q, foe: ox.target[j], year: s.year, war: -1, done: false }); break }
      if (lo === NetPull.Heir) for (let j = k - 1; j >= 0 && ox.year[j] === ox.year[k]; j--) if (ox.kind[j] === K.Designate) { nx.heir[q] = ox.target[j]; break }
      netLog(s, nx, NetLog.Pulled, q, lo, -1, d)
      return DONE
    }
    case K.NetAfter: {
      const q = t >> 3
      nx.exp[q] = u.exposure
      if (lo === NetAfterMode.FillCourt) { nx.focus = q; fillOffices(s, nx, q); matter(s, nx, DecisionKind.NetPick, q, -1, nx.open !== null ? 6 : 1) }
      else if (lo === NetAfterMode.StandBehind) { const r = s.rul!.cur[q]; nx.friend[q] = r; nx.hunter[q] = -1; if (nx.stage[q] > NetStage.Questions) setStage(s, nx, q, NetStage.Questions); netLog(s, nx, NetLog.Friend, q, r, 3, d); return DONE }
      else if (lo === NetAfterMode.LeaveSpoils) remember(nx, 0.1, -1)
      else if (lo === NetAfterMode.SendFor) { const w = gotAway(nx, q); hireEar(s, nx, q, w); nx.people[w].loyal = 0.9; netLog(s, nx, NetLog.Informer, q, w, 6, d); return DONE }
      netLog(s, nx, NetLog.After, q, Math.round(u.gain), lo, d)
      return DONE
    }
  }
  return DONE
}

/** The network is shut out of q (it lives on elsewhere, or not at all). */
export function exiled(s: HistoryState, nx: NetworkState, q: number): void {
  nx.exile[q] = s.year
  nx.road[q] = s.rul !== null && q < s.rul.pcap ? s.rul.cur[q] : -1
  if (nx.focus === q) nx.focus = -1
  if (housesIn(s, nx).length > 0) matter(s, nx, DecisionKind.NetExile, q, 0, 2)
}

/** What one of ours is told (NetWant). Returns whether it went well. */
function answer(s: HistoryState, nx: NetworkState, id: number, how: number, u: { odds: number; exposure: number; traced: number }, d: number): boolean {
  const x = nx.people[id], A = NetAnswer
  let well = true
  x.moodAt = s.year
  const up = (dl: number): void => { x.loyal = Math.min(1, Math.max(0, x.loyal + dl)) }
  if (how === A.Pay) { x.mood = NetMood.Calm; up(x.want === NetWantKind.Coin ? 0.3 : 0.18) }
  else if (how === A.Calm) { x.mood = NetMood.Calm; up(0.12) }
  else if (how === A.Promise) { well = nx.rng.next() < u.odds; x.mood = NetMood.Calm; up(well ? 0.12 : -0.25) }
  else if (how === A.Refuse) { x.mood = NetMood.Calm; up(x.weak === NetWeakKind.Pride ? -0.4 : -0.22) }
  else if (how === A.Away) x.mood = NetMood.Away
  else if (how === A.Hold) {
    well = nx.rng.next() < u.odds
    x.mood = NetMood.Calm; up(-0.15)
    if (!well) nx.exp[x.polity] = u.traced
  }
  netLog(s, nx, NetLog.Answered, x.polity, id, how * 2 + (well ? 1 : 0), d)
  if (how === A.LetGo) { nx.exp[x.polity] = u.exposure; losePerson(s, nx, id, TieEnd.LetGo) }
  else if (how === A.Hold && !well) losePerson(s, nx, id, TieEnd.Betrayed)
  else if (x.loyal < 0.12) losePerson(s, nx, id, TieEnd.Left)
  return well
}
