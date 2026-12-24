// Throne stories of lane tsA (behind the throne): what several of them read and say alike. Pure reads, as the stories themselves:
// a general's fame is worked out here without the lazy decay the battles system writes down (commanders.ts fameNow).
import { CommanderFate, ReignEnd } from '../../../../contract.ts'
import { BATTLE } from '../../battles/params.ts'
import { RULERS } from '../../rulers/params.ts'
import { eligibleHeirs, pickHeir } from '../../rulers/hazards.ts'
import type { StoryRun, StoryView, StoryWords } from './types.ts'

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const num = (n: number): string => NUM[n] ?? String(n)
export const cap1 = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/** Fame of commander c this year (faded since it was last written down). */
export function fameOf(v: StoryView, c: number): number {
  const B = v.s.bat!
  let f = B.cFame[c]
  for (let y = B.cFameYear[c]; y < v.year; y++) f *= BATTLE.fameDecay
  return f
}

/** The realm's most famous captain in service (not a ruler, not past his command) of at least `min` fame, who fought within `lately` years, or -1. */
export function famed(v: StoryView, min: number, lately: number, kin = false): number {
  const B = v.s.bat
  if (B === null) return -1
  let best = -1, bf = min
  for (let c = B.cPolity.length - 1; c >= 0; c--) {
    if (B.cPolity[c] !== v.p || B.cReign[c] >= 0 || B.cFate[c] !== CommanderFate.Serving || v.year - B.cLast[c] > lately) continue
    if (v.year - B.cBorn[c] >= B.cRetire[c] || (!kin && B.cDyn[c] >= 0 && B.cDyn[c] === v.house)) continue
    const f = fameOf(v, c)
    if (f >= bf) { best = c; bf = f }
  }
  return best
}

/** What the realm knows has become of captain c (CommanderFate; a man past his years of command has retired). */
export function fateOf(v: StoryView, c: number): number {
  const B = v.s.bat!, f = B.cFate[c]
  return f === CommanderFate.Serving && v.year - B.cBorn[c] >= B.cRetire[c] ? CommanderFate.Retired : f
}

/** The reign the story began in ended with the ruler put off the throne, by a kinsman of the house (the house still rules). */
export function toppled(v: StoryView, run: StoryRun): boolean {
  const c = v.R.rCause[run.reign]
  return c === ReignEnd.Overthrown || c === ReignEnd.Deposed
}

/** The largest town of the realm without walls, not the capital (-1). */
export function unwalled(v: StoryView): number {
  let best = -1
  for (const id of v.s.living) if (id !== v.cap && id < v.ps.polity.length && v.ps.polity[id] === v.p && v.ps.walls[id] === 0 && (best < 0 || v.s.pop[id] > v.s.pop[best])) best = id
  return best
}

/** The pool slot (absolute) of the heir the law would pick now, -1. */
export function lawHeir(v: StoryView): number {
  const cog = v.R.cognatic[v.ps.pPeople[v.p]] === 1
  const k = pickHeir(v.R, v.p, v.R.law[v.ps.pPeople[v.p]], cog, v.year)
  return k < 0 ? -1 : v.p * RULERS.heirs + k
}

/** The slots (absolute) of the heirs who could be named now. */
export function heirsNow(v: StoryView): number[] {
  const out: number[] = []
  const n = eligibleHeirs(v.R, v.p, v.year, out, v.R.cognatic[v.ps.pPeople[v.p]] === 1)
  return out.slice(0, n).map((k) => v.p * RULERS.heirs + k)
}

/** A stranger's name by `salt` that is none of `not` (two people of one story never share a name). */
export function nameOther(w: StoryWords, salt: number, female: boolean, ...not: string[]): string {
  for (let t = 0; t < 8; t++) { const n = w.stranger(salt + t * 101, female); if (!not.includes(n)) return n }
  return w.stranger(salt, female)
}

/** The largest town of the realm that is not the capital (-1). */
export function secondTown(v: StoryView): number {
  let best = -1
  for (const id of v.s.living) if (id !== v.cap && id < v.ps.polity.length && v.ps.polity[id] === v.p && (best < 0 || v.s.pop[id] > v.s.pop[best])) best = id
  return best
}
