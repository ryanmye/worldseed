// T22, the conqueror without a grown heir: when it begins, how the courses part, what is counted at the end, every wording.
import { describe, expect, it } from 'vitest'
import { EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t22.ts'
import { after, cardFlaws, endingFlaws, runOf, said, viewOf, wordsAt, type Fake } from './bloodTest.ts'

const won = (n: number) => Array.from({ length: n }, (_, i) => ({ year: 790, type: EventType.Conquered, settlement: 2 + i, value: 0 }))
const realm = (x: Partial<Fake> = {}): Fake => ({ year: 800, reigns: [{ born: 750, acc: 780 }], heirs: [{ born: 792, parent: 0 }, { born: 752 }], events: won(5), ...x })
const b = story.begin(viewOf(realm()))!
const run = (cards: Parameters<typeof runOf>[3]) => runOf(22, 800, b.data.slice(), cards, 0)

describe('T22 the conqueror without a grown heir', () => {
  it('begins for a ruler of middle age with towns won and only a small child', () => {
    expect(b.data.slice(0, 5)).toEqual([792, 0, b.data[2], 5, 752])
    expect(b.card.options.map((o) => o.key)).toEqual([K.StoryNameHeir, K.StoryEntrust, K.StoryShare, K.StoryWait])
    expect(b.card.options[0].orders).toEqual([[OrderKind.Designate, 0, 792]])
    expect(story.begin(viewOf(realm({ events: won(2) })))).toBe(null)
    expect(story.begin(viewOf(realm({ heirs: [{ born: 780, parent: 0 }] })))).toBe(null)
    expect(story.begin(viewOf(realm({ reigns: [{ born: 770, acc: 780 }] })))).toBe(null)
  })
  it('each answer has its own second act', () => {
    const next = (key: number) => { const x = story.step(viewOf(realm({ year: 804 })), run([[0, key, 800]])); return x && 'card' in x ? x.card.options.map((o) => o.key) : [] }
    expect(next(K.StoryNameHeir)).toContain(K.StoryRaise)
    expect(next(K.StoryEntrust)).toEqual([K.StoryNameHeir, K.StoryBuy, K.StoryWait])
    expect(next(K.StoryShare)).toContain(K.StoryTake)
    expect(next(K.StoryWait)).toEqual([K.StoryNameHeir, K.StoryEntrust, K.StoryWait])
  })
  it('a child who grows up in time ends it, differently if somebody else was named', () => {
    const at = (year: number) => viewOf(realm({ year }))
    expect(after(story, run([[0, K.StoryNameHeir, 800], [1, K.StoryWait, 804]]), at, 808)).toBe('end 4')
    expect(after(story, run([[0, K.StoryEntrust, 800], [1, K.StoryWait, 804]]), at, 808)).toBe('end 5')
    expect(after(story, run([[0, K.StoryEntrust, 800], [1, K.StoryNameHeir, 804]]), at, 808)).toBe('end 4')
  })
  it('after the death the last card comes, and five years later the towns are counted', () => {
    const dead = (year: number, members: number) => viewOf(realm({ year, members, reigns: [{ born: 750, acc: 780, end: 803 }, { born: 792, acc: 803, parent: 0 }], heirs: [] }))
    for (const [left, end] of [[12, 1], [10, 2], [6, 3]] as const) {
      const x = run([[0, K.StoryShare, 800]])
      expect(said(story.step(dead(803, 12), x))).toBe(2)
      x.cards.push({ d: 1, stage: 2, key: K.StoryBuy, year: 803, data: [], effects: [] })
      expect(story.step(dead(806, 12), x)).toBe(null)
      expect(said(story.step(dead(808, left), x))).toBe(`end ${end}`)
    }
  })
  it('has words for every stage, course, option and ending', () => {
    const bad: string[] = []
    for (const kid of [0, 799, 796, 790]) for (const g of [0, 770]) for (const loyal of [0, 1]) for (const c of [0, 1, 2]) for (const girl of [0, 1]) {
      const d = (path: number, dead = 0) => [kid, girl, loyal, 6, g, girl, 1, path, 0, dead, 12, 790, girl, loyal, 9, girl], w = wordsAt(800, 745, girl === 1, c)
      bad.push(...cardFlaws(story, w, 0, d(0), [...(kid ? [K.StoryNameHeir] : []), ...(g ? [K.StoryEntrust] : []), K.StoryShare, K.StoryWait]))
      if (kid) bad.push(...cardFlaws(story, w, 1, d(1), [K.StoryRaise, K.StoryGuard, K.StoryWait]))
      if (kid && g) bad.push(...cardFlaws(story, w, 1, d(2), [K.StoryNameHeir, K.StoryBuy, K.StoryWait]))
      bad.push(...cardFlaws(story, w, 1, d(3), [K.StoryTake, K.StoryBuy, K.StoryWait]))
      if (kid || g) bad.push(...cardFlaws(story, w, 1, d(0), [...(kid ? [K.StoryNameHeir] : []), ...(g ? [K.StoryEntrust] : []), K.StoryWait]))
      for (const p of [0, 1, 2, 3]) if ((p !== 1 || kid) && (p !== 2 || g)) bad.push(...cardFlaws(story, w, 2, d(p, 798), [K.StoryWait, K.StoryBuy, K.StoryBreak]))
    }
    expect([...new Set(bad)]).toEqual([])
    const e = endingFlaws(story, () => [0, 1, 2, 3].flatMap((p) => [0, 1].flatMap((l) => [K.StoryWait, K.StoryBreak].map((k) => runOf(22, 780, [785, 0, l, 6, 770, 0, 1, p, 0, 795, 12, 785, 0, 0, 7, 0], [[2, k, 796, k === K.StoryBreak && l === 0]])))), [-1, 0, 1, 2, 3, 4, 5])
    expect(e.flaws).toEqual([])
    expect(e.different).toBeGreaterThan(40)
  })
})
