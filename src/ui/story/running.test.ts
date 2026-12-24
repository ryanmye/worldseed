// lane Y4: a followed realm's repeats of one kind: one told, the rest give way, and the one told says how many there were.
import { describe, expect, it } from 'vitest'
import { EventType, type History, type HistoryEvent } from '../../contract.ts'
import type { PolitiesData } from '../politiesData.ts'
import { givesWay, runKind, RunKind, runTold } from './running.ts'

const ev = (year: number, type: number, value: number, extra = 0) => ({ year, type, settlement: -1, other: -1, value, extra }) as unknown as HistoryEvent
const world = (events: HistoryEvent[], battles?: { a: number; d: number; menA: number; menD: number; w: number }[]) => ({
  events, settlements: [], rulers: [],
  battles: { count: battles?.length ?? 0, attacker: battles?.map((b) => b.a), defender: battles?.map((b) => b.d), menA: battles?.map((b) => b.menA), menD: battles?.map((b) => b.menD), winner: battles?.map((b) => b.w) },
}) as unknown as History
const pd = { names: ['Ormithing', 'Lirkati'] } as unknown as PolitiesData

describe('running stories', () => {
  it('of a run of defaults one is told in 150 years, of battles held the greatest', () => {
    const d = (year: number) => ({ year, kind: RunKind.Default, score: 1 })
    expect(Array.from(givesWay([d(1828), d(1904), d(1934), d(1994)]))).toEqual([0, 1, 1, 0])
    const b = (year: number, score: number) => ({ year, kind: RunKind.Held, score })
    expect(Array.from(givesWay([b(100, 1), b(140, 5), b(200, 2), b(400, 1)]))).toEqual([1, 0, 1, 0])
    expect(Array.from(givesWay([{ year: 1, kind: RunKind.None, score: 1 }, { year: 2, kind: RunKind.Seized, score: 1 }, { year: 3, kind: RunKind.Seized, score: 1 }]))).toEqual([0, 0, 0])
  })
  it('the one told counts them, the first of its kind says nothing', () => {
    const T = EventType, es = [ev(1904, T.CrownDefault, 0, 0.88), ev(1920, T.CrownDefault, 1, 1), ev(1934, T.CrownDefault, 0, 1), ev(1994, T.CrownDefault, 0, 0.9)]
    const h = world(es)
    expect(runTold(h, pd, 0, es[0])).toBe(null)
    expect(runTold(h, pd, 0, es[3])).toEqual({ title: 'Ormithing defaults again: the third time in 90 years', body: 'It failed its lenders in 1904 and 1934 too; now it writes off 90% of its debts.', whole: true })
  })
  it('a battle is one of the run only when the outnumbered defender held', () => {
    const T = EventType, es = [ev(1700, T.BattleFought, 0), ev(1720, T.BattleFought, 1), ev(1800, T.BattleFought, 2)]
    const h = world(es, [{ a: 0, d: 1, menA: 4000, menD: 1000, w: 1 }, { a: 0, d: 1, menA: 4000, menD: 1000, w: 0 }, { a: 0, d: 1, menA: 9000, menD: 1000, w: 1 }])
    expect(es.map((e) => runKind(h, 0, e))).toEqual([RunKind.Held, RunKind.None, RunKind.Held])
    expect(runTold(h, pd, 0, es[2])!.body).toBe('The second time in a century that a smaller force holds against Ormithing. ')
    expect(runTold(h, pd, 1, es[2])!.body).toBe('The second time in a century that Lirkati holds with the smaller force. ')
  })
})
