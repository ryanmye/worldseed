// T8, the consort: the branches on a small stand-in state, and words for every stage, option and ending.
import { describe, expect, it } from 'vitest'
import { BondKind, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { OUT, story } from './t08.ts'
import { plainWords } from './testWords.ts'
import { answerWith, begun, stageOf, view, type ViewIn } from './courtView.ts'
import type { StoryRun } from './types.ts'

/** Realm 0 married to realm 1 in 799 (tie 0); an heir born 780. */
const at = (year: number, o: Partial<ViewIn> & { war?: boolean; ally?: boolean; tie?: boolean } = {}) => {
  const v = view({ year, heirs: [780], wars: o.war ? 1 : 0, ...o })
  Object.assign(v.R, { mA: [0], mB: [1], mYear: [799], mActive: o.tie === false ? [] : [0] })
  Object.assign(v.ps, { pWars: o.war ? [1, 1] : [0, 0], relIndex: new Map([[1, 0]]), relWar: [o.war ? 0 : -1], activeBonds: o.ally ? [0] : [], bKind: [BondKind.Alliance], bA: [0], bB: [1] })
  return v
}
const step = (run: StoryRun, year: number, o: Parameters<typeof at>[1] = {}) => story.step(at(year, o), run)

describe('T8 the consort', () => {
  it('begins at a new match, not without one', () => {
    expect(story.begin(at(800))!.data.slice(0, 6)).toEqual([1, 0, 5, 1, 780, 0])
    expect(story.begin(at(800, { tie: false }))).toBe(null)
    expect(story.begin(at(810))).toBe(null)
  })
  it('at peace the consort asks for something; at war the lords ask about the consort', () => {
    const r = begun(story, at(800), K.StoryWait)
    expect(step(r, 803)).toBe(null)
    const w = step(structuredClone(r), 803, { war: true }), p = step(r, 805)
    expect(stageOf(w)).toBe(1); expect(stageOf(p)).toBe(1)
    expect((w as { card: { options: { key: number }[] } }).card.options[0].key).toBe(K.StoryRaise)
    expect((p as { card: { options: { key: number }[] } }).card.options[0].key).toBe(K.StoryShare)
  })
  it('the errand and the treaty may come off or not', () => {
    const r = begun(story, at(800), K.StoryProbe), t = structuredClone(r)
    step(r, 803, { war: true }); answerWith(r, 1, K.StoryRaise, 803)
    expect(step(structuredClone(r), 805, { war: true })).toBe(null)
    expect(step(structuredClone(r), 805, { tie: false })).toEqual({ end: OUT.Peace })
    expect(step(r, 809, { war: true })).toEqual({ end: OUT.NoPeace })
    step(t, 805); answerWith(t, 1, K.StoryShare, 805)
    expect(step(structuredClone(t), 806, { ally: true })).toEqual({ end: OUT.Treaty })
    expect(step(t, 811)).toEqual({ end: OUT.NoTreaty })
  })
  it('the spouse crowned, another crowned, the tie gone', () => {
    const r = begun(story, at(800), K.StoryWait)
    const c = at(802, { reign: 1, cause: ReignEnd.Natural }); c.R.rBorn[1] = 780
    expect(story.step(c, structuredClone(r))).toEqual({ end: OUT.Crowned })
    expect(step(structuredClone(r), 802, { reign: 1, cause: ReignEnd.Natural })).toEqual({ end: OUT.NewReign })
    expect(step(structuredClone(r), 802, { tie: false })).toEqual({ end: OUT.Untied })
  })
  it('has words for every stage, option and ending', () => {
    const r = begun(story, at(800), K.StoryWait), war = r.data.slice(); war[9] = 1
    const cards: [number, number[], number[]][] = [[0, r.data, [K.StoryProbe, K.StoryRaise, K.StoryWait]], [1, r.data, [K.StoryShare, K.StoryBuy, K.StoryWait]], [1, war, [K.StoryRaise, K.StoryGuard, K.StoryWait]]]
    for (const [stage, data, ks] of cards) { const c = story.card(plainWords, stage, data); for (const k of ks) for (const ok of [true, false]) { expect(c.options[k].likely).toBeTruthy(); expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } }
    const seen = new Set<string>()
    for (const o of [-1, 0, ...Object.values(OUT)]) seen.add(story.ending(plainWords, o, r))
    expect(seen.size).toBe(Object.values(OUT).length + 2)
  })
})
