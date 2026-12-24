// network (lane sn0): the network's year, at the end of the step in place of a throne's seatYear: the founding; the books; officials and informers
// lost; the new reigns; exposure, raids and the crackdown; the realms held; the end. It changes nothing in the world (the houses' coin is
// the network's own), so a Network seat that gives no order leaves the history as it was but for History.seat and events 270-273 and 423.
// Draws only from 'history-network', in a fixed order: officials (row order), informers, raids (polity order).
import { EventType, NetLog, NetOffice, NetWordKind, DecisionKind, SeatEnd, SeatKind, TieEnd, VenueEnd, VenueKind } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from '../seat/state.ts'
import { topFamilyAt } from '../families/api.ts'
import { finNeed } from '../finance/hooks.ts'
import { NET } from './params.ts'
import { ensureNet, type NetworkState } from './state.ts'
import { books, controls, exposureNext, fits, housesIn, livePolity, liveTown, officesIn, raidChance, realmOf, takings, worldWealth } from './reads.ts'
import { closeHouse, loseTie, netLog, openHouse } from './acts.ts'

function push(s: HistoryState, type: number, settlement: number, other: number, value: number, extra: number): void {
  s.events.push({ year: s.year, type: type as EventType, settlement, other, value, extra })
}
/** A matter for the player, kept until the year's one card is free (at most NET.matterYears). */
function matter(s: HistoryState, nx: NetworkState, kind: number, polity: number, info: number): void {
  if (nx.matters.some((m) => m.kind === kind && m.polity === polity && m.info === info)) return
  nx.matters.push({ kind, polity, info, until: s.year + NET.matterYears })
}

function found(s: HistoryState, nx: NetworkState): void {
  nx.coin = NET.coin0
  nx.family = topFamilyAt(s, nx.town)
  const kind = s.port[nx.town] >= 0 && fits(s, nx, nx.town, VenueKind.WineHouse) ? VenueKind.WineHouse : VenueKind.Tavern
  openHouse(s, nx, nx.town, kind)
  if (s.rul !== null) for (let q = 0; q < nx.reign.length && q < s.rul.pcap; q++) nx.reign[q] = s.rul.cur[q]
  nx.evSeen = s.events.length
}

/** Upkeep unpaid: the last official bought is lost and talks; else an informer; else the poorest house shuts. */
function unpaid(s: HistoryState, nx: NetworkState): void {
  nx.coin = 0
  for (let i = nx.tPol.length - 1; i >= 0; i--) if (nx.tTo[i] < 0) { nx.exp[nx.tPol[i]] += NET.xUnpaid; loseTie(s, nx, i, TieEnd.Unpaid); return }
  for (let q = nx.ear.length - 1; q >= 0; q--) if (nx.ear[q] >= 0) { nx.ear[q] = -1; nx.waver[q] = -1; nx.exp[q] += NET.xDropped; netLog(s, nx, NetLog.Informer, q, -1, 5); return }
  const mean = worldWealth(s)
  let worst = -1, w = Infinity
  for (const v of housesIn(s, nx)) { const x = takings(s, nx.vTown[v], nx.vKind[v], mean) - NET.keep[nx.vKind[v]]; if (x < w) { w = x; worst = v } }
  if (worst >= 0) closeHouse(s, nx, worst, VenueEnd.Starved)
}

/** The authorities of q shut `n` houses (the most noticed first) and seize a share of the coin. Returns how many were shut. */
function shut(s: HistoryState, nx: NetworkState, q: number, n: number, coin: number, kind: number): number {
  const list = housesIn(s, nx, q).sort((a, b) => NET.drip[nx.vKind[b]] - NET.drip[nx.vKind[a]] || b - a).slice(0, n)
  const seized = coin * nx.coin
  nx.coin -= seized
  for (const v of list) closeHouse(s, nx, v, VenueEnd.Raided)
  netLog(s, nx, kind, q, list.length, Math.round(seized))
  push(s, EventType.NetCrackdown, s.pol!.pCapital[q], -1, q, list.length)
  matter(s, nx, DecisionKind.NetExposed, q, list.length)
  return list.length
}

