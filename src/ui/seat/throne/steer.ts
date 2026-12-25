// lane Z1: the war in the middle of it (link version 7; sim/history/seat/steer.ts): the card's words, its table of how the war stands, its
// options with what each can win and what it costs, and what came of the answer. DOM-free; everything is read from History.seat.steers, the
// war as our court knew it when the card was dealt.
import { CommanderFate, CommanderTrait, DecisionKind, EventType, OrderKind, SeatOptionKey as K, SteerWhy as Y, TermsKind as Tk } from '../../../contract.ts'
import type { History, SeatSteer } from '../../../contract.ts'
import { STEER, told } from '../../../sim/history/seat/steerParams.ts'
import { VASSAL, WAR } from '../../../sim/history/polity/params.ts'
import { HUD, hudRowOf } from './hudModel.ts'
import { commanderName, traitWord } from '../../battleFormat.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import type { OptionTint } from '../seatFormat.ts'
import { chanceWords, dangerWords, lossRisk, strengthWords } from './warWords.ts'
import { allyWords, reasonWords } from './warReasons.ts' // lane words10
import { outlookAt, standWords, wayWords } from './outlook.ts' // lane v10b
import { revenueWords } from './bargain.ts'
import { rulerTitle } from './callbacks.ts'
import { bindAt, creditWords, debtAt, warCostBadge } from './bind.ts'

/** Years an order to borrow stands (contract.ts, the order kinds' table). */
const BORROW_YEARS = 10
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const list = (xs: readonly string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const num = (x: number) => (x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : Math.round(x)).toLocaleString('en-US')
const numWord = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n)
const pc = (x: number) => `${Math.round(100 * Math.min(1, x))}%`

/** The row behind WarTurn decision d, null for another card. */
export function steerAt(h: History, d: number): SeatSteer | null {
  const D = h.seat?.decisions
  return D && D.kind[d] === DecisionKind.WarTurn ? h.seat!.steers?.[D.info?.[d] ?? -1] ?? null : null
}

interface Who { name: string; he: string; him: string; his: string; king: boolean; age: number; fought: number; won: number }
/** A captain as our court knows them at `year`: the record is counted from the battles until then. */
function who(h: History, c: number, year: number): Who {
  const C = h.commanders, B = h.battles, f = C.female[c] === 1, king = C.reign[c] >= 0
  let fought = 0, won = 0
  for (let b = 0; b < B.count && B.year[b] <= year; b++) if (B.cmdA[b] === c || B.cmdD[b] === c) { fought++; if ((B.winner[b] === 0) === (B.cmdA[b] === c)) won++ }
  return { name: king ? rulerTitle(h.rulers![C.reign[c]]) : commanderName(h, c), he: f ? 'she' : 'he', him: f ? 'her' : 'him', his: f ? 'her' : 'his', king, age: year - C.born[c], fought, won }
}
/** (lane Z1b: what CAPTAIN in seat/steerParams.ts makes of them) */
const TRAIT: Record<number, (w: Who) => string> = {
  [CommanderTrait.Steady]: () => 'A steady hand: neither better nor worse than the army is.',
  [CommanderTrait.Bold]: (w) => `Bold: ${w.he} strikes harder, guards worse, and wears the realm faster.`,
  [CommanderTrait.Cautious]: (w) => `Cautious: ${w.he} guards better, strikes more weakly, and wears the realm less.`,
  [CommanderTrait.Cunning]: (w) => `Cunning: ${w.he} is better against walls, and a little weaker in the open.`,
  [CommanderTrait.Beloved]: (w) => `${cap(w.his)} men love ${w.him} and fight the better for it; it would cost us to send ${w.him} away.`,
}
const record = (w: Who) => (w.fought === 0 ? `${w.he} has never led an army` : `${w.he} has won ${w.won} of ${w.fought} ${w.fought === 1 ? 'field' : 'fields'}`)
const trait = (h: History, c: number) => h.commanders.trait?.[c] ?? 0

