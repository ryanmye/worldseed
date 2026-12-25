// lane Z2: what binds a crown (link version 7; sim/history/seat/bind.ts): the words of the reckoning cards (a full chest, an empty one, the
// lenders' day, the lords' league), of the two ways to get a thing done (coin buys, Authority commands), and of what moved Authority. DOM-free;
// everything is read from History.seat.binds, the crown as its own court reckoned it when the card was dealt.
import { BindWhy as Y, CoinWhy as Cw, DecisionKind, LandmarkKind, OrderStatus, RivalKind, ReckonWhy as Rw, SeatOptionKey as K } from '../../../contract.ts'
import type { History, SeatBind } from '../../../contract.ts'
import { BIND, leaguePriceOf, lordsCarry, oathOf, overLawOf } from '../../../sim/history/seat/bindParams.ts'
import { FIN } from '../../../sim/history/finance/params.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { commissionBuild } from '../../../sim/history/orders/commission.ts'
import { polityWord, townWord, workWord } from '../seatFormat.ts'
import type { OptionTint } from '../seatFormat.ts'
import { chanceWords } from './warWords.ts'
import { revenueWords } from './bargain.ts'
import { reignAt } from './heirs.ts'
import { HUD, hudRowOf } from './hudModel.ts'
import { rivalAt, rivalNow, rivalWho } from './rival.ts'

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const pc = (x: number) => `${Math.round(100 * x)}%`
const yrs = (x: number) => { const t = x.toFixed(1).replace(/\.0$/, ''); return `${t} ${t === '1' ? 'year' : 'years'}` }
/** "−1¼ yr" as the badges write a sum. */
export const sumBadge = (x: number, sign = '−'): string => { const q = Math.round(x * 4) / 4, w = Math.floor(q), f = ['', '¼', '½', '¾'][Math.round((q - w) * 4)]; return `${sign}${w || !f ? w : ''}${f} yr revenue` }

/** "−¾ yr revenue a year": what a war of ours takes from the chest each year it lasts (merge v7; finance/system.ts: a siege costs more, a war on us less). */
export const warCostBadge = (ours: boolean): string => `${sumBadge(BIND.war * (ours ? FIN.warAtt : FIN.warDef)).replace(' revenue', '')} a year`

/** What bound the crown at decision d (null: a link before version 7, or another seat). */
export const bindAt = (h: History, d: number): SeatBind | null => h.seat?.binds?.[d] ?? null
const reckon = (h: History, d: number): SeatBind | null => (h.seat?.decisions.kind[d] === DecisionKind.Reckoning ? bindAt(h, d) : null)
const infoOf = (h: History, d: number) => h.seat!.decisions.info?.[d] ?? -1

