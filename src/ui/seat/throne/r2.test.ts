// Lane R2 (throne war levers and balance, from AI play-test #3): the Opening comes as a state lever every year past its cooldown
// and, with no weak neighbour, as a claim to press whose card says the risk; the succession is a smaller share of the cards; the
// regency, the disaster and the ally's call do not repeat their words in a reign; the masons say which ask is their last; and a
// bot run that strikes replays from its URL.
import { describe, expect, it } from 'vitest'
import { DecisionKind, EventType, OrderKind, SeatOptionKey, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { runBot } from '../../../bots/headless.ts'
import { personaOf } from '../../../bots/personas.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { hashAll } from '../../../sim/history/seat/hashing.ts'
import { claimAdvOf, claimInfo } from '../../../sim/history/seat/levers.ts'
import { decisionCardModel } from '../cardModel.ts'
import { allyCallWords, claimWords, disasterWords, regencyWords, variantOf } from './variants.ts'

/** A fake History with just the decisions variantOf reads. */
function fake(rows: { year: number; kind: number; info?: number }[], acceded: number[]): History {
  return {
    seat: { decisions: { count: rows.length, year: rows.map((r) => r.year), polity: rows.map(() => 0), kind: rows.map((r) => r.kind), info: rows.map((r) => r.info ?? -1) } },
    rulers: acceded.map((a, i) => ({ polity: 0, acceded: a, ended: i + 1 < acceded.length ? acceded[i + 1] : -1 })),
  } as unknown as History
}

describe('throne war levers and balance (lane R2)', () => {
  it('a claim keeps its border advantage in the info; the words say the risk', () => {
    for (const a of [0.45, 0.7, 0.95, 1.2]) expect(claimAdvOf(claimInfo(a))).toBeCloseTo(Math.min(0.99, a), 2)
    expect(claimAdvOf(1)).toBe(-1)
    expect(claimAdvOf(-1)).toBe(-1)
    expect(claimWords('Rise', 'Tidu', 0.5)).toMatch(/outnumbered about two to one.*might be lost/)
    expect(claimWords('Rise', 'Tidu', 0.7)).toMatch(/could be lost/)
    expect(claimWords('Rise', 'Tidu', 0.95)).toMatch(/not quickly/)
  })

  it('the regency, disaster and ally-call words do not repeat within a reign', () => {
    // three disasters and three regencies in one reign (from 700), then a new reign (from 760) starts the words over
    const h = fake([
      { year: 705, kind: DecisionKind.Disaster }, { year: 720, kind: DecisionKind.Disaster }, { year: 740, kind: DecisionKind.Disaster },
      { year: 706, kind: DecisionKind.Crisis, info: EventType.Regency }, { year: 726, kind: DecisionKind.Crisis, info: EventType.Regency },
      { year: 728, kind: DecisionKind.Crisis, info: EventType.SuccessionCrisis },
      { year: 770, kind: DecisionKind.Disaster },
    ], [700, 760])
    expect([0, 1, 2].map((d) => variantOf(h, d))).toEqual([0, 1, 2])
    expect(variantOf(h, 4, true)).toBe(1) // (the succession crisis between is another matter)
    expect(variantOf(h, 6)).toBe(0)
    const w = (f: (v: number) => string) => new Set([0, 1, 2].map(f)).size
    expect(w((v) => regencyWords(v, 'Tidu'))).toBe(3)
    expect(w((v) => disasterWords(v, 'a great flood', 'Frudau'))).toBe(3)
    expect(w((v) => allyCallWords(v, 'Rise', 'Tidu', 'Glakul'))).toBe(3)
    for (let v = 0; v < 3; v++) expect(allyCallWords(v, 'Rise', 'Tidu', 'Glakul')).toMatch(/Glakul/)
  })

  it('seed 61343, Tidu from 700, left to the court: Openings come (a claim says its risk), the succession is a smaller share, no verbatim repeats in a reign', () => {
    const seat = decodeSeat('polity:0:700')!
    const h: History = simulateHistory(generateWorld(61343, { subdivisions: 48 }), { ...resolveRun('realistic').historyOptions, years: 1000, seat })
    const D = h.seat!.decisions
    let open = 0, claims = 0, heir = 0
    const seen = new Map<string, number>() // situation -> reign start
    for (let d = 0; d < D.count; d++) {
      const m = decisionCardModel(h, d, 1, 1)
      if (D.kind[d] === DecisionKind.Opening) {
        open++
        expect(m.options.some((o) => o.key === SeatOptionKey.Strike)).toBe(true)
        if (claimAdvOf(D.info![d]) >= 0) {
          claims++
          // (lane W1: at even strength or better the title warns of its friends or of the thin border instead, seatFormat.ts)
          expect(m.title).toMatch(claimAdvOf(D.info![d]) < 0.985 ? /^A claim to press: / : /^A (claim to press|neighbour with strong friends|border left thin): /)
          expect(m.situation).toMatch(/border/)
          expect(m.situation).toMatch(claimAdvOf(D.info![d]) < 0.985 ? /lost|not quickly/ : /lost|not quickly|levies outmatch|the stronger/)
        }
      }
      if (D.kind[d] === DecisionKind.Heir) heir++
      if (D.kind[d] === DecisionKind.Disaster || D.kind[d] === DecisionKind.AllyCalls || (D.kind[d] === DecisionKind.Crisis && D.info![d] === EventType.Regency)) {
        const y = D.year[d]
        const reign = (h.rulers ?? []).filter((r) => r.polity === D.polity[d] && r.acceded <= y && (r.ended < 0 || r.ended >= y)).pop()?.acceded ?? -1
        expect(seen.get(m.situation), `${y}: "${m.situation}" again in the reign from ${reign}`).not.toBe(reign)
        seen.set(m.situation, reign)
      }
    }
    expect(open).toBeGreaterThanOrEqual(3)
    void claims
    expect(heir / D.count).toBeLessThanOrEqual(0.2)
  }, 900_000)

  it('an aggressive bot that strikes (seed 7, from 700): the card\'s war is declared the year the order is given; replays from its URL', async () => {
    const run = resolveRun('dramatic')
    const seat = decodeSeat('polity:0:700')!
    const r = await runBot({ seed: 7, seat, persona: personaOf('aggressive').persona, span: 300, historyOptions: run.historyOptions })
    const h = r.history
    const strikes = (h.orders ?? []).map((o, k) => ({ o, k })).filter(({ o, k }) => o.kind === OrderKind.War && k > 0 && h.orders![k - 1].kind === OrderKind.Choice && h.orders![k - 1].year === o.year)
    expect(strikes.length).toBeGreaterThan(0)
    // (a card's war, when it could be declared: a WarDeclared by the realm on the target that same year)
    expect(strikes.some(({ o }) => h.events.some((e) => e.type === EventType.WarDeclared && e.year === o.year && h.wars.attacker[e.value] === o.actor && h.wars.defender[e.value] === o.target))).toBe(true)
    const fresh = simulateHistory(generateWorld(7, { subdivisions: 48 }), { ...run.historyOptions, years: r.history.years, seat, orders: decodeOrders(r.o) })
    expect(hashAll(fresh)).toBe(hashAll(r.history))
    for (const c of r.cards) if (/masons at work on/.test(c.model.situation)) expect(c.model.situation).toMatch(/first ask|not their first|last ask/)
  }, 900_000)
})
