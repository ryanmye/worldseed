// lane Y3: the ordinary cards from link version 6 (choices6.ts), and their words (ui/seat/throne/bargain.ts, memory.ts, reaction.ts):
// a bot's reign, read card by card. The rules of older links are untouched (scripts/seat-replays.ts keeps their hashes).
import { beforeAll, describe, expect, it } from 'vitest'
import { DecisionKind, EventType, OrderKind, OrderStatus, SeatKind, SeatOptionKey } from '../../../contract.ts'
import { runBot, type BotRun } from '../../../bots/headless.ts'
import { personaOf } from '../../../bots/personas.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { reactionLine } from '../../../ui/seat/throne/reaction.ts'
import { ordersOfDecisions } from '../../../ui/seat/throne/callbacks.ts'
import { isStoryKind } from './stories/params.ts'
import { charterChance } from './bargainParams.ts'
import { simulateHistory, generateWorld } from '../../index.ts'
import { decodeOrders, decodeSeat } from '../../../contract.ts'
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

// a bot's reign (seed 2718 Realistic, the aggressive; recorded again at merge v6, whose rival plays the years before it otherwise: the same
// neighbour, the second war and the open capital, in 1485). In lane Y3's run (runs/y3 b3, 1493) it struck at Erteale for a village; before these rules the
// card said "about a third of our strength", "Risk: some", and the next year the capital fell and 43 towns with it
const REIGN = '1402:choice:5:0;1402:choice:5:10;1402:reprisal:6:35;1406:choice:5:16;1406:march:6:577;1412:choice:5:26;1412:levy:6;1414:choice:5:34;1414:purge:6;1421:choice:5:40;1421:war:6:12;1422:choice:5:49;1431:choice:5:56;1431:war:6:13;1431:choice:5:64;1431:marry:6:13;1432:choice:5:73;1435:choice:5:81;1435:fortify:197;1438:choice:5:90;1438:purge:6;1441:choice:5:97;1441:war:6:15;1450:choice:5:105;1454:choice:5:112;1454:march:6:116;1461:choice:5:121;1461:war:6:18;1465:choice:5:129;1465:reprisal:6:83;1466:choice:5:137;1466:seat:6:713;1470:choice:5:145;1471:choice:5:153;1471:levy:6;1472:choice:5:161;1472:purge:6;1472:choice:5:168;1472:fortify:214;1473:choice:5:177;1473:purge:6;1473:choice:5:186;1473:levy:6;1476:choice:5:192;1476:placate:6;1486:choice:5:200;1486:war:6:15'
describe('a war with the enemy at our own gate (link version 6)', () => {
  it('the card tells the danger to the capital, and its fall leaves the realm a crown', () => {
    const h = simulateHistory(generateWorld(2718, { subdivisions: 48 }), { ...opts, years: 1488, seat: decodeSeat('polity:6:1400')!, orders: decodeOrders(REIGN) })
    const D = h.seat!.decisions
    let d = -1
    for (let i = 0; i < D.count; i++) if (D.year[i] === 1485 && D.kind[i] === DecisionKind.Opening) d = i
    expect(d).toBeGreaterThanOrEqual(0)
    const strike = decisionCardModel(h, d, 1, 1).options.find((x) => x.key === K.Strike)!
    expect(strike.note).toMatch(/Erteale is weaker than we are, counting only the men we can spare from the war we are in/)
    expect(strike.note).toMatch(/next to .*, our capital, which has no walls: about 3 chances in 10 each year/)
    expect(strike.stakes.risk).toBe('grave')
    const us = D.polity[d], fallen = h.events.filter((e) => e.type === EventType.Conquered && e.year === 1486 && h.wars.defender[e.value] !== us && h.wars.attacker[e.value] === us)
    expect(fallen.length).toBeGreaterThan(1) // (the capital falls all the same)
    expect(h.seat!.lostYear).toBe(-1)
    // (no more people than the victor had: 6,146 of 11,211; without the rule more than that go)
    const S = h.settlements.length, q = Math.floor(1485 / h.snapshotInterval), foe = h.wars.defender[fallen[0].value]
    let had = 0
    for (let i = 0; i < S; i++) if (h.polity[q * S + i] === foe) had += h.population[q * S + i]
    expect(had).toBeGreaterThan(3000)
    expect(fallen.reduce((n, e) => n + h.population[q * S + e.settlement], 0)).toBeLessThan(1.05 * had)
  }, 900000)
})
