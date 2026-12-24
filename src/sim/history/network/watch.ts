// network (lane sn0): the network's cards (DecisionKind 56-76), one a year at most, the most pressing first (NET_PRIORITY); in place of the
// throne's watcher for a Network seat. Pure reads of the world: it draws nothing and pushes no event; it records the decision row and the
// figures the card shows (NetCard). Every option's order has passed the orders' own check, so it can be paid for and done. Fog: a realm
// is only named when the network has a house, an official or an informer there, or its people have met it.
import { DecisionKind as D, OrderKind as O, OrderReason, SeatOptionKey as K, type NetCard } from '../../../contract.ts'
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
import { WAR } from '../polity/params.ts'
import { NET, NET_PRIORITY, NET_RISK, OFFICE_ORDER } from './params.ts'
import type { NetworkState } from './state.ts'
import { bestHouse, books, controls, countBits, exposureNext, housesIn, livePolity, officesIn, quote, raidChance, realmOf, removable, takings, worldWealth } from './reads.ts'

type Ord = [number, number, number]
/** An option: its key, its orders (kind, actor, target), the figures of which order the card quotes (-1 the first), its object and detail. */
interface Opt { key: number; orders: Ord[]; quote?: number; at?: number; detail?: number }
interface Ask { kind: number; polity: number; info: number; options: Opt[] }

/** The realm the network cares for most now: the most officials, informer, houses; one already held only when there is no other. */
function focus(s: HistoryState, nx: NetworkState): number {
  const ps = s.pol!
  let best = -1, bs = -Infinity
  for (let q = 0; q < nx.exp.length; q++) {
    if (!livePolity(ps, q)) continue
    const n = housesIn(s, nx, q).length, m = countBits(officesIn(nx, q))
    if (n + m === 0 && nx.ear[q] < 0) continue
    const x = 3 * m + 2 * n + (nx.ear[q] >= 0 ? 2 : 0) + (q === realmOf(s, nx.town) ? 1 : 0) - (controls(nx, q) ? 100 : 0)
    if (x > bs) { bs = x; best = q }
  }
  return best
}

const net = (kind: number, target: number): Ord => [kind, 0, target]
const bide: Opt = { key: K.Bide, orders: [] }
const openOffice = (nx: NetworkState, q: number): number => { const m = officesIn(nx, q); for (const o of OFFICE_ORDER) if (!(m & (1 << o))) return o; return -1 }
const official = (nx: NetworkState, q: number, key: number = K.BuyOfficial): Opt[] => { const o = openOffice(nx, q); return o < 0 ? [] : [{ key, orders: [net(O.NetTie, q * 8 + o)], at: o }] }
const strike = (q: number): Opt => ({ key: K.RemoveRuler, orders: [net(O.NetAssassinate, q)] })
const silence = (q: number): Opt => ({ key: K.BuySilence, orders: [net(O.NetBribe, q)] })
const lieLow = (q: number): Opt => ({ key: K.LieLow, orders: [net(O.NetCutouts, q)] })

/** The house of realm q the authorities look at most (the last opened of its town closes: only offered when it is that one). */
function closing(s: HistoryState, nx: NetworkState, q: number, poorest: boolean): Opt[] {
  const mean = worldWealth(s)
  const all = housesIn(s, nx, q)
  if (housesIn(s, nx).length < 2) return []
  let best = -1, bs = -Infinity
  for (const v of all) {
    const x = poorest ? NET.keep[nx.vKind[v]] - takings(s, nx.vTown[v], nx.vKind[v], mean) : NET.drip[nx.vKind[v]]
    if (x >= bs) { bs = x; best = v }
  }
  if (best < 0) return []
  let last = best
  for (const v of all) if (nx.vTown[v] === nx.vTown[best] && v > last) last = v // (NetVenue + 7 closes the town's last opened house)
  return [{ key: K.CloseHouse, orders: [net(O.NetVenue, nx.vTown[last] * 8 + 7)], at: nx.vTown[last], detail: nx.vKind[last] }]
}

