// lane words10: what AI play-test #11 found the cards to say wrong, or to leave unsaid. The words only; no simulation runs here.
import { describe, expect, it } from 'vitest'
import { AllyStays, BondKind, DecisionKind, WarCause as C } from '../../../contract.ts'
import type { History, SeatWarWhy } from '../../../contract.ts'
import { hashValue } from '../../../historyCache.ts'
import { FoeRole } from '../../../sim/history/seat/foes.ts'
import { UNHASHED, hashAll } from '../../../sim/history/seat/hashing.ts'
import { roundMen } from '../../battleFormat.ts'
import { briefOf } from './brief.ts'
import { standWords } from './outlook.ts'
import { cameShortly, shortly } from './short.ts'
import { friendsWords, strengthWords, warOptionWords } from './warWords.ts'
import { allyWords, holdReason, marchReason, reasonWords } from './warReasons.ts'

const names = ['Kefain', 'Menge', 'Chefain', 'Yulusele']
const cause = (c: number, weight: number, at = 1, foe = 1) => ({ cause: c as SeatWarWhy['causes'][number]['cause'], weight, at, foe })
const hist = (why: Partial<SeatWarWhy>, more: object = {}, kind: number = DecisionKind.WarOnUs): History => ({
  polities: names.map((name, i) => ({ name, capitals: [i], capitalYears: [0], foundedYear: 0, endedYear: -1 })), settlements: names.map((name) => ({ name: `${name}ton` })), structures: [], people: [],
  wars: { count: 0, attacker: [], defender: [], startYear: [], endYear: [], ally: [] },
  bonds: { count: 2, kind: [BondKind.Alliance, BondKind.Alliance], a: [0, 3], b: [1, 0], startYear: [906, 969], endYear: [-1, -1], end: [0, 0] },
  seat: { warWhys: [{ d: 0, year: 988, foe: 1, causes: [], spies: 0, ...why }], outlooks: [{ d: 0, year: 988, us: 0, foes: [2], target: 2, as: { win: 0.71, cost: 0.12 }, joined: null, friends: [], third: null, ways: [] }],
    decisions: { count: 1, year: [988], kind: [kind], polity: [0], subject: [1], foeStart: [0, 2], foePolity: [2, 1], foeRole: [FoeRole.Target, FoeRole.Overlord], foeStrength: [0.3, 4.4], foeJoin: [1, 0.3], foeCost: [0.12, -1], foeWin: [0.71, -1] } }, ...more,
}) as unknown as History

describe('why a chance is what it is', () => {
  it('says first where our spies and the odds part on the enemy’s numbers', () => {
    // (B-950: "They are weaker than we are" beside 9 chances in 10 to end with fewer towns)
    const h = hist({ spies: -1, causes: [cause(C.OurRoad, -0.198), cause(C.TheirRoad, -0.123, 0), cause(C.Strength, -0.097)] })
    expect(reasonWords(h, 0, false, 0.8)).toBe('Against us: they are more than our spies think, and the border is nearer to them than to us.')
    expect(reasonWords(hist({ spies: 1, causes: [cause(C.OurRoad, 1), cause(C.Strength, 0.03)] }), 0, true, 2.1)).toBe('For us: they are fewer than our spies think, and Mengeton is far from their army.')
  })
  it('tells both sides, the heavier first, and one town once', () => {
    const h = hist({ causes: [cause(C.Strength, 1.5), cause(C.OurRoad, -0.27), cause(C.TheirGround, -0.25)] })
    expect(reasonWords(h, 0, true, 0.5)).toBe('For us: our greater strength. Against us: Mengeton is far from us, on strong ground.')
    expect(reasonWords(hist({ causes: [cause(C.OtherWars, -0.6, -1, 2), cause(C.Strength, -0.4, 1, 2), cause(C.TheirWalls, -0.3)] }), 0, false, 1)).toBe('Against us: our war with Chefain, and the walls of Mengeton.')
    expect(reasonWords(hist({ causes: [] }), 0, true, 1)).toBe('')
    expect(reasonWords({ seat: {} } as unknown as History, 0, true, 1)).toBe('')
  })
  it('of a march, and of the town the rival wants', () => {
    expect(marchReason(hist({ march: [cause(C.TheirWalls, -0.3), cause(C.OurWear, -0.02)] }), 0)).toBe('Against us: the walls of Mengeton.')
    expect(holdReason(hist({ hold: [cause(C.OurWalls, 0.2), cause(C.TheirRoad, -0.1)] }), 0, true)).toBe('For us: the walls of Mengeton. Against us: it is nearer to them than to us.')
  })
  it('stands at first sight on the short card', () => {
    const now = briefOf(DecisionKind.WarOnUs, 'S.', [{ win: 'W.', price: 'About 9 chances in 10 that we end with fewer. Against us: they are more than our spies think. They are weaker than we are. Towns can fall every year it lasts, and the realm wears thin.', note: '' }]).options[0].price.now
    expect(now).toBe('About 9 chances in 10 that we end with fewer. Against us: they are more than our spies think.')
  })
})

