// lane Y3: the ordinary cards from link version 6 (choices6.ts), and their words (ui/seat/throne/bargain.ts, memory.ts, reaction.ts):
// a bot's reign, read card by card. The rules of older links are untouched (scripts/seat-replays.ts keeps their hashes).
import { beforeAll, describe, expect, it } from 'vitest'
import { DecisionKind, OrderKind, OrderStatus, SeatKind, SeatOptionKey } from '../../../contract.ts'
import { runBot, type BotRun } from '../../../bots/headless.ts'
import { personaOf } from '../../../bots/personas.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { reactionLine } from '../../../ui/seat/throne/reaction.ts'
import { ordersOfDecisions } from '../../../ui/seat/throne/callbacks.ts'
import { isStoryKind } from './stories/params.ts'
import { charterChance } from './bargainParams.ts'
import { simulateHistory, generateWorld } from '../../index.ts'
import { decodeOrders } from '../../../contract.ts'
import { hashAll } from './hashing.ts'

const K = SeatOptionKey
let run: BotRun
const opts = resolveRun('realistic', { presetVersion: 6 }).historyOptions
beforeAll(async () => {
  run = await runBot({ seed: 1234, seat: { kind: SeatKind.Polity, id: 0, from: 700 }, persona: personaOf('random').persona, span: 160, historyOptions: opts })
}, 900000)

describe('the ordinary cards of link version 6', () => {
  it('say what every option can win and what it costs', () => {
    const h = run.history, D = h.seat!.decisions
    let n = 0
    for (let d = 0; d < D.count; d++) {
      const k = D.kind[d]
      if (isStoryKind(k) || k === DecisionKind.Rival || k === DecisionKind.Ambition || (k === DecisionKind.Overlord && [1, 7].includes(D.info![d]))) continue
      const m = decisionCardModel(h, d, 1, 1)
      for (const o of m.options) {
        n++
        expect(o.stakes.win, `${m.title}: ${o.label}`).not.toBe('')
        expect(o.stakes.price, `${m.title}: ${o.label}`).not.toBe('')
        expect(o.note).not.toMatch(/undefined|NaN|null|Infinity/)
      }
      expect(m.situation).not.toMatch(/undefined|NaN|null/)
    }
    expect(n).toBeGreaterThan(20)
  })
  it('never offer walls at the capital after a rising, or a war chest for a war that is over', () => {
    const h = run.history, D = h.seat!.decisions, W = h.wars
    for (let d = 0; d < D.count; d++) for (let o = D.optStart[d]; o < D.optStart[d + 1]; o++) {
      if (D.kind[d] === DecisionKind.Revolt) expect(D.optKey[o]).not.toBe(K.Fortify)
      if (D.kind[d] === DecisionKind.WarChest) {
        let on = false
        for (let w = 0; w < W.count; w++) if ([W.attacker[w], W.defender[w]].includes(D.subject[d]) && [W.attacker[w], W.defender[w]].includes(D.polity[d]) && W.startYear[w] <= D.year[d] && (W.endYear[w] < 0 || W.endYear[w] >= D.year[d])) on = true
        expect(on).toBe(true)
      }
    }
  })
  it('have an alliance answered in the year it is asked', () => {
    const h = run.history, D = h.seat!.decisions
    for (const [d, ks] of ordersOfDecisions(h)) for (const k of ks) {
      if (h.orders![k].kind !== OrderKind.Ally || D.year[d] + 1 > h.years) continue
      const r = h.orderOutcomes![k]
      expect([OrderStatus.Fulfilled, OrderStatus.Failed]).toContain(r.status)
      expect(r.year).toBe(h.orders![k].year)
    }
  })
  it('answer a choice with one line, never empty', () => {
    const h = run.history, D = h.seat!.decisions
    for (let d = 0; d < D.count; d++) for (let o = 0; o < D.optStart[d + 1] - D.optStart[d]; o++) {
      const t = reactionLine(h, d, o)
      expect(t.length).toBeGreaterThan(12)
      expect(t).not.toMatch(/undefined|[{}]/)
    }
    expect(reactionLine(h, 0, 7)).not.toBe('')
  })
  it('replay from the link to the same history', () => {
    const h = simulateHistory(generateWorld(1234, { subdivisions: 48 }), { ...opts, years: run.history.years, seat: { kind: SeatKind.Polity, id: 0, from: 700 }, orders: decodeOrders(run.o) })
    expect(hashAll(h)).toBe(hashAll(run.history))
  }, 900000)
  it('give a free town more reason to sign the more it has to fear', () => {
    expect(charterChance(0)).toBeLessThan(charterChance(1))
    expect(charterChance(1)).toBeLessThan(0.7)
  })
})
