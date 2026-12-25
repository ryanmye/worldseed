// network (lane v10house, link version 10): the stories that only one kind of house has. A ducal house: its long table (the first card), the crown's summons, a
// child to bring up, the other great house at court. A hidden order: the lamp burns low, the full chest. They come and are answered as door.ts's stories do
// (DecisionKind.NetDoor); every figure a card shows is the one the answer uses.
import { DecisionKind, NetLog, NetMood, NetStage, NetTaleId as T, NetWeakKind as Weak, NobleLog, TieEnd } from '../../../contract.ts'
import type { NetPerson, NetTale } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { DUKE, LAMP, NET, OPEN } from './params.ts'
import { AIMS_V } from '../presets.ts' // lane v11
import type { NetworkState } from './state.ts'
import { doorShut, holderOf, makeInformer, ours, serves } from './people.ts'
import { fits, housesIn, livePolity, officesIn, realmOf, tierMul, type Quote } from './reads.ts'
import { hireEar, losePerson, netLog, openHouse, remember } from './acts.ts'
import { heirAtCourt, heirHeld, homeOf, isDuke, knows, lampBy, lampTo, landed, lit, nobleLog, rents, tieBack } from './noble.ts'

export const isHouseTale = (id: number): boolean => id >= T.Table
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const lastOf = (nx: NetworkState, id: number): number => nx.open!.tales.reduce((a, t) => (t.id === id ? Math.max(a, t.year) : a), -1000)

/** A story of the house's own that is due this year, before anybody else is let in (-1 none), and the realm it plays in. */
export function houseCaller(s: HistoryState, nx: NetworkState, q: number): [number, number] {
  const o = nx.open!, year = s.year
  if (isDuke(nx) && landed(nx) !== null) {
    if (o.tales.length === 0) return [T.Table, homeOf(s, nx)]
    const home = homeOf(s, nx), d = o.deep!
    // (what comes of a tie: once, when its years are over, while it still holds)
    d.ties = d.ties.filter((x) => year < x.due || holds(nx, x))
    const back = d.ties.filter((x) => year >= x.due).sort((a, b) => a.due - b.due || a.id - b.id || a.who - b.who)[0]
    if (back !== undefined && year > o.doorAt && nx.stage[home] < NetStage.Known) { d.ties = d.ties.filter((x) => x !== back); d.cast = back.who; const id = letterOf(s, nx, back.id, back.who); if (id >= 0) return [id, home] }
    if (livePolity(s.pol, home) && housesIn(s, nx).length === 0 && year - lastOf(nx, T.Ruin) >= DUKE.ruinYears && year > o.doorAt) return [T.Ruin, home]
    const last = Math.max(lastOf(nx, T.Summons), o.tales[0].year + DUKE.summonsFirst - DUKE.summonsYears)
    if (livePolity(s.pol, home) && nx.exile[home] < 0 && s.rul !== null && s.rul.cur[home] >= 0 && nx.stage[home] < NetStage.Known && !heirAtCourt(s, nx) && year - last >= DUKE.summonsYears && year - o.doorAt >= 2) return [T.Summons, home]
  }
  if (lit(nx)) {
    const d = o.deep!
    if (d.lamp < LAMP.low && year - lastOf(nx, T.Doubt) >= LAMP.doubtYears) return [T.Doubt, q]
    if (nx.coin > LAMP.gold * tierMul(s.pol!, q) && year - lastOf(nx, T.Gold) >= LAMP.goldYears && year - o.doorAt >= 2) return [T.Gold, q]
  }
  return [-1, q]
}
/**
 * lane v11 (link version 11; AI play-test #11: the wedding letter came three times with the same three answers, twice in two years): each time a house we married
 * into writes it is about another matter, in an order that is the house's own; when there is none left, no letter comes (-1).
 */
function letterOf(s: HistoryState, nx: NetworkState, id: number, who: number): number {
  if (id !== T.Kin || s.seatRules < AIMS_V) return id
  const all = [T.Kin, T.Debts, T.Guest] as const, o = nx.open!, first = Math.max(0, o.deep!.noble!.house) % all.length
  for (let i = 0; i < all.length; i++) { const x = all[(first + i) % all.length]; if (!o.tales.some((t) => t.id === x) && (x !== T.Guest || guest(nx, nx.people[who].polity) >= 0)) return x }
  return -1
}
/** Someone in office in realm q who has nothing to do with us yet: whom our cousin could have to dinner. */
const guest = (nx: NetworkState, q: number): number => [0, 1, 2, 3, 4].map((k) => holderOf(nx, q, k)).find((h) => h >= 0 && !(officesIn(nx, q) & (1 << nx.people[h].role)) && nx.people[h].owes === undefined && nx.people[h].paper === undefined && nx.people[h].foe === undefined) ?? -1
/** The two it is about still have to do with each other. */
function holds(nx: NetworkState, x: { id: number; who: number }): boolean {
  if (x.id === T.Heir) return nx.open!.deep!.hostage >= 0
  const y = nx.people[x.who]
  return holderOf(nx, y.polity, y.role) === y.id && (x.id === T.Grown || (y.from >= 0 && y.to < 0 && serves(y)))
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
  else if (t.id === T.Kin || t.id === T.Grown || t.id === T.Debts || t.id === T.Guest) { t.who = nx.open!.deep!.cast; t.polity = nx.people[t.who].polity }
  if (t.id === T.Guest) t.who2 = guest(nx, t.polity) // lane v11
  const x = nx.open!.deep!.noble
  if (isDuke(nx) && x !== null) { t.town = x.town; t.house = t.id === T.Rival ? x.rival : x.house }
}