it('a war that has won towns counts from now, and says so', () => {
  const h = hist({}, {}, DecisionKind.WarTurn), x = standWords(h, 0, 2, 'Ligos and Dultosni')
  expect(x).toEqual({ win: 'Ligos and Dultosni won so far. From here, about 7 chances in 10 that we end with more towns still.', cost: 'About 1 chance in 10 that we end with fewer than now.' })
  const now = briefOf(DecisionKind.WarTurn, 'S.', [{ win: `No terms, no silver: what we hold at the end is ours. ${x.win}`, price: x.cost, note: '' }]).options[0]
  expect(now.win.now).toBe('Ligos and Dultosni won so far. From here, about 7 chances in 10 that we end with more towns.')
})

describe('our own oaths', () => {
  it('a friend of the target who is sworn to us is named so, at first sight too', () => {
    const h = hist({}, {}, DecisionKind.Opening)
    expect(friendsWords(h, 0)).toBe('Menge, its overlord and our sworn ally since 906, 4.4× our strength, may come to its aid.')
    expect(briefOf(DecisionKind.Opening, 'S.', [{ win: 'War.', price: warOptionWords(h, 0), note: '' }]).options[0].price.now).toContain('Menge, its overlord and our sworn ally since 906, 4.4× our strength, may come.')
  })
  it('where our strongest ally is, and why', () => {
    const of = (stays: number) => allyWords(hist({ ally: { polity: 3, strength: 6.8, stays: stays as AllyStays } }), 0, strengthWords)
    expect(of(AllyStays.Here)).toBe('Yulusele, our sworn ally since 969, stands with us.')
    expect(of(AllyStays.NoBorder)).toBe('Yulusele, our sworn ally since 969, 6.8× our strength, stays out: it has no border with them.')
    expect(briefOf(DecisionKind.WarOnUs, `One. Two. ${of(AllyStays.NotCome)}`, []).situation.now).toContain('Yulusele, our sworn ally since 969, has not come.')
  })
})

describe('said shorter, nothing lost', () => {
  it('a broken truce stays in sight', () => {
    expect(shortly('In 950 Vosk declared war on Rise. Its armies gather at the border.')).toBe('Their armies gather at the border.')
    expect(shortly('In 950 Vosk declared war on Rise, and broke the truce it had sworn until 964. Its armies gather at the border.')).toMatch(/^In 950 Vosk declared war on Rise, and broke the truce/)
  })
  it('what a captain changes next year and in the end', () => {
    const t = 'Tasnal, 29, bold: he has never led an army. The next battle: about 5 chances in 10 with him, 3 without. The year with him: about 4 chances in 10 that we take Madomupo next year, not 3. In the end: more towns 9 in 10, not 7; fewer 1.'
    expect(briefOf(DecisionKind.WarTurn, 'S.', [{ win: t, price: 'P.', note: '' }]).options[0].win.now).toBe('Tasnal, 29, bold: he has never led an army. Madomupo falls next year: 4 in 10, not 3. In the end: more towns 9 in 10, not 7; fewer 1.')
  })
  it('what came of a network’s answer goes without the answer', () => expect(cameShortly('You chose “Buy silence”: the questions grew fewer.')).toBe('The questions grew fewer.'))
})

it('numbers are told as they are reckoned with', () => expect([84, 116, 199, 240].map(roundMen)).toEqual(['80', '120', '200', '250']))

it('the grounds of the odds are in no hash', () => {
  const h = { a: 1, seat: { b: [1, 2] } }, y = { a: 1, seat: { b: [1, 2], warWhys: [{ d: 1 }] } }
  expect(UNHASHED).toEqual(new Set(['warWhys']))
  expect(hashValue(y)).toBe(hashValue(h))
  expect(hashAll(y as unknown as History)).toBe(hashAll(h as unknown as History))
  expect(hashAll({ ...h, warWhy: [] } as unknown as History)).not.toBe(hashAll(h as unknown as History))
})
