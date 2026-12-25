// seat: lane Y2, the rival (link version 6, RIVAL_V). AI play-test #5: "Rule a kingdom" had no one to rule against, and in 269 years
// nobody declared war on the player. The causes (runs/y2): a realm declares war only on one it already overmatches at the border
// (polity/war.ts smoothstep(1, 2, advantage)), and a player takes the greatest realm in reach; the curated throne borders no realm.
//
// So one neighbour is singled out. It is always someone the record knows, with a cause the record bears out (RivalWhy) and a thing it
// wants (a border town): a neighbouring ruler; a free town's leader; failing both, a lord of a restive town of the realm's own.
//   it asks (a card), raids, stirs a town up, finds itself an ally of ours to turn; its anger (heat) grows with each refusal;
//   when it is strong enough at the border, or we are at war, in crisis or worn, it gathers an army (a card a year or more ahead: the
//   threat is foreseen), and then marches or thinks better of it, by chances the card tells and our answer moves;
//   the town it wants can be made ready (walled, the levies called up, an ally found), each step told with its odds (holdChance) and each
//   counting in the fighting there (rivalStand): a ruler who prepares holds against twice his strength about as often as not;
//   its war is for that town: it ends when the town is taken, or has held for two summers, and its army leaves our capital alone
//   (rivalSpares: a rival four times our strength took the capital, and 24 towns with it, in a war over one of them);
//   its ruler dies, and the heir takes the quarrel up or lets it drop.
// It ends beaten, bought, wed, outlived, or with what it wanted (RivalEnd); years later another comes.
//
// This is the seat's one pass that changes the history: only in a seated run of link version 6 or later, from the seat's year on,
// with a stream of its own ('history-rival'). Unseated histories and older links never come here (HistoryState.rival null).
import { DecisionKind, EventType, GrievanceKind, OrderKind, OrderReason, OrderStatus, RevoltCause, RivalAct as A, RivalEnd as E, RivalKind as Kd, RivalStage as St, RivalWhy as W, SeatOptionKey as K, WarKind, WarOutcome, describeOrderKinds } from '../../../contract.ts'
import type { SeatRival } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'
import type { HistoryState } from '../state.ts'
import { logEvent } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, inCrisis, localOf, projAt, setPolity } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { ALLIANCE, OATH, POLITY, WALLS, WAR } from '../polity/params.ts'
import { relIdx } from '../polity/relations.ts'
import { bound } from '../polity/policy.ts'
import { ally, allied, overlordOf } from '../polity/bonds.ts'
import { closeWar, declare, strikeOn } from '../polity/war.ts'
import { buildWalls, spike } from '../polity/danger.ts'
import { grudge, strongestGrievance } from '../polity/grievances.ts'
import { put } from '../polity/grudgeState.ts'
import { tied } from '../rulers/marriage.ts'
import { MARRIAGE } from '../rulers/params.ts'
import { rulerWar } from '../rulers/system.ts'
import { polityFaith } from '../religion/system.ts'
import { believedMass } from '../beliefs/system.ts'
import { finCredit, finRevOrd, finSpend } from '../finance/hooks.ts'
import { whyPending } from '../why.ts'
import { orderCheck } from '../orders/system.ts'
import { ORDERS } from '../orders/params.ts'
import { marchFront } from '../orders/march.ts'
import { callChance, callableAlly } from '../orders/allyCall.ts'
import { linkAlly } from '../polity/oaths.ts'
import { strikeBlocked } from '../orders/strike.ts'
import type { OrdersState } from '../orders/state.ts'
import { DeferenceCause, addDeference, deferenceOf, deferenceRelease } from '../rulers/deference.ts'
import type { SeatState } from './state.ts'
import { chestOf } from './bind.ts' // lane Z2
import { BIND } from './bindParams.ts' // lane Z2
import { SEAT } from './params.ts'
import { doomed, foesOf } from './foes.ts'
import { deathChance } from './hud.ts'
import { borderAdvantage, contacted, type Card, type Option } from './watch.ts'
import { QUIET_V, TIDINGS_V } from '../presets.ts' // lane v8a, lane v9a

export const RIVAL = {
  /** Years between two rivals; between a rival's moves (one way or another, sooner under a warlike ruler); a card not shown within `wait` years is let go. */
  rest: [12, 24], move: [4, 9], moveRealm: [3, 7], wait: 3,
  /** It gathers an army from this much anger on (`weak`: when we are at war, in crisis or worn), at this advantage at the border (advWeak then). */
  heat: 3, heatWeak: 2, adv: 0.5, advWeak: 0.35, worn: 0.5,
  /** The chance it marches once gathered; times these when the town is walled, when we have found an ally, and below parity at the border; and the years from the news of it to the march. */
  march: 0.85, walls: 0.75, ally: 0.7, under: 0.85, years: 2,
  /** A free town's call to the town it wants, or a lord's rising: the chance it breaks away; below UNREST's line; with a garrison. */
  call: 0.6, calm: 0.55, garrison: 0.4,
  /** Its war ends when it holds the town it came for, or this many of ours; or, beaten, when after `hold` years it has nothing to show. The levies called up: the chance it marches. */
  towns: 2, hold: 2, levies: 0.8,
  /** The town it wants made ready, in the fighting there (rivalStand): walled or ditched and garrisoned, the levies called up (and the share of the capital's strength they bring to a far town), an ally in the field. What the works cost (years of revenue), and the years until they are stone. */
  standWalls: 1.8, standLevies: 1.6, levyMarch: 0.5, standFriend: 1.2, works: 0.5, stone: 2,
  /** Held: the neighbours' rivalry with us, our towns' unrest and the others' hold on the throne (deference) times these; its army's exhaustion; the years added before anyone tries us again; the ransom of its captives, in years of its own revenue. */
  heldRival: 0.75, heldUnrest: 0.8, heldAuthority: 0.6, heldWorn: 0.3, heldRest: 10, heldRansom: 0.5,
  /** What it asks for peace: years of the crown's revenue, more each time; without finance this share of the capital's wealth a year of it. A dowry's and a crowning gift's share. */
  price: 1.25, again: 0.75, share: 0.12, dowry: 0.5, gift: 0.5,
  /** A dowry softens the old anger (the pair's rivalry times this) before their court answers; a match is offered from this chance on. An heir of the first years always takes the quarrel up. */
  soften: 0.5, matchMin: 0.15, young: 8,
  /** Years a payment keeps it quiet; years between two cards of its asking, and after which an heir's coming is one. */
  quiet: 13, ask: 15, heir: 12,
  /** lane v9a (link version 9): the years between two cards of its asking (not many more than before: each asking is a chance to buy it off), of its heirs, and between two rivals. lane v8a (link version 8): how often one town is asked for within `memory` years before it looks at another, or stops asking and arms. */
  askLater: 18, heirLater: 20, /** lane v11: further apart still, as the ends of wars and the ambition have cards now */ ask11: 23, heir11: 25, restLater: [20, 34], times: 2, memory: 60,
  /** A free town (people) that can lead a quarrel, a lord's town. */
  town: 150, lord: 300,
  /** Unrest its men stir up; the authority a town given up costs. */
  stir: 0.15, yieldDefer: 0.6,
} as const

/** The seat's rivals and the one now (its private memory). */
export interface RivalState {
  rng: Rng
  runs: SeatRival[]
  cur: SeatRival | null
  /** Year the next one may rise. */
  nextRise: number
  heat: number
  next: number
  quiet: number
  paid: number
  /** Year it gathered (-1), and what we answered: a garrison or walls, an ally sought. */
  muster: number
  guard: number
  levies: number
  /** The town ditched and garrisoned at our word (-1) and since when; the realm that gave us its word (-1); the second card of this army was asked. */
  works: number
  worksYear: number
  friend: number
  eve: boolean
  sought: number
  /** The war between us now (-1), the wars looked at so far, and the last year it had a border with us. */
  war: number
  wars: number
  near: number
  /** A card it asks for (stage, since when), and the year of its last card. */
  ask: number
  askYear: number
  lastCard: number
  /** Ordinary cards its cards still stand in for (seat/watch.ts). */
  owed: number
  /** The year a match with a realm was declined (Match and Rival cards). */
  declined: Map<number, number>
}

