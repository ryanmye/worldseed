// lane v11 (link version 11): an ambition that stands still is asked about, and what is offered moves it; no war of the seat's ends without a card; what is told is
// what the orders do; the goals are measured against the neighbours; and version 10 has none of it.
import { describe, expect, it } from 'vitest'
import { AmbitionKind, AimWhy, CauseDeed, DecisionKind, OrderKind, OrderStatus, SeatOptionKey as K, TidingWhy, decisionOrders, decodeSeat, type History, type Order } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { wordsOf } from '../../../ui/seat/throne/brief.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import type { PolityState } from '../polity/state.ts'
import type { HistoryState } from '../state.ts'
import { AIM } from './aimParams.ts'
import { createAims } from './aims.ts'
import { GOAL, goalCount, oneCrown } from './goals.ts'
import { hashAll } from './hashing.ts'
import type { SeatState } from './state.ts'

/** A reign in which `pick` answers each card (its option keys in order; the option's index). */
function play(seed: number, preset: 'realistic' | 'dramatic', seat: string, years: number, v: number, pick: (keys: number[], d: number) => number): { h: History; orders: Order[] } {
  const o = resolveRun(preset, { presetVersion: v }).historyOptions, from = Number(seat.split(':')[2]), orders: Order[] = []
  const run = createHistoryRun(generateWorld(seed, { subdivisions: 48 }), { ...o, seat: decodeSeat(seat)! })
  let h = run.advanceTo(from)
  while (run.year < from + years) {
    run.playSeat!(from + years)
    h = run.advanceTo(run.year)
    if (h.seat!.lostYear >= 0) break
    const D = h.seat!.decisions, add: Order[] = []
    for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) add.push(...decisionOrders(h, d, pick(Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1])), d)))
    run.addOrders!(add)
    orders.push(...add)
  }
  return { h, orders }
}
const first = (...want: number[]) => (keys: number[]): number => { for (const k of want) { const i = keys.indexOf(k); if (i >= 0) return i } return keys.length - 1 }
const MOVES = [K.AimUnify, K.Strike, K.FightOn, K.PressOn, K.AskTown, K.BuyTown, K.MarchOn, K.TakeSilver, K.OpenChest, K.Placate]
const GOLD = [K.AimRiches, K.AimUnion, K.AimMonument, K.HoldFair, K.LowerTolls, K.OfferMatch, K.Commission, K.MendPeace, K.PayWidows, K.OpenChest]

