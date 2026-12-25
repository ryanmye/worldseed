// lane v10b (link version 10): what a war is worth, in words: all the wars of the realm counted together (sim/history/seat/reckon.ts). AI play-test #9:
// "4 in 10 to win when you strike, 1 in 10 a year later" was two counts of two different wars, and neither card said of which. Now every card of a war
// gives the same two chances: when we are at peace again, more towns than today, and fewer. DOM-free.
import type { History, Outlook, SeatOutlook } from '../../../contract.ts'
import { otherWord } from '../seatFormat.ts'

/** The reckoning on decision d (null: none, or an older link). */
export const outlookAt = (h: History, d: number): SeatOutlook | null => h.seat?.outlooks?.find((x) => x.d === d) ?? null
/** A chance in tenths, never 0 nor 10. */
export const tenths = (p: number): number => Math.min(9, Math.max(1, Math.round(p * 10)))
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const list = (xs: readonly string[], or = 'and') => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${or} ${xs[xs.length - 1]}`)
const chances = (n: number) => `about ${n} chance${n === 1 ? '' : 's'} in 10`
/** "about 4 chances in 10 that we end with more towns than today, and 3 that we end with fewer". */
export const bothWords = (o: Outlook): string => `${chances(tenths(o.win))} that we end with more towns than today, and ${tenths(o.cost)} that we end with fewer`

/** "the war with Vosk counted too, " when there are others than the one the card is about ('' none): the card names one enemy, the chances are of them all. */
export function countedWords(h: History, x: SeatOutlook, about: number): string {
  const others = x.foes.filter((q) => q !== about)
  return others.length ? `${others.length === 1 ? 'the war' : 'the wars'} with ${list(others.map((q) => otherWord(h, q, x.us)))} counted too, ` : ''
}
/** Who else may use the moment ('' none likely). No number: in the three checks such a realm was told at 6 in 10 and came 5 times in 17 (runs/v10odds). */
export const thirdWords = (h: History, x: SeatOutlook): string => (x.third ? `${cap(otherWord(h, x.third.polity, x.us))}, ${x.third.ally ? 'our own ally' : 'no friend of theirs'}, may use the moment and attack us too.` : '')

/** A war we would begin: the odds if the target's friends stay at home, and if one of them comes; one number each, the chances of a loss after them. */
export function strikeOdds(h: History, x: SeatOutlook): string {
  const also = countedWords(h, x, x.target), third = thirdWords(h, x), tail = third ? ` ${third}` : ''
  const a = x.as, b = x.joined
  if (!b || (tenths(a.win) === tenths(b.win) && tenths(a.cost) === tenths(b.cost))) return `${cap(`${also}${bothWords(a)}`)}${b ? ', whether a friend of theirs comes or not' : ''}.${tail}`
  return `${cap(`${also}${chances(tenths(a.win))} that we end with more towns than today`)}; ${tenths(b.win) === tenths(a.win) ? 'as many' : `${tenths(b.win)} in 10`} if ${x.friends.length === 1 ? otherWord(h, x.friends[0], x.us) : 'a friend of theirs'} comes.${tail} That we end with fewer: ${tenths(a.cost)} in 10${tenths(a.cost) === tenths(b.cost) ? ' either way' : `, or ${tenths(b.cost)}`}.`
}

/**
 * A war under way or declared on us, as it stands: what fighting on may win, and what it may cost (both '' without a reckoning). lane words10 (AI play-test
 * #11: 9 chances in 10 at the strike, two towns won, and then 7 "than today": winning read as losing): `won`, the towns this war has won so far, are
 * named, and the chances are said to count from now.
 */
export function standWords(h: History, d: number, about: number, won = ''): { win: string; cost: string } {
  const x = outlookAt(h, d)
  if (!x) return { win: '', cost: '' }
  if (won) return { win: `${won} won so far. From here, ${countedWords(h, x, about)}${chances(tenths(x.as.win))} that we end with more towns still.`, cost: `${cap(chances(tenths(x.as.cost)))} that we end with fewer than now.` }
  return { win: `${cap(`${countedWords(h, x, about)}${chances(tenths(x.as.win))} that we end with more towns than today`)}.`, cost: `${cap(chances(tenths(x.as.cost)))} that we end with fewer.` }
}
/** What an answer does to the whole war: "In the end: more towns 5 in 10, not 4; fewer 2." ('' not counted). */
export function wayWords(x: SeatOutlook, option: number): string {
  const y = x.ways.find((z) => z.option === option)
  if (!y) return ''
  const w = tenths(y.win), w0 = tenths(x.as.win), c = tenths(y.cost), c0 = tenths(x.as.cost)
  if (w === w0 && c === c0) return ` In the end: more towns ${w} in 10, fewer ${c}, as without.`
  return ` In the end: more towns ${w} in 10${w === w0 ? '' : `, not ${w0}`}; fewer ${c}${c === c0 ? '' : `, not ${c0}`}.`
}

/** War is declared on us by a friend of the realm we struck: the war it grew out of ('' it did not). */
export function cameFor(h: History, d: number): string {
  const D = h.seat!.decisions, W = h.wars, p = D.polity[d], q = D.subject[d], y = D.year[d]
  for (let w = 0; w < W.count; w++) {
    if (W.attacker[w] !== q || W.defender[w] !== p || W.startYear[w] !== y) continue
    const of = W.ally?.[w] ?? -1
    return of >= 0 && W.attacker[of] === p ? `It comes to the aid of ${otherWord(h, W.defender[of], p)}, on whom we made war${W.startYear[of] === y ? ' this year' : ` in ${W.startYear[of]}`}.` : ''
  }
  return ''
}