export function steerTitle(h: History, d: number): string | null {
  const x = steerAt(h, d)
  if (!x) return null
  const them = otherWord(h, x.foe, x.us), t = x.at >= 0 ? townWord(h, x.at, x.year) : ''
  switch (x.why) {
    case Y.TownLost: return `${t} is lost${x.lost.includes(x.at) ? '' : ' again'}`
    case Y.TownWon: return `${t} is ours${x.won.includes(x.at) ? '' : ' again'}`
    case Y.CaptainLost: return `${cap(who(h, x.at, x.year).name)} is dead`
    case Y.CaptainTaken: return `${cap(who(h, x.at, x.year).name)} is taken`
    case Y.TheirCaptain: return x.captive === x.at ? 'Their captain is in our hands' : 'Their captain is dead'
    case Y.Beaten: return `A field lost to ${them}`
    case Y.ChestEmpty: return `No silver for the war with ${them}`
    case Y.AllyGone: return `${cap(otherWord(h, x.at, x.us))} goes home`
    case Y.Lull: return `The war with ${them} stands still`
    case Y.Worn: return `Tired of the war with ${them}`
    case Y.Again: return `Beaten at ${t} again`
    case Y.Stands: { const n = x.year - h.wars.startYear[x.war]; if (n < 1) return `The realm is torn: ${them}`; return `${n <= 1 ? 'A year' : `${cap(numWord(n))} years`} of war with ${them}` }
  }
  return `The war with ${them}`
}

/** lane v8b: the enemies of our other wars under way at card x. */
function also(h: History, x: SeatSteer): number[] {
  const W = h.wars, out: number[] = []
  for (let w = 0; w < W.count; w++) if (w !== x.war && W.startYear[w] <= x.year && (W.endYear[w] < 0 || W.endYear[w] > x.year) && (W.attacker[w] === x.us || W.defender[w] === x.us)) { const q = W.attacker[w] === x.us ? W.defender[w] : W.attacker[w]; if (q !== x.foe && !out.includes(q)) out.push(q) }
  return out
}
/** The WarTurn card before this one in the same war (null: the first). */
const before = (h: History, x: SeatSteer): SeatSteer | null => { const S = h.seat!.steers!; for (let i = S.length - 1; i >= 0; i--) if (S[i].war === x.war && S[i].year < x.year) return S[i]; return null }