export const createRival = (rng: Rng, from: number): RivalState => ({
  rng, runs: [], cur: null, nextRise: from + 1, heat: 0, next: 0, quiet: -1, paid: 0, muster: -1, guard: -1, levies: -1, works: -1, worksYear: 0, friend: -1, eve: false, sought: -1, war: -1, wars: 0, near: 0, ask: -1, askYear: 0, lastCard: -1000, owed: 0, declined: new Map(),
})

const span = (rng: Rng, [a, b]: readonly number[]): number => a + Math.floor(rng.next() * (b - a + 1))
const owner = (ps: PolityState, id: number): number => (id >= 0 && id < ps.polity.length ? ps.polity[id] : -1)

function note(s: HistoryState, T: RivalState, act: number, town = -1, n = -1): void {
  const x = T.cur!
  x.log.push({ year: s.year, act: act as SeatRival['log'][number]['act'], town, n })
  if (act === A.Raid || act === A.RaidFailed || act === A.Stir || act === A.Muster || act === A.BackDown || act === A.Heir || act === A.Crowned || act === A.RoseFailed || act === A.Paid || act === A.Held) {
    s.events.push({ year: s.year, type: EventType.RivalActed, settlement: town >= 0 ? town : x.town, other: s.pol!.pCapital[x.us], value: T.runs.indexOf(x), extra: act })
  }
}

function finish(s: HistoryState, T: RivalState, outcome: number): void {
  const x = T.cur
  if (x === null) return
  x.end = s.year
  x.outcome = outcome
  s.events.push({ year: s.year, type: EventType.RivalEnded, settlement: x.town, other: s.pol !== null ? s.pol.pCapital[x.us] : -1, value: T.runs.indexOf(x), extra: outcome })
  T.cur = null
  T.nextRise = s.year + span(T.rng, s.seatRules >= TIDINGS_V ? RIVAL.restLater : RIVAL.rest)
  T.ask = -1; T.muster = -1; T.war = -1; T.levies = -1; T.works = -1; T.friend = -1
}

/** The seat is lost, or another realm is its: the rivalry ends with it. */
/** Its army passes our town v by, the capital always and any other while the town it wants can be reached: polity/war.ts campaignFront (p the side that strikes, q the side struck). */
export const rivalSpares = (s: HistoryState, ps: PolityState, T: RivalState, p: number, q: number, v: number): boolean => {
  const x = T.cur
  if (x === null || x.polity !== p || x.us !== q || T.war < 0 || ps.wAtt[T.war] !== p || ps.wEnd[T.war] >= 0) return false
  return v === ps.pCapital[q] || (v !== x.want && x.want >= 0 && ps.polity[x.want] === q && (ps.gNb[x.want] ?? []).some((u) => ps.polity[u] === p && s.abandoned[u] < 0))
}

/** War w is its war on us and ends with nothing taken and the town still ours, and it was not we who asked for terms: it goes home, and dictates none (polity/war.ts closeWar; a spent defender's treaty made us its tributary after a battle won). */
export const rivalFoiled = (s: HistoryState, ps: PolityState, T: RivalState, w: number): boolean => {
  const x = T.cur, ox = s.orders
  if (x === null || T.war !== w || ps.wAtt[w] !== x.polity || ps.wDef[w] !== x.us || ps.wTaken[w] > 0 || x.hold < 0 || owner(ps, x.want) !== x.us || ps.pEnded[x.us] >= 0) return false
  return ox === null || !ox.active.some((k) => (ox.kind[k] === OrderKind.Peace || ox.kind[k] === OrderKind.Submit) && ox.actor[k] === x.us && ox.target[k] === x.polity)
}

/** What was done for the town it wants: walls or a ditch and a garrison, the levies, an ally in the field. */
export interface Ready { walled: boolean; levies: boolean; friend: boolean }
/** Town v's defence D (its realm q) made ready: the levies bring part of what the realm has at its capital to a far town (levyMarch), and each thing done multiplies the whole. */
export function madeReady(s: HistoryState, ps: PolityState, q: number, v: number, D: number, as: Ready): number {
  if (as.levies) { const more = projAt(ps, q, 0) - projAt(ps, q, ps.dist[v]); if (more > 0) D += RIVAL.levyMarch * more * ps.defense[s.cell[v]] }
  return D * (as.walled ? RIVAL.standWalls : 1) * (as.levies ? RIVAL.standLevies : 1) * (as.friend ? RIVAL.standFriend : 1)
}
/** The defence of the town it wants in its war, as we made it ready (D as it is: another town, another war). A seated run's own term; polity/war.ts strike. */
export const rivalStand = (s: HistoryState, ps: PolityState, T: RivalState, p: number, q: number, v: number, D: number): number => {
  const x = T.cur
  if (x === null || x.polity !== p || x.us !== q || v !== x.want || T.war < 0 || ps.wAtt[T.war] !== p || ps.wEnd[T.war] >= 0) return D
  return madeReady(s, ps, q, v, D, { walled: ready(ps, T, v), levies: T.levies >= 0, friend: T.friend >= 0 && atWar(ps, T.friend, p) })
}
/** The town is walled, or ditched and garrisoned at our word. */
const ready = (ps: PolityState, T: RivalState, v: number): boolean => v >= 0 && (ps.walls[v] > 0 || T.works === v)

/** The chance the town it wants is still ours when its war is over (RIVAL.hold campaigns), were it to come now with us standing as given. */
function holdChance(s: HistoryState, ps: PolityState, x: SeatRival, walled: boolean, levies: boolean, friend: boolean): number {
  if (x.want < 0) return 0
  const T = s.rival!
  let r = strikeOn(s, ps, x.polity, x.us, x.want, { walled, levies, friend })
  if (friend && !(T.friend >= 0 && atWar(ps, T.friend, x.polity))) r /= 1 + POLITY.multiWar * Math.max(1, ps.pWars[x.polity]) // (its army on two fronts: polity/state.ts projAt)
  let c = 1
  // (r to the power 1.5, not war.ts's 2: commanders, weather and surprise even a battle out, and the captains know it. Measured on 161 such wars: told 0.93, held 0.84)
  for (let k = 0; k < RIVAL.hold; k++) { c *= 1 / (1 + r * Math.sqrt(r)); if (ps.walls[x.want] > 0) r *= WAR.siegeAttrition }
  return c
}

/** The seat's realm and its rival's (either order): their wars are declared here or by a card, never by polity/war.ts declarations. */
export const rivalPair = (T: RivalState, a: number, b: number): boolean => {
  const x = T.cur
  return x !== null && x.kind === Kd.Realm && ((x.us === a && x.polity === b) || (x.us === b && x.polity === a))
}

export const rivalSwept = (s: HistoryState, st: SeatState): void => { if (st.rival !== null) finish(s, st.rival, E.Swept) }

// --- Who it is ---------------------------------------------------------------------------------------------------------------

/** The town of ours q's border weighs on most (its people times q's power there over ours), never the capital; -1 none. */
export function borderTown(s: HistoryState, ps: PolityState, p: number, q: number, but = -1): number {
  const r = relIdx(ps, p, q)
  if (r < 0) return -1
  const e = ps.relEdges[r]
  let best = -1, bw = 0
  for (let k = 0; k < e.length; k += 3) {
    const u = ps.polity[e[k]] === p ? e[k] : e[k + 1], v = u === e[k] ? e[k + 1] : e[k]
    if (ps.polity[u] !== p || ps.polity[v] !== q || u === ps.pCapital[p] || u === but || s.outpost[u]) continue
    const x = projAt(ps, q, ps.dist[v] + e[k + 2]) / (projAt(ps, p, ps.dist[u]) + localOf(s, ps, u) + 1e-9)
    const w = s.pop[u] * (0.3 + (x > 2 ? 2 : x))
    if (w > bw) { bw = w; best = u }
  }
  return best
}

/** The town of ours next to town v (the most restive, then the largest), never the capital; -1 none. */
function townBeside(s: HistoryState, ps: PolityState, p: number, v: number): number {
  let best = -1, bw = 0
  for (const u of ps.gNb[v] ?? []) {
    if (owner(ps, u) !== p || u === ps.pCapital[p] || s.outpost[u] || s.abandoned[u] >= 0) continue
    const w = s.pop[u] * (0.3 + ps.unrest[u])
    if (w > bw) { bw = w; best = u }
  }
  return best
}

