// Lane W2: the 50-year odds (odds.ts): a war, a crisis and an order's cover are episodes, not 50-year hazards; what is bad
// never raises them; the why-line names a cause that did change, the way the odds went. Pure rows: no simulation.
import { describe, expect, it } from 'vitest'
import { HUD, HUD_N, warLossYearly } from '../../../sim/history/seat/hud.ts'
import { oddsOfRow, oddsWhy } from './hudModel.ts'
import { ODDS, oddsParts } from './odds.ts'

/** A great realm at peace under a ruler of about 45. */
const row = (o: Partial<Record<number, number>> = {}): number[] => {
  const r = new Array<number>(HUD_N).fill(0)
  Object.assign(r, { [HUD.Towns]: 30, [HUD.Pop]: 1e5, [HUD.Contest]: 0.25, [HUD.ContestCalm]: 0.25, [HUD.DeathYear]: 0.028, [HUD.Overthrow]: 0.002, [HUD.OvOrders]: 1, [HUD.Unrest]: 0.25, [HUD.EnemyRatio]: 0 }, o)
  if (r[HUD.EnemyRatio] > 0) { r[HUD.Wars] ||= 1; r[HUD.WarLoss] = warLossYearly(r[HUD.EnemyRatio]) }
  return r
}

describe('lane W2: the 50-year odds', () => {
  it('a war is an episode: an even foe costs some of the odds, a giant much more, and neither is certain ruin', () => {
    const peace = oddsOfRow(row())
    const at = (x: number) => oddsOfRow(row({ [HUD.EnemyRatio]: x })) / peace
    expect(at(1.2)).toBeGreaterThan(0.7) // (play-test #4: 17% -> 2%, a ninth)
    expect(at(1.2)).toBeLessThan(0.9)
    expect(at(6)).toBeLessThan(0.6)
    expect(at(6)).toBeGreaterThan(0.3)
    for (const [a, b] of [[0.3, 1], [1, 2], [2, 4], [4, 10]]) expect(at(b)).toBeLessThan(at(a))
  })
  it('bad news alone never raises the odds: a crisis, a war, an overlord, unrest, debts, an older ruler', () => {
    for (const base of [row(), row({ [HUD.Contest]: 0.7, [HUD.ContestCalm]: 0.7 }), row({ [HUD.Overthrow]: 0.02 }), row({ [HUD.Towns]: 4 }), row({ [HUD.EnemyRatio]: 1.5 })]) {
      const o = oddsOfRow(base)
      const x = (c: Partial<Record<number, number>>) => { const r = [...base]; Object.assign(r, c); return oddsOfRow(r) }
      // (in a crisis the row's Contest is 0: the odds rose for it, 20% -> 65%)
      expect(x({ [HUD.Crisis]: 1, [HUD.Contest]: 0, [HUD.Overthrow]: base[HUD.Overthrow] * 2 })).toBeLessThan(o)
      expect(x({ [HUD.EnemyRatio]: 3, [HUD.Wars]: 1, [HUD.WarLoss]: warLossYearly(3) })).toBeLessThan(o)
      expect(x({ [HUD.Subject]: 1 })).toBeLessThan(o)
      expect(x({ [HUD.Unrest]: 0.9 })).toBeLessThan(o)
      expect(x({ [HUD.DebtService]: 0.4 })).toBeLessThan(o)
      // (but for a ruler many would overthrow: age then ends a weak reign sooner)
      if (base[HUD.Overthrow] < 0.01) expect(x({ [HUD.DeathYear]: 0.09 })).toBeLessThan(o)
    }
  })
  it('an order covers the throne for its own years: the odds gain less than if it held for 50, and lose little when it lapses', () => {
    const bare = row({ [HUD.Overthrow]: 0.02 }), under = row({ [HUD.Overthrow]: 0.007, [HUD.OvOrders]: 0.35 }), forGood = row({ [HUD.Overthrow]: 0.007 })
    expect(oddsOfRow(under)).toBeGreaterThan(oddsOfRow(bare))
    expect(oddsOfRow(under)).toBeLessThan(oddsOfRow(forGood))
    // (a purge: the row holds no hazard at all, and the odds do not take it for one that lasts)
    expect(oddsParts(row({ [HUD.Overthrow]: 0, [HUD.OvOrders]: 0 })).overthrow).toBeGreaterThan(oddsParts(row({ [HUD.Overthrow]: 0 })).overthrow)
  })
  it('rows without some systems (NaN) give odds within 0..1', () => {
    const o = oddsOfRow(new Array<number>(HUD_N).fill(NaN))
    expect(o).toBeGreaterThan(0)
    expect(o).toBeLessThanOrEqual(1)
  })
})

