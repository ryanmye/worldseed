// The stories' director on made-up stories (no simulation): room, spacing, budget, and that every story shown ends.
import { describe, expect, it } from 'vitest'
import { DecisionKind, SeatOptionKey as K } from '../../../../contract.ts'
import { STORY, createStories, storyPass, storyShown } from './director.ts'
import { End, type StoryDef } from './types.ts'
import type { HistoryState } from '../../state.ts'
import type { SeatState } from '../state.ts'

const options = [{ key: K.StoryTake, orders: [], effects: [['reclaim']] as [['reclaim']] }, { key: K.StoryWait, orders: [] }]
const made = (id: number, drama: number, cards: number, over: Partial<StoryDef> = {}): StoryDef => ({
  id, key: `s${id}`, kind: DecisionKind.StoryCourt, ready: true, drama, cool: 20, maxYears: 30,
  begin: () => ({ data: [], card: { stage: 0, options } }),
  step: (v, run) => (v.year < run.cards[run.cards.length - 1].year + 4 ? null : run.cards.length >= cards ? { end: 1 } : { card: { stage: run.cards.length, options } }),
  card: () => ({ title: '', situation: '', options: {} }), ending: () => '', epitaph: () => '', primer: '', persona: '', ...over,
})

/** Runs `years` years of one realm; `show(year)` false: the watcher had no room for the card. */
function run(defs: StoryDef[], years: number, show = (_: number) => true, house = (_: number) => 0) {
  const T = createStories()
  const st = { stories: T, polity: 0, people: 0, optStart: [0], optKey: [], orderStart: [0] } as unknown as SeatState
  const R = { pcap: 1, cur: [0], rDyn: [0] }
  const s = { year: 0, pol: { pCapital: [5] }, rul: R, events: [] } as unknown as HistoryState
  const shown: { year: number; id: number }[] = []
  let maxActive = 0
  for (s.year = 700; s.year < 700 + years; s.year++) {
    R.rDyn[0] = house(s.year)
    const ask = storyPass(s, st, 0, defs)
    if (ask && show(s.year)) {
      const d = st.optStart.length - 1
      storyShown(s, st, ask, d, ask.card.options.map((o) => o.key))
      for (const o of ask.card.options) { st.optKey.push(o.key); st.orderStart.push(0) }
      st.optStart.push(st.optKey.length)
      shown.push({ year: s.year, id: ask.def.id })
    }
    maxActive = Math.max(maxActive, T.runs.filter((r) => r.end < 0).length)
  }
  return { T, shown, maxActive }
}

describe('the stories’ director', () => {
  it('holds stories to two at once and their cards to the budget, whatever could begin', () => {
    const defs = [made(2, 5, 3), made(5, 6, 3), made(6, 4, 2), made(9, 9, 4)]
    const { T, shown, maxActive } = run(defs, 600)
    expect(maxActive).toBeLessThanOrEqual(STORY.maxActive)
    expect(shown.length).toBeGreaterThan(10)
    expect(shown.length).toBeLessThanOrEqual(600 * STORY.perYear + STORY.purse + 4)
    expect(new Set(shown.map((x) => x.year)).size).toBe(shown.length)
    expect(shown[0].id).toBe(9) // (the greatest drama first)
    for (const r of T.runs) if (r.end < 0) expect(1300 - r.start).toBeLessThan(30)
  })
  it('an unanswered card counts as the court’s own course, never as a deed', () => {
    const { T } = run([made(2, 5, 3)], 40)
    expect(T.runs[0].cards[0].key).toBe(K.StoryWait)
  })
  it('a story whose card never finds room, or that forgets to end, fades; a house that loses the throne ends it', () => {
    const a = run([made(2, 5, 3)], 40, (y) => y === 700)
    expect([a.T.runs[0].outcome, a.T.runs[0].end]).toEqual([End.Faded, 700 + 4 + STORY.wait])
    const b = run([made(2, 5, 3, { step: () => null, maxYears: 12 })], 40)
    expect([b.T.runs[0].outcome, b.T.runs[0].end]).toEqual([End.Faded, 712])
    const c = run([made(2, 5, 3)], 40, undefined, (y) => (y < 703 ? 0 : 1))
    expect([c.T.runs[0].outcome, c.T.runs[0].end]).toEqual([End.Swept, 703])
  })
})
