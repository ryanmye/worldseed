// The six starts of the start page, and those before them (their shared links), still offer what they promise (each is simulated to its first year from its own link). When a change of the
// simulation breaks one: scripts/scenarios.ts (find, candidates, try, write). The daily's pool: scripts/scenarios.ts check.
import { describe, expect, it } from 'vitest'
import { broken } from './check.ts'
import { BEFORE, EDITIONS, SIX } from './picks.ts'
const POOL = EDITIONS.flatMap((e) => e.pool)
import { difficulty } from './scenarios.ts'

describe('the starts', () => {
  it('are six different ones, and a pool for the daily, each won by some test reigns and lost by others', () => {
    expect(new Set(SIX.map((p) => p.theme)).size).toBe(6)
    expect(POOL.length).toBeGreaterThanOrEqual(10)
    for (const p of [...SIX, ...POOL]) { const d = difficulty(p.tests); expect(d.won).toBeGreaterThan(0); expect(d.won).toBeLessThan(d.of) }
  })
  for (const p of [...SIX, ...BEFORE]) it(`v${p.v} ${p.theme}: seed ${p.seed}, realm ${p.polity}, ${p.from}`, () => expect(broken(p)).toBe(''))
})
