// lane Y2: the ambition and the rival (link version 6): a session equals its replay; every card is well formed and worded; what is told is in
// the record; older links have neither; a card's war is declared or fails that year.
import { describe, expect, it } from 'vitest'
import { AmbitionKind, DecisionKind, OrderKind, OrderStatus, RivalAct, RivalEnd, RivalStage, SeatKind, SeatOptionKey, decisionOrders, decodeOrders } from '../../../contract.ts'
import type { History, Order, SeatOptions } from '../../../contract.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { rivalWho, rivalDeed, rivalEnding, rivalLine } from '../../../ui/seat/throne/rival.ts'
import { goalNow } from '../../../ui/seat/throne/ambition.ts'
import { hashAll } from './hashing.ts'

const FROM = 700, TO = 860
const seat: SeatOptions = { kind: SeatKind.Polity, id: 0, from: FROM }
const opts = (v: number) => ({ ...resolveRun('realistic', { presetVersion: v }).historyOptions, seat })

function session(seed: number, v: number, to: number, pick: (h: History, d: number, n: number) => number): { h: History; orders: Order[] } {
  const run = createHistoryRun(generateWorld(seed, { subdivisions: 48 }), opts(v))
  const orders: Order[] = []
  for (;;) {
    const y = run.playSeat!(to), h = run.advanceTo(y), D = h.seat!.decisions
    if (y >= to || h.seat!.lostYear >= 0) return { h, orders }
    for (let d = 0; d < D.count; d++) if (D.year[d] === y) { const o = decisionOrders(h, d, pick(h, d, D.optStart[d + 1] - D.optStart[d])); orders.push(...o); run.addOrders!(o) }
  }
}

