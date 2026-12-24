// Throne stories, crown and realm (lane tsC: T10, T14, T18, T19): what the realm's own record says of its state, for the triggers
// and the words of a story. Pure reads, and only what the court knows: its accounts, its wars, its dead rulers.
import { AccessionHow, EventType, OrderKind, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { RULERS } from '../../rulers/params.ts'
import { eligibleHeirs, pickHeir } from '../../rulers/hazards.ts'
import { SEAT } from '../params.ts'
import type { StoryOption, StoryView, StoryWords } from './types.ts'

const H = RULERS.heirs

/** The realm's troubles, as bits. */
export const Trouble = {
  /** The crown stopped its payments (6 years), owes more than it holds, owes its soldiers. */
  Default: 1, Empty: 2, Unpaid: 4,
  /** A war lost (8 years), a war on now. */
  Lost: 8, War: 16,
  /** The reign before was short (5 years), did not end quietly; the succession is disputed (this year). */
  Short: 32, Violent: 64, Disputed: 128,
} as const
/** The troubles a reign can mend (the others are how it began). */
export const MENDABLE = Trouble.Default | Trouble.Empty | Trouble.Unpaid | Trouble.Lost | Trouble.War

export const count = (m: number): number => { let n = 0; for (let x = m; x > 0; x >>= 1) n += x & 1; return n }

const quiet = (cause: number): boolean => cause === ReignEnd.Natural || cause === ReignEnd.TermEnded || cause === ReignEnd.Plague || cause === ReignEnd.Reigning

/** The reign before the one now, in the same realm (-1). */
export function before(v: StoryView): number {
  const q = v.R.rPred[v.r]
  return q >= 0 && v.R.rPolity[q] === v.p ? q : -1
}

export function troubles(v: StoryView): number {
  const { s, ps, R, p, year } = v, fin = s.fin
  let m = 0
  if (fin && p < fin.pcap) {
    if (year - fin.lastDefault[p] <= 6) m |= Trouble.Default
    if (fin.treas[p] < 0) m |= Trouble.Empty
    if (fin.unpaid[p] >= 1) m |= Trouble.Unpaid
  }
  if (year - R.lost[p] <= 8) m |= Trouble.Lost
  if (ps.pWars[p] > 0) m |= Trouble.War
  const q = before(v)
  if (q >= 0 && R.rAcc[v.r] === year) {
    if (R.rEnd[q] - R.rAcc[q] <= 5) m |= Trouble.Short
    if (!quiet(R.rCause[q])) m |= Trouble.Violent
  }
  for (let e = v.from; e < s.events.length; e++) if (s.events[e].type === EventType.SuccessionCrisis && s.events[e].value === p) m |= Trouble.Disputed
  return m
}

/** The reign's ruler was put there by the realm itself (its law, its electors, a seizure), not by a stranger. */
export const ownRuler = (v: StoryView): boolean => { const h = v.R.rHow[v.r]; return h === AccessionHow.Inherited || h === AccessionHow.Elected || h === AccessionHow.Usurped }

/** The treasury can bear a gift to the great (Placate's price), as the court reckons it this year. */
export function canPay(v: StoryView): boolean {
  const fin = v.s.fin
  return !fin || v.p >= fin.pcap || fin.revOrd[v.p] <= 0 || fin.treas[v.p] > SEAT.placateR * 1.3 * fin.revOrd[v.p]
}

/** The gift, or with an empty treasury the loan: [what the option orders, 1 a loan]. */
export const payOrBorrow = (v: StoryView): [StoryOption['orders'], number] => canPay(v) ? [[[OrderKind.Placate, v.p, -1]], 0] : [[[OrderKind.Borrow, v.p, -1]], 1]
export const pay = (v: StoryView): StoryOption => ({ key: K.StoryBuy, orders: [[OrderKind.Placate, v.p, -1]] })

/** The heir the law would pick now, of `age` or more: [birth year, a woman], or null. */
export function lawHeir(v: StoryView, age = 5): [number, number] | null {
  const { R, p, year } = v, people = v.ps.pPeople[p], cog = R.cognatic[people] === 1
  if (eligibleHeirs(R, p, year, [], cog) < 1) return null
  const j = pickHeir(R, p, R.law[people], cog, year)
  if (j < 0 || year - R.hBorn[p * H + j] < age) return null
  return [R.hBorn[p * H + j], R.hFemale[p * H + j]]
}

/** The eldest lawful child of the ruler, of `age` or more, that the law lets reign: [birth year, a woman], or null. */
export function ownChild(v: StoryView, age = 5): [number, number] | null {
  const { R, p, year } = v, out: number[] = []
  const n = eligibleHeirs(R, p, year, out, R.cognatic[v.ps.pPeople[p]] === 1)
  let best = -1
  for (let k = 0; k < n; k++) {
    const i = p * H + out[k]
    if (R.hChild[i] !== 1 || R.hParent[i] !== v.r || !R.hLegit[i] || year - R.hBorn[i] < age) continue
    if (best < 0 || R.hBorn[i] < R.hBorn[best]) best = i
  }
  return best < 0 ? null : [R.hBorn[best], R.hFemale[best]]
}

// --- Words -------------------------------------------------------------------------------------------------------------------
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const num = (n: number): string => NUM[n] ?? String(n)
export const years = (n: number): string => n <= 0 ? 'less than a year' : n === 1 ? 'a year' : `${num(n)} years`
export const cap1 = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)
export const listed = (xs: readonly string[]): string => xs.length < 2 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`

/** Someone outside the house: a name, pronouns. */
export function outsider(w: StoryWords, salt: number, female: boolean) { return { name: w.stranger(salt, female), ...w.pronouns(female) } }