interface Pick { kind: number; polity: number; town: number; why: number; whyYear: number; whyAt: number; want: number; score: number; strength: number }

/** What p and q have against each other, by the record: [why, its year, a place or a faith, its weight]. */
function cause(s: HistoryState, ps: PolityState, T: RivalState, p: number, q: number): [number, number, number, number] {
  const og = ps.og, R = s.rul
  let best: [number, number, number, number] = [W.Border, -1, -1, 1.5]
  const take = (why: number, year: number, at: number, w: number) => { if (w > best[3]) best = [why, year, at, w] }
  if (og !== null) for (const i of og.gActive) {
    if (og.gEnd[i] >= 0) continue
    const kind = og.gKind[i], v = og.gSite[i], y = og.gYear[i]
    const town = kind === GrievanceKind.TownConquered || kind === GrievanceKind.CapitalTaken || kind === GrievanceKind.TownSacked
    if (og.gWronged[i] === q && og.gOffender[i] === p) {
      if (town && v >= 0 && owner(ps, v) === p) take(W.WeTook, y, v, 5 + og.gW[i])
      else if (kind === GrievanceKind.TruceBroken || kind === GrievanceKind.AllyBetrayed) take(W.Oath, y, -1, 4)
    } else if (og.gWronged[i] === p && og.gOffender[i] === q && town && v >= 0 && owner(ps, v) === q) take(W.TheyTook, y, v, 5.2 + og.gW[i])
  }
  if (ps.pParent[q] === p) take(W.TheyBroke, ps.pFounded[q], -1, 5)
  if (ps.pParent[p] === q) take(W.WeBroke, ps.pFounded[p], -1, 5)
  if (T.declined.has(q) && s.year - T.declined.get(q)! <= 15) take(W.Refused, T.declined.get(q)!, -1, 4.6)
  if (R !== null && q < R.pcap && p < R.pcap && R.cur[q] >= 0 && R.cur[p] >= 0 && R.rDyn[R.cur[q]] >= 0 && R.rDyn[R.cur[q]] === R.rDyn[R.cur[p]]) take(W.Kin, R.rAcc[R.cur[q]], -1, 4)
  const r = relIdx(ps, p, q)
  if (r >= 0 && ps.relLastWar[r] >= 0 && s.year - ps.relLastWar[r] <= 60) take(W.OldWar, ps.relLastWar[r], -1, 3)
  const rel = s.rel
  if (rel !== null) { const a = polityFaith(s, rel, p), b = polityFaith(s, rel, q); if (a >= 0 && b >= 0 && a !== b) take(W.Faith, -1, b, 2.5) }
  return best
}

/** The rival that would rise against p now: the neighbour with the best cause who could make itself felt; null when no one could. */
function pickRival(s: HistoryState, st: SeatState, ps: PolityState, p: number): Pick | null {
  const T = st.rival!, k = st.people
  const last = T.runs.length > 0 ? T.runs[T.runs.length - 1] : null
  const out: Pick[] = []
  let felt = false // (a neighbouring realm that could be felt: a free town that never did us harm then gives way to it)
  for (let r = 0; r < ps.relA.length; r++) {
    const a = ps.relA[r], b = ps.relB[r]
    if (a !== p && b !== p) continue
    const q = a === p ? b : a
    if (ps.pEnded[q] >= 0 || ps.relEdges[r].length === 0 || bound(ps, p, q) || allied(ps, p, q) || atWar(ps, p, q) || !contacted(s, ps, k, q) || (s.rul !== null && tied(s.rul, p, q))) continue
    const m = ps.pMass[q] / (ps.pMass[p] + 1e-9)
    const [why, whyYear, whyAt, w] = cause(s, ps, T, p, q)
    if (m >= 0.12) felt = true
    // (one who could be felt: not a village of a realm, nor one that would only swallow us)
    const f = m < 0.12 ? 0.2 : m < 0.35 ? 0.6 : m <= 2 ? 1.5 : m <= 4 ? 0.9 : 0.5
    // (lane v8a: nor does the next rival begin with the town the last one asked for)
    const old = s.seatRules >= QUIET_V && why !== W.WeTook ? borderTown(s, ps, p, q) : -1, other = old >= 0 && askedFor(T, old, s.year) >= RIVAL.times ? borderTown(s, ps, p, q, old) : -1
    const want = why === W.WeTook ? whyAt : other >= 0 ? other : borderTown(s, ps, p, q)
    out.push({ kind: Kd.Realm, polity: q, town: ps.pCapital[q], why, whyYear, whyAt, want, score: w * f * (0.8 + 0.4 * Math.min(1, ps.relR[r])) * (last !== null && last.polity === q ? 0.5 : 1), strength: believedMass(s, ps, p, q) / (ps.pMass[p] + 1e-9) })
  }
  const ox = s.orders, seen = new Set<number>()
  for (const u of s.living) {
    if (owner(ps, u) !== p) continue
    for (const v of ps.gNb[u] ?? []) {
      if (seen.has(v)) continue
      seen.add(v)
      if (owner(ps, v) >= 0 || s.abandoned[v] >= 0 || s.outpost[v] || s.pop[v] < RIVAL.town || s.know.known[k * s.terrain.cellCount + s.cell[v]] < 0) continue
      const r = marchFront(s, ps, p, v)[0]
      let why: number = W.Free, whyYear = -1, w = felt ? 0.7 : 1.4
      for (let e = s.events.length - 1; e >= 0 && s.events[e].year > s.year - 60; e--) { const x = s.events[e]; if (x.type === EventType.Revolt && x.settlement === v && x.other === ps.pCapital[p]) { why = W.RoseFree; whyYear = x.year; w = 3.5; break } }
      if (ox !== null) for (let i = 0; i < ox.n; i++) if (ox.kind[i] === OrderKind.March && ox.actor[i] === p && ox.target[i] === v && ox.status[i] === OrderStatus.Failed && ox.acted[i] > s.year - 60) { why = W.Marched; whyYear = ox.acted[i]; w = 4 }
      const want = townBeside(s, ps, p, v)
      if (want < 0) continue
      out.push({ kind: Kd.Town, polity: -1, town: v, why, whyYear, whyAt: -1, want, score: w * (r < 0.8 ? 1.5 : r < 2 ? 1.2 : 0.7) * (last !== null && last.town === v ? 0.5 : 1), strength: r > 0 ? 1 / r : 9 })
    }
  }
  if (out.length === 0) for (const v of s.living) {
    if (owner(ps, v) !== p || v === ps.pCapital[p] || s.outpost[v] || s.pop[v] < RIVAL.lord) continue
    const taken = ps.conqueredAt[v] >= 0 && s.year - ps.conqueredAt[v] <= 60, other = s.people[v] !== ps.pPeople[p]
    const why = taken ? W.Taken : other ? W.Foreign : W.Restive
    if (why === W.Restive && ps.unrest[v] < 0.2) continue
    out.push({ kind: Kd.Lord, polity: -1, town: v, why, whyYear: taken ? ps.conqueredAt[v] : -1, whyAt: -1, want: v, score: (taken ? 2 : other ? 1.5 : 1) * (0.3 + ps.unrest[v]) * s.pop[v], strength: localOf(s, ps, v) / (ps.pMass[p] + 1e-9) })
  }
  let best: Pick | null = null
  for (const x of out) if (best === null || x.score > best.score) best = x
  return best
}

