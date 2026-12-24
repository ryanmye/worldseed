// lane W1: an ally called to a war under way (orders/allyCall.ts): seed 1 Dramatic, the throne of polity 0 from 700, war declared on
// it in 760; the card offers New Uhulaun. When it comes it is our ally and at war with the enemy the same year; when it does not,
// the order fails at once; before link version 4 the order stays a nudge.
import { describe, expect, it } from 'vitest'
import { BondKind, DecisionKind, OrderKind, OrderStatus, SeatOptionKey, decodeOrders, decodeSeat } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { callbacksAt } from '../../../ui/seat/throne/callbacks.ts'
import { createHistoryRun, generateWorld } from '../../index.ts'
import { SEAT } from '../seat/params.ts'

const O = '702:choice:0:0;702:war:0:1;703:choice:0:8;703:borrow:0;711:choice:0:16;711:placate:0;713:choice:0:25;721:choice:0:32;721:borrow:0;729:choice:0:42;729:placate:0;735:choice:0:48;735:placate:0;736:choice:0:57;736:war:0:7;741:choice:0:64;741:borrow:0;746:choice:0:72;746:war:0:1;747:choice:0:80;747:borrow:0;756:choice:0:88;756:march:0:163'

describe('an ally called to a war under way (lane W1)', () => {
  it('comes as an ally and into the war, or refuses at once', () => {
    const P = SEAT as unknown as { callBase: number; callMax: number }
    const saved = { ...P }
    const world = generateWorld(1, { subdivisions: 48 })
    try {
      for (const comes of [true, false]) {
        P.callBase = saved.callBase; P.callMax = saved.callMax
        const run = createHistoryRun(world, { ...resolveRun('dramatic').historyOptions, presetVersion: 4, seat: decodeSeat('polity:0:700:amb=1.0.2.3.4.5')!, orders: decodeOrders(O) })
        const h0 = run.advanceTo(760)
        const D = h0.seat!.decisions
        const d = Array.from({ length: D.count }, (_, i) => i).find((i) => D.year[i] === 760 && D.kind[i] === DecisionKind.WarOnUs)!
        const o = Array.from({ length: D.optStart[d + 1] - D.optStart[d] }, (_, i) => i).find((i) => D.optKey[D.optStart[d] + i] === SeatOptionKey.SeekAlly)!
        const ally = D.orderTarget[D.orderStart[D.optStart[d] + o]], foe = D.subject[d]
        // (the draw settled either way; the chance itself is the card's)
        P.callBase = comes ? 50 : saved.callBase; P.callMax = comes ? 1 : 1e-12
        run.addOrders([{ year: 761, kind: OrderKind.Choice, actor: 0, target: d * 8 + o }, { year: 761, kind: OrderKind.Ally, actor: 0, target: ally }])
        const h = run.advanceTo(762)
        const k = h.orders!.findIndex((x) => x.kind === OrderKind.Ally && x.year === 761)
        expect([h.orderOutcomes![k].status, h.orderOutcomes![k].year]).toEqual([comes ? OrderStatus.Fulfilled : OrderStatus.Failed, 761])
        const wars = Array.from({ length: h.wars.count }, (_, w) => w).filter((w) => h.wars.attacker[w] === ally && h.wars.defender[w] === foe && h.wars.startYear[w] === 761)
        expect(wars.length).toBe(comes ? 1 : 0)
        const B = h.bonds!
        expect(Array.from({ length: B.count }, (_, i) => i).some((i) => B.kind[i] === BondKind.Alliance && B.startYear[i] === 761 && [B.a[i], B.b[i]].includes(0) && [B.a[i], B.b[i]].includes(ally))).toBe(comes)
        expect(callbacksAt(h, 762, 760).map((c) => c.text).join(' ')).toMatch(comes ? /came as our ally, and marched on/ : /would not ally with us \(761\)/)
      }
    } finally { Object.assign(P, saved) }
  }, 900_000)
})
