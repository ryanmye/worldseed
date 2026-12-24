// network (lane sn0): the people of the network and the officials it could buy. One of the world's record where there is one (the realm's best
// general as marshal, a kinsman of the ruler as chancellor, the heir of a house driven out as an informer), else made up once, by hashing (no draw)
// and kept for good. Each wants something and is weak somewhere, which moves their price, their consent, how they bear a hunt and what they
// do to us; the player reads both from an informer's word. History.seat.network.people.
import { NetMood, NetOffice, NetWantKind as Want, NetWeakKind as Weak, type NetPerson } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { mix32 } from '../../rng.ts'
import { RULERS } from '../rulers/params.ts'
import { pickHeir } from '../rulers/hazards.ts'
import { NET } from './params.ts'
import type { NetworkState } from './state.ts'

/** The role of an informer (the offices are 0..4). */
export const EAR = 5
const h01 = (s: HistoryState, a: number, b: number): number => mix32(mix32(s.world.seed ^ Math.imul(a + 1, 0x9e3779b1)) ^ Math.imul(b + 7, 0x85ebca6b)) / 4294967296

function make(s: HistoryState, nx: NetworkState, q: number, role: number): number {
  const id = nx.people.length, R = s.rul, H = RULERS.heirs
  const u = (k: number): number => h01(s, id * 16 + k, q * 8 + role)
  let born = s.year - 26 - Math.floor(u(0) * 22), female = u(1) < 0.3, source = 0, ref = -1
  let want = Math.floor(u(2) * 5), weak = Math.floor(u(3) * 6)
  const used = (src: number, r: number, b: number): boolean => nx.people.some((x) => x.source === src && x.ref === r && x.born === b)
  if (role === NetOffice.Marshal && s.bat !== null) {
    const bs = s.bat
    let c = -1
    for (let i = 0; i < bs.cPolity.length; i++) if (bs.cPolity[i] === q && bs.cReign[i] < 0 && bs.cFate[i] === 0 && s.year - bs.cBorn[i] < 62 && !used(1, i, bs.cBorn[i]) && (c < 0 || bs.cWins[i] > bs.cWins[c])) c = i
    if (c >= 0) { source = 1; ref = c; born = bs.cBorn[c]; female = bs.cFemale[c] === 1 }
  } else if (role === NetOffice.Chancellor && R !== null && q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] >= 0 && u(4) < 0.6) {
    const law = s.pol!.pPeople[q], first = pickHeir(R, q, R.law[law], R.cognatic[law] === 1, s.year), house = R.rDyn[R.cur[q]]
    for (let k = 0; k < R.hN[q]; k++) {
      const i = q * H + k
      if (k === first || R.hDeath[i] <= s.year || s.year - R.hBorn[i] < 25 || used(2, house, R.hBorn[i])) continue
      source = 2; ref = house; born = R.hBorn[i]; female = R.hFemale[i] === 1; want = u(5) < 0.5 ? Want.Rank : Want.Grudge
      break
    }
  } else if (role === EAR) {
    // (the heir of a house driven from this throne, living on at its edge)
    for (const x of s.rul?.claims.rows ?? []) if (x.polity === q && x.spent === 0 && x.death > s.year && s.year - x.born >= 16 && !used(3, x.house, x.born)) { source = 3; ref = x.house; born = x.born; female = x.female === 1; want = Want.Grudge; break }
  }
  nx.people.push({ id, polity: q, role, born, female, source, ref, want, weak, loyal: NET.loyalty[want], from: -1, to: -1, end: -1, mood: NetMood.Calm, moodAt: s.year, saved: -1, known: s.year, refused: -1 })
  nx.until.push(s.year + 8 + Math.floor(u(6) * 16))
  return id
}

