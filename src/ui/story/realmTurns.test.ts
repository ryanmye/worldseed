// lane W3: a followed realm's turning points: always beats, with captions from the realm's side; the hand-over in the words of
// its end. Seed 42's Lekosu is AI play-test #4's own: default 2193, usurpation 2194, the union with Soldelem 2279 and the merger.
import { describe, expect, it } from 'vitest'
import { EventType, PolityEnd } from '../../contract.ts'
import { resolveRun } from '../../bots/presets.ts'
import { generateWorld, simulateHistory } from '../../sim/index.ts'
import { buildHistoryIndex } from '../historyIndex.ts'
import { politiesOf } from '../politiesData.ts'
import { buildStaticDrama } from './drama.ts'
import { beatKept, buildStoryPlan, type StoryPlan } from './plan.ts'
import { buildRealmStory } from './realmFollow.ts'
import { handoverLine, thenLine, TurnKind, turnCaption, TurnWeight, turnWeight, TURN_CLEAR, withTurns, type SuccessorWhy } from './realmTurns.ts'

describe('the turning points of a followed realm (lane W3)', () => {
  it('withTurns: every turning point a beat kept at speed, no ordinary beat over it, the rest untouched', () => {
    const years = Float64Array.from([10, 20, 21, 24, 40, 60]), E = years.length
    const sd = { score: new Float32Array(E).fill(3), cell: new Int32Array(E).fill(7), scale: new Uint8Array(E) }
    const base: StoryPlan = {
      beatEntry: Int32Array.from([0, 1, 4]), beatYear: Float64Array.from([10, 20, 40]), beatScore: Float32Array.from([1, 2, 3]), beatProminence: Float32Array.from([10, 20, Infinity]),
      beatCell: new Int32Array(3), beatScale: new Uint8Array(3), noteEntry: new Int32Array(0), noteYear: new Float64Array(0), noteScore: new Float32Array(0), promUnit: 6,
    }
    const turns = new Uint8Array(E)
    turns[2] = TurnKind.Default; turns[5] = TurnKind.Ended
    const p = withTurns(base, turns, sd, years)
    expect(Array.from(p.beatEntry)).toEqual([0, 2, 4, 5]) // (20 gives way to 21; 24 was no beat)
    expect(Array.from(p.beatTurn!)).toEqual([0, TurnWeight.Major, 0, TurnWeight.Final])
    expect(beatKept(p, 1, 4)).toBe(true)
    expect(beatKept(p, 3, 16)).toBe(true)
    expect(p.beatProminence[0]).toBe(10)
    expect(TURN_CLEAR).toBeGreaterThanOrEqual(1)
  })
  it('the hand-over reads as a sentence for every cause', () => {
    const says = (w: SuccessorWhy | 'seat') => handoverLine('Soldelem', w)
    expect(says('inherited')).toBe('The story passes to Soldelem, which inherited its crown')
    expect(says('conquered')).toBe('The story passes to Soldelem, which conquered it')
    for (const w of ['absorbed', 'reunified', 'capital', 'heir', 'seat'] as const) expect(says(w)).toMatch(/^The story passes to Soldelem, [a-z ]+$/)
  })
  it('seed 42, Lekosu: default, usurpation, union and end are beats with captions; the story passes for the right cause', () => {
    const h = simulateHistory(generateWorld(42, { subdivisions: 48 }), { ...resolveRun('realistic').historyOptions, years: 2330 })
    const pd = politiesOf(h)!, ix = buildHistoryIndex(h), sd = buildStaticDrama(ix)
    const world = { drama: sd, plan: buildStoryPlan(sd, ix.notableYear) }
    const p = pd.names.indexOf('Lekosu')
    const rs = buildRealmStory(ix, p, world)!
    const beatAt = (kind: number, y: number) => {
      const b = rs.plan.beatEntry.findIndex((n, i) => rs.turnKind[n] === kind && rs.plan.beatYear[i] === y)
      expect(b, `turn ${kind} in ${y}`).toBeGreaterThanOrEqual(0)
      expect(beatKept(rs.plan, b, 4)).toBe(true)
      const n = rs.plan.beatEntry[b]
      return { n, c: turnCaption(h, pd, p, kind, h.events[rs.drama.rep[n]])! }
    }
    const def = beatAt(TurnKind.Default, 2193), us = beatAt(TurnKind.Usurped, 2194)
    expect(def.c.title).toBe('The crown of Lekosu cannot pay')
    expect(us.c.title).toMatch(/ seizes the throne of Lekosu$/)
    // (a year apart, so the default's caption also tells what came next)
    expect(thenLine(h, pd, p, { kind: TurnKind.Usurped, e: h.events[rs.drama.rep[us.n]] }, 2193)).toMatch(/^ The next year, \S.* seizes the throne of Lekosu\.$/)
    expect(beatAt(TurnKind.Union, 2279).c.title).toBe('The crown of Lekosu passes to Soldelem')
    const end = beatAt(TurnKind.Ended, rs.endYear)
    expect(end.c.title).toBe('The end of Lekosu')
    expect(end.c.body).toMatch(/merged into Soldelem/)
    expect(handoverLine(pd.names[rs.successor!.polity], rs.successor!.why)).toBe('The story passes to Soldelem, which inherited its crown')
    // every realm: its end is a beat at every speed, its hand-over fits the recorded cause, and every caption is whole
    let ends = 0
    for (let q = 0; q < pd.count; q++) {
      const s = buildRealmStory(ix, q, world)
      if (!s) continue
      for (let n = 0; n < s.turnKind.length; n++) {
        expect(s.turn[n]).toBe(turnWeight(s.turnKind[n]))
        if (!s.turnKind[n]) continue
        expect(s.plan.beatEntry.includes(n)).toBe(true)
        const c = turnCaption(h, pd, q, s.turnKind[n], h.events[s.drama.rep[n]])!
        expect(`${c.title} ${c.body}`).not.toMatch(/undefined|NaN|null|another realm| {2}/)
      }
      if (s.endYear > h.years) continue
      ends++
      const b = s.plan.beatYear.length - 1
      expect(h.events[s.drama.rep[s.plan.beatEntry[b]]].type).toBe(EventType.PolityEnded)
      expect(beatKept(s.plan, b, 16)).toBe(true)
      if (s.successor?.why === 'conquered') expect(pd.list[q].endCause).toBe(PolityEnd.Conquered)
      if (s.successor?.why === 'inherited') expect(h.unions!.junior.includes(q)).toBe(true)
    }
    expect(ends).toBeGreaterThan(10)
  }, 900_000)
})