/** What the captured realm q can be made to do: war on the neighbour it stands best against, peace, calm, a levy. */
function pulls(s: HistoryState, ps: PolityState, q: number, people: number): Opt[] {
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
  out.push({ key: K.PullCalm, orders: [[O.Placate, q, -1], hand(2)], quote: 1 })
  out.push({ key: K.PullLevy, orders: [[O.Levy, q, -1], hand(3)], quote: 1 })
  return out
}

/** The year's possible cards. */
function asks(s: HistoryState, st: SeatState, nx: NetworkState): Ask[] {
  const ps = s.pol!, out: Ask[] = []
  const since = (k: number): number => s.year - st.lastKind[k]
  for (let q = 0; q < nx.exp.length; q++) {
    if (nx.exp[q] < NET.asked || !livePolity(ps, q) || housesIn(s, nx, q).length === 0) continue
    const known = nx.known[q] >= 0
    if (!known && since(D.NetCrackdown) < NET.askEvery) continue
    const ask: Ask = { kind: D.NetCrackdown, polity: q, info: known ? 1 : 0, options: [silence(q), lieLow(q), ...closing(s, nx, q, false), ...(known ? [strike(q)] : []), bide] }
    if (known || nx.exp[q] >= NET.known) out.unshift(ask); else out.push(ask)
  }
  const b = books(s, nx)
  if (b.income < b.upkeep && nx.coin < NET.runway * (b.upkeep - b.income) && since(D.NetLedger) >= NET.ledgerEvery) {
    const f = focus(s, nx)
    let drop: Opt[] = []
    for (let i = nx.tPol.length - 1; i >= 0 && drop.length === 0; i--) if (nx.tTo[i] < 0) drop = [{ key: K.DropOfficial, orders: [net(O.NetRetrench, nx.tPol[i] * 8 + nx.tOff[i])], at: nx.tOff[i] }]
    let sell: Opt[] = []
    for (let q = 0; q < nx.ear.length && sell.length === 0; q++) if (nx.ear[q] >= 0 && livePolity(ps, q)) sell = [{ key: K.SellWord, orders: [net(O.NetSellIntel, q)], at: q }]
    out.push({ kind: D.NetLedger, polity: f, info: Math.max(0, Math.floor(nx.coin / (b.upkeep - b.income))), options: [...closing(s, nx, f, true), ...drop, ...sell, bide] })
  }
  for (const m of nx.matters) {
    const q = m.polity
    if (!livePolity(ps, q)) continue
    const here = housesIn(s, nx, q).length > 0
    if (m.kind === D.NetExposed) out.push({ ...m, options: [lieLow(q), silence(q), strike(q), bide] })
    else if (m.kind === D.NetTarget && s.rul !== null && s.rul.cur[q] === m.info) out.push({ ...m, options: [strike(q), silence(q), lieLow(q), bide] })
    else if (m.kind === D.NetOffice && !(officesIn(nx, q) & (1 << m.info))) out.push({ ...m, options: [{ key: K.PutForward, orders: [net(O.NetRecommend, q * 8 + m.info)], at: m.info }, { key: K.LetOfficeGo, orders: [], at: m.info }] })
    else if (m.kind === D.NetInformer && nx.waver[q] >= 0) out.push({ ...m, options: [{ key: K.PayInformer, orders: [net(O.NetInformer, q * 8 + 1)] }, { key: K.DropInformer, orders: [net(O.NetInformer, q * 8 + 2)] }, bide] })
    else if (m.kind === D.NetSuccession && nx.ear[q] >= 0) out.push({ ...m, options: [{ key: K.SellWord, orders: [net(O.NetSellIntel, q)], at: q }, ...(here ? official(nx, q, K.UseWord) : []), { key: K.KeepWord, orders: [] }] })
  }
  if (since(D.NetNudge) >= NET.nudgeEvery) for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q) && controls(nx, q)) out.push({ kind: D.NetNudge, polity: q, info: 0, options: [...pulls(s, ps, q, st.people), bide] })
  if (s.year - st.lastCard >= NET.planEvery) {
    const q = focus(s, nx)
    const list: Opt[] = []
    const house = (abroad: boolean): void => {
      const [t, k] = bestHouse(s, nx, q, abroad, st.people)
      if (t >= 0) list.push({ key: abroad ? K.OpenAbroad : K.OpenHouse, orders: [net(O.NetVenue, t * 8 + k)], at: t, detail: k })
    }
    house(false)
    if (q >= 0) {
      if (nx.ear[q] < 0) list.push({ key: K.PlaceInformer, orders: [net(O.NetInformer, q * 8)] })
      if (housesIn(s, nx, q).length > 0) list.push(...official(nx, q))
      list.push(strike(q))
      if (nx.exp[q] >= 0.6 * NET.asked) list.push(lieLow(q))
    }
    house(true)
    out.push({ kind: D.NetVenue, polity: q, info: -1, options: [...feasible(s, list).slice(0, 5), bide] })
  }
  return out
}

