// lane W6 (play-test 4 §4): when a followed story's captions show: no long unsaid stretch at any speed, the great events
// always told, small news only as filler, and a caption up long enough to read at 4× and 16×.
import { describe, expect, it } from 'vitest'
import { EventType, type History, type HistoryEvent } from '../../contract.ts'
import type { StaticDrama } from './drama.ts'
import { createDirector, DIRECTOR, dwellSecondsAt } from './director.ts'
import { beatKept, buildStoryPlan } from './plan.ts'
import { REALM_STORY } from './realmFollow.ts'
import { Great, greatTold, isTrivia, REALM_GAPS } from './watchPace.ts'
import { playAt } from './watchStats.ts'

const SPEEDS = [0.25, 1, 4, 16]
/** Entries at the given years and scores, each of its own kind of story unless `type` says. */
function drama(rows: { y: number; s: number; type?: number }[]): { sd: StaticDrama; years: Float64Array } {
  const E = rows.length
  const f = () => new Float32Array(E)
  return {
    years: Float64Array.from(rows, (r) => r.y),
    sd: {
      score: Float32Array.from(rows, (r) => r.s), cat: Uint8Array.from(rows, (_, i) => i % 9), cell: new Int32Array(E).fill(-1), scale: new Uint8Array(E),
      key: Int32Array.from(rows, (_, i) => i), rep: Int32Array.from(rows, (_, i) => i), type: Int16Array.from(rows, (r, i) => r.type ?? i % 50),
      polA: new Int32Array(E).fill(1), polB: new Int32Array(E).fill(-1), fB: f(), fM: f(), fU: f(), fR: f(), fF: f(),
    },
  }
}
const longest = (ys: number[], from: number, to: number) => [from, ...ys, to].reduce((m, y, i, a) => (i ? Math.max(m, y - a[i - 1]) : 0), 0)

describe('the gap rule (plan.ts gaps)', () => {
  // a great event every 400 years, small ones every 7, small news every 3
  const rows: { y: number; s: number }[] = []
  for (let y = 0; y <= 1600; y++) {
    if (y % 400 === 0) rows.push({ y, s: 20 })
    else if (y % 7 === 0) rows.push({ y, s: 1 + ((y * 37) % 10) / 10 })
    else if (y % 3 === 0) rows.push({ y, s: 1.9 })
  }
  const { sd, years } = drama(rows)
  const minor = Uint8Array.from(rows, (r) => (r.s === 1.9 ? 1 : 0))
  const plan = buildStoryPlan(sd, years, { tune: REALM_STORY, minor, gaps: REALM_GAPS })
  const kept = (k: number) => Array.from(plan.beatYear).filter((_, b) => beatKept(plan, b, k))

  it('leaves no stretch longer than the limit at each speed, and nests the speeds', () => {
    for (const { speed, years: limit } of REALM_GAPS) expect(longest(kept(speed), 0, 1600)).toBeLessThanOrEqual(limit)
    for (let i = 1; i < SPEEDS.length; i++) {
      const slower = new Set(kept(SPEEDS[i - 1]))
      expect(kept(SPEEDS[i]).every((y) => slower.has(y))).toBe(true)
    }
    expect(kept(16).length).toBeLessThan(kept(4).length)
  })
  it('without the rule the same story leaves long stretches; small news is not told while there is anything else', () => {
    const bare = buildStoryPlan(sd, years, { tune: REALM_STORY })
    expect(longest(Array.from(bare.beatYear).filter((_, b) => beatKept(bare, b, 16)), 0, 1600)).toBeGreaterThan(240)
    expect(Array.from(plan.beatEntry).filter((n) => minor[n]).length).toBe(0)
  })
  it('small news fills a stretch that has nothing else', () => {
    const only = drama([{ y: 0, s: 20 }, { y: 50, s: 1.9 }, { y: 100, s: 20 }])
    const p = buildStoryPlan(only.sd, only.years, { tune: REALM_STORY, minor: Uint8Array.of(0, 1, 0), gaps: REALM_GAPS })
    expect(Array.from(p.beatYear)).toEqual([0, 50, 100])
    expect(beatKept(p, 1, 1)).toBe(true)
    expect(beatKept(p, 1, 16)).toBe(false)
  })
})

