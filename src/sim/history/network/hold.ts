// network (lane v8a, link version 8): what a realm ruled from behind the throne asks of us. AI play-test #7: "after the network is won the same card
// returns with the same three answers". Before version 8 one card asked, every few years, what the realm should do. Now the card is about what goes on
// there (HoldMatter): the eyes on our doors, the head under the crown, a war, the last chair at the council, one of ours grown cold, a neighbour
// where we have no door, a full strongroom; and only when none of these is so, the council's day as before. The matter most out of the ordinary comes
// first, one told lately later. The answers are acts the network always had, at their own price and risk: nothing here is capped, and nothing is new
// but the question. Pure reads; what an answer does is acts.ts's.
import { HoldMatter as M, NetStage, OrderKind as O, SeatOptionKey as K, DecisionKind } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from '../seat/state.ts'
import type { PolityState } from '../polity/state.ts'
import { finRevOrd } from '../finance/hooks.ts'
import { NET } from './params.ts'
import type { NetworkState } from './state.ts'
import { doorShut, holderOf, ours } from './people.ts'
import { housesIn, officesIn, removable } from './reads.ts'
import { after, bide, closing, feasible, lieLow, lookOver, net, pulls, say, silence, strike, turns, type Opt } from './watch.ts'

export const HOLD = {
  /** The hunt is a matter from this exposure on; one of ours is cold below this loyalty; the strongroom is full from this many years of revenue. */
  eyes: 0.8, cold: 0.42, full: 2,
  /** A reign this young, a ruler this old or under this age is a matter by itself. */
  young: 4, child: 18,
  /** The same matter again within `rest` years gives way by up to `turn`; under `floor` nothing is out of the ordinary. */
  rest: 25, turn: 6, floor: 1,
} as const

/** The card of a realm we hold: its matter (the decision's info: HoldMatter, and for one of ours grown cold + 8 x the person) and its answers. */
export function holdAsk(s: HistoryState, st: SeatState, nx: NetworkState, ps: PolityState, q: number): { info: number; options: Opt[] } {
  const R = s.rul, y = s.year, all = pulls(s, nx, ps, q, st.people, true)
  const pull = (...keys: number[]): Opt[] => keys.flatMap((k) => all.filter((o) => o.key === k))
  const r = R !== null && q < R.pcap ? R.cur[q] : -1, age = r >= 0 ? y - R!.rBorn[r] : -1
  const houses = housesIn(s, nx, q).length
  const found: { m: number; score: number; options: Opt[]; who?: number }[] = []
  // (a matter needs two answers that do something)
  const add = (m: number, score: number, options: Opt[], who = 0): void => {
    const opts = feasible(s, options).filter((o, i, xs) => xs.findIndex((z) => z.key === o.key && z.at === o.at) === i).slice(0, 4)
    if (opts.length < 2) return
    let last = -1000
    for (let d = st.dYear.length - 1; d >= 0 && last < 0; d--) if (st.dKind[d] === DecisionKind.NetNudge && st.dSubject[d] === q && (st.dInfo[d] & 7) === m) last = st.dYear[d]
    const since = Math.min(HOLD.rest, y - last)
    found.push({ m, score: score - HOLD.turn * (1 - since / HOLD.rest), options: opts, who })
  }
  // the eyes on our doors
  const x = nx.exp[q]
  if (nx.stage[q] > NetStage.Quiet || x >= HOLD.eyes * NET.steps[0]) add(M.Eyes, 4 + 2 * nx.stage[q], [silence(q), lieLow(q), ...closing(s, nx, q, false), ...(houses > 0 && nx.open !== null && nx.open.front[q] < y ? [{ key: K.GoodName, orders: [net(O.NetHost, q * 8 + 1)], at: nx.vTown[housesIn(s, nx, q)[0]] } as Opt] : [])])
  // the head under the crown
  if (r >= 0) {
    const friend = nx.friend[q] === r, hunts = nx.hunter[q] === r, fresh = y - R!.rAcc[r] <= HOLD.young
    if (!friend && (hunts || fresh || age >= NET.oldAge || (age >= 0 && age < HOLD.child))) add(M.Crown, hunts ? 7 : fresh ? 4.5 : 4, [after(K.StandBehind, q, 2), ...pull(K.PullHeir), ...(removable(s, q) >= 0 ? [strike(q)] : [])])
  }
  // a war the realm is in
  if (all.some((o) => o.key === K.PullPeace)) add(M.War, 5.5, pull(K.PullPeace, K.PullAlly, K.PullLevy, K.PullCalm))
  // the chair at the council that is not ours
  for (let o = 0; o < 5; o++) if (!(officesIn(nx, q) & (1 << o))) {
    const h = holderOf(nx, q, o)
    if (h >= 0 && !doorShut(nx.people[h], y)) { add(M.Chair, 3.5, [...lookOver(s, nx, q), ...pull(K.PullHeir, K.PullLevy, K.PullCalm, K.PullBuild)]); break }
  }
  // one of ours grown cold
  let cold = -1
  for (const p of ours(nx, q)) if (p.role < 5 && p.mood === 0 && p.loyal < HOLD.cold && (cold < 0 || p.loyal < nx.people[cold].loyal)) cold = p.id
  if (cold >= 0) add(M.Cold, 5, [say(K.PayInformer, cold, 0), say(K.PromiseThem, cold, 1), { key: K.DropOfficial, orders: [net(O.NetRetrench, q * 8 + nx.people[cold].role)], at: nx.people[cold].role, who: cold }], cold)
  // the neighbour
  const next = turns(s, nx, q).slice(0, 1), war = pull(K.PullWar)
  if (war.length > 0) add(M.Abroad, 3 + Math.min(1, (war[0].detail ?? 0) / 150), [...war, ...next, ...pull(K.PullHeir, K.PullBuild, K.PullLevy)])
  // a full strongroom
  const rev = finRevOrd(s, q), full = s.fin !== null && rev > 0 ? s.fin.treas[q] / rev : 0
  if (full >= HOLD.full) add(M.Plenty, 3.2 + Math.min(1, full / 10), [...pull(K.PullBuild, K.PullWar, K.PullLevy, K.PullCalm)])
  let best = found[0]
  for (const f of found) if (f.score > best.score) best = f
  if (best === undefined || best.score < HOLD.floor) return { info: M.Council, options: [...pulls(s, nx, ps, q, st.people).slice(0, 5), bide] }
  return { info: best.m + 8 * (best.m === M.Cold ? best.who! : 0), options: [...best.options, bide] }
}
