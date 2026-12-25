// Lane ci9: the scripts behind the "Simulations" workflow (scripts/sims, .github/workflows/sims.yml): the form's checks, the cut into jobs, and one short
// reign through the run script, so that a change of the bots' interface shows here and not in a run on GitHub.
import { describe, expect, it } from 'vitest'
import { armsOf, AT_ONCE, planJobs, type PlanInput } from '../../scripts/sims/plan.ts'
import { reigns } from '../../scripts/sims/run.ts'

const form: PlanInput = { refs: 'main', versions: '8', seed: '6001', seeds: '16', years: '300', preset: 'realistic,dramatic', players: 'cautious,greedy:1' }
const sha = (ref: string) => (ref === 'main' ? 'a' : 'b').repeat(40)

describe('the plan of a Simulations run', () => {
  it('plays every seed of every arm once', () => {
    for (const seeds of [1, 2, 7, 16, 100, 333]) {
      const jobs = planJobs({ ...form, refs: 'main, lane/v9a', versions: '8 9', seeds: String(seeds) }, sha)
      for (const v of [8, 9]) {
        const got = jobs.filter((j) => j.version === v).flatMap((j) => Array.from({ length: j.count }, (_, i) => j.first + i))
        expect(got).toEqual(Array.from({ length: seeds }, (_, i) => 6001 + i))
      }
      expect(jobs.every((j) => j.count > 0)).toBe(true)
      if (seeds <= 16) expect(jobs.length).toBeLessThanOrEqual(AT_ONCE)
    }
  })
  it('pairs refs with versions, or one with each of the others', () => {
    expect(armsOf('a b', '8,9')).toEqual([{ ref: 'a', version: 8 }, { ref: 'b', version: 9 }])
    expect(armsOf('a', '7,8')).toEqual([{ ref: 'a', version: 7 }, { ref: 'a', version: 8 }])
    expect(armsOf('a,b', '8')).toEqual([{ ref: 'a', version: 8 }, { ref: 'b', version: 8 }])
    expect(() => armsOf('a,b,c', '7,8')).toThrow(/as many of each/)
  })
  it('refuses what is not a ref, a number, a preset or a player', () => {
    const bad: Partial<PlanInput>[] = [
      { refs: '--upload-pack=x' }, { refs: '$(id)' }, { refs: 'a;b' }, { refs: '../x' }, { refs: '' }, { versions: '8x' }, { seed: '-1' }, { seeds: '0' }, { seeds: '1e3' },
      { years: '`id`' }, { preset: 'loud' }, { players: 'cautious;id' }, { players: 'nobody' }, { refs: 'main,main', versions: '8' }, { versions: '7,8', seeds: '5000' },
    ]
    for (const b of bad) expect(() => planJobs({ ...form, ...b }, sha), JSON.stringify(b)).toThrow()
  })
})

describe('the run script', () => {
  const root = new URL('../..', import.meta.url).pathname.replace(/\/$/, '')
  it('plays a short reign to a row', async () => {
    const rows: any[] = [], texts: string[] = []
    await reigns({ root, version: 8, preset: 'realistic', seed: 6001, players: 'cautious', years: 12 }, (r, t) => { rows.push(r); texts.push(t) })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ seed: 6001, preset: 'realistic', persona: 'cautious', v: 8, lost: false })
    expect(rows[0].cards.length).toBeGreaterThan(0)
    expect(rows[0].cards.every((c: number[]) => c.length === 5 && c[4] > 0)).toBe(true)
    expect(texts[0]).toContain('#### 6001 realistic cautious')
  }, 120_000)
  it('refuses a link version its code does not know', async () => {
    await expect(reigns({ root, version: 999, preset: 'realistic', seed: 6001 }, () => {})).rejects.toThrow(/link version 999/)
  })
})
