// seat: the watcher (seat-mode §3.5). After seatYear, it scans the year's events and a few state conditions for the seat's
// polity p and people k and records decisions (rows of History.seat.decisions), each with 2-4 options whose orders act from
// the next year. Pure reads of HistoryState: it draws nothing (no stream is touched) and pushes no event, so the run is the
// same with it or without it; the orders a player picks are what changes history.
//
// Rules:
// - Fog: a polity it names must be of a people k has met (contact >= 0); a place must be known to k.
// - Only what a court could know: events, sizes, borders, walls, faiths, ages; never a pre-drawn value (rDeath, R.kill, the
//   length of a crisis). The test greps this file for those names.
// - Options pass the orders' own check at give (orders/system.ts orderCheck); a card left with fewer than 2 options is dropped.
//   The option with no orders is the court's own course ("let the court decide"); a Choice order records every pick.
// - Cadence: at most SEAT.maxCards a year (PRIORITY), none within SEAT.minGap years of the last unless urgent, a cooldown
//   per kind (SEAT.cool), Plague once per epidemic, nothing in the seat's first year.
//
// v1 (seat step 6) offers the kinds whose orders exist: WarOnUs (Peace), Opening (War), Plague (Quarantine, Seat), Faith,
// Revolt (Fortify), Frontier (Settle, Explore), Crop, Idea. Seat steps 8-9 add the court kinds: Heir (Designate), Crisis and
// General (Placate, Purge), Match and Opening's match (Marry), AllianceMade (Repudiate), AllianceSought and WarOnUs's ally (Ally),
// Overlord (Defy), WarOnUs's tribute (Submit); step 13 the dependent ones: Credit (finance: Borrow, Levy, Repudiate of the
// debts) and Betrayal (oaths: Betray). Charter waits for city-states.
// Surfacing (EVALUATION §4 Lane 1) adds the merged systems' cards, each from an event of the year and with existing orders
// only (mergedCards): Default and WarChest (finance), Battle (battles), Bluff and Intelligence (beliefs), Disaster, AllyCalls
// and Betrayed (oaths), Commune (city-states), ColdWar, Houses (families); a renowned general of the realm brings General.
// Lane N3c adds Patronage (a full treasury at peace, or a war won: Commission a great work, or Retrench).
import { ReckonWhy, RivalKind } from '../../../contract.ts' // lane Z2; lane words10
import { AccessionHow, BondKind, CommanderFate, DECISION_KIND_COUNT, DecisionKind, EventType, FaithKind, OrderKind, OrderReason, ReignEnd, SeatKind, SeatOptionKey, WarOutcome } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, projAt } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { relIdx } from '../polity/relations.ts'
import { bound } from '../polity/policy.ts'
import { WAR } from '../polity/params.ts'
import { ORDERS } from '../orders/params.ts'
import { orderCheck } from '../orders/system.ts'
import { allyWar } from '../orders/seatOrders.ts'
import { allied, distAcross, overlordOf } from '../polity/bonds.ts'
import { relationOf } from '../polity/relations.ts'
import { ALLIANCE, VASSAL } from '../polity/params.ts'
import { MARRIAGE, RULERS } from '../rulers/params.ts'
import { tied, unionBond } from '../rulers/marriage.ts'
import { contestChance, eligibleHeirs, overthrowHazard, pickHeir } from '../rulers/hazards.ts'
import { finNeed } from '../finance/hooks.ts'
import { figureheadOf } from '../rulers/deference.ts'
import { polityFaith } from '../religion/system.ts'
import { armyOf } from './aims.ts' // lane v11
import { chordCells } from '../orders/hooks.ts'
import type { SeatState } from './state.ts'
import { DIVISIVE, OPTION_RISK, PRIORITY, SEAT, URGENT } from './params.ts'
import { AmbitionKind } from '../../../contract.ts'
import { RULERS as RP } from '../rulers/params.ts'
import { HUD_N, hudRow } from './hud.ts'
import { freeTownCard, openingCard } from './levers.ts' // lane R2, lane W1
import { freeTown, marchChance, marchFront } from '../orders/march.ts' // lane W1
import { OVERLORD_INFO, absorbCard, bowCard, hiddenCool, hiddenUrgent, plainOverlordInfo, risingCard, seizedCard } from './hiddenDrama.ts' // lane R1
import { commissionAfford, commissionOf, commissionPick, commissionTown, waitingCommission, askYear } from '../orders/commission.ts' // lane N3c
import { holdWhy, marchWhy, warWhy } from './warWhy.ts' // lane words10
import { blended, outlookOf, type Way } from './reckon.ts' // lane v10b
import { STEER } from './steerParams.ts' // lane v10b
import type { Outlook } from '../../../contract.ts' // lane v10b
import { FoeRole, gateFalls, warOdds, warOddsOnUs, doomed, foesOf, gateDanger, spread, type Foe } from './foes.ts' // lane W1
import { callChance, callableAlly } from '../orders/allyCall.ts' // lane W1
import { AIMS_V, QUIET_V, RIVAL_V, WAR_HONESTY_V } from '../presets.ts' // lane W1, lane Y2, lane v8a
import { rivalCard, rivalShown } from './rival.ts' // lane Y2
import { ambitionCard } from './goals.ts' // lane Y2
import { due, steerCard, steerCourt, steerShown } from './steer.ts' // lane Z1, lane v8a
import { strikeBlocked } from '../orders/strike.ts' // lane Y2
import { recallCandidate } from '../battles/recall.ts' // lane R5
import { answerChance, weighCards } from './choices6.ts' // lane Y3
import { CHOICES_V } from './bargainParams.ts' // lane Y3
import { QUIET, idleLately, peaceShown, quietCard, quietShown } from './quiet.ts' // lane v8a, lane v11
import { peaceCard, peaceSeen } from './peace.ts' // lane v11
import { bindCourt, bindShown, heirWorth, reckonCard } from './bind.ts' // lane Z2
import { BIND } from './bindParams.ts' // lane Z2
import { storyPass, storyShown, type StoryAsk } from './stories/director.ts' // lane ts0: throne stories
import { STORY_DIVISIVE, STORY_RISK, isStoryKind, yieldsToStory } from './stories/params.ts' // lane ts0
import { networkWatch } from '../network/watch.ts' // lane sn0
/** lane N3c: the masons' ask (Patronage, info >= 16) comes whatever the gap, cooldown or deference: unanswered, the work stops. */
const masons = (c: { kind: number; info?: number }): boolean => c.kind === DecisionKind.Patronage && (c.info ?? -1) >= 16

/** An order of an option: kind, actor, target (-1 none). */
export type O = [number, number, number]
export interface Option { key: number; orders: O[] }
/** info: a kind's detail (lane N3: SeatState.dInfo). */
export interface Card { kind: number; subject: number; place: number; options: Option[]; info?: number; /** lane ts0: a throne story's card. */ story?: StoryAsk }

const RANK = new Int32Array(DECISION_KIND_COUNT).fill(99)
PRIORITY.forEach((k, i) => { RANK[k] = i })
/** lane R1: a card's place in the year's order: its kind's, but the absorption warning (Overlord info 7) after the rising that shrank the realm. */
const rankOf = (c: Card): number => (c.kind === DecisionKind.Ambition ? -2 : c.kind === DecisionKind.Tidings ? RANK[DecisionKind.Crisis] + 0.2 : c.kind === DecisionKind.Rival ? RANK[DecisionKind.Crisis] + 0.5 : c.kind === DecisionKind.WarTurn ? RANK[DecisionKind.Crisis] + 0.3 : c.kind === DecisionKind.Reckoning ? (c.info === ReckonWhy.League ? RANK[DecisionKind.Crisis] + 0.1 : c.info === ReckonWhy.Full ? 90 : RANK[DecisionKind.Crisis] + 0.6) : c.story ? (c.story.card.replaces?.length ? RANK[c.story.card.replaces[0]] : RANK[DecisionKind.Overlord] + 0.5) : c.kind === DecisionKind.Overlord && c.info === 7 ? RANK[DecisionKind.Revolt] + 0.5 : RANK[c.kind])

/** The options among `opts` whose orders all pass the check now (a court option, with none, always does). */
function feasible(s: HistoryState, opts: Option[]): Option[] {
  // (lane Y2, link version 6: nor is a war offered that could not be declared: a truce, a bond, no border, a hopeless one)
  const no = (k: number, a: number, t: number) => k === OrderKind.War && s.seatRules >= RIVAL_V && s.pol !== null && strikeBlocked(s, s.pol, a, t) !== OrderReason.None
  return opts.filter((o) => o.orders.every(([k, a, t]) => orderCheck(s, k, a, t) === OrderReason.None && !no(k, a, t)))
}

/** The people of polity q (its capital's), -1. */
function peopleOfPolity(s: HistoryState, ps: PolityState, q: number): number {
  const c = q >= 0 && q < ps.pcap ? ps.pCapital[q] : -1
  return c >= 0 ? s.people[c] : -1
}

/** Polity q is of a people k has met (or k's own). */
export function contacted(s: HistoryState, ps: PolityState, k: number, q: number): boolean {
  const pq = peopleOfPolity(s, ps, q)
  return pq >= 0 && (pq === k || s.know.contact[k * s.know.P + pq] >= 0)
}

/** Settlement id is known to people k (its cell). */
function knownTown(s: HistoryState, k: number, id: number): boolean {
  return id >= 0 && id < s.count && s.know.known[k * s.terrain.cellCount + s.cell[id]] >= 0
}

const memberOf = (ps: PolityState, id: number, p: number): boolean => id >= 0 && id < ps.polity.length && ps.polity[id] === p

/** p's best advantage at the border over q: its projected power at its best front over q's there (as war.ts weighs a declaration). */
export function borderAdvantage(ps: PolityState, p: number, q: number): number {
  const r = relIdx(ps, p, q)
  if (r < 0) return 0
  const edges = ps.relEdges[r]
  let best = 0
  for (let e = 0; e < edges.length; e += 3) {
    const a = edges[e], b = edges[e + 1], c = edges[e + 2]
    const u = ps.polity[a] === p ? a : b, v = u === a ? b : a
    if (ps.polity[u] !== p || ps.polity[v] !== q) continue
    const x = projAt(ps, p, ps.dist[u] + c) / (projAt(ps, q, ps.dist[v]) + 1e-9)
    if (x > best) best = x
  }
  return best
}

/** lane W1: on a breakaway's card, the march on the town when it governs itself and the levies have some chance (link version 4; [] otherwise): it had no warlike answer. */
export function marchOption(s: HistoryState, ps: PolityState, p: number, v: number): Option[] {
  return s.seatRules >= WAR_HONESTY_V && freeTown(s, ps, v) && marchFront(s, ps, p, v)[0] >= SEAT.marchMin ? [{ key: SeatOptionKey.MarchOn, orders: [[OrderKind.March, p, v]] }] : []
}

