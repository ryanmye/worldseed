// lane v10b (link version 10): every card of a war tells the same two chances, of all our wars together, and says which.
import { describe, expect, it } from 'vitest'
import { DecisionKind } from '../../../contract.ts'
import type { History, SeatOutlook } from '../../../contract.ts'
import { FoeRole } from '../../../sim/history/seat/foes.ts'
import { briefOf } from './brief.ts'
import { cameFor, standWords, strikeOdds, wayWords } from './outlook.ts'
import { warOptionWords } from './warWords.ts'

const names = ['Lepara', 'Vosk', 'Rise', 'Tusen', 'Gufal']
const base: SeatOutlook = { d: 0, year: 800, us: 0, foes: [1], target: 1, as: { win: 0.41, cost: 0.29 }, joined: null, friends: [], third: null, ways: [] }
const hist = (x: Partial<SeatOutlook>, foes: number[][] = [[1, FoeRole.Target, 0.5, 1]], more: object = {}): History => ({
  polities: names.map((name, i) => ({ name, capitals: [i], capitalYears: [0], foundedYear: 0, endedYear: -1 })), settlements: names.map((name) => ({ name })), people: [], wars: { count: 0, attacker: [], defender: [], startYear: [], endYear: [], ally: [] }, structures: [],
  seat: { outlooks: [{ ...base, ...x }], decisions: { count: 1, year: [800], kind: [DecisionKind.Opening], polity: [0], subject: [1], foeStart: [0, foes.length], foePolity: foes.map((f) => f[0]), foeRole: foes.map((f) => f[1]), foeStrength: foes.map((f) => f[2]), foeJoin: foes.map((f) => f[3]), foeCost: foes.map(() => 0.3), foeWin: foes.map(() => 0.4) } }, ...more,
}) as unknown as History
const of = (x: Partial<SeatOutlook>) => { const h = hist(x); return strikeOdds(h, h.seat!.outlooks![0]) }

describe('one reckoning on every card of a war', () => {
  it('a strike on a realm without friends: both chances', () => {
    expect(of({})).toBe('About 4 chances in 10 that we end with more towns than today, and 3 that we end with fewer.')
  })
  it('a strike on a realm with friends: the chance if they stay out, and if one comes; the loss after it', () => {
    expect(of({ joined: { win: 0.12, cost: 0.7 }, friends: [2] })).toBe('About 4 chances in 10 that we end with more towns than today; 1 in 10 if Rise comes. That we end with fewer: 3 in 10, or 7.')
    expect(of({ joined: { win: 0.12, cost: 0.31 }, friends: [2, 3] })).toBe('About 4 chances in 10 that we end with more towns than today; 1 in 10 if a friend of theirs comes. That we end with fewer: 3 in 10 either way.')
    expect(of({ joined: { win: 0.4, cost: 0.31 }, friends: [2] })).toMatch(/and 3 that we end with fewer, whether a friend of theirs comes or not\.$/)
  })
  it('the short card shows two chances and no more, the friend by name, and who else may use the moment', () => {
    const h = hist({ joined: { win: 0.12, cost: 0.7 }, friends: [2], third: { polity: 3, chance: 0.31, ally: true } }, [[1, FoeRole.Target, 0.5, 1], [2, FoeRole.Ally, 1.5, 0.4]])
    const t = warOptionWords(h, 0), now = briefOf(DecisionKind.Opening, 'S.', [{ win: 'War.', price: t, note: '' }]).options[0].price.now
    expect(t).toMatch(/That we end with fewer: 3 in 10, or 7\./)
    expect(now).toMatch(/Rise, its ally, 1\.5× our strength, may come\./)
    expect(now).toMatch(/About 4 chances in 10 that we end with more towns than today; 1 in 10 if Rise comes\./)
    expect(now).toMatch(/Tusen, our own ally, may use the moment: about 3 chances in 10 that it attacks us too\./)
    expect(now).not.toMatch(/fewer/)
  })
  it('a card about one enemy names the other wars it counts', () => {
    const h = hist({ target: -1, foes: [1, 2, 3] })
    expect(standWords(h, 0, 2)).toEqual({ win: 'The wars with Vosk and Tusen counted too, about 4 chances in 10 that we end with more towns than today.', cost: 'About 3 chances in 10 that we end with fewer.' })
    expect(standWords(hist({ target: -1 }), 0, 1).win).toBe('About 4 chances in 10 that we end with more towns than today.')
    expect(standWords({ seat: {} } as unknown as History, 0, 1)).toEqual({ win: '', cost: '' })
  })
  it('a friend of the realm we struck says why it comes', () => {
    const W = (of0: number) => ({ wars: { count: 2, attacker: [0, 1], defender: [2, 0], startYear: [799, 800], endYear: [-1, -1], ally: [-1, of0] } })
    expect(cameFor(hist({}, undefined, W(0)), 0)).toBe('It comes to the aid of Rise, on whom we made war in 799.')
    expect(cameFor(hist({}, undefined, W(-1)), 0)).toBe('')
  })
  it('an answer says what it changes of the whole war, and when it changes nothing', () => {
    const x = { ...base, ways: [{ option: 0, win: 0.52, cost: 0.29 }, { option: 1, win: 0.42, cost: 0.31 }, { option: 2, win: 0.3, cost: 0.9 }] }
    expect(wayWords(x, 0)).toBe(' In the end: more towns 5 in 10, not 4; fewer 3.')
    expect(wayWords(x, 1)).toBe(' In the end: more towns 4 in 10, fewer 3, as without.')
    expect(wayWords(x, 2)).toBe(' In the end: more towns 3 in 10, not 4; fewer 9, not 3.')
    expect(wayWords(x, 3)).toBe('')
    const now = briefOf(DecisionKind.WarTurn, 'S.', [{ win: `Toha, 27, bold: he has never led an army. The next battle: about 5 chances in 10 with him, 4 without.${wayWords(x, 0)}`, price: 'P.', note: '' }]).options[0].win.now
    const same = briefOf(DecisionKind.WarTurn, 'S.', [{ win: `Toha, 27, bold: he has never led an army. The year with him: about 5 chances in 10 that we take Gota next year, as now.${wayWords(x, 1)}`, price: 'P.', note: '' }]).options[0].win
    expect(same.now).toBe('Toha, 27, bold: he has never led an army. In the end: the same as without.')
    expect(same.all).toMatch(/more towns 4 in 10, fewer 3, as without/)
    expect(now).toBe('Toha, 27, bold: he has never led an army. In the end: more towns 5 in 10, not 4; fewer 3.')
  })
})
