// T16, the uncle on the child's throne: when it begins, who sits there next, every wording.
import { describe, expect, it } from 'vitest'
import { OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t16.ts'
import { after, cardFlaws, endingFlaws, runOf, viewOf, wordsAt, type Fake } from './bloodTest.ts'

/** Reign 1, brother of reign 0, on the throne from 800; the child of reign 0 born 792; `next` the reign after. */
const realm = (year: number, next?: Fake['reigns'][number], heirs: Fake['heirs'] = [{ born: 792, parent: 0 }]): Fake => ({ year, heirs, reigns: [{ born: 760, acc: 780, end: 800 }, { born: 764, acc: 800, how: 3, parent: -1, end: next?.acc }, ...(next ? [next] : [])] })
const b = story.begin(viewOf(realm(800)))!
const run = (cards: Parameters<typeof runOf>[3]) => runOf(16, 800, b.data.slice(), cards)
const at = (next?: Fake['reigns'][number], heirs?: Fake['heirs']) => (year: number) => viewOf(next && year >= next.acc ? realm(year, next, heirs) : realm(year))

describe('T16 the uncle on the child’s throne', () => {
  it('begins when a kinsman reigns and the dead ruler’s child lives', () => {
    expect(b.data.slice(0, 3)).toEqual([792, 0, 3])
    expect(b.data[6]).toBe(1)
    expect(b.card.options[0].orders).toEqual([[OrderKind.Designate, 0, 792]])
    expect(story.begin(viewOf(realm(800, undefined, [{ born: 780, parent: 0 }, { born: 792, parent: 0 }])))).toBe(null)
    expect(story.begin(viewOf(realm(800, undefined, [{ born: 792, parent: 1 }])))).toBe(null)
  })
  it('the child comes at sixteen, and not before', () => {
    expect(after(story, run([[0, K.StoryWait, 800]]), at(), 807)).toBe(-1)
    expect(after(story, run([[0, K.StoryWait, 800]]), at(), 808)).toBe(1)
  })
  it('who is crowned next, and how, ends it', () => {
    const cards: Parameters<typeof runOf>[3] = [[0, K.StoryNameHeir, 800], [1, K.StoryNameHeir, 808]]
    expect(after(story, run(cards), at({ born: 792, acc: 815, parent: 0 }, []), 815)).toBe('end 1')
    expect(after(story, run(cards), at({ born: 790, acc: 815, parent: 1 }), 815)).toBe('end 2')
    expect(after(story, run(cards), at({ born: 790, acc: 815, parent: 1 }, []), 815)).toBe('end 2') // (no longer counted among the heirs, but alive)
    expect(after(story, run(cards), at({ born: 790, acc: 815, parent: 1 }, [{ born: 792, parent: 0, death: 815 }]), 815)).toBe('end 3')
    expect(after(story, run(cards), at(), 823)).toBe('end 4')
    expect(after(story, run([[0, K.StoryNameHeir, 800]]), at({ born: 792, acc: 805, parent: 0 }, []), 805)).toBe('end 5')
    expect(after(story, run(cards), at({ born: 792, acc: 815, parent: 0, how: 3 }, []), 815)).toBe('end 6')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = []
    const D = (fate: number, grown: number, kin: number, x: number, y: number) => [784, x, kin, fate, 0, y, x + 2 * y, grown, 780, y, 791, x, 900]
    for (const kin of [1, 2, 3, 4, 5]) for (const fate of [0, 1, 2, 3]) for (const x of [0, 1]) for (const y of [0, 1]) for (const c of [0, 1, 2]) {
      const w = wordsAt(800, 750, y === 1, c)
      bad.push(...cardFlaws(story, w, 1, D(fate, 0, kin, x, y), [K.StoryNameHeir, K.StoryShare, K.StoryExile, K.StoryWait]))
      bad.push(...cardFlaws(story, wordsAt(792, 750, y === 1, c), 0, D(0, 0, kin, x, y), [K.StoryNameHeir, K.StoryExile, K.StoryGuard, K.StoryWait]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1, 2, 3].flatMap((f) => [0, 1, 2, 3, 4].flatMap((g) => [0, 1].map((x) => runOf(16, 791, D(f, g, 3, x, x), [[1, K.StoryExile, 799, x === 1]])))), [-1, 0, 1, 2, 3, 4, 5, 6])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(40)
  })
})
