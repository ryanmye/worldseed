// T6, the unlooked-for heir: when it begins, the mask kept, dropped or proved false, every wording.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t06.ts'
import { after, cardFlaws, endingFlaws, runOf, said, viewOf, wordsAt, type Fake } from './bloodTest.ts'

/** Two reigns cut short, then the brother of the last. */
const realm = (year: number, x: Partial<Fake['reigns'][number]> = {}, end = -1): Fake => ({ year, reigns: [
  { born: 730, acc: 765, end: 788, cause: 1 }, { born: 762, acc: 788, end: 792, cause: 2, parent: 0 }, { born: 764, acc: 792, end: 797, cause: 1, parent: 0 }, { born: 766, acc: 797, parent: 0, ability: 1.1, end, ...x },
  ...(end > 0 ? [{ born: 780, acc: end, parent: 0 }] : [])] })
const b = story.begin(viewOf(realm(797)))!
const run = (cards: Parameters<typeof runOf>[3]) => runOf(6, 797, b.data.slice(), cards, 3)

describe('T6 the unlooked-for heir', () => {
  it('begins at the accession of someone who is not the last ruler’s child after two bad reigns', () => {
    expect(b.data.slice(0, 3)).toEqual([2, 9, 1])
    expect(b.data[6]).toBe(1)
    expect(story.begin(viewOf(realm(797, { parent: 2 })))).toBe(null)
    expect(story.begin(viewOf(realm(797, { how: 3 })))).toBe(null)
    expect(story.begin(viewOf(realm(800)))).toBe(null)
  })
  it('the copies are there to be read later, if they were paid for', () => {
    const keys = (key: number, failed?: boolean) => { const x = story.step(viewOf(realm(800)), run([[0, key, 797, failed]])); return x && 'card' in x ? x.card.options.map((o) => o.key) : [] }
    expect(keys(K.StoryProbe)).toEqual([K.StoryProbe, K.StoryTake, K.StoryWait])
    expect(keys(K.StoryProbe, true)).toEqual([K.StoryTake, K.StoryWait])
    expect(keys(K.StoryWait)).toEqual([K.StoryTake, K.StoryWait])
    expect(keys(K.StoryTake)).toEqual([K.StorySpare, K.StoryRaise, K.StoryExile])
  })
  it('sixteen years on, or at the death, it says who was laughing at whom', () => {
    const at = (year: number) => viewOf(realm(year))
    expect(after(story, run([[0, K.StoryWait, 797], [1, K.StoryWait, 800]]), at, 813)).toBe('end 1')
    expect(after(story, run([[0, K.StoryWait, 797], [1, K.StoryTake, 800]]), at, 813)).toBe('end 2')
    const fool = run([[0, K.StoryTake, 797], [2, K.StorySpare, 800]]); fool.data[6] = 0
    expect(after(story, fool, at, 813)).toBe('end 3')
    const dead = run([[0, K.StoryWait, 797], [1, K.StoryWait, 800]])
    expect(said(story.step(viewOf(realm(804, { cause: 4 }, 804)), dead))).toBe('end 4')
    expect(dead.data.slice(8, 10)).toEqual([7, 1])
    expect(said(story.step(viewOf(realm(804, { cause: 1 }, 804)), run([[0, K.StoryTake, 797]])))).toBe('end 5')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = [], D = (kin: number, able: number, f: number) => [3, 11, kin, f, 0, 0, able, 790, 7, 0]
    for (const kin of [1, 2, 3, 4, 5, 9]) for (const able of [0, 1]) for (const f of [0, 1]) for (const c of [0, 1, 2]) {
      const w = wordsAt(800, 760, f === 1, c), d = D(kin, able, f)
      bad.push(...cardFlaws(story, w, 0, d, [K.StoryWait, K.StoryTake, K.StoryProbe]), ...cardFlaws(story, w, 1, d, [K.StoryWait, K.StoryTake, K.StoryProbe]), ...cardFlaws(story, w, 2, d, [K.StorySpare, K.StoryRaise, K.StoryExile]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1].flatMap((able) => [0, 2, 3, 4].flatMap((m) => [0, 1].map((v) => runOf(6, 790, [3, 11, 1, 0, m, 0, able, 790, 9, v], [[2, K.StoryExile, 796, v === 1]])))), [-1, 0, 1, 2, 3, 4, 5])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(20)
  })
})
