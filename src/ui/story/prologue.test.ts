// lane Y4: the prologue: three true lines up to the eve of the first war, a year that only moves forward, and the part of a
// longer run that is in already never promising a war it does not know.
import { describe, expect, it } from 'vitest'
import { EventType, type History } from '../../contract.ts'
import { generateWorld, simulateHistory } from '../../sim/index.ts'
import { buildHistoryIndex } from '../historyIndex.ts'
import { politiesOf } from '../politiesData.ts'
import { buildPrologue, entryOfEvent, firstWar, PROLOGUE, prologueYear } from './prologue.ts'

let H: History | null = null
const run = () => (H ??= simulateHistory(generateWorld(7), { years: 1200 }))

describe('the prologue', () => {
  it('sweeps to the eve of the first war in under 20 seconds', { timeout: 600_000 }, () => {
    const h = run(), p = buildPrologue(h, politiesOf(h))!
    const war = h.events[firstWar(h)]
    expect(p.lines.length).toBe(3)
    expect(p.to).toBe(war.year - PROLOGUE.eve)
    expect(h.events.some((e) => e.year < p.to && (e.type === EventType.WarDeclared || e.type === EventType.CivilWar))).toBe(false)
    expect(p.lines[1].from).toBe(h.events.find((e) => e.type === EventType.PolityFounded)!.year)
    let t = 0, last = -1
    for (let k = 0; k < 3; k++) for (let s = 0; ; s += 0.1, t += 0.1) {
      const at = prologueYear(p, k, s)
      expect(at.year).toBeGreaterThanOrEqual(last)
      last = at.year
      if (at.over) break
    }
    expect(last).toBeCloseTo(p.to)
    expect(t).toBeLessThan(20)
    expect(entryOfEvent(buildHistoryIndex(h), firstWar(h))).toBeGreaterThanOrEqual(0)
  })
  it('with only the early centuries in, says what it knows and waits short of their end', { timeout: 600_000 }, () => {
    const h = simulateHistory(generateWorld(7), { years: 560 }), pd = politiesOf(h)
    expect(buildPrologue(h, pd)).toBe(null)
    const p = buildPrologue(h, pd, true)!
    expect(p.war).toBe(-1)
    // (the lines of the whole one that fall in it, with more true ones between; in order of year, one after another)
    const whole = buildPrologue(run(), politiesOf(run()))!.lines.slice(0, 2).map((l) => l.title)
    expect(p.lines.map((l) => l.title)).toEqual(expect.arrayContaining(whole))
    expect(p.lines.length).toBeGreaterThanOrEqual(4)
    expect(p.lines[p.realm].title).toBe(whole[1])
    let last = -1
    for (let k = 0; k < p.lines.length; k++) for (let s = 0; s < 20; s += 0.1) {
      const q = prologueYear(p, k, s)
      expect(q.year).toBeGreaterThanOrEqual(last)
      last = q.year
      if (q.over) break
    }
    const at = prologueYear(p, p.lines.length - 1, 60)
    expect(at.over).toBe(false)
    expect(at.year).toBeLessThan(560)
  })
  it('merge r6d: early centuries without a realm have their lines too', () => {
    const h = simulateHistory(generateWorld(7), { years: 150 })
    const bare = { ...h, polities: undefined, events: h.events.filter((e) => e.type !== EventType.PolityFounded) } as unknown as History
    const p = buildPrologue(bare, politiesOf(bare), true)!
    expect(politiesOf(bare)).toBe(null)
    expect(p.lines.length).toBeGreaterThan(0)
    expect(p.realm).toBe(-1)
    for (const l of p.lines) expect(`${l.title} ${l.body}`).not.toMatch(/undefined|NaN|null/)
    for (let k = 0; k < p.lines.length; k++) for (let t = 0; t < 12; t++) expect(prologueYear(p, k, t).year).toBeLessThan(h.years)
    expect(buildPrologue(bare, politiesOf(bare))).toBe(null)
  }, 600_000)
})