const WHY: Record<Y, string> = {
  [Y.NewRuler]: 'a new ruler', [Y.WarWon]: 'a war won', [Y.WarLost]: 'a war lost', [Y.Default]: 'debts not paid', [Y.Paid]: 'the lords paid again', [Y.Waited]: 'a quarrel waited out',
  [Y.Faced]: 'the lords faced down', [Y.Defied]: 'an order defied', [Y.Tax]: 'heavy taxes', [Y.Purge]: 'arrests', [Y.Law]: 'the law passed over', [Y.Work]: 'a great work finished', [Y.Gift]: 'gifts',
  [Y.Rights]: 'rights signed away', [Y.Capital]: 'the capital lost', [Y.Bowed]: 'the knee bent', [Y.Unpaid]: 'soldiers unpaid', [Y.Beaten]: 'a march beaten', [Y.Left]: 'an order not carried out', [Y.Snubbed]: 'a demand refused', [Y.Gave]: 'an ambition given up', [Y.Soft]: 'a soft peace', // lane v11
}
/** "a new ruler −12, a war won +9": what moved Authority since the last card ('' nothing). */
export function movedWords(x: SeatBind): string {
  const xs = x.moved.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3)
  return xs.map(([w, n]) => `${WHY[w]} ${n > 0 ? '+' : '−'}${Math.abs(n)}`).join(', ')
}
const COIN: Record<Cw, [string, string]> = { // (what fills it, what empties it)
  [Cw.Taxes]: ['taxes', 'court and garrisons'], [Cw.War]: ['war', 'war'], [Cw.Interest]: ['interest', 'interest'], [Cw.Eaten]: ['the court', 'the court’s feasts'], [Cw.Repaid]: ['old debts', 'old debts repaid'],
  [Cw.Credit]: ['borrowed for the war', 'debts'], [Cw.Paid]: ['paid to us', 'paid out'], [Cw.Loan]: ['the lenders’ loan', 'the lenders'],
}
/** "war −2.1, interest −0.4": what moved the chest since the last card, the greatest first, from a fifth of a year's revenue on ('' nothing). */
export function spentWords(x: SeatBind, since = NaN, year = NaN): string {
  // lane words10 (AI play-test #11: "five years’ tolls in one +41.2" beside a chest that went from 5.2 to 6.8): what the court ate of them is taken off at once: the figure is what stayed
  const eaten = x.spent.find(([w]) => w === Cw.Eaten)?.[1] ?? 0, tolls = x.spent.find(([w]) => w === Cw.Taxes)?.[1] ?? 0, one = eaten < 0 && tollYear(year) > since && tolls >= 1.5 * (year - since)
  const xs = x.spent.filter(([w]) => !one || w !== Cw.Eaten).map(([w, n]): [Cw, number] => [w, one && w === Cw.Taxes ? n + eaten : n]).filter(([, n]) => Math.abs(n) >= 0.2).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3)
  // lane v8b (AI play-test #8: "taxes +5.6" in one year, on a meter of years of revenue): the tolls of five years come in one
  const five = (w: Cw) => w === Cw.Taxes && tollYear(year) > since && tolls >= 1.5 * (year - since)
  return xs.map(([w, n]) => `${five(w) ? (one ? 'what the court left of five years’ tolls' : 'five years’ tolls in one') : COIN[w][n > 0 ? 0 : 1]} ${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`).join(', ')
}
/** Years between two countings of the tolls and duties (sim/history/polity/outlaw.ts ACCOUNTS; bind.test.ts holds them together): paid to the crown at once, in the last year of each. */
export const TOLLS = 5
/** The last year up to `year` in which they came in. */
export const tollYear = (year: number): number => year - (((year + 1) % TOLLS) + TOLLS) % TOLLS
/** What Authority does as it stands, for the meter's explanation. */
export function authorityWhy(x: SeatBind, body: string): string {
  const now = [
    x.obey >= 1 ? 'The lords carry out what you order.' : `Wars, marches, walls and taxes you order are carried out ${chanceWords(x.obey)}.`,
    x.kept >= 0.01 ? `${pc(x.kept)} of the taxes never reaches you.` : '',
    `Told to go home, quarrelling lords obey ${chanceWords(x.face)}.`,
    x.authority < BIND.leagueFrom ? 'The lords act for themselves: they may march on a neighbour without you, and may swear a league against the throne.' : '',
  ].filter(Boolean).join(' ')
  return `Authority is what your word is worth without silver. ${now} It falls with every new ruler, lost wars, broken debts, orders defied and matters left to ${body}; it comes back with years, victories, great works and gifts.`
}
/** What the chest does as it stands. */
export function chestWhy(x: SeatBind, debt = 0, year = NaN): string {
  return `${x.chest < 0 ? 'The soldiers’ pay is behind.' : `The chest holds ${yrs(x.chest)} of revenue.`}${Number.isFinite(year) ? ` The tolls of trade are counted every ${TOLLS === 5 ? 'fifth' : `${TOLLS}th`} year, and five years’ worth comes in at once: last in ${tollYear(year)}, next in ${tollYear(year) + TOLLS}.` : ''} The court eats a tenth of whatever lies above ${BIND.eatFrom} years, every year. A full chest makes the lords dearer${x.chest > BIND.hoard ? ', and is worth a throne: a coup is likelier while it stands above four' : ''}.${x.owed > 0 ? ` We owe ${yrs(x.owed)}, due in ${x.due}.` : ''}${debt >= OWES ? ` The crown’s ${x.owed > 0 ? 'other ' : ''}debts, most of them for its wars, stand at ${yrs(debt)} of revenue, and ask interest every year.` : ''}`
}
/** What walls against a rival cost, in years of revenue (seat/rival.ts RIVAL.works). */
const WORKS = 0.5
/** Debts worth a word, in years of revenue. */
const OWES = 0.1
/** The crown's debts at decision d beside the lenders' loan, in years of revenue (0 none known). */
export const debtAt = (h: History, d: number): number => { const r = hudRowOf(h, d), x = r ? r[HUD.Debt] : 0; return Number.isFinite(x) ? x : 0 }
/**
 * lane v8b (AI play-test #8: "my court borrowed 2.8 years of revenue without asking"): a crown at war borrows by itself when its chest is under a
 * year of the war's cost (finance/system.ts, FIN.chest). For the option that lets a war go on: '' while the chest carries this year and the next.
 */
