// network (lane sn0): the state of a Network seat's shadow network (HistoryState.net; null for every other run, and then every hook is a
// no-op). Its draws come only from its own stream, 'history-network'.
import type { NetCard, NetPerson, NetTale, NobleHouse } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'
import { LAMP } from './params.ts'

/** Something to be put to the player as soon as the year's one card is free: an empty chair, a word from court... */
export interface Matter { kind: number; polity: number; info: number; until: number; /** Not before this year. */ from?: number }

export interface NetworkState {
  rng: Rng
  town: number
  family: number
  coin: number
  // houses, struct-of-arrays (closed -1: open); vQuiet: the year until which a house keeps its back rooms empty
  vTown: number[]; vKind: number[]; vOpen: number[]; vClose: number[]; vEnd: number[]; vQuiet: number[]
  // officials (tTo -1: ours still); tWho: the person
  tPol: number[]; tOff: number[]; tFrom: number[]; tTo: number[]; tEnd: number[]; tWho: number[]
  /** Everyone known by name (network/people.ts); until: the year they leave an office that is not ours to a successor. */
  people: NetPerson[]
  until: number[]
  /** Per polity * 5 + office: who holds it (-1 nobody looked up yet). */
  holder: number[]
  /** Per polity: exposure 0.., the year the crown came to know (-1), lying low until, the reign that hunts us (-1), the reign last seen (-1), cheap officials until. */
  exp: number[]; known: number[]; low: number[]; hunter: number[]; reign: number[]; cheap: number[]
  /** Per polity: the hold of the realm slipping since (-1); our attempts on its rulers. */
  slip: number[]; strikes: { year: number; done: boolean; traced: boolean }[][]
  /** Per polity: the hunt (NetStage), since; the house watched (-1); the year someone was last taken; silence bought (fading), and what of it comes back. */
  stage: number[]; stageAt: number[]; watched: number[]; takenAt: number[]; raidAt: number[]; bribes: number[]; owed: number[]
  /** Per polity: the reign of a ruler who is our friend (-1); the heir we named (birth year, -1); in exile from it since (-1); told the road home. */
  friend: number[]; heir: number[]; exile: number[]; road: number[]
  /** Per polity: an informer at court since (-1 none); who. */
  ear: number[]; earWho: number[]
  held: { polity: number; from: number; to: number; ruled: number }[]
  matters: Matter[]
  /** The wars we led a realm into: the realm, the foe, the year, the war (-1 not begun). */
  wars: { polity: number; foe: number; year: number; war: number; done: boolean }[]
  /** Per polity: the year of its last word card. */
  wordAt: number[]
  /** The realm the player turned to (-1: whichever we have most in), and people cut loose or given up lately (years). */
  focus: number
  cuts: number[]
  log: { year: number; kind: number; polity: number; a: number; b: number; d: number }[]
  cards: NetCard[]
  evSeen: number
  /** lane v8a (link version 8; -1 before): this world's own number, for the words of its stories (SeatNetwork.telling). */
  telling: number
  /** lane z3 (link version 7, network/door.ts; null before): the first act. */
  open: OpenState | null
}
export interface OpenState {
  tales: NetTale[]
  /** The kind of house (NetOrigin; -1 not yet said) and its faith; the year the last one came to the door. */
  origin: number; faith: number; doorAt: number
  /** Per polity: good will at court until, an honest name until. */
  favour: number[]; front: number[]
  /** Per polity: the year of its last season at court (-1). */
  seasonAt: number[]
  /** Per polity: its size when last looked at (-1). */
  size: number[]
  /** Trade gained (or lost) for some years. */
  trade: { until: number; add: number }[]
  /** Where a season's first ask was made (so that the card's prices hold for all it asks): year, realm, the offices held, how many are asked. */
  asked: [number, number, number, number]
  /** A town that fell lately, known to our people: the town, the year (-1). */
  fell: number; fellAt: number; evAt: number
  /** lane v10house (link version 10, network/noble.ts; null before). */
  deep: DeepState | null
}
export interface DeepState {
  /** The realm's great noble house as the network was founded (null: none); the old claim is kept warm; cousins who could marry, and the year the last one came of age; the heir lives at court until (-1). */
  noble: NobleHouse | null; /** The realm whose peers they are; the land lies in another one now. */ home: number; across: boolean; claim: boolean; kin: number; kinAt: number; hostage: number
  /** Ties that come back (NetTaleId Kin, Grown, Heir; the person, -1; the year); what was done before the peers judge; how often half the land was given back. */
  ties: { id: number; who: number; due: number }[]; plea: number; given: number
  /** Whom the story that is about to be told is about (houseTales.ts). */
  cast: number
  /** A hidden order's belief. */
  lamp: number
}

export const createDeep = (): DeepState => ({ noble: null, home: -1, across: false, claim: false, kin: 0, kinAt: -1, hostage: -1, ties: [], plea: 0, given: 0, cast: -1, lamp: LAMP.start })
export const createOpen = (): OpenState => ({ deep: null, tales: [], origin: -1, faith: -1, doorAt: -1, favour: [], front: [], seasonAt: [], size: [], trade: [], asked: [-1, -1, 0, 1], fell: -1, fellAt: -1, evAt: 0 })
export function createNetwork(town: number, rng: Rng): NetworkState {
  return {
    rng, town, family: -1, coin: 0, vTown: [], vKind: [], vOpen: [], vClose: [], vEnd: [], vQuiet: [], tPol: [], tOff: [], tFrom: [], tTo: [], tEnd: [], tWho: [],
    people: [], until: [], holder: [], exp: [], known: [], low: [], hunter: [], reign: [], cheap: [], slip: [], strikes: [], stage: [], stageAt: [], watched: [], takenAt: [], raidAt: [], bribes: [], owed: [],
    friend: [], heir: [], exile: [], road: [], ear: [], earWho: [], held: [], matters: [], wars: [], wordAt: [], focus: -1, cuts: [], log: [], cards: [], evSeen: 0, telling: -1, open: null,
  }
}

/** Room for polities 0..P - 1. */
export function ensureNet(nx: NetworkState, P: number): void {
  while (nx.exp.length < P) {
    nx.exp.push(0); nx.strikes.push([]); nx.stage.push(0); nx.bribes.push(0); nx.owed.push(0)
    for (const a of [nx.known, nx.low, nx.hunter, nx.reign, nx.cheap, nx.slip, nx.stageAt, nx.watched, nx.friend, nx.heir, nx.exile, nx.road, nx.ear, nx.earWho]) a.push(-1)
    nx.takenAt.push(-1000); nx.raidAt.push(-1000); nx.wordAt.push(-1000)
    for (let o = 0; o < 5; o++) nx.holder.push(-1)
    if (nx.open !== null) { nx.open.favour.push(-1); nx.open.front.push(-1); nx.open.seasonAt.push(-1); nx.open.size.push(-1) }
  }
}
