// network (lane v10house, link version 10): what the two houses that are not merchants live on.
//
// A ducal house: a great noble house of the founding realm, taken from the world's record: a house whose forefathers wore the crown of a realm this one swallowed,
// or this very crown, or the younger line of the ruling house, or the house of a general who was paid in land. It has land (rents, as long as the town is there and the crown leaves it to them), a name at court
// (it knows the officials without an informer), cousins who can marry, perhaps a claim. And everyone watches it: exposure at home never rests, the crown calls it
// to court, and when the crown knows, it is not a tavern that is shut: the house is struck from the roll, and that is the end.
//
// A hidden order: belief. It thins with every office, house and realm, and with coin in the chest; it moves consent, and when it is low people talk, and leave.
// Pure reads, and small changes of the network's own state. No draw but from the network's own stream.
import { NetLog, NetOrigin, NobleKind, NobleLog } from '../../../contract.ts'
import type { NobleHouse } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { RULERS } from '../rulers/params.ts'
import { heirEligible, pickHeir } from '../rulers/hazards.ts'
import { DUKE, LAMP, NET } from './params.ts'
import type { NetworkState } from './state.ts'
import { housesIn, livePolity, liveTown, realmOf, tierMul, worldWealth } from './reads.ts'
import { ours } from './people.ts'

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)

// ---------- the noble house ----------

/** The great noble house of realm q (null: it has none): the fallen kings of a realm it swallowed first, then those driven from its own throne, then the younger line. */
export function findNoble(s: HistoryState, q: number, home: number): NobleHouse | null {
  const ps = s.pol, R = s.rul
  if (!livePolity(ps, q) || R === null || q >= R.pcap || R.cur[q] < 0 || R.rDyn[R.cur[q]] < 0 || ps.pMembers[q] < DUKE.members) return null
  const now = R.rDyn[R.cur[q]], cap = ps.pCapital[q]
  const found: NobleHouse[] = []
  const add = (house: number, town: number, kind: number, realm: number, year: number): void => {
    if (house !== now || kind === NobleKind.Cadet) if (!found.some((x) => x.house === house)) found.push({ house, town, kind, realm, year, rival: -1, lost: -1, attainted: -1, retired: -1 })
  }
  const fits = (id: number): boolean => liveTown(s, id) && realmOf(s, id) === q && id !== cap && s.pop[id] >= DUKE.landPop
  // (a house that reigns nowhere now; the last reign of each realm that is gone)
  const last = new Map<number, number>()
  for (let r = 0; r < R.rPolity.length; r++) if (R.rDyn[r] >= 0) last.set(R.rPolity[r], r)
  const fallen: [number, number, number][] = []
  for (const [p, r] of last) if (p !== q && ps.pEnded[p] >= 0 && s.year - ps.pEnded[p] <= DUKE.crownYears && R.dThrones[R.rDyn[r]] === 0 && fits(R.rCap[r])) fallen.push([s.pop[R.rCap[r]], p, r])
  for (const [, p, r] of fallen.sort((a, b) => b[0] - a[0] || a[1] - b[1])) add(R.rDyn[r], R.rCap[r], NobleKind.Fallen, p, ps.pEnded[p])
  // (land for those whose own seat was the throne: the largest town but the capital and the one our first house stands in, where there is another)
  let land = -1
  for (const id of s.living) if (fits(id) && (land < 0 || (id !== home && land === home) || (s.pop[id] > s.pop[land] && (id !== home || land === home)))) land = id
  if (land >= 0) {
    for (const x of R.claims.rows) if (x.polity === q && x.spent === 0 && x.death > s.year && R.dThrones[x.house] === 0) add(x.house, land, NobleKind.Old, q, x.year)
    const law = ps.pPeople[q], cog = R.cognatic[law] === 1, first = pickHeir(R, q, R.law[law], cog, s.year)
    for (let k = 0; k < R.hN[q]; k++) { const i = q * RULERS.heirs + k; if (k !== first && heirEligible(R, i, cog, s.year) && s.year - R.hBorn[i] >= DUKE.cadetAge) { add(now, land, NobleKind.Cadet, q, s.year); break } }
  }
  if (found.length === 0 && land >= 0 && s.bat !== null) {
    const b = s.bat
    let c = -1
    for (let i = 0; i < b.cPolity.length; i++) if (b.cPolity[i] === q && b.cReign[i] < 0 && b.cWins[i] >= DUKE.captainWins && s.year - b.cBorn[i] <= DUKE.captainYears && (c < 0 || b.cWins[i] > b.cWins[c])) c = i
    if (c >= 0) found.push({ house: c, town: land, kind: NobleKind.Captain, realm: q, year: b.cBorn[c], rival: -1, lost: -1, attainted: -1, retired: -1 })
  }
  if (found.length === 0) return null
  // (the house on the throne is no rival at court: it is the court)
  found[0].rival = found.slice(1).find((x) => x.house !== now)?.house ?? -1
  return found[0]
}

