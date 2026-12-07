// Lane N3b (throne balance r2): the share link keeps only the reign's own choices; every option key has a risk and plain
// words; the surfacing lane's keys move the odds as the orders they give; the looming Overlord card is honest; new arcs are
// well formed on a seated run.
import { describe, expect, it } from 'vitest'
import { DecisionKind, SeatKind, SeatOptionKey, decodeOrders, decodeSeat, encodeOrders } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts' // (the app's Dramatic link: lang=1)
import { OLD_POWER_START } from '../../onboardPolicy.ts'
import type { SeatOptions } from '../../../contract.ts'
import { OPTION_RISK } from '../../../sim/history/seat/params.ts'
import { OPTION_LABEL } from '../seatFormat.ts'
import { courtWords } from './stakes.ts'
import { shareLink } from './summary.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { ArcKind, ARC_LABEL, findArcs } from '../../story/arcs.ts'
import { AMBITIONS } from './ambition.ts'

describe('throne balance r2 (lane N3b)', () => {
  it('a reign\'s share link drops the choices made after the reign', () => {
    const o = encodeOrders([{ year: 801, kind: 10, actor: 0, target: 8 }, { year: 905, kind: 10, actor: 0, target: 16 }, { year: 951, kind: 10, actor: 0, target: 24 }])
    const u = new URL(shareLink(`https://x.test/?seed=7&seat=polity:1:800&o=${o}`, 920))
    expect(u.searchParams.get('year')).toBe('920')
    expect(decodeOrders(u.searchParams.get('o')!).map((x) => x.year)).toEqual([801, 905])
    const none = new URL(shareLink(`https://x.test/?seed=7&seat=polity:1:800&o=${encodeOrders([{ year: 951, kind: 10, actor: 0, target: 24 }])}`, 920))
    expect(none.searchParams.has('o')).toBe(false)
  })

  it('every option key has a button word and a risk; the looming card\'s keep paying is the gravest course', () => {
    for (const k of Object.values(SeatOptionKey) as number[]) {
      expect(OPTION_LABEL[k], `key ${k}`).toBeTruthy()
      expect(OPTION_RISK[k], `key ${k}`).toBeGreaterThanOrEqual(0)
    }
    expect(OPTION_RISK[SeatOptionKey.KeepPaying]).toBeGreaterThan(OPTION_RISK[SeatOptionKey.Defy])
    expect(OPTION_RISK[SeatOptionKey.DefyWithAlly]).toBeLessThan(OPTION_RISK[SeatOptionKey.Defy])
    expect(courtWords(SeatOptionKey.KeepPaying, DecisionKind.Overlord)).toMatch(/take the realm whole/)
    expect(courtWords(SeatOptionKey.FightOn, DecisionKind.Battle)).toMatch(/war goes on/)
  })

  it('the ambitions say what they need (Unify by war, Monument raised in the seat\'s time)', () => {
    expect(AMBITIONS.find((a) => a.label === 'Unify the land')!.goal).toMatch(/towns in wars it declares/)
    expect(AMBITIONS.find((a) => a.label === 'A great monument')!.goal).toMatch(/in your time/)
  })

  it('the old great power start is alive at its year, its first card is an Overlord card, and the absorption warning comes before the realm is taken whole (Dramatic)', () => {
    // (lane R5: with the battles-fiction terms in Dramatic the realm is a vassal whose overlord stands near and stronger at 1081
    // but not yet within the absorption test's margin, so the first card is lane R1's plain truthful Overlord card, info 4; the
    // looming card, info 1 (or R1's info 7), must still come before the bond's test takes it whole)
    const seat = decodeSeat(OLD_POWER_START.seat)!
    const h = simulateHistory(generateWorld(OLD_POWER_START.seed, { subdivisions: 48 }), { ...resolveRun('dramatic').historyOptions, years: seat.from + 35, seat })
    expect(h.seat!.polityAt[0]).toBe(seat.id)
    const D = h.seat!.decisions
    expect(D.count).toBeGreaterThan(0)
    expect(D.year[0]).toBeLessThanOrEqual(seat.from + 3)
    expect(D.kind[0]).toBe(DecisionKind.Overlord)
    expect([1, 4, 7]).toContain(D.info![0])
    const opts = (d: number) => Array.from({ length: D.optStart[d + 1] - D.optStart[d] }, (_, i) => D.optKey[D.optStart[d] + i])
    const warn = Array.from({ length: D.count }, (_, d) => d).filter((d) => D.kind[d] === DecisionKind.Overlord && (D.info![d] === 1 || D.info![d] === 7) && opts(d).includes(SeatOptionKey.KeepPaying))
    expect(warn.length).toBeGreaterThan(0)
    const lost = h.seat!.lostYear
    if (lost >= 0) expect(D.year[warn[0]]).toBeLessThan(lost)
  }, 600_000)

  it('the new arcs are well formed and labelled', () => {
    const w = generateWorld(42)
    const seat: SeatOptions = { kind: SeatKind.Polity, id: 0, from: 700 }
    const h = simulateHistory(w, { years: 1000, seat })
    const arcs = findArcs(h)
    expect(ARC_LABEL.length).toBe(Object.keys(ArcKind).length)
    const kinds = new Set(arcs.map((a) => a.kind))
    expect([ArcKind.Uncle, ArcKind.Regency, ArcKind.Rising].some((k) => kinds.has(k))).toBe(true)
    for (const a of arcs) {
      expect(a.events.length).toBe(a.phase.length)
      expect(a.phase[0]).toBe(0)
      for (let i = 1; i < a.events.length; i++) expect(h.events[a.events[i]].year).toBeGreaterThanOrEqual(h.events[a.events[0]].year - 0)
      if (a.complete) { expect(a.phase[a.phase.length - 1]).toBe(3); expect(a.end).toBeGreaterThanOrEqual(a.start) }
    }
  })
})
