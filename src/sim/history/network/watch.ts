// network (lane sn0): the network's cards (DecisionKind 56-76), one a year at most, the most pressing first (NET_PRIORITY); in place of the
// throne's watcher for a Network seat. Pure reads of the world: it draws nothing and pushes no event; it records the decision row and the
// figures the card shows (NetCard). Every option's order has passed the orders' own check, so it can be paid for and done. Fog: a realm
// is only named when the network has a house, an official or an informer there, or its people have met it.
import { DecisionKind as D, NetDeed, NetLog, NetMood, NetPull, NetStage, NetTaleId, NetWay, NetWordKind, OrderKind as O, OrderReason, SeatOptionKey as K, type NetAsk, type NetCard } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from '../seat/state.ts'
import { HUD_N, hudRow } from '../seat/hud.ts'
import { contacted } from '../seat/watch.ts'
import { orderCheck } from '../orders/system.ts'
import { RULERS } from '../rulers/params.ts'
import { atWar } from '../polity/formation.ts'
import { relIdx } from '../polity/relations.ts'
import { bound } from '../polity/policy.ts'
import { projAt, type PolityState } from '../polity/state.ts'
import { UNREST, WAR } from '../polity/params.ts'
import { callableAlly } from '../orders/allyCall.ts' // lane z3
import { commissionAfford, commissionOf, commissionTown } from '../orders/commission.ts' // lane z3
import { heirEligible, pickHeir } from '../rulers/hazards.ts'
import { NET, OPEN, NET_PRIORITY, NET_RISK } from './params.ts'
import { doorShut, holderOf, ours } from './people.ts'
import { courting, isNetOrder } from './acts.ts'
import { broke } from './system.ts'
import { doorOptions, evening, foes, hoard, orderFaith, season } from './door.ts' // lane z3
import { holdAsk } from './hold.ts' // lane v8a
import { doubter } from './houseTales.ts' // lane v10house
import { homeOf, knows, lampTo, landed, lit, peersOdds, rents } from './noble.ts' // lane v10house
import { QUIET_V } from '../presets.ts' // lane v8a
import type { NetworkState } from './state.ts'
import { attempts, bestHouse, books, controls, countBits, exposureNext, housesIn, livePolity, officesIn, payIn, quote, raidChance, sizeOf, realmOf, removable, takings, temperOf, worldWealth } from './reads.ts'

type Ord = [number, number, number]
/** An option: its key, its orders (kind, actor, target), the figures of which order the card quotes (-1 the first), its object and detail. */
export interface Opt { key: number; orders: Ord[]; quote?: number; at?: number; detail?: number; who?: number; /** lane z3: everyone it asks. */ asks?: NetAsk[] }
interface Ask { kind: number; polity: number; info: number; options: Opt[]; /** What is shown greyed: too dear now, or a door that is shut (found among the options when not given). */ short?: Short[]; /** lane z3: every way of asking everyone. */ asks?: NetAsk[] }
interface Short extends Opt { why: number }

/** The realm the network turns to: the player's choice while we have anything there, else the most officials, informer, houses. */
function focus(s: HistoryState, nx: NetworkState): number {
  const ps = s.pol!
  const has = (q: number): boolean => livePolity(ps, q) && (housesIn(s, nx, q).length > 0 || ours(nx, q).length > 0 || homeOf(s, nx) === q)
  if (nx.focus >= 0 && nx.focus < nx.exp.length && has(nx.focus)) return nx.focus
  let best = -1, bs = -Infinity
  for (let q = 0; q < nx.exp.length; q++) {
    if (!has(q)) continue
    const x = 3 * countBits(officesIn(nx, q)) + 2 * housesIn(s, nx, q).length + (nx.ear[q] >= 0 ? 2 : 0) + (q === realmOf(s, nx.town) ? 1 : 0)
    if (x > bs) { bs = x; best = q }
  }
  return best
}

