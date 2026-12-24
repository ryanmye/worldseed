// T11, the impostor or not: when it begins, how the courses part, every wording.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t11.ts'
import { after, cardFlaws, endingFlaws, runOf, viewOf, wordsAt, type Fake } from './bloodTest.ts'

const realm = (year: number, x: Partial<Fake> = {}): Fake => ({ year, reigns: [{ born: 740, acc: 770, end: 790, house: 1, cause: 5 }, { born: 755, acc: 790, how: 3 }], exiles: [{ house: 1, reign: 0, year: 790, born: 786, parent: 0 }], ...x })
const b = story.begin(viewOf(realm(806)))!
const run = (cards: Parameters<typeof runOf>[3]) => runOf(11, 806, b.data.slice(), cards)
const at = (y: number) => viewOf(realm(y))

describe('T11 the impostor, or not', () => {
  it('begins when the lost child would be grown; a dead child can only be an impostor; an exile’s own story comes first', () => {
    expect(b.data.slice(0, 3)).toEqual([0, 786, 0])
    expect(story.begin(viewOf(realm(800)))).toBe(null)
    expect(story.begin(viewOf(realm(806, { exiles: [{ house: 1, reign: 0, year: 790, born: 786, parent: 0, death: 799 }] })))!.data[3]).toBe(0)
    const told = viewOf(realm(806)); (told.st as unknown as { stories: unknown }).stories = { runs: [runOf(5, 791, [0])] }
    expect(story.begin(told)).toBe(null)
  })
  it('only one who was let talk has an army to meet', () => {
    const keys = (key: number) => { const y = story.step(at(809), run([[0, key, 806]])); return y && 'card' in y ? y.card.options.map((o) => o.key) : [] }
    expect(keys(K.StoryWait)).toEqual([K.StoryWed, K.StoryMarch, K.StoryBuy, K.StoryWait])
    expect(keys(K.StoryProbe)).toEqual([K.StoryWed, K.StoryBuy, K.StoryWait])
    expect(after(story, run([[0, K.StoryWait, 806], [1, K.StoryMarch, 809]]), at, 811)).toBe('end 1')
    expect(after(story, run([[0, K.StoryProbe, 806], [1, K.StoryWed, 809]]), at, 818)).toBe('end 2')
    expect(after(story, run([[0, K.StoryProbe, 806], [1, K.StoryBuy, 809]]), at, 814)).toBe('end 3')
    expect(after(story, run([[0, K.StoryBreak, 806], [1, K.StoryWait, 809]]), at, 814)).toBe('end 4')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = [], D = (heard: number, real: number, v: number, later: number) => [0, 778, v, real, v ? 1 : -1, heard, 0, 0, 784, 794, 0, later ? 770 : 0, v]
    for (const heard of [0, 1, 2]) for (const real of [0, 1]) for (const v of [0, 1]) for (const later of [0, 1]) for (const c of [0, 1]) {
      const w = wordsAt(800, 750, v === 1, c), d = D(heard, real, v, later)
      bad.push(...cardFlaws(story, w, 0, d, [K.StoryProbe, K.StoryBreak, K.StoryWait]), ...cardFlaws(story, w, 1, d, [K.StoryWed, ...(heard === 0 ? [K.StoryMarch] : []), K.StoryBuy, K.StoryWait]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1, 2].flatMap((h) => [0, 1].flatMap((real) => [[1, K.StoryMarch], [0, K.StoryBreak]].flatMap(([st, k]) => [true, false].map((f) => runOf(11, 796, D(h, real, real, 0), [[st, k, 799, f]]))))), [-1, 0, 1, 2, 3, 4, 5])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(24)
  })
})
