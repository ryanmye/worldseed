// lane Y3: every option of an ordinary card says what it can win and what it costs, in plain words and with the court's own numbers (AI
// play-test #5: "bold options list only risks; some options are simply worse"). The figures are the decision's own: its HUD row (sim/history/
// seat/hud.ts), the foes and chances recorded with it (seat/foes.ts, choices6.ts), and the constants the orders act by. DOM-free. The
// stories, the rival and the ambition say their own; null where the card's older words still serve.
import { TidingWhy, AmbitionKind, DecisionKind as DK, LandmarkKind, OrderKind, SeatOptionKey as K } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { BARGAIN, charterChance } from '../../../sim/history/seat/bargainParams.ts'
import { FoeRole } from '../../../sim/history/seat/foes.ts'
import { VASSAL, WAR } from '../../../sim/history/polity/params.ts'
import { FIN } from '../../../sim/history/finance/params.ts'
import { ORDERS } from '../../../sim/history/orders/params.ts'
import { commissionBuild } from '../../../sim/history/orders/commission.ts'
import { HUD, hudRowOf } from './hudModel.ts'
import { outlookAt, standWords, wayWords } from './outlook.ts' // lane v10b
import { chanceWords, evenWords, foeRows, sideOf, strengthWords, warOptionWords } from './warWords.ts'
import { marchReason, reasonWords } from './warReasons.ts' // lane words10
import { heirOf, reignAt } from './heirs.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { townBeside } from './freeTown.ts'
import { townPolity } from './callbacks.ts'
import { isStoryKind } from '../stories.ts'
import { tidingAt, tidingLeft } from './tidings.ts' // lane v8a
import { causeBargain } from './aims.ts' // lane v11
import { bindAt, paidBefore, promiseWords } from './bind.ts' // lane Z2
import { BIND, oathOf, overLawOf } from '../../../sim/history/seat/bindParams.ts' // lane Z2

/** What an option can win, and its price. */
export interface Bargain { win: string; price: string }

/** The seat plays by the rules of link version 6 (sim/history/seat/choices6.ts): only then are its ambitions recorded. */
export const weighed = (h: History): boolean => h.seat?.goals !== undefined

const Cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
/** A yearly chance: "3.4% a year", "under 0.1% a year". */
const yearly = (x: number): string => (x < 0.001 ? 'under 0.1% a year' : `${(x * 100).toFixed(x < 0.0995 ? 1 : 0)}% a year`)
const pct = (x: number): string => `${Math.round(Math.max(0, Math.min(1, x)) * 100)}%`
/** "half a year’s revenue", "a quarter of a year’s revenue", "1.5 years’ revenue". */
export function revenueWords(x: number): string {
  const q = Math.round(x * 4) / 4
  if (Math.abs(q - 0.25) < 0.01) return 'a quarter of a year’s revenue'
  if (Math.abs(q - 0.5) < 0.01) return 'half a year’s revenue'
  if (Math.abs(q - 0.75) < 0.01) return 'three quarters of a year’s revenue'
  if (Math.abs(q - 1) < 0.01) return 'a year’s revenue'
  if (Math.abs(q - x) < 0.01) return `${Math.floor(q)}${['', '¼', '½', '¾'][Math.round((q % 1) * 4)]} years’ revenue`
  return `${x.toFixed(1).replace(/\.0$/, '')} years’ revenue`
}

/** The yearly chance of a coup now, and with gold paid (oddsAfter's reckoning: stakes.ts). */
function coups(r: ArrayLike<number>): { now: number; gold: number; held: boolean } {
  const now = r[HUD.Overthrow] || 0
  const e = Math.min(1, r[HUD.Exhaustion] || 0)
  const calm = r[HUD.Crisis] > 0 ? now * (1 + e) / (2 + e) : now
  const held = r[HUD.OvOrders] <= SEAT.placateMul
  return { now, gold: held ? calm : calm * SEAT.placateMul, held }
}

/** lane v11: the chance an ambition's card told of a match (its option's deed row; SeatTiding.deeds). */
function matchAt(h: History, d: number, option: number): number { const D = h.seat!.decisions, q = D.orderTarget[D.orderStart[D.optStart[d] + option]]; return tidingAt(h, d)?.deeds?.find((x) => x.target === q)?.odds ?? 0 }