/** Who holds an office of q now (made up or looked up when first asked for). */
export const holderOf = (nx: NetworkState, q: number, office: number): number => nx.holder[q * 5 + office] ?? -1
/** Everyone in office in q has a name (called for the realms we are in, at the year's end). */
export function fillOffices(s: HistoryState, nx: NetworkState, q: number): void {
  for (let o = 0; o < 5; o++) if (holderOf(nx, q, o) < 0) nx.holder[q * 5 + o] = make(s, nx, q, o)
}
/** lane z3: someone who came to the door: nobody at court, not ours (yet). */
export const STRANGER = 6
export const makeStranger = (s: HistoryState, nx: NetworkState, q: number): number => make(s, nx, q, STRANGER)
export const makeInformer = (s: HistoryState, nx: NetworkState, q: number): number => make(s, nx, q, EAR)
/** Our own candidate for an empty chair. */
export function placeOwn(s: HistoryState, nx: NetworkState, q: number, office: number): number {
  const id = make(s, nx, q, office)
  nx.holder[q * 5 + office] = id
  return id
}

/** A person of the world's record is gone from it: slain or retired (a general), dead or on the throne (a kinsman, an exile). 0 no, 1 gone, 2 crowned. */
export function goneFromRecord(s: HistoryState, x: NetPerson): number {
  if (x.source === 1) { const f = s.bat?.cFate[x.ref] ?? 0; return f === 0 && s.year - x.born < 78 ? 0 : 1 }
  const R = s.rul
  if (x.source === 2 && R !== null && x.polity < R.pcap) {
    const r = R.cur[x.polity]
    if (r >= 0 && R.rBorn[r] === x.born && R.rDyn[r] === x.ref) return 2
    for (let k = 0; k < R.hN[x.polity]; k++) { const i = x.polity * RULERS.heirs + k; if (R.hBorn[i] === x.born) return R.hDeath[i] <= s.year ? 1 : 0 }
    return 1
  }
  if (x.source === 3) { const e = (s.rul?.claims.rows ?? []).find((c) => c.house === x.ref && c.born === x.born && c.polity === x.polity); return e && (e.spent !== 0 || e.death <= s.year) ? 1 : 0 }
  return s.year - x.born > 76 + (x.id % 9) ? 1 : 0
}

/** Those of ours in realm q (-2: anywhere), in the network's pay. */
export const ours = (nx: NetworkState, q = -2): NetPerson[] => nx.people.filter((x) => x.from >= 0 && x.to < 0 && (q === -2 || x.polity === q))
/** They serve us now (not taken, not away). */
export const serves = (x: NetPerson): boolean => x.mood !== NetMood.Taken && x.mood !== NetMood.Away

/** They refused us not long ago: the door is shut. */
export const doorShut = (x: NetPerson, year: number): boolean => x.refused >= 0 && year - x.refused < NET.doorYears
/** What a person's nature does to their price, their yearly pay and their consent. */
export function priceMul(x: NetPerson): number {
  return (x.weak === Weak.Debts ? 0.85 : 1) * (x.want === Want.Coin ? 1.2 : x.want === Want.Grudge ? 0.8 : 1)
}
export const payMul = (x: NetPerson): number => (x.want === Want.Coin ? 1.3 : x.want === Want.Grudge || x.want === Want.Quiet ? 0.85 : 1)
export function consentAdd(x: NetPerson, offices: number, stage: number): number {
  let a = x.want === Want.Grudge ? 0.14 : x.want === Want.Rank ? 0.04 * offices : x.want === Want.Coin ? 0.06 : x.want === Want.Quiet ? -0.2 : -0.06 * stage
  if (x.weak === Weak.None) a -= 0.08
  if (x.weak === Weak.Nerves) a -= 0.05 * stage
  if (x.source === 1) a -= 0.06
  return a
}
/** The chance someone taken says what they know when nobody answers for them. */
export const talks = (x: NetPerson): number => {
  const p = 0.95 - 0.6 * x.loyal + (x.weak === Weak.Nerves ? 0.15 : x.weak === Weak.Talk ? 0.1 : x.weak === Weak.None ? -0.3 : 0)
  return p < 0.1 ? 0.1 : p > 0.95 ? 0.95 : p
}