describe('the ambition and the rival', () => {
  for (const seed of [1234, 61343]) it(`seed ${seed}: the first card asks for an ambition, a rival is named beside it, and the replay is the session`, () => {
    // (the last option of a Rival card refuses or waits; the others take the first)
    const { h, orders } = session(seed, 6, TO, (g, d, n) => (g.seat!.decisions.kind[d] === DecisionKind.Rival ? n - 1 : d % n))
    const S = h.seat!, D = S.decisions
    expect([D.year[0], D.kind[0]]).toEqual([FROM + 1, DecisionKind.Ambition])
    expect([D.year[1], D.kind[1]]).toEqual([FROM + 1, DecisionKind.Rival])
    expect(S.seat.ambitions?.length).toBeGreaterThan(0)
    expect(goalNow(h, h.years)!.need).toBeGreaterThan(1)
    expect(S.rivals!.length).toBeGreaterThan(0)
    for (let d = 0; d < D.count; d++) {
      const m = decisionCardModel(h, d, 1, 1)
      const text = [m.title, m.situation, m.rival, m.ambition, ...m.news, ...m.callbacks.map((x) => x.text), ...m.options.flatMap((o) => [o.label, o.note, o.goal])].join('\n')
      expect(text, m.title).not.toMatch(/undefined|NaN|null|\s{2,}[a-z]|\.\.|,,| ,| \./)
      if (D.kind[d] === DecisionKind.Rival) {
        expect(m.options.length).toBeGreaterThanOrEqual(2)
        expect(new Set(m.options.map((o) => o.label)).size).toBe(m.options.length)
        for (const o of m.options) expect(o.note.length, o.label).toBeGreaterThan(20)
      }
      if (D.year[d] > FROM + 1 && D.kind[d] !== DecisionKind.Ambition) expect(m.goal, m.title).not.toBeNull()
    }
    for (const x of S.rivals!) {
      for (const l of x.log) {
        expect(rivalDeed(h, x, l)).not.toBe('')
        if (l.act === RivalAct.War || l.act === RivalAct.OurWar) expect([h.wars.attacker[l.n], h.wars.defender[l.n]].sort()).toEqual([x.us, x.polity].sort())
      }
      if (x.end >= 0 && x.outcome !== RivalEnd.Swept) expect(rivalEnding(h, x)).not.toBe('')
      expect(rivalLine(h, x.start)).toContain('Your rival: ')
    }
    // a war chosen on a card came that year, or failed that year
    h.orders!.forEach((o, k) => { if (o.kind === OrderKind.War) expect(h.orderOutcomes![k].status === OrderStatus.Active ? 'open' : 'told').toBe('told') })
    const replay = simulateHistory(generateWorld(seed, { subdivisions: 48 }), { ...opts(6), years: h.years, orders })
    expect(hashAll(replay)).toBe(hashAll(h))
  }, 900000)

  it('an army at the border can be made ready for, each step told with what it does, and holding out ends the quarrel', () => {
    const PREP: readonly number[] = [SeatOptionKey.Fortify, SeatOptionKey.Levy, SeatOptionKey.SeekAlly]
    const { h } = session(1234, 6, 900, (g, d, n) => {
      const D = g.seat!.decisions, keys = Array.from(D.optKey.slice(D.optStart[d], D.optStart[d + 1]))
      const at = D.kind[d] === DecisionKind.Rival && keys.includes(SeatOptionKey.Endure) ? keys.findIndex((k) => PREP.includes(k)) : -1
      return at >= 0 ? at : n - 1
    })
    const S = h.seat!, cards = S.rivals!.flatMap((x) => x.cards)
    const armies = cards.filter((c) => c.stage === RivalStage.Muster && c.hold.length > 0)
    expect(armies.length).toBeGreaterThan(0)
    // (every army leaves room to make ready, and doing so never lowers the odds)
    for (const c of armies) for (const p of c.hold.slice(1, 4)) if (p >= 0) expect(p).toBeGreaterThanOrEqual(c.hold[0])
    expect(cards.some((c) => c.stage === RivalStage.Eve)).toBe(true)
    for (const x of S.rivals!) for (const l of x.log) if (l.act === RivalAct.War) {
      const m = x.log.filter((y) => y.act === RivalAct.Muster && y.year < l.year).pop()
      if (m) expect(l.year - m.year).toBeGreaterThanOrEqual(2)
    }
    const kept = S.rivals!.filter((x) => x.outcome === RivalEnd.Held && x.end >= 0)
    expect(kept.length).toBeGreaterThan(0)
    for (const x of kept) expect(rivalEnding(h, x)).toContain('went home without it')
  }, 900000)

  it('merge v6: towns the realm took before the seat do not count for Lord of the whole land (seed 7702, realm 4, from 900: six of eight in its first year)', () => {
    const s7: SeatOptions = { kind: SeatKind.Polity, id: 4, from: 900, ambitions: [AmbitionKind.Unify] }
    const h = simulateHistory(generateWorld(7702, { subdivisions: 48 }), { ...resolveRun('realistic', { presetVersion: 6 }).historyOptions, seat: { ...s7, ambitions: undefined }, years: 906, orders: decodeOrders('902:choice:1:0;902:choice:1:9;902:fortify:302') })
    expect(h.seat!.seat.ambitions?.[0]).toBe(AmbitionKind.Unify)
    expect(h.wars.count).toBeGreaterThan(0)
    expect(goalNow(h, 905)!.n).toBe(0)
  }, 900000)

  it('merge v6: a rival is called the same whenever a deed is told', () => {
    // (a session cut at every pause: the name of a deed's doer then, and at the end)
    const run = createHistoryRun(generateWorld(61343, { subdivisions: 48 }), { ...resolveRun('dramatic', { presetVersion: 6 }).historyOptions, seat }), said = new Map<string, string>()
    let h: History
    for (;;) {
      const y = run.playSeat!(860)
      h = run.advanceTo(y)
      const D = h.seat!.decisions
      h.seat!.rivals!.forEach((x, i) => x.log.forEach((l, j) => { const k = `${i}:${j}:${l.year}`, w = rivalWho(h, x, l.year).name; expect(said.get(k) ?? w, k).toBe(w); said.set(k, w) }))
      if (y >= 860 || h.seat!.lostYear >= 0) break
      for (let d = 0; d < D.count; d++) if (D.year[d] === y) run.addOrders!(decisionOrders(h, d, D.optStart[d + 1] - D.optStart[d] - 1))
    }
    expect(said.size).toBeGreaterThan(8)
  }, 900000)

  it('an older link has neither, and the same history before the seat', () => {
    const v5 = session(1234, 5, 740, (_h, _d, n) => n - 1).h
    expect(v5.seat!.goals).toBeUndefined()
    expect(v5.seat!.rivals).toBeUndefined()
    expect(Array.from(v5.seat!.decisions.kind).some((k) => k >= DecisionKind.Ambition)).toBe(false)
    const { seat: _s, ...bare } = opts(6)
    expect(hashAll(simulateHistory(generateWorld(1234, { subdivisions: 48 }), { ...bare, years: 720 }))).toBe(hashAll(simulateHistory(generateWorld(1234, { subdivisions: 48 }), { ...bare, presetVersion: 5, years: 720 })))
  }, 900000)
})
