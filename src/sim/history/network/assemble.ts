// network (lane sn0): History.seat.network from the state (copies: the run goes on).
import type { SeatNetwork } from '../../../contract.ts'
import type { NetworkState } from './state.ts'

export function assembleNetwork(nx: NetworkState): SeatNetwork {
  return {
    town: nx.town, family: nx.family, coin: nx.coin,
    venues: nx.vTown.map((town, v) => ({ town, kind: nx.vKind[v], opened: nx.vOpen[v], closed: nx.vClose[v], end: nx.vEnd[v] })),
    ties: nx.tPol.map((polity, i) => ({ polity, office: nx.tOff[i], from: nx.tFrom[i], to: nx.tTo[i], end: nx.tEnd[i], who: nx.tWho[i] })),
    people: nx.people.map((x) => ({ ...x })),
    held: nx.held.map((h) => ({ ...h })),
    log: nx.log.map((l) => ({ ...l })),
    cards: nx.cards.map((c) => ({ ...c, others: c.others.map((o) => ({ ...o })), options: c.options.map((o) => ({ ...o, ...(o.asks ? { asks: o.asks.map((a) => ({ ...a })) } : {}) })), ...(c.asks ? { asks: c.asks.map((a) => ({ ...a })) } : {}), short: c.short.map((o) => ({ ...o })) })),
    ...(nx.open !== null ? { tales: nx.open.tales.map((t) => ({ ...t })), origin: nx.open.origin, faith: nx.open.faith } : {}), // lane z3
    ...(nx.open !== null && nx.open.deep !== null ? { noble: nx.open.deep.noble === null ? null : { ...nx.open.deep.noble } } : {}), // lane v10house
    ...(nx.telling >= 0 ? { telling: nx.telling } : {}), // lane v8a
  }
}
