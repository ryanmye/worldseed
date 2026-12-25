// network (lane z3, link version 7): the first act of a shadow network. Someone comes to the door every few years: a small story drawn from what goes on
// in the world (a general before a campaign, two of the ruling house at one table, a family from a town that fell), with a choice that leads somewhere: a
// friend, a paper, an enemy, a new house. And a season at court: several officials asked at once, in one of three ways, each of which suits other people.
// Draws only from the network's own stream; nothing here changes the world. Every figure a card shows is the one the act uses (doorQuote, askOf).
import { DecisionKind, EventType, NetLog, NetOffice, NetOrigin, NetStage, NetTaleId as T, NetWantKind as Want, NetWay, NetWeakKind as Weak, SeatOptionKey as K, VenueEnd, VenueKind } from '../../../contract.ts'
import type { NetAsk, NetPerson, NetTale } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { RULERS } from '../rulers/params.ts'
import { heirEligible, pickHeir } from '../rulers/hazards.ts'
import { majorityOf } from '../religion/system.ts'
import { DUKE, LAMP, NET, OPEN } from './params.ts'
import { knows, lampOdds, landed, lit } from './noble.ts' // lane v10house
import { castHouse, houseCaller, houseCallers, houseGive, houseOpen, houseOptions, houseQuote, isHouseTale } from './houseTales.ts' // lane v10house
import type { NetworkState } from './state.ts'
import { EAR, doorShut, goneFromRecord, holderOf, makeStranger, priceMul } from './people.ts'
import { countBits, controls, fits, housesIn, hunts, livePolity, liveTown, officesIn, realmOf, takings, tieYear, tierMul, worldWealth, type Quote } from './reads.ts'
import { addTie, closeHouse, hireEar, matter, netLog, openHouse, remember, setStage } from './acts.ts'

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)

// ---------- the ways to ask ----------

/** The house is a hidden order: nobody is paid, nobody is bought. */
export const isOrder = (nx: NetworkState): boolean => nx.open !== null && nx.open.origin === NetOrigin.Order
/** Asked alone, with nobody else that season (NetTie's modes 5..7). */
export const ALONE = 4

/** The offices held in q as the season's first ask found them (what a card showed holds for all it asks). */
const heldThen = (s: HistoryState, nx: NetworkState, q: number): number => { const a = nx.open!.asked; return a[0] === s.year && a[1] === q ? a[2] : officesIn(nx, q) }

/** We have what it takes: someone who can raise them, somewhere safe to go; or a house where their weakness shows. */
function means(s: HistoryState, nx: NetworkState, x: NetPerson, way: number, held: number): boolean {
  const q = x.polity
  if (landed(nx) !== null) return true // lane v10house: a duke has what it takes: cousins, livings, a hall
  if (way === NetWay.Want) return x.want === Want.Rank ? countBits(held) >= 2 || (held & (1 << NetOffice.Chancellor)) !== 0 || nx.friend[q] >= 0
    : x.want === Want.Safety ? housesIn(s, nx).length > housesIn(s, nx, q).length : true
  if (way === NetWay.Lean) {
    if (x.paper !== undefined) return true
    const kinds = housesIn(s, nx, q).map((v) => nx.vKind[v])
    return x.weak === Weak.Debts ? kinds.includes(VenueKind.GamingHouse) : x.weak === Weak.Talk ? kinds.includes(VenueKind.WineHouse) || kinds.includes(VenueKind.MusicHouse) : true
  }
  return true
}
/** The ways official x can be asked in now. */
export function waysOf(nx: NetworkState, x: NetPerson): number[] {
  const ear = nx.ear[x.polity] >= 0, out: number[] = []
  if (landed(nx) !== null) { // lane v10house: a marriage while there is a cousin for it, a place in our gift, a child brought up in our hall
    if (nx.open!.deep!.kin > 0) out.push(NetWay.Purse)
    out.push(NetWay.Want)
    if (x.paper !== undefined || x.weak !== Weak.None) out.push(NetWay.Lean)
    return out
  }
  if (!isOrder(nx)) out.push(NetWay.Purse)
  if (ear || isOrder(nx)) out.push(NetWay.Want)
  if (x.paper !== undefined || (ear && x.weak !== Weak.None)) out.push(NetWay.Lean)
  return out
}