describe('lane W2: why the odds moved', () => {
  it('an old ruler dies in a disputed succession: the rise is the new reign, in spite of the crisis and the usurpation', () => {
    const old = row({ [HUD.DeathYear]: 0.12, [HUD.Contest]: 0.6, [HUD.ContestCalm]: 0.6, [HUD.Overthrow]: 0.015 })
    const now = row({ [HUD.DeathYear]: 0.022, [HUD.Contest]: 0, [HUD.ContestCalm]: 0.3, [HUD.Crisis]: 1, [HUD.Overthrow]: 0 })
    const t = oddsWhy(now, old, 34, { usurped: true })
    expect(t).toMatch(/^Why the odds rose \(\d+% → \d+%\), in spite of the usurpation and the crisis at court: mostly /)
    expect(t.split(': mostly ')[1]).not.toMatch(/crisis|usurp|war/)
  })
  it('a war begun is the reason of a fall, a war over of a rise', () => {
    const peace = row(), war = row({ [HUD.EnemyRatio]: 5 })
    expect(oddsWhy(war, peace, 45)).toMatch(/^Why the odds fell .*: mostly the war\.$/)
    expect(oddsWhy(peace, war, 45)).toMatch(/^Why the odds rose .*: mostly the war, now over\.$/)
  })
  it('over many pairs of rows the reason named did move the odds that way, and bad news is never the reason of a rise', () => {
    let seed = 7, said = 0
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    const any = () => row({
      [HUD.Towns]: 1 + Math.floor(rnd() * 40), [HUD.DeathYear]: 0.0195 + 0.15 * rnd() * rnd(), [HUD.Contest]: rnd(), [HUD.ContestCalm]: rnd(), [HUD.Overthrow]: 0.02 * rnd() * rnd(),
      [HUD.OvOrders]: rnd() < 0.2 ? 0.35 : 1, [HUD.Unrest]: rnd(), [HUD.EnemyRatio]: rnd() < 0.5 ? 0 : 6 * rnd(), [HUD.DebtService]: rnd() < 0.8 ? 0 : rnd(), [HUD.Crisis]: rnd() < 0.3 ? 1 : 0, [HUD.Subject]: rnd() < 0.2 ? 1 : 0,
    })
    for (let i = 0; i < 3000; i++) {
      const a = any(), b = any()
      const t = oddsWhy(b, a, 40)
      if (!t) continue
      said++
      const up = oddsOfRow(b) > oddsOfRow(a)
      expect(t.startsWith(`Why the odds ${up ? 'rose' : 'fell'} `)).toBe(true)
      const why = t.split(': mostly ')[1]
      if (up && /crisis/.test(why)) expect(a[HUD.Crisis] === 1 && b[HUD.Crisis] === 0 && /now over/.test(why)).toBe(true)
      if (/open crisis/.test(why)) expect(!up && b[HUD.Crisis] === 1 && a[HUD.Crisis] === 0).toBe(true)
      if (/the war, now over/.test(why)) expect(up && b[HUD.Wars] === 0 && a[HUD.Wars] === 1).toBe(true)
      if (/the war going better/.test(why)) expect(up && b[HUD.WarLoss] < a[HUD.WarLoss]).toBe(true)
      if (/calmer towns/.test(why)) expect(up && b[HUD.Unrest] < a[HUD.Unrest]).toBe(true)
      if (/unrest/.test(why)) expect(!up && b[HUD.Unrest] > a[HUD.Unrest]).toBe(true)
      if (/lower overthrow/.test(why)) expect(up && oddsParts(b).overthrow < oddsParts(a).overthrow).toBe(true)
      if (up) expect(why).not.toMatch(/the chance of|an overlord over|the overthrow hazard|stronger foe/)
    }
    expect(said).toBeGreaterThan(500)
  })
  it('the life table is read back from the row: an older ruler, a sooner succession', () => {
    const s = (q: number) => oddsParts(row({ [HUD.DeathYear]: q })).succession
    expect(s(0.12 + 0.004)).toBeGreaterThan(s(0.031))
    expect(s(0.031)).toBeGreaterThan(s(0.0195))
    expect(ODDS.years).toBe(50)
  })
})