/** The year's cards (before cadence), from the year's events and the state. */
function candidates(s: HistoryState, st: SeatState, from: number, cards: Card[]): void {
  const ps = s.pol
  const p = st.polity, k = st.people
  if (k < 0) return
  const ev = s.events
  const E = ev.length
  const cap = ps !== null && p >= 0 ? ps.pCapital[p] : -1
  for (let e = from; e < E; e++) {
    const x = ev[e]
    switch (x.type) {
      case EventType.WarDeclared: {
        if (ps === null || p < 0 || ps.wDef[x.value] !== p) break
        const q = ps.wAtt[x.value]
        if (!contacted(s, ps, k, q)) break
        const opts: Option[] = [
          { key: SeatOptionKey.FightOn, orders: [] },
          { key: SeatOptionKey.SuePeace, orders: [[OrderKind.Peace, p, q]] },
          { key: SeatOptionKey.OfferTribute, orders: [[OrderKind.Submit, p, q]] },
        ]
        // (lane W1: a realm that borders the enemy and would come, asked now: orders/allyCall.ts; older links: a sworn rival of the enemy)
        const r = s.seatRules >= WAR_HONESTY_V ? callableAlly(s, ps, p, q, (x) => contacted(s, ps, k, x))[0] : allyAgainst(s, ps, k, p, q)
        if (r >= 0) opts.push({ key: SeatOptionKey.SeekAlly, orders: [[OrderKind.Ally, p, r]] })
        cards.push({ kind: DecisionKind.WarOnUs, subject: q, place: cap, options: opts })
        break
      }
      case EventType.SuccessionCrisis: case EventType.CivilWar: case EventType.Regency: {
        if (ps === null || p < 0) break
        const q = x.type === EventType.SuccessionCrisis ? x.value : x.type === EventType.CivilWar ? (x.other >= 0 && x.other < ps.polity.length ? ps.polity[x.other] : -1) : (x.settlement >= 0 && x.settlement < ps.polity.length ? ps.polity[x.settlement] : -1)
        if (q === p && x.type !== EventType.CivilWar) {
          // Crisis: a succession crisis or a regency at home
          cards.push({ kind: DecisionKind.Crisis, subject: p, place: cap, info: x.type, options: [
            { key: SeatOptionKey.Placate, orders: [[OrderKind.Placate, p, -1]] },
            { key: SeatOptionKey.Endure, orders: [] },
            ...(figureheadOf(s, p) ? [{ key: SeatOptionKey.Reclaim, orders: [] as O[] }] : []), // (rulers: deference: take the power back, at a risk)
          ] })
          break
        }
        if (q < 0 || q === p || ps.pEnded[q] >= 0 || !contacted(s, ps, k, q)) break
        const r = relIdx(ps, p, q)
        if (r < 0 || ps.relEdges[r].length === 0 || s.year < ps.relTruce[r] || bound(ps, p, q) || atWar(ps, p, q) || ps.pWars[p] >= WAR.maxWars) break
        if (borderAdvantage(ps, p, q) < SEAT.openAdv) break
        if (s.seatRules >= WAR_HONESTY_V && doomed(foesOf(s, ps, p, q, (x) => contacted(s, ps, k, x)))) break // (lane W1: a neighbour in turmoil whose protectors would end us is no opening)
        cards.push({ kind: DecisionKind.Opening, subject: q, place: ps.pCapital[q], options: [
          { key: SeatOptionKey.Strike, orders: [[OrderKind.War, p, q]] },
          { key: SeatOptionKey.StayOut, orders: [] },
          ...(s.rul !== null ? [{ key: SeatOptionKey.OfferMatch, orders: [[OrderKind.Marry, p, q] as O] }] : []),
        ] })
        break
      }
      case EventType.GreatEpidemic: case EventType.CityStricken: {
        if (ps === null || p < 0 || !memberOf(ps, x.settlement, p) || !knownTown(s, k, x.settlement) || st.epidemics.has(x.value)) break
        // (once per epidemic, offered or not: recorded at the cadence pass)
        const opts: Option[] = []
        const ports: number[] = []
        for (const id of s.living) if (memberOf(ps, id, p) && s.port[id] >= 0 && !s.outpost[id] && orderCheck(s, OrderKind.Quarantine, id, -1) === OrderReason.None) ports.push(id)
        ports.sort((a, b) => s.pop[b] - s.pop[a] || a - b)
        if (ports.length > 0) opts.push({ key: SeatOptionKey.Quarantine, orders: ports.slice(0, SEAT.plagueQuarantine).map((id): O => [OrderKind.Quarantine, id, -1]) })
        let move = -1
        for (const id of s.living) if (memberOf(ps, id, p) && id !== cap && id !== x.settlement && !s.outpost[id] && (cap < 0 || s.pop[id] >= ORDERS.seatShare * s.pop[cap]) && (move < 0 || s.pop[id] > s.pop[move])) move = id
        if (move >= 0 && x.settlement === cap) opts.push({ key: SeatOptionKey.MoveCourt, orders: [[OrderKind.Seat, p, move]] })
        opts.push({ key: SeatOptionKey.Endure, orders: [] })
        cards.push({ kind: DecisionKind.Plague, subject: x.value, place: x.settlement, options: opts })
        break
      }
      case EventType.Revolt: {
        // (lane N3d: a rising that won took the town out of the realm: it is told as a breakaway, info 2, whoever holds it now)
        if (ps === null || p < 0 || x.settlement < 0 || x.settlement >= ps.polity.length || x.other !== cap || !knownTown(s, k, x.settlement) || cap < 0) break
        // (lane N3: Crush is a real order now, a garrison: the risen town walled and held; the court's own course is Ignore)
        const crushed = e + 1 < E && ev[e + 1].type === EventType.RevoltCrushed && ev[e + 1].settlement === x.settlement ? 1 : 0
        const gone = !crushed && !memberOf(ps, x.settlement, p)
        if (!gone && !memberOf(ps, x.settlement, p)) break
        const now = ps.polity[x.settlement]
        cards.push({ kind: DecisionKind.Revolt, subject: x.settlement, place: x.settlement, info: gone ? 2 : crushed, options: gone ? [
          { key: SeatOptionKey.Placate, orders: [[OrderKind.Placate, p, -1]] },
          ...(now >= 0 && now !== p && ps.pEnded[now] < 0 && contacted(s, ps, k, now) ? [{ key: SeatOptionKey.Strike, orders: [[OrderKind.War, p, now] as O] }] : marchOption(s, ps, p, x.settlement)),
          { key: SeatOptionKey.Fortify, orders: [[OrderKind.Fortify, cap, -1]] },
          { key: SeatOptionKey.Ignore, orders: [] },
        ] : [
          { key: SeatOptionKey.Placate, orders: [[OrderKind.Placate, p, -1]] },
          { key: SeatOptionKey.Fortify, orders: [[OrderKind.Fortify, cap, -1]] },
          { key: SeatOptionKey.Crush, orders: [[OrderKind.Fortify, x.settlement, -1]] },
          { key: SeatOptionKey.Ignore, orders: [] },
        ] })
        break
      }
      case EventType.ReignEnded: {
        // lane N3d (play-test #2: a coup by a new house and two kings killed in battle came with no card): the throne taken by a
        // usurper (deposed or overthrown), or the ruler fallen in battle, is a Crisis of its own (info 1000 + the ReignEnd cause)
        const R = s.rul
        if (ps === null || p < 0 || R === null || x.value < 0 || x.value >= R.rPolity.length || R.rPolity[x.value] !== p || p >= R.pcap) break
        const cause = x.extra ?? -1
        const r = R.cur[p]
        if (cause === ReignEnd.Battle) {
          const q = strongestFoe(ps, p)
          cards.push({ kind: DecisionKind.Crisis, subject: p, place: cap, info: 1000 + cause, options: [
            ...(q >= 0 && contacted(s, ps, k, q) ? [{ key: SeatOptionKey.SuePeace, orders: [[OrderKind.Peace, p, q] as O] }] : []),
            { key: SeatOptionKey.Placate, orders: [[OrderKind.Placate, p, -1]] },
            { key: q >= 0 ? SeatOptionKey.FightOn : SeatOptionKey.Endure, orders: [] },
          ] })
        } else if ((cause === ReignEnd.Deposed || cause === ReignEnd.Overthrown) && r >= 0 && r !== x.value && R.rHow[r] === AccessionHow.Usurped && R.rAcc[r] === s.year) {
          cards.push({ kind: DecisionKind.Crisis, subject: p, place: cap, info: 1000 + cause, options: [
            { key: SeatOptionKey.Placate, orders: [[OrderKind.Placate, p, -1]] },
            { key: SeatOptionKey.Purge, orders: [[OrderKind.Purge, p, -1]] },
            { key: SeatOptionKey.Endure, orders: [] },
          ] })
        } else {
          const c = seizedCard(s, p, cap, x.value, cause) // (lane R1: seized after a death: Tidu's Tidar III, 842)
          if (c !== null) cards.push(c)
        }
        break
      }
      case EventType.Alliance: {
        // AllianceMade: an alliance with the realm as a party (not one the player sought this year)
        if (ps === null || p < 0) break
        const a = x.settlement >= 0 && x.settlement < ps.polity.length ? ps.polity[x.settlement] : -1
        const q = a === p ? x.value : x.value === p ? a : -1
        if (q < 0 || !contacted(s, ps, k, q) || soughtNow(s, OrderKind.Ally, p, q)) break
        cards.push({ kind: DecisionKind.AllianceMade, subject: q, place: ps.pCapital[q], options: [
          { key: SeatOptionKey.Honour, orders: [] },
          { key: SeatOptionKey.Renounce, orders: [[OrderKind.Repudiate, p, q]] },
        ] })
        break
      }
      case EventType.BecameVassal: {
        // Overlord: the realm became a vassal or tributary (extra 0)
        if (ps === null || p < 0 || x.extra !== 0 || x.settlement !== cap) break
        const o = overlordOf(ps, p)
        if (o >= 0) cards.push(bowCard(s, ps, k, p, o)) // (lane R1: info 2 / 3, urgent)
        break
      }
      case EventType.ExpeditionReturned: {
        if (x.value < SEAT.frontierCells || x.settlement < 0 || s.people[x.settlement] !== k) break
        const opts: Option[] = []
        const settle = frontierSite(s, k)
        if (settle >= 0) opts.push({ key: SeatOptionKey.Settle, orders: [[OrderKind.Settle, k, settle]] })
        const far = frontierBeyond(s, k, settle >= 0 ? settle : s.cell[x.settlement])
        if (far >= 0) opts.push({ key: SeatOptionKey.ExploreOn, orders: [[OrderKind.Explore, k, far]] })
        opts.push({ key: SeatOptionKey.Stay, orders: [] })
        cards.push({ kind: DecisionKind.Frontier, subject: settle >= 0 ? settle : far, place: x.settlement, options: opts })
        break
      }
      case EventType.SpeciesAdopted: case EventType.Domesticated: {
        const q = x.settlement >= 0 ? s.people[x.settlement] : -1
        if (q < 0 || q === k || s.know.contact[k * s.know.P + q] < 0 || !knownTown(s, k, x.settlement)) break
        cards.push({ kind: DecisionKind.Crop, subject: x.value, place: x.settlement, options: [
          { key: SeatOptionKey.TakeUp, orders: [[OrderKind.Crop, k, x.value]] },
          { key: SeatOptionKey.Ignore, orders: [] },
        ] })
        break
      }
      case EventType.IdeaAdopted: case EventType.IdeaConceived: {
        const q = x.settlement >= 0 ? s.people[x.settlement] : -1
        if (q < 0 || q === k || s.know.contact[k * s.know.P + q] < 0 || !knownTown(s, k, x.settlement)) break
        cards.push({ kind: DecisionKind.Idea, subject: x.value, place: x.settlement, options: [
          { key: SeatOptionKey.Seek, orders: [[OrderKind.Idea, k, x.value]] },
          { key: SeatOptionKey.Ignore, orders: [] },
        ] })
        break
      }
    }
  }
  if (ps !== null && p >= 0) mergedCards(s, st, ps, p, k, cap, from, cards)
  if (ps !== null && p >= 0) { risingCard(s, st, ps, p, k, cap, from, cards); absorbCard(s, ps, p, k, cap, cards) } // lane R1
  if (ps !== null && p >= 0) courtCards(s, st, ps, p, k, cap, cards)
  if (ps !== null && p >= 0) patronageCard(s, st, ps, p, from, cards) // lane N3c
  if (ps !== null && p >= 0 && s.bat !== null && s.bat.terms.recall && !off(st, s, DecisionKind.Recall)) { // lane R5: a general too victorious (subject: the commander)
    const c = recallCandidate(s, s.bat, ps, p)
    if (c >= 0) {
      const lb = s.bat.cLastBattle[c]
      cards.push({ kind: DecisionKind.Recall, subject: c, place: lb >= 0 ? s.bat.bTarget[lb] : ps.pCapital[p], options: [
        { key: SeatOptionKey.RecallVictor, orders: [[OrderKind.Recall, p, -1]] },
        { key: SeatOptionKey.LetHimFinish, orders: [] },
      ] })
    }
  }
  // Faith (a state condition, checked when its cooldown has passed): a universal faith holding a large share of the realm, not the ruler's.
  const rel = s.rel
  if (rel !== null && s.rul !== null && ps !== null && p >= 0 && s.year - st.lastKind[DecisionKind.Faith] >= SEAT.cool[DecisionKind.Faith]) {
    const K = rel.fId.length / rel.cap
    const share = new Map<number, number>()
    let total = 0
    for (const id of s.living) {
      if (!memberOf(ps, id, p) || s.outpost[id]) continue
      total += s.pop[id]
      if (id >= rel.cap) continue
      for (let j = 0; j < rel.fN[id]; j++) {
        const f = rel.fId[id * K + j]
        if (f >= 0 && rel.kind[f] === FaithKind.Universal) share.set(f, (share.get(f) ?? 0) + rel.fSh[id * K + j] * s.pop[id])
      }
    }
    const rf = polityFaith(s, rel, p)
    let best = -1, bs = 0
    for (const [f, v] of share) if (f !== rf && v > bs) { bs = v; best = f }
    if (best >= 0 && total > 0 && bs >= SEAT.faithShare * total) {
      const holy = rel.holy[best]
      cards.push({ kind: DecisionKind.Faith, subject: best, place: holy >= 0 && knownTown(s, k, holy) ? holy : cap, options: [
        { key: SeatOptionKey.Embrace, orders: [[OrderKind.Faith, p, best]] },
        { key: SeatOptionKey.KeepWays, orders: [] },
      ] })
    }
  }
}

