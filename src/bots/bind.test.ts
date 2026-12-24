// lane Z2: what binds a crown (sim/history/seat/bind.ts), played through the real seat path: the lords' price, Authority that events move,
// orders that are not carried out, the reckoning's cards, a throne lost to a league only after a card has told of it; that the link replays,
// and that an older link never meets any of it.
import { describe, expect, it } from 'vitest'
import { runBot, type BotRun } from './headless.ts' // (first: the screens' modules import each other)
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { DecisionKind, OrderKind, OrderReason, ReckonWhy, SeatOptionKey as K, decodeOrders, decodeSeat } from '../contract.ts'
import { hashAll } from '../sim/history/seat/hashing.ts'
import { BIND, coupOf, coverOf, faceOf, keptOf, obeyOf, overLawOf, priceOfLords } from '../sim/history/seat/bindParams.ts'
import { briefOf, sentences } from '../ui/seat/throne/brief.ts'
import type { Persona } from './personas.ts'

const by = (keys: readonly number[]): Persona => ({
  id: 'aggressive', goal: 'test',
  choose(card) { for (const k of keys) { const o = card.options.find((x) => x.key === k); if (o) return { option: o.option, why: '', blind: false, lever: true } } return { option: card.options[0].option, why: '', blind: false, lever: true } },
})
const play = (seed: number, seat: string, keys: readonly number[], presetVersion = 7, span = 200) => runBot({ seed, seat: decodeSeat(seat)!, persona: by(keys), span, historyOptions: { preset: 'realistic', presetVersion, language: true } })

describe('the numbers', () => {
  it('the lords are dearer each time, to a fuller chest, and to a crown they do not fear; and each payment quiets fewer', () => {
    expect(priceOfLords(2, 100, 0)).toBe(BIND.price)
    expect(priceOfLords(2, 100, 1)).toBeGreaterThan(priceOfLords(2, 100, 0))
    expect(priceOfLords(7, 100, 0)).toBeGreaterThan(priceOfLords(2, 100, 0))
    expect(priceOfLords(4, 20, 1)).toBeGreaterThan(priceOfLords(4, 100, 1))
    expect(priceOfLords(8, 0, 9)).toBe(BIND.priceMax)
    expect(coverOf(1)).toBeGreaterThan(coverOf(0))
  })
  it('Authority: high it commands, low it does not', () => {
    expect(obeyOf(100)).toBe(1)
    expect(obeyOf(20)).toBeLessThan(0.7)
    expect(faceOf(90, false, false)).toBeGreaterThan(faceOf(40, false, false))
    expect(keptOf(80)).toBe(0)
    expect(keptOf(10)).toBeGreaterThan(0.1)
    expect(coupOf(95)).toBeLessThan(1)
    expect(overLawOf(95)).toBeLessThan(overLawOf(20))
  })
  it('the short card keeps the first sentence of the gain and of the price', () => {
    expect(sentences('About 7 chances in 10. It costs 1.5 years. “Go.” They went.')).toEqual(['About 7 chances in 10.', 'It costs 1.5 years.', '“Go.”', 'They went.'])
    const b = briefOf(DecisionKind.FreeTown, 'One. Two.', [{ win: 'We win a town and all that is in it, by the end of the summer. And more besides, for years.', price: 'A year. Half.', note: '' }])
    expect(b.options[0].win.more).toBe('And more besides, for years.')
    expect(b.options[0].price.now).toBe('A year. Half.')
    expect(b.more).toBe(true)
  })
})

describe('a crown that spends, and one that commands', () => {
  let A: BotRun, B: BotRun
  it('plays them', async () => {
    A = await play(1234, 'polity:0:700', [K.AimEndure, K.OpenChest, K.Placate, K.PayRival, K.TakeLoan, K.RepudiateDebts, K.NameHeir, K.Endure])
    B = await play(1234, 'polity:0:700', [K.AimUnify, K.ArmLevies, K.FaceDown, K.Refuse, K.Strike, K.MarchOn, K.Levy, K.GiveCustoms])
  }, 900000)

  it('there is a row for every decision, and the card tells it', () => {
    for (const r of [A, B]) {
      const S = r.history.seat!
      expect(S.binds!.length).toBe(S.decisions.count)
      for (const c of r.cards) { expect(c.model.chest).not.toBeNull(); expect(Math.round(100 * c.model.authority.value)).toBe(Math.round(S.binds![c.model.d].authority)) }
      expect(Math.min(...S.binds!.map((x) => x.authority))).toBeLessThan(85) // (events move it, though nothing was left to the court)
      expect(S.binds!.some((x) => x.moved.length > 0)).toBe(true)
    }
  })
  it('the lords are paid what the badge says', () => {
    const h = A.history, S = h.seat!, D = S.decisions
    let n = 0
    for (let d = 0; d < D.count; d++) {
      if (D.kind[d] !== DecisionKind.Crisis || D.optKey[D.optStart[d] + D.chosen[d]] !== K.Placate) continue
      const i = h.orders!.findIndex((o) => o.kind === OrderKind.Placate && o.year === D.year[d] + 1)
      if (h.orderOutcomes![i].reason === OrderReason.Refused) continue
      n++
      expect(h.orderOutcomes![i].product).toBeGreaterThan(0)
    }
    expect(n).toBeGreaterThan(0)
  })
  it('an order the lords must carry out can fail for want of Authority, and only then', () => {
    for (const r of [A, B]) r.history.orderOutcomes!.forEach((x, i) => {
      if (x.reason !== OrderReason.Disobeyed) return
      const D = r.history.seat!.decisions, o = r.history.orders![i]
      let d = -1
      for (let e = 0; e < D.count; e++) if (D.year[e] + 1 === o.year) d = Math.max(d, r.history.seat!.binds![e].obey < 1 ? e : -1)
      expect(d).toBeGreaterThanOrEqual(0)
    })
  })
  it('a reckoning comes, with a course that gives no order', () => {
    const cards = [...A.cards, ...B.cards].filter((c) => c.model.brief && (c.model.d >= 0)), seen = new Set<number>()
    for (const r of [A, B]) { const D = r.history.seat!.decisions; for (let d = 0; d < D.count; d++) if (D.kind[d] === DecisionKind.Reckoning) { seen.add(D.info![d]); let own = false; for (let o = D.optStart[d]; o < D.optStart[d + 1]; o++) if (D.orderStart[o] === D.orderStart[o + 1]) own = true; expect(own).toBe(true) } }
    expect(cards.length).toBeGreaterThan(20)
    expect(seen.has(ReckonWhy.Full) || seen.has(ReckonWhy.Empty)).toBe(true)
  })
  it('the links replay', () => {
    for (const r of [A, B]) {
      const h = simulateHistory(generateWorld(1234, { subdivisions: 48 }), { preset: 'realistic', presetVersion: 7, language: true, years: r.history.years, seat: decodeSeat(r.seatParam)!, orders: decodeOrders(r.o) })
      expect(hashAll(h)).toBe(hashAll(r.history))
    }
  }, 900000)
  it('an older link has none of it', async () => {
    const r = await play(1234, 'polity:0:700', [K.AimEndure, K.Placate, K.Endure], 6, 80)
    expect(r.history.seat!.binds).toBeUndefined()
    expect(r.cards.every((c) => c.model.chest === null)).toBe(true)
    expect([...r.history.seat!.decisions.kind].includes(DecisionKind.Reckoning)).toBe(false)
  }, 900000)
})
