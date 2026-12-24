// Throne stories, the blood (lane tsB): what the family stories share: who is who in the house's pool of heirs, kin words that
// match the record, and small pieces of prose. Pure reads, as the stories themselves (types.ts).
import { EventType, OrderKind, ReignEnd } from '../../../../contract.ts'
import { RULERS } from '../../rulers/params.ts'
import { eligibleHeirs } from '../../rulers/hazards.ts'
import { shelterOf } from '../../rulers/claimants.ts'
import type { StoryOrder, StoryRun, StoryView, StoryWords } from './types.ts'

export const H = RULERS.heirs
export const ADULT = RULERS.majority

/** What someone of the house is to a ruler. */
export const Kin = { Child: 0, Sibling: 1, ParentSib: 2, Nibling: 3, Cousin: 4, Far: 5 } as const

const WORDS: readonly (readonly [string, string])[] = [['son', 'daughter'], ['brother', 'sister'], ['uncle', 'aunt'], ['nephew', 'niece'], ['cousin', 'cousin'], ['kinsman', 'kinswoman']]
export const kinWord = (k: number, female: boolean): string => (WORDS[k] ?? WORDS[Kin.Far])[female ? 1 : 0]

/** A person of the house as a story remembers them: born, a woman (0/1), kin to the ruler it was read for. */
export interface Member { born: number; female: number; kin: number; slot: number }

/** The kinship to reign r of someone whose parent is reign `parent` (-1: a brother or sister of a house's founder), read from the reigns' own parents. */
export function kinOf(v: StoryView, r: number, parent: number): number {
  const R = v.R, me = (x: number) => (x >= 0 ? R.rPerson?.[x] ?? x : -1), up = (x: number) => (x >= 0 ? me(R.rParent[x]) : -2)
  const a = me(parent), mine = up(me(r))
  if (a >= 0 && R.rDyn[a] !== R.rDyn[r]) return Kin.Far // (one brought into the house from another: T5)
  if (a >= 0 && a === me(r)) return Kin.Child
  if (a === mine) return Kin.Sibling
  if (mine >= 0 && a === up(mine)) return Kin.ParentSib
  if (a >= 0 && up(a) === mine) return Kin.Nibling
  if (a >= 0 && mine >= 0 && up(a) === up(mine)) return Kin.Cousin
  return Kin.Far
}

/** The living members of the house's pool (legitimate only), the eldest first, by their kinship to reign r. */
export function members(v: StoryView, r = v.r): Member[] {
  const out: Member[] = [], R = v.R
  for (let j = 0; j < R.hN[v.p]; j++) {
    const i = v.p * H + j
    if (R.hDeath[i] > v.year && R.hLegit[i]) out.push({ born: R.hBorn[i], female: R.hFemale[i], kin: kinOf(v, r, R.hParent[i]), slot: j })
  }
  return out.sort((a, b) => a.born - b.born)
}

/** The member born in `born` is alive and still counted (-1 no; else the pool slot). */
export function living(v: StoryView, born: number, female: number): number {
  const R = v.R
  for (let j = 0; j < R.hN[v.p]; j++) { const i = v.p * H + j; if (R.hBorn[i] === born && R.hFemale[i] === female && R.hDeath[i] > v.year) return j }
  return -1
}

/** The scheduled year of a member's death, kept by a story that outlives the pool (a full pool drops the ruler's nephews for his children): only ever compared with the year at hand. */
export const lifeOf = (v: StoryView, slot: number): number => v.R.hDeath[v.p * H + slot]
/** The member is known to be dead: by the pool, or, no longer in it, by the year kept when the story began. */
export function deadNow(v: StoryView, born: number, female: number, life: number): boolean {
  const R = v.R
  for (let j = 0; j < R.hN[v.p]; j++) { const i = v.p * H + j; if (R.hBorn[i] === born && R.hFemale[i] === female) return R.hDeath[i] <= v.year }
  return life <= v.year
}
/** "his" / "hers", standing alone. */
export const own = (x: { he: string }): string => (x.he === 'she' ? 'hers' : 'his')

/** The law would take this slot for an heir (women only where the people let them). */
export function lawful(v: StoryView, slot: number): boolean {
  const out: number[] = []
  const n = eligibleHeirs(v.R, v.p, v.year, out, v.R.cognatic[v.ps.pPeople[v.p]] === 1)
  for (let j = 0; j < n; j++) if (out[j] === slot) return true
  return false
}