/** The polity of settlement id now (-1). */
const polOf = (ps: PolityState, id: number): number => (id >= 0 && id < ps.polity.length ? ps.polity[id] : -1)
/** The other side of war w from p (-1 when p is not in it). */
const enemyIn = (ps: PolityState, w: number, p: number): number => (w < 0 || w >= ps.wAtt.length ? -1 : ps.wAtt[w] === p ? ps.wDef[w] : ps.wDef[w] === p ? ps.wAtt[w] : -1)
/** lane N3d: the largest realm p is at war with now (-1). */
function strongestFoe(ps: PolityState, p: number): number {
  let best = -1
  for (const w of ps.activeWars) { const q = enemyIn(ps, w, p); if (q >= 0 && ps.pEnded[q] < 0 && (best < 0 || ps.pPop[q] > ps.pPop[best])) best = q }
  return best
}

/**
 * The merged systems' cards (surfacing lane), from the year's events: what the court would hear of (its own battles, its
 * treasury, its towns, its allies and rivals), each option an existing order (orderCheck filters them at the cadence pass).
 */
function mergedCards(s: HistoryState, st: SeatState, ps: PolityState, p: number, k: number, cap: number, from: number, cards: Card[]): void {
  const ev = s.events
  const K = SeatOptionKey, OK = OrderKind
  const levy: O = [OK.Levy, p, -1], placate: O = [OK.Placate, p, -1], fortify: O = [OK.Fortify, cap, -1]
  for (let e = from; e < ev.length; e++) {
    const x = ev[e]
    switch (x.type) {
      case EventType.CrownDefault: case EventType.Repudiation: {
        // Default (finance): the crown stopped paying, or a new ruler refused the debts
        if (s.fin === null || x.value !== p || off(st, s, DecisionKind.Default)) break
        cards.push({ kind: DecisionKind.Default, subject: p, place: cap, options: [
          { key: K.Levy, orders: [levy] },
          { key: K.RepudiateDebts, orders: [[OK.Repudiate, p, p]] },
          { key: K.Placate, orders: [placate] },
          { key: K.Retrench, orders: [] },
        ] })
        break
      }
      case EventType.ArmyUnpaid: {
        // WarChest (finance): the soldiers go unpaid in a war of the realm
        const q = enemyIn(ps, x.value, p)
        if (s.fin === null || q < 0 || x.settlement !== cap || off(st, s, DecisionKind.WarChest) || !contacted(s, ps, k, q)) break
        cards.push({ kind: DecisionKind.WarChest, subject: q, place: cap, options: [
          { key: K.SuePeace, orders: [[OK.Peace, p, q]] },
          { key: K.Levy, orders: [levy] },
          { key: K.Borrow, orders: [[OK.Borrow, p, -1]] },
          { key: K.FightOn, orders: [] },
        ] })
        break
      }
      case EventType.WarDeclared: {
        const w = x.value
        if (w < 0 || w >= ps.wAtt.length) break
        // WarChest (finance): the realm declared a war, which must be paid for
        // (lane N3d: a war the realm's court declared comes whatever the cooldown and the gap, info 1: play-test #2 met a war on
        // its own tributary with no word of it; the same enemy again within SEAT.repeatYears is not)
        if (s.fin !== null && ps.wAtt[w] === p && contacted(s, ps, k, ps.wDef[w])) {
          cards.push({ kind: DecisionKind.WarChest, subject: ps.wDef[w], place: cap, info: 1, options: [
            { key: K.Borrow, orders: [[OK.Borrow, p, -1]] },
            { key: K.Levy, orders: [levy] },
            { key: K.Retrench, orders: [] },
          ] })
        }
        // AllyCalls (oaths): an ally is at war and the realm is not: honour the alliance (war on its enemy) or break it
        if (ps.og !== null && ps.og.oaths && !off(st, s, DecisionKind.AllyCalls)) {
          const a = ps.wDef[w], q = ps.wAtt[w]
          if (a !== p && q !== p && allied(ps, p, a) && !allied(ps, p, q) && !atWar(ps, p, q) && contacted(s, ps, k, a) && contacted(s, ps, k, q)) {
            cards.push({ kind: DecisionKind.AllyCalls, subject: a, place: ps.pCapital[a], info: w, options: [ // (lane R1: info, the war: its enemy named)
              { key: K.JoinWar, orders: [[OK.War, p, q]] },
              { key: K.Renounce, orders: [[OK.Repudiate, p, a]] },
              { key: K.StayOut, orders: [] },
            ] })
          }
        }
        break
      }
      case EventType.BattleFought: {
        // Battle (battles): a great battle of the realm's army, won or lost
        const bs = s.bat, b = x.value
        if (bs === null || b < 0 || b >= bs.bAtt.length || off(st, s, DecisionKind.Battle)) break
        const side = bs.bAtt[b] === p ? 0 : bs.bDef[b] === p ? 1 : -1
        if (side < 0 || bs.bMenA[b] + bs.bMenD[b] < SEAT.battleMen) break
        const q = side === 0 ? bs.bDef[b] : bs.bAtt[b]
        // (lane N3d: no card for a battle of a war that has ended by the year's end: "Fight on" after the peace was the play-test's)
        const bw = bs.bWar[b]
        if (!contacted(s, ps, k, q) || !(bw >= 0 && bw < ps.wEnd.length && ps.wEnd[bw] < 0) || !atWar(ps, p, q)) break
        const won = bs.bWinner[b] === side
        const cmd = side === 0 ? bs.bCmdA[b] : bs.bCmdD[b]
        const opts: Option[] = won
          ? [{ key: K.OfferTerms, orders: [[OK.Peace, p, q]] }, { key: K.RewardArmy, orders: [placate] }, { key: K.FightOn, orders: [] }]
          : [{ key: K.SuePeace, orders: [[OK.Peace, p, q]] }, { key: K.Levy, orders: [levy] },
            ...(cmd >= 0 && bs.cFate[cmd] === CommanderFate.Serving ? [{ key: K.RecallGeneral, orders: [[OK.Purge, p, -1] as O] }] : []),
            { key: K.FightOn, orders: [] }]
        cards.push({ kind: DecisionKind.Battle, subject: b, place: knownTown(s, k, x.settlement) ? x.settlement : cap, options: opts })
        break
      }
      case EventType.CommanderRenowned: {
        // General (battles): a general of the realm won a hero's fame; the throne may fear him
        const bs = s.bat
        if (bs === null || x.value < 0 || x.value >= bs.cPolity.length || bs.cPolity[x.value] !== p || off(st, s, DecisionKind.General)) break
        const R = s.rul
        if (R === null || p >= R.pcap || R.cur[p] < 0) break
        cards.push({ kind: DecisionKind.General, subject: R.cur[p], place: cap, options: [
          { key: K.Honour, orders: [placate] },
          { key: K.Purge, orders: [[OK.Purge, p, -1]] },
          { key: K.Ignore, orders: [] },
        ] })
        break
      }
      case EventType.BluffExposed: {
        // Bluff (beliefs): the realm saw through a rival's bluff (call it), or its own was seen through
        if (off(st, s, DecisionKind.Bluff)) break
        const bluffer = polOf(ps, x.settlement)
        if (x.value === p && bluffer >= 0 && bluffer !== p && contacted(s, ps, k, bluffer)) {
          cards.push({ kind: DecisionKind.Bluff, subject: bluffer, place: ps.pCapital[bluffer], options: [
            { key: K.CallBluff, orders: [[OK.War, p, bluffer]] },
            ...(overlordOf(ps, p) === bluffer ? [{ key: K.Defy, orders: [[OK.Defy, p, bluffer] as O] }] : []),
            { key: K.StayOut, orders: [] },
          ] })
        } else if (bluffer === p && x.value >= 0 && x.value !== p && contacted(s, ps, k, x.value)) {
          const r = allyAgainst(s, ps, k, p, x.value)
          cards.push({ kind: DecisionKind.Bluff, subject: x.value, place: cap, options: [
            { key: K.Levy, orders: [levy] },
            { key: K.Fortify, orders: [fortify] },
            ...(r >= 0 ? [{ key: K.SeekAlly, orders: [[OK.Ally, p, r] as O] }] : []),
            { key: K.Endure, orders: [] },
          ] })
        }
        break
      }
      case EventType.AllianceRevealed: {
        // Intelligence (beliefs): a secret alliance of two realms came to light; the realm is a rival of one of them, or its war is with us
        if (off(st, s, DecisionKind.Intelligence)) break
        const a = polOf(ps, x.settlement), b = polOf(ps, x.other)
        if (a < 0 || b < 0 || a === p || b === p || !contacted(s, ps, k, a) || !contacted(s, ps, k, b)) break
        const ra = relIdx(ps, p, a), rb = relIdx(ps, p, b)
        const threat = Math.max(ra >= 0 ? ps.relR[ra] : 0, rb >= 0 ? ps.relR[rb] : 0)
        const ours = x.value >= 0 && enemyIn(ps, x.value, p) >= 0
        if (!ours && threat < ALLIANCE.threat) break
        const foe = ra >= 0 && (rb < 0 || ps.relR[ra] >= ps.relR[rb]) ? a : b
        const r = allyAgainst(s, ps, k, p, foe)
        cards.push({ kind: DecisionKind.Intelligence, subject: foe, place: ps.pCapital[foe], options: [
          ...(r >= 0 ? [{ key: K.SeekAlly, orders: [[OK.Ally, p, r] as O] }] : []),
          { key: K.Fortify, orders: [fortify] },
          { key: K.Ignore, orders: [] },
        ] })
        break
      }
      case EventType.SpyCaught: {
        // Intelligence (beliefs): the realm caught a rival's spies
        if (off(st, s, DecisionKind.Intelligence) || polOf(ps, x.settlement) !== p) break
        const q = x.value
        if (q < 0 || q === p || ps.pEnded[q] >= 0 || !contacted(s, ps, k, q)) break
        cards.push({ kind: DecisionKind.Intelligence, subject: q, place: ps.pCapital[q], options: [
          { key: K.Strike, orders: [[OK.War, p, q]] },
          { key: K.Renounce, orders: [[OK.Repudiate, p, q]] },
          { key: K.Fortify, orders: [fortify] },
          { key: K.Ignore, orders: [] },
        ] })
        break
      }
      case EventType.Eruption: case EventType.Earthquake: case EventType.Tsunami: case EventType.CityDestroyed: case EventType.Flood: case EventType.VolcanicWinter: {
        // Disaster: a shock struck a known town of the realm: relief (gold for the stricken) or taxes, or the court leaves
        const dx = s.dx
        if (dx === null || off(st, s, DecisionKind.Disaster) || !memberOf(ps, x.settlement, p) || !knownTown(s, k, x.settlement)) break
        const dead = x.value >= 0 && x.value < dx.rows.deaths.length ? dx.rows.deaths[x.value] : 0
        if (x.type !== EventType.CityDestroyed && x.type !== EventType.VolcanicWinter && dead < SEAT.disasterDead) break
        let move = -1
        if (x.settlement === cap) for (const id of s.living) if (memberOf(ps, id, p) && id !== cap && !s.outpost[id] && (move < 0 || s.pop[id] > s.pop[move])) move = id
        cards.push({ kind: DecisionKind.Disaster, subject: x.value, place: x.settlement, options: [
          { key: K.SendRelief, orders: [placate] },
          { key: K.Levy, orders: [levy] },
          ...(move >= 0 ? [{ key: K.MoveCourt, orders: [[OK.Seat, p, move] as O] }] : []),
          { key: K.Endure, orders: [] },
        ] })
        break
      }
      case EventType.Betrayal: {
        // Betrayed (oaths): an ally made its own peace (or turned on us) in the war we fought together
        const q = polOf(ps, x.settlement)
        if (polOf(ps, x.other) !== p || q < 0 || q === p || off(st, s, DecisionKind.Betrayed) || !contacted(s, ps, k, q)) break
        const r = allyAgainst(s, ps, k, p, q)
        cards.push({ kind: DecisionKind.Betrayed, subject: q, place: ps.pCapital[q], options: [
          { key: K.Avenge, orders: [[OK.War, p, q]] },
          ...(r >= 0 ? [{ key: K.SeekAlly, orders: [[OK.Ally, p, r] as O] }] : []),
          { key: K.Endure, orders: [] },
        ] })
        break
      }
      case EventType.CommuneProclaimed: case EventType.CharterBought: {
        // Commune (city-states): a town of the realm rose and made itself a republic, or bought its liberties
        const c = x.value
        if (x.other !== cap || cap < 0 || c < 0 || c === p || off(st, s, DecisionKind.Commune)) break
        cards.push({ kind: DecisionKind.Commune, subject: x.settlement, place: x.settlement, options: [
          { key: K.Strike, orders: [[OK.War, p, c]] },
          { key: K.SeekAlly, orders: [[OK.Ally, p, c]] },
          { key: K.StayOut, orders: [] },
        ] })
        break
      }
      case EventType.ColdWarBegan: {
        // ColdWar: the realm and a great rival armed and watched each other
        const a = polOf(ps, x.settlement), b = polOf(ps, x.other)
        const q = a === p ? b : b === p ? a : -1
        if (q < 0 || off(st, s, DecisionKind.ColdWar) || !contacted(s, ps, k, q)) break
        const r = allyAgainst(s, ps, k, p, q)
        cards.push({ kind: DecisionKind.ColdWar, subject: q, place: ps.pCapital[q], options: [
          ...(r >= 0 ? [{ key: K.SeekAlly, orders: [[OK.Ally, p, r] as O] }] : []),
          { key: K.Levy, orders: [levy] },
          { key: K.Fortify, orders: [fortify] },
          { key: K.Endure, orders: [] },
        ] })
        break
      }
      case EventType.FamilyBacked: {
        // Houses (families): a merchant house backs a side in the realm's civil war
        const w = x.extra ?? -1
        if (enemyIn(ps, w, p) < 0 || off(st, s, DecisionKind.Houses) || !knownTown(s, k, x.settlement)) break
        cards.push({ kind: DecisionKind.Houses, subject: x.value, place: x.settlement, options: [
          { key: K.Placate, orders: [placate] },
          { key: K.Fortify, orders: [fortify] },
          { key: K.Ignore, orders: [] },
        ] })
        break
      }
    }
  }
}

