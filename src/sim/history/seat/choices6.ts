// seat: lane Y3, the ordinary cards weighed again (link version 6; presets.ts RIVAL_V). AI play-test #5: about 5 of 66 cards made the
// player think. The bots' audit (runs/y3/AUDIT.md) says why: options no purpose ever picks (a second bribe while the first still holds, taxes
// from a flooded town, walls at the capital after a rising far away), options without a price (a crop, an idea, a match), and one matter put
// three or four times over (the masons). From version 6:
//
//   weighCards     the year's ordinary cards before the cadence pass: options that could do nothing for the realm as it stands are left out
//                  (a gift the treasury cannot pay, or one that is already paid for; a purge while one holds), others get a use, and a routine
//                  matter comes only when something about it is new;
//   choiceEffects  what an option costs or brings beside its orders, read with its Choice record (as a story's: stories/choices.ts);
//   askChance, answerNow   an alliance sought by a card is answered in the year it is asked, by what stands between the realms.
//
// Older links never come here, nor does a run without a seat. One draw: askChance's answer and the free town's are the orders' own stream.
import { AmbitionKind, DecisionKind, EventType, LandmarkKind, OrderKind, SeatOptionKey } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { logEvent } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { setPolity } from '../polity/state.ts'
import { ally } from '../polity/bonds.ts'
import { relIdx, relationOf } from '../polity/relations.ts'
import { repFactor } from '../polity/oaths.ts'
import { ALLIANCE } from '../polity/params.ts'
import { RULERS } from '../rulers/params.ts'
import { overthrowHazard } from '../rulers/hazards.ts'
import { DeferenceCause, addDeference } from '../rulers/deference.ts'
import { finSpend } from '../finance/hooks.ts'
import { polityOrder } from '../orders/hooks.ts'
import { freeTown, marchChance, marchFront } from '../orders/march.ts'
import { ORDERS } from '../orders/params.ts'
import { WALLS } from '../polity/params.ts'
import { SEAT } from './params.ts'
import type { SeatState } from './state.ts'
import { RIVAL_V } from '../presets.ts'

/** The first link version with these rules. */
export const CHOICES_V = RIVAL_V

export const BARGAIN = {
  // prices, in years of the crown's ordinary revenue: the lords' oath to a named heir, a dowry, seed and teachers, a free town's charter
  oath: 0.25, dowry: 0.25, seed: 0.25, charter: 1,
  /** A price is asked only of a treasury that holds it this many times over. */
  spare: 1.15,
  /** A free town takes the crown's charter with chance charterBase + charterFear x the chance a march would have; refused, half the silver stays there. */
  charterBase: 0.3, charterFear: 0.35, charterLost: 0.5,
  /** Provinces let go: the quarrel with the new realm is quietened to this share, at this much deference (Authority). */
  letGo: 0.3, letGoDefer: 0.4,
  /** Disaster, nothing sent: the stricken town's unrest rises. */
  forgotten: 0.15,
  /** An alliance asked for: the chance they swear with a rival in common, or with none; less for the rivalry between us. */
  askShared: 0.8, askAlone: 0.15, askCold: 0.9, askMin: 0.05,
  /** Tribute for peace is taken each year with this chance (a plea for peace alone: ORDERS.peaceChance): it costs, so it works. */
  submit: 0.7,
  /** The masons ask once, half way: this much of a year's revenue, or this share of the treasury if more. */
  asks: 1, askCost: 1.5, askShare: 0.4,
  /** A yearly chance of a coup from which gold for the army or a beaten general's recall is worth a thought. */
  coup: 0.008,
  /** A war of our own word needs no card about its cost while the treasury holds this many years of revenue. */
  chest: 3,
  /** A rising of less than this share of the realm's people, put down, is the governors' business; provinces rising again within riseAgain years a matter only from riseShare. */
  smallTown: 0.03, riseAgain: 12, riseShare: 0.04,
  /** A free town left in peace comes back to the table after this many years. */
  townAgain: 40,
  /** The levy is offered after a lost battle from a treasury below this. */
  poor: 1,
} as const

