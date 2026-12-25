// lane v8a (link version 8) and v9a (link version 9): every war of the seat's that lasts over a year has a card while it runs, and no living seat is left without one for long.
import { describe, expect, it } from 'vitest'
import { DecisionKind, EventType, OrderKind, SeatOptionKey as K, TidingWhy, TroubleWhy, WarKind, decisionOrders, decodeSeat, type History, type Order } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { wordsOf } from '../../../ui/seat/throne/brief.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { runHistory } from '../index.ts'
import { hashAll } from './hashing.ts'
import { QUIET } from './quiet.ts'
import { BIND } from './bindParams.ts'
import { wonThisYear } from './goals.ts'
import { STEER, due, lostRunning, type SteerState } from './steer.ts'
import type { BattleState } from '../battles/state.ts'
import type { PolityState } from '../polity/state.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from './state.ts'

/** A reign that always takes option `pick(n)` of a card with n options. */
function play(seed: number, preset: 'realistic' | 'dramatic', seat: string, years: number, v: number, pick: (n: number, d: number) => number): { h: History; orders: Order[] } {
  const o = resolveRun(preset, { presetVersion: v }).historyOptions, from = Number(seat.split(':')[2]), orders: Order[] = []
  const run = createHistoryRun(generateWorld(seed, { subdivisions: 48 }), { ...o, seat: decodeSeat(seat)! })
  let h = run.advanceTo(from)
  while (run.year < from + years) {
    run.playSeat!(from + years)
    h = run.advanceTo(run.year)
    if (h.seat!.lostYear >= 0) break
    const D = h.seat!.decisions, add: Order[] = []
    for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) add.push(...decisionOrders(h, d, pick(D.optStart[d + 1] - D.optStart[d], d)))
    run.addOrders!(add)
    orders.push(...add)
  }
  return { h, orders }
}
const gaps = (h: History): number[] => { const S = h.seat!, y = [S.seat.from, ...S.decisions.year, S.lostYear >= 0 ? S.lostYear : h.years]; return y.slice(1).map((x, i) => x - y[i]) }