function rise(s: HistoryState, st: SeatState, ps: PolityState, p: number): void {
  const T = st.rival!, R = s.rul
  const x = pickRival(s, st, ps, p)
  if (x === null) { T.nextRise = s.year + 2; return }
  const ruler = x.polity >= 0 && R !== null && x.polity < R.pcap ? R.cur[x.polity] : -1
  const born = ruler >= 0 ? R!.rBorn[ruler] : s.year - 28 - Math.floor(T.rng.next() * 18)
  const run: SeatRival = {
    kind: x.kind as SeatRival['kind'], us: p, polity: x.polity, town: x.town, ruler, born, female: ruler >= 0 ? R!.rFemale[ruler] === 1 : T.rng.next() < 0.3, heirs: 0,
    start: s.year, end: -1, outcome: 0, why: x.why as SeatRival['why'], whyYear: x.whyYear, whyAt: x.whyAt, want: x.want, strength: x.strength, hold: -1, gain: 0, ransom: 0, log: [], cards: [],
  }
  T.runs.push(run)
  T.cur = run
  T.heat = x.why === W.Border || x.why === W.Free || x.why === W.Faith || x.why === W.Restive ? 1 : 2
  T.next = s.year + span(T.rng, x.kind === Kd.Realm ? RIVAL.moveRealm : RIVAL.move)
  T.quiet = -1; T.paid = 0; T.muster = -1; T.guard = -1; T.sought = -1; T.war = -1; T.near = s.year
  T.wars = ps.wAtt.length
  T.ask = St.Demand; T.askYear = s.year
  s.events.push({ year: s.year, type: EventType.RivalRose, settlement: run.town, other: ps.pCapital[p], value: T.runs.length - 1, extra: run.why })
  note(s, T, A.Demand, run.want)
}

// --- What it does ------------------------------------------------------------------------------------------------------------

/** The chance riders from u get into v. */
function raidChance(s: HistoryState, ps: PolityState, u: number, v: number): number {
  const L = ps.asab[u] * ps.str[u]
  // (a raid is over before the realm's army comes: the town's own defenders, and a third of what the realm could bring)
  const q = owner(ps, v)
  const D = localOf(s, ps, v) + (q >= 0 && ps.dist[v] < FAR ? 0.33 * projAt(ps, q, ps.dist[v]) : 0)
  const P = owner(ps, u), M = P >= 0 && ps.dist[u] < FAR ? 0.33 * projAt(ps, P, ps.dist[u]) : 0
  return ((L + M) * (L + M)) / ((L + M) * (L + M) + D * D + 1e-12)
}
/** Riders from u at v's gates (as polity/war.ts raids: a fifth of its wealth, one in a hundred of its people), true when they got in. `rng`: whose draw. */
function raid(s: HistoryState, ps: PolityState, rng: Rng, u: number, v: number): boolean {
  if (rng.next() >= raidChance(s, ps, u, v)) { s.pop[u] -= WAR.raidFail * s.pop[u]; return false }
  const take = WAR.raidWealth * s.wealth[v]
  s.wealth[v] -= take
  s.wealth[u] += take
  s.pop[v] -= WAR.raidPop * s.pop[v]
  spike(ps, v, WAR.raidDanger)
  return true
}

/** The nearest pair of towns across the border: [its town, ours] (`want` first when it stands there); [-1, -1] none. */
function frontOf(s: HistoryState, ps: PolityState, x: SeatRival): [number, number] {
  const p = x.us
  if (x.kind === Kd.Town) return [x.town, x.want >= 0 && owner(ps, x.want) === p ? x.want : townBeside(s, ps, p, x.town)]
  if (x.kind !== Kd.Realm) return [-1, -1]
  const r = relIdx(ps, p, x.polity)
  let a = -1, b = -1
  if (r >= 0) for (let k = 0, e = ps.relEdges[r]; k < e.length; k += 3) {
    const u = ps.polity[e[k]] === p ? e[k] : e[k + 1], v = u === e[k] ? e[k + 1] : e[k]
    if (ps.polity[u] !== p || ps.polity[v] !== x.polity || s.outpost[u] || s.outpost[v]) continue
    if (b < 0 || u === x.want || (b !== x.want && s.wealth[u] > s.wealth[b])) { a = v; b = u }
  }
  return [a, b]
}

/** It could go to war with us now: a border, no truce or bond, free hands; and strong enough there (or we are weak enough). The advantage it has, 0 when it could not. */
function couldMarch(s: HistoryState, ps: PolityState, x: SeatRival): number {
  const p = x.us, q = x.polity, r = relIdx(ps, p, q)
  // (no town of ours at its border but the capital: nothing to come for, and nothing we could make ready)
  if (x.want < 0 || r < 0 || ps.relEdges[r].length === 0 || s.year < ps.relTruce[r] || bound(ps, p, q) || allied(ps, p, q) || atWar(ps, p, q) || ps.pWars[q] >= WAR.maxWars || ps.pExh[q] >= RIVAL.worn) return 0
  const adv = borderAdvantage(ps, q, p)
  const weak = ps.pWars[p] > 0 || inCrisis(s, ps, p) || ps.pExh[p] > RIVAL.worn
  return adv >= (weak ? RIVAL.advWeak : RIVAL.adv) ? adv : 0
}

/** The chance it carries the threat out, before our answer (the card's figure). */
function chanceNow(ps: PolityState, T: RivalState, x: SeatRival): number {
  if (x.kind !== Kd.Realm) return RIVAL.call * (x.want >= 0 && ps.unrest[x.want] >= 0.3 ? 1 : RIVAL.calm)
  return RIVAL.march * (ready(ps, T, x.want) ? RIVAL.walls : 1) * (T.levies >= 0 ? RIVAL.levies : 1) * (T.friend >= 0 ? RIVAL.ally : 1) * (borderAdvantage(ps, x.polity, x.us) < 1 ? RIVAL.under : 1)
}

/** lane v10b: the realm that has gathered an army against us, the chance that it marches and the year it would ([-1, 0, 0]: none has). Pure reads. */
export function rivalGathered(s: HistoryState, ps: PolityState, T: RivalState): [number, number, number] {
  const x = T.cur
  return x === null || x.kind !== Kd.Realm || T.muster < 0 || T.war >= 0 || couldMarch(s, ps, x) <= 0 ? [-1, 0, 0] : [x.polity, chanceNow(ps, T, x), Math.max(s.year + 1, T.muster + RIVAL.years)]
}

/** An ally of ours in the field against q (-1 none). */
function friendAt(ps: PolityState, p: number, q: number): number {
  for (const w of ps.activeWars) { const y = ps.wAtt[w] === q ? ps.wDef[w] : ps.wDef[w] === q ? ps.wAtt[w] : -1; if (y >= 0 && y !== p && ps.pEnded[y] < 0 && allied(ps, p, y)) return y }
  return -1
}

/** Its army marches: war on us, as a declaration of the war system's own (polity/war.ts). */
function march(s: HistoryState, ps: PolityState, T: RivalState, x: SeatRival): void {
  const p = x.us, q = x.polity, r = relIdx(ps, p, q), og = ps.og !== null && ps.og.oaths ? ps.og : null
  if (ps.why) whyPending(ps.why, ps.relR[r], borderAdvantage(ps, q, p), Math.min(1, ps.pExh[q]), 1, inCrisis(s, ps, p), s.rul !== null ? rulerWar(s.rul, q) : 1, 1, false, x.want, 1)
  const w = ps.wKind.length
  declare(s, ps, r, q, p)
  if (og !== null && grudge(og, q, p) >= OATH.revengeMin) put(og.wCause, w, strongestGrievance(og, q, p), -1)
  T.war = w
  // (the realm that gave us its word keeps it: declare asked it like any ally, and it may have hesitated)
  const f = T.friend, rf = f >= 0 && ps.pEnded[f] < 0 && allied(ps, f, p) ? relIdx(ps, f, q) : -1
  if (rf >= 0 && ps.relEdges[rf].length > 0 && !atWar(ps, f, q) && ps.pWars[f] < WAR.maxWars && !bound(ps, f, q)) { if (ps.og !== null) linkAlly(ps.og, ps.wKind.length, w); declare(s, ps, rf, f, q, WarKind.Conquest, true) }
  if (T.friend < 0) T.friend = friendAt(ps, p, q)
  x.hold = holdChance(s, ps, x, ready(ps, T, x.want), T.levies >= 0, T.friend >= 0 && atWar(ps, T.friend, q))
  T.wars = ps.wAtt.length
  T.muster = -1
  note(s, T, A.War, x.want, w)
}

