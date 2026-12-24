// lane Z2: what binds a crown (link version 7; sim/history/seat/bind.ts): the words of the reckoning cards (a full chest, an empty one, the
// lenders' day, the lords' league), of the two ways to get a thing done (coin buys, Authority commands), and of what moved Authority. DOM-free;
// everything is read from History.seat.binds, the crown as its own court reckoned it when the card was dealt.
import { BindWhy as Y, DecisionKind, LandmarkKind, OrderStatus, ReckonWhy as Rw, SeatOptionKey as K } from '../../../contract.ts'
import type { History, SeatBind } from '../../../contract.ts'
import { BIND, lordsCarry, oathOf, overLawOf } from '../../../sim/history/seat/bindParams.ts'
import { FIN } from '../../../sim/history/finance/params.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { commissionBuild } from '../../../sim/history/orders/commission.ts'
import { polityWord, townWord, workWord } from '../seatFormat.ts'
import type { OptionTint } from '../seatFormat.ts'
import { chanceWords } from './warWords.ts'
import { revenueWords } from './bargain.ts'
import { reignAt } from './heirs.ts'
import { rivalNow, rivalWho } from './rival.ts'

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const pc = (x: number) => `${Math.round(100 * x)}%`
const yrs = (x: number) => { const t = x.toFixed(1).replace(/\.0$/, ''); return `${t} ${t === '1' ? 'year' : 'years'}` }
/** "−1¼ yr" as the badges write a sum. */
export const sumBadge = (x: number, sign = '−'): string => { const q = Math.round(x * 4) / 4, w = Math.floor(q), f = ['', '¼', '½', '¾'][Math.round((q - w) * 4)]; return `${sign}${w || !f ? w : ''}${f} yr revenue` }

/** What bound the crown at decision d (null: a link before version 7, or another seat). */
export const bindAt = (h: History, d: number): SeatBind | null => h.seat?.binds?.[d] ?? null
const reckon = (h: History, d: number): SeatBind | null => (h.seat?.decisions.kind[d] === DecisionKind.Reckoning ? bindAt(h, d) : null)
const infoOf = (h: History, d: number) => h.seat!.decisions.info?.[d] ?? -1