export const net = (kind: number, target: number): Ord => [kind, 0, target]
export const bide: Opt = { key: K.Bide, orders: [] }
export const strike = (q: number): Opt => ({ key: K.RemoveRuler, orders: [net(O.NetAssassinate, q)] })
export const silence = (q: number): Opt => ({ key: K.BuySilence, orders: [net(O.NetBribe, q)] })
export const lieLow = (q: number): Opt => ({ key: K.LieLow, orders: [net(O.NetCutouts, q)] })
const flee = (q: number): Opt => ({ key: K.Flee, orders: [net(O.NetRelocate, q * 8 + 1)], at: q })
export const after = (key: number, q: number, mode: number): Opt => ({ key, orders: [net(O.NetAfter, q * 8 + mode)], at: q })
/** Those in office in q who are not ours. */
const open = (nx: NetworkState, q: number): number[] => [0, 1, 2, 3, 4].filter((o) => !(officesIn(nx, q) & (1 << o)) && holderOf(nx, q, o) >= 0).map((o) => holderOf(nx, q, o))
const approach = (nx: NetworkState, id: number): Opt => ({ key: K.Approach, orders: [net(O.NetTie, id * 8 + NetWay.Begin)], at: nx.people[id].role, who: id })
/** Look over the officials of q: the next card names each who is not ours. */
export const lookOver = (s: HistoryState, nx: NetworkState, q: number): Opt[] => (!courting(nx, q) && open(nx, q).some((x) => !doorShut(nx.people[x], s.year)) ? [{ key: K.LookOver, orders: [net(O.NetFocus, q * 8 + 1)], at: q }] : [])

/** The house that closes (NetVenue + 7 closes the last opened of its town): the watched one's town, or the poorest. */
export function closing(s: HistoryState, nx: NetworkState, q: number, poorest: boolean): Opt[] {
  const all = housesIn(s, nx, q)
  if (housesIn(s, nx).length < 2 || all.length === 0) return []
  const mean = worldWealth(s)
  let best = !poorest && nx.watched[q] >= 0 ? nx.watched[q] : -1, bs = -Infinity
  if (best < 0) for (const v of all) { const x = poorest ? NET.keep[nx.vKind[v]] - takings(s, nx.vTown[v], nx.vKind[v], mean) : NET.drip[nx.vKind[v]]; if (x >= bs) { bs = x; best = v } }
  let last = best
  for (const v of all) if (nx.vTown[v] === nx.vTown[best] && v > last) last = v
  return [{ key: K.CloseHouse, orders: [net(O.NetVenue, nx.vTown[last] * 8 + 7)], at: nx.vTown[last], detail: nx.vKind[last] }]
}

/** What the captured realm q can be made to do: war on the neighbour it stands best against, peace, an heir of our choosing, calm, a levy. */
export function pulls(s: HistoryState, nx: NetworkState, ps: PolityState, q: number, people: number, /** lane v8a: everything it could do, uncut (hold.ts). */ all = false): Opt[] {
  const out: Opt[] = []
  const hand = (m: number): Ord => net(O.NetRacket, q * 8 + m)
  let foe = -1, adv = 0, enemy = -1
  for (let y = 0; y < ps.relA.length; y++) {
    const a = ps.relA[y], b = ps.relB[y]
    if (a !== q && b !== q) continue
    const x = a === q ? b : a
    if (!livePolity(ps, x) || !contacted(s, ps, people, x)) continue
    if (atWar(ps, q, x)) { if (enemy < 0 || ps.pPop[x] > ps.pPop[enemy]) enemy = x; continue }
    const r = relIdx(ps, q, x), edges = r < 0 ? [] : ps.relEdges[r]
    if (edges.length === 0 || s.year < ps.relTruce[r] || bound(ps, q, x) || ps.pWars[q] >= WAR.maxWars) continue
    for (let e = 0; e < edges.length; e += 3) {
      const u = ps.polity[edges[e]] === q ? edges[e] : edges[e + 1], v = u === edges[e] ? edges[e + 1] : edges[e]
      if (ps.polity[u] !== q || ps.polity[v] !== x) continue
      const z = projAt(ps, q, ps.dist[u] + edges[e + 2]) / (projAt(ps, x, ps.dist[v]) + 1e-9)
      if (z > adv) { adv = z; foe = x }
    }
  }
  if (foe >= 0 && adv >= 0.8) out.push({ key: K.PullWar, orders: [[O.War, q, foe], hand(0)], quote: 1, at: foe, detail: Math.round(adv * 100) })
  if (enemy >= 0) out.push({ key: K.PullPeace, orders: [[O.Peace, q, enemy], hand(1)], quote: 1, at: enemy })
  // (an heir who would owe us the crown: a grown one the law passes over)
  const R = s.rul
  if (R !== null && q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] >= 0 && nx.heir[q] < 0) {
    const law = ps.pPeople[q], first = pickHeir(R, q, R.law[law], R.cognatic[law] === 1, s.year)
    let pick = -1
    for (let k = 0; k < R.hN[q]; k++) { const i = q * RULERS.heirs + k; if (k !== first && heirEligible(R, i, R.cognatic[law] === 1, s.year) && s.year - R.hBorn[i] >= 16 && (pick < 0 || R.hBorn[i] > R.hBorn[pick])) pick = i }
    if (pick >= 0) out.push({ key: K.PullHeir, orders: [[O.Designate, q, R.hBorn[pick]], hand(4)], quote: 1, at: R.hBorn[pick], detail: R.hFemale[pick] })
  }
  const calm: Opt = { key: K.PullCalm, orders: [[O.Placate, q, -1], hand(2)], quote: 1 }, levy: Opt = { key: K.PullLevy, orders: [[O.Levy, q, -1], hand(3)], quote: 1 }
  if (nx.open === null) return [...out, calm, levy]
  // lane z3: what ruling offers follows what goes on there: an ally for a war, a great work from a full treasury, calm for the restive, a levy when the last is forgotten;
  // what was done last time comes last
  if (enemy >= 0) { const [ally] = callableAlly(s, ps, q, enemy, (x) => contacted(s, ps, people, x)); if (ally >= 0) out.push({ key: K.PullAlly, orders: [[O.Ally, q, ally], hand(NetPull.Ally)], quote: 1, at: ally, detail: enemy }) }
  if (s.lm !== null && enemy < 0 && commissionOf(s, q) < 0 && commissionAfford(s, ps, q, 1)) { const t = commissionTown(s, ps, q); if (t >= 0) out.push({ key: K.PullBuild, orders: [[O.Commission, q, t], hand(NetPull.Build)], quote: 1, at: t }) }
  let pop = 0, un = 0
  for (const id of s.living) if (ps.polity[id] === q) { pop += s.pop[id]; un += s.pop[id] * ps.unrest[id] }
  if (pop > 0 && un / pop / UNREST.revolt >= OPEN.calmFrom) out.push(calm)
  const pulled = nx.log.filter((l) => l.kind === NetLog.Pulled && l.polity === q), lastOf = (m: number): number => pulled.reduce((a, l) => (l.a === m ? Math.max(a, l.year) : a), -1000)
  if (s.year - lastOf(NetPull.Levy) >= OPEN.levyRest) out.push(levy)
  if (all) return feasible(s, out)
  if (out.length < 2 && !out.includes(calm)) out.push(calm)
  const last = pulled.length > 0 ? pulled[pulled.length - 1].a : -1, mode = (o: Opt): number => o.orders[o.orders.length - 1][2] & 7
  const list = feasible(s, out)
  return [...list.filter((o) => mode(o) !== last), ...list.filter((o) => mode(o) === last)].slice(0, 4)
}