export function steerSituation(h: History, d: number): string | null {
  const x = steerAt(h, d)
  if (!x) return null
  const them = otherWord(h, x.foe, x.us), n = x.year - h.wars.startYear[x.war], was = before(h, x)
  const out: string[] = []
  const at = x.at >= 0 && (x.why === Y.TownLost || x.why === Y.TownWon) ? townWord(h, x.at, x.year) : ''
  // (the same turn does not read twice alike)
  const S = h.seat!.steers!, nth = S.slice(0, S.indexOf(x)).filter((y) => y.why === x.why).length
  const say = (...xs: string[]) => out.push(xs[nth % xs.length])
  switch (x.why) {
    case Y.TownLost: say(`The gates of ${at} were opened from inside, or broken; the stories differ. The men of ${them} hold it now.`, `${at} fell in three days. The men of ${them} are mending the wall they broke, and mean to stay.`, `A cart came in from ${at} with a bed on it, and then forty more carts. The town belongs to ${them}.`); break
    case Y.TownWon: say(`Our men are in ${at}, and the bells were rung here for it.`, `${at} has opened its gates to us. The keys came by messenger, and nobody knows which door they fit.`, `Our flag is on the wall at ${at}. The people there have not looked up at it yet.`); break
    case Y.CaptainLost: { const w = who(h, x.at, x.year); out.push(`${cap(w.name)} was killed in the field at ${w.age}. ${w.fought > 1 ? `${cap(w.he)} had won ${w.won} of ${w.fought} fields for us.` : ''}`.trim()); break }
    case Y.CaptainTaken: { const w = who(h, x.at, x.year); out.push(`${cap(w.name)} was taken alive${w.fought > 1 ? `, after ${w.fought} fields` : ''}. ${cap(them)} feeds ${w.him} well, and waits to hear what ${w.he} is worth to us.`); break }
    case Y.TheirCaptain: { const w = who(h, x.at, x.year); out.push(x.captive === x.at ? `${cap(w.name)}, who led the men of ${them}, sits in our tower and has asked for writing paper.` : `${cap(w.name)}, who led the men of ${them}, was killed.`); break }
    case Y.Beaten: { const w = who(h, x.at, x.year); const lost = [`${cap(w.name)} met the men of ${them} and lost the day`, `The men of ${them} held the field, and ${w.name} did not`, `${cap(w.name)} fought ${them} and came back with fewer men and no news`][nth % 3]; out.push(`${lost}${x.captain === x.at ? [`. ${cap(w.he)} has written to say whose fault it was.`, '. The army is mending its boots.', `. ${cap(w.he)} asks for more men, and does not say how many ${w.he} lost.`][nth % 3] : x.captain < 0 ? `, and has been sent home for it.` : '.'}`); break }
    case Y.ChestEmpty: say(`The paymaster has brought the chest to show that it is empty. The soldiers have not been told.`, `The soldiers were paid in promises this quarter. They have begun to ask who else pays better.`); break
    case Y.AllyGone: out.push(`${cap(otherWord(h, x.at, x.us))} has made its own peace with ${them}. What is left of the war is ours alone.`); break
    case Y.Lull: say(`Nobody has taken a town for some time. Both armies are being fed.`, `The two camps have been looking at each other for so long that they trade in onions.`, `The war goes on in the accounts, where it costs the same every month, and hardly anywhere else.`); break
    case Y.Again: { // lane v8a: the same field lost, with its count
      const B = h.battles, v = townWord(h, x.at, x.year); let n = 0, k = 0
      for (let b = 0; b < B.count; b++) if (B.war[b] === x.war && B.year[b] <= x.year && B.target[b] === x.at) { n++; if ((B.winner[b] === 0) === (B.attacker[b] === x.us)) k++ }
      say(`${cap(numWord(n))} battles have been fought at ${v} in this war, and we have won ${k === 0 ? 'none' : numWord(k)}. The men know every stone of the road there, and the way back.`, `Beaten at ${v} once more: ${numWord(n)} battles there, ${k === 0 ? 'none' : numWord(k)} won. Nobody at court asks any more how it went.`)
      break
    }
    case Y.Stands: { // lane v8a: nothing has turned: the war as it is, in its own figures
      const B = h.battles, w = x.war; let f = 0, k = 0
      for (let b = 0; b < B.count; b++) if (B.war[b] === w && B.year[b] <= x.year) { f++; if ((B.winner[b] === 0) === (B.attacker[b] === x.us)) k++ }
      if (n < 1) { out.push(`A part of the realm has gone over to ${them}, which claims the crown. The towns that are left ask which side the council is on.`); break }
      const field = f === 0 ? 'No battle has been fought yet' : f === 1 ? `One battle has been fought, and ${k ? 'we' : 'they'} won it` : `${cap(numWord(f))} battles have been fought, and we won ${k === 0 ? 'none' : numWord(k)}`
      const towns = x.lost.length + x.won.length === 0 ? 'no town has changed hands' : `the towns taken are ${x.won.length} by us and ${x.lost.length} by them`
      say(`${field}; ${towns}. The council would like to know what the war is for now.`, `${field}; ${towns}. The captains ask for orders before the roads dry.`, `${field}; ${towns}. The bakers have started to ask how long they should bake for an army.`)
      break
    }
    case Y.Worn: say(`Every town has buried someone. ${x.worn >= 1 ? 'The realm cannot carry this another year.' : 'The levies come in late now, and fewer.'}`, 'The last levy was boys and their grandfathers. The captains sent the grandfathers home.'); break
  }
  // lane words10 (AI play-test #11: "Truluk is ours again", and nobody had said it was lost): it fell and came back between two cards
  if (at) { const y = turnedBefore(h, x); if (y >= 0) out.push(x.why === Y.TownWon ? y === x.year ? 'It had fallen to them earlier in the year.' : `It had fallen to them in ${y}.` : y === x.year ? 'We had taken it earlier in the year.' : `We had held it since ${y}.`) }
  // (what the captain believes, and what came of the last thing he believed)
  if (x.captain >= 0) {
    const w = who(h, x.captain, x.year), t = traitWord(h, x.captain)
    const same = was && was.captain === x.captain ? was : null
    let since = ''
    if (same) { const B = h.battles; for (let b = 0; b < B.count; b++) if (B.war[b] === x.war && B.year[b] > same.year && B.year[b] <= x.year && (B.cmdA[b] === x.captain || B.cmdD[b] === x.captain)) { since = `; ${w.he} said ${Math.round(same.belief * 10)} the last time, and ${(B.winner[b] === 0) === (B.cmdA[b] === x.captain) ? 'won' : 'lost'}`; break } }
    out.push(`${cap(w.name)}${t ? `, ${t.startsWith('beloved') ? t : `a ${t} captain`},` : ''} gives us ${inTen(tenth(x.belief))} of winning the next battle${since}.`)
  } else if (n >= 1) out.push('The army has no captain.')
  if (x.terms === null) out.push('This is a war for the realm itself: there is nobody to send envoys to.')
  if (x.next >= 0 && x.falls >= 0.1) out.push(`If they come again they come for ${townWord(h, x.next, x.year)}${x.next === capital(h, x.us, x.year) ? `, our capital: ${dangerWords(x.falls)}` : `: ${chanceWords(x.falls)}`} that it falls next year.`)
  const other = also(h, x)
  if (other.length) out.push(`We fight ${list(other.map((q) => otherWord(h, q, x.us)))} as well, with the same ${x.men > 0 ? num(x.men) : ''} men.`.replace(/ {2}/, ' '))
  if (x.peril >= 0.45 && x.men > 1.15 * x.foeMen) out.push('We have more men, but ours have far to march, and theirs are already there.')
  if (x.gate >= 0.1 && x.next !== capital(h, x.us, x.year)) out.push(`They hold towns next to our capital: ${dangerWords(x.gate)} that they take it before the war is over.`)
  const ally = allyWords(h, d, strengthWords)
  if (ally) out.push(ally)
  return out.join(' ')
}
/** The year in which the town of card x had last changed hands before this turn of the same war (-1: this is the first). */
function turnedBefore(h: History, x: SeatSteer): number {
  const ys = h.events.filter((e) => e.type === EventType.Conquered && e.value === x.war && e.settlement === x.at && e.year <= x.year).map((e) => e.year)
  return ys.length > 1 ? ys[ys.length - 2] : -1
}
function capital(h: History, p: number, y: number): number {
  const P = h.polities?.[p]
  let c = -1
  if (P) for (let i = 0; i < P.capitals.length && P.capitalYears[i] <= y; i++) c = P.capitals[i]
  return c
}

