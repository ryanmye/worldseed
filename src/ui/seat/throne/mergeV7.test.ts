// Merge v7: what the AI play-test found on the thrones of link version 7 (short cards, prices, the chest and its debts, the first line since the last card).
import { describe, expect, it } from 'vitest'
import { SeatOptionKey as K, TermsKind as Tk } from '../../../contract.ts'
import type { SeatBind } from '../../../contract.ts'
import { steerCourt } from '../../../sim/history/seat/steer.ts'
import type { HistoryState } from '../../../sim/history/state.ts'
import type { CardModel } from '../cardModel.ts'
import { chestShort, chestWhy } from './bind.ts'
import { cut } from './brief.ts'
import { sinceOf } from './since.ts'

describe('the short card', () => {
  it('keeps the sentence that tells what an answer does to Authority', () => {
    const t = 'The quarrel ends today. Moloshemur is lost to us, and it is theirs for good; our own lords will call it weakness (Authority −12). They will remember it for a generation, and so will the people who lived there and were not asked.'
    const c = cut(t, 22, true)
    expect(c.now).toMatch(/^The quarrel ends today\..*Authority −12/)
    expect(c.more).toMatch(/^They will remember/)
    expect(cut('One. Two words here. Three more words here.', 3).now).toBe('One.')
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
