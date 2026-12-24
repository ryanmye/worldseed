// lane R1 (play-test #3, THRONE: "big losses without a card"): the throne's hidden drama onto cards. Pure reads, as the rest of
// the watcher (watch.ts): it draws nothing and pushes no event. Each card's options are existing orders through the seat path.
//
//   Overlord info 2 / 3   the realm bowed this year as a vassal / became a tributary (urgent: Tidu's 840 bow came 2 years after
//                         its last card and was dropped by the gap): Pay (bow), Defy, Defy with a named ally.
//   Overlord info 4 / 5 / 6  the plain reminder, truthful: a vassal whose overlord stands far the stronger at our capital (4) or
//                         does not (5); a tributary (6). No more "the overlord is far" beside "at our very gates".
//   Overlord info 7       absorption looms by the chiefdom test (looming.ts: a realm of fewer than POLITY.absorbMembers towns
//                         whose capital would submit to a neighbour of 3x its people; Tidu was swallowed 10 years into its
//                         vassalage). Against the overlord: Keep paying / Defy / Defy with an ally; against another neighbour:
//                         Strike (no realm is taken whole while at war), Fortify the capital, Seek an ally, Endure.
//   Crisis info 2000 + c  the throne seized by a usurper when the old reign ended by cause c that the coup card does not cover
//                         (a death, the plague): Tidar III of the same house seized it over the heir in 842.
//   Revolt info 3         "Provinces rise": a province seceded as a realm of its own, or towns broke away in numbers, or a
//                         town broke away while the Revolt card is cooling down (40 years): urgent, every SEAT.riseCool years.
import { AccessionHow, BondKind, EventType, OrderKind, PolityOrigin, ReignEnd, SeatOptionKey } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, projAt } from '../polity/state.ts'
import { distAcross, overlordOf } from '../polity/bonds.ts'
import { unionBond } from '../rulers/marriage.ts'
import type { SeatState } from './state.ts'
import { SEAT } from './params.ts'
import { absorbThreat } from './looming.ts'
import { DecisionKind } from '../../../contract.ts'
import { allyAgainst, contacted, marchOption, type Card, type O, type Option } from './watch.ts'

const K = SeatOptionKey, OK = OrderKind

/** Overlord info values (seat decisions' info; the UI reads them: ui/seat/throne/hiddenText.ts). */
export const OVERLORD_INFO = { Looming: 1, BowedVassal: 2, BowedTribute: 3, VassalNear: 4, VassalFar: 5, Tributary: 6, Absorb: 7 } as const
/** Revolt info: 3, provinces rise (lane R1); Crisis info: SEIZED + the old reign's ReignEnd cause. */
export const RISE_INFO = 3
export const SEIZED = 2000

/** Defy, and Defy with an ally against the overlord o when one is found (allyAgainst). */
function defyOptions(s: HistoryState, ps: PolityState, k: number, p: number, o: number): Option[] {
  const r = allyAgainst(s, ps, k, p, o)
  return [
    { key: K.Defy, orders: [[OK.Defy, p, o]] },
    ...(r >= 0 ? [{ key: K.DefyWithAlly, orders: [[OK.Defy, p, o], [OK.Ally, p, r]] as O[] }] : []),
  ]
}

/** The realm bowed to o this year (BecameVassal, extra 0): a vassal (info 2) or a tributary (info 3). */
export function bowCard(s: HistoryState, ps: PolityState, k: number, p: number, o: number): Card {
  const sub = ps.pSub[p]
  const tribute = sub >= 0 && ps.bKind[sub] === BondKind.Tribute
  return { kind: DecisionKind.Overlord, subject: o, place: ps.pCapital[o], info: tribute ? OVERLORD_INFO.BowedTribute : OVERLORD_INFO.BowedVassal, options: [
    { key: K.Pay, orders: [] },
    ...defyOptions(s, ps, k, p, o),
  ] }
}

/** The plain Overlord reminder's detail: a tributary (6), or a vassal whose overlord projects at least its mass at its capital (4) or not (5). */
export function plainOverlordInfo(s: HistoryState, ps: PolityState, p: number, o: number): number {
  const sub = ps.pSub[p]
  if (sub >= 0 && ps.bKind[sub] === BondKind.Tribute) return OVERLORD_INFO.Tributary
  const d = distAcross(s, ps, o, p)
  return d < FAR && projAt(ps, o, d) >= ps.pMass[p] ? OVERLORD_INFO.VassalNear : OVERLORD_INFO.VassalFar
}

/**
 * The throne seized (ReignEnded of the realm's ruler x.value by `cause`, the reign now one that began this year by usurpation)
 * when the coup card (watch.ts: Deposed or Overthrown, by a new house) does not cover it: Placate, Purge, Endure.
 */
export function seizedCard(s: HistoryState, p: number, cap: number, old: number, cause: number): Card | null {
  const R = s.rul
  if (R === null || p >= R.pcap) return null
  const r = R.cur[p]
  if (r < 0 || r === old || R.rHow[r] !== AccessionHow.Usurped || R.rAcc[r] !== s.year || cause === ReignEnd.Battle) return null
  const coup = (cause === ReignEnd.Deposed || cause === ReignEnd.Overthrown) // (the coup card's own case)
  if (coup) return null
  return { kind: DecisionKind.Crisis, subject: p, place: cap, info: SEIZED + cause, options: [
    { key: K.Placate, orders: [[OK.Placate, p, -1]] },
    { key: K.Purge, orders: [[OK.Purge, p, -1]] },
    { key: K.Endure, orders: [] },
  ] }
}