/** How the war stands, a row each: the label, ours, theirs (cardModel.ts CardModel.war; the screen draws it as a small table). */
export interface WarStand { title: string; us: string; them: string; rows: { label: string; us: string; them: string; /** lane words10: nothing to tell yet, or told beside the odds: under Details. */ quiet?: true }[] }
/** Debts, in years of revenue, from which the table of a war says what it is fought with. */
const CREDIT = 0.5
/** Wear from which it is worth a row at first sight. */
const WORN = 0.2
export function steerStand(h: History, d: number): WarStand | null {
  const x = steerAt(h, d)
  if (!x) return null
  const debt = debtAt(h, d), n = x.year - h.wars.startYear[x.war], towns = (ids: readonly number[]) => (ids.length === 0 ? 'none' : ids.length <= 2 ? list(ids.map((t) => townWord(h, t, x.year))) : `${ids.length} towns`)
  return {
    title: `Year ${n + 1}${x.dead >= 10 ? `, ${num(x.dead)} dead${x.men > 0 && x.dead > 0.4 * (x.men + x.foeMen) ? ', townsfolk too' : ''}` : ''}`, us: 'We', them: cap(otherWord(h, x.foe, x.us)),
    rows: [
      { label: 'Have taken', us: towns(x.won), them: towns(x.lost), ...(x.won.length + x.lost.length === 0 ? { quiet: true as const } : {}) },
      ...(x.men > 0 ? [{ label: 'Can field', us: `${num(x.men)} men`, them: `perhaps ${num(x.foeMen)}` }] : []),
      ...(also(h, x).length ? [{ label: 'Also at war', us: list(also(h, x).map((q) => cap(otherWord(h, q, x.us)))), them: '', ...(outlookAt(h, d) ? { quiet: true as const } : {}) }] : []), // lane v8b (AI play-test #8: 140 men against 54, six towns lost, and no word of the second war)
      { label: 'Are worn', us: pc(x.worn), them: pc(x.foeWorn), ...(Math.max(x.worn, x.foeWorn) < WORN ? { quiet: true as const } : {}) },
      ...(debt >= CREDIT ? [{ label: 'Owe', us: `${debt.toFixed(1)} yr revenue`, them: 'not known' }] : []), // (merge v7: a war fought on credit says so)
    ],
  }
}

/** STEER told(), undone: the odds of the strike behind the chance that a town falls. */
const untold = (y: number): number => { const z = Math.min(0.999, Math.max(0.001, y)); return 1 / (1 + Math.exp(-(0.42 + Math.log(z / (1 - z))) / 0.93)) }
/** The chance of the next battle by the rules' own count (seat/steer.ts rowOf `field`), from the year with another captain or with hired men. */
export function fieldOf(y: { take: number; aim: number; falls: number }): number {
  const go = y.aim >= 0 && y.take > 0, come = y.falls > 0, w = untold(y.take), l = untold(y.falls)
  return Math.min(0.95, Math.max(0.05, go && come ? (w + 1 - l) / 2 : go ? w : come ? 1 - l : 0.5))
}
/** A chance in tenths: 0 where the count knows no better than its floor. */
const tenth = (p: number): number => (p <= 0.055 ? 0 : Math.min(9, Math.max(1, Math.round(p * 10))))
const inTen = (n: number): string => (n === 0 ? 'less than 1 chance in 10' : `about ${n} chance${n === 1 ? '' : 's'} in 10`)
/**
 * lane v8b (AI play-test #8: "about 1 chance in 10 of winning the next battle", and neither the new captain nor the hired men said what it would be
 * with them): the next battle with captain `c` or hired men (-1) beside what it is without. The plain count, not a captain's own belief, and of the
 * next battle only: what it makes of the war nobody has shown.
 */