/** The town it wants breaks away (a free town's call, a lord's rising). */
function breakAway(s: HistoryState, ps: PolityState, v: number): void {
  logEvent(s, EventType.Revolt, v, ps.pCapital[ps.polity[v]], RevoltCause.Provincial)
  setPolity(s, ps, v, -1, FAR)
  ps.unrest[v] = 0
}

/** lane v8a: how often town v was asked for on a card within living memory, by this rival and those before it. */
export function askedFor(T: RivalState, v: number, year: number): number {
  let n = 0
  for (const x of T.runs) for (const c of x.cards) if (c.want === v && year - c.year <= RIVAL.memory && (c.stage === St.Demand || c.stage === St.Again)) n++
  return n
}
/** The year's move, when one is due and it is not gathering: an army when it can, else a raid, a town stirred up, an ally found, or the old demand again. */
function move(s: HistoryState, st: SeatState, ps: PolityState, T: RivalState, x: SeatRival): void {
  const p = x.us, rng = T.rng
  T.next = s.year + span(rng, x.kind === Kd.Realm ? RIVAL.moveRealm : RIVAL.move) - (x.kind === Kd.Realm && s.rul !== null && rulerWar(s.rul, x.polity) > 1.15 ? 1 : 0)
  const weak = ps.pWars[p] > 0 || inCrisis(s, ps, p)
  const angry = T.heat >= (weak ? RIVAL.heatWeak : RIVAL.heat)
  const can = x.kind === Kd.Realm ? couldMarch(s, ps, x) > 0 : x.want >= 0 && owner(ps, x.want) === p && x.want !== ps.pCapital[p]
  if (angry && can) {
    T.muster = s.year; T.guard = -1; T.levies = -1; T.friend = -1; T.eve = false; T.sought = -1
    T.ask = St.Muster; T.askYear = s.year
    note(s, T, A.Muster, x.want)
    return
  }
  T.heat++
  const later = s.seatRules >= QUIET_V, ask = s.aims !== null ? RIVAL.ask11 : s.seatRules >= TIDINGS_V ? RIVAL.askLater : RIVAL.ask
  if (later && s.year - T.lastCard >= ask && askedFor(T, x.want, s.year) >= RIVAL.times) {
    // (lane v8a, link version 8, AI play-test #8: nine of 24 cards about one town: it has been asked for often enough: another town, or no more words and an army the sooner)
    const v = x.kind === Kd.Realm ? borderTown(s, ps, p, x.polity, x.want) : -1
    if (v >= 0 && askedFor(T, v, s.year) < RIVAL.times) { x.want = v; T.ask = St.Demand; T.askYear = s.year; note(s, T, A.Demand, v); return }
    T.heat++
  } else if (s.year - T.lastCard >= ask && rng.next() < 0.6) { T.ask = St.Again; T.askYear = s.year; note(s, T, T.paid > 0 ? A.PayAgain : A.Demand, x.want); return }
  // (a friend against us: a realm at our border that has its own quarrel with us)
  if (x.kind === Kd.Realm && rng.next() < 0.3) {
    let f = -1
    for (let r = 0; r < ps.relA.length; r++) {
      const a = ps.relA[r], b = ps.relB[r], y = a === p ? b : b === p ? a : -1
      if (y < 0 || y === x.polity || ps.pEnded[y] >= 0 || ps.relEdges[r].length === 0 || ps.relR[r] < ALLIANCE.threat || allied(ps, p, y) || bound(ps, p, y) || allied(ps, y, x.polity) || bound(ps, y, x.polity) || atWar(ps, y, x.polity) || !contacted(s, ps, st.people, y)) continue
      if (f < 0 || ps.pPop[y] > ps.pPop[f]) f = y
    }
    if (f >= 0) { ally(s, ps, x.polity, f, p); note(s, T, A.Ally, -1, f); return }
  }
  const [u, v] = frontOf(s, ps, x)
  if (u >= 0 && v >= 0 && (x.kind !== Kd.Realm || !allied(ps, p, x.polity)) && rng.next() < 0.7) { note(s, T, raid(s, ps, rng, u, v) ? A.Raid : A.RaidFailed, v); return }
  if (x.want >= 0 && owner(ps, x.want) === p) { ps.unrest[x.want] = Math.min(1, ps.unrest[x.want] + RIVAL.stir); note(s, T, A.Stir, x.want) }
}

/** A year or more after it gathered, our answer given: it marches (the town breaks away), or thinks better of it. */
function decide(s: HistoryState, ps: PolityState, T: RivalState, x: SeatRival): void {
  const p = x.us
  let c = chanceNow(ps, T, x)
  if (x.kind === Kd.Realm) {
    if (couldMarch(s, ps, x) <= 0) c = 0
  } else if (x.want < 0 || owner(ps, x.want) !== p || x.want === ps.pCapital[p]) c = 0
  else if (T.guard >= 0) c *= RIVAL.garrison
  const goes = T.rng.next() < c
  if (goes && x.kind === Kd.Realm) { march(s, ps, T, x); return }
  T.muster = -1
  T.heat = 1
  T.next = s.year + span(T.rng, RIVAL.move) + 2
  // (n 1: it saw a town made ready)
  if (!goes) { note(s, T, x.kind === Kd.Realm ? A.BackDown : A.RoseFailed, x.want, x.kind === Kd.Realm && (T.works === x.want || T.levies >= 0 || T.friend >= 0) ? 1 : -1); T.levies = -1; return }
  const v = x.want
  breakAway(s, ps, v)
  if (x.kind === Kd.Town) { note(s, T, A.Broke, v); finish(s, T, E.Won); return }
  // (the lord's town is a free town now: the quarrel goes on from outside)
  note(s, T, A.Broke, v)
  x.kind = Kd.Town
  x.want = townBeside(s, ps, p, v)
  if (x.want < 0) finish(s, T, E.Won)
}

/**
 * It came for a town and went home without it: its standing falls (a worn army, a lost war for its lords to talk of: rulers/system.ts
 * scanWars), and ours rises: the throne's own power, quieter towns, neighbours who think better of us, and years before anyone tries again.
 */
function held(s: HistoryState, ps: PolityState, T: RivalState, x: SeatRival): void {
  const p = x.us, q = x.polity
  ps.pExh[q] += RIVAL.heldWorn
  let who = -1, wr = 0
  for (let r = 0; r < ps.relA.length; r++) {
    const y = ps.relA[r] === p ? ps.relB[r] : ps.relB[r] === p ? ps.relA[r] : -1
    if (y < 0 || y === q || ps.pEnded[y] >= 0 || ps.relEdges[r].length === 0) continue
    if (ps.relR[r] > wr && !atWar(ps, p, y)) { wr = ps.relR[r]; who = y }
    ps.relR[r] *= RIVAL.heldRival
  }
  for (const id of s.living) if (owner(ps, id) === p) ps.unrest[id] *= RIVAL.heldUnrest
  const was = Math.min(1, deferenceOf(s, p) / SEAT.deferFull)
  if (was > 0) deferenceRelease(s, p, RIVAL.heldAuthority)
  x.gain = Math.round((was - Math.min(1, deferenceOf(s, p) / SEAT.deferFull)) * 100)
  const cap = ps.pCapital[p], coin = ps.pEnded[q] < 0 && cap >= 0 ? sum(s, ps, q, RIVAL.heldRansom) : 0, year = sum(s, ps, p, 1)
  if (coin > 0 && pay(s, ps, q, cap, RIVAL.heldRansom)) x.ransom = year > 0 ? coin / year : 0
  note(s, T, A.Held, x.want, wr >= 0.3 ? who : -1)
  finish(s, T, E.Held)
  T.nextRise += RIVAL.heldRest
}