const WHY: Record<Y, string> = {
  [Y.NewRuler]: 'a new ruler', [Y.WarWon]: 'a war won', [Y.WarLost]: 'a war lost', [Y.Default]: 'debts not paid', [Y.Paid]: 'the lords paid again', [Y.Waited]: 'a quarrel waited out',
  [Y.Faced]: 'the lords faced down', [Y.Defied]: 'an order defied', [Y.Tax]: 'heavy taxes', [Y.Purge]: 'arrests', [Y.Law]: 'the law passed over', [Y.Work]: 'a great work finished', [Y.Gift]: 'gifts',
  [Y.Sold]: 'offices sold', [Y.Rights]: 'rights signed away', [Y.Capital]: 'the capital lost', [Y.Bowed]: 'the knee bent', [Y.Unpaid]: 'soldiers unpaid', [Y.Beaten]: 'a march beaten', [Y.Left]: 'an order not carried out',
}
/** "a new ruler −12, a war won +9": what moved Authority since the last card ('' nothing). */
export function movedWords(x: SeatBind): string {
  const xs = x.moved.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3)
  return xs.map(([w, n]) => `${WHY[w]} ${n > 0 ? '+' : '−'}${Math.abs(n)}`).join(', ')
}
/** What Authority does as it stands, for the meter's explanation. */
export function authorityWhy(x: SeatBind, body: string): string {
  const now = [
    x.obey >= 1 ? 'The lords carry out what you order.' : `Wars, marches, walls and taxes you order are carried out ${chanceWords(x.obey)}.`,
    x.kept >= 0.01 ? `${pc(x.kept)} of the taxes never reaches you.` : '',
    `Told to go home, quarrelling lords obey ${chanceWords(x.face)}.`,
    x.authority < BIND.leagueFrom ? 'They may swear a league against the throne.' : '',
  ].filter(Boolean).join(' ')
  return `Authority is what your word is worth without silver. ${now} It falls with every new ruler, lost wars, broken debts, orders defied and matters left to ${body}; it comes back with years, victories, great works and gifts.`
}
/** What the chest does as it stands. */
export function chestWhy(x: SeatBind): string {
  return `${x.chest < 0 ? 'The soldiers’ pay is behind.' : `The chest holds ${yrs(x.chest)} of revenue.`} The court eats a tenth of whatever lies above ${BIND.eatFrom} years, every year. A full chest makes the lords dearer${x.chest > BIND.hoard ? ', and is worth a throne: a coup is likelier while it stands above four' : ''}.${x.owed > 0 ? ` We owe ${yrs(x.owed)}, due in ${x.due}.` : ''}`
}
/** The chest in a few words for the meter: "Chest 4.2", "Chest empty". */
export const chestShort = (x: SeatBind): string => (x.chest < 0.05 ? 'empty' : `${x.chest.toFixed(1)} yr`)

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
      return `${say(`The treasurer has asked for a second room. There are ${yrs(x.chest)} of revenue in the first, and everyone at court knows the number.`, `A page was caught in the treasury, only looking. ${cap(yrs(x.chest))} of revenue lie there, and half the court has found a reason to walk past the door.`, `${cap(yrs(x.chest))} of revenue lie in the vault. The lords speak of roofs that leak, the captains of spears, the bishops and the masons of heaven.`)} ${rival ? `${cap(rivalWho(h, rival, y).short)} is said to know the number too. ` : ''}It will not stay as it is: the court eats a tenth of it every year, and the lords ask more of a crown that has more.`
    }
    case Rw.Empty: return `${say('The paymaster turned the chest over and knocked on the bottom.', 'The treasurer has begun to answer letters by candle-end, to save the candles.', 'There is a mouse in the treasury, and nothing else.')} ${x.chest < 0 ? 'The soldiers’ pay is behind, and they have begun to say so. ' : `${x.chest < 0.1 ? 'Nothing' : `${pc(x.chest)} of a year’s revenue`} is left. `}${x.kept >= 0.05 ? `${pc(x.kept)} of what the towns pay never reaches us. ` : ''}Until it fills again there is no silver for the lords, for envoys or for a war.`
    case Rw.Due: return `${say('Three men in good plain coats are waiting in the hall. They have been offered wine, and would rather not.', 'The lenders have come in person, with the paper, and a second copy of the paper.')} We borrowed ${revenueWords(BIND.loan)}${x.put ? `, and have put them off ${x.put === 1 ? 'once' : 'twice'} already` : ''}. They want ${revenueWords(x.owed)}, and the chest holds ${x.chest < 0.05 ? 'nothing' : yrs(x.chest)}.`
    case Rw.League: {
      const n = leagueAge(h, d)
      const how = `${cap(chanceWords(x.peril))} a year that they take the throne: and that is the end of this house.`
      if (n > 0) return `The league of ${x.league} still stands, and more seals hang from it now. Its men no longer lower their voices in the corridor. ${how}`
      return `${say(`The great lords of ${us} met in a barn, for want of a roof they could all agree on, and swore to stand together against ${r ? `${r.female ? 'Queen' : 'King'} ${r.name}` : 'the throne'}.`, `Eleven lords of ${us} have put their seals to one paper. The steward, who was asked to be the twelfth, has brought us a copy.`)} Authority stands at ${Math.round(x.authority)}: they do not fear the crown. ${how}`
    }
  }
  return null
}

export interface ReckonOption { label: string; win: string; price: string; risk: string; badge: string; tag: string; tint: OptionTint }

/** The option that orders the lords home, on whatever card it stands. */
export function faceOption(x: SeatBind, league: boolean): ReckonOption {
  return {
    label: 'Order them home', tag: 'Command', tint: 'court', badge: `Authority ${Math.round(x.authority)}`,
    win: `${cap(chanceWords(x.face))} that they obey${league ? ' and the league is over' : ', and the quarrel with it is over'}: Authority +${BIND.faced}. It costs no coin, and a coup is less likely for ${BIND.faceYears} years.`,
    price: `If they do not, Authority −${BIND.defied}${league ? ', and they come the sooner' : ', and it drags on two years more'}.`,
    risk: x.face >= 0.75 ? 'low' : x.face >= 0.55 ? 'some' : 'high',
  }
}