/** WarOnUs: an ally to seek against q: the largest contacted realm (not p, not at war with p, not allied) with rivalry >= ALLIANCE.threat with q, -1. */
export function allyAgainst(s: HistoryState, ps: PolityState, k: number, p: number, q: number): number {
  let best = -1
  for (let r = 0; r < ps.relA.length; r++) {
    const a = ps.relA[r], b = ps.relB[r]
    if ((a !== q && b !== q) || ps.relR[r] < ALLIANCE.threat) continue
    const x = a === q ? b : a
    if (x === p || ps.pEnded[x] >= 0 || atWar(ps, p, x) || allied(ps, p, x) || !contacted(s, ps, k, x)) continue
    if (best < 0 || ps.pPop[x] > ps.pPop[best]) best = x
  }
  return best
}

/** True when the orders given this year (a card's) asked for this: kind, actor a, target t. */
function soughtNow(s: HistoryState, kind: number, a: number, t: number): boolean {
  const ox = s.orders
  if (ox === null) return false
  for (let i = 0; i < ox.n; i++) if (ox.kind[i] === kind && ox.actor[i] === a && ox.target[i] === t && ox.year[i] <= s.year && ox.year[i] >= s.year - 30) return true
  return false
}

function overlordCard(s: HistoryState, ps: PolityState, p: number, o: number): Card {
  return { kind: DecisionKind.Overlord, subject: o, place: ps.pCapital[o], info: plainOverlordInfo(s, ps, p, o), options: [ // (lane R1: near, far or a tributary)
    { key: SeatOptionKey.Pay, orders: [] },
    { key: SeatOptionKey.Defy, orders: [[OrderKind.Defy, p, o]] },
  ] }
}

/**
 * lane N3b: the vassal bond `sub` of p is near its term and the overlord is strong enough at p's capital to take the realm whole
 * (the test bondStep applies at VASSAL.absorbYears: the overlord's projected power there against p's own mass; the court sees
 * both armies and how long it has bowed): within SEAT.absorbWarn years of it. Pure reads.
 */
export function absorbLooms(s: HistoryState, ps: PolityState, p: number, sub: number): boolean {
  if (ps.bKind[sub] !== BondKind.Vassal || s.year - ps.bStart[sub] < VASSAL.absorbYears - SEAT.absorbWarn) return false
  const b = ps.bB[sub]
  const d = distAcross(s, ps, b, p)
  return d < FAR && projAt(ps, b, d) >= SEAT.absorbNear * VASSAL.absorb * ps.pMass[p]
}

/** lane N3b: the overlord means to take the realm whole (info 1): keep paying (the realm's end), defy, or defy with an ally. */
function loomingCard(s: HistoryState, ps: PolityState, k: number, p: number, o: number): Card {
  const r = allyAgainst(s, ps, k, p, o)
  return { kind: DecisionKind.Overlord, subject: o, place: ps.pCapital[o], info: 1, options: [
    { key: SeatOptionKey.KeepPaying, orders: [] },
    { key: SeatOptionKey.Defy, orders: [[OrderKind.Defy, p, o]] },
    ...(r >= 0 ? [{ key: SeatOptionKey.DefyWithAlly, orders: [[OrderKind.Defy, p, o], [OrderKind.Ally, p, r]] as O[] }] : []),
  ] }
}

