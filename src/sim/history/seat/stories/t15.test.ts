// T15, the captive ruler: the branches on a small stand-in state, and words for every stage, option and ending.
import { describe, expect, it } from 'vitest'
import { CommanderFate, DecisionKind, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { OUT, story } from './t15.ts'
import { plainWords } from './testWords.ts'
import { answerWith, begun, stageOf, view, type ViewIn } from './courtView.ts'
import type { StoryRun } from './types.ts'

const at = (year: number, o: Partial<ViewIn> = {}) => view({ year, born: 792, ...o }) // (eight years old in 800, sixteen in 808)
const step = (run: StoryRun, year: number, o: Partial<ViewIn> = {}) => story.step(at(year, o), run)
const toPaper = (first: number, note: number) => {
  const r = begun(story, at(800), first)
  expect(step(r, 803)).toBe(null)
  expect(stageOf(step(r, 804))).toBe(1)
  answerWith(r, 1, note, 804)
  expect(step(r, 807)).toBe(null)
  expect(stageOf(step(r, 808))).toBe(2)
  return r
}

describe('T15 the captive ruler', () => {
  it('begins with a child and a famed captain; at an accession it takes the crisis card’s place', () => {
    expect(story.begin(at(800))!.card.replaces).toBe(undefined)
    expect(story.begin(at(800, { events: [{ year: 800, type: 84, settlement: 0, other: -1, value: 0, extra: 8 }] }))!.card.replaces).toEqual([DecisionKind.Crisis])
    expect(story.begin(at(800, { born: 780 }))).toBe(null)
    expect(story.begin(at(800, { fame: 0.1 }))).toBe(null)
  })
  it('the paper: walked, arrested, bought, signed', () => {
    const ends = [K.StoryTake, K.StoryBreak, K.StoryBuy, K.StoryWait].map((k) => { const r = toPaper(K.StoryGuard, K.StoryProbe); answerWith(r, 2, k, 808); expect(step(r, 809)).toBe(null); return (step(r, 815) as { end: number }).end })
    expect(ends).toEqual([OUT.Walked, OUT.Arrested, OUT.Bought, OUT.Signed])
    const p = toPaper(K.StoryWait, K.StoryWait); answerWith(p, 2, K.StoryBuy, 808, true)
    expect(step(p, 815)).toEqual({ end: OUT.Unpaid })
  })
  it('the letter is remembered at the paper and at the end', () => {
    const [sent, told] = [K.StoryProbe, K.StoryBuy].map((k) => toPaper(K.StoryWait, k))
    expect(story.card(plainWords, 2, sent.data).situation).not.toBe(story.card(plainWords, 2, told.data).situation)
    expect(story.ending(plainWords, OUT.Walked, sent)).not.toBe(story.ending(plainWords, OUT.Walked, told))
  })
  it('the record ends it: the child dead, the captain dead, the guard faster', () => {
    const r = begun(story, at(800), K.StoryWait)
    expect(step(structuredClone(r), 802, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.ChildDied })
    expect(step(structuredClone(r), 802, { fate: CommanderFate.Slain })).toEqual({ end: OUT.KeysFound })
    const f = toPaper(K.StoryWait, K.StoryWait); answerWith(f, 2, K.StoryBreak, 808, true)
    expect(step(f, 810, { reign: 1, cause: ReignEnd.Overthrown })).toEqual({ end: OUT.Struck })
  })
  it('has words for every stage, option and ending', () => {
    const r = begun(story, at(800), K.StoryWait)
    const keys = [[K.StoryEntrust, K.StoryGuard, K.StoryWait], [K.StoryProbe, K.StoryBuy, K.StoryWait], [K.StoryTake, K.StoryBreak, K.StoryBuy, K.StoryWait]]
    keys.forEach((ks, stage) => { const c = story.card(plainWords, stage, r.data); for (const k of ks) for (const ok of [true, false]) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } })
    const seen = new Set<string>()
    for (const o of [-1, 0, ...Object.values(OUT)]) seen.add(story.ending(plainWords, o, r))
    expect(seen.size).toBe(Object.values(OUT).length + 2)
  })
})