const K = SeatOptionKey, OK = OrderKind, DK = DecisionKind
type Order = [number, number, number]
interface Opt { key: number; orders: Order[] }
interface Weighed { kind: number; subject: number; place: number; options: Opt[]; info?: number; story?: unknown }

/** p's crown could pay `x` years of its ordinary revenue now and have a little left (without finance: always). */
export function affords(s: HistoryState, p: number, x: number): boolean {
  const fin = s.fin
  return fin === null || p >= fin.pcap || !(fin.revOrd[p] > 0) || fin.treas[p] >= BARGAIN.spare * x * fin.revOrd[p]
}
const spend = (s: HistoryState, p: number, x: number): boolean => s.fin === null || p >= s.fin.pcap || !(s.fin.revOrd[p] > 0) || finSpend(s, p, x * s.fin.revOrd[p], 'other')

/** The chance a free town at power ratio r takes the crown's charter. */
export const charterChance = (march: number): number => BARGAIN.charterBase + BARGAIN.charterFear * march

/** The realm the two would swear against: at least as large as each, a rival of both (-1 none). */
function shared(ps: PolityState, p: number, x: number): number {
  let best = -1
  for (const c of ps.alive) {
    if (c === p || c === x || ps.pPop[c] < ps.pPop[p] * 0.7 || (best >= 0 && ps.pPop[c] <= ps.pPop[best])) continue
    const t = ALLIANCE.threat * SEAT.allyThreat
    if (relationOf(ps, p, c) >= t && relationOf(ps, x, c) >= t) best = c
  }
  return best
}
/** The chance realm x swears an alliance with p if asked now. Pure. */
export function askChance(ps: PolityState, p: number, x: number): number {
  const cold = Math.min(1, relationOf(ps, p, x))
  const c = ((shared(ps, p, x) >= 0 ? BARGAIN.askShared : BARGAIN.askAlone) - BARGAIN.askCold * cold * 0.5) * (repFactor(ps.og, p, x) ?? 1)
  return c < BARGAIN.askMin ? BARGAIN.askMin : c > BARGAIN.askShared ? BARGAIN.askShared : c
}
/** A card's envoys to x at peace (orders/seatOrders.ts): x swears, or refuses, now. `u` a draw. */
export function answerNow(s: HistoryState, ps: PolityState, p: number, x: number, u: number): boolean {
  if (u >= askChance(ps, p, x)) return false
  ally(s, ps, p < x ? p : x, p < x ? x : p, shared(ps, p, x))
  return true
}

/** The people of settlement id over the realm's. */
const shareOf = (s: HistoryState, ps: PolityState, p: number, id: number): number => (id >= 0 && ps.pPop[p] > 0 ? s.pop[id] / (ps.pPop[p] + (ps.polity[id] === p ? 0 : s.pop[id])) : 0)

/** The last year decision kind `kind` with subject `subj` was put to this seat, and its row (-1 none). */
function lastOf(st: SeatState, kind: number, ok: (d: number) => boolean): number {
  for (let d = st.dYear.length - 1; d >= 0; d--) if (st.dKind[d] === kind && ok(d)) return d
  return -1
}