const HEIRS: number[] = []
const off = (st: SeatState, s: HistoryState, kind: number): boolean => s.year - st.lastKind[kind] < SEAT.cool[kind]
/** lane N3: a kind's cooldown for this seat (the first ambition declared drives the cadence: Unify, Opening every openCoolUnify years). lane N3b: the looming Overlord card (info 1), every absorbEvery years. */
export function coolOf(st: SeatState, kind: number, info = -1): number {
  const a = st.opts.ambitions?.[0]
  if (kind === DecisionKind.Overlord && info === 1) return SEAT.absorbEvery
  const hc = hiddenCool(kind, info) // lane R1
  if (hc >= 0) return hc
  if (kind === DecisionKind.WarChest && info === 1) return 0 // (lane N3d: each war the realm declares; repeats() keeps one enemy to one card)
  if (kind === DecisionKind.Opening && a === AmbitionKind.Unify) return st.rules >= AIMS_V ? SEAT.openCool11 : SEAT.openCoolUnify
  if (kind === DecisionKind.FreeTown && a === AmbitionKind.Unify) return SEAT.freeTownCoolUnify
  return SEAT.cool[kind]
}

/**
 * lane R2: the succession is a matter for the throne: the succession may well be contested (SEAT.heirContest), or the ruler is
 * old and it is at least in some doubt (SEAT.heirOldContest; an old ruler with an undisputed heir was a third of the play-test's
 * cards, "The succession" 28% of all).
 */
function heirMatters(s: HistoryState, ps: PolityState, R: NonNullable<HistoryState['rul']>, p: number, r: number): boolean {
  const c = contestChance(s, ps, R, p)
  if (s.bind !== null && slowHeir(s, ps, R, p)) return true // lane Z2
  return c >= SEAT.heirContest || (s.year - R.rBorn[r] >= SEAT.oldAge && c >= SEAT.heirOldContest)
}

/**
 * The court's state conditions (seat steps 8, 9, 13), each checked only when its cooldown has passed: Heir, General, Match,
 * AllianceSought, Overlord (again, while a vassal), Credit (finance), Betrayal (oaths). Reads only what a court could know: ages
 * from birth years, the heirs alive now, the hazards as the rulers system weighs them now, rivalries, sizes, the treasury.
 */
function courtCards(s: HistoryState, st: SeatState, ps: PolityState, p: number, k: number, cap: number, cards: Card[]): void {
  const R = s.rul
  const year = s.year
  if (R !== null && p < R.pcap && R.cur[p] >= 0 && R.rDyn[R.cur[p]] >= 0 && R.union[p] < 0) {
    const r = R.cur[p]
    // Heir: an old ruler, or a succession that may well be contested, with an heir of an age to be named (lane N3: no infant is
    // offered by name, SEAT.heirMinAge; once a reign unless the law's heir has changed since: no "grows old" card every 20 years)
    if (!off(st, s, DecisionKind.Heir) && heirMatters(s, ps, R, p, r)) {
      const people = ps.pPeople[p]
      const cog = R.cognatic[people] === 1
      const n = eligibleHeirs(R, p, year, HEIRS, cog)
      const law = n >= 1 ? pickHeir(R, p, R.law[people], cog, year) : -1
      const o = p * RULERS.heirs
      const lawBorn = law >= 0 ? R.hBorn[o + law] : -1
      // (the same reign again only when the heir the last card named as the law's has died since: no "grows old" every 20 years)
      let lastAlive = false
      for (let j = 0; j < R.hN[p]; j++) if (R.hBorn[o + j] === st.heirLaw && R.hDeath[o + j] > year) lastAlive = true
      if (law >= 0 && !(st.heirReign === r && (st.heirLaw === lawBorn || lastAlive))) {
        const named = (i: number) => year - R.hBorn[o + i] >= SEAT.heirMinAge
        let other = -1
        for (let j = 0; j < n; j++) {
          const i = HEIRS[j]
          if (i === law || R.hBorn[o + i] === lawBorn || !named(i)) continue
          if (s.bind !== null) { // lane Z2: the other the lords speak of best
            const w = heirWorth(s, p, R.hBorn[o + i]) + (R.hLegit[o + i] ? 0 : -0.4), w0 = other < 0 ? -9 : heirWorth(s, p, R.hBorn[o + other]) + (R.hLegit[o + other] ? 0 : -0.4)
            if (w > w0) other = i
            continue
          }
          if (other < 0 || R.hLegit[o + i] > R.hLegit[o + other] || (R.hLegit[o + i] === R.hLegit[o + other] && R.hBorn[o + i] < R.hBorn[o + other])) other = i
        }
        const opts: Option[] = []
        if (named(law)) opts.push({ key: SeatOptionKey.NameHeir, orders: [[OrderKind.Designate, p, lawBorn]] })
        if (other >= 0) opts.push({ key: SeatOptionKey.NameHeir, orders: [[OrderKind.Designate, p, R.hBorn[o + other]]] })
        opts.push({ key: SeatOptionKey.LawDecides, orders: [] })
        if (other >= 0) cards.push({ kind: DecisionKind.Heir, subject: r, place: cap, info: lawBorn, options: opts })
      }
    }
    // General: a throne in danger of a coup, at war or after a lost war
    if (!off(st, s, DecisionKind.General) && (ps.pWars[p] > 0 || year - R.lost[p] <= SEAT.generalLost) && overthrowHazard(s, ps, R, p) >= SEAT.riseX) {
      cards.push({ kind: DecisionKind.General, subject: r, place: cap, options: [
        { key: SeatOptionKey.Honour, orders: [[OrderKind.Placate, p, -1]] },
        { key: SeatOptionKey.Purge, orders: [[OrderKind.Purge, p, -1]] },
        { key: SeatOptionKey.Ignore, orders: [] },
      ] })
    }
    // Match: an heir of marrying age and a contacted neighbour's house to marry into (every 5 years)
    if (!off(st, s, DecisionKind.Match) && year % 5 === 0) {
      let young = false
      for (let j = 0; j < R.hN[p]; j++) { const i = p * RULERS.heirs + j, age = year - R.hBorn[i]; if (R.hDeath[i] > year && age >= SEAT.matchAge[0] && age <= SEAT.matchAge[1]) young = true }
      if (young) {
        let best = -1
        const dp = R.rDyn[r]
        for (let x = 0; x < ps.relA.length; x++) {
          const a = ps.relA[x], b = ps.relB[x]
          if (a !== p && b !== p) continue
          const q = a === p ? b : a
          if (ps.pEnded[q] >= 0 || ps.relEdges[x].length === 0 || ps.relWar[x] >= 0 || ps.relR[x] >= MARRIAGE.maxR || q >= R.pcap || R.cur[q] < 0 || R.union[q] >= 0) continue
          const dq = R.rDyn[R.cur[q]]
          if (dq < 0 || dq === dp || tied(R, p, q) || !contacted(s, ps, k, q)) continue
          if (best < 0 || ps.pPop[q] > ps.pPop[best]) best = q
        }
        if (best >= 0) cards.push({ kind: DecisionKind.Match, subject: best, place: ps.pCapital[best], options: [
          { key: SeatOptionKey.Arrange, orders: [[OrderKind.Marry, p, best]] },
          { key: SeatOptionKey.Decline, orders: [] },
        ] })
      }
    }
  }
  // Opening (lane N3, a lever for the Unify ambition; lane R2: every year past the cooldown, and a claim to press: seat/levers.ts)
  openingCard(s, st, ps, p, coolOf(st, DecisionKind.Opening), (q) => contacted(s, ps, k, q), (a, b) => borderAdvantage(ps, a, b), (q) => allyAgainst(s, ps, k, p, q), cards)
  freeTownCard(s, st, ps, p, coolOf(st, DecisionKind.Opening), coolOf(st, DecisionKind.FreeTown), (v) => knownTown(s, k, v), cards) // lane W1
  // AllianceSought: a rival at least our size threatens us and a contacted neighbour too, who is calm with us (every 5 years)
  if (!off(st, s, DecisionKind.AllianceSought) && year % 5 === 0) {
    let best = -1, foe = -1
    for (let x = 0; x < ps.relA.length; x++) {
      const a = ps.relA[x], b = ps.relB[x]
      if ((a !== p && b !== p) || ps.relR[x] < ALLIANCE.threat) continue
      const c = a === p ? b : a
      if (ps.pEnded[c] >= 0 || ps.pPop[c] < ps.pPop[p]) continue
      for (let y = 0; y < ps.relA.length; y++) {
        const u = ps.relA[y], v = ps.relB[y]
        if ((u !== c && v !== c) || ps.relR[y] < ALLIANCE.threat) continue
        const q = u === c ? v : u
        if (q === p || ps.pEnded[q] >= 0 || allied(ps, p, q) || atWar(ps, p, q) || relationOf(ps, p, q) >= ALLIANCE.calm || !contacted(s, ps, k, q)) continue
        if (best < 0 || ps.pPop[q] > ps.pPop[best]) { best = q; foe = c }
      }
    }
    if (best >= 0 && foe >= 0) cards.push({ kind: DecisionKind.AllianceSought, subject: best, place: ps.pCapital[best], info: contacted(s, ps, k, foe) ? foe : -1, options: [ // (lane W3: info, the common enemy, so the card can name it)
      { key: SeatOptionKey.SeekAlly, orders: [[OrderKind.Ally, p, best]] },
      { key: SeatOptionKey.Decline, orders: [] },
    ] })
  }
  // Overlord: again every SEAT.overlordEvery years while a vassal or tributary (not of a personal union); lane N3b: when the
  // overlord could soon take the realm whole (absorbLooms), every SEAT.absorbEvery years, with its true stakes
  const sub = ps.pSub[p]
  if (sub >= 0 && !(R !== null && unionBond(R, sub))) {
    const o = overlordOf(ps, p)
    const looms = o >= 0 && absorbLooms(s, ps, p, sub)
    if (o >= 0 && looms && year - st.lastKind[DecisionKind.Overlord] >= SEAT.absorbEvery) cards.push(loomingCard(s, ps, k, p, o))
    else if (o >= 0 && year - st.lastKind[DecisionKind.Overlord] >= SEAT.overlordEvery && year - ps.bStart[sub] >= 1) cards.push(overlordCard(s, ps, p, o))
  }
  // Credit (finance): the crown's need is pressing
  if (s.fin !== null && !off(st, s, DecisionKind.Credit) && finNeed(s, ps, p) >= SEAT.creditNeed) {
    cards.push({ kind: DecisionKind.Credit, subject: p, place: cap, options: [
      { key: SeatOptionKey.Borrow, orders: [[OrderKind.Borrow, p, -1]] },
      { key: SeatOptionKey.Levy, orders: [[OrderKind.Levy, p, -1]] },
      { key: SeatOptionKey.RepudiateDebts, orders: [[OrderKind.Repudiate, p, p]] },
      { key: SeatOptionKey.Retrench, orders: [] },
    ] })
  }
  // Betrayal (oaths): worn down in an ally's war, the realm could make its own peace
  if (ps.og !== null && ps.og.oaths && !off(st, s, DecisionKind.Betrayal) && ps.pExh[p] >= SEAT.betrayCase) {
    for (const w of ps.activeWars) {
      const q = ps.wDef[w]
      if (q === p || allyWar(ps, p, q) < 0 || !contacted(s, ps, k, q)) continue
      cards.push({ kind: DecisionKind.Betrayal, subject: q, place: ps.pCapital[q], options: [
        { key: SeatOptionKey.SeparatePeace, orders: [[OrderKind.Betray, p, q]] },
        { key: SeatOptionKey.StandBy, orders: [] },
      ] })
      break
    }
  }
}