/** One way of asking one official, as it stands: the card shows it and the act draws against it. */
export function askOf(s: HistoryState, nx: NetworkState, x: NetPerson, mode: number, together = 1): NetAsk {
  const alone = mode > ALONE, way = alone ? mode - ALONE : mode, q = x.polity, held = heldThen(s, nx, q), n = countBits(held), m = tierMul(s.pol!, q)
  const ok = means(s, nx, x, way, held), want = way === NetWay.Want, lean = way === NetWay.Lean, papers = lean && x.paper !== undefined
  let cost = NET.tie * m * (1 + OPEN.more * n) * priceMul(x) * (nx.cheap[q] >= s.year ? NET.cheapMul : 1)
  cost *= want ? OPEN.wantCost[x.want] : papers ? OPEN.paperCost : lean ? OPEN.leanCost : 1
  if (x.owes !== undefined && !lean) cost *= OPEN.owesCost
  if (isOrder(nx) && x.want === Want.Coin && want) cost *= 2 // (alms, not wages: a gift to their kin, once)
  let odds = (nx.ear[q] >= 0 ? OPEN.base : OPEN.blind) + (x.weak === Weak.None ? OPEN.none : 0) + (x.source === 1 ? OPEN.general : 0) - OPEN.crowd * n - OPEN.stage * nx.stage[q] - (hunts(s, nx, q) ? OPEN.hunter : 0)
    - NET.cutOdds * Math.min(3, nx.cuts.filter((y) => s.year - y <= NET.cutMemory).length) + (nx.open!.favour[q] >= s.year ? OPEN.favour : 0) + (alone ? OPEN.aloneOdds : 0) - (OPEN.together[together] ?? 0)
  odds += want ? (ok ? OPEN.want : OPEN.wantNot)[x.want] : papers ? OPEN.paper : lean ? (ok ? OPEN.lean : OPEN.leanNot)[x.weak] ?? 0
    : OPEN.purseWant[x.want] + (x.weak === Weak.Debts ? OPEN.purseDebts : x.weak === Weak.Pride ? OPEN.pursePride : 0)
  if (x.owes !== undefined && !lean) odds += OPEN.owes
  odds += lampOdds(nx) // lane v10house
  const duke = landed(nx)
  if (duke !== null) { // lane v10house: a ducal house has ways of its own
    cost = NET.tie * m * (1 + OPEN.more * n) * (nx.cheap[q] >= s.year ? NET.cheapMul : 1) * (papers ? OPEN.paperCost : lean ? DUKE.wardCost : want ? DUKE.placeCost : DUKE.marryCost) * (x.owes !== undefined && !lean ? OPEN.owesCost : 1)
    odds = (knows(s, nx, q) ? OPEN.base : OPEN.blind) + (x.weak === Weak.None ? OPEN.none : 0) + (x.source === 1 ? OPEN.general : 0) - OPEN.crowd * n - OPEN.stage * nx.stage[q] - (hunts(s, nx, q) ? OPEN.hunter : 0)
      - NET.cutOdds * Math.min(3, nx.cuts.filter((y) => s.year - y <= NET.cutMemory).length) + (nx.open!.favour[q] >= s.year ? OPEN.favour : 0) + (alone ? OPEN.aloneOdds : 0) - (OPEN.together[together] ?? 0)
      + (papers ? OPEN.paper : lean ? DUKE.ward[x.weak] ?? 0 : want ? DUKE.place[x.want] : DUKE.marry[x.want] + (x.weak === Weak.Pride ? DUKE.marryPride : 0)) + (x.owes !== undefined && !lean ? OPEN.owes : 0) + (nx.open!.deep!.claim && x.want === Want.Grudge ? DUKE.claimGrudge : 0)
    const yearly = (x.role === NetOffice.Treasurer ? NET.skim * m : 0) - tieYear(s.pol!, nx, q, { ...x, pay: want ? DUKE.placeYear : lean ? DUKE.wardYear : DUKE.marryYear }, n)
    return { who: x.id, way, cost, odds: clamp(odds, 0.08, 0.95), yearly, means: true, exposure: NET.xTie + (want || lean ? 0 : DUKE.xMarry), traced: NET.xRefused + NET.xRefusedMore * n + (lean && !papers ? NET.xLean : 0) }
  }
  const talk = want && x.want === Want.Grudge ? OPEN.grudgeTalk : 0
  const pay = isOrder(nx) ? 0 : tieYear(s.pol!, nx, q, { ...x, pay: want ? OPEN.wantYear[x.want] : 1 }, n)
  return {
    who: x.id, way, cost, odds: clamp(odds, 0.08, 0.95), yearly: (x.role === NetOffice.Treasurer ? NET.skim * m : 0) - pay, means: ok,
    exposure: NET.xTie + talk, traced: NET.xRefused + NET.xRefusedMore * n + talk + (lean && !papers ? NET.xLean : 0),
  }
}

/** lane v10house: the yearly pay of a duke's official (over the usual one) and how much more, or less, ours they are, by the way they were won. */
export const dukePay = (way: number): number => (way === NetWay.Want ? DUKE.placeYear : way === NetWay.Lean ? DUKE.wardYear : DUKE.marryYear)
export const dukeLoyal = (way: number): number => (way === NetWay.Want ? DUKE.placeLoyal : way === NetWay.Lean ? DUKE.wardLoyal : DUKE.marryLoyal)