describe('link versions 8 and 9: long wars and quiet years', () => {
  const runs = [play(3, 'dramatic', 'polity:1:700', 200, 9, (n, d) => d % n), play(3, 'realistic', 'polity:1:700', 200, 9, (n) => n - 1)]
  it('a war of the seat’s over a year old has had a card of its own, or of the war it belongs to', () => {
    let long = 0
    for (const { h } of runs) {
      const S = h.seat!, W = h.wars, end = S.lostYear >= 0 ? S.lostYear : h.years
      for (let w = 0; w < W.count; w++) {
        const y = W.startYear[w], p = S.polityAt[y - S.seat.from] ?? -1, e = W.endYear[w] >= 0 ? W.endYear[w] : end
        if (y <= S.seat.from || p < 0 || (W.attacker[w] !== p && W.defender[w] !== p) || e - y <= 1 || S.polityAt[e - 1 - S.seat.from] !== p) continue
        long++
        const root = W.ally?.[w] ?? -1, kin = (x: number) => x === w || x === root || ((W.ally?.[x] ?? -1) >= 0 && (W.ally[x] === w || W.ally[x] === root))
        expect(S.steers!.some((x) => x.d >= 0 && kin(x.war) && x.year > y && x.year <= e), `war ${w} of ${y} to ${e} (${W.kind[w] === WarKind.CivilWar ? 'civil' : 'plain'})`).toBe(true)
      }
    }
    expect(long).toBeGreaterThan(2)
  }, 600_000)
  it('no more than eight years or so pass without a card, and what comes is true, short and has an answer that does something', () => {
    for (const { h } of runs) {
      expect(Math.max(...gaps(h))).toBeLessThanOrEqual(QUIET.any + 2)
      const D = h.seat!.decisions, T = h.seat!.tidings!
      expect(T.length).toBeGreaterThan(0)
      const same = new Set<string>()
      for (let d = 0; d < D.count; d++) if (D.kind[d] === DecisionKind.Tidings) {
        const x = T[D.info![d]], m = decisionCardModel(h, d, 1, 1)
        expect(x.d).toBe(d)
        expect(D.optStart[d + 1] - D.optStart[d]).toBeGreaterThanOrEqual(2)
        expect(D.orderStart[D.optStart[d + 1] - 1]).toBe(D.orderStart[D.optStart[d + 1]]) // (the last leaves it be)
        expect(`${m.title} ${m.situation} ${m.options.map((o) => `${o.label} ${o.stakes.win} ${o.stakes.price}`).join(' ')}`).not.toMatch(/undefined|NaN|-1\b/)
        const shown = m.brief!.situation.now + m.title + m.options.map((o, i) => `${o.label} ${m.brief!.options[i].win.now} ${m.brief!.options[i].price.now}`).join(' ')
        expect(wordsOf(shown), `${m.year} ${m.title}`).toBeLessThan(170)
        expect(same.has(m.title + m.situation), m.title).toBe(false)
        same.add(m.title + m.situation)
        // (lane v9a: leaving it costs nothing, and a realm in danger is offered nothing that makes it weaker)
        expect(m.authority.cost).toBe(0)
        const keys = m.options.map((o) => o.key)
        if (x.trouble !== TroubleWhy.None && x.trouble !== TroubleWhy.Neighbour) expect(m.brief!.situation.now, m.title).toMatch(/We are at war|a league against the crown|in debt already|quarrel at court|nearly empty|obey when it suits/)
        if (x.trouble !== TroubleWhy.None && x.trouble !== TroubleWhy.Neighbour) for (const k of [K.Strike, K.Commission, K.ArmLevies, K.OfferMatch, K.MoveCourt]) expect(keys, `${m.year} ${m.title}`).not.toContain(k)
        if (x.why === TidingWhy.Truce) expect(x.n).toBeGreaterThanOrEqual(x.year)
        if (x.why === TidingWhy.TheirWar) expect([...h.wars.startYear].some((y, w) => y === x.n && [h.wars.attacker[w], h.wars.defender[w]].includes(x.foe) && [h.wars.attacker[w], h.wars.defender[w]].includes(x.other))).toBe(true)
      }
    }
  }, 600_000)
  it('the same seat and choices replay the same reign, version 8 has no card of quiet years, and version 7 none of it', () => {
    const { h } = runs[0], orders = runs[0].orders.filter((x) => x.year <= h.years), o = resolveRun('dramatic', { presetVersion: 9 }).historyOptions
    expect(hashAll(simulateHistory(generateWorld(3, { subdivisions: 48 }), { ...o, years: h.years, seat: decodeSeat('polity:1:700')!, orders }))).toBe(hashAll(h))
    const old = play(3, 'dramatic', 'polity:1:700', 60, 7, (n) => n - 1).h
    expect(old.seat!.tidings).toBeUndefined()
    expect([...old.seat!.decisions.kind]).not.toContain(DecisionKind.Tidings)
    expect(old.seat!.steers!.every((x) => x.why < 10)).toBe(true)
    expect(orders.some((x) => x.kind === OrderKind.Choice)).toBe(true)
    const v8 = play(3, 'dramatic', 'polity:1:700', 60, 8, (n) => n - 1).h
    expect(v8.seat!.tidings).toBeUndefined()
    expect([...v8.seat!.decisions.kind]).not.toContain(DecisionKind.Tidings)
  }, 600_000)
  it('without an order to borrow no war runs the treasury into more than a year of revenue of debt', () => {
    // (the second reign orders nothing at all; interest unpaid is added to a debt in the next year, and the arrears of a peace are covered as they were)
    let years = 0
    for (const [i, preset] of (['dramatic', 'realistic'] as const).entries()) {
    const { h, orders } = runs[i], o = resolveRun(preset, { presetVersion: 9 }).historyOptions, asked = orders.filter((x) => x.kind === OrderKind.Borrow || x.kind === OrderKind.Purse).map((x) => x.year)
    let was = 0
    runHistory(generateWorld(3, { subdivisions: 48 }), { ...o, years: h.years, seat: decodeSeat('polity:1:700')!, orders }, (s) => {
      const p = s.seatHeld, f = s.fin
      if (p < 0 || f === null || p >= f.pcap) return
      const R0 = f.revOrd[p], debt = f.debt[p]
      if (s.pol!.pWars[p] > 0 && s.year > 700 && !asked.some((y) => s.year >= y && s.year - y <= 10)) { years++; expect(debt, `${s.year}`).toBeLessThanOrEqual(Math.max(was * 1.4, BIND.unasked * R0) + 1e-6) }
      was = debt
    })
    }
    expect(years).toBeGreaterThan(5)
  })
  it('the same field lost three times running is a turn; a field won between, or another place, begins the count again', () => {
    const ps = { wStart: [700] } as unknown as PolityState, field = (won: number[], at: number[]): BattleState => ({ bYear: won.map((_, i) => 701 + i), bWar: won.map(() => 0), bAtt: won.map(() => 1), bDef: won.map(() => 2), bTarget: at, bWinner: won.map((x) => (x ? 0 : 1)) }) as unknown as BattleState
    expect(lostRunning(ps, field([0, 0, 0], [5, 5, 5]), 0, 1, 700)).toEqual([STEER.again, 5])
    expect(lostRunning(ps, field([0, 1, 0], [5, 5, 5]), 0, 1, 700)).toEqual([1, 5])
    expect(lostRunning(ps, field([0, 0, 0], [4, 5, 5]), 0, 1, 700)).toEqual([2, 5])
    expect(lostRunning(ps, field([0, 0, 0], [5, 5, 5]), 0, 1, 702)[0]).toBe(1) // (since the last card)
    expect(lostRunning(ps, field([0, 0, 0], [5, 5, 5]), 0, 2, 700)[0]).toBe(0) // (they held the place)
  })
  it('a civil war that takes a good part of the realm is asked about in its first year, a small one after a year', () => {
    const T = { runs: [] } as unknown as SteerState, ps = (pop: number, kind: number): PolityState => ({ wStart: [720], wKind: [kind], wAtt: [2], wDef: [1], pPop: [0, 100, pop], og: null }) as unknown as PolityState
    const s = (year: number, rules = 8): HistoryState => ({ year, seatRules: rules }) as unknown as HistoryState
    expect(due(s(720), ps(50, WarKind.CivilWar), T, 0, 1)).toBe(true)
    expect(due(s(720), ps(10, WarKind.CivilWar), T, 0, 1)).toBe(false)
    expect(due(s(721), ps(10, WarKind.CivilWar), T, 0, 1)).toBe(true)
    expect(due(s(720), ps(50, WarKind.Conquest), T, 0, 1)).toBe(false)
    expect(due(s(730, 7), ps(50, WarKind.CivilWar), T, 0, 1)).toBe(false)
  })
  it('the realm’s own towns taken back count for no conquest; version 7 counts them as it did', () => {
    const at = (rules: number): number[] => {
      const st = { opts: { from: 700 }, wonTowns: new Set<number>(), homeTowns: new Set<number>(), quiet: rules >= 8 ? {} : null } as unknown as SeatState
      const s = { year: 710, seatRules: rules, events: [] as object[], orders: null, living: [1, 2, 3] }, ps = { polity: [-1, 1, 1, 2], wAtt: [1], wDef: [2] } as unknown as PolityState
      wonThisYear(s as unknown as HistoryState, st, ps, 1, 0)
      ps.polity[2] = 2 // (lost)
      s.year = 712; ps.polity[2] = 1; ps.polity[3] = 1 // (back, and one that never was ours)
      s.events.push({ type: EventType.Conquered, year: 712, settlement: 2, value: 0 }, { type: EventType.Conquered, year: 712, settlement: 3, value: 0 })
      wonThisYear(s as unknown as HistoryState, st, ps, 1, 0)
      return [...st.wonTowns]
    }
    expect(at(8)).toEqual([3])
    expect(at(7)).toEqual([2, 3])
  })
})
