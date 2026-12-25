// lane v10b (link version 10): what a war is worth, in words: all the wars of the realm counted together (sim/history/seat/reckon.ts). AI play-test #9:
// "4 in 10 to win when you strike, 1 in 10 a year later" was two counts of two different wars, and neither card said of which. Now every card of a war
// gives the same two chances: when we are at peace again, more towns than today, and fewer. DOM-free.
import { SeatOptionKey } from '../../../contract.ts'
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

/** "All our wars counted (Vosk and Rise too), " when there are others than the one the card is about ('' none). */
export function countedWords(h: History, x: SeatOutlook, about: number): string {
  const others = x.foes.filter((q) => q !== about)
  return others.length ? `with ${others.length === 1 ? 'the war' : 'the wars'} with ${list(others.map((q) => otherWord(h, q, x.us)))} counted too, ` : ''
}
/** Who else may use the moment ('' none likely). */
export const thirdWords = (h: History, x: SeatOutlook): string => (x.third ? `${cap(otherWord(h, x.third.polity, x.us))}, ${x.third.ally ? 'our own ally' : 'no friend of theirs'}, may use the moment: ${chances(tenths(x.third.chance))} that it attacks us too.` : '')

/** A war we would begin: the odds if the target's friends stay at home, and if one of them comes; one number each, the chances of a loss after them. */
export function strikeOdds(h: History, x: SeatOutlook): string {
  const also = countedWords(h, x, x.target), third = thirdWords(h, x), tail = third ? ` ${third}` : ''
  const a = x.as, b = x.joined
  if (!b || (tenths(a.win) === tenths(b.win) && tenths(a.cost) === tenths(b.cost))) return `${cap(`${also}${bothWords(a)}`)}${b ? ', whether a friend of theirs comes or not' : ''}.${tail}`
  return `${cap(`${also}${chances(tenths(a.win))} that we end with more towns than today`)}; ${tenths(b.win) === tenths(a.win) ? 'as many' : `${tenths(b.win)} in 10`} if ${x.friends.length === 1 ? otherWord(h, x.friends[0], x.us) : 'a friend of theirs'} comes.${tail} That we end with fewer: ${tenths(a.cost)} in 10, or ${tenths(b.cost)}.`
}

/** What an answer does to the whole war: "In the end: more towns 5 in 10, not 4." ('' not counted). */
export function wayWords(x: SeatOutlook, option: number): string {
  const y = x.ways.find((z) => z.option === option)
  if (!y) return ''
  const w = tenths(y.win), w0 = tenths(x.as.win), c = tenths(y.cost), c0 = tenths(x.as.cost)
  if (w === w0 && c === c0) return ` The end of it all: still ${w} in 10 for more towns than today, ${c} for fewer.`
  return ` The end of it all: ${w === w0 ? `still ${w} in 10` : `${w} in 10, not ${w0},`} for more towns than today, ${c === c0 ? c : `${c}, not ${c0},`} for fewer.`
}
void SeatOptionKey
