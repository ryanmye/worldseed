// lane v8b: what AI play-test #8 found the throne's cards to hide or to contradict. The words only; no simulation runs here.
import { describe, expect, it } from 'vitest'
import { AmbitionKind, CoinWhy, DecisionKind, EventType, OrderKind, OrderStatus, ReignEnd, WarKind } from '../../../contract.ts'
import type { History, SeatBind } from '../../../contract.ts'
import { ACCOUNTS } from '../../../sim/history/polity/outlaw.ts'
import { told } from '../../../sim/history/seat/steerParams.ts'
import { TOLLS, borrowedAt, chestWhy, creditWords, spentWords, tollYear } from './bind.ts'
import { cut } from './brief.ts'
import { counted, goalTownWords, goalTowns, heldBefore } from './goalTowns.ts'
import { houseLost } from './houseLost.ts'
import { oddsNote } from './hudModel.ts'
import { fieldOf } from './steer.ts'

const bind = (x: Partial<SeatBind>): SeatBind => ({ authority: 80, moved: [], spent: [], chest: 4, owed: 0, due: -1, ...x }) as SeatBind

describe('the chest', () => {
  it('says that five years of tolls came in one, only in a year that brought them', () => {
    expect(TOLLS).toBe(ACCOUNTS)
    expect([1004, 1008, 1009, 1034].map(tollYear)).toEqual([1004, 1004, 1009, 1034])
    const z = bind({ spent: [[CoinWhy.Taxes, 5.6], [CoinWhy.Eaten, -1.7]] })
    expect(spentWords(z, 1033, 1034)).toBe('what the court left of five years’ tolls +3.9') // (lane words10: the figure is what stayed)
    expect(spentWords(z, 1020, 1034)).toMatch(/^taxes \+5\.6/)
    expect(chestWhy(z, 0, 1034)).toMatch(/last in 1034, next in 1039/)
  })
  it('warns of a war fought on credit where the chest does not carry two years of it', () => {
    expect(creditWords(bind({ chest: 6 }), true, 0)).toBe('')
    expect(creditWords(null, true, 0)).toBe('')
    const t = creditWords(bind({ chest: 0.8 }), true, 2.9)
    expect(t).toMatch(/the court borrows at interest, without asking: we owe 2\.9 years/)
    expect(cut(`Another year of dead, and of burnt fields, and of letters home to answer. ${t}`, 10).now).toContain('the court borrows')
    expect(borrowedAt(bind({ spent: [[CoinWhy.Credit, 2.8]] }))).toBe(2.8)
  })
  it('and from link version 8 says where the court stops without an order', () => {
    expect(creditWords(bind({ chest: 0.8 }), true, 0.4, true)).toBe('What the chest cannot pay, the court borrows at interest, without asking, up to a debt of 1 year of revenue: we owe 0.4 already.')
    expect(creditWords(bind({ chest: 0.1 }), true, 1.2, true)).toBe('Past 1 year of debt the court borrows no more for a war without your order: it is fought with what there is. We owe 1.2 years of revenue.')
  })
})

describe('the next battle', () => {
  it('is read back from the year the rules reckon', () => {
    for (const p of [0.1, 0.35, 0.6, 0.9]) {
      expect(fieldOf({ take: told(p), aim: 3, falls: 0 })).toBeCloseTo(p, 3)
      expect(fieldOf({ take: 0, aim: -1, falls: told(p) })).toBeCloseTo(1 - p, 3)
    }
    expect(fieldOf({ take: told(0.02), aim: 3, falls: 0 })).toBe(0.05) // (the reckoning's own floor)
  })
})

it('the odds give their cause in a clause', () => {
  expect(oddsNote('Why the odds fell (41% → 16%): mostly the crown’s debts.')).toBe('the crown’s debts')
  expect(oddsNote('Why the odds rose (46% → 55%), in spite of a child on the throne: mostly the succession we feared is behind us, and at 9 the new ruler may reign for decades, so the next is far off. Realms under a child have kept 50 quiet years as often as others.')).toBe('the succession we feared is behind us, and the ruler is 9')
  expect(oddsNote('')).toBe('')
})

