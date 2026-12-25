// network (lane v10house, link version 10): the stories that only one kind of house has. A ducal house: its long table (the first card), the crown's summons, a
// child to bring up, the other great house at court. A hidden order: the lamp burns low, the full chest. They come and are answered as door.ts's stories do
// (DecisionKind.NetDoor); every figure a card shows is the one the answer uses.
import { DecisionKind, NetLog, NetStage, NetTaleId as T, NetWeakKind as Weak, NobleLog, SeatOptionKey as K, TieEnd } from '../../../contract.ts'
import type { NetPerson, NetTale } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { DUKE, LAMP, OPEN } from './params.ts'
import type { NetworkState } from './state.ts'
import { doorShut, holderOf, ours, serves } from './people.ts'
import { housesIn, livePolity, officesIn, tierMul, type Quote } from './reads.ts'
import { losePerson, netLog, remember } from './acts.ts'
import { heirAtCourt, homeOf, isDuke, knows, lampBy, lampTo, landed, lit, nobleLog, rents } from './noble.ts'

export const isHouseTale = (id: number): boolean => id >= T.Table
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const lastOf = (nx: NetworkState, id: number): number => nx.open!.tales.reduce((a, t) => (t.id === id ? Math.max(a, t.year) : a), -1000)

/** A story of the house's own that is due this year, before anybody else is let in (-1 none), and the realm it plays in. */
export function houseCaller(s: HistoryState, nx: NetworkState, q: number): [number, number] {
  const o = nx.open!, year = s.year
  if (isDuke(nx) && landed(nx) !== null) {
    if (o.tales.length === 0) return [T.Table, homeOf(s, nx)]
    const home = homeOf(s, nx), last = Math.max(lastOf(nx, T.Summons), o.tales[0].year + DUKE.summonsFirst - DUKE.summonsYears)
    if (livePolity(s.pol, home) && nx.exile[home] < 0 && s.rul !== null && s.rul.cur[home] >= 0 && nx.stage[home] < NetStage.Known && !heirAtCourt(s, nx) && year - last >= DUKE.summonsYears && year - o.doorAt >= 2) return [T.Summons, home]
  }
  if (lit(nx)) {
    const d = o.deep!
    if (d.lamp < LAMP.low && year - lastOf(nx, T.Doubt) >= LAMP.doubtYears) return [T.Doubt, q]
    if (nx.coin > LAMP.gold * tierMul(s.pol!, q) && year - lastOf(nx, T.Gold) >= LAMP.goldYears && year - o.doorAt >= 2) return [T.Gold, q]
  }
  return [-1, q]
}
/** Someone in office at home whose child could be brought up in our hall: those with a family first. */
function parent(s: HistoryState, nx: NetworkState, q: number): number {
  const all = [0, 1, 2, 3, 4].map((o) => holderOf(nx, q, o)).filter((h, o) => h >= 0 && !(officesIn(nx, q) & (1 << o)) && nx.people[h].source !== 1 && nx.people[h].paper === undefined && nx.people[h].owes === undefined && nx.people[h].foe === undefined && !doorShut(nx.people[h], s.year) && s.year - nx.people[h].born >= 28)
  return all.find((h) => nx.people[h].weak === Weak.Family) ?? all[0] ?? -1
}
/** Those who may come to the door of this house only, and how likely each is. */
export function houseCallers(s: HistoryState, nx: NetworkState, q: number): [number, number][] {
  if (landed(nx) === null || homeOf(s, nx) !== q) return []
  const out: [number, number][] = [[T.Rival, 4]]
  if (parent(s, nx, q) >= 0) out.push([T.Ward, 4])
  return out
}
/** Whom a story of the house is about. */
export function castHouse(s: HistoryState, nx: NetworkState, t: NetTale, stranger: () => number): void {
  if (t.id === T.Ward) t.who = parent(s, nx, t.polity)
  else if (t.id === T.Rival || t.id === T.Doubt || t.id === T.Gold) t.who = stranger()
  const x = nx.open!.deep!.noble
  if (isDuke(nx) && x !== null) { t.town = x.town; t.house = t.id === T.Rival ? x.rival : x.house }
}

