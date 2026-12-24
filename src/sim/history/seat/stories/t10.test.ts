// T10, the crown nobody wanted: the trigger, the branches on a small stand-in realm, and words for every card and ending.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t10.ts'
import { answered, realm, runOf, said } from './crownTest.ts'
import { plainWords } from './testWords.ts'

const bad = { treas: -1, unpaid: 2 } // (with the ruler before fallen after three years: four troubles)
const b = story.begin(realm({ year: 798, ...bad }))!
const start = (key: number) => runOf(10, b.data, key)

describe('T10 the crown nobody wanted', () => {
  it('begins when a grown ruler takes a crown in trouble, never in a good year', () => {
    expect(b.card.options.map((o) => o.key)).toEqual([K.StoryBuy, K.StoryShare, K.StoryGuard])
    expect(story.begin(realm({ year: 798 }))).toBe(null)
    expect(story.begin(realm({ year: 799, ...bad }))).toBe(null)
  })
  it('what comes next follows the realm: mended, the magnate wants the credit; not mended, the rule', () => {
    expect(said(story.step(realm({ year: 801 }), start(K.StoryBuy)))).toBe(null)
    expect(said(story.step(realm({ year: 802 }), start(K.StoryBuy)))).toBe(1)
    expect(said(story.step(realm({ year: 803, ...bad }), start(K.StoryBuy)))).toBe(null)
    expect(said(story.step(realm({ year: 806, ...bad }), start(K.StoryBuy)))).toBe(2)
  })
  it('sent home or named out, it is over; given the credit, the magnate asks for the crown', () => {
    const t = start(K.StoryBuy); answered(t, 1, K.StoryTake, 802)
    expect(said(story.step(realm({ year: 804 }), t))).toBe(null)
    expect(said(story.step(realm({ year: 806 }), t))).toBe(-101)
    const w = start(K.StoryShare); answered(w, 1, K.StoryWait, 802)
    expect(said(story.step(realm({ year: 806 }), w))).toBe(null)
    expect(said(story.step(realm({ year: 807 }), w))).toBe(3)
    const lent = structuredClone(w); answered(lent, 3, K.StoryWait, 807)
    expect(said(story.step(realm({ year: 808 }), lent))).toBe(-102)
    answered(w, 3, K.StoryTake, 807)
    expect(said(story.step(realm({ year: 811 }), w))).toBe(-101)
    const g = start(K.StoryBuy); story.step(realm({ year: 806, ...bad }), g); answered(g, 2, K.StoryGuard, 806) // (refused: the realm decides)
    expect(said(story.step(realm({ year: 811 }), structuredClone(g)))).toBe(-101)
    expect(said(story.step(realm({ year: 811, ...bad }), g))).toBe(3)
    const p = start(K.StoryBuy); answered(p, 1, K.StoryBuy, 802, true) // (the treasury could not pay: nothing is settled)
    expect(said(story.step(realm({ year: 807 }), p))).toBe(3)
  })
  it('the reign’s end remembers the realm it leaves, and the heir who was named', () => {
    expect(said(story.step(realm({ year: 801, reign: 2 }), start(K.StoryBuy)))).toBe(-104)
    expect(said(story.step(realm({ year: 801, reign: 2, ...bad }), start(K.StoryBuy)))).toBe(-103)
    const n = start(K.StoryBuy)
    story.step(realm({ year: 802 }), n); answered(n, 1, K.StoryNameHeir, 802)
    expect(said(story.step(realm({ year: 804, reign: 2 }), n))).toBe(-106)
  })
  it('has words for every stage, option and ending', () => {
    const keys = [[K.StoryBuy, K.StoryShare, K.StoryGuard], [K.StoryTake, K.StoryNameHeir, K.StoryBuy, K.StoryWait], [K.StoryGuard, K.StoryBreak, K.StoryEntrust], [K.StoryTake, K.StoryNameHeir, K.StoryWait]]
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, b.data); for (const k of ks) { expect(c.options[k].likely).toBeTruthy(); for (const ok of [true, false]) expect(c.options[k].came(ok)).not.toMatch(/\.$/) } })
    const seen = new Set<string>()
    for (let o = -1; o <= 6; o++) seen.add(story.ending(plainWords, o, start(K.StoryShare)))
    expect(seen.size).toBe(8)
  })
})
