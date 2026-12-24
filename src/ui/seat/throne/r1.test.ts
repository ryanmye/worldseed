// Lane R1 (AI play-test #3, THRONE: "big losses without a card"): the play-test's own reign of Tidu (seed 61343, Dramatic, its
// URL's orders to 843) replayed: the bow to Rise (840), the throne seized by a kinsman (842), the province of Iakura seceding
// (845) and the absorption by Rise (850) each come as a card before or when they happen, and the cards say what is true.
import { describe, expect, it } from 'vitest'
import { DecisionKind, SeatOptionKey, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { lossCoverage } from '../../../bots/losses.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { OVERLORD_INFO, RISE_INFO, SEIZED, hiddenCool, hiddenUrgent } from '../../../sim/history/seat/hiddenDrama.ts'
import { decisionCardModel } from '../cardModel.ts'
import { realmNews } from './callbacks.ts'
import { bondNews } from './hiddenText.ts'

// the play-test's link (runs/llmpt3, card 25 at 842): seat=polity:0:700:amb=5.0.1.2.3.4&preset=dramatic&o=…
const TIDU_O = '702:choice:0:0;702:designate:0:689;706:choice:0:8;706:commission:0:16;712:choice:0:16;712:commission:0:16;716:choice:0:24;716:placate:0;717:choice:0:32;717:commission:0:16;721:choice:0:42;721:fortify:160;725:choice:0:48;725:designate:0:712;745:choice:0:56;745:designate:0:739;755:choice:0:71;755:placate:0;765:choice:0:72;765:designate:0:713;771:choice:0:80;771:placate:0;782:choice:0:88;782:placate:0;786:choice:0:96;786:designate:0:762;787:choice:0:104;787:placate:0;804:choice:0:114;804:seat:0:25;808:choice:0:120;808:designate:0:788;816:choice:0:129;816:fortify:25;821:choice:0:136;821:commission:0:25;828:choice:0:145;828:purge:0;828:choice:0:152;828:commission:0:25;832:choice:0:160;832:designate:0:807;834:choice:0:168;834:commission:0:25;836:choice:0:176;836:marry:0:2;839:choice:0:184;839:placate:0;843:choice:0:192'

describe('the throne\'s hidden drama (lane R1)', () => {
  it('the new variants come whatever the gap, and the absorption warning soon after the bow', () => {
    for (const i of [OVERLORD_INFO.BowedVassal, OVERLORD_INFO.BowedTribute, OVERLORD_INFO.Absorb, OVERLORD_INFO.Looming]) expect(hiddenUrgent(DecisionKind.Overlord, i)).toBe(true)
    expect(hiddenUrgent(DecisionKind.Revolt, RISE_INFO)).toBe(true)
    expect(hiddenUrgent(DecisionKind.Overlord, OVERLORD_INFO.VassalFar)).toBe(false)
    expect(hiddenCool(DecisionKind.Overlord, OVERLORD_INFO.BowedVassal)).toBe(0)
    expect(hiddenCool(DecisionKind.Overlord, OVERLORD_INFO.Absorb)).toBeLessThanOrEqual(5)
    expect(hiddenCool(DecisionKind.Revolt, RISE_INFO)).toBeLessThan(40)
    expect(hiddenCool(DecisionKind.Heir, -1)).toBe(-1)
  })

  it('Tidu 840-850 (play-test #3): the bow, the seizure, the provinces and the absorption each come as a card', () => {
    const seat = decodeSeat('polity:0:700:amb=5.0.1.2.3.4')!
    const h: History = simulateHistory(generateWorld(61343, { subdivisions: 48 }), { ...resolveRun('dramatic', { presetVersion: 5 }).historyOptions, years: 852, seat, orders: decodeOrders(TIDU_O) })
    const S = h.seat!, D = S.decisions
    expect(S.lostYear).toBe(850) // (the play-test's end: Tidu submits to Rise in 850)
    const at = (y: number, k: number, info?: (i: number) => boolean) => { for (let d = 0; d < D.count; d++) if (D.year[d] === y && D.kind[d] === k && (!info || info(D.info![d]))) return d; return -1 }
    const bow = at(840, DecisionKind.Overlord, (i) => i === OVERLORD_INFO.BowedVassal)
    const seized = at(842, DecisionKind.Crisis, (i) => i >= SEIZED)
    const rise = at(845, DecisionKind.Revolt, (i) => i === RISE_INFO)
    let warn = -1
    for (let d = 0; d < D.count; d++) if (D.year[d] >= 841 && D.year[d] < 850 && D.kind[d] === DecisionKind.Overlord && D.info![d] === OVERLORD_INFO.Absorb) warn = d
    expect([bow, seized, rise, warn].every((d) => d >= 0), `bow ${bow} seized ${seized} rise ${rise} warn ${warn}`).toBe(true)
    const card = (d: number) => decisionCardModel(h, d, 1, 1)
    const b = card(bow)
    expect(b.title).toBe('We bow to an overlord: Rise')
    expect(b.situation).toMatch(/vassal of Rise now/)
    expect(b.options.map((o) => o.key)).toContain(SeatOptionKey.Defy)
    const s = card(seized)
    expect(s.title).toMatch(/^The throne is seized: King Tidar III$/)
    expect(s.situation).toMatch(/King Tidar II died, aged 16, after 4 years, and King Tidar III, his uncle, seized the throne/)
    const r = card(rise)
    expect(r.title).toMatch(/^Provinces rise: /)
    expect(r.situation).toMatch(/it is the realm of Iakura now/)
    expect(r.options.some((o) => /^Strike at Iakura$/.test(o.label))).toBe(true)
    const w = card(warn)
    expect(w.title).toBe('To be taken whole: Rise')
    expect(w.options.find((o) => o.key === SeatOptionKey.KeepPaying)?.note).toMatch(/takes the realm whole/)
    // the news tells the bow (no card and no news line in the play-test)
    expect(realmNews(h, 0, 830, 845).map((x) => x.text)).toContain('840: Tidu bows to Rise: its vassal now.')
    // the bots' metric: every big loss of the span seen
    const cov = lossCoverage(h, Array.from({ length: D.count }, (_, d) => d))
    const late = cov.list.filter((x) => x.year >= 840)
    expect(late.map((x) => x.kind).sort()).toEqual(['absorb', 'breakaway', 'usurp', 'vassal'])
    expect(late.every((x) => x.seen), JSON.stringify(late)).toBe(true)
    // no card contradicts itself on the overlord's reach
    for (let d = 0; d < D.count; d++) { const t = card(d).situation; expect(/very gates/.test(t) && /overlord is far/.test(t), t).toBe(false) }
  }, 900000)

  it('the bond news: bowing, freedom, a tribute served', () => {
    const h = {
      bonds: { count: 3, kind: new Uint8Array([0, 1, 0]), a: new Int16Array([0, 0, 0]), b: new Int16Array([1, 1, 2]), startYear: new Int16Array([800, 840, 880]), endYear: new Int16Array([830, 870, -1]), end: new Uint8Array([1, 3, 0]), known: new Int16Array(0) },
      polities: [{ name: 'Tidu', qualifier: 0 }, { name: 'Rise', qualifier: 0, endedYear: -1 }, { name: 'Kel', qualifier: 0, endedYear: -1 }],
    } as unknown as History
    expect(bondNews(h, 0, 700, 900).map((x) => x.text)).toEqual([
      '800: Tidu bows to Rise: its vassal now.', '830: Tidu is free of Rise: the vassal’s share is paid no more.',
      '840: Tidu pays tribute to Rise, for 30 years.', '870: the tribute to Rise ends: its term is served.', '880: Tidu bows to Kel: its vassal now.',
    ])
  })
})