export const say = (key: number, id: number, how: number): Opt => ({ key, orders: [net(O.NetWant, id * 8 + how)], who: id })

/** The year's possible cards. */
function asks(s: HistoryState, st: SeatState, nx: NetworkState): Ask[] {
  const ps = s.pol!, out: Ask[] = []
  const since = (k: number): number => s.year - st.lastKind[k]
  const answers = (q: number, stage: number): Opt[] => stage >= NetStage.Known
    ? [...(landed(nx) !== null && homeOf(s, nx) === q ? [{ key: K.DoorDeal, orders: [net(O.NetHost, q * 8 + 2)] }, { key: K.DoorBack, orders: [net(O.NetHost, q * 8 + 3)] }] : []), flee(q), { key: K.GiveMaster, orders: [net(O.NetSacrifice, q)] }, silence(q), ...(landed(nx) !== null && homeOf(s, nx) === q ? [] : [strike(q)]), bide]
    : stage >= NetStage.Watched ? [...(nx.watched[q] >= 0 ? [{ key: K.EmptyRooms, orders: [net(O.NetRelocate, q * 8)], at: nx.vTown[nx.watched[q]], detail: nx.vKind[nx.watched[q]] }] : []), ...closing(s, nx, q, false), silence(q), lieLow(q), strike(q), bide]
      : [silence(q), lieLow(q), ...closing(s, nx, q, false), bide]
  const hunted = new Set<number>(), o7 = nx.open
  if (o7 !== null && o7.origin < 0) { // lane z3: the first card: what kind of house this is
    const say7 = (key: number, origin: number): Opt => ({ key, orders: [net(O.NetHost, origin * 8 + 7)] })
    return [{ kind: D.NetOrigin, polity: realmOf(s, nx.town), info: orderFaith(s, nx), options: [say7(K.OriginHouse, 0), say7(K.OriginOrder, 1), ...(o7.deep !== null && o7.deep.noble !== null ? [say7(K.OriginDuke, 2)] : [])] }]
  }
  for (const m of nx.matters) {
    const q = m.polity
    if (!livePolity(ps, q)) continue
    const here = housesIn(s, nx, q).length > 0, x = nx.people[m.info]
    switch (m.kind) {
      case D.NetCrackdown: if (nx.stage[q] === m.info && !hunted.has(q)) { hunted.add(q); out.push({ ...m, options: answers(q, m.info) }) } break
      case D.NetTaken: if (x.mood === NetMood.Taken) out.push({ ...m, options: [{ key: K.SaveThem, orders: [net(O.NetSave, x.id * 8)], who: x.id }, { key: K.MindFamily, orders: [net(O.NetSave, x.id * 8 + 1)], who: x.id }, { key: K.CutLoose, orders: [net(O.NetCutLoose, x.id)], who: x.id }, bide] }); break
      case D.NetAftermath: {
        const cover = after(K.CoverTraces, q, 0), away = after(K.KeepAway, q, 3)
        if (m.info >= NetDeed.War) out.push({ ...m, options: nx.log.some((l) => l.kind === NetLog.WarEnded && l.a === m.info - NetDeed.War && l.b === 1) ? [after(K.TakeSpoils, q, 4), after(K.LeaveSpoils, q, 5), bide] : [cover, away, bide] })
        else if (m.info === NetDeed.HoldLost) out.push({ ...m, options: [...lookOver(s, nx, q), ...turns(s, nx, q), away, bide] })
        else if (m.info === NetDeed.HoldWon) { if (controls(nx, q)) out.push({ ...m, options: [...pulls(s, nx, ps, q, st.people).slice(0, 3), away, bide] }) }
        else if (m.info & 1) out.push({ ...m, options: [...(m.info & 2 ? [cover] : []), after(K.StandBehind, q, 2), ...(here && lookOver(s, nx, q).length > 0 ? [after(K.FillCourt, q, 1)] : []), away, bide] })
        else out.push({ ...m, options: [cover, strike(q), away, bide] })
        break
      }
      case D.NetExile:
        if (nx.exile[q] < 0) break
        out.push({ ...m, options: m.info === 1 ? [{ key: K.GoHome, orders: [net(O.NetFocus, q * 8 + 2)], at: q }, { key: K.MakeLife, orders: [], at: focus(s, nx) }]
          : [after(K.SendForThem, q, 6), ...turns(s, nx, q).slice(0, 2), { key: K.MakeLife, orders: [], at: focus(s, nx) }] })
        break
      case D.NetExposed: out.push({ ...m, options: [lieLow(q), silence(q), ...(housesIn(s, nx, q).length > 0 ? [flee(q)] : []), strike(q), bide] }); break
      case D.NetTarget: if (s.rul !== null && s.rul.cur[q] === m.info && nx.hunter[q] === m.info) out.push({ ...m, options: [strike(q), silence(q), lieLow(q), ...(nx.stage[q] > 0 ? [flee(q)] : []), bide] }); break
      case D.NetDoor: { // lane z3
        const t = o7?.tales[m.info >> 1]
        if (t !== undefined) out.push({ ...m, options: [...doorOptions(t, (m.info & 1) === 1).map(([key, n]): Opt => ({ key, orders: [net(O.NetDoor, (m.info >> 1) * 8 + n)], ...(t.id === NetTaleId.Doubt && n === 2 ? {} : { who: t.who }) })), bide] })
        break
      }
      case D.NetPick: {
        if (s.year < (m.from ?? 0) || courting(nx, q)) break
        const all = open(nx, q), shut = all.filter((i) => doorShut(nx.people[i], s.year))
        if (o7 !== null) { // lane z3: a season at court: several asked at once
          const w = season(s, nx, q, all.filter((i) => !shut.includes(i)))
          if (w.options.length === 0) break // (nobody we could ask yet: it waits)
          const ord = (x: (typeof w.options)[number]): Opt => ({ key: x.key, orders: x.asks.map((a) => net(O.NetTie, a.who * 8 + x.mode)), at: nx.people[x.asks[0].who].role, who: x.asks[0].who, asks: x.asks })
          out.push({ ...m, asks: w.all, options: [...w.options.map(ord), { key: K.NoOne, orders: [] }],
            short: [...w.short.map((x) => ({ ...ord(x), why: 0 })), ...shut.map((i) => ({ ...approach(nx, i), why: 1, detail: nx.people[i].refused + NET.doorYears }))] })
          break
        }
        out.push({ ...m, options: [...all.filter((i) => !shut.includes(i)).map((i) => approach(nx, i)), { key: K.NoOne, orders: [] }],
          short: shut.map((i) => ({ ...approach(nx, i), why: 1, detail: nx.people[i].refused + NET.doorYears })) })
        break
      }
      case D.NetApproach: if (s.year >= (m.from ?? 0)) out.push({ ...m, options: [[K.BuyOfficial, NetWay.Purse], [K.OfferWant, NetWay.Want], [K.LeanOn, NetWay.Lean]].map(([key, way]): Opt => ({ key, orders: [net(O.NetTie, x.id * 8 + way)], at: x.role, who: x.id })).concat([{ key: K.NoOne, orders: [] }]) }); break
      case D.NetOffice: if (!(officesIn(nx, q) & (1 << m.info))) out.push({ ...m, options: [{ key: K.PutForward, orders: [net(O.NetRecommend, q * 8 + m.info)], at: m.info }, ...lookOver(s, nx, q), { key: K.LetOfficeGo, orders: [], at: m.info }] }); break
      case D.NetInformer:
        if (x.mood === NetMood.Wants) out.push({ ...m, options: [say(K.PayInformer, x.id, 0), say(K.PromiseThem, x.id, 1), say(K.RefuseThem, x.id, 2), say(K.DropInformer, x.id, 6), { key: K.Bide, orders: [], who: x.id }] })
        else if (x.mood === NetMood.Afraid) out.push({ ...m, options: [say(K.PayInformer, x.id, 3), say(K.SendAway, x.id, 4), say(K.HoldThem, x.id, 5), say(K.DropInformer, x.id, 6), { key: K.Bide, orders: [], who: x.id }] })
        break
      case D.NetSuccession: if (nx.ear[q] >= 0 && still(s, ps, q, m.info)) out.push({ ...m, options: [{ key: K.SellWord, orders: [net(O.NetSellIntel, q)], at: q }, ...(m.info === NetWordKind.NewReign ? [after(K.StandBehind, q, 2)] : []), ...(here && lookOver(s, nx, q).length > 0 && (o7 === null || s.year - o7.seasonAt[q] >= OPEN.seasonWord) ? [{ key: K.UseWord, orders: [net(O.NetFocus, q * 8 + 3)], at: q }] : []), { key: K.KeepWord, orders: [] }] }); break
    }
  }
  // the hunt goes on: asked again every few years while it is close
  for (let q = 0; q < nx.exp.length; q++) {
    const g = nx.stage[q]
    if (g === 0 || hunted.has(q) || !livePolity(ps, q) || (g < NetStage.Known && (g < NetStage.Watched || since(D.NetCrackdown) < NET.huntEvery))) continue
    out.push({ kind: D.NetCrackdown, polity: q, info: g, options: answers(q, g) })
  }
  const b = books(s, nx)
  if (b.income < b.upkeep && nx.coin < NET.runway * (b.upkeep - b.income) && since(D.NetLedger) >= NET.ledgerEvery) {
    const f = focus(s, nx)
    const last = ours(nx).filter((x) => x.role < 5 && quote(s, nx, O.NetRetrench, x.polity * 8 + x.role).yearly > 0.5).sort((x, y) => x.loyal - y.loyal || y.id - x.id)[0]
    const ear = nx.ear.findIndex((y, q) => y >= 0 && livePolity(ps, q))
    out.push({ kind: D.NetLedger, polity: f, info: Math.max(0, Math.floor(nx.coin / (b.upkeep - b.income))), options: [...closing(s, nx, f, true),
      ...(last ? [{ key: K.DropOfficial, orders: [net(O.NetRetrench, last.polity * 8 + last.role)], at: last.role, who: last.id }] : []), ...(ear >= 0 ? [{ key: K.SellWord, orders: [net(O.NetSellIntel, ear)], at: ear }] : []), bide] })
  }
  if (since(D.NetNudge) >= NET.nudgeEvery) for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q) && controls(nx, q)) out.push({ kind: D.NetNudge, polity: q, ...(s.seatRules >= QUIET_V ? holdAsk(s, st, nx, ps, q) : { info: 0, options: [...pulls(s, nx, ps, q, st.people).slice(0, 5), bide] }) })
  // (lane z3: from version 7 the back room comes every planEvery years, whatever else came, and first right after the first one at the door)
  if (o7 === null ? s.year - st.lastCard >= NET.planEvery : (st.lastKind[D.NetVenue] < 0 && !nx.matters.some((m) => m.kind === D.NetDoor)) || (st.lastKind[D.NetVenue] >= 0 && s.year - st.lastCard >= OPEN.doorGap && (s.year - st.lastKind[D.NetVenue] >= OPEN.planEvery || s.year - st.lastCard >= NET.planEvery + 1))) {
    const q = focus(s, nx)
    const list: Opt[] = []
    const house = (abroad: boolean): void => {
      const [t, k] = bestHouse(s, nx, q, abroad, st.people)
      if (t >= 0) list.push({ key: abroad ? K.OpenAbroad : K.OpenHouse, orders: [net(O.NetVenue, t * 8 + k)], at: t, detail: k })
    }
    if (q >= 0 && nx.stage[q] > 0) list.push(silence(q))
    if (q >= 0 && nx.stage[q] > 1) list.push(lieLow(q))
    house(false)
    if (q >= 0) {
      if (nx.ear[q] < 0) list.push({ key: K.PlaceInformer, orders: [net(O.NetInformer, q * 8)] })
      if (housesIn(s, nx, q).length > 0 && (o7 === null || ((!knows(s, nx, q) || controls(nx, q)) && !nx.matters.some((m) => m.kind === D.NetPick && m.polity === q)))) list.push(...lookOver(s, nx, q))
      if (o7 !== null && housesIn(s, nx, q).length > 0) { // lane z3: what coin is for
        if (evening(s, nx, q)) list.push({ key: K.GreatEvening, orders: [net(O.NetHost, q * 8)], at: nx.vTown[housesIn(s, nx, q)[0]] })
        if ((!evening(s, nx, q) || nx.exp[q] >= 15 || nx.ear[q] < 0) && o7.front[q] < s.year) list.push({ key: K.GoodName, orders: [net(O.NetHost, q * 8 + 1)], at: nx.vTown[housesIn(s, nx, q)[0]] })
      }
      list.push(strike(q))
    }
    house(true)
    const t = feasible(s, turns(s, nx, q)).slice(0, 1)
    out.push({ kind: D.NetVenue, polity: q, info: -1, options: [...feasible(s, list).slice(0, 5 - t.length), ...t, bide], short: dear(s, list).filter((o) => o.key !== K.RemoveRuler).slice(0, 2) }) // (the text names the price of removing the ruler)
  }
  return out
}

