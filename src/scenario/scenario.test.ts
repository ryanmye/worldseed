// The light half of the scenarios' tests: links, words, the daily, and the goals on a small made-up history. (picks.test.ts simulates.)
import { describe, expect, it } from 'vitest'
import { BondKind, EventType } from '../contract.ts'
import type { History } from '../contract.ts'
import { THEMES } from './finder.ts'
import { dailyPick, dayKey, dayResults, isPlayable, keepDay, marks, nextDay, resultLine, shareText, streak } from './daily.ts'
import { judge, type Goal, type Start } from './goals.ts'
import { POOL, SIX } from './picks.ts'
import { against, attemptOf, difficulty, ending, goalWords, hook, pickLink, progress, TITLE } from './scenarios.ts'

/** Realm 0 (house 1) and realm 1, three towns, years 0-100, a snapshot every 5. */
function world(x: { towns?: (y: number) => number[]; debt?: (y: number) => number; events?: unknown[]; house?: (y: number) => number; bond?: [number, number]; ended?: number; war?: [number, number] }, years = 100): History {
  const q = years / 5 + 1, polity = new Int16Array(3 * q), debt = new Float32Array(2 * q)
  for (let s = 0; s < q; s++) { polity.set((x.towns ?? (() => [0, 0, 1]))(s * 5), s * 3); debt[s * 2] = (x.debt ?? (() => 0))(s * 5) }
  const rulers: unknown[] = []
  for (let y = 0, d = -9; y <= years; y++) { const h = (x.house ?? (() => 1))(y); if (h !== d) { if (rulers.length) (rulers.at(-1) as { ended: number }).ended = y; rulers.push({ polity: 0, dynasty: h, acceded: y, ended: -1 }); d = h } }
  const B = x.bond
  return {
    years, snapshotInterval: 5, snapshotCount: q, settlements: [{}, {}, {}], polity, population: new Float32Array(3 * q).fill(100), crownDebt: debt, crownRevenue: new Float32Array(2 * q).fill(1), events: x.events ?? [], rulers,
    polities: [{ foundedYear: 0, endedYear: x.ended ?? -1 }, { foundedYear: 0, endedYear: -1 }],
    bonds: { count: B ? 1 : 0, kind: [BondKind.Vassal], a: [0], b: [1], startYear: [B?.[0]], endYear: [B?.[1]] },
    wars: { count: x.war ? 1 : 0, attacker: [0], defender: [1], startYear: [x.war?.[0]], endYear: [x.war?.[1]] },
  } as unknown as History
}
const start = (goal: Goal, from = 10, span = 50): Start => ({ seed: 1, polity: 0, from, span, goal })

describe('the goals', () => {
  it('house: held to the end, or lost the year another house has the crown', () => {
    const g = start({ kind: 'house', need: 50 })
    expect(judge(world({}), g)).toMatchObject({ state: 'won', year: 60, score: 100 })
    expect(judge(world({ house: (y) => (y < 35 ? 1 : 2) }), g)).toMatchObject({ state: 'lost', why: 'house', year: 35, value: 25, score: 50 })
    expect(judge(world({ house: (y) => (y < 70 ? 1 : 2) }), g).state).toBe('won')
    expect(judge(world({}), g, 30)).toMatchObject({ state: 'open', value: 20 })
    expect(judge(world({ ended: 40 }), g)).toMatchObject({ state: 'lost', why: 'seat', year: 40 })
  })
  it('debt: paid, defaulted, or out of time', () => {
    const g = start({ kind: 'debt', need: 100 })
    expect(judge(world({ debt: (y) => Math.max(0, 10 - y / 5) }), g)).toMatchObject({ state: 'won', year: 50 })
    expect(judge(world({ debt: () => 5, events: [{ type: EventType.CrownDefault, year: 22, value: 0 }] }), g)).toMatchObject({ state: 'lost', why: 'default', year: 22 })
    expect(judge(world({ debt: () => 5, events: [{ type: EventType.CrownDefault, year: 22, value: 1 }] }), g)).toMatchObject({ state: 'lost', why: 'time', year: 60 })
  })
  it('stand, free, regrow, city', () => {
    expect(judge(world({}), start({ kind: 'stand', need: 2 })).state).toBe('won')
    expect(judge(world({}), start({ kind: 'stand', need: 3 }))).toMatchObject({ state: 'lost', why: 'time' })
    expect(judge(world({ bond: [30, -1] }), start({ kind: 'stand', need: 2 }))).toMatchObject({ state: 'lost', why: 'bowed', year: 30 })
    expect(judge(world({ bond: [5, 30] }), start({ kind: 'free', need: 10 }))).toMatchObject({ state: 'won', year: 39 })
    expect(judge(world({ bond: [5, 55] }), start({ kind: 'free', need: 10 }))).toMatchObject({ state: 'lost', why: 'time', value: 6 })
    const grow = world({ towns: (y) => [0, y >= 40 ? 0 : 1, y >= 45 ? 0 : 1] })
    expect(judge(grow, start({ kind: 'regrow', need: 3 }))).toMatchObject({ state: 'won', year: 45, value: 3 })
    expect(judge(grow, start({ kind: 'city', need: 1, city: 1 }))).toMatchObject({ state: 'won', year: 40 })
  })
  it('never reads past the year judged: a longer history gives the same answer', () => {
    const h = world({ house: (y) => (y < 35 ? 1 : 2), bond: [48, -1] })
    for (const g of [start({ kind: 'house', need: 50 }), start({ kind: 'stand', need: 2 })]) expect(judge(h, g, 30).state).toBe('open')
  })
})