/** The rival's ruler is another than last year: the heir takes the quarrel up, or lets it drop. True when it ended. */
function succession(s: HistoryState, T: RivalState, x: SeatRival, now: number, newHouse: boolean): boolean {
  const quiet = s.year < T.quiet
  let drop = 0.4 + (quiet ? 0.35 : 0) + (newHouse ? 0.15 : 0) - 0.04 * T.heat
  if (x.why === W.WeTook || x.why === W.TheyBroke || x.why === W.WeBroke || x.why === W.Marched || x.why === W.RoseFree) drop -= 0.15
  if (T.muster >= 0) drop -= 0.2
  if (s.year - x.start < RIVAL.young) drop = -1
  if (T.rng.next() < (drop < 0 ? 0 : drop < 0.1 ? 0.1 : drop)) { finish(s, T, quiet ? E.Bought : E.Outlived); return true }
  const R = s.rul
  x.ruler = now
  x.heirs++
  x.born = now >= 0 ? R!.rBorn[now] : s.year - 22 - Math.floor(T.rng.next() * 14)
  x.female = now >= 0 ? R!.rFemale[now] === 1 : T.rng.next() < 0.3
  T.heat = Math.max(1, T.heat - 1)
  T.quiet = -1
  note(s, T, A.Heir, -1, now >= 0 ? now : x.female ? -2 : -1) // (merge v6: whether a town's new leader is a woman, or the leader's name changed when told later)
  if (T.muster < 0 && T.war < 0) {
    T.next = s.year + span(T.rng, RIVAL.move)
    if (s.year - T.lastCard >= (s.aims !== null ? RIVAL.heir11 : s.seatRules >= TIDINGS_V ? RIVAL.heirLater : RIVAL.heir)) { T.ask = St.Heir; T.askYear = s.year }
  }
  return false
}

/** The seat's year, after its polity is known and the year's choices read (index.ts: seatYear, rivalYear, seatWatch). */
export function rivalYear(s: HistoryState, st: SeatState): void {
  const T = st.rival, ps = s.pol
  if (T === null || ps === null || s.year < st.opts.from || st.lostYear >= 0) return
  const p = st.polity
  if (p < 0) return
  if (T.cur !== null && T.cur.us !== p) finish(s, T, E.Swept)
  if (T.cur === null) { if (s.year >= T.nextRise && s.year > st.opts.from) rise(s, st, ps, p); return }
  const x = T.cur, R = s.rul
  // --- is it over? ---
  if (x.kind === Kd.Realm) {
    const q = x.polity
    if (ps.pEnded[q] >= 0) { finish(s, T, T.war >= 0 || owner(ps, ps.pEndBy[q]) === p ? E.Beaten : E.Gone); return }
    x.town = ps.pCapital[q]
    if (overlordOf(ps, q) === p) { finish(s, T, E.Beaten); return }
    if (overlordOf(ps, p) === q) { finish(s, T, E.Won); return }
    const r = relIdx(ps, p, q)
    if (r >= 0 && ps.relEdges[r].length > 0) T.near = s.year
    if (s.year - T.near > 5) { finish(s, T, E.Gone); return }
    // --- the war between us ---
    // (every war since the last look: one may begin and end within a year)
    for (; T.wars < ps.wAtt.length; T.wars++) {
      const w = T.wars, a = ps.wAtt[w], b = ps.wDef[w]
      if (w !== T.war && ((a === p && b === q) || (a === q && b === p))) { T.war = w; note(s, T, a === p ? A.OurWar : A.War, x.want, w) }
    }
    if (T.war >= 0 && ps.wEnd[T.war] < 0) {
      const w = T.war
      if (T.friend < 0 || !atWar(ps, T.friend, q)) T.friend = friendAt(ps, p, q)
      if (ps.wAtt[w] === q && x.want < 0 && s.year > ps.wStart[w]) { closeWar(s, ps, w, WarOutcome.AttackerGains); T.war = -1; finish(s, T, E.Won); return } // (no town at the border to take: it wants our tribute, and has it)
      if (ps.wAtt[w] === q && ((x.want >= 0 && owner(ps, x.want) === q) || ps.wTaken[w] >= RIVAL.towns)) { closeWar(s, ps, w, WarOutcome.AttackerGains, false); T.war = -1; finish(s, T, E.Won); return }
      if (ps.wAtt[w] === q && s.year - ps.wStart[w] >= RIVAL.hold && ps.wTaken[w] === 0) { closeWar(s, ps, w, WarOutcome.DefenderGains, false); T.war = -1; held(s, ps, T, x) }
      return
    }
    if (T.war >= 0) {
      const w = T.war, o = ps.wOutcome[w], we = ps.wAtt[w] === p, net = ps.wTaken[w] - ps.wRetaken[w]
      T.war = -1
      if (!we && o === WarOutcome.DefenderGains && ps.wTaken[w] === 0 && x.want >= 0 && owner(ps, x.want) === p && x.hold >= 0) { held(s, ps, T, x); return }
      if (we ? o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || net > 0 : o === WarOutcome.DefenderGains || net < 0) { finish(s, T, E.Beaten); return }
      if (we ? net < 0 : net > 0) { finish(s, T, E.Won); return }
      note(s, T, A.Peace, -1, w)
      T.heat = 1; T.muster = -1
      T.next = s.year + 4 + span(T.rng, RIVAL.move)
    }
    if (R !== null && tied(R, p, q)) { finish(s, T, E.Wed); return }
    if (allied(ps, p, q)) { finish(s, T, E.Friends); return }
    if (R !== null && q < R.pcap && R.cur[q] >= 0 && R.cur[q] !== x.ruler) {
      const old = x.ruler, now = R.cur[q]
      if (succession(s, T, x, now, old >= 0 && R.rDyn[old] !== R.rDyn[now])) return
    }
  } else {
    const o = owner(ps, x.town)
    if (s.abandoned[x.town] >= 0) { finish(s, T, E.Gone); return }
    if (x.kind === Kd.Town && o === p) { finish(s, T, E.Beaten); return }
    if (x.kind === Kd.Lord && x.town === ps.pCapital[p]) { finish(s, T, E.Broken); return }
    if (o >= 0 && o !== p) {
      if (ps.pCapital[o] !== x.town) { finish(s, T, E.Gone); return }
      x.kind = Kd.Realm; x.polity = o; T.near = s.year // (it has made itself a realm)
      if (R !== null && o < R.pcap && R.cur[o] >= 0) { x.ruler = R.cur[o]; x.born = R.rBorn[x.ruler]; x.female = R.rFemale[x.ruler] === 1; x.heirs++ }
      note(s, T, A.Crowned, x.town, o)
      return
    }
    if (o < 0 && x.kind === Kd.Lord) { note(s, T, A.Broke, x.town); x.kind = Kd.Town; x.want = townBeside(s, ps, p, x.town) }
    if (T.rng.next() < deathChance(s.year - x.born) && succession(s, T, x, -1, false)) return
    if (x.kind === Kd.Lord && ps.unrest[x.town] < 0.05 && s.year - x.start > 25) { finish(s, T, E.Broken); return }
  }
  // --- the town it wants: another, when that one is no longer ours ---
  if (x.want < 0 || owner(ps, x.want) !== p || x.want === ps.pCapital[p]) x.want = x.kind === Kd.Realm ? borderTown(s, ps, p, x.polity) : x.kind === Kd.Town ? townBeside(s, ps, p, x.town) : x.town
  if (T.ask >= 0 && s.year - T.askYear >= RIVAL.wait) T.ask = -1
  // (the ditch and the palisade are stone after a while, where the town has the people to man it)
  if (T.works >= 0 && s.year - T.worksYear >= RIVAL.stone && owner(ps, T.works) === p && s.abandoned[T.works] < 0 && ps.walls[T.works] <= 0 && s.pop[T.works] >= ORDERS.fortifyPop * WALLS.pop) buildWalls(s, ps, T.works)
  if (T.muster >= 0) {
    const c = x.cards[x.cards.length - 1]
    const told = c !== undefined && (c.stage === St.Muster || c.stage === St.Eve) && c.year >= T.muster
    // (we began to make ready: there is a year for one thing more)
    if (told && x.kind === Kd.Realm && c.stage === St.Muster && !T.eve && s.year > c.year && (c.key === K.Fortify || c.key === K.Levy || c.key === K.SeekAlly)) { T.eve = true; T.ask = St.Eve; T.askYear = s.year; return }
    if (T.ask < 0 && (told ? s.year > c.year : true) && s.year - T.muster >= (told ? RIVAL.years : RIVAL.wait)) decide(s, ps, T, x)
    return
  }
  if (s.year < T.quiet) return
  if (T.quiet >= 0) { T.quiet = -1; T.next = s.year }
  if (s.year >= T.next && T.ask < 0) move(s, st, ps, T, x)
}