describe('the goal’s towns', () => {
  // town 0 ours; 1 won in a war (1007), gone by itself (1012), back (1016); 2 by a march (1015)
  const count = Array.from({ length: 21 }, (_, i) => { const y = 1000 + i; return (y >= 1007 && y < 1012 ? 1 : 0) + (y >= 1016 ? 1 : 0) + (y >= 1015 ? 1 : 0) })
  const h = {
    years: 1020, snapshotInterval: 5, snapshotCount: 205, settlements: ['Ara', 'Tuho', 'Varo'].map((name, id) => ({ id, name })),
    polity: Int16Array.from([...Array.from({ length: 200 * 3 }, () => -1), 0, 5, -1, 0, 5, -1, 0, 0, -1, 0, -1, 0, 0, 0, 0]), // (snapshots 1000 to 1020: ours in 1010, gone in 1015, back in 1020)
    population: new Float32Array(205 * 3).fill(500),
    wars: { count: 1, attacker: [0], defender: [5], startYear: [1006], endYear: [1010], kind: [WarKind.Conquest] },
    events: [{ year: 1007, type: EventType.Conquered, settlement: 1, other: 0, value: 0 }],
    orders: [{ year: 1015, kind: OrderKind.March, actor: 0, target: 2 }], orderOutcomes: [{ status: OrderStatus.Fulfilled, year: 1015 }],
    seat: { seat: { from: 1000, ambitions: [AmbitionKind.Unify] }, goals: Object.assign([], { [AmbitionKind.Unify]: { need: 5 } }), ambitionAt: Int32Array.from(count), binds: null, decisions: { count: 1, year: [1002], kind: [DecisionKind.Ambition], chosen: [0], polity: [0], optStart: [0, 1], optKey: [0] } },
  } as unknown as History
  it('names the town that joined, left and came back', () => {
    expect(goalTowns(h, 0, 1002, 1020).map((x) => [x.year, x.how, ...x.towns])).toEqual([[1007, 'won', 1], [1012, 'left', 1], [1015, 'won', 2], [1016, 'back', 1]])
    const t = goalTownWords(h, 0, 1008, 1020, '').map((x) => x.text)
    expect(t[0]).toBe('Tuho left us in 1012 and governs itself: 0 of 5 towns.')
    expect(goalTownWords(h, 0, 1008, 1020, 'Tuho and Varo')).toEqual([])
  })
  it('of link version 8 are not the realm’s own, taken back', () => {
    // town 0, the realm's own, lost in 1011 and retaken in 1013; town 1 won in 1007
    const ev = [{ year: 1007, type: EventType.Conquered, settlement: 1, other: 0, value: 0 }, { year: 1011, type: EventType.Conquered, settlement: 0, other: 1, value: 0 }, { year: 1013, type: EventType.Conquered, settlement: 0, other: 0, value: 0 }]
    const v7 = { ...h, events: ev } as History, v8 = { ...v7, seat: { ...h.seat!, rules: 8 } } as unknown as History
    const came = [{ year: 1007, t: 1 }, { year: 1013, t: 0 }]
    expect(counted(v7, 0, 1002, came)).toHaveLength(2)
    expect(counted(v8, 0, 1002, came)).toEqual([{ year: 1007, t: 1 }])
    expect(counted(v8, 0, 1002, [...came, { year: 1016, t: 0, charter: true }])).toHaveLength(2)
    // (won in the year after the start: the snapshot that follows has it already, the one before does not)
    expect([1006, 1007, 1009].map((y) => heldBefore(v7, 0, 1, y))).toEqual([5, 0, 0])
  })
})

it('a throne that goes to another house is seen, one that stays in it is not', () => {
  const r = (id: number, dynasty: number, acceded: number, ended: number, predecessor: number) => ({ id, name: `R${id}`, regnal: 1, female: false, born: acceded - 30, acceded, ended, polity: 0, dynasty, how: 2, end: ReignEnd.Natural, predecessor, parent: -1 })
  const h = { rulers: [r(0, 1, 900, 930, -1), r(1, 1, 930, 960, 0), r(2, 2, 960, -1, 1)] } as unknown as History
  expect(houseLost(h, 0, 920, 950)).toBeNull()
  expect(houseLost(h, 0, 950, 970)?.year).toBe(960)
  expect(houseLost(h, 0, 960, 970)).toBeNull()
})