export function creditWords(x: SeatBind | null, ours: boolean, debt: number, capped = false): string {
  const year = BIND.war * (ours ? FIN.warAtt : FIN.warDef)
  if (!x || x.chest >= year + FIN.chest * year) return ''
  // (merge v8: from link version 8 a war's debt stops at BIND.unasked without an order to borrow: finance/system.ts)
  if (capped && debt >= BIND.unasked - OWES) return `Past ${yrs(BIND.unasked)} of debt the court borrows no more for a war without your order: it is fought with what there is. We owe ${yrs(debt)} of revenue.`
  return `What the chest cannot pay, the court borrows at interest, without asking${capped ? `, up to a debt of ${yrs(BIND.unasked)} of revenue` : ''}${debt >= OWES ? `: we owe ${debt.toFixed(1)}${capped ? '' : ' years of revenue'} already` : ''}.`
}
/** What was borrowed for a war since the last card, in years of revenue (0 none worth a word). */
export const borrowedAt = (x: SeatBind | null): number => { const n = x?.spent.find(([w]) => w === Cw.Credit)?.[1] ?? 0; return n >= 0.2 ? n : 0 }
/** The chest in a few words for the meter: "Chest 4.2 yr", "Chest empty", and what is owed (merge v7, AI play-test: "Chest 2.8 yr" beside a debt of four). */
export const chestShort = (x: SeatBind, debt = 0): string => { const o = debt + x.owed; return `${x.chest < 0.05 ? 'empty' : `${x.chest.toFixed(1)} yr`}${o >= OWES ? `, owes ${o.toFixed(1)}` : ''}` }

/** An option whose orders the lords carry out, when they may not: a sentence for it ('' they will, or it is none of theirs). */
export function obeyWords(h: History, d: number, option: number): string {
  const x = bindAt(h, d), D = h.seat!.decisions, o = D.optStart[d] + option
  if (!x || x.obey >= 0.995) return ''
  for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (lordsCarry(D.orderKind[j])) return `At Authority ${Math.round(x.authority)}, ${chanceWords(x.obey)} that the lords carry it out.`
  return ''
}
/** "He is quick, and the captains like him.": what is said of heir `i` (SeatDecisions' heirs of d). */
export function promiseWords(x: number, age: number, he: string, him: string): string {
  if (age < BIND.known) return ''
  return x >= 0.7 ? `Everyone agrees that ${he} will be a great ruler, even those who dislike ${him}.` : x >= BIND.able ? `${cap(he)} is quick, and the captains listen to ${him}.` : x > BIND.slow ? '' : x > -0.7 ? `${cap(he)} is slow, and signs whatever is put before ${him}.` : `${cap(he)} drinks, and the servants tell stories.`
}