/** The other realms the network could turn to, the ones it has most in first. */
export function turns(s: HistoryState, nx: NetworkState, but: number): Opt[] {
  const all: [number, number][] = []
  for (let q = 0; q < nx.exp.length; q++) {
    const n = housesIn(s, nx, q).length, m = ours(nx, q).length
    if (q !== but && livePolity(s.pol, q) && n + m > 0) all.push([q, 10 * nx.stage[q] + 3 * m + n])
  }
  return all.sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([q]) => ({ key: K.TurnTo, orders: [net(O.NetFocus, q * 8)], at: q }))
}

export const feasible = (s: HistoryState, opts: Opt[]): Opt[] => opts.filter((o) => o.orders.every(([k, a, t]) => orderCheck(s, k, a, t) === OrderReason.None))

/** The options that only the purse stands in the way of. */
const dear = (s: HistoryState, opts: Opt[]): Short[] => opts.filter((o) => {
  const why = o.orders.map(([k, a, t]) => (isNetOrder(k) ? orderCheck(s, k, a, t) : orderCheck(s, k, a, t) === OrderReason.None ? OrderReason.None : -1))
  return why.includes(OrderReason.TooWeak) && why.every((r) => r === OrderReason.TooWeak || r === OrderReason.None)
}).map((o) => ({ ...o, why: 0 }))
/** What an informer heard is still so. */
function still(s: HistoryState, ps: PolityState, q: number, info: number): boolean {
  const R = s.rul, r = R !== null && q < R.pcap ? R.cur[q] : -1
  return info === NetWordKind.War ? ps.pWars[q] > 0 : info === NetWordKind.Treasury ? broke(s, ps, q) : info === NetWordKind.OldRuler ? r >= 0 && s.year - R!.rBorn[r] >= NET.oldAge : info === NetWordKind.NewReign ? r >= 0 && s.year - R!.rAcc[r] <= 3 : true
}

