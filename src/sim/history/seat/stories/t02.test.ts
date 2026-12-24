// T2, the kingmaker: the branches on a small stand-in state, and words for every stage, option and ending.
import { describe, expect, it } from 'vitest'
import { CommanderFate, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { OUT, story } from './t02.ts'
import { plainWords } from './testWords.ts'
import { answerWith, begun, stageOf, view, type ViewIn } from './courtView.ts'
import type { StoryRun } from './types.ts'

/** The throne won in dispute in 798 (SuccessionCrisis), a grown kinsman born 770 and a child heir born 790. */
const at = (year: number, o: Partial<ViewIn> = {}) => { const v = view({ year, heirs: [790, 770], events: [{ year: 798, type: 34, settlement: 0, other: -1, value: 0, extra: 0 }], ...o }); v.R.rAcc[0] = 798; return v }
const step = (run: StoryRun, year: number, o: Partial<ViewIn> = {}) => story.step(at(year, o), run)
const upTo1 = (key: number) => { const r = begun(story, at(800), key); expect(stageOf(step(r, 803))).toBe(-1); expect(stageOf(step(r, 804))).toBe(1); return r }

describe('T2 the kingmaker', () => {
  it('begins after a disputed accession with a famed captain, not after a quiet one', () => {
    expect(story.begin(at(800))!.card.options.map((o) => o.key)).toEqual([K.StoryEntrust, K.StoryWed, K.StoryBuy, K.StoryWait])
    expect(story.begin(at(800, { events: [] }))).toBe(null)
    expect(story.begin(at(800, { fame: 0.8 }))).toBe(null)
  })
  it('the answers lead to different ends', () => {
    const ends = ([[K.StoryEntrust, K.StoryWait], [K.StoryWait, K.StoryWait], [K.StoryWait, K.StoryNameHeir], [K.StoryBuy, K.StoryBuy], [K.StoryWait, K.StoryBreak]] as const).map(([a, b]) => {
      const r = upTo1(a); answerWith(r, 1, b, 804)
      expect(step(r, 806)).toBe(null)
      return (step(r, 810) as { end: number }).end
    })
    expect(ends).toEqual([OUT.Chair, OUT.Dined, OUT.Named, OUT.Outbid, OUT.Broken])
  })
  it('the captain may choose again, strike first, rise, be fetched out, or bury the ruler', () => {
    const r = upTo1(K.StoryWait); answerWith(r, 1, K.StoryWait, 804)
    const again = at(806, { reign: 1, cause: ReignEnd.Deposed }); again.R.rBorn[1] = 770
    expect(story.step(again, structuredClone(r))).toEqual({ end: OUT.ChoseAgain })
    expect(step(structuredClone(r), 806, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.Buried })
    expect(step(structuredClone(r), 806, { fate: CommanderFate.Rose })).toEqual({ end: OUT.Rose })
    const f = upTo1(K.StoryWait); answerWith(f, 1, K.StoryBreak, 804, true)
    expect(step(f, 806, { reign: 1, cause: ReignEnd.Overthrown })).toEqual({ end: OUT.Struck })
    const b = upTo1(K.StoryWait); answerWith(b, 1, K.StoryBreak, 804)
    expect(step(b, 805)).toBe(null)
    expect(step(b, 806, { battles: 7 })).toEqual({ end: OUT.Fetched })
  })
  it('has words for every stage, option and ending', () => {
    const r = begun(story, at(800), K.StoryWait)
    const keys = [[K.StoryEntrust, K.StoryWed, K.StoryBuy, K.StoryWait], [K.StoryBreak, K.StoryNameHeir, K.StoryBuy, K.StoryWait]]
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, r.data); for (const k of ks) for (const ok of [true, false]) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } })
    const seen = new Set<string>()
    for (const o of [-1, 0, ...Object.values(OUT)]) seen.add(story.ending(plainWords, o, r))
    expect(seen.size).toBe(Object.values(OUT).length + 2)
  })
})