describe('played by the director', () => {
  it('at every speed each caption stays up its whole time (before: a third of a second at 4× and 16×)', () => {
    const { sd, years } = drama(Array.from({ length: 12 }, (_, i) => ({ y: 40 + 150 * i, s: 10 })))
    const plan = buildStoryPlan(sd, years, { tune: REALM_STORY, must: new Uint8Array(12).fill(1), gaps: REALM_GAPS })
    for (const speed of SPEEDS) for (const fps of [60, 12]) {
      const p = playAt(plan, 0, 1800, speed, { ffYears: 30, ffFactor: 2.5 }, fps)
      expect(p.shown.length).toBe(12)
      for (const c of p.shown) {
        expect(c.up).toBeGreaterThan(dwellSecondsAt(speed) - 0.2)
        expect(Math.abs(c.year - c.beatYear)).toBeLessThanOrEqual(1.5)
      }
    }
  })
  it('great events close together are all told, within the caption lag', () => {
    // (seed 42: the default of 2193, the throne seized in 2194; and two in one year)
    const { sd, years } = drama([{ y: 100, s: 4 }, { y: 193, s: 5 }, { y: 194, s: 4 }, { y: 194, s: 4.5 }, { y: 197, s: 4 }, { y: 400, s: 5 }])
    const plan = buildStoryPlan(sd, years, { tune: REALM_STORY, must: new Uint8Array(6).fill(1), gaps: REALM_GAPS })
    for (const speed of SPEEDS) {
      const p = playAt(plan, 50, 500, speed)
      expect(p.shown.map((c) => c.entry)).toEqual([0, 1, 2, 3, 4, 5])
      for (const c of p.shown) {
        expect(c.up).toBeGreaterThan(2)
        expect(c.year - c.beatYear).toBeLessThanOrEqual(DIRECTOR.captionLagYears)
      }
    }
  })
  it('a great event stands for the lesser beat of its kind beside it, and a story that takes over tells its last years', () => {
    const { sd, years } = drama([{ y: 10, s: 5 }, { y: 100, s: 10 }, { y: 100, s: 4 }, { y: 300, s: 5 }])
    sd.cat[1] = sd.cat[2] = 1 // (a king's overthrow; the throne seized)
    const plan = buildStoryPlan(sd, years, { tune: REALM_STORY, must: Uint8Array.of(0, 0, 1, 0), gaps: REALM_GAPS })
    expect(Array.from(plan.beatEntry)).toEqual([0, 2, 3])
    const next = buildStoryPlan(sd, years, { tune: REALM_STORY, must: Uint8Array.of(0, 0, 1, 1), gaps: REALM_GAPS })
    const shown: number[] = []
    const tl = { year: 102, playing: true, speed: 16, intro: false, yearsPerSecond: 100, setSlow() {} }
    const d = createDirector({ timeline: tl, flyTo() {}, inView: () => true, pulse() {}, reducedMotion: () => false, cityEngaged: () => false, showCaption: (b) => shown.push(next.beatEntry[b]), hideCaption() {} })
    d.setOn(true)
    d.setPlan(null)
    d.setPlan(next)
    d.tick(0.02)
    d.tick(0.02)
    expect(shown).toEqual([2])
  })
  it("a realm's last event, in the year it ends, is told before the story passes on", () => {
    const { sd, years } = drama([{ y: 10, s: 5 }, { y: 300, s: 6 }])
    const plan = buildStoryPlan(sd, years, { tune: REALM_STORY, must: Uint8Array.of(1, 1), gaps: REALM_GAPS })
    for (const speed of SPEEDS) expect(playAt(plan, 0, 300, speed).shown.at(-1)).toMatchObject({ entry: 1 })
  })
})

describe('small news and great events', () => {
  const ev = (type: number, extra = 0, value = 0) => ({ year: 5, type, settlement: 0, other: -1, value, extra }) as unknown as HistoryEvent
  const h = { battles: { count: 2, menA: Float32Array.of(100, 4000), menD: Float32Array.of(100, 150) } } as unknown as History
  it('isTrivia: a flood that took 1%, a renowned cloth, a skirmish; not a flood that took a tenth, not a battle of thousands', () => {
    expect(isTrivia(h, ev(EventType.Flood, 0.01))).toBe(true)
    expect(isTrivia(h, ev(EventType.Flood, 0.1))).toBe(false)
    expect(isTrivia(h, ev(EventType.TraditionRenowned))).toBe(true)
    expect(isTrivia(h, ev(EventType.BattleFought, 0, 0))).toBe(true)
    expect(isTrivia(h, ev(EventType.BattleFought, 0, 1))).toBe(false)
    expect(isTrivia(h, ev(EventType.CrownDefault))).toBe(false)
  })
  it('greatTold: a run of defaults is told once a lifetime, a seizure once, a capital lost at the end by the end', () => {
    const T = EventType
    const told = (rows: [number, number, number][]) => Array.from(greatTold(rows.map(([year, type, kind]) => ({ year, type, kind: kind as Great }))))
    expect(told([[3000, T.CrownDefault, Great.Default], [3030, T.CrownDefault, Great.Default], [3072, T.CrownDefault, Great.Default]])).toEqual([1, 0, 1])
    expect(told([[2194, T.RulerAcceded, Great.Throne], [2194, T.GeneralSeized, Great.Throne]])).toEqual([0, 1])
    expect(told([[2278, T.Conquered, Great.Capital], [2279, T.PolityEnded, Great.End]])).toEqual([0, 1])
  })
})