export function reckonTitle(h: History, d: number): string | null {
  const x = reckon(h, d)
  if (!x) return null
  switch (infoOf(h, d)) {
    case Rw.Full: return 'A full chest'
    case Rw.Empty: return 'The chest is empty'
    case Rw.Due: return 'The lenders’ day'
    case Rw.League: return leagueAge(h, d) > 0 ? 'The lords’ league still stands' : 'The lords swear a league'
  }
  return null
}
const leagueAge = (h: History, d: number): number => h.seat!.decisions.year[d] - (bindAt(h, d)?.league ?? 0)
const nth = (h: History, d: number): number => { const D = h.seat!.decisions; let n = 0; for (let e = 0; e < d; e++) if (D.kind[e] === DecisionKind.Reckoning && D.info?.[e] === D.info?.[d]) n++; return n }

export function reckonSituation(h: History, d: number): string | null {
  const x = reckon(h, d)
  if (!x) return null
  const D = h.seat!.decisions, y = D.year[d], us = polityWord(h, D.polity[d]), say = (...xs: string[]) => xs[nth(h, d) % xs.length], r = reignAt(h, D.polity[d], y)
  switch (infoOf(h, d)) {
    case Rw.Full: {
      const rival = rivalNow(h, y)
      return `${say(`The treasurer has asked for a second room. There are ${yrs(x.chest)} of revenue in the first, and everyone at court knows the number.`, `A page was caught in the treasury, only looking. ${cap(yrs(x.chest))} of revenue lie there, and half the court has found a reason to walk past the door.`, `${cap(yrs(x.chest))} of revenue lie in the vault. The lords speak of roofs that leak, the captains of spears, the bishops and the masons of heaven.`)} ${rival ? `${cap(rivalWho(h, rival, y).short)} is said to know the number too. ` : ''}It will not stay as it is: the court eats into it every year, and the lords ask more of a crown that has more.`
    }
    case Rw.Empty: return `${say('The paymaster turned the chest over and knocked on the bottom.', 'The treasurer has begun to answer letters by candle-end, to save the candles.', 'There is a mouse in the treasury, and nothing else.')} ${x.chest < 0 ? 'The soldiers’ pay is behind, and they have begun to say so. ' : `${x.chest < 0.1 ? 'Nothing' : `${pc(x.chest)} of a year’s revenue`} is left. `}${x.kept >= 0.05 ? `${pc(x.kept)} of what the towns pay never reaches us. ` : ''}Until it fills again there is no silver for the lords, for envoys or for a war.`
    case Rw.Due: return `${say('Three men in good plain coats are waiting in the hall. They have been offered wine, and would rather not.', 'The lenders have come in person, with the paper, and a second copy of the paper.')} We borrowed ${revenueWords(BIND.loan)}. They want ${revenueWords(x.owed)}, and the chest holds ${x.chest < 0.05 ? 'nothing' : yrs(x.chest)}.`
    case Rw.League: {
      const n = leagueAge(h, d)
      const how = `${cap(chanceWords(x.peril))} a year that they take the throne: and that is the end of this house.`
      if (n > 0) return `The league of ${x.league} still stands, and more seals hang from it now. Its men no longer lower their voices in the corridor. ${how}`
      return `${say(`The great lords of ${us} met in a barn, for want of a roof they could all agree on, and swore to stand together against ${r ? `${r.female ? 'Queen' : 'King'} ${r.name}` : 'the throne'}.`, `Eleven lords of ${us} have put their seals to one paper. The steward, who was asked to be the twelfth, has brought us a copy.`)} ${x.rights >= 0 ? `They have had their charter since ${x.rights}. This time they want the crown.` : `Authority stands at ${Math.round(x.authority)}: they do not fear the crown.`} ${how}`
    }
  }
  return null
}

export interface ReckonOption { label: string; win: string; price: string; risk: string; badge: string; tag: string; tint: OptionTint }