describe('links', () => {
  it('carry their own goal, and a pick is its link', () => {
    for (const p of [...SIX, ...POOL]) {
      const a = attemptOf(pickLink(p))!
      expect(a).toMatchObject({ seed: p.seed, polity: p.polity, from: p.from, span: p.span, goal: p.goal, theme: p.theme, daily: false })
      expect(new URLSearchParams(pickLink(p)).get('v')).toBe(String(p.v))
      expect(attemptOf(pickLink(p, '2026-12-24'))?.daily).toBe(true)
    }
  })
  it('that make no sense are ordinary games', () => {
    const seat = '?seed=1&seat=polity:0:700'
    for (const s of ['', 'child', 'child.child.60', 'child.nope.60.60', 'child.child.x.60', 'child.child.60.60.3', 'stolen.stolen.60.1', 'child.child.99999.60']) expect(attemptOf(`${seat}&scn=${s}`)).toBeNull()
    expect(attemptOf('?seed=1&scn=child.child.60.60')).toBeNull()
  })
})

describe('the words', () => {
  it('leave no hole in any theme and any end', () => {
    for (const p of [...SIX, ...POOL]) {
      for (const t of [hook(p), goalWords(p.theme, p.span, p.goal, p.names.city), TITLE[p.theme]]) { expect(t).not.toMatch(/undefined|NaN|null/); expect(t.length).toBeLessThan(170) }
    }
    for (const theme of THEMES) for (const v of [{ state: 'won' }, { state: 'open' }, ...(['seat', 'house', 'default', 'bowed', 'time'] as const).map((why) => ({ state: 'lost' as const, why }))]) {
      const V = { year: 40, value: v.state === 'won' ? 6 : 1, need: 6, score: 40, ...v } as Parameters<typeof ending>[2]
      for (const t of [progress(theme, start({ kind: 'house', need: 6 }), V), Object.values(ending(theme, start({ kind: 'house', need: 6 }), V)).join(' ')]) expect(t).not.toMatch(/undefined|NaN|\b1 (years|towns)\b/)
    }
  })
  it('tell the test reigns as they went', () => {
    expect(difficulty([100, 100, 30, 0])).toMatchObject({ won: 2, of: 4 })
    const v = { state: 'lost', year: 1, value: 1, need: 2, score: 50 } as const
    expect(against(v, [100, 60, 20, 50])).toBe('Further than 1 of 4 test reigns.')
    expect(against({ ...v, state: 'won', score: 100 }, [100, 60])).toBe('1 of 2 test reigns managed it.')
  })
})

describe('the daily', () => {
  it('is the date’s alone: the same twice, another theme the next day, every start used in turn', () => {
    if (!POOL.length) return
    const seen = new Set<object>()
    let key = '2026-12-24'
    for (let i = 0; i < 400; i++) {
      const p = dailyPick(key, POOL)
      expect(dailyPick(key, POOL)).toBe(p)
      expect(dailyPick(nextDay(key), POOL).theme).not.toBe(p.theme)
      seen.add(p)
      key = nextDay(key)
    }
    expect(seen.size).toBe(POOL.length)
  })
  it('takes the player’s own calendar day, and opens no day before its time', () => {
    expect(dayKey(new Date(2026, 11, 24, 0, 1))).toBe('2026-12-24')
    expect(dayKey(new Date(2026, 11, 24, 23, 59))).toBe('2026-12-24')
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
    expect(isPlayable('2026-12-25', '2026-12-24')).toBe(false)
    expect(isPlayable('2026-12-20', '2026-12-24')).toBe(true)
  })
  it('keeps the first try, counts the rest and the days in a row, and survives a broken store', () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    const r = { won: false, score: 40, marks: '🟩', line: 'Lost.' }
    keepDay(s, '2026-12-23', r); keepDay(s, '2026-12-24', r)
    expect(keepDay(s, '2026-12-24', { ...r, won: true })).toMatchObject({ won: false, tries: 2 })
    expect(streak(dayResults(s), '2026-12-24')).toBe(2)
    expect(streak(dayResults(s), '2026-12-25')).toBe(2)
    expect(streak(dayResults(s), '2026-12-26')).toBe(0)
    m.set('worldseed.daily', '{{')
    expect(dayResults(s)).toEqual({})
    const bad = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') } }
    expect(keepDay(bad, '2026-12-24', r).tries).toBe(1)
  })
  it('shares ten marks and one line, without a name or a year', () => {
    const h = { ...world({ war: [22, 28], house: (y) => (y < 35 ? 1 : 2) }), seat: undefined } as unknown as History, g = start({ kind: 'house', need: 50 }), v = judge(h, g)
    expect([...marks(h, g, v)]).toEqual(['🟩', '🟩', '🟥', '🟥', '💀', '⬛', '⬛', '⬛', '⬛', '⬛'])
    const t = shareText(TITLE.child, '2026-12-24', { won: false, score: 50, marks: marks(h, g, v), line: resultLine(g, v) }, 3, 'https://x/?daily=2026-12-24')
    expect(t).toBe('worldseed, 24 December: A child on the throne\n🟩🟩🟥🟥💀⬛⬛⬛⬛⬛\nLost after 25 of 50 years. 3 days in a row.\nhttps://x/?daily=2026-12-24')
  })
})