function battleWords(x: SeatSteer, c: number, who: string): string {
  const y = x.as.find((z) => z.c === c)
  if (!y) return ''
  const a = tenth(fieldOf(y)), b = tenth(x.field)
  return ` The next battle: ${a === b ? `${inTen(a)}, with ${who} or without` : `${inTen(a)} with ${who}, ${b === 0 ? 'less than 1' : b} without`}.`
}

/** lane Z1b: what the next year is with captain `c`, or with hired men (-1), beside what it is now ('' where a tenth would not show it). */
function yearWords(h: History, x: SeatSteer, c: number, who: string): string {
  const y = x.as.find((z) => z.c === c), n = (p: number) => Math.min(9, Math.max(p < 0.05 ? 0 : 1, Math.round(p * 10)))
  if (!y) return ''
  const out: string[] = [], not = (a: number, b: number) => (n(a) === n(b) ? ', as now' : `, not ${n(b)}`)
  if (y.aim >= 0 && n(y.take) > 0) out.push(`about ${n(y.take)} chance${n(y.take) === 1 ? '' : 's'} in 10 that we take ${townWord(h, y.aim, x.year)} next year${y.aim === x.aim ? not(y.take, x.take) : ''}`)
  if (x.next >= 0 && x.next !== capital(h, x.us, x.year) && (n(y.falls) > 0 || n(x.falls) > 0)) out.push(`${out.length ? n(y.falls) : n(y.falls) === 0 ? 'hardly any chance' : `about ${n(y.falls)} chance${n(y.falls) === 1 ? '' : 's'} in 10`} that ${townWord(h, x.next, x.year)} falls${out.length ? '' : ' next year'}${not(y.falls, x.falls)}`)
  const battle = battleWords(x, c, who), town = out.length ? ` The year with ${who}: ${out.join('; ')}.` : ''
  return / or without\.$/.test(battle) && /, not /.test(town) ? town + battle : battle + town // (the figure that changes stands first: a short card shows one)
}

export interface SteerOption { label: string; win: string; price: string; risk: string; badge: string; tag: string; tint: OptionTint }
/** (lane Z1b: of the chance that comes true, SeatSteer.falls: the old steps, 0.6, 0.4 and 0.15 of the strike's own odds, told by the same measure) */
const danger = (x: number) => (x >= 0.45 ? 'grave' : x >= 0.3 ? 'high' : x >= 0.13 ? 'some' : 'low')

/** lane v10b: the graver of two risk words. */
const worse = (a: string, b: string): string => { const W = ['low', 'some', 'high', 'grave']; return W.indexOf(a) >= W.indexOf(b) ? a : b }

