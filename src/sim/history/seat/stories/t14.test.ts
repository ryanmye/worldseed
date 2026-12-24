// T14, the cord: the trigger needs the realm's own record, the cards follow its next years, and words for every card and ending.
import { describe, expect, it } from 'vitest'
import { EventType, SeatOptionKey as K } from '../../../../contract.ts'
import { story } from './t14.ts'
import { answered, realm, runOf, said } from './crownTest.ts'
import { plainWords } from './testWords.ts'

const hunger = (year: number) => ({ year, type: EventType.Famine, settlement: 1, other: -1, value: 0.1 })
const rising = (year: number) => ({ year, type: EventType.Revolt, settlement: 2, other: 0, value: 0 })
const events = [hunger(803), rising(805)]
const b = story.begin(realm({ year: 806, lost: 804, events }))!
const start = (key: number) => runOf(14, b.data, key, 806)

describe('T14 the cord', () => {
  it('begins only when the record holds enough: hunger, a war lost and a rising, not two of them', () => {
    expect(b.data.slice(10)).toEqual([805, 3, 1, 803, 1, 7, 804, -1, 10, 805, 2])
    expect(story.begin(realm({ year: 806, events }))).toBe(null)
    expect(story.begin(realm({ year: 806, lost: 804, events: [rising(805)] }))).toBe(null)
    expect(story.begin(realm({ year: 812, lost: 804, events }))).toBe(null) // (old troubles start nothing)
    const tremor = { year: 805, type: EventType.Earthquake, settlement: 1, other: -1, value: 0, extra: 5 }
    expect(story.begin(realm({ year: 806, lost: 804, unpaid: 1, events: [tremor, rising(805)] }))).toBe(null)
  })
  it('the next real ill brings the next card; quiet years bring the gentler one', () => {
    const more = [...events, hunger(809)]
    expect(said(story.step(realm({ year: 807, lost: 804, events }), start(K.StoryWait)))).toBe(null)
    expect(said(story.step(realm({ year: 809, lost: 804, events: more }), start(K.StoryWait)))).toBe(1)
    expect(said(story.step(realm({ year: 811, lost: 804, events }), start(K.StoryWait)))).toBe(null)
    expect(said(story.step(realm({ year: 812, lost: 804, events }), start(K.StoryWait)))).toBe(2)
  })
  it('a promise made on the step is called in, and pay owed from the start is no new knot', () => {
    const x = story.step(realm({ year: 809, lost: 804, events: [...events, hunger(809)] }), start(K.StoryTake))
    expect(x && 'card' in x ? x.card.options.map((o) => o.key) : []).toEqual([K.StoryBuy, K.StoryGuard, K.StoryNameHeir, K.StoryWait])
    const owed = story.begin(realm({ year: 806, unpaid: 1, events }))!
    expect(said(story.step(realm({ year: 809, unpaid: 2, events }), runOf(14, owed.data, K.StoryWait, 806)))).toBe(null)
  })
  it('the crowd at the second card is the first answer’s, and the end remembers it', () => {
    const more = [...events, hunger(809)], texts = new Set<string>()
    for (const k of [K.StoryTake, K.StoryBuy, K.StoryExile, K.StoryWait]) { const run = start(k); story.step(realm({ year: 809, lost: 804, events: more }), run); texts.add(story.card(plainWords, 1, run.data).situation) }
    expect(texts.size).toBe(4)
    for (const [key, end] of [[K.StoryProbe, -101], [K.StoryRaise, -102], [K.StoryWait, -103]]) { const run = start(K.StoryWait); answered(run, 2, key, 812); expect(said(story.step(realm({ year: 814, events }), run))).toBe(end) }
    expect(said(story.step(realm({ year: 810, reign: 2, events: more }), start(K.StoryExile)))).toBe(-104)
    expect(said(story.step(realm({ year: 810, reign: 2, events }), start(K.StoryExile)))).toBe(-105)
    expect(new Set([K.StoryTake, K.StoryBuy, K.StoryExile, K.StoryWait].map((k) => story.ending(plainWords, -1, start(k)))).size).toBe(4)
  })
  it('has words for every stage, option, ill and ending', () => {
    const a = b.data.slice(); a[8] = 790
    const keys = [[K.StoryTake, K.StoryBuy, K.StoryExile, K.StoryWait], [K.StoryTake, K.StoryBuy, K.StoryGuard, K.StoryNameHeir, K.StoryWait], [K.StoryProbe, K.StoryRaise, K.StoryWait]]
    const seen = new Set<string>()
    keys.forEach((ks, stage) => { for (let ill = 1; ill <= 10; ill++) { a[5] = ill; a[6] = 799; a[7] = ill < 6 ? 1 : -1; a[12] = ill; const c = story.card(plainWords, stage, a); seen.add(c.situation); expect(c.situation).not.toMatch(/undefined|NaN/); for (const k of ks) { expect(c.options[k].likely).toBeTruthy(); for (const ok of [true, false]) expect(c.options[k].came(ok)).not.toMatch(/\.$/) } } })
    expect(seen.size).toBeGreaterThan(20)
    const ends = new Set<string>()
    for (let o = -1; o <= 5; o++) ends.add(story.ending(plainWords, o, start(K.StoryTake)))
    expect(ends.size).toBe(7)
  })
})
