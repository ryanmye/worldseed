// Throne stories: the rules every story keeps (types.ts), checked on the files without a simulation, and the director on a real
// seat (seed 61343, whose first child king comes early): older links replay unchanged, a story ends, the choices matter.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey, decisionOrders, type History, type Order } from '../../../../contract.ts'
import { generateWorld, simulateHistory } from '../../../../sim/index.ts'
import { createRunner } from '../../index.ts'
import { STORIES } from './index.ts'
import { STORY } from './director.ts'
import { STORIES_V, STORY_KINDS, STORY_RISK } from './params.ts'
import { End } from './types.ts'
import { plainWords } from './testWords.ts'
import { hashAll } from '../hashing.ts'
import { decisionCardModel } from '../../../../ui/seat/cardModel.ts'

const FILES = import.meta.glob('./t[0-9][0-9].ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const code = (src: string) => src.split('\n').filter((l) => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*')).join('\n')

describe('the story files', () => {
  it('every file is listed once, under its own number and family', () => {
    expect(STORIES.length).toBe(Object.keys(FILES).length)
    for (const f of Object.keys(FILES)) expect(STORIES.filter((x) => x.id === Number(f.slice(3, 5))).length, f).toBe(1)
    for (const x of STORIES) expect(STORY_KINDS).toContain(x.kind)
  })
  it('a story draws nothing, pushes nothing and reads nothing a court could not know', () => {
    for (const [f, src] of Object.entries(FILES)) expect(/rDeath|\.kill\b|pCrisisUntil|\.rng\b|Math\.(random|pow)|events\.push|[\w)\]] \*\* [\w(]/.test(code(src)), f).toBe(false)
  })
  it('a story in play has its limits, its primer and persona entries and the words of every ending', () => {
    for (const x of STORIES) {
      if (!x.ready) { expect(x.begin({} as never)).toBe(null); continue }
      expect(x.drama >= 1 && x.drama <= 10 && x.cool >= 20 && x.maxYears >= 4 && x.maxYears <= 60, x.key).toBe(true)
      expect(x.primer.length > 80 && x.persona.length > 40, x.key).toBe(true)
      const run = { id: x.id, polity: 0, house: 0, reign: 0, start: 790, end: 800, outcome: 0, data: new Array(16).fill(0), cards: [] }
      for (const o of [End.Faded, End.Swept]) expect(x.ending(plainWords, o, run).length, x.key).toBeGreaterThan(20)
    }
  })
  it('every story key has a risk', () => {
    for (const [n, k] of Object.entries(SeatOptionKey)) if (n.startsWith('Story')) expect(STORY_RISK[k], n).toBeGreaterThan(0)
  })
})

/** Plays the seat from 700, answering each card with `pick` (an option index), to `until`. */
function play(until: number, version: number, pick: (h: History, d: number) => number): { h: History; orders: Order[] } {
  const orders: Order[] = []
  const opts = { preset: 'realistic' as const, presetVersion: version, seat: { kind: 1 as const, id: 0, from: 700 }, years: until }
  const run = createRunner(generateWorld(61343, { subdivisions: 48 }), opts)
  let h: History
  for (;;) {
    const y = run.playSeat(until)
    h = run.advance(y).history
    if (y >= until || h.seat!.lostYear >= 0) return { h, orders }
    const D = h.seat!.decisions
    const o: Order[] = []
    for (let d = 0; d < D.count; d++) if (D.year[d] === y) o.push(...decisionOrders(h, d, pick(h, d)))
    orders.push(...o)
    run.addOrders(o)
  }
}

describe('the director on a seat', () => {
  it('a version 4 link has no stories; from version 5 a story runs its course, and a replay of the choices is the same history', () => {
    expect(STORIES_V).toBe(5)
    const old = play(760, 4, () => 0).h
    expect(old.seat!.stories).toBe(undefined)
    expect(Array.from(old.seat!.decisions.kind).some((k) => STORY_KINDS.includes(k))).toBe(false)

    const until = 900
    const { h, orders } = play(until, STORIES_V, (x, d) => { const D = x.seat!.decisions; return D.optStart[d + 1] - D.optStart[d] - 1 })
    const S = h.seat!, D = S.decisions
    expect(S.stories!.length).toBeGreaterThan(0)
    const years: number[] = []
    for (const run of S.stories!) {
      expect(run.cards.length).toBeGreaterThan(0)
      const def = STORIES.find((x) => x.id === run.id)!
      if (run.end < 0) expect(until - run.start).toBeLessThan(def.maxYears)
      for (const c of run.cards) {
        years.push(c.year)
        expect(D.kind[c.d]).toBe(def.kind)
        if (c.year < until) expect(c.key).toBeGreaterThanOrEqual(0)
        const m = decisionCardModel(h, c.d, 1, 1)
        expect(m.options.length).toBeGreaterThanOrEqual(2)
        expect(m.options.filter((o) => o.court).length).toBe(1)
        for (const t of [m.title, m.situation, ...m.options.flatMap((o) => [o.label, o.note])]) { expect(t.length).toBeGreaterThan(3); expect(t).not.toMatch(/undefined|NaN|\bnull\b/) }
      }
    }
    expect(new Set(years).size).toBe(years.length) // (one story card a year)
    expect(years.length).toBeLessThanOrEqual((until - 700) * STORY.perYear + STORY.purse + 6)
    const replay = simulateHistory(generateWorld(61343, { subdivisions: 48 }), { preset: 'realistic', presetVersion: STORIES_V, seat: { kind: 1, id: 0, from: 700 }, years: until, orders })
    expect(hashAll(replay)).toBe(hashAll(h))
  }, 900_000)
})