/** The year's ordinary cards, weighed in place (seat/watch.ts, before the stories, the ambition and the rival are added). */
export function weighCards(s: HistoryState, st: SeatState, ps: PolityState, p: number, cards: Weighed[]): void {
  const ox = s.orders, R = s.rul, fin = s.fin
  const amb = st.opts.ambitions?.[0] ?? -1
  const gift = affords(s, p, SEAT.placateR)
  const paid = ox !== null && polityOrder(ox, OK.Placate, p) >= 0
  const purged = ox !== null && polityOrder(ox, OK.Purge, p) >= 0
  const coup = R !== null && p < R.pcap && R.cur[p] >= 0 ? overthrowHazard(s, ps, R, p) : 0
  const years = fin !== null && p < fin.pcap && fin.revOrd[p] > 0 ? fin.treas[p] / fin.revOrd[p] : NaN
  const purge: Opt = { key: K.Purge, orders: [[OK.Purge, p, -1]] }
  for (let i = cards.length - 1; i >= 0; i--) {
    const c = cards[i], info = c.info ?? -1
    const drop = () => { cards.splice(i, 1) }
    const only = (ok: (o: Opt) => boolean) => { c.options = c.options.filter(ok) }
    // a gift nobody can pay; one that is still working (it would calm the towns or end a crisis, but buys no more safety for the throne); a purge on a purge
    const calms = c.kind === DK.Revolt || c.kind === DK.Disaster || c.kind === DK.Crisis || c.kind === DK.Houses
    only((o) => !o.orders.some((x) => (x[0] === OK.Placate && (!gift || (paid && !calms))) || (x[0] === OK.Purge && purged)))
    switch (c.kind) {
      case DK.Crisis: // (a disputed throne or a regency had one answer: pay)
        if (info < 1000 && R !== null && !purged && !c.options.some((o) => o.key === K.Purge)) c.options.splice(Math.max(0, c.options.findIndex((o) => o.orders.length === 0)), 0, purge)
        break
      case DK.Heir: {
        // the law's heir a child and another grown, or another the ruler's own child and the law's not: a real question; else only whether to pay for the oath
        const law = c.info ?? -1, o = p * RULERS.heirs
        const slot = (born: number) => { for (let j = 0; j < R!.hN[p]; j++) if (R!.hBorn[o + j] === born) return o + j; return -1 }
        const a = slot(law), child = (born: number) => { const x = slot(born); return x >= 0 && R!.hChild[x] === 1 }
        only((x) => x.orders.length === 0 || (x.orders[0][2] === law ? affords(s, p, BARGAIN.oath) : (s.year - law < 16 && s.year - x.orders[0][2] >= 16) || (a >= 0 && !child(law) && child(x.orders[0][2]))))
        break
      }
      case DK.Match: if (!affords(s, p, BARGAIN.dowry)) drop(); break
      case DK.Crop: if (amb !== AmbitionKind.Riches || !affords(s, p, BARGAIN.seed)) drop(); break
      case DK.Idea: if ((amb !== AmbitionKind.Riches && amb !== AmbitionKind.Monument) || !affords(s, p, BARGAIN.seed)) drop(); break
      case DK.WarChest: // (the war the player has just chosen is no news; what it will be paid with is, when the chest is thin)
        if (info === 1 && years >= BARGAIN.chest && ordered(s, p, c.subject)) drop()
        break
      case DK.Battle:
        only((o) => (o.key !== K.Levy || !(years >= BARGAIN.poor)) && ((o.key !== K.RecallGeneral && o.key !== K.RewardArmy) || coup >= BARGAIN.coup))
        break
      case DK.Disaster: // (taxes from the ruins, only to pay for the carts the treasury cannot; the court moves only when its own city is struck: mergedCards)
        only((o) => o.key !== K.Levy || !gift)
        break
      case DK.Revolt: {
        if ((info === 0 || info === 1) && shareOf(s, ps, p, c.subject) < BARGAIN.smallTown) { drop(); break }
        if (info === 3) {
          const d = lastOf(st, DK.Revolt, (x) => st.dInfo[x] === 3)
          if (d >= 0 && s.year - st.dYear[d] < BARGAIN.riseAgain && shareOf(s, ps, p, c.subject) < BARGAIN.riseShare) { drop(); break }
        }
        only((o) => o.key !== K.Fortify)
        break
      }
      case DK.FreeTown: {
        const v = c.subject
        const d = lastOf(st, DK.FreeTown, (x) => st.dSubject[x] === v)
        if (d >= 0 && s.year - st.dYear[d] < BARGAIN.townAgain && !s.events.some((e) => e.year > st.dYear[d] && e.settlement === v && e.type === EventType.Revolt)) { drop(); break }
        const [r, u] = marchFront(s, ps, p, v)
        if (u >= 0 && r > 0 && s.pop[v] >= ORDERS.fortifyPop * WALLS.pop && affords(s, p, BARGAIN.charter)) c.options.splice(1, 0, { key: K.Grant, orders: [[OK.Fortify, v, -1]] })
        break
      }
      case DK.Patronage: {
        if (info >= 16) { c.options.splice(1, 0, { key: K.Levy, orders: [[OK.Commission, p, c.subject], [OK.Levy, p, -1]] }); break }
        // a full treasury: once a reign, or for a monument to a war won, or for the ambition; and friends can be bought with it as well as stone
        const r0 = R !== null && p < R.pcap && R.cur[p] >= 0 ? R.rAcc[R.cur[p]] : -1
        if (amb !== AmbitionKind.Monument && info !== LandmarkKind.Monument && lastOf(st, DK.Patronage, (x) => st.dYear[x] >= r0) >= 0) { drop(); break }
        if (gift && !paid) c.options.splice(1, 0, { key: K.Placate, orders: [[OK.Placate, p, -1]] })
        break
      }
    }
  }
}