/** An event of this year of the seat's realm (its polity id in `value`), as SuccessionCrisis. */
export function eventNow(v: StoryView, type: number): boolean {
  for (let e = v.from; e < v.s.events.length; e++) { const x = v.s.events[e]; if (x.type === type && x.value === v.p) return true }
  return false
}
export const contestedNow = (v: StoryView): boolean => eventNow(v, EventType.SuccessionCrisis)

/** How reign r ended was violent (overthrown, deposed, in battle, in a sack). */
export const violentEnd = (cause: number): boolean => cause === ReignEnd.Overthrown || cause === ReignEnd.Deposed || cause === ReignEnd.Battle || cause === ReignEnd.Sack

/** The towns taken in war since `since` that the realm still holds. */
export function townsWon(v: StoryView, since: number): number {
  const ev = v.s.events, own = new Set<number>()
  for (let e = ev.length - 1; e >= 0 && ev[e].year >= since; e--) { const x = ev[e]; if (x.type === EventType.Conquered && x.settlement < v.ps.polity.length && v.ps.polity[x.settlement] === v.p) own.add(x.settlement) }
  return own.size
}

export const placate = (v: StoryView): StoryOrder[] => [[OrderKind.Placate, v.p, -1]]
export const purge = (v: StoryView): StoryOrder[] => [[OrderKind.Purge, v.p, -1]]
export const levy = (v: StoryView): StoryOrder[] => [[OrderKind.Levy, v.p, -1]]
export const designate = (v: StoryView, born: number): StoryOrder[] => [[OrderKind.Designate, v.p, born]]

/** The last card, if its answer has not been read into data[at] yet (each card once). */
export function fresh(run: StoryRun, at: number): StoryRun['cards'][number] | null {
  const n = run.cards.length
  if ((run.data[at] ?? 0) >= n) return null
  run.data[at] = n
  return run.cards[n - 1]
}
const NO_CARD: StoryRun['cards'][number] = { d: -1, stage: -1, key: -1, year: -1, data: [], effects: [] }
export const lastCard = (run: StoryRun): StoryRun['cards'][number] => run.cards[run.cards.length - 1] ?? NO_CARD
/** The key taken at stage `stage` (-1 none), a failed order's too. */
export const keyAt = (run: StoryRun, stage: number): number => run.cards.find((c) => c.stage === stage)?.key ?? -1

const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
/** A number in words up to ninety-nine. */
export const num = (n: number): string => (n < 20 ? ONES[n] ?? String(n) : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : String(n))
export const years = (n: number): string => (n === 1 ? 'one year' : `${num(n)} years`)
export const cap1 = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)
/** "a" / "an" before a number in words. */
export const an = (t: string): string => (/^(eight|eleven|a|e|i|o|u)/i.test(t) && !/^(one|un[aeiou])/i.test(t) ? `an ${t}` : `a ${t}`)

/** The strongest neighbour at odds with the realm that its people know (-1): who shelters its exiles (rulers/claimants.ts). */
export function shelter(v: StoryView): number {
  const C = v.s.know
  return shelterOf(v.ps, v.p, (q) => { const k = v.s.people[v.ps.pCapital[q]]; return k === v.k || C.contact[v.k * C.P + k] >= 0 })
}

/** The ruler now, for the cards of a story that outlives a reign: writes the birth year and the sex into data[at], data[at + 1] (0: still the ruler it began with). */
export function noteRuler(v: StoryView, run: StoryRun, at: number): void {
  const same = v.r === run.reign
  run.data[at] = same ? 0 : v.R.rBorn[v.r]
  run.data[at + 1] = same ? 0 : v.R.rFemale[v.r]
}
export const rulerNow = (w: StoryWords, a: readonly number[], at: number): { name: string; he: string; him: string; his: string } =>
  a[at] ? { name: w.crowned(a[at], a[at + 1] === 1), ...w.pronouns(a[at + 1] === 1) } : { name: w.name, he: w.he, him: w.him, his: w.his }

/** Someone of the house whom the cards called by the given name, once crowned: "Aru, crowned as Tika," (the name alone when it is the same); `end` '' where the sentence stops there. */
export const asCrowned = (w: StoryWords, born: number, female: boolean, end = ','): string => { const k = w.kin(born, female), c = w.crowned(born, female); return k === c ? k : `${k}, crowned as ${c}${end}` }

/** The ruler before, as the cards name them; one of the same name as the ruler now is told apart. */
export const former = (w: StoryWords): string => (!w.before || w.before.split(' ')[1] === w.name ? `the last ${/^Queen/.test(w.before) ? 'queen' : 'king'}` : w.before)