export interface SeasonOpt { key: number; mode: number; asks: NetAsk[] }
const KEY_OF: Record<number, number> = { [NetWay.Purse]: K.BuyOfficial, [NetWay.Want]: K.OfferWant, [NetWay.Lean]: K.LeanOn }
/** What can be done with a season at the court of q: one way for several of them, or one of them alone. And every way of asking everyone. */
export function season(s: HistoryState, nx: NetworkState, q: number, ids: readonly number[]): { options: SeasonOpt[]; all: NetAsk[]; short: SeasonOpt[] } {
  const all: NetAsk[] = [], options: SeasonOpt[] = []
  if (lit(nx) && nx.open!.deep!.lamp < LAMP.out) return { options: [], all: [], short: [] } // lane v10house: nobody comes down the stairs
  for (const id of ids) for (const w of waysOf(nx, nx.people[id])) all.push(askOf(s, nx, nx.people[id], w))
  const all7 = (isOrder(nx) ? 1 : OPEN.atOnce) + (nx.open!.favour[q] >= s.year ? 1 : 0), seen = new Set<number>()
  const short: SeasonOpt[] = []
  for (const way of [NetWay.Purse, NetWay.Want, NetWay.Lean]) {
    const most = landed(nx) !== null && way === NetWay.Purse ? Math.min(all7, nx.open!.deep!.kin) : all7 // (lane v10house: as many weddings as there are cousins)
    let xs: NetAsk[] = []
    let left = nx.coin
    for (const a of all.filter((y) => y.way === way && y.odds >= OPEN.minOdds).sort((a, b) => b.odds - a.odds || a.who - b.who)) if (xs.length < most && a.cost <= left && (xs.length === 0 || a.odds >= 0.5)) { xs.push(a); left -= a.cost }
    if (xs.length < 2) { // (one alone is offered below, and better so; two we cannot pay for are shown greyed)
      const two = all.filter((y) => y.way === way && y.odds >= 0.5).sort((a, b) => b.odds - a.odds || a.who - b.who).slice(0, 2)
      if (most >= 2 && two.length === 2) short.push({ key: KEY_OF[way], mode: way, asks: two.map((a) => askOf(s, nx, nx.people[a.who], way, 2)) })
      continue
    }
    xs = xs.map((a) => askOf(s, nx, nx.people[a.who], way, xs.length))
    for (const a of xs) seen.add(a.who)
    options.push({ key: KEY_OF[way], mode: way, asks: xs })
  }
  const liked = (a: NetAsk): number => a.odds - (a.way === NetWay.Lean ? 0.1 : 0)
  // one of them alone, their best way first: those no option names yet come first
  const solo = ids.map((id) => waysOf(nx, nx.people[id]).map((w) => askOf(s, nx, nx.people[id], w + ALONE)).filter((a) => a.cost <= nx.coin && a.odds >= OPEN.minOdds).sort((a, b) => liked(b) - liked(a) || a.cost - b.cost)[0]).filter((a) => a !== undefined)
    .sort((a, b) => Number(seen.has(a.who)) - Number(seen.has(b.who)) || b.odds - a.odds || a.who - b.who)
  const room = options.length === 0 ? 5 : options.length === 3 ? 2 : 3
  const firsts = solo.slice(0, Math.min(room, options.length === 0 ? 3 : 2))
  for (const a of firsts) options.push({ key: KEY_OF[a.way], mode: a.way + ALONE, asks: [a] })
  // (and where there is room, the other way to the same one)
  let left = room - firsts.length
  for (const a of firsts) if (left > 0) {
    const b = waysOf(nx, nx.people[a.who]).filter((w) => w !== a.way).map((w) => askOf(s, nx, nx.people[a.who], w + ALONE)).filter((x) => x.cost <= nx.coin && x.odds >= OPEN.minOdds && !(x.cost >= a.cost - 0.5 && x.odds <= a.odds && x.yearly <= a.yearly + 0.5)).sort((x, y) => liked(y) - liked(x))[0] // (never one that is worse in every way)
    if (b !== undefined) { options.push({ key: KEY_OF[b.way], mode: b.way + ALONE, asks: [b] }); left-- }
  }
  return { options, all, short: short.slice(0, 2) }
}

// ---------- coin that is hard to hide, and an honest name ----------

/** Exposure a year that the size of the purse adds in realm q (shared by the realms we have houses in). */
export function hoard(s: HistoryState, nx: NetworkState, q: number): number {
  if (nx.open === null || !livePolity(s.pol, q) || housesIn(s, nx, q).length === 0) return 0
  const over = nx.coin - OPEN.hoardFree * tierMul(s.pol, q)
  if (over <= 0) return 0
  const realms = new Set(housesIn(s, nx).map((v) => realmOf(s, nx.vTown[v]))).size
  return Math.min(OPEN.hoardMax, OPEN.hoardDrip * over / OPEN.hoardStep) / realms
}
/** Those in office in q who came to hate us. */
export const foes = (nx: NetworkState, q: number): number => { let n = 0; for (let o = 0; o < 5; o++) { const h = holderOf(nx, q, o); if (h >= 0 && nx.people[h].foe !== undefined && nx.people[h].from < 0) n++ } return n }

// ---------- someone at the door ----------

