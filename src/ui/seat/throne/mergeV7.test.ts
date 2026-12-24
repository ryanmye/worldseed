// Merge v7: what the AI play-test found on the thrones of link version 7 (short cards, prices, the chest and its debts, the first line since the last card).
import { describe, expect, it } from 'vitest'
import { DecisionKind, SeatOptionKey as K, TermsKind as Tk, decodeSeat } from '../../../contract.ts'
import { CoinWhy } from '../../../contract.ts'
import type { SeatBind } from '../../../contract.ts'
import { steerCourt } from '../../../sim/history/seat/steer.ts'
import type { HistoryState } from '../../../sim/history/state.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { decisionCardModel } from '../cardModel.ts'
import type { CardModel } from '../cardModel.ts'
import { chestShort, chestWhy, spentWords, warCostBadge } from './bind.ts'
import { cut } from './brief.ts'
import { sinceOf } from './since.ts'
import { dangerWords } from './warWords.ts'

describe('the short card', () => {
  it('keeps the sentence that tells what an answer does to Authority', () => {
    const t = 'The quarrel ends today. Moloshemur is lost to us, and it is theirs for good; our own lords will call it weakness (Authority −12). They will remember it for a generation, and so will the people who lived there and were not asked.'
    const c = cut(t, 22, true)
    expect(c.now).toMatch(/^The quarrel ends today\..*Authority −12/)
    expect(c.more).toMatch(/^They will remember/)
    expect(cut('One. Two words here. Three more words here.', 3).now).toBe('One.')
    expect(cut('Ollos is weak. They are few, and know it well enough by now. Their towns stand next to our capital: if it falls, it could be the end of the realm.', 10).now).toMatch(/^Ollos is weak\. Their towns/)
  })
})

describe('the danger to our own capital', () => {
  it('is a word, not a number', () => {
    expect([0.1, 0.3, 0.6, 0.9].map(dangerWords)).toEqual(['some danger', 'a real danger', 'a great danger', 'every danger'])
  })
})

describe('the chest meter', () => {
  const z = { chest: 2.8, owed: 0, due: -1, authority: 60 } as unknown as SeatBind
  it('says what is owed beside what is held', () => {
    expect(chestShort(z)).toBe('2.8 yr')
    expect(chestShort(z, 4)).toBe('2.8 yr, owes 4.0')
    expect(chestShort({ ...z, owed: 2.75, chest: 0 }, 1)).toBe('empty, owes 3.8')
    expect(chestWhy(z, 4)).toMatch(/4 years of revenue, and ask interest/)
    expect(chestWhy(z)).not.toMatch(/interest/)
  })
})

describe('what moved the chest', () => {
  it('is told by cause, the greatest first, and the small left out', () => {
    const z = { spent: [[CoinWhy.Interest, -0.4], [CoinWhy.War, -2.1], [CoinWhy.Taxes, 0.1], [CoinWhy.Loan, 2]] } as unknown as SeatBind
    expect(spentWords(z)).toBe('war −2.1, the lenders’ loan +2.0, interest −0.4')
    expect(warCostBadge(true)).toBe('−¾ yr a year')
    expect(warCostBadge(false)).toBe('−½ yr a year')
  })
})

describe('since the last card', () => {
  const card = (x: object): CardModel => ({ year: 714, title: 'A card', situation: 'A thing happened.', warEnds: [], newsItems: [], newsRest: [], callbacks: [], hud: null, options: [], ...x }) as unknown as CardModel
  it('tells first what came of a gamble just taken', () => {
    const news = [{ year: 713, kind: 'reign', text: '713: King Oru died.' }, { year: 713, kind: 'loss', text: '713: Hesk broke away.' }]
    const c = (gamble: boolean) => card({ newsItems: news, callbacks: [{ d: 1, text: 'Because you chose to arrest Suhel in 710: Suhel was taken.', ...(gamble ? { gamble } : {}) }] })
    expect(sinceOf(c(true), null).now[0].text).toMatch(/^Because/)
    expect(sinceOf(c(false), null).now[0].text).toMatch(/^713: King/)
  })
})

describe('the court, left the war', () => {
  const opts = [{ key: K.SeekTerms, orders: [] }, { key: K.PressOn, orders: [] }]
  const left = (peril: number, chance: number, kind: number) => opts[steerCourt({ steer: { ask: { peril, gate: 0, terms: { kind, chance } } } } as unknown as HistoryState, opts)].key
  it('gives a town up for a likely peace only when the next is as good as lost, and never bows', () => {
    expect(left(0.8, 0.8, Tk.WeCede)).toBe(K.SeekTerms)
    expect(left(0.3, 0.8, Tk.WeCede)).toBe(K.PressOn)
    expect(left(0.8, 0.3, Tk.WeCede)).toBe(K.PressOn)
    expect(left(0.8, 0.8, Tk.WeBow)).toBe(K.PressOn)
  })
})

describe('a seated run of link version 7 (seed 3, dramatic)', () => {
  const o = resolveRun('dramatic', { presetVersion: 7 }).historyOptions
  const h = simulateHistory(generateWorld(3, { subdivisions: 48 }), { ...o, years: 860, seat: decodeSeat('polity:1:700')! })
  const B = h.seat!.binds!, D = h.seat!.decisions
  it('the causes add up to what the chest did between two cards', () => {
    let seen = 0
    for (let d = 1; d < D.count; d++) {
      if (D.year[d] === D.year[d - 1]) continue
      const sum = B[d].spent.reduce((n, [, x]) => n + x, 0)
      expect(Math.abs(sum - (B[d].chest - B[d - 1].chest)), `card ${d}, ${D.year[d]}`).toBeLessThan(0.45 + 0.35 * Math.abs(B[d].chest)) // (years of a revenue that moves between the cards; the sums are rounded)
      if (B[d].spent.length) seen++
    }
    expect(seen).toBeGreaterThan(5)
  })
  it('says the chances of a war declared on us, and greys what the chest cannot pay for', () => {
    for (let d = 0; d < D.count; d++) {
      const m = decisionCardModel(h, d, 1, 1)
      if (D.kind[d] === DecisionKind.WarOnUs && B[d]) expect(m.options.find((x) => x.key === K.FightOn)!.stakes.price).toMatch(/^About \d chances? in 10 that we lose more towns than we win/)
      if (D.kind[d] === DecisionKind.Rival && B[d].chest < 0.5) expect(m.options.some((x) => x.key === K.Fortify)).toBe(false)
      expect(m.chest).not.toBeNull()
      expect(m.options.length).toBeGreaterThan(0)
    }
  })
})