/** Whom an order would send home: the one the card named, while they serve us; else the one who believes least. */
export function doubter(nx: NetworkState, t: NetTale | null = null): NetPerson | null {
  const named = t !== null && t.who2 >= 0 ? nx.people[t.who2] : null
  if (named !== null && named.from >= 0 && named.to < 0 && serves(named)) return named
  let y: NetPerson | null = null
  for (const x of ours(nx)) if (serves(x) && (y === null || x.loyal < y.loyal)) y = x
  return y
}
export function houseOpen(nx: NetworkState, t: NetTale, opt: number): boolean {
  if ((t.id <= T.Rival || t.id >= T.Kin) && landed(nx) === null) return false
  if (t.id === T.Guest && (t.who2 < 0 || holderOf(nx, t.polity, nx.people[t.who2].role) !== t.who2)) return false // lane v11
  if (t.id === T.Kin || t.id === T.Grown || t.id === T.Heir || t.id === T.Debts || t.id === T.Guest) return holds(nx, t) && (t.id !== T.Heir || opt !== 0 || nx.stage[t.polity] < NetStage.Known)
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
    case T.Doubt * 8 + 2: o.who = doubter(nx, t)?.id ?? -1; break
    case T.Gold * 8: o.cost = L.give * nx.coin; break
    case T.Kin * 8: o.odds = C.letters; o.exposure = at(-C.xLetters); o.traced = x; break
    case T.Kin * 8 + 1: o.cost = C.godparent * m; break
    case T.Kin * 8 + 2: o.gain = C.homeGain * m; break
    case T.Debts * 8: o.cost = C.debts * m; break // lane v11
    case T.Debts * 8 + 1: o.cost = C.debts * C.debtsNote * m; break
    case T.Debts * 8 + 2: o.exposure = at(-C.xDebts); break
    case T.Guest * 8: o.cost = C.present * m; break
    case T.Guest * 8 + 1: o.cost = C.winter * m; o.exposure = at(C.xWinter); break
    case T.Grown * 8 + 2: o.gain = C.matchGain * m; break
    case T.Heir * 8: o.odds = C.listen; o.exposure = x; o.traced = at(C.xListen); break
    case T.Heir * 8 + 1: o.exposure = at(C.heirHome); break
    case T.Heir * 8 + 2: o.cost = C.courtMatch * m; break
    case T.Ruin * 8: { const k = [0, 2, 1].find((i) => fits(s, nx, nx.open!.deep!.noble!.town, i)) ?? 0; o.detail = k; o.yearly = -C.credit * m; break }
    case T.Gold * 8 + 1: o.cost = L.tenth * nx.coin; o.odds = L.tenthOdds; break
  }
}