/** The realm the door is in: the founding town's while a house stands there, else the first open house's. */
function homeRealm(s: HistoryState, nx: NetworkState): [number, number] {
  const all = housesIn(s, nx), v = all.find((w) => nx.vTown[w] === nx.town) ?? all[0]
  return v === undefined ? [-1, -1] : [realmOf(s, nx.vTown[v]), nx.vTown[v]]
}
/** The official of an office who is not ours and has not shut the door (-1). */
function free(s: HistoryState, nx: NetworkState, q: number, office: number): number {
  const h = holderOf(nx, q, office)
  if (h < 0) return -1
  const x = nx.people[h]
  return (x.from >= 0 && x.to < 0) || doorShut(x, s.year) || x.owes !== undefined || x.paper !== undefined ? -1 : h
}
/** Two grown ones of the ruling house of q: the one the law favours, and another (rows of the rulers' heirs). */
function twoHeirs(s: HistoryState, q: number): [number, number] {
  const R = s.rul
  if (R === null || q >= R.pcap || R.cur[q] < 0 || R.rDyn[R.cur[q]] < 0) return [-1, -1]
  const law = s.pol!.pPeople[q], cog = R.cognatic[law] === 1, first = pickHeir(R, q, R.law[law], cog, s.year)
  const row = (k: number): number => q * RULERS.heirs + k
  if (first < 0) return [-1, -1]
  const at = row(first)
  if (s.year - R.hBorn[at] < 15) return [-1, -1]
  let two = -1
  for (let k = 0; k < R.hN[q]; k++) { const i = row(k); if (i !== at && heirEligible(R, i, cog, s.year) && s.year - R.hBorn[i] >= 15 && R.hBorn[i] !== R.hBorn[at] && (two < 0 || R.hBorn[i] > R.hBorn[two])) two = i }
  return two < 0 ? [-1, -1] : [at, two]
}
/** The realm q fights now (-1). */
function enemyOf(s: HistoryState, q: number): number {
  const ps = s.pol!
  for (const k of ps.activeWars) if (ps.wEnd[k] < 0) { if (ps.wAtt[k] === q) return ps.wDef[k]; if (ps.wDef[k] === q) return ps.wAtt[k] }
  return -1
}
/** The kind of house to be had across the street at town id (-1). */
function streetKind(s: HistoryState, nx: NetworkState, id: number): number {
  const mean = worldWealth(s)
  let k = -1, b = 0
  for (let i = 0; i <= VenueKind.MusicHouse; i++) if (fits(s, nx, id, i)) { const x = takings(s, id, i, mean) - NET.keep[i]; if (x > b) { b = x; k = i } }
  return k
}

/** The house a buyer would ask for: the poorest, when there is another (-1). */
function poorest(s: HistoryState, nx: NetworkState): number {
  const all = housesIn(s, nx), mean = worldWealth(s)
  if (all.length < 2) return -1
  const worth = (v: number): number => takings(s, nx.vTown[v], nx.vKind[v], mean) - NET.keep[nx.vKind[v]]
  return all.reduce((a, v) => (worth(v) < worth(a) ? v : a))
}
/** Who could come to the door this year, and how likely each is. */
function callers(s: HistoryState, nx: NetworkState, q: number, town: number): [number, number][] {
  const R = s.rul, out: [number, number][] = [], enemy = enemyOf(s, q), general = free(s, nx, q, NetOffice.Marshal)
  if (general >= 0 && (enemy >= 0 || nx.people[general].source === 1)) out.push([T.General, enemy >= 0 ? 6 : 1.5])
  if ([0, 1, 2, 3].some((o) => free(s, nx, q, o) >= 0)) out.push([T.Letter, 1.5])
  if (twoHeirs(s, q)[0] >= 0) out.push([T.Heirs, 2.5])
  out.push([T.Name, 1.5])
  if (nx.ear[q] < 0 && R !== null && q < R.pcap && R.cur[q] >= 0) out.push([T.Singer, 2])
  if (streetKind(s, nx, town) >= 0) out.push([T.Street, 2])
  if (free(s, nx, q, NetOffice.Treasurer) >= 0) out.push([T.Book, 1.5])
  const o = nx.open!
  if (o.fell >= 0 && s.year - o.fellAt <= 4 && liveTown(s, o.fell) && realmOf(s, o.fell) !== q) out.push([T.Strangers, 4])
  if (nx.exp[q] >= 14 && nx.stage[q] < NetStage.Watched) out.push([T.Watcher, 2])
  if (o.deep !== null) out.push(...houseCallers(s, nx, q)) // lane v10house
  // (nobody comes twice within a long memory)
  return out.filter(([id]) => !o.tales.some((t) => t.id === id && s.year - t.year < OPEN.again))
}