/** "Authority +14", or no more than is missing (merge v7, AI play-test: "+14" at 97). */
const gains = (x: SeatBind, n: number): string => { const left = Math.round(100 - x.authority); return left >= n ? `Authority +${n}` : left < 1 ? 'Authority stays at the full' : `Authority +${left}, to the full` }
/** The option that orders the lords home, on whatever card it stands. */
export function faceOption(x: SeatBind, league: boolean, quarrel = true): ReckonOption {
  return {
    label: 'Order them home', tag: 'Command', tint: 'court', badge: `Authority ${Math.round(x.authority)}`,
    win: `${cap(chanceWords(x.face))} that they obey: ${gains(x, BIND.faced)}${league ? ', and the league is over' : quarrel ? ', and the quarrel is over' : ''}. It costs no coin, and a coup is less likely for ${BIND.faceYears} years.`,
    price: `If they do not, Authority −${BIND.defied}. ${league ? 'And they come the sooner.' : quarrel ? 'And it drags on two years more.' : 'And everyone has seen it.'}`,
    risk: x.face >= 0.75 ? 'low' : x.face >= 0.55 ? 'some' : 'high',
  }
}

export function reckonOption(h: History, d: number, option: number): ReckonOption | null {
  const D = h.seat!.decisions, o = D.optStart[d] + option, key = D.optKey[o], b = bindAt(h, d)
  if (b && key === K.FaceDown) return faceOption(b, infoOf(h, d) === Rw.League && D.kind[d] === DecisionKind.Reckoning, D.kind[d] !== DecisionKind.Crisis || infoOf(h, d) < 1000)
  const x = reckon(h, d)
  if (!x) return null
  const info = infoOf(h, d), league = info === Rw.League
  switch (key) {
    case K.OpenChest: return { label: 'Open the chest to the lords', win: `${gains(x, BIND.openGain)}, and a coup two fifths less likely for ${BIND.openYears} years. They were given it, and did not have to ask.`, price: `${cap(revenueWords(BIND.open))}. It goes in lands, offices and a very long dinner.`, risk: 'low', badge: sumBadge(BIND.open), tag: 'Coin', tint: 'coin' }
    case K.ArmLevies: return { label: 'Arm and drill the levies', win: `The army is ${pc(BIND.armMass - 1)} stronger for ${BIND.armYears} years. It holds at home and abroad.`, price: `${cap(revenueWords(BIND.arm))}. Spears rust, and in ${BIND.armYears} years it is spent.`, risk: 'low', badge: sumBadge(BIND.arm), tag: 'War', tint: 'war' }
    case K.Commission: { const [lo, hi] = commissionBuild(x.work), t = D.orderTarget[D.orderStart[o]]; return { label: `Build ${workWord(x.work)} at ${townWord(h, t, D.year[d])}`, win: `${x.work === LandmarkKind.Monument ? 'Your victory in stone' : 'Your name on a great work'}, and Authority +${BIND.work} when it stands. It takes ${lo} to ${hi} years.`, price: `${cap(revenueWords(SEAT.commissionDown))} now, and more every year it is building. That is ${pc(SEAT.commissionYearly)} of a year’s each year, and one large bill half way. A war can end it unfinished.`, risk: 'some', badge: `${sumBadge(SEAT.commissionDown)}…`, tag: 'Works', tint: 'works' } }
    case K.TakeLoan: return { label: 'Borrow from the lenders', win: `${cap(revenueWords(BIND.loan))}, in the chest by spring.`, price: `${cap(revenueWords(BIND.owed))} back in ${BIND.loanYears} years, on a day written down. A crown that does not pay loses Authority ${BIND.refused} and gets no loan for a generation.`, risk: 'some', badge: sumBadge(BIND.loan, '+'), tag: 'Coin', tint: 'coin' }
    case K.Levy: return { label: 'Raise taxes', win: `Taxes up to ${FIN.taxMax}× the usual, for ten years. Nothing to pay back.`, price: `Authority −${BIND.tax}, and every town is angrier. The restless ones rise first.`, risk: 'some', badge: 'Unrest', tag: 'Coin', tint: 'coin' }
    case K.PayLenders: return { label: 'Pay them', win: 'The paper is burnt, and they will lend again.', price: `${cap(revenueWords(x.owed))}. The chest holds ${yrs(x.chest)}.`, risk: 'low', badge: sumBadge(x.owed), tag: 'Coin', tint: 'coin' }
    case K.GiveCustoms: return { label: 'Give them the customs', win: 'The debt is gone, and not a coin leaves the chest.', price: `${pc(BIND.customs)} of the revenue is theirs for ${BIND.customsYears} years.`, risk: 'some', badge: `−${pc(BIND.customs)} revenue`, tag: 'Coin', tint: 'coin' }
    case K.RepudiateDebts: return { label: 'Send them away unpaid', win: `The chest keeps its ${yrs(Math.max(0, x.chest))}, and we owe nobody.`, price: `Authority −${BIND.refused}, and no loan for ${BIND.loanAgain} years. Lords who hear of it wonder what their own papers are worth.`, risk: 'high', badge: 'Credit', tag: 'Coin', tint: 'coin' }
    case K.GrantRights: return { label: 'Sign their charter', win: `${cap(chanceWords(BIND.rightsSign))} that enough of them sign, and the league is over.`, price: `If they do, ${pc(BIND.rightsShare)} of the revenue is theirs for ${BIND.rightsYears} years, and Authority −${BIND.rights}.`, risk: 'some', badge: 'Rights', tag: 'Court', tint: 'court' }
    case K.Placate: return { label: 'Buy them out of it', win: `${cap(chanceWords(BIND.leaguePaid))} that the league falls apart. Enough of them must take it. A coup is ${pc(1 - x.cover)} less likely while the gold is remembered.`, price: `${cap(revenueWords(leaguePriceOf(x.price)))}.${x.paid ? ` They were paid ${times(x.paid)} in living memory: each time is dearer, and quiets fewer.` : ''}`, risk: 'some', badge: sumBadge(leaguePriceOf(x.price)), tag: 'Coin', tint: 'coin' }
    case K.Purge: return { label: 'Arrest its leaders', win: 'The league is over, and no coup for twelve years.', price: `At least 1 chance in 7 that they strike first, and that is the throne lost. It is more under a weak ruler. The army is a tenth weaker, and Authority −${BIND.purge}.`, risk: 'grave', badge: 'Risk', tag: 'Court', tint: 'court' }
    case K.Endure: return { label: 'Wait', win: `Nothing is given away.${league ? ` If Authority is back at ${BIND.leagueEnd}, they may simply go home.` : ''}`, price: `${cap(chanceWords(x.peril))} a year that they take the throne.`, risk: x.peril >= 0.08 ? 'grave' : 'high', badge: 'Wait', tag: 'Court', tint: 'court' }
    case K.Retrench: return info === Rw.Full
      ? { label: 'Keep it shut', win: 'Enough to carry a war. Or to answer whatever comes next.', price: `The court eats into it every year${x.chest > BIND.hoard ? `, and a coup is ${pc(BIND.hoardCoup * (x.chest - BIND.hoard))} likelier` : ''}. It eats a tenth of what lies above ${BIND.eatFrom} years.`, risk: 'some', badge: 'Wait', tag: 'Coin', tint: 'coin' }
      : { label: 'Live on what comes in', win: 'No debt, no sale, no angry towns.', price: 'Whatever comes next must be met without silver.', risk: 'some', badge: 'Wait', tag: 'Coin', tint: 'coin' }
  }
  return null
}
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
/** "They were paid once in living memory (…)": for the cards where the lords are paid; '' the first time. */
export const paidBefore = (x: SeatBind): string => (x.paid ? ` They were paid ${times(x.paid)} in living memory: each time is dearer, and quiets fewer.` : '')