// --- What we do about it -----------------------------------------------------------------------------------------------------

/** What it asks to let the quarrel rest, in years of the crown's revenue: more each time it was paid; a dowry or a crowning gift is a share of it. */
export const priceOf = (T: RivalState, s?: HistoryState): number => { const x = RIVAL.price + RIVAL.again * T.paid; return s && s.bind !== null ? Math.round(4 * x * (1 + BIND.hoardRival * Math.max(0, chestOf(s, s.seatHeld) - BIND.hoard))) / 4 : x } // (lane Z2, link version 7: he can count too)
/** Years of revenue as a sum (without finance: a share of the capital's wealth). */
function sum(s: HistoryState, ps: PolityState, p: number, years: number): number {
  const r = finRevOrd(s, p), cap = ps.pCapital[p]
  return s.fin !== null && r > 0 ? years * r : cap >= 0 ? Math.min(0.9, RIVAL.share * years) * s.wealth[cap] : 0
}
function canPay(s: HistoryState, ps: PolityState, p: number, years: number): boolean {
  const x = sum(s, ps, p, years)
  return x > 0 && (s.fin === null || finRevOrd(s, p) <= 0 || s.fin.treas[p] >= x)
}
/** The coin leaves our treasury for the rival's. */
function pay(s: HistoryState, ps: PolityState, p: number, to: number, years: number): boolean {
  const x = sum(s, ps, p, years)
  if (!(x > 0)) return false
  if (s.fin !== null && finRevOrd(s, p) > 0) { if (!finSpend(s, p, x, 'other')) return false } else s.wealth[ps.pCapital[p]] -= x
  const q = owner(ps, to)
  if (q >= 0 && q !== p && s.fin !== null) finCredit(s, q, x, 'subsidy')
  else if (to >= 0) s.wealth[to] += x
  return true
}

export const isRivalOrder = (k: number): boolean => k >= OrderKind.BuyPeace && k <= OrderKind.Reprisal

/** Whether rival order kd (actor a, target t) may be given now (orders/seatOrders.ts seatCheck). */
export function rivalOrderCheck(s: HistoryState, ps: PolityState, kd: number, a: number, t: number): number {
  const T = s.rival, R = OrderReason
  if (T === null) return R.SystemOff
  const x = T.cur
  if (x === null || x.us !== a || t < 0 || t >= s.count || s.abandoned[t] >= 0) return R.NoTarget
  switch (kd) {
    case OrderKind.CedeTown: return owner(ps, t) !== a || t === ps.pCapital[a] ? R.NotMember : R.None
    case OrderKind.BuyPeace: case OrderKind.Dowry: return canPay(s, ps, a, priceOf(T, s) * (kd === OrderKind.Dowry ? RIVAL.dowry : T.ask === St.Heir ? RIVAL.gift : 1)) ? R.None : R.Refused
    case OrderKind.Reprisal: return owner(ps, t) === a ? R.NoTarget : (ps.gNb[t] ?? []).some((u) => owner(ps, u) === a) ? R.None : R.NoBorder
  }
  return R.NoTarget
}

/** Given (orders/seatOrders.ts seatGive): done or failed at once. */
export function rivalOrderGive(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): number {
  const T = s.rival!, kd = ox.kind[k], a = ox.actor[k], t = ox.target[k], x = T.cur!
  ox.acted[k] = s.year
  ox.product[k] = t
  let ok = false
  const c = x.cards[x.cards.length - 1]
  if (kd === OrderKind.BuyPeace) ok = pay(s, ps, a, t, c ? c.price : priceOf(T, s))
  else if (kd === OrderKind.Dowry) { ok = pay(s, ps, a, t, (c ? c.price : priceOf(T, s)) * (c && c.stage === St.Heir ? 1 : RIVAL.dowry)); const r = relIdx(ps, a, x.polity); if (ok && r >= 0) ps.relR[r] *= RIVAL.soften }
  else if (kd === OrderKind.CedeTown) {
    const q = x.kind === Kd.Realm ? x.polity : -1
    setPolity(s, ps, t, q, q >= 0 ? distNear(ps, q, t) : FAR)
    ps.unrest[t] = q >= 0 ? 0.2 : 0
    if (q >= 0) logEvent(s, EventType.Joined, t, ps.pCapital[q], q)
    addDeference(s, a, RIVAL.yieldDefer, DeferenceCause.Player)
    ok = true
  } else if (kd === OrderKind.Reprisal) {
    const u = burnFrom(s, ps, a, t)
    ok = u >= 0 && raid(s, ps, ox.rng, u, t)
  }
  if (!ok) ox.reason[k] = OrderReason.Refused
  return ok ? OrderStatus.Fulfilled : OrderStatus.Failed
}
/** The largest town of a's next to t: where its riders set out from (-1 none). */
function burnFrom(s: HistoryState, ps: PolityState, a: number, t: number): number {
  let best = -1
  for (const v of ps.gNb[t] ?? []) if (owner(ps, v) === a && s.abandoned[v] < 0 && (best < 0 || s.pop[v] > s.pop[best])) best = v
  return best
}
/** q's graph distance to a town at its border. */
function distNear(ps: PolityState, q: number, t: number): number {
  const nb = ps.gNb[t] ?? [], co = ps.gCost[t]
  let d: number = FAR
  for (let k = 0; k < nb.length; k++) if (owner(ps, nb[k]) === q && ps.dist[nb[k]] + co[k] < d) d = ps.dist[nb[k]] + co[k]
  return d
}

/** The answer to a card, with the Choice record the year after it (seat/system.ts seatChoices). `failed`: its order failed when given. */
export function rivalChoice(s: HistoryState, st: SeatState, d: number, option: number, failed: boolean): void {
  const T = st.rival
  if (T === null || option < 0 || st.optStart[d] + option >= st.optStart[d + 1]) return
  const key = st.optKey[st.optStart[d] + option]
  if (st.dKind[d] === DecisionKind.Match && key === K.Decline) { T.declined.set(st.dSubject[d], s.year); return }
  if (st.dKind[d] !== DecisionKind.Rival) return
  const x = T.runs[st.dInfo[d] >> 3], c = x?.cards.find((y) => y.d === d)
  if (!c || c.key >= 0) return
  c.key = key
  if (failed) c.failed = true
  if (T.cur !== x) return
  switch (key) {
    case K.YieldTown: if (!failed) finish(s, T, E.Given); return
    case K.PayRival:
      if (failed) { note(s, T, A.Refused, x.want); T.heat++; return }
      note(s, T, A.Paid, -1, Math.round(c.price * 100))
      T.paid++; T.heat = 0; T.muster = -1; T.quiet = s.year + RIVAL.quiet
      return
    case K.OfferMatch: note(s, T, A.MatchSought); if (T.next < s.year + 6) T.next = s.year + 6; return
    case K.Refuse: note(s, T, A.Refused, x.want); T.heat++; return
    case K.Reprisal: note(s, T, failed ? A.ReprisalFailed : A.Reprisal, reprisalTown(st, d, option)); T.heat++; return
    case K.Fortify: {
      // (the works begin at once: a ditch, a palisade and a garrison; half a year's revenue, or what the treasury has of it)
      T.guard = s.year; T.works = c.want; T.worksYear = s.year
      const cost = sum(s, s.pol!, x.us, RIVAL.works), f = s.fin
      if (f !== null && finRevOrd(s, x.us) > 0) finSpend(s, x.us, Math.min(cost, Math.max(0, f.treas[x.us])), 'other')
      else s.wealth[s.pol!.pCapital[x.us]] -= cost
      if (c.stage === St.Demand || c.stage === St.Again) { note(s, T, A.Refused, x.want); T.heat++ }
      return
    }
    case K.Crush: T.guard = s.year; return
    case K.Levy: T.levies = s.year; return
    case K.SeekAlly: {
      // (asked against an army at our border, a court answers at once: orders/allyCall.ts callChance)
      const ps = s.pol!, f = st.orderTarget[st.orderStart[st.optStart[d] + option]], p = x.us
      T.sought = s.year
      if (allied(ps, p, f) || T.rng.next() < callChance(s, ps, p, x.polity, f)) { if (!allied(ps, p, f)) ally(s, ps, Math.min(p, f), Math.max(p, f), x.polity); T.friend = f; note(s, T, A.Friend, -1, f) } else note(s, T, A.NoFriend, -1, f)
      return
    }
    case K.Placate: T.heat = Math.max(0, T.heat - 2); T.guard = s.year; return
    case K.MarchOn: case K.Strike: T.heat++; return
  }
}
const reprisalTown = (st: SeatState, d: number, o: number): number => st.orderTarget[st.orderStart[st.optStart[d] + o]] ?? -1