function yearOf(s: HistoryState, nx: NetworkState): void {
  const ps = s.pol!, R = s.rul, year = s.year
  // towns and realms gone
  for (const v of housesIn(s, nx)) if (!liveTown(s, nx.vTown[v])) closeHouse(s, nx, v, VenueEnd.TownGone)
  for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && !livePolity(ps, nx.tPol[i])) loseTie(s, nx, i, TieEnd.RealmGone)
  for (let q = 0; q < nx.exp.length; q++) if (!livePolity(ps, q) && (nx.exp[q] > 0 || nx.ear[q] >= 0)) {
    if (nx.ear[q] >= 0) netLog(s, nx, NetLog.Informer, q, -1, 3)
    nx.exp[q] = 0; nx.ear[q] = -1; nx.waver[q] = -1; nx.known[q] = -1
  }
  // the books
  const b = books(s, nx)
  nx.coin += b.income - b.upkeep
  if (nx.coin < 0) unpaid(s, nx)
  // new reigns: the new ruler's own men take offices, and an able one may hunt us
  const sweep = new Map<number, number>()
  if (R !== null) for (let q = 0; q < nx.reign.length && q < R.pcap; q++) {
    const r = R.cur[q]
    if (r === nx.reign[q] || r < 0 || !livePolity(ps, q)) continue
    nx.reign[q] = r
    const ours = housesIn(s, nx, q).length, asked = nx.exp[q] >= NET.asked
    const hunts = ours > 0 && (asked || (R.rAbility[r] >= NET.hunterAble && nx.exp[q] >= NET.hunterSeen))
    nx.hunter[q] = hunts ? r : -1
    sweep.set(q, hunts ? NET.hunterSweep : NET.tieSweep)
    if (hunts) { netLog(s, nx, NetLog.Hunter, q, r); matter(s, nx, DecisionKind.NetTarget, q, r) }
    if (nx.ear[q] >= 0) { nx.cheap[q] = year + NET.cheapYears; word(s, nx, q, NetWordKind.NewReign) }
  }
  // officials lost: to age, or to a new court
  for (let i = 0; i < nx.tPol.length; i++) {
    if (nx.tTo[i] >= 0) continue
    const q = nx.tPol[i], sw = sweep.get(q)
    const p = (NET.tieGone + (sw ?? 0)) * (officesIn(nx, q) & (1 << NetOffice.Chancellor) ? NET.chancellorMul : 1)
    if (nx.rng.next() >= p) continue
    loseTie(s, nx, i, sw !== undefined ? TieEnd.NewCourt : TieEnd.Died)
    matter(s, nx, DecisionKind.NetOffice, q, nx.tOff[i])
  }
  // informers waver, and betray us when they are not heard
  for (let q = 0; q < nx.ear.length; q++) {
    if (nx.ear[q] < 0) continue
    const u = nx.rng.next()
    if (nx.waver[q] < 0) { if (u < NET.waver && year - nx.ear[q] >= 5) { nx.waver[q] = year; matter(s, nx, DecisionKind.NetInformer, q, 0) } }
    else if (year - nx.waver[q] >= NET.waverYears) {
      if (u < NET.betray) { nx.ear[q] = -1; nx.exp[q] += NET.xBetray; netLog(s, nx, NetLog.Informer, q, -1, 2) }
      nx.waver[q] = -1
    }
  }
  // exposure: raids from NET.asked; at NET.known the crown knows, and a year later shuts every house
  for (let q = 0; q < nx.exp.length; q++) {
    if (!livePolity(ps, q)) continue
    const n = housesIn(s, nx, q).length
    nx.exp[q] = exposureNext(s, nx, q, nx.exp[q])
    if (nx.exp[q] < 0.05) nx.exp[q] = 0
    const x = nx.exp[q]
    if (x >= NET.known && nx.known[q] >= 0 && year > nx.known[q]) {
      shut(s, nx, q, n, NET.crackCoin, NetLog.Crackdown)
      for (let i = 0; i < nx.tPol.length; i++) if (nx.tTo[i] < 0 && nx.tPol[i] === q) loseTie(s, nx, i, TieEnd.Purged)
      nx.ear[q] = -1; nx.waver[q] = -1; nx.known[q] = -1
      nx.exp[q] = NET.crackLeft
    } else if (x >= NET.known) { if (nx.known[q] < 0) { nx.known[q] = year; netLog(s, nx, NetLog.Known, q) } }
    else {
      nx.known[q] = -1
      if (n > 0 && x >= NET.asked && nx.rng.next() < raidChance(nx, q, x)) { shut(s, nx, q, 1, NET.raidCoin, NetLog.Raid); nx.exp[q] = x * NET.raidKeep }
    }
  }
  // the realms held from behind the throne
  for (let q = 0; q < nx.exp.length; q++) {
    const h = nx.held.find((x) => x.polity === q && x.to < 0), c = livePolity(ps, q) && controls(nx, q)
    if (c && !h) { nx.held.push({ polity: q, from: year, to: -1, ruled: -1 }); netLog(s, nx, NetLog.Control, q) }
    else if (!c && h) {
      if (nx.slip[q] < 0) nx.slip[q] = year // (an empty chair: the others hold the realm while it is filled)
      if (!livePolity(ps, q) || year - nx.slip[q] >= NET.slipYears) { h.to = year; nx.slip[q] = -1; netLog(s, nx, NetLog.ControlLost, q) }
      continue
    }
    nx.slip[q] = -1
    if (c && h && h.ruled < 0 && year - h.from >= NET.ruleYears) { h.ruled = year; netLog(s, nx, NetLog.Ruled, q) }
  }
  words(s, nx)
  nx.matters = nx.matters.filter((m) => m.until >= year && livePolity(ps, m.polity))
}