/** The network is a ducal house (with its land or without). */
export const isDuke = (nx: NetworkState): boolean => nx.open !== null && nx.open.origin === NetOrigin.Duke
/** The ducal house while it has its land (null else). */
export const landed = (nx: NetworkState): NobleHouse | null => (isDuke(nx) && nx.open!.deep!.noble!.lost < 0 ? nx.open!.deep!.noble : null)
/** The realm a ducal house is a house of (-1): the one it was founded in, though a border may come to run across its land; when that realm is gone, the one the land lies in. */
export const homeOf = (s: HistoryState, nx: NetworkState): number => { const x = landed(nx); return x === null ? -1 : livePolity(s.pol, nx.open!.deep!.home) ? nx.open!.deep!.home : realmOf(s, x.town) }
/** We know the officials of q: from an informer, or because we dine with them. */
export const knows = (s: HistoryState, nx: NetworkState, q: number): boolean => nx.ear[q] >= 0 || (q >= 0 && homeOf(s, nx) === q)
/** The heir lives at court this year. */
export const heirAtCourt = (s: HistoryState, nx: NetworkState): boolean => landed(nx) !== null && nx.open!.deep!.hostage >= s.year

/** A year's rents of the land. */
export function rents(s: HistoryState, nx: NetworkState): number {
  const x = landed(nx)
  if (x === null || !liveTown(s, x.town)) return 0
  const k = s.pop[x.town] / 100, mean = worldWealth(s), rich = mean > 0 && s.pop[x.town] > 0 ? clamp(s.wealth[x.town] / s.pop[x.town] / mean, NET.richMin, NET.richMax) : 1
  const q = homeOf(s, nx)
  return (DUKE.rentBase * (livePolity(s.pol, q) ? tierMul(s.pol, q) : 1) + DUKE.rent * (k / (1 + k / NET.sizeHalf)) * rich) * (realmOf(s, x.town) === q ? 1 : DUKE.across) * (nx.open!.deep!.given > 0 ? powInt(DUKE.landLeft, nx.open!.deep!.given) : 1)
}
const powInt = (x: number, n: number): number => { let y = 1; for (let i = 0; i < n; i++) y *= x; return y }
/** What living as a duke must costs a year. */
export const household = (s: HistoryState, nx: NetworkState): number => { const q = homeOf(s, nx); return landed(nx) === null ? 0 : DUKE.household * (livePolity(s.pol, q) ? tierMul(s.pol, q) : 1) }
/** The eyes on a duke in realm q: exposure a year. */
export const eyes = (s: HistoryState, nx: NetworkState, q: number, year = s.year): number =>
  (homeOf(s, nx) !== q || q < 0 ? 0 : DUKE.eyes * (nx.open!.deep!.hostage >= year ? DUKE.eyesHostage : 1) * (nx.open!.deep!.claim ? DUKE.eyesClaim : 1))