/** The war on q of this year was begun by a War order of p's: the player's own word. */
function ordered(s: HistoryState, p: number, q: number): boolean {
  const ox = s.orders
  if (ox === null) return false
  for (let k = ox.n - 1; k >= 0; k--) if (ox.kind[k] === OK.War && ox.actor[k] === p && ox.target[k] === q && s.year - ox.year[k] <= 1) return true
  return false
}

/** What option `o` of ordinary decision d costs or brings beside its orders, the year its Choice is read. `failed`: its order failed when given. */
export function choiceEffects(s: HistoryState, st: SeatState, d: number, o: number, failed: boolean): void {
  if (s.seatRules < CHOICES_V || o < 0 || st.optStart[d] + o >= st.optStart[d + 1]) return
  const ps = s.pol, p = st.dPolity[d]
  if (ps === null || p < 0 || ps.pEnded[p] >= 0) return
  const key = st.optKey[st.optStart[d] + o], v = st.dSubject[d]
  switch (st.dKind[d]) {
    case DK.Heir: if (key === K.NameHeir && !failed) spend(s, p, BARGAIN.oath); return
    case DK.Match: if (key === K.Arrange && !failed) spend(s, p, BARGAIN.dowry); return
    case DK.Crop: if (key === K.TakeUp && !failed) spend(s, p, BARGAIN.seed); return
    case DK.Idea: if (key === K.Seek && !failed) spend(s, p, BARGAIN.seed); return
    case DK.Disaster: if (key === K.Endure && st.dPlace[d] >= 0 && st.dPlace[d] < ps.polity.length && ps.polity[st.dPlace[d]] === p) ps.unrest[st.dPlace[d]] += BARGAIN.forgotten; return
    case DK.Revolt: {
      if (key !== K.Ignore || (st.dInfo[d] !== 2 && st.dInfo[d] !== 3)) return
      const q = v >= 0 && v < ps.polity.length ? ps.polity[v] : -1
      const r = q >= 0 && q !== p ? relIdx(ps, p, q) : -1
      if (r >= 0) ps.relR[r] *= BARGAIN.letGo
      addDeference(s, p, BARGAIN.letGoDefer, DeferenceCause.Player)
      return
    }
    case DK.FreeTown: {
      if (key !== K.Grant || !freeTown(s, ps, v)) return
      const [r, u, dist] = marchFront(s, ps, p, v)
      if (u < 0 || s.orders === null) return
      const yes = s.orders.rng.next() < charterChance(marchChance(r))
      if (!spend(s, p, yes ? BARGAIN.charter : BARGAIN.charter * BARGAIN.charterLost) || !yes) return
      setPolity(s, ps, v, p, dist)
      ps.unrest[v] = 0.05
      logEvent(s, EventType.Joined, v, ps.pCapital[p], p)
    }
  }
}
