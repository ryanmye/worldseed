// T19, the co-victors: the trigger, the second card by the first answer, the endings from what became of the two realms, and all the words.
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K, WarOutcome } from '../../../../contract.ts'
import { drum as story } from './t19.ts'
import { answered, realm, runOf, said } from './crownTest.ts'
import { plainWords } from './testWords.ts'
import type { StoryView } from './types.ts'

/** Realm 0 beat realm 2 in 803 (war 0); realm 1 fought it too (war 1). `more`: a war of 0 on 1, [start, end, outcome]. */
function view(year: number, x: { outcome?: number; beside?: boolean; more?: [number, number, number]; gone?: boolean; reign?: number } = {}): StoryView {
  const v = realm({ year, reign: x.reign ?? 1 })
  const wars: [number, number, number, number, number][] = [[0, 2, 800, 803, x.outcome ?? WarOutcome.AttackerGains], [1, x.beside === false ? 3 : 2, 801, 802, WarOutcome.AttackerGains]]
  if (x.more) wars.push([0, 1, ...x.more])
  const col = (i: number) => wars.map((w) => w[i])
  Object.assign(v.ps, {
    pcap: 4, alive: x.gone ? [0, 2, 3] : [0, 1, 2, 3], pEnded: [-1, x.gone ? 805 : -1, -1, -1], pPop: [9, 5, 5, 5], pCapital: [0, 1, 2, 3], pWars: [0, 0, 0, 0], pSub: [-1, -1, -1, -1],
    wAtt: col(0), wDef: col(1), wStart: col(2), wEnd: col(3), wOutcome: col(4), activeWars: wars.flatMap((w, i) => (w[3] < 0 ? [i] : [])),
    relA: [0], relB: [1], relEdges: [[1, 2, 3]], relTruce: [0], relWar: [-1], relIndex: new Map([[1, 0]]), bA: [], bB: [], bKind: [], bEnd: [], activeBonds: [],
  })
  Object.assign(v.s, { pol: v.ps, rul: v.R, people: [0, 0, 0, 0], know: { P: 1, contact: [0] }, orders: null, terrain: { cellCount: 4 }, count: 4, living: [0, 1, 2, 3] })
  Object.assign(v.R, { mActive: [], mA: [], mB: [] })
  return v
}
const data = [0, 0, 0, 1, 2, 1, 0, 0, 0]
const start = (key: number) => runOf(19, data, key, 803)

describe('T19 the co-victors', () => {
  it('the answer decides the second card', () => {
    const titles = new Set<string>()
    for (const k of [K.StoryShare, K.StoryRaise, K.StoryGuard, K.StoryWed]) { const run = start(k); expect(said(story.step(view(807), run))).toBe(null); expect(said(story.step(view(808), run))).toBe(1); titles.add(story.card(plainWords, 1, run.data).situation) }
    expect(titles.size).toBe(4)
  })
  it('peace, a cold border, a war won or lost, the neighbour gone: the end is what became of the two', () => {
    const kept = start(K.StoryGuard); answered(kept, 1, K.StoryWait, 808)
    expect(said(story.step(view(812), kept))).toBe(null)
    expect(said(story.step(view(813), kept))).toBe(-101)
    const cold = start(K.StoryShare); answered(cold, 1, K.StoryGuard, 808)
    expect(said(story.step(view(813), cold))).toBe(-102)
    const war = () => { const r = start(K.StoryShare); answered(r, 1, K.StoryMarch, 808); return r }
    expect(said(story.step(view(811, { more: [809, -1, 0] }), war()))).toBe(null)
    expect(said(story.step(view(811, { more: [809, 811, WarOutcome.AttackerGains] }), war()))).toBe(-103)
    expect(said(story.step(view(811, { more: [809, 811, WarOutcome.DefenderGains] }), war()))).toBe(-104)
    expect(said(story.step(view(811, { more: [809, 811, WarOutcome.WhitePeace] }), war()))).toBe(-105)
    expect(said(story.step(view(806, { gone: true }), start(K.StoryShare)))).toBe(-106)
    expect(said(story.step(view(806, { reign: 2 }), start(K.StoryShare)))).toBe(-107)
  })
  it('has words for every stage, option and ending', () => {
    const cards: [number, number[], number[]][] = [[0, data, [K.StoryShare, K.StoryRaise, K.StoryGuard, K.StoryWed]], [0, data.with(5, 0), [K.StoryShare]]]
    for (const k of [K.StoryShare, K.StoryRaise, K.StoryGuard, K.StoryWed]) for (const m of [0, 1]) cards.push([1, data.with(2, k).with(8, m), [K.StoryWait, K.StoryBuy, K.StoryGuard, K.StoryMarch]])
    for (const [stage, a, ks] of cards) { const c = story.card(plainWords, stage, a); expect(c.situation).not.toMatch(/undefined|NaN/); for (const k of ks) { expect(c.options[k].likely).toBeTruthy(); for (const ok of [true, false]) expect(c.options[k].came(ok)).not.toMatch(/\.$|undefined/) } }
    const seen = new Set<string>()
    for (let o = -1; o <= 7; o++) seen.add(story.ending(plainWords, o, start(K.StoryShare)))
    expect(seen.size).toBe(9)
  })
  it('begins after a war not lost beside a neighbour, and only then', () => {
    expect(story.begin(view(804))?.data).toEqual([expect.any(Number), 0, 0, 1, 2, 1, 0, 0, 0])
    expect(story.begin(view(804, { outcome: WarOutcome.DefenderGains }))).toBe(null)
    expect(story.begin(view(804, { beside: false }))).toBe(null)
    expect(story.begin(view(808))).toBe(null)
  })
})