const feasible = (s: HistoryState, opts: Opt[]): Opt[] => opts.filter((o) => o.orders.every(([k, a, t]) => orderCheck(s, k, a, t) === OrderReason.None))

/** The network's decision of the year, if any (seatWatch's place for a Network seat). st.newRows is what the run pauses on. */
export function networkWatch(s: HistoryState, st: SeatState, nx: NetworkState): void {
  st.newRows = 0
  if (s.year <= st.opts.from || st.lostYear >= 0 || s.pol === null) return
  const all = asks(s, st, nx)
  const rank = (a: Ask): number => NET_PRIORITY.indexOf(a.kind)
  const order = all.map((_, i) => i).sort((a, b) => rank(all[a]) - rank(all[b]) || a - b)
  for (const i of order) {
    const a = all[i]
    const opts = feasible(s, a.options)
    if (opts.length < 2 || opts.every((o) => o.orders.length > 0)) continue
    nx.matters = nx.matters.filter((m) => !(m.kind === a.kind && m.polity === a.polity && m.info === a.info))
    record(s, st, nx, a, opts)
    return
  }
}

function record(s: HistoryState, st: SeatState, nx: NetworkState, a: Ask, opts: Opt[]): void {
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
  let pick = 0
  for (let i = 1; i < opts.length; i++) if ((NET_RISK[opts[i].key] ?? 0.5) < (NET_RISK[opts[pick].key] ?? 0.5)) pick = i
  st.dCourt.push(pick)
  st.lastKind[a.kind] = year
  if (a.kind === D.NetSuccession) nx.wordAt[q] = year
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
  let ahead = x0
  if (q >= 0) for (let i = 1; i <= 5; i++) ahead = exposureNext(s, nx, q, ahead, year + i)
  const others: NetCard['others'] = []
  for (let r = 0; r < nx.exp.length; r++) {
    if (r === q || !livePolity(ps, r)) continue
    const n = housesIn(s, nx, r).length, m = officesIn(nx, r)
    if (n > 0 || m > 0 || nx.ear[r] >= 0) others.push({ polity: r, exposure: nx.exp[r], raid: raidChance(nx, r, nx.exp[r]), offices: m, houses: n })
  }
  nx.cards.push({
    d, polity: q, coin: nx.coin, income: b.income, upkeep: b.upkeep, exposure: x0, ahead, raid: q >= 0 ? raidChance(nx, q, exposureNext(s, nx, q, x0)) : 0,
    offices: q >= 0 ? officesIn(nx, q) : 0, informer: ear, reign: R !== null && q >= 0 && q < R.pcap ? R.cur[q] : -1,
    hunter: R !== null && q >= 0 && q < R.pcap && nx.hunter[q] >= 0 && nx.hunter[q] === R.cur[q], low: q >= 0 && nx.low[q] > year ? nx.low[q] : -1,
    others, houses: q >= 0 ? housesIn(s, nx, q).length : housesIn(s, nx).length,
    strike: ear && removable(s, q) >= 0 ? quote(s, nx, O.NetAssassinate, q).cost : -1,
    options: opts.map((o) => {
      const at0 = o.at ?? -1, detail = o.detail ?? -1
      if (o.orders.length === 0) return { cost: 0, gain: 0, yearly: 0, odds: -1, trace: -1, exposure: x0, traced: -1, at: at0, detail }
      const [k, , t] = o.orders[o.quote ?? 0]
      return { ...quote(s, nx, k, t), at: at0, detail }
    }),
  })
}