export function houseOptions(id: number): [number, number][] {
  switch (id) {
    case T.Table: return [[K.DoorTakeIn, 0], [K.DoorSell, 1], [K.DoorKeep, 2]]
    case T.Summons: return [[K.DoorDeal, 0], [K.DoorKind, 1], [K.DoorAgainst, 2]]
    case T.Ward: return [[K.DoorTakeIn, 0], [K.DoorKind, 1], [K.DoorSell, 2]]
    case T.Rival: return [[K.DoorTakeIn, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Doubt: return [[K.DoorKind, 0], [K.DoorTakeIn, 1], [K.DoorAgainst, 2]]
    case T.Gold: return [[K.DoorKind, 0], [K.DoorDeal, 1]]
  }
  return []
}
/** Whom an order would send home: the one who believes least. */
export function doubter(nx: NetworkState): NetPerson | null {
  let y: NetPerson | null = null
  for (const x of ours(nx)) if (serves(x) && (y === null || x.loyal < y.loyal)) y = x
  return y
}
export function houseOpen(nx: NetworkState, t: NetTale, opt: number): boolean {
  if (t.id <= T.Rival && landed(nx) === null) return false
  if (t.id === T.Rival && opt === 0) return nx.open!.deep!.kin > 0
  if (t.id === T.Doubt && opt === 2) return ours(nx).length > 1 && doubter(nx) !== null
  if (t.id === T.Ward) { const x = nx.people[t.who]; return x !== undefined && !(x.from >= 0 && x.to < 0) && holderOf(nx, t.polity, x.role) === x.id }
  return true
}

export function houseQuote(s: HistoryState, nx: NetworkState, t: NetTale, opt: number, o: Quote): void {
  const q = t.polity, m = tierMul(s.pol!, q), x = nx.exp[q], C = DUKE, L = LAMP
  const at = (dx: number): number => Math.max(0, x + dx)
  switch (t.id * 8 + opt) {
    case T.Table * 8: o.exposure = at(C.table); break
    case T.Table * 8 + 1: o.yearly = C.raise * m; break
    case T.Table * 8 + 2: o.exposure = at(C.xClaim); break
    case T.Summons * 8: o.odds = clamp(C.go - C.goStage * nx.stage[q] + (nx.friend[q] >= 0 ? 0.1 : 0), 0.2, 0.95); o.exposure = at(-C.xGo); o.traced = at(-C.xGo); o.yearly = -C.heldShare * rents(s, nx); break
    case T.Summons * 8 + 1: o.exposure = at(-C.xHeir); break
    case T.Summons * 8 + 2: o.cost = C.ride * m; o.exposure = at(C.xRide); break
    case T.Ward * 8: o.cost = C.wardIn * m; break
    case T.Ward * 8 + 1: o.cost = C.pony * m; break
    case T.Ward * 8 + 2: o.gain = C.wardSold * m; o.exposure = at(1); break
    case T.Rival * 8: o.cost = C.match * m; o.exposure = at(-C.xMatch); break
    case T.Rival * 8 + 1: o.yearly = -C.mill * m; o.exposure = at(-C.xMill); break
    case T.Rival * 8 + 2: o.odds = C.books; o.exposure = at(-C.xBooks); o.traced = at(C.xBooksBad); break
    case T.Doubt * 8: o.cost = L.bread * m; break
    case T.Doubt * 8 + 1: o.exposure = at(L.xPreach); break
    case T.Doubt * 8 + 2: o.who = doubter(nx)?.id ?? -1; break
    case T.Gold * 8: o.cost = L.give * nx.coin; break
    case T.Gold * 8 + 1: o.cost = L.tenth * nx.coin; o.odds = L.tenthOdds; break
  }
}

export function houseGive(s: HistoryState, nx: NetworkState, t: NetTale, opt: number, u: Quote, well: boolean): void {
  const o = nx.open!, d = o.deep!, q = t.polity, year = s.year, x = t.who >= 0 ? nx.people[t.who] : null
  const keep = (y: NetPerson): void => { nx.until[y.id] = Math.max(nx.until[y.id], year + OPEN.keepYears) }
  switch (t.id * 8 + opt) {
    case T.Table * 8: d.kin = Math.min(DUKE.kinMax, d.kin + 2); break
    case T.Table * 8 + 1: o.trade.push({ until: year + DUKE.raiseYears, add: u.yearly }); break
    case T.Table * 8 + 2: d.claim = true; break
    case T.Summons * 8: if (!well) o.trade.push({ until: year + DUKE.heldYears, add: u.yearly }); break
    case T.Summons * 8 + 1: d.hostage = year + DUKE.heirYears; break
    case T.Summons * 8 + 2: o.favour[q] = Math.max(o.favour[q], year + OPEN.favourYears); break
    case T.Ward * 8: if (x !== null) { x.paper = year; keep(x) } break
    case T.Ward * 8 + 1: if (x !== null) { x.owes = year; keep(x); x.loyal = Math.min(1, x.loyal + 0.15) } break
    case T.Ward * 8 + 2: if (x !== null) { x.refused = year; x.foe = year } break
    case T.Rival * 8: d.kin--; o.front[q] = Math.max(o.front[q], year) + OPEN.frontYears; break
    case T.Rival * 8 + 1: o.trade.push({ until: year + DUKE.millYears, add: u.yearly }); break
    case T.Doubt * 8: lampBy(nx, LAMP.xBread); break
    case T.Doubt * 8 + 1: lampBy(nx, LAMP.preach); break
    case T.Doubt * 8 + 2: { lampBy(nx, LAMP.sendHome); if (u.who >= 0) losePerson(s, nx, u.who, TieEnd.LetGo); break }
    case T.Gold * 8: lampBy(nx, LAMP.xGive); remember(nx, 0.05, -1); break
    case T.Gold * 8 + 1: lampBy(nx, well ? LAMP.xTenth : LAMP.xGoldBad); break
  }
}

/** The year of the house itself (before anybody comes to the door): what was left unanswered, cousins and heirs, belief. */
export function houseYear(s: HistoryState, nx: NetworkState): void {
  const o = nx.open!, d = o.deep!, year = s.year
  // (a summons, or a full chest, that got no answer the year after its card)
  o.tales.forEach((t, i) => {
    if ((t.id !== T.Summons && t.id !== T.Gold) || t.chose >= 0 || t.next !== -1 || year !== t.year + 1 || nx.matters.some((m) => m.info === i * 2 && m.kind === DecisionKind.NetDoor)) return
    t.next = -2
    if (t.id === T.Summons) { nx.exp[t.polity] += DUKE.xIll; nobleLog(s, nx, NobleLog.StayedAway, t.polity) } else { lampBy(nx, LAMP.xGoldBad); netLog(s, nx, NetLog.Tale, t.polity, i, 17) }
  })
  if (landed(nx) !== null) {
    if (d.kin >= DUKE.kinMax) d.kinAt = year
    else if (year - d.kinAt >= DUKE.kinYears) { d.kin++; d.kinAt = year; nobleLog(s, nx, NobleLog.Cousin, homeOf(s, nx), d.kin) }
    if (d.hostage >= 0 && d.hostage < year) { d.hostage = -1; nobleLog(s, nx, NobleLog.HeirHome, homeOf(s, nx)) }
    // (a realm we dine in has its season without an informer)
    const q = homeOf(s, nx)
    if (livePolity(s.pol, q) && knows(s, nx, q) && o.seasonAt[q] < 0 && housesIn(s, nx, q).length > 0) o.seasonAt[q] = year - OPEN.seasonYears + DUKE.seasonFirst
  }
  if (lit(nx)) {
    d.lamp += LAMP.pace * (lampTo(s, nx) - d.lamp)
    if (d.lamp < LAMP.leaveUnder) for (const x of ours(nx)) if (serves(x) && nx.rng.next() < LAMP.leave) { netLog(s, nx, NetLog.Lamp, x.polity, x.id); losePerson(s, nx, x.id, TieEnd.Left) }
  }
}