export function bargain(h: History, d: number, option: number): Bargain | null {
  const D = h.seat!.decisions
  const kind = D.kind[d], info = D.info?.[d] ?? -1, y = D.year[d], us = D.polity[d], subj = D.subject[d]
  if (isStoryKind(kind) || kind === DK.Rival || kind === DK.Ambition || kind === DK.WarTurn) return null
  const row = hudRowOf(h, d)
  if (!row) return null
  const r = row, o = D.optStart[d] + option, key = D.optKey[o], own = D.orderStart[o] === D.orderStart[o + 1]
  const six = weighed(h)
  const T = r[HUD.Treasury]
  const chest = bindAt(h, d) ? '' : Number.isFinite(T) ? // (lane Z2: the chest stands above the options)
    (T < 0.05 ? ' The treasury is empty.' : ` The treasury holds ${T.toFixed(1)} ${T.toFixed(1) === '1.0' ? 'year' : 'years'} of it.`) : ''
  const z = bindAt(h, d) // lane Z2 (link version 7): what binds the crown
  const pays = (x: number, rest = '') => `${Cap(revenueWords(x))}${rest}.${chest}`
  const c = coups(r)
  if (z) c.gold = (c.held ? c.now : c.now * z.cover)
  // (the lords' price, and what they learned from the last time; relief is grain at the old price)
  const lords = z ? z.price : SEAT.placateR, again = z ? paidBefore(z) : ''
  const foes = foeRows(h, d)
  const target = (k: number) => { for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === k) return D.orderTarget[j]; return -1 }
  const name = (q: number) => otherWord(h, q, us)
  const at = townWord(h, D.place[d], y)
  // --- the orders that many cards share ---
  const danger = c.now >= 0.003 // (a coup worth naming)
  const coupLine = danger ? `A coup falls from ${yearly(c.now)} to ${yearly(c.gold)} while the gold is remembered (up to 15 years)` : ''
  // (no coup is tried in a ruler's first two years: rulers/hazards.ts overthrowExposed; what comes after, the court cannot say)
  const reign = us >= 0 ? reignAt(h, us, y) : null, fresh = !danger && reign !== null && y - reign.acceded < 2
  const calm = !danger && fresh ? `Every town is a third calmer. If the new ruler proves weak, the gold cuts the danger of a coup by ${z ? `${Math.round(100 * (1 - z.cover))}%` : 'two thirds'} for fifteen years` : danger ? `${coupLine}, and every town is a third calmer` : 'Every town is a third calmer. No coup is near, so it buys nothing there'
  const purgeOf = (who: string) => ({ win: `No coup for twelve years${c.now >= 0.001 ? ` (${yearly(c.now)} now)` : ''}, and not a coin spent.`, price: `At least 1 chance in 7 that ${who} ${who === 'he' ? 'strikes' : 'strike'} first, and that is the throne lost. It is more under a weak ruler. The army loses a tenth of its strength for as long.${z ? ` Authority −${BIND.purge}.` : ''}` })
  const levy = (use: string): Bargain => ({ win: `Taxes as high as they will go, up to ${FIN.taxMax}× the usual, for ten years. ${use}`, price: 'Every town pays, and every town is angrier for it: the restless ones are the first to rise.' })
  const borrow = (use: string): Bargain => ({ win: `Coin now, up to a war chest’s worth. ${use}`, price: `Lenders ask interest every year${r[HUD.Debt] > 0.05 ? `, and we owe ${r[HUD.Debt].toFixed(1)}× our revenue already` : ''}. A crown that cannot pay is ruined with them.` })
  const peace: Bargain = { win: `${Cap(chanceWords(ORDERS.peaceChance))} each year, once the war is a year old, that it ends.`, price: 'Each side keeps what it holds that day: towns we have lost stay lost.' }
  const unspent = Number.isFinite(T) && T >= 0.05 ? `The treasury keeps its ${T.toFixed(1)} years of revenue` : 'It costs nothing'
  const askAlly = (q: number): Bargain => {
    const a = foes.find((f) => f.role === FoeRole.OurAlly && f.polity === q)
    if (!a || a.join < 0) return { win: `${Cap(name(q))} at our side the next time anyone comes for us, if they will have us.`, price: 'Nothing today. Treaties are slow, and an ally’s wars call on us as well.' }
    return { win: `${Cap(chanceWords(a.join))} that ${name(q)}, ${strengthWords(a.strength)}, swears this year. An ally comes when we are attacked, half the time or better.`, price: 'The oath runs both ways: when they are attacked their envoys will be at our door, and to refuse them is remembered.' }
  }
  const strike = (win: string): Bargain => ({ win, price: `${warOptionWords(h, d) || 'Their friends may come to their aid.'} War wears the realm every year it lasts.` })

  switch (kind) {
    case DK.WarOnUs: {
      const x = sideOf(foes), foe = foes.find((f) => f.role === FoeRole.Target), all = standWords(h, d, subj), lose = foe && !all.win && Number.isFinite(foe.cost) ? foe.cost : -1, gain = foe?.win ?? NaN, as = outlookAt(h, d)?.as, why = as || lose >= 0 ? reasonWords(h, d, as ? as.win >= as.cost : gain >= lose, foe?.strength ?? NaN) : '' // (merge v7: what the war is worth, as before one of ours)
      if (key === K.FightOn) return { win: `No terms, no tribute: what we hold at the end is ours, theirs included.${lose >= 0 ? ` ${Cap(chanceWords(gain))} that we win more towns than we lose.` : ''}${all.win && ` ${all.win}`}`, price: `${all.cost && `${all.cost} `}${lose >= 0 ? `${Cap(chanceWords(lose))} that we lose more towns than we win${evenWords(gain, lose)}. ` : ''}${why && `${why} `}${Number.isFinite(x) ? `They are ${strengthWords(x)}. ` : ''}Towns can fall every year it lasts, and the realm wears thin.` }
      if (key === K.SuePeace) return { ...peace, price: `${peace.price} It costs no coin, and they know that we asked.` }
      if (key === K.OfferTribute) return { win: `${Cap(chanceWords(six ? BARGAIN.submit : SEAT.submitChance))} each year, once the war is a year old, that they take the silver and go home.`, price: `A tenth of what our capital takes in, every year for ${VASSAL.tributeYears} years; and we bow to them.` }
      if (key === K.SeekAlly) { const q = target(OrderKind.Ally), a = foes.find((f) => f.role === FoeRole.OurAlly); if (a && a.join >= 0) return { win: `${Cap(chanceWords(a.join))} that ${name(q)}, ${strengthWords(a.strength)}, takes the field beside us this year.${outlookAt(h, d) ? wayWords(outlookAt(h, d)!, option).replace(' In the end:', ' If they do, in the end:') : ''}`, price: 'Nothing if they refuse. If they come, their next war is ours too.' } }
      return null
    }
    case DK.Opening: {
      if (key === K.Strike) return strike('War this year, on a day we choose and they do not: every town we take is a town of ours.')
      if (key === K.StayOut) return { win: `No one is buried. The levies stay fresh${Number.isFinite(T) && T >= 1 ? `, and the treasury keeps its ${T.toFixed(1)} years of revenue for a war of our own choosing` : ''}.`, price: `${Cap(name(subj))} has time to mend its walls and find friends. Such a chance comes perhaps once in twenty years.` }
      if (key === K.OfferMatch) return { win: 'The two houses joined without a battle; when one line fails, the other may inherit its crown.', price: 'The chance to strike goes by, and their court may take ten years to say no.' }
      if (key === K.SeekAlly) return askAlly(target(OrderKind.Ally))
      return null
    }
    case DK.Heir: {
      const now = r[HUD.Contest] || r[HUD.ContestCalm] || 0, law = info
      const lawHeir = law >= 0 ? heirOf(h, d, law) : null
      // lane Z2: what is said of each of them; a poor ruler is a danger to the throne for as long as he sits on it
      const said = (born: number): string => { if (!z) return ''; for (let i = D.heirStart![d]; i < D.heirStart![d + 1]; i++) if (D.heirBorn![i] === born) return promiseWords(z.promise[i - D.heirStart![d]] ?? 0, y - born, D.heirFlags![i] & 1 ? 'she' : 'he', D.heirFlags![i] & 1 ? 'her' : 'him'); return '' }
      const poor = (born: number): boolean => { if (z) for (let i = D.heirStart![d]; i < D.heirStart![d + 1]; i++) if (D.heirBorn![i] === born) return (z.promise[i - D.heirStart![d]] ?? 0) <= BIND.slow && said(born) !== ''; return false } // (merge v7: the one reason to pass the law's heir over comes first)
      if (key === K.NameHeir && !own) {
        const born = target(OrderKind.Designate), x = heirOf(h, d, born), n = x?.name ?? 'the heir'
        if (born === law) return z
          ? { win: `A disputed succession falls from ${pct(now)} to ${pct(now * SEAT.designateLaw)}, and the new ruler keeps ${BIND.heir - BIND.sworn} Authority more. ${poor(law) ? 'But a poor ruler is weaker in war, and likelier to be overthrown.' : said(law)}`.trimEnd(), price: `${poor(law) ? `${said(law)} ` : ''}Lords swear for gifts: ${revenueWords(oathOf(z.price))}.${chest}` }
          : { win: `The lords swear to ${n} while you live: the chance of a disputed succession falls from ${pct(now)} to ${pct(now * SEAT.designateLaw)}.${y - born < 16 ? ` ${n} is ${y - born}, and would need regents if you died soon.` : ''}`, price: six ? `Lords swear for gifts: ${revenueWords(BARGAIN.oath)}.${chest}` : 'The others of the house are passed over, and know it.' }
        const grown = lawHeir !== null && y - law < 16 && y - born >= 16
        const why = grown ? `${n} is ${y - born} and could rule tomorrow. The law’s heir, ${lawHeir!.name}, is ${y - law}, and a child on the throne means regents.` : x?.child ? `Your own child on the throne, not a cousin the law prefers.` : `${n}, whom you trust, and not the one the law picks.`
        if (z) {
          const at0 = (b: number): number => { for (let i = D.heirStart![d]; i < D.heirStart![d + 1]; i++) if (D.heirBorn![i] === b) return z.promise[i - D.heirStart![d]] ?? 0; return 0 }
          const praise = at0(born) > 0 ? said(born) : '', blame = lawHeir && at0(law) < 0 ? said(law) : ''
          return { win: praise || blame ? `${praise}${blame ? ` Of ${lawHeir!.name}, the law’s choice: ${blame}` : ''}${grown ? ` And ${lawHeir!.name} is ${y - law}.` : ''} A poor ruler is weaker in war, and likelier to be overthrown.`.trimStart() : why, price: `A disputed succession rises from ${pct(now)} to ${pct(now * overLawOf(z.authority))}, and Authority −${BIND.law}. The more the crown is feared, the less they dispute it.` }
        }
        return { win: why, price: `The law says otherwise, and lords who want a quarrel have one: a disputed succession rises from ${pct(now)} to ${pct(now * SEAT.designateOver)}.${six ? ` Gifts for the oath: ${revenueWords(BARGAIN.oath)}.` : ''}` }
      }
      if (key === K.LawDecides) return z
        ? { win: `Nothing is spent, and no one is passed over. ${lawHeir ? `The law picks ${lawHeir.name}, ${y - law === 0 ? 'born this year' : `aged ${y - law}`}. ${said(law)}` : ''}`.trimEnd(), price: `${pct(now)} that the crown is disputed the day you die.` }
        : { win: `No gifts to pay and no one passed over. ${lawHeir ? `The law picks ${lawHeir.name}, ${y - law === 0 ? 'born this year' : `aged ${y - law}`}.` : ''}`.trimEnd(), price: `The doubt stays: ${pct(now)} that the crown is disputed the day you die.` }
      return null
    }
    case DK.Crisis: {
      const open = info < 1000
      if (key === K.Placate) return { win: `${open ? 'The quarrel ends within the year. ' : ''}${calm}.`, price: z ? `${pays(lords, ' in gold')}${again || ' The lords learn that trouble pays: the next time is dearer.'}` : pays(SEAT.placateR, ' in gold, and the lords learn that trouble pays') }
      if (key === K.Purge) return purgeOf(open ? 'the loudest of the lords' : 'the old court')
      if (key === K.SuePeace) return peace
      if (key === K.FightOn) return { win: 'The war is not lost with one man: what the army takes from here is ours.', price: 'A new ruler, an open war and lords who are watching both: it is a poor year to be seen losing.' }
      if (key === K.Endure) return { win: `No lord is paid for shouting. ${unspent}.`, price: (z && open ? `Authority −${BIND.waited}: they see that you wait. ` : '') + (open ? (danger ? `The quarrel runs its course, and while it does a coup is about twice as likely: ${yearly(c.now)}.` : 'The quarrel runs its course, for years perhaps, and every neighbour with an army hears of it.') : `The lords decide by themselves whether the new ruler holds${fresh ? '. They will wait a year or two, and then someone may try' : `: a coup stands at ${yearly(c.now)}`}.`) }
      return null
    }
    case DK.Revolt: {
      const gone = info === 2 || info === 3, name1 = townWord(h, subj, y), { pop } = townBeside(h, subj, us, y)
      const people = pop >= 20 ? `, ${(Math.round(pop / 10) * 10).toLocaleString('en-US')} people,` : ''
      const realm = gone && townPolity(h, subj, y + 1) >= 0
      if (key === K.Placate) return { win: `Every town still ours is a third calmer at once.${r[HUD.Revolt] >= 0.005 ? ` Another rising stands at ${yearly(r[HUD.Revolt])}.` : ''}${danger ? ` ${coupLine}.` : ''}`, price: `${pays(lords, ' in gifts and lifted dues')}${again}${gone ? ` It does not bring ${name1} back.` : ''}` }
      if (key === K.Strike) return strike(`${name1}${people} back under the crown, and the other towns see what leaving costs.`)
      if (key === K.MarchOn) { const t = foes.find((f) => f.role === FoeRole.Town); return { win: `${t ? `${Cap(chanceWords(t.join))} that ` : ''}${name1}${people} is ours again within the year.`, price: `Men die on both sides. ${marchReason(h, d) && `${marchReason(h, d)} `}Beaten, the levies come home worn${z ? `, and Authority −${BIND.beaten}` : ', and the next enemy finds them so'}.` } }
      if (key === K.Crush) return { win: `Walls and a garrison at ${name1}: it will not be lost easily again, to rebels or to a neighbour.`, price: 'Its people build them at spearpoint. What they rose about is still there.' }
      if (key === K.Fortify) return { win: 'Walls at the capital: harder to take, whoever comes.', price: 'It does nothing for the towns that are angry.' }
      if (key === K.Ignore && gone && six) return { win: `${realm ? 'The quarrel is buried: the bad blood between us falls to a third. ' : ''}No one is sent to die for it, and the coin stays home.`, price: `${name1}${people} is lost for good, and the lords have seen you shrug (Authority −${Math.round((BARGAIN.letGoDefer / SEAT.deferFull) * 100)}).` }
      if (key === K.Ignore) return { win: `${unspent}.`, price: `What they rose about is still there${r[HUD.Revolt] >= 0.005 ? `, and another rising stands at ${yearly(r[HUD.Revolt])}` : ''}.` }
      return null
    }
    case DK.Battle: case DK.WarChest: case DK.Default: case DK.Credit: {
      if (key === K.SuePeace || key === K.OfferTerms) return key === K.OfferTerms ? { win: `${Cap(chanceWords(ORDERS.peaceChance))} each year that they sign while we are ahead, and we keep what we have taken.`, price: 'What we have not taken yet, we will not have.' } : peace
      if (key === K.RewardArmy) return { win: `The soldiers drink to you, not to their general.${danger ? ` ${coupLine}.` : ''}`, price: pays(SEAT.placateR) }
      if (key === K.RecallGeneral) { const p = purgeOf('he'); return { win: `The men blame him, and he is gone. ${p.win}`, price: p.price } }
      if (key === K.Placate) return { win: `${calm}.`, price: `${pays(lords)}${again}` }
      if (key === K.Levy) return levy(kind === DK.Default || kind === DK.Credit ? 'It pays the soldiers before it pays anyone else.' : 'It keeps the soldiers paid.')
      if (key === K.Borrow) return borrow(kind === DK.Credit ? 'It covers what is short this year.' : 'The soldiers are paid whatever the harvest.')
      if (key === K.RepudiateDebts) return { win: `Every debt gone at a stroke${r[HUD.Debt] > 0.05 ? `: ${r[HUD.Debt].toFixed(1)}× our yearly revenue` : ''}.`, price: `No one lends to us for some ${FIN.defaultedYears} years, war or no war, and the ruined houses do not forget the name on the seal.` }
      if (key === K.FightOn) return { win: kind === DK.WarChest ? 'No debt and no new taxes, and the war goes on.' : 'The army stays in the field, and the next town may fall to it.', price: kind === DK.WarChest ? 'Unpaid soldiers fight worse and mutter more: a coup is likelier every year they wait.' : 'Another season of dead, and nothing says the next field goes the same way.' }
      if (key === K.Retrench) return { win: 'No debt, no new taxes, no angry towns.', price: kind === DK.WarChest ? `The war must live on what comes in.${chest}` : 'The army shrinks to what the crown can pay, and the lenders wait at the door.' }
      return null
    }
    case DK.Disaster: {
      if (key === K.SendRelief) return { win: `The stricken eat, and every town in the realm is a third calmer for having seen it.${z ? ` Authority +${BIND.gift}.` : ''}${danger ? ` ${coupLine}.` : ''}`, price: pays(SEAT.placateR, ' in grain and silver') }
      if (key === K.MoveCourt) return { win: `The court is out of the ruins and in ${townWord(h, target(OrderKind.Seat), y)}, with its roofs on, if the ruler can be brought to go.`, price: `${Cap(at)} is a capital no more, and the realm is ruled from a smaller town further from some of its borders.` }
      if (key === K.Levy) return levy('It is the only way to pay for carts this treasury cannot.')
      if (key === K.Endure) return { win: `${unspent}.`, price: six ? `${Cap(at)} buries its dead alone and remembers it: it is that much nearer to rising.` : 'The stricken bury their dead and rebuild without the crown, and say so.' }
      return null
    }
    case DK.General: case DK.Houses: {
      if (key === K.Honour || key === K.Placate) return own ? null : { win: `${kind === DK.General ? 'He is given land and a seat near yours, and his officers silver. ' : ''}${danger ? `${coupLine}.` : 'He has less reason to listen to his friends.'}`, price: `${pays(lords)}${again}` }
      if (key === K.Purge) return purgeOf('he')
      if (key === K.Ignore) return { win: `${unspent}, and a good general stays with the army.`, price: `The men go on saying his name. A coup stands at ${yearly(c.now)}.` }
      return null
    }
    case DK.Tidings: { // lane v8a: the shared orders in a quiet year
      const x = tidingAt(h, d), town = x ? townWord(h, x.town, y) : at
      if (!x) return null
      const stays = (sum: number): string => (Number.isFinite(T) ? `Leaves ${Math.max(0, T - sum).toFixed(1)} years of revenue in the chest.` : `${Cap(revenueWords(sum))}.`) // lane v9a: what is left, as the badge says the sum
      if (own) return { win: `${unspent}.`, price: tidingLeft(h, d) }
      const cause = causeBargain(h, d, option) // lane v11
      if (cause) return cause
      if (x.aim) {
        if (key === K.OfferMatch) { const q = target(OrderKind.Marry), m = matchAt(h, d, option); return { win: `${Cap(chanceWords(m))} that ${name(q)} agrees, and the two houses are joined.`, price: `A dowry, ${revenueWords(BARGAIN.dowry)}, whether or not they say yes. It gives their line the same claim on ours.` } }
        if (key === K.MarchOn) { const f = foes.find((z) => z.role === FoeRole.Town); return { win: `${f ? `${Cap(chanceWords(f.join))} that ` : ''}${townWord(h, target(OrderKind.March), y)} falls: it and its taxes ours within the year.`, price: `Men die on both sides. Beaten, the levies come home worn, and Authority −${BIND.beaten}.` } }
        if (key === K.Embrace) return { win: 'Ruler and people at one altar, and the temples stand open to the crown.', price: 'Those who keep the old gods lose their king to the new one, and their priests lead them.' }
        if (key === K.TakeLoan) return { win: `${Cap(revenueWords(BIND.loan))} in the chest this year.`, price: `${Cap(revenueWords(BIND.owed))} to pay back in ${BIND.loanYears} years, on a day with a date.` }
        if (key === K.Levy) return { win: `Taxes up to ${FIN.taxMax}× the usual, for ten years: the chest fills.`, price: `Authority −${BIND.tax}, and every town is angrier for it.` }
      }
      if (key === K.SeekAlly) return askAlly(target(OrderKind.Ally))
      if (key === K.OfferMatch) {
        const q = target(OrderKind.Marry), two = q === x.other && x.why === TidingWhy.HeirGrown, m = two ? x.match2 : x.match, st = two ? x.strength2 : x.why === TidingWhy.HeirGrown ? x.strength : 0
        return { win: `${Cap(chanceWords(m))} that they agree.${st > 0 ? ` ${Cap(name(q))} is ${strengthWords(st)}.` : ''} The two houses are joined then: allies come more easily, and when their line fails ours may claim the crown.`, price: `A dowry, ${revenueWords(BARGAIN.dowry)}, whether or not they say yes.${chest} It gives their line the same claim on ours.` }
      }
      if (key === K.Strike) return strike('War this year, on a day we choose and they do not: every town we take is a town of ours.')
      if (key === K.Commission) { const [lo, hi] = commissionBuild(x.other); return { win: 'It stands when your house is forgotten.', price: `${Cap(revenueWords(SEAT.commissionDown))} now, and ${pct(SEAT.commissionYearly)} of a year’s every year for ${lo} to ${hi} years. One large bill comes half way. A war can end it unfinished.` } }
      if (key === K.ArmLevies) return { win: `The army is ${pct(BIND.armMass - 1)} stronger for ${BIND.armYears} years.`, price: `${stays(BIND.arm)} In ${BIND.armYears} years the drill is forgotten.` }
      if (key === K.OpenChest) return { win: `Authority +${Math.round(Math.min(BIND.openGain, 100 - (z?.authority ?? 0)))}. For ${BIND.openYears} years the danger of a coup is ${pct(1 - BIND.openCover)} less.`, price: stays(BIND.open) }
      if (key === K.Placate) return { win: `${calm}.`, price: stays(SEAT.placateR) }
      if (key === K.Levy) return levy('')
      if (key === K.Crush) return { win: `Walls and a garrison at ${town}: harder to take, for a neighbour or for rebels.`, price: 'Its people carry the stones, for years, and say what they think of it.' }
      if (key === K.Fortify) return { win: 'Walls at the capital: harder to take, whoever comes.', price: 'Years of labour, and nothing for the towns outside them.' }
      if (key === K.Settle) return { win: 'A town of our own people on land no one holds.', price: 'The families who go are families our own fields lose, and nobody guards them there.' }
      if (key === K.ExploreOn) return { win: 'The map grows: new peoples to trade with, and new coasts.', price: 'Ships and men, some of whom will not be back.' }
      if (key === K.MoveCourt) return { win: `The realm is ruled from its largest town, if the ruler can be brought to go.`, price: 'The old capital is a capital no more, and some of the borders are further away.' }
      if (key === K.Quarantine) return { win: 'Fewer ships bring it in, and our ports may never see it.', price: 'The harbours stand still, and the merchants with them.' }
      return null
    }
    case DK.Match:
      if (key === K.Arrange) return { win: 'Two houses joined: allies come more easily, and when their line fails ours may claim the crown.', price: `${six ? `A dowry, ${revenueWords(BARGAIN.dowry)}, whether or not they say yes.` : 'A child of the house goes to live among strangers.'} It gives their line the same claim on ours.` }
      return { win: `${six ? 'The dowry stays home' : 'No one is sent away'}, and no foreign house has a claim on this throne.`, price: 'A border with no kinsman across it.' }
    case DK.Faith: {
      const f = h.faiths?.[subj]?.name ?? 'the new faith'
      return key === K.Embrace ? { win: `Ruler and people at one altar: the followers of ${f} stop praying for another king, and its temples stand open to the crown.`, price: 'Those who keep the old gods lose their king to the new one; they grumble, and their priests lead them.' }
        : { win: 'The old priests, and the lords who feast with them, stay loyal.', price: `${f} grows without you. Its people pray in one house and are ruled from another.` }
    }
    case DK.Crop: case DK.Idea: {
      const x = kind === DK.Crop ? h.species?.[subj]?.name ?? 'the crop' : h.ideas?.[subj]?.name ?? 'it'
      if (own) return { win: six ? `${unspent}.` : 'Nothing is spent.', price: 'It may come by itself in a generation or two, after our neighbours have grown rich on it.' }
      return { win: kind === DK.Crop ? `${Cap(x)} in our fields years sooner: more bread, and richer towns, wherever the soil suits it.` : `${Cap(x)} learned years sooner, about ${ORDERS.ideaMul} times as fast as it would travel alone.`, price: six ? pays(BARGAIN.seed, kind === DK.Crop ? ' for seed and for people who know it' : ' for teachers and their keep') : 'Some years of failed harvests and patient teachers.' }
    }
    case DK.Frontier:
      return key === K.Settle ? { win: 'A town of our own people on land no one holds.', price: 'The families who go are families our own fields lose, and nobody guards them there.' }
        : key === K.ExploreOn ? { win: 'The map grows: new peoples to trade with, and new coasts.', price: 'Ships and men, some of whom will not be back.' }
        : { win: 'Every hand stays on our own fields.', price: 'Someone else will find it.' }
    case DK.FreeTown: {
      const t = foes.find((f) => f.role === FoeRole.Town), { pop } = townBeside(h, subj, us, y), n = townWord(h, subj, y)
      const people = pop >= 20 ? `${(Math.round(pop / 10) * 10).toLocaleString('en-US')} people` : 'its people'
      if (key === K.MarchOn) return { win: `${t ? `${Cap(chanceWords(t.join))} that ${n} falls: ` : ''}${people}, and their taxes, ours within the year.`, price: `${marchReason(h, d) && `${marchReason(h, d)} `}${z ? `Beaten, the levies come home worn, and Authority −${BIND.beaten}. ` : ''}One in ${Math.round(1 / WAR.battle)} dies in both towns, whoever wins, and a town taken by force is slow to forgive.${z ? '' : ' Beaten, the realm is worn by a quarter of what it can bear.'}` }
      if (key === K.Grant && t) return { win: `${Cap(chanceWords(charterChance(t.join) + (z ? (BIND.charterAuth * z.authority) / 100 : 0)))} that its council signs: we wall it, they swear to us. No dead, and a town that came by itself.`, price: `${pays(z ? BIND.charter : BARGAIN.charter)} Half of it is gone even if they say no. ${z ? '' : h.seat!.seat.ambitions?.[0] === AmbitionKind.Unify ? 'It does not count for your ambition: that asks for towns won.' : 'No poet will sing of it.'}` }
      if (key === K.StayOut) return { win: `No dead, nothing spent, and the levies at home if anyone else comes.`, price: `${n} pays us nothing, and stands open to whoever asks next.` }
      return null
    }
    case DK.Patronage: {
      const k = info % 16
      if (info >= 16) {
        const left = 'the work goes on, and they swear not to ask again'
        if (key === K.Commission) return { win: six ? `The masons are paid from the chest: ${left}.` : 'The masons are paid, and the work goes on.', price: pays(asked(h, T, six)) }
        if (key === K.Levy) return { win: `The same, and the towns fill the chest again: ${left}.`, price: `${Cap(revenueWords(asked(h, T, six)))} now, then taxes up to ${FIN.taxMax}× the usual for ten years. The towns will hate the thing before it has a roof.` }
        return { win: `${unspent}.`, price: `The masons go home. What is built stands open to the rain, and what was paid is lost.` }
      }
      const [lo, hi] = commissionBuild(k)
      if (key === K.Commission) return { win: `${k === LandmarkKind.Monument ? 'Your victory in stone' : 'Your name on a great work'}, standing when your house is forgotten${k === LandmarkKind.MarketHall ? ', and merchants under its roof' : k === LandmarkKind.Library ? ', and scholars who come to it from far away' : ''}.`, price: `${Cap(revenueWords(SEAT.commissionDown))} now, ${pct(SEAT.commissionYearly)} of a year’s every year for ${lo} to ${hi} years, ${six ? 'one large bill half way' : 'and the masons will ask for more'}. A war can end it unfinished.${chest}` }
      if (key === K.Placate) return { win: `Friends instead of stone. ${calm}.`, price: `${pays(SEAT.placateR, ' in lands and gifts')} In fifteen years no one will remember it.` }
      return { win: `${unspent}: ${Number.isFinite(T) ? 'enough to carry a war without lenders' : 'a war can be paid for'}.`, price: 'Silver in a vault wins no friends and is on no map.' }
    }
    case DK.AllianceSought: case DK.AllianceMade:
      if (key === K.SeekAlly) return askAlly(target(OrderKind.Ally))
      if (key === K.Decline) return { win: 'We owe nobody a war.', price: `If ${info >= 0 && kind === DK.AllianceSought ? name(info) : 'the great rival'} comes, it comes for us alone.` }
      if (key === K.Honour) return { win: `${Cap(name(subj))} at our side when we are attacked, half the time or better.`, price: 'Their wars will call on us.' }
      if (key === K.Renounce) return { win: `Free hands: their wars are not ours, and their border is no longer sacred to us.`, price: `${Cap(name(subj))} calls it betrayal, and others hear of it: the next oath we offer is worth less.` }
      return null
    case DK.AllyCalls:
      if (key === K.JoinWar) return { win: 'The oath is kept, and what we take from the enemy is ours.', price: strike('').price }
      if (key === K.Renounce) return { win: 'Out of this war, and out of the next.', price: `${Cap(name(subj))} fights alone and will not forget. Other courts write it down.` }
      return { win: 'No one of ours dies in another’s war, and the treaty still stands on paper.', price: `If ${name(subj)} falls, we have one friend fewer, and its enemy one border more.` }
    case DK.Betrayed:
      if (key === K.Avenge) return strike('The traitor pays, in towns.')
      if (key === K.SeekAlly) return askAlly(target(OrderKind.Ally))
      return { win: 'One war at a time.', price: 'They sold us, and nothing happened to them. Others are watching.' }
    case DK.Betrayal:
      return key === K.SeparatePeace ? { win: 'Our war is over within the year or two, and the levies go home.', price: `${Cap(name(subj))} is left alone in the field. It will remember, and our oaths are worth less everywhere.` } : { win: 'Our word is good, and the next ally knows it.', price: `The levies are worn (${pct(r[HUD.Exhaustion] || 0)} of what the realm can bear), and it is not even our war.` }
    case DK.Intelligence: case DK.Bluff: case DK.ColdWar: case DK.Commune:
      if (key === K.Strike || key === K.CallBluff) return strike(kind === DK.Commune ? `${Cap(at)} back under the crown.` : kind === DK.Bluff ? 'They are weaker than they shout, and today we know it.' : 'We move before they are ready.')
      if (key === K.SeekAlly) return askAlly(target(OrderKind.Ally))
      if (key === K.Levy) return levy('Soldiers are bought with it before they are needed.')
      if (key === K.Fortify) return { win: 'Walls at the capital: whoever comes breaks his teeth there first.', price: 'Years of labour, and nothing for the towns outside them.' }
      if (key === K.Renounce) return { win: 'What bound us to them is cut, and the realm sees it.', price: 'They will hate us openly.' }
      if (own) return { win: `${unspent}, and no one is provoked.`, price: kind === DK.Commune ? `${Cap(at)} is gone, and its council sleeps well.` : 'They go on with whatever it was.' }
      return null
    case DK.Plague:
      if (key === K.Quarantine) return { win: 'Fewer ships bring it in, and other ports of ours may never see it.', price: 'The harbours stand still, and the merchants with them.' }
      if (key === K.MoveCourt) return { win: 'The ruler and the heirs are out of the sick streets, if the ruler can be brought to go.', price: 'The old capital is left to its dead, and will be no capital when you come back.' }
      return { win: 'Trade goes on, and the court is seen to stay.', price: 'The sickness goes where the ships go. It does not stop at palace doors.' }
    case DK.Recall:
      return key === K.RecallVictor ? { win: `He is home and harmless, where a coup stands at ${yearly(c.now)} now, and the war likely ends on the border he has reached.`, price: 'The enemy’s capital stays the enemy’s, and his army knows why.' } : { win: 'The enemy’s capital may fall to him, and the war with it.', price: `Every victory is his, not yours. A coup stands at ${yearly(c.now)} already.` }
    case DK.Overlord:
      if (info === 1 || info === 7) return null
      if (key === K.Pay) return { win: 'An overlord defends what is his: we are left in peace, and others think twice.', price: `${info === 3 || info === 6 ? `A tenth of what our capital takes in, for ${VASSAL.tributeYears} years.` : `${pct(VASSAL.share)} of our capital’s grain and revenue each year. A vassal that bows long enough can be swallowed whole.`}` }
      if (key === K.Defy) return { win: 'The tribute stays home, and we bow to no one.', price: `${Cap(name(subj))} may come to collect with an army, and it is the stronger.` }
      return null
  }
  return null
}

/** What the masons ask at an ask's card, in years of revenue (orders/commission.ts overrunCost). */
export function asked(h: History, treasury: number, six = weighed(h)): number {
  const base = six ? BARGAIN.askCost : SEAT.overrunCost, share = six ? BARGAIN.askShare : SEAT.overrunShare
  return Number.isFinite(treasury) ? Math.max(base, share * treasury) : base
}

