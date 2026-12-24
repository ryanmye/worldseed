// network (lane sn0): the state of a Network seat's shadow network (HistoryState.net; null for every other run, and then every hook is a
// no-op). Its draws come only from its own stream, 'history-network'.
import type { NetCard } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'

/** Something to be put to the player as soon as the year's one card is free: an empty chair, a word from court... */
export interface Matter { kind: number; polity: number; info: number; until: number }

export interface NetworkState {
  rng: Rng
  town: number
  family: number
  coin: number
  // houses, struct-of-arrays (closed -1: open)
  vTown: number[]; vKind: number[]; vOpen: number[]; vClose: number[]; vEnd: number[]
  // officials (tTo -1: ours still)
  tPol: number[]; tOff: number[]; tFrom: number[]; tTo: number[]; tEnd: number[]
  /** Per polity: exposure 0.., the year the crown came to know (-1), lying low until, the reign that hunts us (-1), the reign last seen (-1), cheap officials until, years of our attempts on its rulers. */
  exp: number[]; known: number[]; low: number[]; hunter: number[]; reign: number[]; cheap: number[]; /** the hold of the realm slipping since (-1) */ slip: number[]; strikes: number[][]
  /** Per polity: an informer at court since (-1 none), wavering since (-1). */
  ear: number[]; waver: number[]
  held: { polity: number; from: number; to: number; ruled: number }[]
  matters: Matter[]
  /** Per polity: the year of its last word card; per DecisionKind the year of its last card (seat state's lastKind). */
  wordAt: number[]
  log: { year: number; kind: number; polity: number; a: number; b: number; d: number }[]
  cards: NetCard[]
  evSeen: number
}

export function createNetwork(town: number, rng: Rng): NetworkState {
  return {
    rng, town, family: -1, coin: 0, vTown: [], vKind: [], vOpen: [], vClose: [], vEnd: [], tPol: [], tOff: [], tFrom: [], tTo: [], tEnd: [],
    exp: [], known: [], low: [], hunter: [], reign: [], cheap: [], slip: [], strikes: [], ear: [], waver: [], held: [], matters: [], wordAt: [], log: [], cards: [], evSeen: 0,
  }
}

/** Room for polities 0..P - 1. */
export function ensureNet(nx: NetworkState, P: number): void {
  while (nx.exp.length < P) {
    nx.exp.push(0); nx.known.push(-1); nx.low.push(-1); nx.hunter.push(-1); nx.reign.push(-1); nx.cheap.push(-1); nx.slip.push(-1); nx.strikes.push([])
    nx.ear.push(-1); nx.waver.push(-1); nx.wordAt.push(-1000)
  }
}
