// T12, the loyal general: the branches on a small stand-in state, and words for every stage, option and ending.
import { describe, expect, it } from 'vitest'
import { CommanderFate, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { OUT, story } from './t12.ts'
import { plainWords } from './testWords.ts'
import { answerWith, begun, stageOf, view } from './courtView.ts'
import type { StoryRun } from './types.ts'

const at = (year: number, o: object = {}) => view({ year, ...o })
const step = (run: StoryRun, year: number, o: object = {}) => story.step(at(year, o), run)

describe('T12 the loyal general', () => {
  it('begins beside an old or weak ruler, not a strong one, and not without a name in the army', () => {
    expect(story.begin(at(800))!.card.options.map((o) => o.key)).toEqual([K.StoryRaise, K.StoryGuard, K.StoryBreak, K.StoryWait])
    expect(story.begin(at(800, { born: 765, ability: 1.2 }))).toBe(null)
    expect(story.begin(at(800, { fame: 1 }))).toBe(null)
  })
  it('the list burned leads to the letter; the letter read out, to a loyalty at which nothing happens', () => {
    const r = begun(story, at(800), K.StoryWait)
    expect(step(r, 802)).toBe(null)
    const x = step(r, 803)
    expect(stageOf(x)).toBe(1)
    answerWith(r, 1, K.StoryProbe, 803)
    expect(step(r, 810)).toBe(null)
    expect(step(r, 812)).toEqual({ end: OUT.Loyal })
  })
  it('an arrest leads to the army without its captain: the sword back or not; the next war may not wait for the answer', () => {
    const r = begun(story, at(800), K.StoryBreak)
    expect(stageOf(step(r, 802))).toBe(-1)
    expect(stageOf(step(r, 802, { wars: 1 }))).toBe(2)
    const back = structuredClone(r), left = structuredClone(r), war = structuredClone(r)
    answerWith(back, 2, K.StorySpare, 802); answerWith(left, 2, K.StoryWait, 802)
    expect(step(back, 808)).toEqual({ end: OUT.Restored })
    expect(step(left, 808)).toEqual({ end: OUT.Forgotten })
    expect(step(war, 804, { battles: 6 })).toEqual({ end: OUT.Fetched })
    const f = begun(story, at(800), K.StoryBreak, true)
    expect(step(f, 801)).toBe(null)
    expect(step(f, 802, { reign: 1, cause: ReignEnd.Overthrown })).toEqual({ end: OUT.Struck })
  })
  it('the record ends it: the captain killed or risen, the ruler dead', () => {
    expect(step(begun(story, at(800), K.StoryRaise), 802, { fate: CommanderFate.Slain })).toEqual({ end: OUT.Fell })
    expect(step(begun(story, at(800), K.StoryRaise), 802, { fate: CommanderFate.Rose })).toEqual({ end: OUT.Rose })
    expect(step(begun(story, at(800), K.StoryRaise), 802, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.Mourned })
    expect(step(begun(story, at(800), K.StoryBreak), 802, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.Outlived })
    expect(step(begun(story, at(800), K.StoryWait), 802, { reign: 1, cause: ReignEnd.Deposed })).toEqual({ end: OUT.Toppled })
  })
  it('has words for every stage, option and ending, and they remember the choice', () => {
    const keys = [[K.StoryRaise, K.StoryGuard, K.StoryBreak, K.StoryWait], [K.StoryProbe, K.StoryExile, K.StoryBreak, K.StoryWait], [K.StorySpare, K.StoryGuard, K.StoryWait]]
    const r = begun(story, at(800), K.StoryRaise)
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, r.data); expect(Object.keys(c.options).length).toBe(ks.length); for (const k of ks) for (const ok of [true, false]) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } })
    const seen = new Set<string>()
    for (const o of [-1, 0, ...Object.values(OUT)]) seen.add(story.ending(plainWords, o, r))
    expect(seen.size).toBe(Object.values(OUT).length + 2)
    const paid = begun(story, at(800), K.StoryRaise), burnt = begun(story, at(800), K.StoryWait)
    step(paid, 801); step(burnt, 801)
    expect(story.ending(plainWords, OUT.Fell, paid)).not.toBe(story.ending(plainWords, OUT.Fell, burnt))
  })
})
