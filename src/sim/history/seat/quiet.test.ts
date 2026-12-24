// lane v8a (link version 8): every war of the seat's that lasts over a year has a card while it runs, and no living seat is left without one for long.
import { describe, expect, it } from 'vitest'
import { DecisionKind, OrderKind, TidingWhy, WarKind, decisionOrders, decodeSeat, type History, type Order } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { wordsOf } from '../../../ui/seat/throne/brief.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { hashAll } from './hashing.ts'
import { QUIET } from './quiet.ts'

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

describe('link version 8: long wars and quiet years', () => {
  const runs = [play(3, 'dramatic', 'polity:1:700', 200, 8, (n, d) => d % n), play(3, 'realistic', 'polity:1:700', 200, 8, (n) => n - 1)]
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
        if (x.why === TidingWhy.Truce) expect(x.n).toBeGreaterThanOrEqual(x.year)
        if (x.why === TidingWhy.TheirWar) expect([...h.wars.startYear].some((y, w) => y === x.n && [h.wars.attacker[w], h.wars.defender[w]].includes(x.foe) && [h.wars.attacker[w], h.wars.defender[w]].includes(x.other))).toBe(true)
      }
    }
  }, 600_000)
  it('the same seat and choices replay the same reign, and version 7 has none of it', () => {
    const { h } = runs[0], orders = runs[0].orders.filter((x) => x.year <= h.years), o = resolveRun('dramatic', { presetVersion: 8 }).historyOptions
    expect(hashAll(simulateHistory(generateWorld(3, { subdivisions: 48 }), { ...o, years: h.years, seat: decodeSeat('polity:1:700')!, orders }))).toBe(hashAll(h))
    const old = play(3, 'dramatic', 'polity:1:700', 60, 7, (n) => n - 1).h
    expect(old.seat!.tidings).toBeUndefined()
    expect([...old.seat!.decisions.kind]).not.toContain(DecisionKind.Tidings)
    expect(old.seat!.steers!.every((x) => x.why < 10)).toBe(true)
    expect(orders.some((x) => x.kind === OrderKind.Choice)).toBe(true)
  }, 600_000)
})