export function houseGive(s: HistoryState, nx: NetworkState, t: NetTale, opt: number, u: Quote, well: boolean): void {
  const o = nx.open!, d = o.deep!, q = t.polity, year = s.year, x = t.who >= 0 ? nx.people[t.who] : null
  const loyal = (y: NetPerson | null, dx: number): void => { if (y !== null) y.loyal = Math.min(1, Math.max(0.12, y.loyal + dx)) }
  const keep = (y: NetPerson): void => { nx.until[y.id] = Math.max(nx.until[y.id], year + OPEN.keepYears) }
  switch (t.id * 8 + opt) {
    case T.Table * 8: d.kin = Math.min(DUKE.kinMax, d.kin + 2); break
    case T.Table * 8 + 1: o.trade.push({ until: year + DUKE.raiseYears, add: u.yearly }); break
    case T.Table * 8 + 2: d.claim = true; break
    case T.Summons * 8: if (!well) o.trade.push({ until: year + DUKE.heldYears, add: u.yearly }); break
    case T.Summons * 8 + 1: d.hostage = year + DUKE.heirYears; tieBack(nx, T.Heir, -1, year + DUKE.heirBack); break
    case T.Summons * 8 + 2: o.favour[q] = Math.max(o.favour[q], year + OPEN.favourYears); break
    case T.Ward * 8: if (x !== null) { x.paper = year; keep(x); tieBack(nx, T.Grown, x.id, year + DUKE.grownBack) } break
    case T.Ward * 8 + 1: if (x !== null) { x.owes = year; keep(x); x.loyal = Math.min(1, x.loyal + 0.15) } break
    case T.Ward * 8 + 2: if (x !== null) { x.refused = year; x.foe = year } break
    case T.Rival * 8: d.kin--; o.front[q] = Math.max(o.front[q], year) + OPEN.frontYears; break
    case T.Rival * 8 + 1: o.trade.push({ until: year + DUKE.millYears, add: u.yearly }); break
    case T.Doubt * 8: lampBy(nx, LAMP.xBread); break
    case T.Doubt * 8 + 1: lampBy(nx, LAMP.preach); break
    case T.Doubt * 8 + 2: { lampBy(nx, LAMP.sendHome); if (u.who >= 0) losePerson(s, nx, u.who, TieEnd.LetGo); break }
    case T.Gold * 8: lampBy(nx, LAMP.xGive); remember(nx, 0.05, -1); break
    case T.Kin * 8: if (!well) loyal(x, DUKE.lettersCold); break
    case T.Kin * 8 + 1: loyal(x, DUKE.godLoyal); if (x !== null) { x.moodAt = Math.max(x.moodAt, year + DUKE.godYears - NET.restYears); if (x.mood === NetMood.Wants) x.mood = NetMood.Calm } break
    case T.Kin * 8 + 2: loyal(x, DUKE.homeCold); if (x !== null) delete x.kin; d.kin = Math.min(DUKE.kinMax, d.kin + 1); break
    case T.Debts * 8: loyal(x, DUKE.debtsPaid); break // lane v11
    case T.Debts * 8 + 1: loyal(x, DUKE.debtsHeld); if (x !== null) { x.paper = year; x.pay = (x.pay ?? 1) * DUKE.debtsPay; keep(x) } break
    case T.Debts * 8 + 2: loyal(x, DUKE.debtsLeft); break
    case T.Guest * 8: { const z = nx.people[t.who2]; if (z) { z.owes = year; keep(z); z.loyal = Math.min(1, z.loyal + 0.1) } break }
    case T.Guest * 8 + 1: o.favour[q] = Math.max(o.favour[q], year + OPEN.favourYears); break
    case T.Grown * 8: loyal(x, DUKE.stayCold); d.kin = Math.min(DUKE.kinMax, d.kin + 1); break
    case T.Grown * 8 + 1: loyal(x, DUKE.postLoyal); if (x !== null) { keep(x); x.owes = year } break
    case T.Grown * 8 + 2: loyal(x, DUKE.matchCold); break
    case T.Heir * 8: if (!well) heirHeld(s, nx, q); else if (nx.ear[q] < 0) { hireEar(s, nx, q, makeInformer(s, nx, q)); netLog(s, nx, NetLog.Informer, q, nx.earWho[q], 1) } else o.favour[q] = Math.max(o.favour[q], year + OPEN.favourYears); break
    case T.Heir * 8 + 1: d.hostage = -1; d.kin = Math.min(DUKE.kinMax, d.kin + 1); break
    case T.Heir * 8 + 2: d.hostage = -1; nx.friend[q] = s.rul!.cur[q]; nx.hunter[q] = -1; netLog(s, nx, NetLog.Friend, q, s.rul!.cur[q], 3); break
    case T.Ruin * 8: openHouse(s, nx, d.noble!.town, u.detail ?? 0, -1); o.trade.push({ until: year + DUKE.creditYears, add: u.yearly }); break
    case T.Ruin * 8 + 1: d.noble!.retired = year; nobleLog(s, nx, NobleLog.Retired, q); break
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
    const now = realmOf(s, landed(nx)!.town) !== homeOf(s, nx)
    if (now !== d.across) { d.across = now; nobleLog(s, nx, now ? NobleLog.Across : NobleLog.Back, realmOf(s, landed(nx)!.town)) }
    if (d.kin >= DUKE.kinMax) d.kinAt = year
    else if (year - d.kinAt >= DUKE.kinYears) { d.kin++; d.kinAt = year; nobleLog(s, nx, NobleLog.Cousin, homeOf(s, nx), d.kin) }
    if (d.hostage >= 0 && d.hostage < year) { d.hostage = -1; nobleLog(s, nx, NobleLog.HeirHome, homeOf(s, nx)) }
    // (a realm we dine in has its season without an informer)
    const q = homeOf(s, nx)
    if (livePolity(s.pol, q) && knows(s, nx, q) && o.seasonAt[q] < 0) o.seasonAt[q] = year - DUKE.seasonYears + DUKE.seasonFirst
  }
  if (lit(nx)) {
    d.lamp += LAMP.pace * (lampTo(s, nx) - d.lamp)
    if (d.lamp < LAMP.leaveUnder) for (const x of ours(nx)) if (serves(x) && nx.rng.next() < LAMP.leave) { netLog(s, nx, NetLog.Lamp, x.polity, x.id); losePerson(s, nx, x.id, TieEnd.Left) }
  }
}
