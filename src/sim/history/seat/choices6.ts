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
import { AmbitionKind, DecisionKind, EventType, LandmarkKind, OrderKind, SeatOptionKey, WarKind } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { logEvent } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { setPolity } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { ally } from '../polity/bonds.ts'
import { relIdx, relationOf } from '../polity/relations.ts'
import { repFactor } from '../polity/oaths.ts'
import { ALLIANCE } from '../polity/params.ts'
import { RULERS } from '../rulers/params.ts'
import { contestChance, overthrowHazard } from '../rulers/hazards.ts'
import { DeferenceCause, addDeference } from '../rulers/deference.ts'
import { finSpend } from '../finance/hooks.ts'
import { callChance } from '../orders/allyCall.ts'
import { polityOrder } from '../orders/hooks.ts'
import { freeTown, marchChance, marchFront } from '../orders/march.ts'
import { ORDERS } from '../orders/params.ts'
import { WALLS } from '../polity/params.ts'
import { SEAT } from './params.ts'
import type { SeatState } from './state.ts'
import { BARGAIN, CHOICES_V, charterChance } from './bargainParams.ts'
import { authorityNow, heirWorth, lordsPrice, oathNow } from './bind.ts' // lane Z2
import { paysLords, BIND } from './bindParams.ts' // lane Z2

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
/** The chance x says yes to a card's envoys now: called into the war we are in (orders/allyCall.ts), where it would come at all, else asked for its oath. Pure. */
export function answerChance(s: HistoryState, ps: PolityState, p: number, x: number): number {
  let best = 0
  for (const w of ps.activeWars) {
    const z = ps.wAtt[w] === p ? ps.wDef[w] : ps.wDef[w] === p ? ps.wAtt[w] : -1
    if (z >= 0 && ps.wKind[w] === WarKind.Conquest) best = Math.max(best, callChance(s, ps, p, z, x))
  }
  return best > 0 ? best : askChance(ps, p, x)
}
/** A card's envoys to x, when no war of ours is one x would join (orders/seatOrders.ts): x swears, or refuses, now. `u` a draw. */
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
  const B = s.bind !== null // lane Z2 (link version 7)
  for (let i = cards.length - 1; i >= 0; i--) {
    const c = cards[i], info = c.info ?? -1
    const drop = () => { cards.splice(i, 1) }
    const only = (ok: (o: Opt) => boolean) => { c.options = c.options.filter(ok) }
    // a gift nobody can pay; one that is still working (it would calm the towns or end a crisis, but buys no more safety for the throne); a purge on a purge
    const calms = c.kind === DK.Revolt || c.kind === DK.Disaster || c.kind === DK.Crisis || c.kind === DK.Houses
    const can = B && paysLords(c.kind) ? affords(s, p, lordsPrice(s, p) / BARGAIN.spare) : gift // (lane Z2: the lords have a price of their own)
    only((o) => !o.orders.some((x) => (x[0] === OK.Placate && (!can || (paid && !calms))) || (x[0] === OK.Purge && purged)))
    switch (c.kind) {
      case DK.Crisis: // (a disputed throne or a regency had one answer: pay)
        if (info < 1000 && R !== null && !purged && (coup >= BARGAIN.stir || s.year - R.rAcc[R.cur[p]] < 2) && !c.options.some((o) => o.key === K.Purge)) c.options.splice(Math.max(0, c.options.findIndex((o) => o.orders.length === 0)), 0, purge)
        if (B && c.options.some((o) => o.key === K.Endure)) c.options.splice(Math.min(1, c.options.length - 1), 0, { key: K.FaceDown, orders: [[OK.Command, p, -1]] }) // lane Z2: on the crown's word alone
        break
      case DK.Heir: {
        // the law's heir a child and another grown, or another the ruler's own child and the law's not: a real question; else only whether to pay for the oath
        const law = c.info ?? -1, o = p * RULERS.heirs
        const slot = (born: number) => { for (let j = 0; j < R!.hN[p]; j++) if (R!.hBorn[o + j] === born) return o + j; return -1 }
        const a = slot(law), child = (born: number) => { const x = slot(born); return x >= 0 && R!.hChild[x] === 1 }
        only((x) => x.orders.length === 0 || (x.orders[0][2] === law ? affords(s, p, B ? oathNow(s, p) : BARGAIN.oath) : (B && heirWorth(s, p, x.orders[0][2]) >= heirWorth(s, p, law) + 0.4) || (s.year - law < 16 && s.year - x.orders[0][2] >= 16) || (a >= 0 && !child(law) && child(x.orders[0][2]))))
        // (only whether to pay for an oath: worth the throne's time when the doubt is great)
        if (!c.options.some((x) => x.orders.length > 0 && x.orders[0][2] !== law) && contestChance(s, ps, R!, p) < SEAT.heirContest) drop()
        break
      }
      case DK.Match: if (!affords(s, p, BARGAIN.dowry)) drop(); break
      case DK.Crop: if (amb !== AmbitionKind.Riches || !affords(s, p, BARGAIN.seed)) drop(); break
      case DK.Idea: if ((amb !== AmbitionKind.Riches && amb !== AmbitionKind.Monument) || !affords(s, p, BARGAIN.seed)) drop(); break
      case DK.WarChest: // (the war the player has just chosen is no news; what it will be paid with is, when the chest is thin)
        // (lane Y1's finding: and never for a war already over, or an enemy that is no more: seed 61343, 826)
        if (B && (years >= 1 || s.bind!.ask >= 0)) { drop(); break } // (lane Z2: an empty chest has a card of its own)
        if (!atWar(ps, p, c.subject) || ps.pEnded[c.subject] >= 0 || (info === 1 && years >= BARGAIN.chest && ordered(s, p, c.subject))) drop()
        break
      case DK.Battle:
        only((o) => (o.key !== K.Levy || !(years >= BARGAIN.poor)) && ((o.key !== K.RecallGeneral && o.key !== K.RewardArmy) || coup >= BARGAIN.coup))
        break
      case DK.Disaster: // (a flood that takes a few hundred of many thousands is news, unless the capital is struck; taxes from the ruins, only to pay for the carts the treasury cannot; the court moves only when its own city is struck: mergedCards)
        if (s.dx !== null && c.place !== ps.pCapital[p] && c.subject >= 0 && c.subject < s.dx.rows.deaths.length && s.dx.rows.deaths[c.subject] < BARGAIN.calamity * ps.pPop[p]) { drop(); break }
        only((o) => (o.key !== K.Levy || !gift) && (o.key !== K.MoveCourt || s.pop[o.orders[0][2]] >= ORDERS.seatShare * s.pop[c.place])) // (nor a court sent to a town too small to hold it: it never went)
        break
      case DK.Revolt: {
        const share = shareOf(s, ps, p, c.subject)
        if (((info === 0 || info === 1) && share < BARGAIN.smallTown) || (info === 2 && share < BARGAIN.hamlet)) { drop(); break }
        if (info === 3) {
          const d = lastOf(st, DK.Revolt, (x) => st.dInfo[x] === 3)
          if (d >= 0 && s.year - st.dYear[d] < BARGAIN.riseAgain && shareOf(s, ps, p, c.subject) < BARGAIN.riseShare) { drop(); break }
        }
        only((o) => o.key !== K.Fortify)
        break
      }
      case DK.FreeTown: {
        const v = c.subject
        if (amb !== AmbitionKind.Unify && shareOf(s, ps, p, v) < BARGAIN.smallTown) { drop(); break }
        const d = lastOf(st, DK.FreeTown, (x) => st.dSubject[x] === v)
        if (d >= 0 && s.year - st.dYear[d] < BARGAIN.townAgain && !s.events.some((e) => e.year > st.dYear[d] && e.settlement === v && e.type === EventType.Revolt)) { drop(); break }
        const [r, u] = marchFront(s, ps, p, v)
        if (u >= 0 && r > 0 && (B || s.pop[v] >= ORDERS.fortifyPop * WALLS.pop) && affords(s, p, B ? BIND.charter : BARGAIN.charter)) c.options.splice(1, 0, { key: K.Grant, orders: [[OK.Fortify, v, -1]] })
        break
      }
      case DK.Credit: if (B) drop(); break // lane Z2: seat/bind.ts asks about an empty chest
      case DK.Default: if (B && s.year - s.bind!.last[1] < 10) drop(); break // (lane Z2: the empty chest was asked about: this is what came of it, and the news tells it)
      case DK.Patronage: {
        if (info >= 16) { c.options.splice(1, 0, { key: K.Levy, orders: [[OK.Commission, p, c.subject], [OK.Levy, p, -1]] }); break }
        if (B && amb !== AmbitionKind.Monument && info !== LandmarkKind.Monument) { drop(); break } // (lane Z2: the full chest has a card of its own)
        // a full treasury: once a reign and not twice in chestAgain years, or for a monument to a war won, or for the ambition; and friends can be bought with it as well as stone
        const r0 = R !== null && p < R.pcap && R.cur[p] >= 0 ? R.rAcc[R.cur[p]] : -1
        if (amb !== AmbitionKind.Monument && info !== LandmarkKind.Monument && lastOf(st, DK.Patronage, (x) => st.dYear[x] >= r0 || s.year - st.dYear[x] < BARGAIN.chestAgain) >= 0) { drop(); break }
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
    case DK.Heir: if (key === K.NameHeir && !failed && (s.bind === null || st.orderTarget[st.orderStart[st.optStart[d] + o]] === st.dInfo[d])) spend(s, p, s.bind !== null ? oathNow(s, p) : BARGAIN.oath); return // (lane Z2: an heir against the law is named on the crown's word, not for gifts)
    case DK.Tidings: if (key === K.OfferMatch && !failed) spend(s, p, BARGAIN.dowry); return // lane v8a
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
      const B = s.bind !== null, price = B ? BIND.charter : BARGAIN.charter
      const yes = s.orders.rng.next() < charterChance(marchChance(r)) + (B ? (BIND.charterAuth * authorityNow(s, p)) / 100 : 0)
      if (!spend(s, p, yes ? price : price * BARGAIN.charterLost) || !yes) return
      if (B) st.wonTowns.add(v) // (lane Z2: a town that came by treaty is a town of the land all the same)
      setPolity(s, ps, v, p, dist)
      ps.unrest[v] = 0.05
      logEvent(s, EventType.Joined, v, ps.pCapital[p], p)
    }
  }
}