export function reckonOption(h: History, d: number, option: number): ReckonOption | null {
  const D = h.seat!.decisions, o = D.optStart[d] + option, key = D.optKey[o], b = bindAt(h, d)
  if (b && key === K.FaceDown) return faceOption(b, infoOf(h, d) === Rw.League && D.kind[d] === DecisionKind.Reckoning)
  const x = reckon(h, d)
  if (!x) return null
  const info = infoOf(h, d), league = info === Rw.League
  switch (key) {
    case K.OpenChest: return { label: 'Open the chest to the lords', win: `Authority +${BIND.openGain}, and a coup two fifths less likely for ${BIND.openYears} years: they were given it, and did not have to ask.`, price: `${cap(revenueWords(BIND.open))}, in lands, offices and a very long dinner.`, risk: 'low', badge: sumBadge(BIND.open), tag: 'Coin', tint: 'coin' }
    case K.ArmLevies: return { label: 'Arm and drill the levies', win: `The army is ${pc(BIND.armMass - 1)} stronger for ${BIND.armYears} years, at home and abroad.`, price: `${cap(revenueWords(BIND.arm))}. Spears rust, and in ${BIND.armYears} years it is spent.`, risk: 'low', badge: sumBadge(BIND.arm), tag: 'War', tint: 'war' }
    case K.ForgiveTaxes: return { label: 'Forgive the towns a year’s taxes', win: `Every town is half as restless at once, and Authority +${BIND.forgiveGain}.`, price: `${cap(revenueWords(BIND.forgive))}. By next harvest they will call it their due.`, risk: 'low', badge: sumBadge(BIND.forgive), tag: 'Coin', tint: 'coin' }
    case K.Commission: { const [lo, hi] = commissionBuild(x.work), t = D.orderTarget[D.orderStart[o]]; return { label: `Build ${workWord(x.work)} at ${townWord(h, t, D.year[d])}`, win: `${x.work === LandmarkKind.Monument ? 'Your victory in stone' : 'Your name on a great work'}: Authority +${BIND.work} when it is finished, in ${lo} to ${hi} years.`, price: `${cap(revenueWords(SEAT.commissionDown))} now, ${pc(SEAT.commissionYearly)} of a year’s every year, and one large bill half way. A war can end it unfinished.`, risk: 'some', badge: `${sumBadge(SEAT.commissionDown)}…`, tag: 'Works', tint: 'works' } }
    case K.TakeLoan: return { label: 'Borrow from the lenders', win: `${cap(revenueWords(BIND.loan))}, in the chest by spring.`, price: `They want ${revenueWords(BIND.owed)} back in ${BIND.loanYears} years, on a day that is written down. A crown that does not pay loses Authority ${BIND.refused} and gets no loan for a generation.`, risk: 'some', badge: sumBadge(BIND.loan, '+'), tag: 'Coin', tint: 'coin' }
    case K.SellOffices: return { label: 'Sell offices and dues', win: `${cap(revenueWords(BIND.offices))}, today.`, price: `${pc(BIND.officesShare)} of the revenue goes to the buyers for ${BIND.officesYears} years, and Authority −${BIND.sold}.`, risk: 'some', badge: sumBadge(BIND.offices, '+'), tag: 'Coin', tint: 'coin' }
    case K.Levy: return { label: 'Raise taxes', win: `Taxes up to ${FIN.taxMax}× the usual, for ten years, and nothing to pay back.`, price: `Authority −${BIND.tax}, and every town is angrier: the restless ones rise first.`, risk: 'some', badge: 'Unrest', tag: 'Coin', tint: 'coin' }
    case K.PayLenders: return { label: 'Pay them', win: 'The paper is burnt, and they will lend again.', price: `${cap(revenueWords(x.owed))}. The chest holds ${yrs(x.chest)}.`, risk: 'low', badge: sumBadge(x.owed), tag: 'Coin', tint: 'coin' }
    case K.RenewLoan: return { label: 'Ask for more time', win: `${BIND.renewYears} more years before they come back.`, price: `They will want ${revenueWords(x.owed * BIND.renew)} then.${x.put + 1 >= BIND.renewMost ? ' They will not wait a third time.' : ''}`, risk: 'some', badge: 'Debt', tag: 'Coin', tint: 'coin' }
    case K.GiveCustoms: return { label: 'Give them the customs', win: 'The debt is gone, and not a coin leaves the chest.', price: `${pc(BIND.customs)} of the revenue is theirs for ${BIND.customsYears} years.`, risk: 'some', badge: `−${pc(BIND.customs)} revenue`, tag: 'Coin', tint: 'coin' }
    case K.RepudiateDebts: return { label: 'Send them away unpaid', win: `The chest keeps its ${yrs(Math.max(0, x.chest))}, and we owe nobody.`, price: `Authority −${BIND.refused}, and no one lends to us for ${BIND.loanAgain} years. Lords who hear of it wonder what their own papers are worth.`, risk: 'high', badge: 'Credit', tag: 'Coin', tint: 'coin' }
    case K.GrantRights: return { label: 'Sign their charter', win: 'The league is over the day the ink is dry.', price: `${pc(BIND.rightsShare)} of the revenue is theirs for two generations, and Authority −${BIND.rights}.`, risk: 'some', badge: 'Rights', tag: 'Court', tint: 'court' }
    case K.Placate: return { label: 'Buy them out of it', win: `${cap(chanceWords(BIND.leaguePaid))} that enough of them take it and the league falls apart. A coup is ${pc(1 - x.cover)} less likely while the gold is remembered.`, price: `${cap(revenueWords(x.price * BIND.leaguePay))}.${x.paid ? ` They were paid ${times(x.paid)} in living memory: each time is dearer, and quiets fewer.` : ''}`, risk: 'some', badge: sumBadge(x.price * BIND.leaguePay), tag: 'Coin', tint: 'coin' }
    case K.Purge: return { label: 'Arrest its leaders', win: 'The league is over, and no coup for twelve years.', price: `At least 1 chance in 7, more under a weak ruler, that they strike first; and that is the throne lost. The army is a tenth weaker, Authority −${BIND.purge}.`, risk: 'high', badge: 'Risk', tag: 'Court', tint: 'court' }
    case K.Endure: return { label: 'Wait', win: `Nothing is given away.${league ? ` If Authority is back at ${BIND.leagueEnd}, they may simply go home.` : ''}`, price: `${cap(chanceWords(x.peril))} a year that they take the throne.`, risk: x.peril >= 0.08 ? 'grave' : 'high', badge: 'Wait', tag: 'Court', tint: 'court' }
    case K.Retrench: return info === Rw.Full
      ? { label: 'Keep it shut', win: 'Enough to carry a war, or to answer whatever comes next.', price: `A tenth of it is eaten every year${x.chest > BIND.hoard ? `, and a coup is ${pc(BIND.hoardCoup * (x.chest - BIND.hoard))} likelier while it is there to be taken` : ''}.`, risk: 'some', badge: 'Wait', tag: 'Coin', tint: 'coin' }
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
  if ((k === DecisionKind.Crisis || league) && !has(K.Placate)) { const sum = x.price * (league ? BIND.leaguePay : 1); if (x.chest < sum) return [row(K.Placate, 'Pay the lords', sum)] }
  if (k === DecisionKind.Reckoning && infoOf(h, d) === Rw.Due && !has(K.PayLenders)) return [row(K.PayLenders, 'Pay them', x.owed)]
  if (k === DecisionKind.FreeTown && !has(K.Grant) && x.chest < BIND.charter) return [row(K.Grant, 'Offer it a charter', BIND.charter)]
  return []
}
export { oathOf, overLawOf }

/** What came of a reckoning card's answer, or of an order to go home, by `year` ('' nothing to tell). */
export function reckonCame(h: History, d: number, year: number): string {
  const D = h.seat!.decisions, b = h.seat?.binds
  if (!b || D.chosen[d] < 0) return ''
  const o = D.optStart[d] + D.chosen[d], key = D.optKey[o], next = b.find((x, i) => i > d && D.year[i] > D.year[d]), y = D.year[d] + 1
  let ok: boolean | null = null
  const O = h.orders ?? []
  for (let i = 0; i < O.length; i++) if (O[i].year === y && O[i].actor === D.polity[d] && O[i].kind === D.orderKind[D.orderStart[o]]) ok = h.orderOutcomes?.[i]?.status !== OrderStatus.Failed
  if (key === K.FaceDown) return ok ? `they went home (${y})` : `they did not go (${y})`
  if (D.kind[d] !== DecisionKind.Reckoning) return ''
  switch (key) {
    case K.OpenChest: return 'nobody asked who was paying, and everybody knew'
    case K.ArmLevies: return year < y + BIND.armYears ? 'the levies drill on the green every second week' : 'the spears are back in the barns'
    case K.ForgiveTaxes: return 'the towns lit bonfires, and asked about next year'
    case K.TakeLoan: return next && next.owed > 0 ? `the silver came, and is due in ${next.due}` : 'the silver came'
    case K.SellOffices: return 'the new men sit in the old offices, and collect for themselves'
    case K.PayLenders: return 'the lenders burnt the paper and bowed'
    case K.RenewLoan: return 'the lenders wrote a larger number on the same paper'
    case K.GiveCustoms: return 'the lenders’ clerks sit at the harbour now'
    case K.RepudiateDebts: return 'the lenders went away without shouting, which was noticed'
    case K.GrantRights: return 'the lords keep their copy in three different churches'
    case K.Placate: case K.Purge: case K.Endure: { const l = next?.league ?? -1; return l < 0 ? 'the league fell apart' : 'the league still stands' }
  }
  return ''
}