/** Someone comes to the door of the network (after the year's hunt; the card comes when the year's one card is free). */
export function doorYear(s: HistoryState, nx: NetworkState, people: number, lastCard: number): void {
  const o = nx.open!, year = s.year, N = s.terrain.cellCount
  for (; o.evAt < s.events.length; o.evAt++) {
    const e = s.events[o.evAt]
    if (e.type === EventType.Conquered && people >= 0 && liveTown(s, e.settlement) && s.know.known[people * N + s.cell[e.settlement]] >= 0) { o.fell = e.settlement; o.fellAt = year }
  }
  // the second card of a story: they are still there, or they are not
  o.tales.forEach((t, i) => {
    if (t.next !== year) return
    const x = t.who >= 0 ? nx.people[t.who] : null
    const still = livePolity(s.pol, t.polity) && nx.exile[t.polity] < 0 && (t.id === T.General ? x !== null && holderOf(nx, t.polity, NetOffice.Marshal) === x.id && x.from < 0 && goneFromRecord(s, x) === 0 : t.id === T.Strangers ? liveTown(s, t.from) && realmOf(s, t.from) >= 0 && nx.exile[realmOf(s, t.from)] < 0 : true)
    if (still) matter(s, nx, DecisionKind.NetDoor, t.polity, i * 2 + 1, 4)
    else if (x === null || x.from < 0) netLog(s, nx, NetLog.Tale, t.polity, i, 16)
  })
  // (a story that has nothing left to tell does not keep the next one out)
  nx.matters = nx.matters.filter((m) => m.kind !== DecisionKind.NetDoor || doorOptions(o.tales[m.info >> 1], (m.info & 1) === 1).some(([, k]) => doorOpen(s, nx, m.info >> 1, k)))
  const [q, town] = homeRealm(s, nx)
  if (o.origin < 0 || !livePolity(s.pol, q) || nx.matters.some((m) => m.kind === DecisionKind.NetDoor)) return
  if (o.deep !== null) { const [own, at] = houseCaller(s, nx, q); if (own >= 0) { tell(s, nx, own, at, town); return } } // lane v10house: what the house itself must answer
  // (poverty brings its own callers: no house short of coin is left alone for long)
  const poor = nx.coin < OPEN.poorUnder * tierMul(s.pol, q)
  if (year - lastCard >= OPEN.quietYears + (poor ? 0 : 1)) {
    const last = (id: number): number => o.tales.reduce((a, t) => (t.id === id ? Math.max(a, t.year) : a), -1000)
    const id = (poor ? [T.Creditor, T.Favour, T.Wedding] : [T.Favour, T.Wedding]).filter((k) => year - last(k) >= OPEN.poorAgain).sort((a, b) => last(a) - last(b) || a - b)[0]
    if (id !== undefined) { tell(s, nx, id, q, town); return }
  }
  if (nx.stage[q] >= NetStage.Watched) return
  const held = nx.held.length > 0
  if (year - o.doorAt < (o.tales.length === 0 ? OPEN.doorFirst : held ? OPEN.doorLater : OPEN.doorEvery)) return
  const list = callers(s, nx, q, town)
  if (list.length === 0) return
  let u = nx.rng.next() * list.reduce((a, [, w]) => a + w, 0), id = list[0][0]
  for (const [k, w] of list) { id = k; u -= w; if (u < 0) break }
  tell(s, nx, id, q, town)
}
/** Story `id` begins at the door of `town` in realm q. */
function tell(s: HistoryState, nx: NetworkState, id: number, q: number, town: number): void {
  const o = nx.open!, year = s.year
  const t: NetTale = { id, polity: q, year, town, who: -1, who2: -1, house: -1, born: -1, female: false, born2: -1, female2: false, foe: enemyOf(s, q), from: -1, chose: -1, well: false, next: -1, chose2: -1, well2: false }
  const R = s.rul!
  if (isHouseTale(id)) castHouse(s, nx, t, () => makeStranger(s, nx, q)) // lane v10house
  else if (id === T.General) t.who = holderOf(nx, q, NetOffice.Marshal)
  else if (id === T.Book) t.who = holderOf(nx, q, NetOffice.Treasurer)
  else if (id === T.Letter) {
    const at = [0, 1, 2, 3].map((k) => free(s, nx, q, k)).filter((h) => h >= 0)
    t.who = at[Math.floor(nx.rng.next() * at.length)]
    t.who2 = at.filter((h) => h !== t.who)[0] ?? -1
  } else if (id === T.Heirs) {
    const [a, b] = twoHeirs(s, q)
    t.house = R.rDyn[R.cur[q]]; t.born = R.hBorn[a]; t.female = R.hFemale[a] === 1; t.born2 = R.hBorn[b]; t.female2 = R.hFemale[b] === 1
  } else if (id === T.Strangers) t.from = o.fell
  else if (id === T.Creditor) { const v = poorest(s, nx); if (v >= 0) t.town = nx.vTown[v] }
  if (id === T.Favour) t.who2 = [0, 1, 2, 3, 4].map((k) => free(s, nx, q, k)).find((h) => h >= 0) ?? -1
  if ((id >= T.Creditor && !isHouseTale(id)) || id === T.Name || id === T.Singer || id === T.Street || id === T.Strangers || id === T.Watcher) t.who = makeStranger(s, nx, q)
  o.tales.push(t); o.doorAt = year
  matter(s, nx, DecisionKind.NetDoor, q, (o.tales.length - 1) * 2, 4)
}