/**
 * lane N3c: Patronage, a full treasury at peace: every SEAT.patronageEvery years, or the year a war of the realm ends in its
 * favour, when no commission of the realm is under way, it is at war with no one, the treasury holds SEAT.patronageTreasury
 * down payments, and a major town lacks a great work that fits (orders/commission.ts: a victory monument after a war won, a
 * great temple of the crown's faith, a library, a market hall). info: the kind of work. Pure reads.
 */
function patronageCard(s: HistoryState, st: SeatState, ps: PolityState, p: number, from: number, cards: Card[]): void {
  if (s.lm === null) return
  // the masons ask for more, a third and two thirds of the way (orders/commission.ts askYear = this year): pay them, or the work stops (info 16 + the kind)
  const kw = waitingCommission(s, p)
  if (kw >= 0 && askYear(s.orders!, kw) === s.year) {
    const ox = s.orders!, t = ox.target[kw], id = ox.product[kw]
    cards.push({ kind: DecisionKind.Patronage, subject: t, place: t, info: 16 + (id >= 0 ? s.lm.lKind[id] : 0), options: [
      { key: SeatOptionKey.Commission, orders: [[OrderKind.Commission, p, t]] },
      { key: SeatOptionKey.Retrench, orders: [] },
    ] })
    return
  }
  if (off(st, s, DecisionKind.Patronage) || ps.pWars[p] > 0) return
  let won = false
  for (let e = from; e < s.events.length && !won; e++) {
    const x = s.events[e]
    if (x.type !== EventType.PeaceMade || x.value < 0 || x.value >= ps.wAtt.length) continue
    const w = x.value, o = ps.wOutcome[w]
    won = (ps.wAtt[w] === p && (o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || o === WarOutcome.Tribute)) || (ps.wDef[w] === p && o === WarOutcome.DefenderGains)
  }
  if (!won && s.year % SEAT.patronageEvery !== 0) return
  if (commissionOf(s, p) >= 0 || !commissionAfford(s, ps, p, SEAT.patronageTreasury)) return
  const t = commissionTown(s, ps, p)
  if (t < 0) return
  cards.push({ kind: DecisionKind.Patronage, subject: t, place: t, info: commissionPick(s, p, t), options: [
    { key: SeatOptionKey.Commission, orders: [[OrderKind.Commission, p, t]] },
    { key: SeatOptionKey.Retrench, orders: [] },
  ] })
}

/** Frontier: the newly known (this year) free land cell of best capacity with no town within SEAT.frontierClear hops of it, -1. */
function frontierSite(s: HistoryState, k: number): number {
  const N = s.terrain.cellCount
  const hop = 1.12 / s.terrain.n
  const known = s.know.known
  let best = -1, bc = 0
  for (let c = 0; c < N; c++) {
    if (known[k * N + c] !== s.year || s.terrain.sea[c] || !(s.terrain.capacity[c] > bc)) continue
    let clear = true
    for (const id of s.living) if (chordCells(s, s.cell[id], c) <= SEAT.frontierClear * hop) { clear = false; break }
    if (clear) { best = c; bc = s.terrain.capacity[c] }
  }
  return best
}

/** Frontier: the unknown land cell nearest to cell `c` (where to explore further), -1. */
export function frontierBeyond(s: HistoryState, k: number, c: number): number {
  const N = s.terrain.cellCount
  const known = s.know.known
  let best = -1, bd = Infinity
  for (let x = 0; x < N; x++) {
    if (known[k * N + x] >= 0 || s.terrain.sea[x]) continue
    const d = chordCells(s, c, x)
    if (d < bd) { bd = d; best = x }
  }
  return best
}

/**
 * The year's decisions (after seatYear): candidates, feasible options, cadence; recorded in st. st.newRows is the number
 * recorded this year (the pause test). Draws nothing.
 */
export function seatWatch(s: HistoryState, st: SeatState): void {
  if (st.opts.kind === SeatKind.Network) { if (st.net !== null) networkWatch(s, st, st.net); else st.newRows = 0; return } // lane sn0
  watchYear(s, st)
  // lane v8a (link version 8): years with nothing to decide: what goes on in the world, if it concerns the realm (seat/quiet.ts)
  if (st.quiet === null || st.newRows > 0 || s.year <= st.opts.from || st.lostYear >= 0 || s.pol === null || st.polity < 0) return
  const c = quietCard(s, st, s.pol, st.polity)
  if (c === null) return
  const d = st.dYear.length
  record(s, st, s.year, c, c.options)
  quietShown(s, st, d)
  st.newRows = 1
  st.lastCard = s.year
}
function watchYear(s: HistoryState, st: SeatState): void {
  st.newRows = 0
  const from = st.evSeen
  st.evSeen = s.events.length
  if (s.year <= st.opts.from || st.lostYear >= 0) return
  const cards: Card[] = []
  candidates(s, st, from, cards)
  if (s.seatRules >= CHOICES_V && s.pol !== null && st.polity >= 0) weighCards(s, st, s.pol, st.polity, cards) // lane Y3
  // lane ts0: a throne story's card, at most one a year (stories/director.ts; none before link version 5). It comes whatever the
  // gap, as the director keeps its own, and stands in for the ordinary card of the same matter (never for a coup's own card).
  const ask = storyPass(s, st, from)
  if (ask !== null) {
    const opts = feasible(s, ask.card.options)
    if (opts.length >= 2 && opts.some((o) => o.orders.length === 0)) {
      for (let i = cards.length - 1; i >= 0; i--) if (ask.card.replaces?.includes(cards[i].kind) && (cards[i].info ?? -1) < 1000) cards.splice(i, 1)
      cards.push({ kind: ask.def.kind, subject: ask.def.id, place: ask.card.place ?? s.pol!.pCapital[st.polity], options: opts, story: ask })
    }
  }
  // lane Y2 (link version 6): what the reign is for, and the rival's card; both come whatever the gap
  if (s.pol !== null && st.polity >= 0) {
    const a = ambitionCard(s, st, s.pol, st.polity)
    if (a !== null) cards.push(a)
    const r = cards.some((c) => c.kind === DecisionKind.WarOnUs) ? null : rivalCard(s, st, s.pol, st.polity, st.people)
    if (r !== null) { for (let i = cards.length - 1; i >= 0; i--) if (rivalReplaces(cards[i], r)) cards.splice(i, 1); cards.push(r) }
    // lane Z1 (link version 7): a war of ours that turned. It tells of the battle, the captain and the unpaid men, so their own cards do not come; a war just declared, or a ruler fallen in it, is asked about first
    if (s.steer !== null) {
      for (let i = cards.length - 1; i >= 0; i--) if (steerTells(cards[i])) cards.splice(i, 1)
      // (lane v8a, link version 8: a new war on us is no reason to be silent about the old one)
      const old = s.steer.ask !== null && due(s, s.pol, s.steer, s.steer.ask.war, st.polity) ? s.steer.ask.foe : -1
      const w = cards.some((c) => (c.kind === DecisionKind.WarOnUs && (old < 0 || c.subject === old)) || (old < 0 && c.kind === DecisionKind.Crisis && c.info === 1000 + ReignEnd.Battle)) ? null : steerCard(s, s.pol, st.polity)
      if (w !== null) cards.push(w)
    }
  }
  // lane Z2 (link version 7): the crown's reckoning: its chest, its lenders, the lords' league (which is the quarrel at court, told whole)
  if (s.bind !== null && s.pol !== null && st.polity >= 0) {
    const w = reckonCard(s, st, s.pol, st.polity)
    if (w !== null && !(w.info === ReckonWhy.Full && idleLately(st.quiet, s.year)) && !(w.info === ReckonWhy.Full && (cards.length > 0 || s.year - st.lastCard < SEAT.minGap))) {
      if (w.info === ReckonWhy.League) for (let i = cards.length - 1; i >= 0; i--) if ((cards[i].kind === DecisionKind.Crisis && (cards[i].info ?? -1) < 1000) || cards[i].kind === DecisionKind.General) cards.splice(i, 1)
      cards.push(w)
    }
  }
  if (s.aims !== null && s.pol !== null && st.polity >= 0) { peaceSeen(s, s.pol, st.polity, from); const c = peaceCard(s, st, s.pol, st.polity); if (c !== null) cards.push(c) } // lane v11: no war of ours ends without a word
  if (cards.length === 0) return
  // stable by priority (then the order found in)
  // (merge v6: an overlord about to take the realm whole comes before the rival's card of the same year: "Keep an old great power alive" opens on it)
  const whole = cards.find((c) => c.kind === DecisionKind.Overlord && (c.info === OVERLORD_INFO.Looming || c.info === OVERLORD_INFO.Absorb))
  const rank = (c: Card): number => (whole && c.kind === DecisionKind.Rival ? Math.max(rankOf(c), rankOf(whole) + 0.1) : rankOf(c))
  const order = cards.map((_, i) => i).sort((a, b) => rank(cards[a]) - rank(cards[b]) || a - b)
  const seenKind = new Set<number>()
  const room = st.quiet !== null && st.dYear.length > 0 && s.year - st.dYear[st.dYear.length - 1] >= QUIET.room // lane v8a: nothing stands in for a card after some quiet years
  let blocking = false
  for (const i of order) {
    const c = cards[i]
    if (c.kind === DecisionKind.Plague) { if (st.epidemics.has(c.subject)) continue; st.epidemics.add(c.subject) }
    const first = c.kind === DecisionKind.WarTurn && s.seatRules >= QUIET_V && s.pol !== null && s.steer?.ask != null && due(s, s.pol, s.steer, s.steer.ask.war, st.polity) // lane v8a: the first word on a war over a year old is not put off
    const over = c.kind === DecisionKind.Tidings // lane v11: (in this pass, only the end of a war)
    if ((st.newRows >= SEAT.maxCards && !masons(c) && !first && !over) || seenKind.has(c.kind)) continue
    const mine = over || c.kind === DecisionKind.Ambition || c.kind === DecisionKind.Rival || c.kind === DecisionKind.WarTurn || c.kind === DecisionKind.Reckoning // lane Y2: they keep their own time
    if (!masons(c) && s.year - st.lastKind[c.kind] < coolOf(st, c.kind, c.info)) continue
    if (!masons(c) && !c.story && !mine && repeats(st, s.year, c)) continue // (lane N3: the same matter again within SEAT.repeatYears; the masons' second ask is a new one)
    const urgent = mine || c.story !== undefined || URGENT.indexOf(c.kind) >= 0 || (c.kind === DecisionKind.WarChest && c.info === 1) || masons(c) || hiddenUrgent(c.kind, c.info ?? -1) // (lane R1) // (lane N3d: a war of our own declaring; lane N3c: the masons' ask)
    if (!urgent && s.year - st.lastCard < (st.quiet !== null && !counts(st, c) ? (s.aims !== null ? QUIET.gap11 : QUIET.gap) : SEAT.minGap)) continue // (lane v8a: routine matters stand further apart, as quiet years are filled; a chance of war, or of the work the reign is for, does not wait)
    if (!urgent && s.defer !== null && figureheadOf(s, st.polity)) continue // (rulers: deference: the deciding body rules; only urgent matters reach the throne)
    let opts = feasible(s, c.options)
    // (lane W1: the first year's cards of a seat never offers a war that would likely be the realm's end: seed 1234's Gufal, 701)
    if (s.seatRules >= WAR_HONESTY_V && (st.dYear.length === 0 || st.dYear[0] === s.year) && s.pol !== null && opts.some((o) => warTarget(o) >= 0 && doomed(foesOf(s, s.pol!, st.polity, warTarget(o), () => true)))) opts = opts.filter((o) => warTarget(o) < 0)
    if (s.aims !== null && c.kind === DecisionKind.WarTurn) opts = telling(s, s.pol!, st, c, opts) // lane v11
    if ((opts.length < 2 && !over) || opts.every((o) => o.orders.length > 0) || opts.length > 8) continue
    if (c.kind === DecisionKind.Patronage && !masons(c) && st.newRows > 0) continue // (lane N3c: only in a year with no other matter)
    // merge r5: a story's card stands in for an ordinary one: a routine matter now due is left to the court, and its cooldown begins again
    if (!room && st.stories !== null && st.stories.owed >= 1 && !urgent && yieldsToStory(c.kind, c.info ?? -1, st.opts.ambitions?.[0] ?? -1)) { st.stories.owed -= 1; st.lastKind[c.kind] = s.year; continue }
    if (!room && st.rival !== null && st.rival.owed > 0 && (!urgent || warNoise(s, st, c)) && yieldsToRival(st, c)) { st.rival.owed -= 1; st.lastKind[c.kind] = s.year; continue } // lane Y2: nor beside the rival's
    if (!room && s.steer !== null && s.steer.owed > 0 && c.kind !== DecisionKind.WarTurn && !urgent && yieldsToRival(st, c)) { s.steer.owed -= 1; st.lastKind[c.kind] = s.year; continue } // lane Z1: nor beside the war's
    if (!room && st.quiet !== null && st.quiet.owed > 0 && !urgent && !counts(st, c) && c.kind !== DecisionKind.Revolt && yieldsToRival(st, c)) { st.quiet.owed -= 1; st.lastKind[c.kind] = s.year; continue } // lane v8a: nor beside what quiet years brought (lane v9a: but provinces that rise are never left to the court for that)
    if (!room && s.bind !== null && s.bind.owed > 0 && c.kind !== DecisionKind.Reckoning && !urgent && (yieldsToRival(st, c) || c.kind === DecisionKind.General || (c.kind === DecisionKind.Opening && (st.opts.ambitions?.[0] ?? -1) !== AmbitionKind.Unify))) { s.bind.owed -= 1; st.lastKind[c.kind] = s.year; continue } // lane Z2: nor beside the reckoning
    seenKind.add(c.kind)
    if (c.story) c.info = storyShown(s, st, c.story, st.dYear.length, opts.map((o) => o.key)) // lane ts0
    if (c.kind === DecisionKind.Rival) rivalShown(s, st, st.dYear.length) // lane Y2
    if (c.kind === DecisionKind.Ambition) st.goalAsked = s.year // lane Y2
    record(s, st, s.year, c, opts)
    if (c.kind === DecisionKind.WarTurn) steerShown(s, st.dYear.length - 1) // lane Z1
    if (over) peaceShown(s, st, st.dYear.length - 1) // lane v11
    st.newRows++
    if (c.kind !== DecisionKind.Patronage) blocking = true
  }
  if (blocking) st.lastCard = s.year // (lane N3c: the patronage card does not hold back the next matter)
}

