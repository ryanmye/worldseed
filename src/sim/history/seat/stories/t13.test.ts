// T13, the house's curse: when it begins, the day, outlasting the count or joining it, every wording.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t13.ts'
import { after, cardFlaws, endingFlaws, runOf, viewOf, wordsAt, type Fake } from './bloodTest.ts'

const realm = (year: number, end?: number, cause = 1): Fake => ({ year, reigns: [
  { born: 740, acc: 780, end: 786, cause: 4 }, { born: 762, acc: 786, end: 790, cause: 1, parent: 0 }, { born: 764, acc: 790, parent: 0, end, cause }, ...(end ? [{ born: 780, acc: end, parent: 2 }] : [])] })
const b = story.begin(viewOf(realm(790)))!
const run = (cards: Parameters<typeof runOf>[3], hand = 1) => { const x = runOf(13, 790, b.data.slice(), cards, 2); x.data[5] = hand; return x }

describe('T13 the house’s curse', () => {
  it('begins after two reigns cut short, and not after good ones', () => {
    expect(b.data.slice(0, 3)).toEqual([2, 10, 6])
    const good = realm(790); good.reigns[1].acc = 770; good.reigns[0] = { born: 700, acc: 740, end: 770 }
    expect(story.begin(viewOf(good))).toBe(null)
  })
  it('the day comes when the reign is as long as the longest; the chandler is asked only while the hand is unfound', () => {
    const at = (year: number) => viewOf(realm(year))
    expect(after(story, run([[0, K.StoryBuy, 790]]), at, 795)).toBe(-1)
    expect(after(story, run([[0, K.StoryBuy, 790]]), at, 796)).toBe(1)
    const keys = (key: number, hand: number) => { const x = run([[0, key, 790]], hand); const y = story.step(at(796), x); return y && 'card' in y ? y.card.options.map((o) => o.key) : [] }
    expect(keys(K.StoryBuy, 1)).toContain(K.StoryBreak)
    expect(keys(K.StoryProbe, 1)).not.toContain(K.StoryBreak)
    expect(keys(K.StoryBuy, 0)).not.toContain(K.StoryBreak)
  })
  it('outlasts the count, dies in bed, or joins it', () => {
    const cards: Parameters<typeof runOf>[3] = [[0, K.StoryBuy, 790], [1, K.StoryTake, 796]]
    expect(after(story, run(cards), (y) => viewOf(realm(y)), 802)).toBe('end 1')
    const at = (end: number, cause: number) => (y: number) => viewOf(y >= end ? realm(y, end, cause) : realm(y))
    expect(after(story, run(cards), at(800, 1), 800)).toBe('end 2')
    expect(after(story, run(cards), at(800, 4), 800)).toBe('end 3')
    expect(after(story, run([[0, K.StoryBuy, 790]]), at(794, 1), 794)).toBe('end 3')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = [], D = (way: number, day: number, took: number, hand: number, v: number) => [3, 11, 6, took, v, hand, way, 0, 794, 9, v, day]
    for (const took of [0, 1]) for (const hand of [0, 1]) for (const v of [0, 1]) for (const c of [0, 1, 2]) for (const way of [0, 1, 2, 3, 4]) {
      const w = wordsAt(800, 760, v === 1, c)
      bad.push(...cardFlaws(story, w, 0, D(way, 0, took, hand, v), [K.StoryBuy, K.StoryProbe, K.StoryGuard, K.StoryWait]), ...cardFlaws(story, w, 1, D(way, 0, took, hand, v), [K.StoryBreak, K.StoryTake, K.StoryGuard, K.StoryWait]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1, 2, 3, 4].flatMap((way) => [0, 1, 2, 3, 4].flatMap((day) => [0, 1].map((v) => runOf(13, 794, D(way, day, v, v, v), [[1, K.StoryBreak, 799, v === 1]])))), [-1, 0, 1, 2, 3])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(20)
  })
})
