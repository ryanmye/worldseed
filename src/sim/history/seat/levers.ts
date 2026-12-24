// seat: lane R2 (throne war levers). The Opening card as a state lever, out of watch.ts courtCards (lane R1 edits that file too).
//
// AI play-test #3 (runs/llmpt3, seed 61343 Tidu from 700): no Opening and no Strike in 25 cards over 700–842. The probe
// (runs/r2/tools/probe-open.ts) found why: until ~785 Tidu's only neighbour by land was its own vassal (bound: no war, no card);
// after it a neighbour much the smaller but holding its border in strength (advantage 0.25–0.5 < SEAT.openAdvState) and another
// under a truce; and the state check ran only in years divisible by 5, so a card shown in the 4 years before (SEAT.minGap) put it
// off another 5 years. Lane R2:
// - checked every year once the cooldown has passed (the gap only delays it a year or two);
// - info 1, "a neighbour is weak": a neighbour we overmatch at the border (advantage >= SEAT.openAdvState);
// - info 100 + advantage x 100, "a claim to press": no such neighbour, but the realm is at peace, fresh (exhaustion below
//   SEAT.claimExh) and has SEAT.claimPop times the people of a neighbour that holds its border at advantage >= SEAT.claimAdv:
//   war is possible but hard, and the card says so (the advantage drives its words: seatFormat.ts). An ally against it may be
//   sought first (Seek an ally), as on a declaration of war.
// Pure reads (no stream, no event): the unseated run is the same.
import { AccessionHow, BondKind, DecisionKind, EventType, OrderKind, PolityOrigin, SeatOptionKey } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { allied, protectorsOf } from '../polity/bonds.ts'
import { WAR } from '../polity/params.ts'
import type { SeatState } from './state.ts'
import { SEAT } from './params.ts'
import { doomed, foesOf, sideStrength } from './foes.ts' // lane W1
import { WAR_HONESTY_V } from '../presets.ts' // lane W1
import { freeTown, marchChance, marchFront } from '../orders/march.ts' // lane W1

/** An order of an option: kind, actor, target (-1 none). */
type O = [number, number, number]
export interface LeverCard { kind: number; subject: number; place: number; options: { key: number; orders: O[] }[]; info?: number }

/** Opening info of a claim to press at border advantage `adv` (seatFormat.ts reads it back: claimAdvOf). */
export const claimInfo = (adv: number): number => 100 + Math.max(0, Math.min(99, Math.round(adv * 100)))
/** The border advantage an Opening info of a claim stood for (-1 when the info is not a claim's). */
export const claimAdvOf = (info: number): number => (info >= 100 && info < 200 ? (info - 100) / 100 : -1)

/**
 * lane R2 (coordinator follow-up; the bots: seed 1's old power, a vassal with a province just gone, struck in 1081 and was lost by
 * 1085): no Opening from the state check while the realm bows to an overlord (vassal or tributary), or within SEAT.openCalm years
 * of a usurpation of its throne or of towns breaking away (a rising that left the realm, a province or colony seceding).
 */
export function unsettled(s: HistoryState, ps: PolityState, p: number): boolean {
  const sub = ps.pSub[p]
  if (sub >= 0 && (ps.bKind[sub] === BondKind.Vassal || ps.bKind[sub] === BondKind.Tribute)) return true
  const R = s.rul, y0 = s.year - SEAT.openCalm
  if (R !== null && p < R.pcap && R.cur[p] >= 0 && R.rHow[R.cur[p]] === AccessionHow.Usurped && R.rAcc[R.cur[p]] > y0) return true
  const ev = s.events
  for (let e = ev.length - 1; e >= 0 && ev[e].year > y0; e--) {
    const x = ev[e]
    if (x.type === EventType.Revolt && x.other === ps.pCapital[p] && x.settlement >= 0 && x.settlement < ps.polity.length && ps.polity[x.settlement] !== p) return true
    if (x.type === EventType.PolityFounded && x.value >= 0 && x.value < ps.pParent.length && ps.pParent[x.value] === p && (ps.pOrigin[x.value] === PolityOrigin.Revolt || ps.pOrigin[x.value] === PolityOrigin.Colonial)) return true
  }
  return false
}

/** q has a protector (its overlord, an ally: the war system's protectorsOf) with more than `mul` times p's people. */
function protectedBy(ps: PolityState, q: number, p: number, mul: number): boolean {
  for (const x of protectorsOf(ps, q)) if (x !== p && ps.pEnded[x] < 0 && ps.pPop[x] > mul * ps.pPop[p]) return true
  return false
}

/**
 * The Opening card as a state lever (lane N3's, every 5 years; lane R2: every year past the cooldown, and the claim to press).
 * `cool` is the kind's cooldown for this seat (watch.ts coolOf); `contacted`, `borderAdvantage`, `allyAgainst` are watch.ts's.
 */