/** lane Z2: the law's heir is grown and said to be a poor thing, another of the house is said to be a better one, and the ruler is no longer young. */
function slowHeir(s: HistoryState, ps: PolityState, R: NonNullable<HistoryState['rul']>, p: number): boolean {
  if (s.year - R.rBorn[R.cur[p]] < 45) return false
  const people = ps.pPeople[p], cog = R.cognatic[people] === 1, law = pickHeir(R, p, R.law[people], cog, s.year), o = p * RULERS.heirs
  if (law < 0) return false
  const w = heirWorth(s, p, R.hBorn[o + law])
  if (w > BIND.slow) return false
  const n = eligibleHeirs(R, p, s.year, HEIRS, cog)
  for (let j = 0; j < n; j++) if (HEIRS[j] !== law && s.year - R.hBorn[o + HEIRS[j]] >= RULERS.majority && heirWorth(s, p, R.hBorn[o + HEIRS[j]]) >= w + 0.5) return true
  return false
}
/** lane v8a: a routine card that quiet years neither put off nor stand in for: a chance of war, the great work a reign is for, and (lane v9a) the heir, whose naming keeps the crown from being disputed. */
const counts = (st: SeatState, c: Card): boolean => c.kind === DecisionKind.Opening || c.kind === DecisionKind.Heir || (c.kind === DecisionKind.Patronage && (st.opts.ambitions?.[0] ?? -1) === AmbitionKind.Monument)
/** lane Z1: the ordinary cards of a war under way that its own card tells better: a battle fought, the soldiers unpaid. */
const steerTells = (c: Card): boolean => c.kind === DecisionKind.Battle || (c.kind === DecisionKind.WarChest && c.info !== 1)
/** lane Y2: ordinary cards of the same year the rival's own tells better: an opening, a match or spies' news of the same realm, a march on the same town. */
const rivalReplaces = (c: Card, r: Card): boolean => c.subject === r.subject && (c.kind === DecisionKind.Opening || c.kind === DecisionKind.Match || c.kind === DecisionKind.Intelligence || c.kind === DecisionKind.FreeTown || c.kind === DecisionKind.ColdWar)
/** lane Y2: the urgent cards of a war that ask for little: the chest of a war just declared while the treasury is full, and a battle won. The war itself, its unpaid soldiers and its lost battles always come. */
function warNoise(s: HistoryState, st: SeatState, c: Card): boolean {
  if (c.kind === DecisionKind.WarChest) { const f = s.fin, p = st.polity; return c.info === 1 && f !== null && p < f.pcap && f.treas[p] >= 2 * f.revOrd[p] }
  const b = s.bat, i = c.subject
  return c.kind === DecisionKind.Battle && b !== null && (b.bAtt[i] === st.polity ? 0 : 1) === b.bWinner[i]
}
/** lane Y2: the routine matters a rival's card stands in for (and, of a war, warNoise's): a story's (stories/params.ts), and a free town unless the reign's ambition is won by it. */
function yieldsToRival(st: SeatState, c: Card): boolean {
  const a = st.opts.ambitions?.[0] ?? -1
  return yieldsToStory(c.kind, c.info ?? -1, a) || c.kind === DecisionKind.WarChest || c.kind === DecisionKind.Battle || (c.kind === DecisionKind.FreeTown && a !== AmbitionKind.Unify)
}

/**
 * lane N3: the same matter again (same kind, subject and detail) within SEAT.repeatYears is not put to the player again (a
 * Crisis: within SEAT.crisisRepeat, same cause): "A crisis at court" four times in 30 years with the same words was the
 * evaluator's loop.
 */
function repeats(st: SeatState, year: number, c: Card): boolean {
  const span = c.kind === DecisionKind.Crisis ? SEAT.crisisRepeat : SEAT.repeatYears
  for (let d = st.dYear.length - 1; d >= 0 && year - st.dYear[d] <= span; d--) {
    if (st.dKind[d] !== c.kind || st.dSubject[d] !== c.subject) continue
    // (lane N3d: a coup or a ruler fallen in battle, Crisis info >= 1000, is a matter of its own: only the same again is a repeat)
    if (c.kind === DecisionKind.Crisis && ((c.info ?? -1) >= 1000 || (st.dInfo[d] ?? -1) >= 1000)) { if ((st.dInfo[d] ?? -1) === (c.info ?? -1)) return true; continue }
    if (c.kind === DecisionKind.Crisis || c.kind === DecisionKind.Heir || (st.dInfo[d] ?? -1) === (c.info ?? -1)) return true
  }
  return false
}

/** lane W1: the realm an option declares war on (-1: none). */
const warTarget = (o: Option): number => { for (const [k, , t] of o.orders) if (k === OrderKind.War) return t; return -1 }

/** lane v10b: the answers of a card of a war that change how the war is fought, as the rules have them. */
function waysOf(s: HistoryState, ps: PolityState, p: number, c: Card, opts: readonly Option[]): { option: number; way: Way }[] {
  const out: { option: number; way: Way }[] = [], ask = c.kind === DecisionKind.WarTurn ? s.steer!.ask : null, trait = (x: number) => s.bat!.cTrait[x]
  if (ask !== null) opts.forEach((o, option) => {
    const war = ask.war
    if (o.key === SeatOptionKey.HoldLine) out.push({ option, way: { war, line: true } })
    else if (o.key === SeatOptionKey.HireMen) out.push({ option, way: { war, might: STEER.hired } })
    else if (o.key === SeatOptionKey.ChangeCaptain || o.key === SeatOptionKey.RansomOurs) out.push({ option, way: { war, trait: trait(o.orders[0][2]) } })
  })
  else if (c.kind === DecisionKind.WarOnUs) opts.forEach((o, option) => { if (o.key === SeatOptionKey.SeekAlly) { const war = ps.activeWars.find((x) => ps.wAtt[x] === c.subject && ps.wDef[x] === p) ?? -1; if (war >= 0) out.push({ option, way: { war, friend: true } }) } })
  return out
}

