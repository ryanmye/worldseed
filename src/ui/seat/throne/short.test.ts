// lane v8c: what a card shows at once is said once; the whole text waits under Details, and no chance, sum or danger that bears on the choice waits with it.
import { describe, expect, it } from 'vitest'
import { DecisionKind } from '../../../contract.ts'
import { briefOf, sentences, wordsOf } from './brief.ts'
import { goalShortly, movedShortly, oddsShortly, saidByBadge, shortly, smallMove, storyShortly } from './short.ts'
import { WAIT } from '../network/brief.ts'

const one = (kind: number, o: { win?: string; price?: string; note?: string; badge?: string; court?: boolean }, situation = 'One.') => briefOf(kind, situation, [{ win: '', price: '', note: '', ...o }]).options[0]
const raw = import.meta.glob(['./*.ts', '../seatFormat.ts', '../network/*.ts', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (f: string): string => raw[f] ?? ''

describe('the short card', () => {
  it('a war: both chances, what is lost, and our capital in danger stay; the captains’ counting goes', () => {
    const t = 'Vosk is about a third of our strength. We know of no friend of theirs who could reach us. The captains, who have counted both borders, give it about 7 chances in 10 that we win more towns than we lose, and 1 chance in 10 that we lose more than we win; in the other 2 neither side gains. But Vosk holds towns next to Kubeta, our capital: a real danger that they take it. War wears the realm every year it lasts.'
    const p = one(DecisionKind.Opening, { win: 'War this year, on a day we choose and they do not: every town we take is a town of ours.', price: t, badge: '−¾ yr a year' }).price
    expect(p.now).toBe('Vosk is about a third of our strength. About 7 chances in 10 that we win more towns than we lose, and 1 chance in 10 that we lose more. But Vosk holds towns next to Kubeta, our capital: a real danger that they take it.')
    expect(p.all).toBe(t)
    expect(one(DecisionKind.WarOnUs, { win: 'No terms, no tribute: what we hold at the end is ours, theirs included. About 5 chances in 10 that we win more towns than we lose.', price: 'x.' }).win.now).toBe('About 5 chances in 10 that we win more towns than we lose.')
    expect(shortly('What the chest cannot pay, the court borrows at interest, without asking: we owe 3.7 years of revenue already.')).toBe('What the chest cannot pay, the court borrows at interest, without asking.')
    expect(shortly('What the chest cannot pay, the court borrows at interest, without asking, up to a debt of 1 year of revenue: we owe 0.4 already.')).toBe('What the chest cannot pay, the court borrows at interest, without asking, up to a debt of 1 year of revenue.')
    // (link version 8: the limit stays in sight on the war that goes on; the order to borrow says what is owed)
    expect(one(DecisionKind.WarTurn, { win: 'W.', price: 'Another year of dead. Past 1 year of debt the court borrows no more for a war without your order: it is fought with what there is. We owe 1.2 years of revenue.' }).price.now).toMatch(/borrows no more for a war without your order: it is fought with what there is/)
    const debt = 'A debt with interest: up to a year’s war at a time, for up to ten years, beside the 1.2 years’ revenue we owe.'
    expect(one(DecisionKind.WarTurn, { win: 'The soldiers are paid, whatever the taxes bring.', price: debt, badge: 'Debt' }).price).toMatchObject({ now: debt, more: '' })
  })
  it('a war declared on us says which town they came for, and what would send them home', () => {
    const s = 'In 812 Tusen declared war on Vudu. Queen Selnad has come for Wustud, which you would not give her in 801. If she takes it, or any two towns of ours, she will go home content; our capital is not what she came for. If Wustud holds for two summers, she will go home without it. The captains give Wustud about 9 chances in 10.'
    expect(briefOf(DecisionKind.WarOnUs, s, []).situation).toMatchObject({ now: 'Queen Selnad has come for Wustud. If she takes it, or any two towns of ours, she will go home content. The captains give Wustud about 9 chances in 10.', all: s })
    expect(shortly('In 812 Tusen declared war on Vudu. They are weaker than we are.')).toMatch(/^In 812 Tusen declared/)
  })
  it('a price that is the badge’s own sum is said by the badge; any other price stays', () => {
    for (const [p, b] of [['Half a year’s revenue in gold.', '−½ yr revenue'], ['1½ years’ revenue.', '−1½ yr revenue'], ['Lords swear for gifts: half a year’s revenue.', '−½ yr revenue']]) { expect(saidByBadge(p, b)).toBe(true); expect(one(DecisionKind.Crisis, { win: 'W.', price: p, badge: b }).price).toMatchObject({ now: '', all: p }) }
    expect(saidByBadge('Half a year’s revenue in gold.', 'Unrest')).toBe(false)
    const hall = '2 years’ revenue now, and 25% of a year’s every year for 14 to 24 years.'
    expect(one(DecisionKind.Tidings, { win: 'W.', price: hall, badge: '−2 yrs revenue' }).price).toMatchObject({ now: 'Then 25% of a year’s every year for 14 to 24 years.', all: hall })
    expect(one(DecisionKind.Tidings, { win: 'W.', price: hall, badge: 'Works' }).price.now).toBe(hall)
    expect(one(DecisionKind.WarTurn, { win: 'W.', price: 'A year’s revenue. The treasury holds 7.6. Then they go home, whoever is winning.', badge: '−1 yr revenue' }).price.now).not.toMatch(/treasury holds/)
    expect(one(DecisionKind.WarTurn, { win: 'W.', price: 'Half a year’s revenue, and they will spend it on the war.', badge: '−½ yr revenue' }).price.now).toMatch(/they will spend it on the war/)
    expect(one(DecisionKind.Rival, { note: 'A year and three quarters’ revenue, and he lets us be for some 13 years. The coin makes him richer, and he may ask for more of it when it is gone.', badge: '−1.75 yr revenue' }).note.now).toBe('He lets us be for some 13 years.')
  })
  it('the rival: Authority, raids and the town’s chances stay; the chance to march is said once, on the answer that waits for it', () => {
    expect(one(DecisionKind.Rival, { note: 'The quarrel ends today. Tezu is lost to us, and Vosk is the stronger for it; our own lords will call it weakness (Authority −12).' }).note.now).toBe('The quarrel ends today. Tezu is lost, and our lords call it weakness (Authority −12).')
    expect(one(DecisionKind.Rival, { note: 'It costs nothing today. He will remember it: expect raids, and one day an army.' }).note.now).toBe('He will remember it: expect raids, and one day an army.')
    expect(shortly('If she comes, Tezu holds with about 9 chances in 10, not 8 chances in 10; and she is less likely to come (about 4 chances in 10).')).toBe('If she comes, Tezu holds with about 9 chances in 10, not 8; and she is less likely to come (about 4 chances in 10).')
    const s = 'The roads are full of spears. Our captains give it about 5 chances in 10 that she marches within two years, if we do nothing.'
    const wait = { win: '', price: '', note: 'We do nothing, and find out. About 5 chances in 10 that she marches.', court: true }
    expect(briefOf(DecisionKind.Rival, s, [wait])).toMatchObject({ situation: { now: 'The roads are full of spears.', all: s }, options: [{ note: { now: 'About 5 chances in 10 that she marches.' } }] })
    expect(briefOf(DecisionKind.Rival, s, [{ ...wait, court: false }]).situation.now).toMatch(/5 chances in 10/)
  })
  it('a story keeps its situation whole, and of its answers leaves out only that a present costs money', () => {
    const long = 'He laughed. '.repeat(40).trim(), b = briefOf(DecisionKind.StoryCourt, long, [{ win: '', price: '', note: 'Presents cost money, but the great houses will feel easier. Authority −8.', badge: '−½ yr revenue' }])
    expect(b.situation).toEqual({ now: long, more: '', all: long })
    expect(b.options[0].note.now).toBe('The great houses will feel easier. Authority −8.')
    expect(storyShortly('It costs gold, and an admission. If there is no curse, you have been fair.')).toMatch(/^It costs gold/)
  })
  it('what is said shorter makes no room for more', () => {
    const t = 'Rise has its own reasons to fear Vosk, and will say yes with about 2 chances in 10. An army on two fronts is half an army.'
    expect(one(DecisionKind.Rival, { note: t }).note).toMatchObject({ now: 'Rise will say yes with about 2 chances in 10.', all: t })
    expect(wordsOf(one(DecisionKind.Rival, { note: t }).note.now)).toBeLessThan(wordsOf(sentences(t)[0]))
  })
  it('the ambition’s count, the odds and the chest', () => {
    expect(goalShortly('If the town falls, that makes 4 of 8 towns.')).toBe('If it falls: 4 of 8 towns.')
    expect(goalShortly('Towns taken in this war count too: 1 of 5 so far.')).toBe('Towns taken count: 1 of 5.')
    expect(oddsShortly('Odds of 50 years unshaken: 42% → 36%')).toBe('Unshaken: 42% → 36%')
    expect(movedShortly('five years’ tolls in one +5.5, war −0.8, the court’s feasts −0.6')).toBe('five years’ tolls in one +5.5')
    expect(movedShortly('the court’s feasts −0.5')).toBe('')
    expect(smallMove({ oddsText: '37%', oddsChange: '▼ from 39%', oddsNote: '' })).toBe(true)
    expect(smallMove({ oddsText: '37%', oddsChange: '▼ from 46%', oddsNote: '' })).toBe(false)
    expect(smallMove({ oddsText: '37%', oddsChange: '▼ from 38%', oddsNote: 'the war' })).toBe(false)
  })
  it('the phrases are those the cards’ files write', () => {
    const throne = ['./warWords.ts', './bargain.ts', './rival.ts', './steer.ts', './bind.ts', './ambition.ts', '../seatFormat.ts'].map(file).join('\n'), net = ['../network/words.ts', '../network/door.ts', '../network/order.ts'].map(file).join('\n')
    for (const x of ['The captains, who have counted both borders, give it ', ' that we lose more than we win', ' neither side gains', 'War this year, on a day we choose and they do not: every town we take is a town of ours.', 'No terms, no tribute: what we hold at the end is ours, theirs included.', 'No terms, no silver: what we hold at the end is ours.', 'Each side keeps what it holds that day: towns we have lost stay lost.', 'what the army takes from here is ours.', 'that they take the silver and go home.', 'and swear to ', 'borrows at interest, without asking', ', up to a debt of ', 'beside the ', 'The two houses joined without a battle; when one line fails', 'The chance to strike goes by, and their court', 'and their taxes, ours within the year.', 'signs: we wall it, they swear to us.', 'No dead, nothing spent, and the levies at home if anyone else comes.', 'pays us nothing, and stands open to whoever asks next.', 'our own lords will call it weakness (', 'It costs nothing today. ', 'We do nothing, and find out. ', 'Soldiers in the market, and walls to follow. ', ' has its own reasons to fear ', 'falls it is ours and ', '; if not, the levies come home beaten', 'has come for ', 'The lords ask whom the crown will name.', ' now, and more every year it is building.', 'answer to someone else', 'Raise one great work: a temple, a library, a market hall or a monument to a victory', 'When you die your heir takes up the crown, and this with it.', 'Every card will show how far you have come.', 'Lords swear for gifts: '])
      expect(throne.includes(x), x).toBe(true)
    for (const x of ['Before the door opens tonight, one thing has to be settled', 'is hard to hide: the talk of it adds about ', 'Those asked together are asked in one way; ', 'Music, a whole ox, and everyone who matters', 'With our honest name on it, in small letters.', 'A new court is easier to buy.', 'A fair price, and no questions.', 'More ours for it.', 'The court comes to town again in about ', 'each suits some of them and offends others', 'We can promise what they pray for, or ', 'An order grows one at a time', 'A share is cheap today, and nearly double pay every year.', 'One of the faithful, and not for coin.', 'A great work, from a full treasury, for the glory of the crown.', 'the cost of one realm more counted', 'has no weakness we know of', 'A realm that grows is dearer: if ', 'and the hunt steps closer', ' answer to us: ', 'those who want coin, '])
      expect(net.includes(x), x).toBe(true)
    // (never a danger or a price among what waits)
    for (const x of ['Exposure 30 → 40: people would be taken.', 'Refused: exposure 41, and the hunt steps closer.', 'The purse would then lose 8 marks a year.', 'An enemy if refused.']) expect(WAIT.some((r) => r.test(x)), x).toBe(false)
  })
})