/** The story of the consort (stories/t08.ts): its first figure is the other realm. */
const CONSORT = 8
export function openingCard(
  s: HistoryState, st: SeatState, ps: PolityState, p: number, cool: number,
  contacted: (q: number) => boolean, borderAdvantage: (a: number, b: number) => number, allyAgainst: (q: number) => number, cards: LeverCard[],
): void {
  const year = s.year
  if (year - st.lastKind[DecisionKind.Opening] < cool || ps.pWars[p] >= WAR.maxWars || unsettled(s, ps, p)) return
  let best = -1, ba = 0, claim = -1, ca = 0
  const fresh = ps.pWars[p] === 0 && ps.pExh[p] < SEAT.claimExh
  for (let x = 0; x < ps.relA.length; x++) {
    const a = ps.relA[x], b = ps.relB[x]
    if (a !== p && b !== p) continue
    const q = a === p ? b : a
    if (ps.pEnded[q] >= 0 || ps.relEdges[x].length === 0 || year < ps.relTruce[x] || bound(ps, p, q) || atWar(ps, p, q) || allied(ps, p, q) || !contacted(q)) continue
    // (lane R2, the bots: a target that overmatches us at some front of its own, or whose protector, its overlord or an ally,
    // is larger than we are, is no opening: seed 61343's Tidu struck a "claim" and lost its capital the same year; seed 1's
    // old power struck a "weak" neighbour and was gone the next)
    if (s.bind !== null && st.stories?.runs.some((r) => r.id === CONSORT && r.end < 0 && r.data[0] === q)) continue // (merge v7, link version 7: not the realm whose child has just married into our house, while that story runs)
    const adv = borderAdvantage(p, q), rev = borderAdvantage(q, p)
    if (s.seatRules >= WAR_HONESTY_V) {
      // (lane W1: armies, not people, and everyone likely to come: the old test let seed 1234's Slozios through (0.7 of our people,
      // 1.5 of our army). A war likely to end us is not offered; a neighbour is weak only when it and its friends are together
      // weaker than we are, as we believe and in truth; one we overmatch at the border but whose side is the stronger, and one that
      // holds its border, is a claim to press at a risk the card tells)
      const foes = foesOf(s, ps, p, q, contacted)
      if (doomed(foes)) continue
      const weak = adv >= SEAT.openAdvState && rev < SEAT.openRevWeak && sideStrength(foes, (f) => f.strength) < SEAT.openSide && sideStrength(foes, (f) => f.mass) < SEAT.openSide
      if (weak) { if (adv > ba) { ba = adv; best = q } continue }
      if (fresh && adv >= SEAT.claimAdv && (adv >= SEAT.openAdvState || ps.pPop[p] >= SEAT.claimPop * ps.pPop[q]) && rev < SEAT.openRevWeak && adv > ca) { ca = adv; claim = q }
      continue
    }
    if (adv >= SEAT.openAdvState) { if (rev < SEAT.openRevWeak && !protectedBy(ps, q, p, SEAT.openGuard) && adv > ba) { ba = adv; best = q } continue }
    if (rev >= SEAT.openRev || protectedBy(ps, q, p, 1)) continue
    // (a claim: the smaller realm that holds its border; the best-held border least, the weakest-held first)
    if (fresh && adv >= SEAT.claimAdv && ps.pPop[p] >= SEAT.claimPop * ps.pPop[q] && adv > ca) { ca = adv; claim = q }
  }
  const R = s.rul
  if (best >= 0) {
    cards.push({ kind: DecisionKind.Opening, subject: best, place: ps.pCapital[best], info: 1, options: [
      { key: SeatOptionKey.Strike, orders: [[OrderKind.War, p, best]] },
      { key: SeatOptionKey.StayOut, orders: [] },
      ...(R !== null ? [{ key: SeatOptionKey.OfferMatch, orders: [[OrderKind.Marry, p, best] as O] }] : []),
    ] })
    return
  }
  if (claim < 0) return
  const r = allyAgainst(claim)
  cards.push({ kind: DecisionKind.Opening, subject: claim, place: ps.pCapital[claim], info: claimInfo(ca), options: [
    { key: SeatOptionKey.Strike, orders: [[OrderKind.War, p, claim]] },
    ...(r >= 0 ? [{ key: SeatOptionKey.SeekAlly, orders: [[OrderKind.Ally, p, r] as O] }] : []),
    { key: SeatOptionKey.StayOut, orders: [] },
  ] })
}

/**
 * lane W1: a free town on the border (link version 4; orders/march.ts): when no neighbour gave an Opening this year, the realm is at
 * peace, fresh and settled, `coolOpen` years have passed since the last Opening and `cool` since the last such card: the known free town of SEAT.marchPop
 * people or more that the levies would most profit from marching on (its people times the chance), at a power ratio of at least
 * SEAT.marchAdv. A realm that borders no other realm (seed 61343's Tidu, for centuries) had no lever of war at all.
 */
export function freeTownCard(s: HistoryState, st: SeatState, ps: PolityState, p: number, coolOpen: number, cool: number, known: (v: number) => boolean, cards: LeverCard[]): void {
  if (s.seatRules < WAR_HONESTY_V || s.year - st.lastKind[DecisionKind.Opening] < coolOpen || s.year - st.lastKind[DecisionKind.FreeTown] < cool || cards.some((c) => c.kind === DecisionKind.Opening) || ps.pWars[p] > 0 || ps.pExh[p] >= SEAT.claimExh || unsettled(s, ps, p)) return
  let best = -1, bw = 0
  const seen = new Set<number>()
  for (const u of s.living) {
    const nb = u < ps.polity.length && ps.polity[u] === p ? ps.gNb[u] : null
    if (!nb) continue
    for (const v of nb) {
      if (seen.has(v)) continue
      seen.add(v)
      if (!freeTown(s, ps, v) || s.pop[v] < SEAT.marchPop || !known(v)) continue
      const [r] = marchFront(s, ps, p, v)
      const w = marchChance(r) * s.pop[v]
      if (r >= SEAT.marchAdv && w > bw) { bw = w; best = v }
    }
  }
  if (best < 0) return
  cards.push({ kind: DecisionKind.FreeTown, subject: best, place: best, options: [
    { key: SeatOptionKey.MarchOn, orders: [[OrderKind.March, p, best]] },
    { key: SeatOptionKey.StayOut, orders: [] },
  ] })
}