/** The network's decision of the year, if any (seatWatch's place for a Network seat). st.newRows is what the run pauses on. */
export function networkWatch(s: HistoryState, st: SeatState, nx: NetworkState): void {
  st.newRows = 0
  if (s.year <= st.opts.from || st.lostYear >= 0 || s.pol === null) return
  const all = asks(s, st, nx).filter((a) => nx.open === null || a.kind !== D.NetDoor || (a.info & 1) === 1 || s.year - st.lastCard >= OPEN.doorGap) // lane z3: a story keeps its distance
  // (what cannot wait first: the crown knows; someone taken)
  const rank = (a: Ask): number => (a.kind === D.NetCrackdown ? (a.info >= NetStage.Known ? -2 : a.info === NetStage.Questions ? 5.5 : 1.5) : a.kind === D.NetTaken ? -1 : a.kind === D.NetVenue && nx.open !== null ? NET_PRIORITY.indexOf(D.NetDoor) - 0.5 : NET_PRIORITY.indexOf(a.kind))
  const order = all.map((_, i) => i).sort((a, b) => rank(all[a]) - rank(all[b]) || a - b)
  for (const i of order) {
    const a = all[i]
    const opts = feasible(s, a.options)
    if (opts.length < 2 || (a.kind !== D.NetOrigin && opts.every((o) => o.orders.length > 0))) continue
    nx.matters = nx.matters.filter((m) => !(m.kind === a.kind && m.polity === a.polity && m.info === a.info))
    record(s, st, nx, a, opts, a.short ?? dear(s, a.options))
    return
  }
}

