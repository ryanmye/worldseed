// Throne stories (lane tsC): a small stand-in realm for the tests of T10, T14, T18 and T19, and runs with their cards answered.
import { RULERS } from '../../rulers/params.ts'
import type { StoryRun, StoryView } from './types.ts'

const H = RULERS.heirs

export interface Realm {
  year: number
  /** The reign now: 1 the story's, 2 its successor. */
  reign?: number
  treas?: number
  unpaid?: number
  lost?: number
  wars?: number
  /** The first heir: born, 0 dead. */
  heir?: number
  /** How reign 1 (and 2) came to the throne, how reigns 0 and 1 ended, the birth of reign 2. */
  how?: number
  how2?: number
  cause0?: number
  cause1?: number
  born2?: number
  events?: object[]
}

/** Realm 0 of house 0: reign 0 to 798, reign 1 (born 768) from 798, an heir born 785 unless said otherwise. */
export function realm(x: Realm): StoryView {
  const heir = x.heir ?? 785
  const pool = (v: number) => { const a = new Int32Array(H); a[0] = v; return a }
  const R = {
    pcap: 1, hN: [heir > 0 ? 1 : 0], hBorn: pool(heir), hDeath: pool(990), hLegit: pool(1), hFemale: pool(0), hParent: pool(1), hChild: pool(1), cognatic: [0], law: [2],
    rPred: [-1, 0, 1], rPolity: [0, 0, 0], rDyn: [0, 0, 0], rFemale: [0, 0, 0], rBorn: [750, 768, x.born2 ?? 785], rAcc: [795, 798, x.year], rEnd: [798, x.reign === 2 ? x.year : -1, -1],
    rHow: [1, x.how ?? 1, x.how2 ?? 1], rCause: [x.cause0 ?? 4, x.cause1 ?? 1, 0], lost: [x.lost ?? -1000],
  }
  const fin = { pcap: 1, treas: [x.treas ?? 5], unpaid: [x.unpaid ?? 0], lastDefault: [-1000], revOrd: [1], debt: [0] }
  return { s: { events: x.events ?? [], fin, year: x.year, pop: [9000, 4000, 2000], outpost: [0, 0, 0] }, st: {}, ps: { pPeople: [0], pWars: [x.wars ?? 0], pCapital: [0], polity: [0, 0, 0] }, R, year: x.year, p: 0, k: 0, cap: 0, r: x.reign ?? 1, house: 0, from: 0 } as unknown as StoryView
}

export const runOf = (id: number, data: number[], key: number, year = 798): StoryRun => ({ id, polity: 0, house: 0, reign: 1, start: year, end: -1, outcome: 0, data: data.slice(), cards: [{ d: 0, stage: 0, key, year, data: data.slice(), effects: [] }] })
export const answered = (run: StoryRun, stage: number, key: number, year: number, failed?: true): number => run.cards.push({ d: run.cards.length, stage, key, year, data: run.data.slice(), effects: [], ...(failed ? { failed } : {}) })
/** The stage of the card a step asks for, or minus the ending it gives less 100 (-101: ending 1), or null. */
export const said = (x: { card: { stage: number } } | { end: number } | null): number | null => x === null ? null : 'card' in x ? x.card.stage : -100 - x.end
