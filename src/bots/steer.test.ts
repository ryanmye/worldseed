// lane Z1: the war steered (sim/history/seat/steer.ts), played through the real seat path: what a card about a war under way offers, that each
// order does what the card says, that the link replays, and that an older link never meets it.
import { debtAt } from '../ui/seat/throne/bind.ts'
import { describe, expect, it } from 'vitest'
import { runBot, type BotRun } from './headless.ts' // (first: the screens' modules import each other)
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { EventType, SeatOptionKey as K, TermsKind, decodeOrders, decodeSeat } from '../contract.ts'
import { hashAll } from '../sim/history/seat/hashing.ts'
import { STEER } from '../sim/history/seat/steerParams.ts'
import { steerCame } from '../ui/seat/throne/steer.ts'
import type { Persona } from './personas.ts'

/** Goes to war whenever it can, and answers a war's card by the first of `keys` it offers. */
const fighter = (keys: readonly number[]): Persona => ({
  id: 'aggressive', goal: 'test',
  choose(card) {
    const by = (ks: readonly number[]) => { for (const k of ks) { const o = card.options.find((x) => x.key === k); if (o) return o.option } return card.options[0].option }
    return { option: by(card.war ? keys : [K.AimUnify, K.Strike, K.MarchOn, K.FightOn]), why: '', blind: false, lever: true }
  },
})
const play = (keys: readonly number[], presetVersion = 7) => runBot({ seed: 42, seat: decodeSeat('polity:2:700')!, persona: fighter(keys), span: 180, historyOptions: { preset: 'realistic', presetVersion, language: true } })

describe('the war steered', () => {
  let A: BotRun, B: BotRun
  it('plays two reigns of 180 years, one steering its wars by arms and one by terms', async () => {
    A = await play([K.RansomOurs, K.HoldLine, K.ChangeCaptain, K.HireMen, K.SellTheirs, K.PressOn])
    B = await play([K.SeekTerms, K.PressOn])
  }, 900000)

  it('asks in the middle of a war, at most every few years, with the war in a table and one course that changes nothing', () => {
    const cards = A.cards.filter((c) => c.model.war), S = A.history.seat!.steers!, D = A.history.seat!.decisions
    expect(cards.length).toBeGreaterThan(0)
    expect(S.map((x) => x.d).slice(0, cards.length)).toEqual(cards.map((c) => c.model.d))
    for (const { model: m } of cards) {
      const x = S.find((y) => y.d === m.d)!
      expect(x.year - A.history.wars.startYear[x.war]).toBeGreaterThanOrEqual(STEER.first)
      // (merge v7: and what we owe, exactly when the war is fought on credit)
      expect(m.war!.rows.map((r) => r.label)).toEqual(['Have taken', 'Can field', 'Are worn', ...(debtAt(A.history, m.d) >= 0.5 ? ['Owe'] : [])])
      expect(m.options.filter((o) => o.court).length).toBe(1)
      expect(m.options.length).toBeLessThanOrEqual(4)
      for (const o of m.options) { expect(o.stakes.win).not.toBe(''); expect(o.stakes.price).not.toBe(''); expect(`${m.situation} ${o.label} ${o.note}`).not.toMatch(/undefined|NaN|−-/) }
      const prev = S.filter((y) => y.war === x.war && y.year < x.year).pop()
      if (prev) expect(x.year - prev.year).toBeGreaterThanOrEqual(STEER.gapHard)
      if (x.year < A.history.years) expect(x.key).toBe(D.optKey[D.optStart[x.d] + D.chosen[x.d]])
    }
  })
  it('the link replays to the same history', () => {
    const h = simulateHistory(generateWorld(42, { subdivisions: 48 }), { preset: 'realistic', presetVersion: 7, language: true, years: A.history.years, seat: decodeSeat(A.seatParam)!, orders: decodeOrders(A.o) })
    expect(hashAll(h)).toBe(hashAll(A.history))
  }, 900000)
  it('terms that are signed end the war that year, as told; a refusal ends nothing', () => {
    const h = B.history, S = h.seat!.steers!.filter((x) => x.key === K.SeekTerms && x.year < h.years)
    expect(S.length).toBeGreaterThan(0)
    for (const x of S) {
      expect(typeof x.done).toBe('boolean')
      const e = h.events.find((y) => y.type === EventType.TermsSigned && y.value === x.war)
      if (x.done) {
        expect(h.wars.endYear[x.war]).toBe(x.year + 1)
        expect(e?.extra).toBe(x.terms!.kind)
        if (x.terms!.kind === TermsKind.TheyCede || x.terms!.kind === TermsKind.WeCede) expect(h.events.some((y) => y.type === EventType.Conquered && y.year === x.year + 1 && y.settlement === x.terms!.town && y.value === x.war)).toBe(true)
      } else expect(e === undefined || e.year > x.year + 1).toBe(true)
      expect(steerCame(h, x.d, h.years)).not.toBe('')
    }
  })
  it('an older link has no such card', async () => {
    const C = await play([K.PressOn], 6), h = C.history
    expect(C.cards.some((c) => c.model.war)).toBe(false)
    expect(h.seat!.steers).toBeUndefined()
    expect(h.seat!.decisions.foeCost).toBeUndefined()
  }, 900000)
})