export function steerOption(h: History, d: number, option: number): SteerOption | null {
  const x = steerAt(h, d)
  if (!x) return null
  const D = h.seat!.decisions, o = D.optStart[d] + option, key = D.optKey[o], y = x.year
  const r = hudRowOf(h, d), T = r ? r[HUD.Treasury] : NaN
  const debt = debtAt(h, d)
  const chest = Number.isFinite(T) ? ` The treasury holds ${T.toFixed(1)}${debt >= 0.1 ? `, and we owe ${debt.toFixed(1)} already` : ''}.` : ''
  const all = outlookAt(h, d), end = all ? wayWords(all, option) : '', stand = standWords(h, d, x.foe, x.won.length ? (x.won.length <= 2 ? list(x.won.map((t) => townWord(h, t, x.year))) : `${x.won.length} towns`) : '') // lane v10b; lane words10
  const why = reasonWords(h, d, all ? all.as.win >= all.as.cost : x.take >= x.falls, x.men > 0 ? x.foeMen / x.men : NaN) // lane words10
  const target = D.orderStart[o] < D.orderStart[o + 1] ? D.orderTarget[D.orderStart[o]] : -1
  const kept = x.won.filter((t) => !(key === K.SeekTerms && x.terms?.town === t)) // (a town given up in the terms does not stay ours)
  const lost = list(x.lost.slice(0, 3).map((t) => townWord(h, t, y))) + (x.lost.length > 3 ? ` and ${x.lost.length - 3} more` : ''), won = list(kept.slice(0, 3).map((t) => townWord(h, t, y))) + (kept.length > 3 ? ` and ${kept.length - 3} more` : '')
  const people = (t: number) => { const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval))), n = h.population[q * S + t]; return n >= 20 ? ` (${num(n)} people)` : '' }
  switch (key) {
    case K.PressOn: {
      const lent = (h.orders ?? []).some((q) => q.kind === OrderKind.Borrow && q.actor === x.us && q.year <= x.year && x.year < q.year + BORROW_YEARS)
      const credit = creditWords(bindAt(h, d), h.wars.attacker[x.war] === x.us, debt, (h.seat!.rules ?? 0) >= 8 && !lent) // lane v8b; merge v8: the limit of link version 8, while no order to borrow stands
      const falls = x.next >= 0 && x.falls >= 0.1 ? `${cap((x.next === capital(h, x.us, y) ? dangerWords : chanceWords)(x.falls))} that ${townWord(h, x.next, y)} falls next year.` : 'Another year of dead.'
      const spent = (credit ? ` ${credit}` : '') + (x.worn >= 0.5 ? ` We are ${pc(x.worn)} worn; at 100% the war ends as it stands that day.` : '')
      if (x.line) return { label: 'Keep to the line', win: `The line stands until ${x.line} at the latest, and each quiet year there are ${chanceWords(x.quits).replace('about ', '')} that they go home.${stand.win && ` ${stand.win}`}`, price: [stand.cost, stand.cost && why, falls, stand.cost ? '' : why].filter(Boolean).join(' ') + spent, risk: worse(danger(Math.max(x.falls, x.gate * 0.75)), all ? lossRisk(all.as.cost) : 'low'), badge: 'Wait', tag: 'War', tint: 'works' }
      return { label: 'Press on', win: (x.foeWorn >= 0.5 && x.foeWorn > x.worn ? `They are ${pc(x.foeWorn)} worn, more than we are: they may break first.` : `${x.captain < 0 ? 'The lords will find the army a captain. ' : ''}No terms, no silver: what we hold at the end is ours.`) + (stand.win && ` ${stand.win}`), price: [stand.cost, stand.cost && why, stand.cost && falls !== 'Another year of dead.' ? '' : falls, stand.cost ? '' : why].filter(Boolean).join(' ') + spent, risk: worse(danger(Math.max(x.falls, x.gate * 0.75)), all ? lossRisk(all.as.cost) : 'low'), badge: warCostBadge(h.wars.attacker[x.war] === x.us), tag: 'War', tint: 'war' }
    }
    case K.SeekTerms: {
      const t = x.terms
      if (!t) return null
      const at = t.town >= 0 ? townWord(h, t.town, y) : ''
      const L: Record<number, [string, string, string]> = {
        [Tk.AsWeStand]: ['Offer peace as things stand', x.lost.length ? `${lost} ${x.lost.length === 1 ? 'stays' : 'stay'} theirs.` : x.won.length ? 'We take no more.' : 'Nobody has won anything, and people will ask what it was for.', 'Peace'],
        [Tk.WePay]: ['Offer peace, and silver', `${cap(revenueWords(t.price))}, if they sign.${chest}${x.lost.length ? ` ${lost} ${x.lost.length === 1 ? 'stays' : 'stay'} theirs.` : ''}`, `−${t.price} yr revenue`],
        [Tk.WeCede]: [`Offer peace, and ${at}`, `${at}${people(t.town)} is theirs${x.lost.length ? `, and so is what they took` : ''}.`, '−1 town'],
        [Tk.WeBow]: ['Offer peace, and bow to them', `A tenth of what our capital takes in, every year for ${VASSAL.tributeYears} years.`, 'Tribute'],
        [Tk.TheyPay]: ['Ask for silver to end it', 'What we have not taken, we will not have.', `+${t.price} yr revenue`],
        [Tk.TheyCede]: [`Ask for ${at} to end it`, 'The rest of what we might have taken stays theirs.', '+1 town'],
      }
      const [label, price, badge] = L[t.kind]
      const gain = t.kind === Tk.TheyPay ? ` They pay ${revenueWords(t.price)}.` : t.kind === Tk.TheyCede ? ` ${at}${people(t.town)} is ours without a blow.` : ''
      const keep = kept.length ? ` ${won} ${kept.length === 1 ? 'stays' : 'stay'} ours.` : ''
      const home = t.home >= 0 ? ` ${cap(who(h, t.home, y).name)} rides home with our envoys, which helps.` : ''
      return { label, win: `${cap(chanceWords(t.chance))} that they sign this year${t.all ? ', and their friends with them' : ''}, and swear to ${WAR.truce} years of truce.${gain}${keep}${home}`, price, risk: t.kind === Tk.WeCede || t.kind === Tk.WeBow ? 'some' : 'low', badge, tag: 'Diplomacy', tint: 'diplomacy' }
    }
    case K.ChangeCaptain: {
      const w = who(h, target, y), old = x.captain >= 0 ? who(h, x.captain, y) : null
      const loved = x.captain >= 0 && trait(h, x.captain) === CommanderTrait.Beloved
      return { label: old?.king ? `Come home, and give the army to ${w.name}` : `Give the army to ${w.name}`, win: `${w.name}, ${w.age}${traitWord(h, target) ? `, ${traitWord(h, target)}` : ', steady'}: ${record(w)}. ${TRAIT[trait(h, target)]?.(w) ?? ''}${yearWords(h, x, target, w.him)}${end}`, price: old === null ? 'The lords had someone else in mind.' : old.king ? `${cap(old.name)} is seen to come home with the war unfinished.` : loved ? `${cap(old.name)}’s men will not like it, and they are armed.` : `${cap(old.name)} loses the army, and tells everyone why ${old.he} should not have.`, risk: w.fought === 0 ? 'some' : 'low', badge: 'New captain', tag: 'War', tint: 'war' }
    }
    case K.HoldLine: {
      const away = list(x.beyond.map((t) => townWord(h, t, y) + people(t)))
      return { label: `Hold the line, and give up ${list(x.beyond.map((t) => townWord(h, t, y)))}`, win: `Behind the line ${told(x.behind) < 0.08 ? 'nothing of ours is in much danger' : `the next town falls with ${chanceWords(told(x.behind))} a year${x.falls > told(x.behind) + 0.05 ? `, not ${chanceWords(x.falls).replace('about ', '')}` : ''}`}, and the war wears us half as much. Each quiet year there are ${chanceWords(x.quits).replace('about ', '')} that they go home.${end}`, price: `${away} ${x.beyond.length === 1 ? 'is' : 'are'} theirs, at once. We attack no more for as long as we hold, up to ${STEER.lineYears} years.`, risk: danger(Math.max(x.gate / STEER.line, told(x.behind))), badge: `−${x.beyond.length} town${x.beyond.length === 1 ? '' : 's'}`, tag: 'War', tint: 'works' }
    }
    case K.Borrow: return { label: 'Borrow for the war', win: 'The soldiers are paid, whatever the taxes bring.', price: `A debt with interest: up to a year’s war at a time, for up to ten years${debt >= 0.1 ? `, beside the ${debt.toFixed(1)} years’ revenue we owe` : ''}.`, risk: 'some', badge: 'Debt', tag: 'Coin', tint: 'coin' } // lane v8a
    case K.HireMen: return { label: 'Hire soldiers', win: `Our army is ${Math.round(100 * (STEER.hired - 1))}% stronger for ${STEER.hireYears} years.${yearWords(h, x, -1, 'them')}${end}`, price: `${cap(revenueWords(x.hire))}.${chest} Then they go home, whoever is winning.`, risk: 'some', badge: `−${x.hire} yr revenue`, tag: 'Coin', tint: 'coin' }
    case K.RansomOurs: { const w = who(h, x.captive, y); return { label: `Buy ${w.name} back`, win: `${cap(w.name)} has the army again by spring; ${record(w)}. ${TRAIT[trait(h, x.captive)]?.(w) ?? ''}`, price: `${cap(revenueWords(x.ransom))}, and they will spend it on the war.${chest}`, risk: 'low', badge: `−${x.ransom} yr revenue`, tag: 'Coin', tint: 'coin' } }
    case K.SellTheirs: { const w = who(h, x.captive, y); return { label: `Sell ${w.name} back to them`, win: `${cap(revenueWords(x.ransom))} for one ${w.he === 'she' ? 'woman' : 'man'}.${chest}`, price: `${cap(w.he)} will lead them again; ${record(w)}. And we have one thing fewer to bargain with.`, risk: 'some', badge: `+${x.ransom} yr revenue`, tag: 'Coin', tint: 'coin' } }
  }
  return null
}