export const nobleLog = (s: HistoryState, nx: NetworkState, a: number, q: number, b = -1, d = -1): void => { nx.log.push({ year: s.year, kind: NetLog.Noble, polity: q, a, b, d }) }
/** The land is lost: gone with its town, left behind, or taken by the crown. */
export function loseLand(s: HistoryState, nx: NetworkState, how: number): void {
  const x = landed(nx)
  if (x === null) return
  const q = homeOf(s, nx)
  x.lost = s.year
  if (how === NobleLog.Attainted) x.attainted = s.year
  nx.open!.deep!.hostage = -1
  nobleLog(s, nx, how, q)
}
/** How the peers talk about the next great office of realm q, with n of them ours: [less likely, exposure]. */
export const peersTalk = (s: HistoryState, nx: NetworkState, q: number, n: number): [number, number] => { const k = Math.min(4, Math.max(0, n)); return homeOf(s, nx) === q ? [DUKE.talk[k], DUKE.xTalk[k]] : [0, 0] }
/** The chance that the peers of the realm spare the house, when the crown knows. */
export const peersOdds = (nx: NetworkState, q: number): number => Math.min(DUKE.peersBest, Math.min(DUKE.peersMax, DUKE.peers + DUKE.peersOffice * ours(nx, q).filter((x) => x.role < 5).length) + nx.open!.deep!.plea)
/** A tie that will come back as a story of its own, once. */
export const tieBack = (nx: NetworkState, id: number, who: number, due: number): void => { const d = nx.open!.deep!; if (!d.ties.some((x) => x.id === id && x.who === who) && !nx.open!.tales.some((t) => t.id === id && t.who === who && who >= 0)) d.ties.push({ id, who, due }) }
/** The heir at court answers for us (a traced deed, or people taken): nobody of ours marries for a while, and the others see it. */
export function heirHeld(s: HistoryState, nx: NetworkState, q: number): void {
  if (!heirAtCourt(s, nx) || homeOf(s, nx) !== q) return
  const d = nx.open!.deep!
  d.hostage = -1; d.kin = 0; d.kinAt = s.year
  for (const y of ours(nx)) y.loyal = Math.max(0, y.loyal - 0.08)
  nobleLog(s, nx, NobleLog.HeirHeld, q)
}

// ---------- the order's lamp ----------

/** The network is a hidden order whose belief counts (link version 10). */
export const lit = (nx: NetworkState): boolean => nx.open !== null && nx.open.deep !== null && nx.open.origin === NetOrigin.Order
export const lampBy = (nx: NetworkState, dx: number): void => { if (lit(nx)) nx.open!.deep!.lamp = clamp(nx.open!.deep!.lamp + dx, 0, 100) }
/** Where belief settles as things stand. */
export function lampTo(s: HistoryState, nx: NetworkState): number {
  const houses = housesIn(s, nx), realms = new Set(houses.map((v) => realmOf(s, nx.vTown[v])))
  let m = 0
  for (const q of realms) if (livePolity(s.pol, q)) m = Math.max(m, tierMul(s.pol, q))
  const chest = Math.max(0, nx.coin - LAMP.chestFree * (m || 1)) / 10
  return clamp(LAMP.rest - LAMP.office * ours(nx).filter((x) => x.role < 5).length - LAMP.house * Math.max(0, houses.length - 1) - LAMP.realm * Math.max(0, realms.size - 1) - Math.min(LAMP.chestMax, LAMP.chest * chest), 0, 100)
}
/** What belief does to a yes. */
export const lampOdds = (nx: NetworkState): number => (lit(nx) ? LAMP.odds * (nx.open!.deep!.lamp - LAMP.mid) : 0)
/** An order that is believed in may ask one more in a season. */
export const lampMore = (nx: NetworkState): number => (lit(nx) && nx.open!.deep!.lamp >= LAMP.many ? 1 : 0)
/** Doubt is talked about: exposure a year. */
export const lampTalk = (nx: NetworkState): number => (lit(nx) ? LAMP.talk * Math.max(0, LAMP.low - nx.open!.deep!.lamp) : 0)
