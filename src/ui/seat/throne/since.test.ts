// Merge r6d: what the card tells at once of the time since the last one.
import { describe, expect, it } from 'vitest'
import { sinceOf } from './since.ts'
import type { CardModel } from '../cardModel.ts'

const card = (x: object): CardModel => ({ year: 763, title: 'A neighbour is weak: Vosk', situation: 'Vosk is weaker than we are.', warEnds: [], newsItems: [], newsRest: [], callbacks: [], hud: null, ...x }) as unknown as CardModel
const report = { year: 762, result: 'lost', title: 'The war with Vosk is lost (760–762)', text: 'Oru and Tem are lost to them. Hesk led our army: we won 1 of 4 battles. Some 40 died, both sides counted. It began when you chose to strike.', d: 1, war: 7 }
const texts = (xs: { title?: string; text: string }[]) => xs.map((x) => x.title ?? x.text)

describe('since the last card', () => {
  it('a war watched to its result folds to its headline, its report under More; one not watched keeps it', () => {
    const w = sinceOf(card({ warEnds: [report] }), { war: 7, year: 762, reign: -1 })
    expect(w.now).toEqual([{ kind: 'war', title: report.title, result: 'lost', text: '' }])
    expect(w.more.map((x) => x.text)).toEqual([report.text])
    for (const o of [null, { war: 3, year: 762, reign: -1 }]) expect(sinceOf(card({ warEnds: [report] }), o)).toMatchObject({ now: [{ text: report.text }], more: [] })
  })
  it('leaves out what the card, the scene or another line tells', () => {
    const m = card({
      title: 'Fallen in battle: King Mechil II', situation: 'King Mechil II fell in battle in the war with Vosk, aged 80. The crown passes to Queen Klutik, aged 54.',
      newsItems: [
        { year: 763, kind: 'reign', ruler: 4, text: '763: King Mechil II fell in battle, aged 80, after 63 years on the throne.' }, { year: 763, kind: 'succession', ruler: 5, text: '763: Queen Klutik (known as Mebok before the crown), daughter of Mechil, takes the throne by right, aged 54.' },
        { year: 760, kind: 'war', war: 7, text: '760: Vosk declares war on us.' }, { year: 761, kind: 'works', text: '761: the masons begin the work at Oru.' }],
      warEnds: [report],
    })
    const all = sinceOf(m, null)
    expect(texts([...all.now, ...all.more])).toEqual([report.title, '761: the masons begin the work at Oru.'])
  })
  it('at most four, the most important first, and nothing lost: the rest is under More', () => {
    const news = (kind: string, i: number) => ({ year: 750 + i, kind, text: `${750 + i}: ${kind} ${i}.` })
    const m = card({ newsItems: [news('works', 1), news('milestone', 2), news('loss', 3), news('war', 4), news('reign', 5)], callbacks: [{ d: 1, text: 'The regent kept the lands, and the child kept the seal.' }, { d: 2, text: 'Because you chose to wait in 750: they waited.' }] })
    const s = sinceOf(m, null)
    expect(s.now).toHaveLength(4)
    expect(s.now[0].text).toMatch(/^The regent/)
    expect(texts(s.now).slice(1)).toEqual(['755: reign 5.', '753: loss 3.', '754: war 4.'])
    expect(s.now.length + s.more.length).toBe(7)
  })
  it('a long situation leaves less room, but always one line', () => {
    const long = 'x'.repeat(260), m = card({ situation: 'y'.repeat(900), callbacks: [{ d: 1, text: long }, { d: 2, text: `Because ${long}` }] })
    expect(sinceOf(m, null)).toMatchObject({ now: [{ text: long }], more: [{ text: `Because ${long}` }] })
  })
})