/**
 * Provinces rise (Revolt info 3): the year's risings that took towns out of the realm (a Revolt with no RevoltCrushed after it, the
 * town no longer ours) and the provinces that seceded as realms of their own (PolityFounded whose parent is p). A card when a
 * province seceded, or two towns or more broke away, or one did while the Revolt card is cooling down (watch.ts tells a lone
 * breakaway off the cooldown, info 2): it then replaces the year's info 2 card. Subject: the new realm's capital, or the largest
 * town lost.
 */
export function risingCard(s: HistoryState, st: SeatState, ps: PolityState, p: number, k: number, cap: number, from: number, cards: Card[]): void {
  if (cap < 0) return
  const ev = s.events
  let gone = 0, seceded = -1, big = -1
  for (let e = from; e < ev.length; e++) {
    const x = ev[e]
    if (x.type === EventType.Revolt && x.other === cap && x.settlement >= 0 && x.settlement < ps.polity.length) {
      const crushed = e + 1 < ev.length && ev[e + 1].type === EventType.RevoltCrushed && ev[e + 1].settlement === x.settlement
      if (crushed || ps.polity[x.settlement] === p) continue
      gone++
      if (big < 0 || s.pop[x.settlement] > s.pop[big]) big = x.settlement
    } else if (x.type === EventType.PolityFounded && x.value >= 0 && x.value < ps.pParent.length && ps.pParent[x.value] === p && ps.pEnded[x.value] < 0 && (ps.pOrigin[x.value] === PolityOrigin.Revolt || ps.pOrigin[x.value] === PolityOrigin.Colonial)) { // (not a civil war's pretender, nor an heir's share)
      if (seceded < 0 || ps.pPop[x.value] > ps.pPop[seceded]) seceded = x.value
    }
  }
  const cooling = s.year - st.lastKind[DecisionKind.Revolt] < SEAT.cool[DecisionKind.Revolt]
  if (seceded < 0 && !(gone >= 2 || (gone >= 1 && cooling))) return
  const subj = seceded >= 0 ? ps.pCapital[seceded] : big
  if (subj < 0) return
  for (let i = cards.length - 1; i >= 0; i--) if (cards[i].kind === DecisionKind.Revolt) cards.splice(i, 1) // (one rising card a year: this one)
  // (strike at the new realm, or at the realm the largest town went over to)
  const now = seceded >= 0 ? seceded : ps.polity[big]
  cards.push({ kind: DecisionKind.Revolt, subject: subj, place: subj, info: RISE_INFO, options: [
    { key: K.Placate, orders: [[OK.Placate, p, -1]] },
    ...(now >= 0 && now !== p && ps.pEnded[now] < 0 && contacted(s, ps, k, now) ? [{ key: K.Strike, orders: [[OK.War, p, now] as O] }] : marchOption(s, ps, p, subj)), // (lane W1: or a march, when it governs itself)
    { key: K.Fortify, orders: [[OK.Fortify, cap, -1]] },
    { key: K.Ignore, orders: [] },
  ] })
}

/**
 * Absorption looms by the chiefdom test (Overlord info 7): looming.ts absorbThreat within SEAT.absorbSoon of passing. Against the
 * overlord: Keep paying (the end), Defy, Defy with an ally; against another neighbour q: Strike (war: the test is not run while at
 * war), Fortify the capital, Seek an ally against q, Endure. The bond-age warning (info 1) stays watch.ts's.
 */
export function absorbCard(s: HistoryState, ps: PolityState, p: number, k: number, cap: number, cards: Card[]): void {
  const t = absorbThreat(s, ps, p, SEAT.absorbSoon, 0)
  if (t === null || !t.chiefdom || cap < 0) return
  const q = t.q
  if (!contacted(s, ps, k, q)) return
  const sub = ps.pSub[p]
  if (sub >= 0 && s.rul !== null && unionBond(s.rul, sub)) return // (a personal union is its own story)
  if (overlordOf(ps, p) === q) {
    cards.push({ kind: DecisionKind.Overlord, subject: q, place: ps.pCapital[q], info: OVERLORD_INFO.Absorb, options: [
      { key: K.KeepPaying, orders: [] },
      ...defyOptions(s, ps, k, p, q),
    ] })
    return
  }
  const r = allyAgainst(s, ps, k, p, q)
  cards.push({ kind: DecisionKind.Overlord, subject: q, place: ps.pCapital[q], info: OVERLORD_INFO.Absorb, options: [
    { key: K.Strike, orders: [[OK.War, p, q]] },
    { key: K.Fortify, orders: [[OK.Fortify, cap, -1]] },
    ...(r >= 0 ? [{ key: K.SeekAlly, orders: [[OK.Ally, p, r] as O] }] : []),
    { key: K.Endure, orders: [] },
  ] })
}

/** lane R1: the cooldown of a variant (watch.ts coolOf), or -1 for the kind's own. */
export function hiddenCool(kind: number, info: number): number {
  if (kind === DecisionKind.Overlord && (info === OVERLORD_INFO.BowedVassal || info === OVERLORD_INFO.BowedTribute)) return 0
  if (kind === DecisionKind.Overlord && info === OVERLORD_INFO.Absorb) return SEAT.absorbSoonEvery
  if (kind === DecisionKind.Revolt && info === RISE_INFO) return SEAT.riseCool
  return -1
}

/** lane R1: the variants that come whatever the gap since the last card. */
export function hiddenUrgent(kind: number, info: number): boolean {
  if (kind === DecisionKind.Overlord) return info === OVERLORD_INFO.Looming || info === OVERLORD_INFO.BowedVassal || info === OVERLORD_INFO.BowedTribute || info === OVERLORD_INFO.Absorb
  return kind === DecisionKind.Revolt && (info === RISE_INFO || info === 2) // (a town broken away, lane N3d's info 2, too: the bots found most lone breakaways dropped by the gap)
}