/** What came of WarTurn card d's answer by `year`, for the "Because you…" line ('' nothing to tell). */
export function steerCame(h: History, d: number, year: number): string {
  const x = steerAt(h, d)
  if (!x || x.key < 0) return ''
  const them = otherWord(h, x.foe, x.us), W = h.wars, end = W.endYear[x.war] >= 0 && W.endYear[x.war] <= year ? W.endYear[x.war] : -1
  const y1 = Math.min(end >= 0 ? end : year, x.key === K.HireMen ? x.year + STEER.hireYears : year)
  let lost = 0, won = 0
  const P = new Set([...x.lost])
  for (const e of h.events) if (e.type === EventType.Conquered && e.value === x.war && e.year > x.year + (x.key === K.HoldLine ? 1 : 0) && e.year <= y1) { if (P.has(e.settlement) || x.won.includes(e.settlement) === false && ownerBefore(h, e.settlement, e.year) === x.foe) won++; else lost++ }
  const towns = `${lost ? `${lost} town${lost === 1 ? '' : 's'} of ours fell` : ''}${lost && won ? ', and ' : ''}${won ? `${won} town${won === 1 ? ' was' : 's were'} taken from them` : ''}`
  switch (x.key) {
    case K.SeekTerms: return x.done ? `they signed (${x.year + 1})` : `${them} sent our envoys home (${x.year + 1})`
    case K.PressOn: return towns || (end >= 0 ? '' : 'no town has changed hands since')
    case K.HoldLine: return lost ? `the line did not hold: ${towns}` : end >= 0 ? `the line held, and they went home (${end})` : 'the line has held so far'
    case K.HireMen: return x.done === false ? 'the chest could not pay them, and they did not come' : towns ? `the hired men came: ${towns}` : 'the hired men came, ate, and saw no town change hands'
    case K.ChangeCaptain: { if (x.pick < 0) return ''; const w = who(h, x.pick, y1), f = fields(h, x.pick, x.war, x.year, y1); return f[0] === 0 ? `${w.name} has the army, and has not fought yet` : `${w.name} won ${f[1]} of ${f[0]} field${f[0] === 1 ? '' : 's'}${gone(h, x, y1) || ' so far'}` }
    case K.RansomOurs: return x.done === false ? 'the chest could not pay it' : `${who(h, x.captive, year).name} came home thinner, and took the army back`
    case K.SellTheirs: return x.done === false ? 'they would not pay' : `they paid, and ${who(h, x.captive, year).name} leads them again`
  }
  return ''
}
/** lane v8b (AI play-test #8: the captain we chose was never heard of again): what became of the captain put in by card x, and who has the army ('' still leads). */
function gone(h: History, x: SeatSteer, year: number): string {
  const C = h.commanders, B = h.battles, c = x.pick, y = C.fateYear[c]
  let next = -1
  for (let b = 0; b < B.count; b++) { const l = B.attacker[b] === x.us ? B.cmdA[b] : B.defender[b] === x.us ? B.cmdD[b] : -1; if (B.war[b] === x.war && B.year[b] > x.year && B.year[b] <= year && l >= 0) next = l }
  const now = next >= 0 && next !== c ? `; ${who(h, next, year).name} led after ${who(h, c, year).him}` : ''
  if (y < 0 || y > year || C.fate[c] === CommanderFate.Serving) return now
  const f = C.fate[c] === CommanderFate.Slain ? 'was killed' : C.fate[c] === CommanderFate.Taken ? 'was taken' : C.fate[c] === CommanderFate.Dismissed ? 'was sent home by the lords' : C.fate[c] === CommanderFate.Retired ? 'left the army' : 'is ours no more'
  return ` and ${f} (${y})${now}`
}
function ownerBefore(h: History, t: number, year: number): number {
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor((year - 1) / h.snapshotInterval)))
  return h.polity[q * N + t]
}
function fields(h: History, c: number, w: number, from: number, to: number): [number, number] {
  const B = h.battles
  let n = 0, won = 0
  for (let b = 0; b < B.count; b++) if (B.war[b] === w && B.year[b] > from && B.year[b] <= to && (B.cmdA[b] === c || B.cmdD[b] === c)) { n++; if ((B.winner[b] === 0) === (B.cmdA[b] === c)) won++ }
  return [n, won]
}

/** The terms our envoys carried that ended war w, a sentence for its report ('' none). */
export function termsSentence(h: History, w: number): string {
  for (const x of h.seat?.steers ?? []) {
    if (x.war !== w || x.key !== K.SeekTerms || !x.done || !x.terms) continue
    const t = x.terms, them = otherWord(h, x.foe, x.us), at = t.town >= 0 ? townWord(h, t.town, x.year) : ''
    return `Our envoys ended it: ${t.kind === Tk.AsWeStand ? 'each side kept what it held' : t.kind === Tk.WePay ? `we paid ${revenueWords(t.price)}` : t.kind === Tk.WeCede ? `we gave up ${at}` : t.kind === Tk.WeBow ? `we bowed to ${them}` : t.kind === Tk.TheyPay ? `${them} paid us ${revenueWords(t.price)}` : `${them} gave us ${at}`}.`
  }
  return ''
}
