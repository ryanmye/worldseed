// lane v8d: what AI play-test #9 found the short card to hide or to get wrong. The words only; no simulation runs here.
import { describe, expect, it } from 'vitest'
import { BondEnd, BondKind, DecisionKind, RivalAct, RivalKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { decisionSituation } from '../seatFormat.ts'
import { briefOf } from './brief.ts'
import { rivalLine, rivalShort } from './rival.ts'
import { shortly } from './short.ts'

const ODDS = 'The captains, who have counted both borders, give it about 4 chances in 10 that we win more towns than we lose, and 3 chances in 10 that we lose more than we win; in the other 3 neither side gains.'
const FRIENDS = 'Nairtes, its ally, about as strong as we are, may come to its aid. North Seimilas, its overlord, about a third of our strength, will likely come to its aid.'
const OBEY = 'At Authority 69, about 9 chances in 10 that the lords carry it out.'
const GATE = 'But Nairtes holds towns next to Kubeta, our capital: a real danger that they take it, and the country round it, before the war is over.'
const WAR = `${OBEY} Lothitri is about a third of our strength. ${FRIENDS} Together they would be 1.5× our strength. ${ODDS} ${GATE} War wears the realm every year it lasts.`
const brief = (kind: number, situation: string, o: { win?: string; price?: string; note?: string; court?: boolean }[]) => briefOf(kind, situation, o.map((x) => ({ win: '', price: '', note: '', badge: '', ...x })))
/** Every chance, friend and danger of `t` is in `now`. */
const whole = (now: string) => { for (const x of ['9 chances in 10 that the lords carry it out', 'about 4 chances in 10 that we win more towns than we lose', '3 chances in 10 that we lose more', 'Nairtes, its ally, about as strong as we are, may come', 'North Seimilas, its overlord, about a third of our strength, will likely come', '1.5× our strength', 'a real danger that they take it']) expect(now.toLowerCase(), x).toContain(x.toLowerCase()) }

describe('no chance or danger of a war waits under Details', () => {
  it('a strike at a neighbour, at a town that broke away, in a quiet year: the odds, the friends and our capital', () => {
    for (const k of [DecisionKind.Opening, DecisionKind.Revolt, DecisionKind.Tidings]) whole(brief(k, 'One.', [{ win: 'War this year, on a day we choose and they do not: every town we take is a town of ours.', price: WAR }]).options[0].price.now)
  })
  it('a strike at the rival, told in one text', () => whole(brief(DecisionKind.Rival, 'One.', [{ note: `War today, on our terms. Win, and King Oru is finished as a rival, with towns to show for it. ${WAR}` }]).options[0].note.now))
  it('the friends are named once: on the strike, or in the situation where no answer names them', () => {
    const s = `Along the border our levies outmatch those of Lothitri. But it does not stand alone. ${FRIENDS} We last fought Lothitri from 680 to 683, and won.`
    expect(brief(DecisionKind.Opening, s, [{ win: 'W.', price: WAR }]).situation.now).toBe('Along the border our levies outmatch those of Lothitri. But it does not stand alone.')
    const b = brief(DecisionKind.Opening, s, [{ win: 'No one is buried.', price: 'x.' }]).situation
    expect(b.now).toMatch(/Nairtes, its ally.*North Seimilas, its overlord/)
    expect(b.all).toBe(s)
  })
  it('a border left thin says that the rest of the army may come', () => expect(brief(DecisionKind.Opening, 'Along the border our levies outmatch those of Aumosuraur, and have for years. But its whole army is 1.3× our strength: it holds little here, and could bring the rest.', []).situation.now).toMatch(/1\.3× our strength/))
  it('a march beaten, a line held, a captain or hired men who change the odds, a friend against the rival', () => {
    const side = (k: number, x: { win?: string; price?: string; note?: string }) => { const o = brief(k, 'One.', [x]).options[0]; return `${o.win.now} ${o.price.now} ${o.note.now}` }
    expect(side(DecisionKind.FreeTown, { win: 'W.', price: 'One in 50 dies in both towns, whoever wins, and a town taken by force is slow to forgive. Beaten, the realm is worn by a quarter of what it can bear.' })).toMatch(/Beaten, the realm is worn/)
    expect(side(DecisionKind.WarTurn, { win: 'Behind the line the next town falls with about 2 chances in 10 a year, not 6 chances in 10, and the war wears us half as much. Each quiet year there are 3 chances in 10 that they go home.', price: 'x.' })).toMatch(/3 chances in 10 that they go home/)
    expect(side(DecisionKind.WarTurn, { win: 'Pilu, 38, bold: he has won 3 of 4 fields. The next battle: about 6 chances in 10 with him, 4 without. The year with him: about 2 chances in 10 that we take Laskoige next year, not 3.', price: 'x.' })).toMatch(/6 chances in 10 with him.*take Laskoige next year, not 3/)
    expect(side(DecisionKind.Rival, { note: 'Rise will say yes with about 3 chances in 10. With its word, if he comes, Wustud holds with about 8 chances in 10, not 6; and he is less likely to come (about 4 chances in 10).' })).toMatch(/holds with about 8 chances in 10, not 6/)
  })
  it('the chance that the town holds stands in the situation where no answer tells it', () => {
    const s = 'The roads to our border are full of spears, and they are not there to trade. Our captains give it about 9 chances in 10 that he marches within two years, if we do nothing. If he comes, Lomol as it stands has about 1 chance in 10 of holding for two summers, and then he must go home without it.'
    expect(brief(DecisionKind.Rival, s, [{ note: 'We do nothing, and find out.' }]).situation.now).toMatch(/1 chance in 10 of holding/)
    expect(brief(DecisionKind.Rival, s, [{ note: 'If he comes, Lomol holds with about 3 chances in 10, not 1 chance in 10.' }]).situation.now).not.toMatch(/of holding/)
  })
})

/** Realm 0 is ours, realm 1 theirs: a war declared on us in 1100, and what bound us. */
const war = (bond: { start: number; end: number; how: number } | null): History => ({
  years: 1100, snapshotInterval: 10, snapshotCount: 111, settlements: [{ id: 0, name: 'Uhu' }, { id: 1, name: 'Glak' }], polity: new Int16Array(222), population: new Float32Array(222), events: [], orders: [], orderOutcomes: [], rulers: [],
  polities: [{ id: 0, name: 'Uhulaun', capitals: [0], capitalYears: [900], foundedYear: 900, endedYear: -1 }, { id: 1, name: 'East Uhulaun', capitals: [1], capitalYears: [900], foundedYear: 900, endedYear: -1 }],
  bonds: { count: bond ? 1 : 0, kind: [BondKind.Alliance], a: [0], b: [1], startYear: [bond?.start], endYear: [bond?.end], end: [bond?.how] },
  wars: { count: 1, attacker: [1], defender: [0], startYear: [1100], endYear: [-1], kind: [0] },
  seat: { seat: { from: 1094, id: 0, kind: 0 }, decisions: { count: 1, year: [1100], kind: [DecisionKind.WarOnUs], polity: [0], subject: [1], place: [0], optStart: [0, 0], optKey: [], orderStart: [0], info: [-1] } },
}) as unknown as History

it('an ally who attacks us is called one, at first sight', () => {
  const t = decisionSituation(war({ start: 1096, end: 1100, how: BondEnd.Betrayed }), 0)
  expect(t).toMatch(/^In 1100 East Uhulaun, our sworn ally since 1096, broke its oath and declared war on /)
  expect(brief(DecisionKind.WarOnUs, t, []).situation.now).toMatch(/our sworn ally since 1096/)
  // (an alliance over before, or given up by order, was no oath broken)
  for (const b of [null, { start: 1080, end: 1090, how: BondEnd.Lapsed }, { start: 1096, end: 1100, how: BondEnd.Renounced }]) expect(decisionSituation(war(b), 0)).not.toMatch(/ally|oath/)
  // (nor is the sentence left out where the rival's own words follow)
  const rival = 'King Oru has come for Tezu, which you would not give him in 1097. If he takes it, or any two towns of ours, he will go home content.'
  expect(shortly(`In 1100 Vosk declared war on Rise. ${rival}`)).toMatch(/^King Oru has come/)
  expect(shortly(`In 1100 Vosk, our sworn ally since 1096, broke its oath and declared war on Rise. ${rival}`)).toMatch(/^In 1100 Vosk, our sworn ally/)
})

it('the rival is the ruler who lives', () => {
  const h = war(null)
  const r = (name: string, regnal: number, acceded: number, ended: number) => ({ name, regnal, female: false, born: 1050, acceded, ended, polity: 1 })
  Object.assign(h, { rulers: [r('Lumofo', 1, 1080, 1100), r('Mulorol', 2, 1100, -1)] })
  Object.assign(h.seat!, { rivals: [{ kind: RivalKind.Realm, us: 0, polity: 1, town: 1, ruler: 0, born: 1050, female: false, heirs: 0, start: 1090, end: -1, want: 0, log: [{ year: 1099, act: RivalAct.War, town: 0, n: 0 }], cards: [] }] })
  expect(rivalShort(h, 1099)).toBe('At war with King Lumofo')
  expect(rivalShort(h, 1100)).toBe('At war with King Mulorol II')
  expect(rivalLine(h, 1100)).toMatch(/^Your rival: King Mulorol II /)
})
