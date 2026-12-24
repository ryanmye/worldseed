// T21, the reformer: the branches on a small stand-in state, and words for every stage, option and ending.
import { describe, expect, it } from 'vitest'
import { EventType, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { OUT, story } from './t21.ts'
import { plainWords } from './testWords.ts'
import { answerWith, begun, stageOf, view, type ViewIn } from './courtView.ts'
import type { StoryRun } from './types.ts'

const split = [{ year: 800, type: EventType.EliteFactions, settlement: 0, other: -1, value: 0, extra: 1.6 }]
const at = (year: number, o: Partial<ViewIn> = {}) => view({ year, born: 765, ability: 1.2, events: split, ...o })
const step = (run: StoryRun, year: number, o: Partial<ViewIn> = {}) => story.step(at(year, { events: [], ...o }), run)

describe('T21 the reformer', () => {
  it('begins under an able ruler when the great families split', () => {
    expect(story.begin(at(800))!.card.options.map((o) => o.key)).toEqual([K.StoryRaise, K.StoryBuy, K.StoryWait])
    expect(story.begin(at(800, { ability: 0.9 }))).toBe(null)
    expect(story.begin(at(800, { events: [] }))).toBe(null)
  })
  it('the clerk sent home comes back as another card than the clerk sent out, and the last answer decides', () => {
    const out = begun(story, at(800), K.StoryRaise), home = begun(story, at(800), K.StoryWait)
    expect(step(out, 803)).toBe(null)
    expect(stageOf(step(out, 804))).toBe(1); expect(stageOf(step(home, 804))).toBe(1)
    expect(story.card(plainWords, 1, out.data).title).not.toBe(story.card(plainWords, 1, home.data).title)
    const ends = [K.StoryRaise, K.StoryBreak, K.StoryBuy, K.StoryWait].map((k) => { const r = structuredClone(out); answerWith(r, 1, k, 804); expect(step(r, 806)).toBe(null); return (step(r, 810) as { end: number }).end })
    expect(ends).toEqual([OUT.Stood, OUT.Arrested, OUT.Settled, OUT.Tried])
    const f = structuredClone(out); answerWith(f, 1, K.StoryBreak, 804, true)
    expect(step(f, 806, { reign: 1, cause: ReignEnd.Overthrown })).toEqual({ end: OUT.Struck })
  })
  it('the ruler’s death ends it, and a thinned nobility is told', () => {
    const r = begun(story, at(800), K.StoryRaise)
    expect(step(structuredClone(r), 802, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.DiedBefore })
    const before = story.ending(plainWords, OUT.Stood, r)
    step(r, 803, { events: [{ year: 803, type: EventType.EliteThinned, settlement: 0, other: -1, value: 0, extra: 0.4 }] })
    expect(story.ending(plainWords, OUT.Stood, r)).not.toBe(before)
  })
  it('has words for every stage, option and ending', () => {
    const r = begun(story, at(800), K.StoryRaise)
    const keys = [[K.StoryRaise, K.StoryBuy, K.StoryWait], [K.StoryRaise, K.StoryBreak, K.StoryBuy, K.StoryWait]]
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, r.data); for (const k of ks) for (const ok of [true, false]) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } })
    const seen = new Set<string>()
    for (const o of [-1, 0, ...Object.values(OUT)]) seen.add(story.ending(plainWords, o, r))
    expect(seen.size).toBe(Object.values(OUT).length + 2)
  })
})
