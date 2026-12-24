// T9, the usurper's child: when it begins, whether the word is said, every wording.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t09.ts'
import { after, cardFlaws, endingFlaws, runOf, viewOf, wordsAt, type Fake } from './bloodTest.ts'

const realm = (year: number, how = 3, end?: number, cause = 1): Fake => ({ year, reigns: [
  { born: 720, acc: 750, end: 780, house: 1 }, { born: 750, acc: 780, how, end: 800 }, { born: 776, acc: 800, parent: 1, end, cause }, ...(end ? [{ born: 795, acc: end, parent: 2 }] : [])] })
const b = story.begin(viewOf(realm(800)))!
const run = (cards: Parameters<typeof runOf>[3], plot = 0) => { const x = runOf(9, 800, b.data.slice(), cards, 2); x.data[3] = plot; return x }
const at = (y: number) => viewOf(realm(y))

describe('T9 the usurper’s child', () => {
  it('begins when the child of one who took the throne inherits it', () => {
    expect(b.data.slice(0, 2)).toEqual([3, 20])
    expect(story.begin(viewOf(realm(800, 1)))).toBe(null)
    expect(story.begin(viewOf(realm(804)))).toBe(null)
  })
  it('the word is said to one who burned or read the letters, never to one who arrested or dismissed', () => {
    expect(after(story, run([[0, K.StoryWait, 800]]), at, 804)).toBe(1)
    expect(after(story, run([[0, K.StoryWait, 800], [1, K.StoryWait, 804]], 1), at, 814)).toBe('end 1')
    expect(after(story, run([[0, K.StoryBuy, 800], [1, K.StoryProbe, 804]]), at, 814)).toBe('end 1')
    expect(after(story, run([[0, K.StoryBuy, 800], [1, K.StoryBreak, 804]]), at, 814)).toBe('end 2')
    expect(after(story, run([[0, K.StoryExile, 800], [1, K.StoryWait, 804]]), at, 814)).toBe('end 2')
    const dead = (cause: number) => (y: number) => viewOf(y >= 809 ? realm(y, 3, 809, cause) : realm(y))
    expect(after(story, run([[0, K.StoryWait, 800], [1, K.StoryWait, 804]]), dead(1), 809)).toBe('end 3')
    expect(after(story, run([[0, K.StoryWait, 800], [1, K.StoryWait, 804]]), dead(4), 809)).toBe('end 4')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = [], D = (how: number, first: number, letters: number, plot: number, v: number) => [how, 11, v, plot, first, 0, letters, 794, 9, 0, v]
    for (const how of [3, 4, 6]) for (const first of [0, 1, 2, 3]) for (const plot of [0, 1]) for (const v of [0, 1]) for (const c of [0, 1]) {
      const w = wordsAt(800, 760, v === 1, c)
      bad.push(...cardFlaws(story, w, 0, D(how, first, 0, plot, v), [K.StoryRaise, K.StoryBuy, K.StoryExile, K.StoryWait]), ...cardFlaws(story, w, 1, D(how, first, 0, plot, v), [K.StoryProbe, K.StoryWait, K.StoryBreak]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1, 2, 3].flatMap((f) => [0, 1, 2, 3].flatMap((l) => [0, 1].map((v) => runOf(9, 794, D(3, f, l, v, v), [[1, K.StoryBreak, 799, v === 1]])))), [-1, 0, 1, 2, 3, 4])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(18)
  })
})