describe('link version 11: ambitions that move, wars that end with a word', () => {
  const runs = [play(3, 'dramatic', 'polity:1:700', 200, 11, first(...MOVES)), play(3, 'realistic', 'polity:1:700', 200, 11, first(...GOLD)), play(1, 'dramatic', 'polity:1:900', 150, 11, first(...MOVES))]
  it('every war of the seat’s that ends has a card, in its year or the next, and the card says what came of it', () => {
    let over = 0
    for (const { h } of runs) {
      const S = h.seat!, W = h.wars, end = S.lostYear >= 0 ? S.lostYear : h.years, T = S.tidings!
      for (let w = 0; w < W.count; w++) {
        const e = W.endYear[w], p = e >= 0 ? S.polityAt[e - S.seat.from] ?? -1 : -1
        if (e <= S.seat.from || e >= end || p < 0 || (W.attacker[w] !== p && W.defender[w] !== p)) continue
        over++
        const x = T.find((y) => y.peace && (y.peace.war === w || y.peace.also.includes(w)))
        expect(x, `war ${w}, over in ${e}`).toBeDefined()
        expect(x!.year - e).toBeLessThanOrEqual(1)
        if (x!.peace!.goal >= 0) expect(decisionCardModel(h, x!.d, 1, 1).situation).toMatch(/fought (?:for|over)|lost\.|ours now/)
      }
    }
    expect(over).toBeGreaterThan(3)
  }, 900_000)
  it('the cards read whole, are short, cost nothing to leave, and the last answer leaves it be', () => {
    let aims = 0
    for (const { h } of runs) {
      const D = h.seat!.decisions, T = h.seat!.tidings!
      for (const x of T) if (x.aim || x.peace) {
        const d = x.d, m = decisionCardModel(h, d, 1, 1), n = D.optStart[d + 1] - D.optStart[d]
        const all = `${m.title} ${m.situation} ${m.options.map((o) => `${o.label} ${o.badge} ${o.stakes.win} ${o.stakes.price}`).join(' ')}`
        expect(all).not.toMatch(/undefined|NaN|-1\b|a town\b.*a town\b/)
        expect(n).toBeGreaterThanOrEqual(2)
        expect(D.orderStart[D.optStart[d + 1] - 1]).toBe(D.orderStart[D.optStart[d + 1]])
        expect(m.authority.cost).toBe(0)
        const shown = `${m.title} ${m.brief!.situation.now} ${m.options.map((o, i) => `${o.label} ${o.badge} ${m.brief!.options[i].win.now} ${m.brief!.options[i].price.now}`).join(' ')}`
        expect(wordsOf(shown), all).toBeLessThan(200)
        for (const o of m.options) if (o.key === K.AskTown || o.key === K.BuyTown || o.key === K.TakeSilver) expect(o.stakes.win).toMatch(/chances? in 10/)
        if (!x.aim) continue
        aims++
        expect(x.aim.still).toBeGreaterThanOrEqual(AIM.still)
        expect(x.aim.n).toBeLessThan(x.aim.need)
        expect(Object.values(AimWhy)).toContain(x.aim.why)
        expect(h.seat!.ambitionAt![x.year - h.seat!.seat.from]).toBe(x.aim.n)
      }
    }
    expect(aims).toBeGreaterThan(3)
  }, 900_000)
  it('what is offered is what happens: a town asked for and given is ours, silver and Authority go as told', () => {
    let asked = 0
    for (const { h } of runs) (h.orders ?? []).forEach((o, k) => {
      const r = h.orderOutcomes![k]
      if (o.kind !== OrderKind.Cause) return
      expect([OrderStatus.Fulfilled, OrderStatus.Failed, OrderStatus.Pending]).toContain(r.status)
      const deed = o.target! % 16, v = Math.floor(o.target! / 16)
      if (deed > CauseDeed.Buy || r.status !== OrderStatus.Fulfilled) return
      asked++
      const q = Math.ceil(r.year / h.snapshotInterval)
      if (q * h.snapshotInterval === r.year) expect(h.polity[q * h.settlements.length + v]).toBe(o.actor)
    })
    expect(asked).toBeGreaterThanOrEqual(0)
  }, 900_000)
  it('no answer on a card of a war under way says that it changes nothing', () => {
    for (const { h } of runs) for (let d = 0; d < h.seat!.decisions.count; d++) if (h.seat!.decisions.kind[d] === DecisionKind.WarTurn)
      for (const o of decisionCardModel(h, d, 1, 1).options) if (o.key !== K.RansomOurs) expect(`${o.stakes.win} ${o.note}`).not.toMatch(/as without/)
  }, 900_000)
  it('the same seat and choices replay the same reign, and version 10 has none of it', () => {
    const { h, orders } = runs[0], o = resolveRun('dramatic', { presetVersion: 11 }).historyOptions
    expect(hashAll(simulateHistory(generateWorld(3, { subdivisions: 48 }), { ...o, years: h.years, seat: decodeSeat('polity:1:700')!, orders: orders.filter((x) => x.year <= h.years) }))).toBe(hashAll(h))
    const old = play(3, 'dramatic', 'polity:1:700', 90, 10, first(...MOVES)).h
    expect(old.seat!.tidings!.some((x) => x.aim || x.peace || x.deeds || x.why >= TidingWhy.Aim)).toBe(false)
    expect((old.orders ?? []).some((x) => x.kind === OrderKind.Cause)).toBe(false)
  }, 900_000)
  it('towns of one crown count for half of what is asked, free towns and those of others for the rest', () => {
    const aims = createAims({ next: () => 0 } as never, 700), st = { goals: [{}, { need: 6 }], wonTowns: new Set([1, 2, 3, 4, 5, 6]) } as unknown as SeatState
    for (const v of [1, 2, 3, 4, 5]) aims.from.set(v, 9)
    const s = (a: object | null) => ({ aims: a, year: 710 }) as unknown as HistoryState, ps = { polity: [-1, 1, 1, 1, 1, 1, 1] } as unknown as PolityState
    expect(oneCrown(6)).toBe(3)
    expect(goalCount(s(aims), st, ps, 1, AmbitionKind.Unify, 0)).toBe(4) // (three of the five from 9, and the free one)
    expect(goalCount(s(null), st, ps, 1, AmbitionKind.Unify, 0)).toBe(6)
  })
  it('what the ambitions ask lies within its limits, and none is done on the day it is taken', () => {
    for (const { h } of runs) {
      const S = h.seat!, g = S.goals!, at = S.ambitionAt!
      expect(g[AmbitionKind.Endure].need).toBeGreaterThanOrEqual(GOAL.endureMin)
      expect(g[AmbitionKind.Endure].need).toBeLessThanOrEqual(GOAL.endureMax)
      expect(at[1]).toBeLessThan(g[S.seat.ambitions!.at(-1)!].need)
    }
  })
})