/** The chance their court agrees to a match sent now with its dowry (rulers/marriage.ts marriageStep: asked at each slow step while the order holds; `soft`: what the rival's dowry leaves of the old anger). */
export function matchChance(s: HistoryState, ps: PolityState, p: number, q: number, soft: number = RIVAL.soften): number {
  const r = relIdx(ps, p, q)
  if (r < 0) return 0
  const no = (1 - MARRIAGE.chance) * (1 - SEAT.marryConsent * (1 - Math.min(1, ps.relR[r] * soft)))
  let c = 1
  for (let y = s.year + 1; y <= s.year + 1 + MATCH_YEARS; y++) if (y % POLITY.slowStep === 0) c *= no
  return 1 - c
}
const MATCH_YEARS = describeOrderKinds()[OrderKind.Marry].years

/** The rival's card this year, when it asks for one (seat/watch.ts puts it with the others; rivalShown when it is recorded). */
export function rivalCard(s: HistoryState, st: SeatState, ps: PolityState, p: number, k: number): Card | null {
  const T = st.rival, x = T?.cur
  if (!T || !x || T.ask < 0 || T.war >= 0 || x.us !== p) return null
  const q = x.polity, realm = x.kind === Kd.Realm, want = x.want, stage = T.ask
  const ok = (o: Option): boolean => o.orders.every(([kd, a, t]) => orderCheck(s, kd, a, t) === OrderReason.None)
  const payIt: Option = { key: K.PayRival, orders: [[OrderKind.BuyPeace, p, x.town]] }
  const yieldIt: Option = { key: K.YieldTown, orders: [[OrderKind.CedeTown, p, want]] }
  const match: Option = { key: K.OfferMatch, orders: [[OrderKind.Dowry, p, x.town], [OrderKind.Marry, p, q]] }
  const guard: Option = { key: realm ? K.Fortify : K.Crush, orders: [[OrderKind.Fortify, want, -1]] }
  const strikes = realm && strikeBlocked(s, ps, p, q) === OrderReason.None && !doomed(foesOf(s, ps, p, q, (y) => contacted(s, ps, k, y)))
  const strike: Option = { key: K.Strike, orders: [[OrderKind.War, p, q]] }
  const marchOn: Option = { key: K.MarchOn, orders: [[OrderKind.March, p, x.town]] }
  const marches = x.kind === Kd.Town && marchFront(s, ps, p, x.town)[0] >= SEAT.marchMin
  const af = realm ? callableAlly(s, ps, p, q, (y) => contacted(s, ps, k, y))[0] : -1
  const friend: Option = { key: K.SeekAlly, orders: [[OrderKind.Ally, p, af]] }
  const theirs = realm ? frontOf(s, ps, x)[0] : x.town
  const burn: Option = { key: K.Reprisal, orders: [[OrderKind.Reprisal, p, theirs]] }
  const canGuard = (!realm || s.bind === null || canPay(s, ps, p, RIVAL.works)) && want >= 0 && // (merge v7: works the chest cannot pay for are not offered, ui throne/bind.ts tooDear)
    !ready(ps, T, want) && (realm || s.pop[want] >= ORDERS.fortifyPop * WALLS.pop)
  // (merge v6, AI play-test #6: "holds with about 9 chances in 10, not 9 chances in 10": before an army gathers, walls are offered only where they would tell)
  const tenth = (walled: boolean): number => Math.round(10 * holdChance(s, ps, x, walled, T.levies >= 0, T.friend >= 0))
  const wall = canGuard && (!realm || tenth(true) > tenth(false))
  const levy: Option = { key: K.Levy, orders: [[OrderKind.Levy, p, -1]] }
  const making = stage === St.Muster || stage === St.Eve
  let opts: (Option | false)[]
  if (making) opts = [canGuard && guard, realm && T.levies < 0 && levy, af >= 0 && T.friend < 0 && T.sought < 0 && friend, payIt, strikes && strike, marches && marchOn, x.kind === Kd.Lord && { key: K.Placate, orders: [[OrderKind.Placate, p, -1]] }, want >= 0 && yieldIt]
  else if (stage === St.Heir) opts = [realm && matchChance(s, ps, p, q) >= RIVAL.matchMin && match, payIt, strikes && strike, marches && marchOn]
  else if (realm && stage === St.Demand) opts = [payIt, matchChance(s, ps, p, q) >= RIVAL.matchMin && match, wall && guard, want >= 0 && yieldIt, burn]
  else opts = [want >= 0 && yieldIt, payIt, realm && wall && guard, realm && matchChance(s, ps, p, q) >= RIVAL.matchMin && match, stage === St.Again && marches && marchOn, stage === St.Again && strikes && strike, x.kind !== Kd.Lord && burn, x.kind === Kd.Lord && wall && guard]
  const own: Option = { key: making || stage === St.Heir ? K.Endure : K.Refuse, orders: [] }
  const good = opts.filter((o): o is Option => o !== false && ok(o)).slice(0, making || stage === St.Again ? 4 : 3)
  return { kind: DecisionKind.Rival, subject: realm ? q : x.town, place: making && want >= 0 ? want : x.town, info: T.runs.indexOf(x) * 8 + stage, options: [...good, own] }
}

/** The chance our riders would get into the town the Reprisal names. */
function burnChance(s: HistoryState, ps: PolityState, x: SeatRival): number {
  const t = x.kind === Kd.Realm ? frontOf(s, ps, x)[0] : x.kind === Kd.Town ? x.town : -1, u = t >= 0 ? burnFrom(s, ps, x.us, t) : -1
  return u >= 0 ? raidChance(s, ps, u, t) : 0
}

/** The card's figures of holding the town: as we stand, walled, with the levies, with the ally; and the ally's yes. */
function holds(s: HistoryState, st: SeatState, ps: PolityState, T: RivalState, x: SeatRival): number[] {
  if (x.kind !== Kd.Realm || x.want < 0) return []
  const w = ready(ps, T, x.want), l = T.levies >= 0, f = T.friend >= 0
  const [y, yes] = f ? [-1, -1] : callableAlly(s, ps, x.us, x.polity, (z) => contacted(s, ps, st.people, z))
  return [holdChance(s, ps, x, w, l, f), w ? -1 : holdChance(s, ps, x, true, l, f), l ? -1 : holdChance(s, ps, x, w, true, f), y < 0 ? -1 : holdChance(s, ps, x, w, l, true), y < 0 ? -1 : yes]
}

/** The card was put to the player as decision d. */
export function rivalShown(s: HistoryState, st: SeatState, d: number): void {
  const T = st.rival!, x = T.cur!
  const f = T.ask === St.Heir ? RIVAL.gift : 1
  x.cards.push({ d, stage: T.ask, key: -1, year: s.year, price: priceOf(T, s) * f, chance: T.ask === St.Muster || T.ask === St.Eve ? chanceNow(s.pol!, T, x) : burnChance(s, s.pol!, x), match: x.kind === Kd.Realm ? matchChance(s, s.pol!, x.us, x.polity) : 0, hold: holds(s, st, s.pol!, T, x), ruler: x.ruler, born: x.born, female: x.female, heirs: x.heirs, kind: x.kind, want: x.want, town: x.town })
  T.ask = -1
  T.lastCard = s.year
  T.owed = Math.min(3, T.owed + 1)
}

/** A copy for the History (the run goes on). */
export const copyRivals = (T: RivalState): SeatRival[] => T.runs.map((x) => ({ ...x, log: x.log.map((l) => ({ ...l })), cards: x.cards.map((c) => ({ ...c, hold: c.hold.slice() })) }))