function word(s: HistoryState, nx: NetworkState, q: number, info: number): void {
  if (s.year - nx.wordAt[q] >= NET.wordEvery) matter(s, nx, DecisionKind.NetSuccession, q, info)
}

/** What the informers hear this year. */
function words(s: HistoryState, nx: NetworkState): void {
  const ps = s.pol!, R = s.rul
  const from = nx.evSeen
  nx.evSeen = s.events.length
  for (let e = from; e < nx.evSeen; e++) {
    const x = s.events[e]
    if (x.type === EventType.WarDeclared) { for (const q of [ps.wAtt[x.value], ps.wDef[x.value]]) if (q >= 0 && q < nx.ear.length && nx.ear[q] >= 0) word(s, nx, q, NetWordKind.War) }
    else if (x.type === EventType.SuccessionCrisis || x.type === EventType.Regency) {
      const q = x.type === EventType.SuccessionCrisis ? x.value : realmOf(s, x.settlement)
      if (q >= 0 && q < nx.ear.length && nx.ear[q] >= 0) word(s, nx, q, NetWordKind.Crisis)
    }
  }
  for (let q = 0; q < nx.ear.length; q++) {
    if (nx.ear[q] < 0 || !livePolity(ps, q)) continue
    if (s.fin !== null && finNeed(s, ps, q) >= NET.need) word(s, nx, q, NetWordKind.Treasury)
    else if (R !== null && q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] >= 0 && s.year - R.rBorn[R.cur[q]] >= NET.oldAge) word(s, nx, q, NetWordKind.OldRuler)
  }
}

/** The seat's year for a Network seat (seat/system.ts seatYear, after the year's choices). */
export function networkYear(s: HistoryState, st: SeatState): void {
  const nx = st.net
  if (s.year < st.opts.from) return
  const at = (p: number): void => { st.polityAt.push(-1); st.peopleAt.push(p) }
  if (st.lostYear >= 0) { at(-1); return }
  const lose = (): void => {
    const last = nx !== null && nx.vTown.length > 0 ? nx.vTown[nx.vTown.length - 1] : st.opts.id
    if (!st.taken) push(s, EventType.SeatTaken, last, -1, st.opts.id, SeatKind.Network)
    const q = realmOf(s, last)
    push(s, EventType.SeatLost, last, q >= 0 ? s.pol!.pCapital[q] : -1, st.opts.id, SeatEnd.Broken)
    st.taken = true; st.lostYear = s.year; st.people = -1
    at(-1)
  }
  // (an older link, or a town that is not there: no network)
  if (nx === null || s.pol === null || (!st.taken && !liveTown(s, st.opts.id))) { lose(); return }
  ensureNet(nx, s.pol.P)
  if (!st.taken) {
    found(s, nx)
    push(s, EventType.SeatTaken, st.opts.id, -1, st.opts.id, SeatKind.Network)
    st.taken = true
  } else yearOf(s, nx)
  const open = housesIn(s, nx)
  if (open.length === 0) { lose(); return }
  // (the seat's people, the fog's knower: the founding town's while a house stands there, else the first open house's)
  const home = open.some((v) => nx.vTown[v] === nx.town) ? nx.town : nx.vTown[open[0]]
  st.people = s.people[home]
  at(st.people)
}
