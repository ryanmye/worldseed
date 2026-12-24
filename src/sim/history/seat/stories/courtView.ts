// Throne stories of lane tsA: a small stand-in state for the tests of the story files (no simulation), and a run to play cards on.
import { RULERS } from '../../rulers/params.ts'
import type { StoryDef, StoryRun, StoryView } from './types.ts'

const H = RULERS.heirs
export interface ViewIn {
  year: number
  reign?: number
  /** How reign 0 ended (ReignEnd). */
  cause?: number
  /** Captain 0's fate, battles, fame; realm at war; birth of the ruler; ability; how reign 1 came. */
  fate?: number
  battles?: number
  fame?: number
  wars?: number
  born?: number
  ability?: number
  house?: number
  events?: unknown[]
  /** Heirs: birth years (all men, legitimate, alive). */
  heirs?: number[]
  extra?: Record<string, unknown>
}
/** Realm 0 (capital 0, a second town 1 without walls), ruled by reign 0 from 780 (reign 1 follows it), captain 0 born 760. */
export function view(o: ViewIn): StoryView {
  const heirs = o.heirs ?? [790], pool = (f: (i: number) => number) => Int32Array.from({ length: H }, (_, i) => (i < heirs.length ? f(i) : 0))
  const born = o.born ?? 740, r = o.reign ?? 0
  const R = {
    hN: [heirs.length], hBorn: pool((i) => heirs[i]), hDeath: pool(() => 9999), hLegit: pool(() => 1), hFemale: pool(() => 0), hChild: pool(() => 1), hParent: pool(() => 0),
    rBorn: [born, 790], rAcc: [780, o.year], rAbility: [o.ability ?? 0.8, 1], rFemale: [0, 0], rCause: [o.cause ?? 0, 0], rPred: [-1, 0], rParent: [-1, 0], rHow: [1, 1], rDyn: [0, 0],
    law: [0], cognatic: [0], cur: [r], mA: [], mB: [], mYear: [], mActive: [], mEnd: [], union: [-1], lost: [-1000],
  }
  const bat = {
    cPolity: [0], cReign: [-1], cFate: [o.fate ?? 0], cFirst: [790], cLast: [Math.min(o.year, 800)], cBorn: [760], cRetire: [60], cDyn: [-1], cFame: [o.fame ?? 4], cFameYear: [o.year], cFemale: [0], cHome: [1], cBase: [1],
    cBattles: [o.battles ?? 5], cWins: [4], cTrait: [0], cWar: [0],
  }
  return { s: { events: o.events ?? [], bat, living: [0, 1], pop: [9000, 3000], abandoned: [-1, -1], year: o.year, soc: null }, st: {}, ps: { pPeople: [0], pWars: [o.wars ?? 0], polity: [0, 0], walls: [1, 0], pMembers: [2], pEnded: [-1, -1] }, R, year: o.year, p: 0, k: 0, cap: 0, r, house: o.house ?? 0, from: 0, ...o.extra } as unknown as StoryView
}

/** Begins the story at `v` and answers its first card with `key`. */
export function begun(def: StoryDef, v: StoryView, key: number, failed?: true): StoryRun {
  const b = def.begin(v)!
  const run: StoryRun = { id: def.id, polity: 0, house: 0, reign: v.r, start: v.year, end: -1, outcome: 0, data: b.data.slice(), cards: [] }
  answerWith(run, 0, key, v.year, failed)
  return run
}
export function answerWith(run: StoryRun, stage: number, key: number, year: number, failed?: true): void {
  run.cards.push({ d: run.cards.length, stage, key, year, data: run.data.slice(), effects: [], ...(failed ? { failed } : {}) })
}
/** The stage of the card a step asks for (-1 none), and its option keys. */
export const stageOf = (x: ReturnType<StoryDef['step']>): number => (x && 'card' in x ? x.card.stage : -1)
