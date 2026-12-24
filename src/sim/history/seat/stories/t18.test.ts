// T18, the election: the trigger, what each first answer brings back, the next election, and words for every card and ending.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t18.ts'
import { answered, realm, runOf, said } from './crownTest.ts'
import { plainWords } from './testWords.ts'

const b = story.begin(realm({ year: 798, how: 2 }))!
const start = (key: number) => runOf(18, b.data, key)
const keysOf = (x: ReturnType<typeof story.step>) => (x && 'card' in x ? x.card.options.map((o) => o.key) : [])

describe('T18 the election', () => {
  it('begins at an election, never at an inheritance', () => {
    expect(b.card.options.map((o) => o.key)).toEqual([K.StoryEntrust, K.StoryBuy, K.StoryGuard])
    expect(story.begin(realm({ year: 798, how: 1 }))).toBe(null)
  })
  it('each first answer comes back as a card of its own', () => {
    expect(said(story.step(realm({ year: 802 }), start(K.StoryEntrust)))).toBe(null)
    const seen = new Set([K.StoryEntrust, K.StoryBuy, K.StoryGuard].map((k) => { const run = start(k), x = story.step(realm({ year: 803 }), run); expect(said(x)).toBe(1); return `${keysOf(x)} ${story.card(plainWords, 1, run.data).title}` }))
    expect(seen.size).toBe(3)
  })
  it('the old ruler is asked once more, and the next election remembers the promise', () => {
    const kept = start(K.StoryEntrust); story.step(realm({ year: 803 }), kept); answered(kept, 1, K.StoryWait, 803)
    expect(said(story.step(realm({ year: 810 }), kept))).toBe(null)
    expect(said(story.step(realm({ year: 820 }), kept))).toBe(2)
    const broke = structuredClone(kept); answered(broke, 2, K.StoryNameHeir, 820); answered(kept, 2, K.StoryWait, 820)
    expect(said(story.step(realm({ year: 826, reign: 2, how2: 2 }), broke))).toBe(-101)
    expect(said(story.step(realm({ year: 826, reign: 2, how2: 2 }), kept))).toBe(-102)
    expect(story.ending(plainWords, -1, kept)).not.toBe(story.ending(plainWords, -1, broke))
    expect(said(story.step(realm({ year: 826, reign: 2, how2: 2, born2: 790 }), broke))).toBe(-102)
    expect(said(story.step(realm({ year: 826, reign: 2, how2: 3 }), broke))).toBe(-103)
    expect(said(story.step(realm({ year: 826, reign: 2, how2: 1 }), broke))).toBe(-104)
  })
  it('has words for every stage, option and ending', () => {
    const d = (first: number, did = 0) => [0, 0, first, did, 790, 0, 0, 0, 12, 0]
    const cards: [number, number[], number[]][] = [
      [0, d(0), [K.StoryEntrust, K.StoryBuy, K.StoryGuard]], [1, d(K.StoryEntrust), [K.StoryWait, K.StoryNameHeir, K.StoryBuy, K.StoryTake]],
      [1, d(K.StoryBuy), [K.StoryBuy, K.StoryTake, K.StoryWait]], [1, d(K.StoryGuard), [K.StoryBreak, K.StoryBuy, K.StoryWait]],
      ...Array.from({ length: 12 }, (_, did): [number, number[], number[]] => [2, d(K.StoryBuy, did), [K.StoryNameHeir, K.StoryBuy, K.StoryWait]]),
    ]
    for (const [stage, a, ks] of cards) { const c = story.card(plainWords, stage, a); expect(c.situation).not.toMatch(/undefined|\$\{/); for (const k of ks) { expect(c.options[k].likely).toBeTruthy(); for (const ok of [true, false]) expect(c.options[k].came(ok)).not.toMatch(/\.$/) } }
    const seen = new Set<string>()
    for (const did of [0, 1, 5, 8]) for (let o = -1; o <= 4; o++) seen.add(story.ending(plainWords, o, { ...start(K.StoryEntrust), data: d(K.StoryEntrust, did) }))
    expect(seen.size).toBeGreaterThan(10)
  })
})