/** What the crown cannot do on card d for want of silver, shown greyed: the price, and what the chest holds. */
export function tooDear(h: History, d: number): { key: number; label: string; tag: string; tint: OptionTint; badge: string; why: string; note: string }[] {
  const x = bindAt(h, d), D = h.seat!.decisions, k = D.kind[d]
  if (!x) return []
  const has = (key: number) => { for (let o = D.optStart[d]; o < D.optStart[d + 1]; o++) if (D.optKey[o] === key) return true; return false }
  const row = (key: number, label: string, sum: number) => ({ key, label, tag: 'Coin', tint: 'coin' as OptionTint, badge: sumBadge(sum), why: 'Too dear', note: `It would take ${revenueWords(sum)}; the chest holds ${x.chest < 0.05 ? 'nothing' : yrs(x.chest)}.` })
  const league = k === DecisionKind.Reckoning && infoOf(h, d) === Rw.League
  if ((k === DecisionKind.Crisis || league) && !has(K.Placate)) { const sum = (league ? leaguePriceOf(x.price) : x.price); if (x.chest < sum) return [row(K.Placate, 'Pay the lords', sum)] }
  if (k === DecisionKind.Reckoning && infoOf(h, d) === Rw.Due && !has(K.PayLenders)) return [row(K.PayLenders, 'Pay them', x.owed)]
  if (k === DecisionKind.Rival && !has(K.Fortify) && x.chest < WORKS) { const r = rivalAt(h, d); if (r && r.c.want >= 0 && r.x.kind === RivalKind.Realm) return [{ ...row(K.Fortify, `Wall ${townWord(h, r.c.want, D.year[d])}`, WORKS), tag: 'Works', tint: 'works' }] }
  if (k === DecisionKind.FreeTown && !has(K.Grant) && x.chest < BIND.charter) return [row(K.Grant, 'Offer it a charter', BIND.charter)]
  return []
}
export { oathOf, overLawOf }