/** The answers a story's card offers: the option key and its number (4.. on the second card); doing nothing comes last (the watcher adds it). */
export function doorOptions(t: NetTale, second: boolean): [number, number][] {
  if (second) return t.id === T.General ? [[K.DoorDeal, 4], [K.DoorKind, 5]] : t.id === T.Name ? [[K.DoorSell, 4], [K.DoorDeal, 5]] : t.id === T.Strangers ? [[K.DoorTakeIn, 4], [K.DoorKeep, 5]] : []
  if (isHouseTale(t.id)) return houseOptions(t.id) // lane v10house
  switch (t.id) {
    case T.General: return [[K.DoorKind, 0], [K.DoorKeep, 1], [K.DoorSell, 2]]
    case T.Letter: return [[K.DoorKind, 0], [K.DoorKeep, 1], [K.DoorSell, 2]]
    case T.Heirs: return [[K.DoorBack, 0], [K.DoorBackOther, 1], [K.DoorDeal, 2]]
    case T.Name: return [[K.DoorSell, 0], [K.DoorDeal, 1], [K.DoorTakeIn, 2], [K.DoorKind, 3]]
    case T.Singer: return [[K.DoorTakeIn, 0], [K.DoorSell, 1], [K.DoorKind, 2]]
    case T.Street: return [[K.DoorTakeIn, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Book: return [[K.DoorKeep, 0], [K.DoorAgainst, 1], [K.DoorKind, 2]]
    case T.Strangers: return [[K.DoorKind, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Watcher: return [[K.DoorDeal, 0], [K.DoorKeep, 1], [K.DoorTakeIn, 2]]
    case T.Creditor: return [[K.DoorDeal, 0], [K.DoorSell, 1], [K.DoorAgainst, 2]]
    case T.Favour: return [[K.DoorSell, 0], [K.DoorKeep, 1]]
    case T.Wedding: return [[K.DoorSell, 0], [K.DoorKind, 1]]
  }
  return []
}
/** The official a story is about is ours by now, or out of office: there is nothing left to tell. */
const stale = (nx: NetworkState, t: NetTale): boolean => {
  if (t.id !== T.General && t.id !== T.Letter && t.id !== T.Book) return false
  const x = nx.people[t.who]
  return (x.from >= 0 && x.to < 0) || holderOf(nx, t.polity, x.role) !== x.id
}
/** Whether answer `opt` of a story can be given now (its price aside). */
export function doorOpen(s: HistoryState, nx: NetworkState, row: number, opt: number): boolean {
  const t = nx.open?.tales[row]
  if (t === undefined || !livePolity(s.pol, t.polity) || stale(nx, t) || (opt < 4 ? t.chose >= 0 : t.chose2 >= 0 || t.chose < 0) || !doorOptions(t, opt >= 4).some(([, k]) => k === opt)) return false
  if (isHouseTale(t.id)) return houseOpen(nx, t, opt) // lane v10house
  if (t.id === T.General && opt === 2) return livePolity(s.pol, t.foe)
  if (t.id === T.Letter && opt === 2) return t.who2 >= 0
  if ((t.id === T.Name || t.id === T.Watcher) && opt === 2) return nx.ear[t.polity] < 0
  if (t.id === T.Creditor && opt === 1) return poorest(s, nx) >= 0
  if (t.id === T.Favour && opt === 1) return t.who2 >= 0 && free(s, nx, t.polity, nx.people[t.who2].role) === t.who2
  if (t.id === T.Street && opt === 0) return streetKind(s, nx, t.town) >= 0
  if (t.id === T.Strangers && opt === 4) return streetKind(s, nx, t.from) >= 0
  if (t.id === T.Strangers && opt === 5) { const r = realmOf(s, t.from); return r >= 0 && nx.ear[r] < 0 }
  return true
}

/** What an answer costs, brings and risks (into the quote of reads.ts). */
export function doorQuote(s: HistoryState, nx: NetworkState, row: number, opt: number, o: Quote): void {
  const t = nx.open!.tales[row], q = t.polity, m = tierMul(s.pol!, q), x = nx.exp[q], C = OPEN
  o.who = t.who; o.exposure = x
  const at = (dx: number): number => Math.max(0, x + dx)
  if (isHouseTale(t.id)) { houseQuote(s, nx, t, opt, o); return } // lane v10house
  switch (t.id * 8 + opt) {
    case T.General * 8: o.cost = C.kind * m; break
    case T.General * 8 + 1: o.exposure = at(1); break
    case T.General * 8 + 2: o.gain = C.sellMap * m; o.odds = C.sellMapOdds; o.exposure = at(2); o.traced = at(C.xSellMap); break
    case T.General * 8 + 4: o.odds = t.chose === 0 ? C.called : C.shown; o.exposure = at(NET.xTie); o.traced = at(NET.xRefused); o.yearly = isOrder(nx) ? 0 : -tieYear(s.pol!, nx, q, nx.people[t.who], countBits(officesIn(nx, q))); break
    case T.General * 8 + 5: o.exposure = at(-C.xFavour); break
    case T.Letter * 8 + 1: o.odds = C.letterOdds; o.traced = at(C.xLetter); break
    case T.Letter * 8 + 2: o.gain = C.sellLetter * m; o.exposure = at(2); break
    case T.Heirs * 8: o.cost = C.heir * m; break
    case T.Heirs * 8 + 1: o.cost = C.heirOther * m; o.exposure = at(-C.xBack); break
    case T.Heirs * 8 + 2: o.cost = C.table * m; o.odds = C.tableOdds; o.traced = at(C.xTable); break
    case T.Name * 8: o.gain = C.debt * m; break
    case T.Name * 8 + 2: o.yearly = isOrder(nx) ? 0 : -NET.informerYear; o.exposure = at(1); break
    case T.Name * 8 + 4: o.gain = C.forgiven * m; break
    case T.Name * 8 + 5: o.exposure = at(-C.xFavour); break
    case T.Singer * 8: o.yearly = isOrder(nx) ? 0 : -NET.informerYear; o.exposure = at(1); break
    case T.Singer * 8 + 1: o.gain = C.singer * m; break
    case T.Singer * 8 + 2: o.yearly = C.trade * m; o.exposure = at(2); break
    case T.Street * 8: { const k = streetKind(s, nx, t.town); if (k >= 0) { o.cost = NET.open[k] * C.buyStreet; o.yearly = takings(s, t.town, k, worldWealth(s)) - NET.keep[k]; o.detail = k } o.exposure = at(NET.xOpen); break }
    case T.Street * 8 + 1: o.cost = C.dealStreet * m; break
    case T.Street * 8 + 2: o.odds = C.taxOdds; o.yearly = C.trade * m; o.exposure = at(2); o.traced = at(C.xTax); break
    case T.Book * 8: o.cost = C.book * m; break
    case T.Book * 8 + 1: o.exposure = at(-C.xCrown); break
    case T.Strangers * 8: o.cost = C.hide * m; break
    case T.Strangers * 8 + 1: o.yearly = C.trade * m; o.exposure = at(C.xWorkers); break
    case T.Strangers * 8 + 2: o.exposure = at(-C.xOfficer); break
    case T.Strangers * 8 + 4: { const k = streetKind(s, nx, t.from); if (k >= 0) { o.cost = NET.open[k] * C.abroadHalf; o.yearly = takings(s, t.from, k, worldWealth(s)) - NET.keep[k]; o.detail = k } break }
    case T.Strangers * 8 + 5: o.yearly = isOrder(nx) ? 0 : -NET.informerYear; break
    case T.Watcher * 8: o.cost = C.watcher * m; o.exposure = at(-C.xWatcher); break
    case T.Watcher * 8 + 1: o.odds = C.feedOdds; o.exposure = at(-C.xWatcher); o.traced = at(C.xFeed); break
    case T.Watcher * 8 + 2: o.yearly = isOrder(nx) ? 0 : -NET.informerYear; o.exposure = at(3); break
    case T.Creditor * 8: o.gain = C.loan * m; o.yearly = -C.loanYear * m; break
    case T.Creditor * 8 + 1: { const v = poorest(s, nx); if (v >= 0) { o.gain = NET.open[nx.vKind[v]] * C.buyer; o.yearly = NET.keep[nx.vKind[v]] - takings(s, nx.vTown[v], nx.vKind[v], worldWealth(s)); o.detail = nx.vKind[v] } break }
    case T.Creditor * 8 + 2: o.odds = C.creditorOdds; o.gain = 0; o.traced = at(C.xCreditor); break
    case T.Favour * 8: o.gain = C.parcel * m; o.odds = C.parcelOdds; o.exposure = at(1); o.traced = at(C.xParcel); break
    case T.Wedding * 8: o.gain = C.wedding * m; o.exposure = at(C.xWedding); break
  }
}

/** An answer is given (its check has passed, its coin has moved). Returns whether it went well. */
export function doorGive(s: HistoryState, nx: NetworkState, row: number, opt: number, u: Quote, d: number): boolean {
  const o = nx.open!, t = o.tales[row], q = t.polity, year = s.year, x = t.who >= 0 ? nx.people[t.who] : null
  const well = u.odds < 0 || nx.rng.next() < u.odds
  if (opt < 4) { t.chose = opt; t.well = well } else { t.chose2 = opt - 4; t.well2 = well }
  nx.exp[q] = well ? u.exposure : u.traced
  const keep = (y: NetPerson): void => { nx.until[y.id] = Math.max(nx.until[y.id], year + OPEN.keepYears) }
  const friend = (y: NetPerson | null): void => { if (y !== null) { y.owes = year; keep(y); y.loyal = Math.min(1, y.loyal + 0.15) } }
  const enemy = (y: NetPerson | null): void => { if (y !== null) { y.refused = year; y.foe = year } }
  const listens = (y: NetPerson | null, realm: number): void => { if (y !== null && nx.ear[realm] < 0) { y.role = EAR; if (y.polity !== realm) { y.home = y.polity; y.polity = realm } hireEar(s, nx, realm, y.id); netLog(s, nx, NetLog.Informer, realm, y.id, 1) } }
  const paper = (y: NetPerson | null): void => { if (y !== null) { y.paper = year; keep(y) } }
  netLog(s, nx, NetLog.Tale, q, row, opt * 2 + (well ? 1 : 0), d)
  if (isHouseTale(t.id)) { houseGive(s, nx, t, opt, u, well); return well } // lane v10house
  switch (t.id * 8 + opt) {
    case T.General * 8: friend(x); t.next = year + 4; break
    case T.General * 8 + 1: paper(x); t.next = year + 4; break
    case T.General * 8 + 2: if (!well) enemy(x); break
    case T.General * 8 + 4: if (well) { if (t.chose === 1) x!.loyal = Math.max(0.15, x!.loyal + NET.leanLoyal); addTie(s, nx, q, NetOffice.Marshal, x!.id, 0, -1) } else if (t.chose === 1) enemy(x); break
    case T.General * 8 + 5: friend(x); delete x!.paper; if (nx.stage[q] > 0 && nx.stage[q] < NetStage.Known) setStage(s, nx, q, nx.stage[q] - 1); break
    case T.Letter * 8: friend(x); break
    case T.Letter * 8 + 1: if (well) paper(x); else enemy(x); break
    case T.Letter * 8 + 2: enemy(x); friend(nx.people[t.who2] ?? null); break
    case T.Heirs * 8 + 2: if (well) o.favour[q] = year + OPEN.favourYears; break
    case T.Name * 8 + 1: o.front[q] = Math.max(o.front[q], year) + OPEN.frontYears; break
    case T.Name * 8 + 2: case T.Singer * 8: case T.Watcher * 8 + 2: listens(x, q); break
    case T.Name * 8 + 3: remember(nx, 0.08, -1); t.next = year + 7; break
    case T.Singer * 8 + 2: case T.Strangers * 8 + 1: o.trade.push({ until: year + OPEN.tradeYears, add: u.yearly }); remember(nx, 0.05, -1); break
    case T.Street * 8: openHouse(s, nx, t.town, u.detail ?? 0, -1); break
    case T.Street * 8 + 1: o.front[q] = Math.max(o.front[q], year) + 6; break
    case T.Street * 8 + 2: if (well) o.trade.push({ until: year + OPEN.tradeYears, add: u.yearly }); break
    case T.Book * 8: paper(x); break
    case T.Book * 8 + 1: nx.holder[q * 5 + NetOffice.Treasurer] = -1; matter(s, nx, DecisionKind.NetOffice, q, NetOffice.Treasurer, 2); break
    case T.Book * 8 + 2: friend(x); break
    case T.Strangers * 8: t.next = year + 5; break
    case T.Strangers * 8 + 2: remember(nx, -0.1, -1); break
    case T.Strangers * 8 + 4: openHouse(s, nx, t.from, u.detail ?? 0, -1); break
    case T.Strangers * 8 + 5: listens(x, realmOf(s, t.from)); break
    case T.Creditor * 8: o.trade.push({ until: year + OPEN.loanYears, add: u.yearly }); break
    case T.Creditor * 8 + 1: { const v = poorest(s, nx); if (v >= 0) closeHouse(s, nx, v, VenueEnd.Closed, -1); break }
    case T.Creditor * 8 + 2: if (well) o.trade.push({ until: year + OPEN.tradeYears, add: OPEN.trade * tierMul(s.pol!, q) }); break
    case T.Favour * 8 + 1: paper(nx.people[t.who2]); break
    case T.Wedding * 8 + 1: o.favour[q] = Math.max(o.favour[q], year + OPEN.favourYears); break
  }
  return well
}

/** A new reign in q (reign r): the heir we backed at the table has the crown (true), or the other one has, and remembers. */
export function backed(s: HistoryState, nx: NetworkState, q: number, r: number): boolean {
  const o = nx.open, R = s.rul!
  if (o === null) return false
  for (let i = o.tales.length - 1; i >= 0; i--) {
    const t = o.tales[i]
    if (t.id !== T.Heirs || t.polity !== q || (t.chose !== 0 && t.chose !== 1) || t.chose2 >= 0) continue
    const mine = t.chose === 0 ? t.born : t.born2, other = t.chose === 0 ? t.born2 : t.born, is = R.rDyn[r] === t.house ? R.rBorn[r] : -1
    t.chose2 = 1
    if (is === mine) { t.well2 = true; netLog(s, nx, NetLog.BackedCrown, q, r, i); return true }
    if (is === other) { nx.exp[q] += OPEN.foe * 8; netLog(s, nx, NetLog.BackedLost, q, r, i) }
    return false
  }
  return false
}

/** The faith a hidden order could be of: that of most people in the founding town (-1). */
export const orderFaith = (s: HistoryState, nx: NetworkState): number => (s.rel === null ? -1 : majorityOf(s, s.rel, nx.town))
/** A great evening would be of use at the court of q: someone there could still be asked. */
export const evening = (s: HistoryState, nx: NetworkState, q: number): boolean => nx.open !== null && nx.open.favour[q] < s.year && !controls(nx, q) && [0, 1, 2, 3, 4].some((k) => holderOf(nx, q, k) >= 0 && !(officesIn(nx, q) & (1 << k)) && !doorShut(nx.people[holderOf(nx, q, k)], s.year))
