// lane Z1: the war steered (seat/steer.ts): what a card about a war under way offers, that each order does what the card says, and that an
// older link never meets it.
import { describe, expect, it } from 'vitest'
import { generateWorld } from '../../index.ts'
import { simulateHistory } from '../../index.ts'
import { DecisionKind, EventType, OrderKind, SeatOptionKey as K, TermsKind, decodeOrders, decodeSeat, encodeOrders } from '../../../contract.ts'
import type { History, Order } from '../../../contract.ts'
import { hashAll } from './hashing.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { steerCame } from '../../../ui/seat/throne/steer.ts'
import { STEER } from './steer.ts'

const world = generateWorld(42, { subdivisions: 48 })
const run = (years: number, orders: Order[], presetVersion = 7): History => simulateHistory(world, { preset: 'realistic', presetVersion, years, language: true, seat: decodeSeat('polity:2:700')!, orders })
/** Plays the seat with `pick` until `to`: the option index for each decision. */
function play(to: number, pick: (h: History, d: number) => number): { h: History; orders: Order[] } {
  let orders: Order[] = [], h = run(701, orders), d = 0
  for (;;) {
    const D = h.seat!.decisions
    if (d < D.count) {
      const o = pick(h, d), at = D.optStart[d] + o, y = D.year[d] + 1
      orders = [...orders, { year: y, kind: OrderKind.Choice, actor: h.seat!.peopleAt[D.year[d] - 700], target: d * 8 + o } as Order]
      for (let j = D.orderStart[at]; j < D.orderStart[at + 1]; j++) orders.push({ year: y, kind: D.orderKind[j], actor: D.orderActor[j], ...(D.orderTarget[j] >= 0 ? { target: D.orderTarget[j] } : {}) } as Order)
      d++
      if (d < D.count && D.year[d] < y) continue
    }
    if (h.years >= to) return { h, orders }
    let n = h.years
    do { n = Math.min(to, n + 12); h = run(n, orders) } while (h.seat!.decisions.count <= d && n < to)
    const D2 = h.seat!.decisions
    if (D2.count > d) h = run(D2.year[d], orders)
  }
}
const keyAt = (h: History, d: number, k: number) => { const D = h.seat!.decisions; for (let i = 0; i < D.optStart[d + 1] - D.optStart[d]; i++) if (D.optKey[D.optStart[d] + i] === k) return i; return -1 }
const war = (h: History, d: number) => { for (const k of [K.Strike, K.MarchOn, K.FightOn]) { const i = keyAt(h, d, k); if (i >= 0) return i } return 0 }

describe('the war steered', () => {
  const seen: number[] = []
  const A = play(800, (h, d) => { if (h.seat!.decisions.kind[d] !== DecisionKind.WarTurn) return war(h, d); seen.push(d); for (const k of [K.HireMen, K.HoldLine, K.ChangeCaptain, K.SeekTerms]) { const i = keyAt(h, d, k); if (i >= 0) return i } return 0 })

  it('asks in the middle of a war, at most every few years, with the war in a table and one course that changes nothing', () => {
    const S = A.h.seat!.steers!, D = A.h.seat!.decisions
    expect(seen.length).toBeGreaterThan(0)
    expect(S.map((x) => x.d)).toEqual(seen)
    for (const x of S) {
      const m = decisionCardModel(A.h, x.d, 1, 1)
      expect(A.h.wars.startYear[x.war]).toBeLessThanOrEqual(x.year - STEER.first)
      expect(m.war!.rows.length).toBe(3)
      expect(m.options.filter((o) => o.court).length).toBe(1)
      expect(m.options.length).toBeLessThanOrEqual(4)
      for (const o of m.options) { expect(o.stakes.win).not.toBe(''); expect(o.stakes.price).not.toBe(''); expect(`${o.label} ${o.note}`).not.toMatch(/undefined|NaN|−-/) }
      const prev = S.filter((y) => y.war === x.war && y.year < x.year).pop()
      if (prev) expect(x.year - prev.year).toBeGreaterThanOrEqual(STEER.gapHard)
      expect(x.key).toBe(D.optKey[D.optStart[x.d] + D.chosen[x.d]])
    }
  })
  it('the same link gives the same history', () => {
    expect(hashAll(run(800, decodeOrders(encodeOrders(A.orders))))).toBe(hashAll(A.h))
  })
  it('terms that are signed end the war that year, on the terms told; each order says whether it came off', () => {
    const B = play(800, (h, d) => { if (h.seat!.decisions.kind[d] !== DecisionKind.WarTurn) return war(h, d); const i = keyAt(h, d, K.SeekTerms); return i >= 0 ? i : 0 })
    const S = B.h.seat!.steers!.filter((x) => x.key === K.SeekTerms && x.year < 800)
    expect(S.length).toBeGreaterThan(0)
    for (const x of S) {
      expect(typeof x.done).toBe('boolean')
      const e = B.h.events.find((y) => y.type === EventType.TermsSigned && y.value === x.war)
      if (x.done) {
        expect(B.h.wars.endYear[x.war]).toBe(x.year + 1)
        expect(e?.extra).toBe(x.terms!.kind)
        if (x.terms!.kind === TermsKind.TheyCede || x.terms!.kind === TermsKind.WeCede) expect(B.h.events.some((y) => y.type === EventType.Conquered && y.year === x.year + 1 && y.settlement === x.terms!.town && y.value === x.war)).toBe(true)
      } else expect(e).toBeUndefined()
      expect(steerCame(B.h, x.d, 800)).not.toBe('')
    }
  })
  it('an older link has no such card', () => {
    const h = run(760, A.orders.filter((o) => o.year < 703), 6)
    expect(h.seat!.steers).toBeUndefined()
    expect(h.seat!.decisions.foeCost).toBeUndefined()
    expect(Array.from(h.seat!.decisions.kind)).not.toContain(DecisionKind.WarTurn)
  })
}, 900000)
