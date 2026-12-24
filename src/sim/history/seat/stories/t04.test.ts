// T4, the regent who won't let go: every card and ending in words, and the branches of its steps on a small stand-in state.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { RULERS } from '../../rulers/params.ts'
import { story } from './t04.ts'
import { plainWords } from './testWords.ts'
import type { StoryRun, StoryView } from './types.ts'

const H = RULERS.heirs
/** A realm 0 ruled by reign 1 (a child of reign 0, born 791), with one kinsman of the house born 760. */
function view(year: number, reign = 1, dead = 900): StoryView {
  const pool = (x: number) => { const a = new Int32Array(H).fill(0); a[0] = x; return a }
  const R = { hN: [1], hBorn: pool(760), hDeath: pool(dead), hLegit: pool(1), hFemale: pool(0), hParent: pool(-1), rPred: [-1, 0, 1], rParent: [-1, 0, 1], rFemale: [0, 0, 0], cognatic: [0] }
  return { s: { events: [{ year, type: 84, settlement: 0, other: -1, value: 1, extra: 9 }] }, st: {}, ps: { pPeople: [0] }, R, year, p: 0, k: 0, cap: 0, r: reign, house: 0, from: 0 } as unknown as StoryView
}
const b = story.begin(view(798))!
const start = (key: number): StoryRun => ({ id: 4, polity: 0, house: 0, reign: 1, start: 798, end: -1, outcome: 0, data: b.data.slice(), cards: [{ d: 0, stage: 0, key, year: 798, data: b.data.slice(), effects: [] }] })
const card = (run: StoryRun, stage: number, key: number, year: number, failed?: true) => run.cards.push({ d: run.cards.length, stage, key, year, data: run.data.slice(), effects: [], ...(failed ? { failed } : {}) })

describe('T4 the regent', () => {
  it('begins at a child’s accession, in place of the crisis card', () => {
    expect(b.data[3]).toBe(807)
    expect(b.card.options.map((o) => o.key)).toEqual([K.StoryEntrust, K.StoryShare, K.StoryGuard])
  })
  it('a slighted regent comes back with a grievance: paid, the seal is handed over; left, the regent is strong after all; arrested, gone', () => {
    const g = () => { const r = start(K.StoryGuard); story.step(view(799), r); return r } // (the first answer read, as in play)
    expect(story.step(view(799), g())).toBe(null)
    const c = story.step(view(800), g())
    expect(c && 'card' in c && [c.card.stage, c.card.options.map((o) => o.key)]).toEqual([4, [K.StoryBuy, K.StoryNameHeir, K.StoryBreak, K.StoryWait]])
    const after = (key: number, year: number, failed?: true) => { const r = g(); card(r, 4, key, 800, failed); return story.step(view(year), r) }
    expect(after(K.StoryBuy, 803)).toBe(null)
    expect(after(K.StoryBuy, 807)).toEqual({ end: 7 })
    for (const x of [after(K.StoryWait, 807), after(K.StoryNameHeir, 807), after(K.StoryBuy, 807, true)]) expect(x && 'card' in x && x.card.stage).toBe(2)
    expect(after(K.StoryBreak, 801)).toBe(null)
    const b2 = g(); card(b2, 4, K.StoryBreak, 800); story.step(view(801), b2)
    expect(story.step(view(805), b2)).toEqual({ end: 8 })
    expect(after(K.StoryBreak, 807, true)).toBe(null)
    const m = g(); m.data[0] = 3 // (a mother forgives it)
    expect(story.step(view(800), m)).toBe(null)
    expect(story.step(view(807), m)).toEqual({ end: 7 })
  })
  it('a strong regent must be made to give the seal back', () => {
    const x = story.step(view(807), start(K.StoryEntrust))
    expect(x && 'card' in x && x.card.stage).toBe(2)
  })
  it('the seal taken holds after four years; left twice, it never comes back; an empty treasury buys nothing', () => {
    const t = start(K.StoryEntrust); card(t, 2, K.StoryTake, 807)
    expect(story.step(view(808), t)).toBe(null)
    expect(story.step(view(812), t)).toEqual({ end: 1 })
    const n = start(K.StoryEntrust); card(n, 2, K.StoryWait, 807)
    expect(story.step(view(809), n)).toBe(null)
    const y = story.step(view(812), n)
    expect(y && 'card' in y && y.card.stage).toBe(3)
    card(n, 3, K.StoryWait, 812)
    expect(story.step(view(813), n)).toEqual({ end: 3 })
    const p = start(K.StoryEntrust); card(p, 2, K.StoryBuy, 807, true)
    const z = story.step(view(812), p)
    expect(z && 'card' in z && z.card.stage).toBe(3)
  })
  it('the child dead, or the regent, ends it', () => {
    expect(story.step(view(803, 2), start(K.StoryShare))).toEqual({ end: 4 })
    expect(story.step(view(803, 1, 802), start(K.StoryShare))).toEqual({ end: 6 })
  })
  it('has words for every stage, option and ending', () => {
    const keys = [[K.StoryEntrust, K.StoryShare, K.StoryGuard], [K.StoryWait, K.StoryBuy, K.StoryNameHeir], [K.StoryTake, K.StoryBuy, K.StoryWait], [K.StoryBreak, K.StoryBuy, K.StoryWait], [K.StoryBuy, K.StoryNameHeir, K.StoryBreak, K.StoryWait]]
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, b.data); for (const k of ks) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(true)).not.toMatch(/\.$/); expect(c.options[k].came(false)).toBeTruthy() } })
    const seen = new Set<string>()
    for (let o = -1; o <= 8; o++) seen.add(story.ending(plainWords, o, start(K.StoryShare)))
    expect(seen.size).toBe(10)
  })
})
