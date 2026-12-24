// T5, the exile: when it begins, the letter, the ferry and the gate, home or crowned or beaten, every wording.
import { describe, expect, it } from 'vitest'
import { OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t05.ts'
import { after, cardFlaws, endingFlaws, runOf, viewOf, wordsAt, type Fake } from './bloodTest.ts'

/** House 1 driven out in 790 by reign 1 (house 0); its child, born 780, got away. */
const realm = (year: number, x: Partial<Fake> = {}): Fake => ({ year, reigns: [{ born: 740, acc: 770, end: 790, house: 1, cause: 5 }, { born: 755, acc: 790, how: 3 }], exiles: [{ house: 1, reign: 0, year: 790, born: 780, parent: 0 }], ...x })
const b = story.begin(viewOf(realm(791)))!
const run = (cards: Parameters<typeof runOf>[3], crown = 0) => { const x = runOf(5, 791, b.data.slice(), cards); x.data[5] = crown; return x }
const at = (y: number) => viewOf(realm(y))

describe('T5 the exile', () => {
  it('begins the year after a house is driven out with an heir alive and a neighbour to shelter them', () => {
    expect(b.data.slice(0, 5)).toEqual([0, 780, 0, 0, 1])
    expect(story.begin(viewOf(realm(790)))).toBe(null)
    expect(story.begin(viewOf(realm(791, { exiles: [{ house: 1, reign: 0, year: 790, born: 780, parent: 0, death: 791 }] })))).toBe(null)
    expect(story.begin(viewOf(realm(791, { exiles: [] })))).toBe(null)
  })
  it('the letter comes when they are grown; home, in arms, gold', () => {
    expect(after(story, run([[0, K.StoryWait, 791]]), at, 796)).toBe(-1)
    expect(after(story, run([[0, K.StoryWait, 791]]), at, 797)).toBe(1)
    const x = run([[0, K.StoryWait, 791]]), y = story.step(at(797), x)
    expect(y && 'card' in y && y.card.options.map((o) => o.orders)).toEqual([[[OrderKind.ExileHome, 0, 0]], [[OrderKind.ExileRises, 0, 0]], [[OrderKind.Placate, 0, -1]], []])
    expect(after(story, run([[0, K.StoryWait, 791], [1, K.StoryMarch, 797]]), at, 799)).toBe('end 1')
    expect(after(story, run([[0, K.StoryWait, 791], [1, K.StoryWed, 797]]), at, 808)).toBe('end 2')
    expect(after(story, run([[0, K.StoryWait, 791], [1, K.StoryBuy, 797]]), at, 801)).toBe('end 3')
    expect(after(story, run([[0, K.StoryWait, 791], [1, K.StoryBuy, 797]], 1), at, 801)).toBe(2) // (gold bought soldiers)
  })
  it('unanswered they come back: with an army, or alone', () => {
    const cards: Parameters<typeof runOf>[3] = [[0, K.StoryGuard, 791], [1, K.StoryWait, 797], [2, K.StoryWait, 801]]
    expect(after(story, run(cards, 1), at, 805)).toBe('end 4')
    expect(after(story, run(cards, 0), at, 805)).toBe('end 5')
  })
  it('one brought home may be crowned, and one who dies abroad is heard of', () => {
    const crowned = (y: number) => viewOf(y >= 803 ? realm(y, { reigns: [...realm(y).reigns, { born: 780, acc: 803, parent: 0 }] }) : realm(y))
    expect(after(story, run([[0, K.StoryWait, 791], [1, K.StoryWed, 797]]), crowned, 803)).toBe('end 7')
    expect(after(story, run([[0, K.StoryWait, 791]]), (y) => viewOf(realm(y, { exiles: [{ house: 1, reign: 0, year: 790, born: 780, parent: 0, death: 795 }] })), 795)).toBe('end 8')
  })
  it('has words for every stage, option and ending', () => {
    const bad: string[] = [], D = (said: number, crown: number, kin: number, v: number, later: number) => [0, 778, v, kin, 1, crown, said, 0, 785, 0, 794, later ? 770 : 0, v, v]
    for (const said of [1, 2, 3]) for (const crown of [0, 1]) for (const kin of [0, 1, 3, 5]) for (const v of [0, 1]) for (const later of [0, 1]) for (const c of [0, 1]) {
      const w = wordsAt(800, 750, v === 1, c), d = D(said, crown, kin, v, later)
      bad.push(...cardFlaws(story, wordsAt(787, 750, v === 1, c), 0, d, [K.StorySpare, K.StoryGuard, K.StoryWait]), ...cardFlaws(story, w, 1, d, [K.StoryWed, K.StoryMarch, K.StoryBuy, K.StoryWait]))
      bad.push(...cardFlaws(story, w, 2, d, crown ? [K.StoryMarch, K.StoryWed, K.StoryWait] : [K.StoryWed, K.StoryBreak, K.StoryWait]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [1, 2, 3].flatMap((s) => [0, 1].flatMap((crown) => [K.StoryMarch, K.StoryBreak].flatMap((k) => [true, false].map((f) => runOf(5, 786, D(s, crown, 0, crown, 0), [[2, k, 799, f]]))))), [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(40)
  })
})