/** What came of a reckoning card's answer, or of an order to go home, by `year` ('' nothing to tell). */
export function reckonCame(h: History, d: number, year: number): string {
  const D = h.seat!.decisions, b = h.seat?.binds
  if (!b || D.chosen[d] < 0) return ''
  const o = D.optStart[d] + D.chosen[d], key = D.optKey[o], next = b.find((_, i) => i > d && D.year[i] > D.year[d]), y = D.year[d] + 1
  let ok: boolean | null = null
  const O = h.orders ?? []
  for (let i = 0; i < O.length; i++) if (O[i].year === y && O[i].actor === D.polity[d] && O[i].kind === D.orderKind[D.orderStart[o]]) ok = h.orderOutcomes?.[i]?.status !== OrderStatus.Failed
  if (key === K.FaceDown) return ok ? `they went home (${y})` : `they did not go (${y})`
  if (D.kind[d] !== DecisionKind.Reckoning) return ''
  switch (key) {
    case K.OpenChest: return 'nobody asked who was paying, and everybody knew'
    case K.ArmLevies: return year < y + BIND.armYears ? 'the levies drill on the green every second week' : 'the spears are back in the barns'
    case K.TakeLoan: return next && next.owed > 0 ? `the silver came, and is due in ${next.due}` : 'the silver came'
    case K.PayLenders: return 'the lenders burnt the paper and bowed'
    case K.GiveCustoms: return 'the lenders’ clerks sit at the harbour now'
    case K.RepudiateDebts: return 'the lenders went away without shouting, which was noticed'
    case K.GrantRights: return ok ? 'the lords signed, and keep their copy in three different churches' : 'too few of the lords would sign it, and the league still stands'
    case K.Placate: case K.Purge: case K.Endure: { const l = next?.league ?? -1; return l < 0 ? 'the league fell apart' : 'the league still stands' }
  }
  return ''
}