/** lane v11: the answers of a card of a war under way without those that change nothing the card could tell: the same chances, to a tenth, of more towns and of fewer as without them. */
function telling(s: HistoryState, ps: PolityState, st: SeatState, c: Card, opts: Option[]): Option[] {
  const x = outlookOf(s, ps, st.polity, -1, [], (z) => contacted(s, ps, st.people, z), false, waysOf(s, ps, st.polity, c, opts)), t = (y: number): number => Math.min(9, Math.max(1, Math.round(10 * y)))
  return opts.filter((o, i) => { const y = o.key === SeatOptionKey.RansomOurs ? undefined : x.ways.find((z) => z.option === i); return !y || t(y.win) !== t(x.as.win) || t(y.cost) !== t(x.as.cost) })
}

/** lane W1: the foes of the card's war (foes.ts), or on War is declared on us the attacker and the ally we could ask: what the court knows of them. */
function recordFoes(s: HistoryState, st: SeatState, c: Card, opts: Option[]): void {
  const ps = s.pol, p = st.polity
  if (ps !== null && p >= 0) {
    const known = (x: number) => contacted(s, ps, st.people, x)
    let foes: Foe[] = []
    const w = opts.find((o) => warTarget(o) >= 0)
    if (w) foes = foesOf(s, ps, p, warTarget(w), known).filter((f) => f.known)
    if (w && s.seatRules >= CHOICES_V) for (const f of foes) f.strength *= spread(ps, p) // (lane Y3: beside the army we could spare for one more war)
    else if (c.kind === DecisionKind.WarOnUs) {
      foes = foesOf(s, ps, p, c.subject, known).slice(0, 1)
      for (const o of opts) for (const [k, , t] of o.orders) if (k === OrderKind.Ally) foes.push({ polity: t, role: FoeRole.OurAlly, strength: armyOf(s, ps, p, t) / (ps.pMass[p] + 1e-9), mass: 0, capital: 0, shadow: 0, join: s.seatRules >= WAR_HONESTY_V ? callChance(s, ps, p, c.subject, t) : -1, known: true })
    }
    // (lane Y3, link version 6: any realm a card would ask to be our ally, and the chance it swears)
    if (s.seatRules >= CHOICES_V && c.kind !== DecisionKind.WarOnUs) for (const o of opts) for (const [k, , t] of o.orders) if (k === OrderKind.Ally) foes.push({ polity: t, role: FoeRole.OurAlly, strength: armyOf(s, ps, p, t) / (ps.pMass[p] + 1e-9), mass: 0, capital: 0, shadow: 0, join: answerChance(s, ps, p, t), known: true })
    if (s.aims !== null) for (const f of foes) if (f.polity >= 0 && f.role !== FoeRole.OurAlly) f.strength = armyOf(s, ps, p, f.polity) / (ps.pMass[p] + 1e-9) * (w ? spread(ps, p) : 1) // lane v11: the armies the odds read
    // (a march: the free town, how strong its walls and people stand against what we could bring, and the captains' reckoning of the day)
    for (const o of opts) for (const [k, , t] of o.orders) if (k === OrderKind.March) { const [r] = marchFront(s, ps, p, t); foes.push({ polity: -1, role: FoeRole.Town, strength: r > 0 ? 1 / r : 99, mass: 0, capital: 0, shadow: 0, join: marchChance(r), known: true }) }
    // lane Z1 (link version 7): what the war is worth, told before it (foes.ts warOdds); and on War is declared on us the chance a year that our capital falls (the rival's war passes it by)
    const Z = s.steer !== null, o1 = Z && w ? warOdds(s, ps, p, warTarget(w)) : null
    const o2 = Z && !w && c.kind === DecisionKind.WarOnUs ? warOddsOnUs(s, ps, p, c.subject) : null // lane Z1b
    const spared = s.rival !== null && s.rival.war >= 0 && c.kind === DecisionKind.WarOnUs && ps.wAtt[s.rival.war] === c.subject && ps.wEnd[s.rival.war] < 0
    // lane v10b (link version 10): all our wars in one reckoning, on every card of a war; the risk word reads it with the chance that a friend of theirs comes counted in
    let o3: Outlook | null = null
    if (Z && st.outlooks !== null && (w || c.kind === DecisionKind.WarOnUs || c.kind === DecisionKind.WarTurn)) {
      const x = outlookOf(s, ps, p, st.dYear.length - 1, w ? foes : [], known, c.kind === DecisionKind.WarOnUs, waysOf(s, ps, p, c, opts))
      if (x.foes.length > 0) { st.outlooks.push(x); o3 = blended(x, foes) }
    }
    // lane words10: what weighs in them, for the card's words (pure reads; in no hash)
    if (Z && (w || c.kind === DecisionKind.WarOnUs || c.kind === DecisionKind.WarTurn)) {
      const y = warWhy(s, ps, p, st.dYear.length - 1, w ? [warTarget(w)] : [], { strike: !!w, onUs: c.kind === DecisionKind.WarOnUs }, w ? -1 : c.subject)
      if (y !== null) st.warWhys.push(y)
    }
    if (Z) {
      let town = -1
      for (const o of opts) for (const [k, , t] of o.orders) if (k === OrderKind.March) town = t
      const x = c.kind === DecisionKind.Rival ? s.rival?.cur ?? null : null, march = town >= 0 ? marchWhy(s, ps, p, town) : [], hold = x !== null && x.kind === RivalKind.Realm && x.want >= 0 && ps.polity[x.want] === p ? holdWhy(s, ps, p, x.polity, x.want) : []
      if (march.length + hold.length > 0) {
        const d = st.dYear.length - 1, last = st.warWhys[st.warWhys.length - 1], y = last?.d === d ? last : { d, year: s.year, foe: -1, causes: [], spies: 0 }
        if (y !== last) st.warWhys.push(y)
        if (march.length) y.march = march
        if (hold.length) y.hold = hold
      }
    }
    for (const f of foes) { const t = f.role === FoeRole.Target; const o = o3 ?? o1 ?? o2; st.foeCost.push(o !== null && t ? o.cost : -1); st.foeWin.push(o !== null && t ? o.win : -1) }
    for (const f of foes) { st.foePolity.push(f.polity); st.foeRole.push(f.role); st.foeStrength.push(f.strength); st.foeJoin.push(f.join)
      // (lane Y3, link version 6: 1 + the chance in 100, a year, that it takes our capital in this war)
      if (Z && c.kind === DecisionKind.WarOnUs && f.role === FoeRole.Target) { st.foeNear.push(f.capital <= 0 || spared ? 0 : 1 + Math.round(100 * gateFalls(gateDanger(s, ps, f.polity, p, true), true))); continue }
      st.foeNear.push(f.capital <= 0 ? 0 : 1 + (s.seatRules >= CHOICES_V && w && f.role !== FoeRole.OurAlly && f.role !== FoeRole.Town ? Math.round(100 * (Z ? gateFalls(gateDanger(s, ps, f.polity, p), false) : gateDanger(s, ps, f.polity, p))) : 0)) }
  }
  st.foeStart.push(st.foePolity.length)
}

const riskOf = (key: number): number => OPTION_RISK[key] ?? STORY_RISK[key] ?? 0.5

function record(s: HistoryState, st: SeatState, year: number, c: Card, opts: Option[]): void {
  st.dYear.push(year); st.dKind.push(c.kind); st.dPolity.push(st.polity); st.dSubject.push(c.subject); st.dPlace.push(c.place)
  st.dInfo.push(c.info ?? -1)
  // lane N3: the HUD row and the heirs of the house now (what the dashboard and the card's stakes read)
  const at = st.hud.length
  for (let i = 0; i < HUD_N; i++) st.hud.push(NaN)
  hudRow(s, st.polity, st.hud, at)
  const R = s.rul, p = st.polity
  if (R !== null && p >= 0 && p < R.pcap) {
    for (let j = 0; j < R.hN[p]; j++) {
      const i = p * RP.heirs + j
      if (R.hDeath[i] <= year) continue // (alive now: the court knows who lives, not who will die)
      st.heirBorn.push(R.hBorn[i]); st.heirFlags.push((R.hFemale[i] ? 1 : 0) | (R.hLegit[i] ? 2 : 0) | (R.hChild[i] ? 4 : 0))
    }
  }
  st.heirStart.push(st.heirBorn.length)
  recordFoes(s, st, c, opts) // lane W1
  bindShown(s, st, st.dYear.length - 1, c.kind, c.info ?? -1) // lane Z2
  if (c.kind === DecisionKind.Heir && R !== null && p >= 0) { st.heirReign = R.cur[p]; st.heirLaw = c.info ?? -1 }
  // how divisive (the kind's, a little more with more roads to choose from), and a cautious court's pick (the least risky option)
  const div = (isStoryKind(c.kind) ? STORY_DIVISIVE : DIVISIVE[c.kind]) + (opts.length >= 3 && c.kind !== DecisionKind.Tidings ? 0.05 : 0)
  st.dDiv.push(div > 1 ? 1 : div)
  let pick = 0
  for (let i = 1; i < opts.length; i++) if (riskOf(opts[i].key) < riskOf(opts[pick].key)) pick = i
  if (c.kind === DecisionKind.WarTurn) pick = steerCourt(s, opts) // lane Z1
  if (c.kind === DecisionKind.Tidings) pick = opts.length - 1 // lane v8a: left a matter of quiet years, the court lets it be
  if (c.kind === DecisionKind.Reckoning) pick = bindCourt(opts, c.info ?? -1) // lane Z2
  // (lane N3b: left the looming Overlord card, the court bows and pays on: the realm's end is the deferral's, not the court's daring)
  if (c.kind === DecisionKind.Overlord && c.info === 1) { const kp = opts.findIndex((o) => o.key === SeatOptionKey.KeepPaying); if (kp >= 0) pick = kp }
  // (lane R1: left the absorption warning, the court bows: Keep paying, or Endure before a neighbour)
  if (c.kind === DecisionKind.Overlord && c.info === 7) { const kp = opts.findIndex((o) => o.key === SeatOptionKey.KeepPaying || o.key === SeatOptionKey.Endure); if (kp >= 0) pick = kp }
  // (lane ts0: left a story's matter, the body that decides lets it be: the option without orders that takes nothing back)
  if (c.kind === DecisionKind.Rival) pick = opts.length - 1 // (lane Y2: left the rival, the court waits: the option without orders)
  if (c.story) pick = Math.max(0, opts.findIndex((o) => o.orders.length === 0 && !c.story!.card.options.find((x) => x.key === o.key)?.effects?.some((e) => e[0] === 'reclaim')))
  st.dCourt.push(pick)
  st.lastKind[c.kind] = year
  for (const o of opts) {
    st.optKey.push(o.key)
    for (const [k, a, t] of o.orders) { st.orderKind.push(k); st.orderActor.push(a); st.orderTarget.push(t) }
    st.orderStart.push(st.orderKind.length)
  }
  st.optStart.push(st.optKey.length)
}