function record(s: HistoryState, st: SeatState, nx: NetworkState, a: Ask, opts: Opt[], short: Short[]): void {
  const ps = s.pol!, R = s.rul, q = a.polity, year = s.year
  const d = st.dYear.length
  const place = q >= 0 && ps.pCapital[q] >= 0 ? ps.pCapital[q] : nx.town
  // (the decision row's realm is -1: a Network seat rules no realm, so no throne's rule, deference or news reads one)
  st.dYear.push(year); st.dKind.push(a.kind); st.dPolity.push(-1); st.dSubject.push(q); st.dPlace.push(place); st.dInfo.push(a.info)
  const at = st.hud.length
  for (let i = 0; i < HUD_N; i++) st.hud.push(NaN)
  const ear = q >= 0 && nx.ear[q] >= 0
  if (ear) {
    // what the throne there would know: its own dashboard row and the heirs who live
    hudRow(s, q, st.hud, at)
    if (R !== null && q < R.pcap) for (let j = 0; j < R.hN[q]; j++) {
      const i = q * RULERS.heirs + j
      if (R.hDeath[i] <= year) continue
      st.heirBorn.push(R.hBorn[i]); st.heirFlags.push((R.hFemale[i] ? 1 : 0) | (R.hLegit[i] ? 2 : 0) | (R.hChild[i] ? 4 : 0))
    }
  }
  st.heirStart.push(st.heirBorn.length)
  st.foeStart.push(st.foePolity.length)
  st.dDiv.push(0)
  // (the elders take the least risky course; when the crown knows, or one of ours is taken, doing nothing is not it)
  const act = (a.kind === D.NetCrackdown && a.info >= NetStage.Known) || a.kind === D.NetTaken
  // (lane z3: an empty chair that would cost us the realm is filled)
  const hold = nx.open !== null && a.kind === D.NetOffice && q >= 0 && countBits(officesIn(nx, q)) === NET.control - 1 && nx.held.some((h) => h.polity === q && h.to < 0)
  const skip = (i: number): boolean => (act && opts[i].key === K.Bide && opts.length > 1) || (hold && opts[i].key !== K.PutForward && opts.some((o) => o.key === K.PutForward))
  let pick = opts.findIndex((_, i) => !skip(i))
  for (let i = pick + 1; i < opts.length; i++) if (!skip(i) && (NET_RISK[opts[i].key] ?? 0.5) < (NET_RISK[opts[pick].key] ?? 0.5)) pick = i
  st.dCourt.push(pick)
  st.lastKind[a.kind] = year
  if (a.kind === D.NetSuccession) nx.wordAt[q] = year
  if (a.kind === D.NetDoor && (a.info & 1) === 0) nx.open!.tales[a.info >> 1].year = year // lane z3: (told in the year of its card)
  if (a.kind === D.NetDoor && nx.open!.tales[a.info >> 1].id === NetTaleId.Doubt) nx.open!.tales[a.info >> 1].who2 = doubter(nx)?.id ?? -1 // lane v10house: (the one the card names is the one who goes)
  if (a.kind === D.NetPick && nx.open !== null) nx.open.seasonAt[q] = year // lane z3
  if (a.kind === D.NetAftermath && a.info === NetDeed.HoldWon) st.lastKind[D.NetNudge] = year
  for (const o of opts) {
    st.optKey.push(o.key)
    for (const [k, x, t] of o.orders) { st.orderKind.push(k); st.orderActor.push(x); st.orderTarget.push(t) }
    st.orderStart.push(st.orderKind.length)
  }
  st.optStart.push(st.optKey.length)
  st.newRows = 1
  st.lastCard = year
  // the card's figures
  const b = books(s, nx)
  const x0 = q >= 0 ? nx.exp[q] : 0
  let ahead = x0, owed = q >= 0 ? nx.owed[q] : 0
  if (q >= 0) for (let i = 1; i <= 5; i++) { ahead = exposureNext(s, nx, q, ahead, year + i, owed); owed *= 1 - NET.backShare }
  const others: NetCard['others'] = []
  for (let r = 0; r < nx.exp.length; r++) {
    if (r === q || !livePolity(ps, r)) continue
    const n = housesIn(s, nx, r).length, m = officesIn(nx, r)
    if (n > 0 || m > 0 || nx.ear[r] >= 0) others.push({ polity: r, exposure: nx.exp[r], raid: raidChance(s, nx, r), offices: m, houses: n, stage: nx.stage[r] })
  }
  nx.cards.push({
    d, polity: q, coin: nx.coin, income: b.income, upkeep: b.upkeep, exposure: x0, ahead, raid: q >= 0 ? raidChance(s, nx, q) : 0,
    offices: q >= 0 ? officesIn(nx, q) : 0, informer: ear, reign: R !== null && q >= 0 && q < R.pcap ? R.cur[q] : -1,
    hunter: R !== null && q >= 0 && q < R.pcap && nx.hunter[q] >= 0 && nx.hunter[q] === R.cur[q], low: q >= 0 && nx.low[q] > year ? nx.low[q] : -1,
    stage: q >= 0 ? nx.stage[q] : 0, stageAt: q >= 0 ? nx.stageAt[q] : -1, temper: temperOf(s, nx, q), watched: q >= 0 ? nx.watched[q] : -1, bribes: q >= 0 ? nx.bribes[q] : 0,
    friend: R !== null && q >= 0 && q < R.pcap && nx.friend[q] >= 0 && nx.friend[q] === R.cur[q], exile: q >= 0 ? nx.exile[q] : -1,
    attempts: attempts(s, nx, q), lastAttempt: q >= 0 && nx.strikes[q].length > 0 ? nx.strikes[q][nx.strikes[q].length - 1].year : -1, free: housesIn(s, nx, -1).length,
    others, houses: q >= 0 ? housesIn(s, nx, q).length : housesIn(s, nx).length,
    ...(nx.open !== null ? { hoard: q >= 0 ? hoard(s, nx, q) : 0, favour: q >= 0 && nx.open.favour[q] >= year ? nx.open.favour[q] : -1, front: q >= 0 && nx.open.front[q] >= year ? nx.open.front[q] : -1, ...(livePolity(ps, q) ? { size: sizeOf(ps, q), pay: payIn(s, nx, q) } : {}), foes: q >= 0 ? foes(nx, q) : 0, ...(a.asks ? { asks: a.asks } : {}) } : {}), // lane z3
    ...(lit(nx) ? { lamp: nx.open!.deep!.lamp, lampTo: lampTo(s, nx) } : {}), ...(landed(nx) !== null ? { rents: rents(s, nx), kin: nx.open!.deep!.kin, hostage: nx.open!.deep!.hostage, ...(q >= 0 && homeOf(s, nx) === q ? { peers: peersOdds(nx, q) } : {}) } : {}), // lane v10house
    strike: ear && removable(s, q) >= 0 ? quote(s, nx, O.NetAssassinate, q).cost : -1,
    short: short.map((o) => ({ ...figures(o), key: o.key, why: o.why })),
    options: opts.map((o) => figures(o)),
  })
  function figures(o: Opt): NetCard['options'][number] {
    const at0 = o.at ?? -1, detail = o.detail ?? -1
    if (o.orders.length === 0) return { cost: 0, gain: 0, yearly: 0, odds: -1, trace: -1, missed: -1, exposure: x0, traced: -1, back: 0, at: at0, detail, who: o.who ?? -1 }
    if (o.asks !== undefined) { // lane z3: the season's asks together
      const sum = (f: (x: NetAsk) => number): number => o.asks!.reduce((v, x) => v + f(x), 0)
      return { cost: sum((x) => x.cost), gain: 0, yearly: sum((x) => x.yearly), odds: o.asks[0].odds, trace: -1, missed: -1, exposure: x0 + sum((x) => x.exposure), traced: x0 + sum((x) => x.traced), back: 0, at: at0, detail, who: o.who ?? -1, asks: o.asks }
    }
    const [k, , t] = o.orders[o.quote ?? 0]
    const u = quote(s, nx, k, t)
    // (choosing whom to get to know costs nothing yet: what a purse would cost is the detail)
    if (o.key === K.Approach) { const p = quote(s, nx, k, t + NetWay.Purse); return { ...p, cost: 0, exposure: x0, traced: -1, at: at0, detail: detail >= 0 ? detail : Math.round(p.cost), who: p.who } }
    return { ...u, at: at0, detail: u.detail ?? detail, who: o.who ?? u.who }
  }
}
