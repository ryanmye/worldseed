// rulers: the heirs of houses driven from a throne (throne stories T5 and T11, lane tsB; plans/THRONE_STORIES_SPLIT.md).
//
// When a usurper's or a conqueror's new house takes a throne the pool of heirs is the new house's (system.ts newHouseAccede), and the old
// house's heirs were forgotten. rememberExiles keeps them: memory only, no draw, no event, nothing in the History, so every
// history without the two orders below is unchanged (G0). A row is never removed (its index is an order's target).
//
//   ExileRises p -> row   the exile comes home with an army. One draw decides (riseChance); the exile wins at the year's succession pass
//                         (exileReturns): the reign ends Deposed, the old house holds the throne again (AccessionHow.Claimed).
//   ExileHome p -> row    the exile is taken into the ruling house (a marriage, an adoption): one more heir in p's pool.
//
// Every draw comes from its own stream, 'history-claimants', made when first needed: never from 'history-rulers'.
import { AccessionHow, ReignEnd } from '../../../contract.ts'
import { createRng } from '../../rng.ts'
import type { Rng } from '../../rng.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import type { RulerState } from './state.ts'
import { deathYear } from './state.ts'
import { RULERS } from './params.ts'

const H = RULERS.heirs

export const CLAIM = {
  /** The chance an exile's rising wins: base + host x how much stronger the realm that helps is (its people over ours, at most 2) + weak x (1 - ability) + crisis. */
  base: 0.14, host: 0.12, weak: 0.5, crisis: 0.12, min: 0.08, max: 0.6,
  /** The new reign opens unsettled for this many years (as a crisis). */
  unsettled: 3,
  /** Heirs who may come back: at most this old when driven out. */
  maxAge: 45,
} as const

export interface Exile {
  /** The realm, the house driven out, the last reign it held there, the year. */
  polity: number
  house: number
  reign: number
  year: number
  born: number
  female: number
  /** The reign of the parent (-1 none). */
  parent: number
  /** Scheduled year of death, as the pool had it. */
  death: number
  /** 1 once home (in the pool), risen or beaten: no order can use the row again. */
  spent: number
}

export interface ClaimState {
  rng: Rng | null
  rows: Exile[]
  /** Per polity: the row whose rising won this year, until the succession pass. */
  won: Map<number, number>
}
export const createClaims = (): ClaimState => ({ rng: null, rows: [], won: new Map() })

const rngOf = (s: HistoryState, c: ClaimState): Rng => (c.rng ??= createRng(s.world.seed, 'history-claimants'))

/** The living lawful heirs of the house that has just lost p's throne (called before the pool is cleared). */
export function rememberExiles(s: HistoryState, R: RulerState, p: number, how: number): void {
  if (how !== AccessionHow.Usurped && how !== AccessionHow.Conquered) return
  const r = R.cur[p]
  if (r < 0 || R.rDyn[r] < 0) return
  for (let k = 0; k < R.hN[p]; k++) {
    const i = p * H + k
    if (R.hDeath[i] <= s.year || !R.hLegit[i] || s.year - R.hBorn[i] > CLAIM.maxAge) continue
    R.claims.rows.push({ polity: p, house: R.rDyn[r], reign: r, year: s.year, born: R.hBorn[i], female: R.hFemale[i], parent: R.hParent[i], death: R.hDeath[i], spent: 0 })
  }
}

/** Row `row` can still act against p: of a house that lost p's throne and does not hold it now. `real` false: someone in the name of an heir who may be dead. */
export function claimOpen(R: RulerState, p: number, row: number): boolean {
  const x = R.claims.rows[row], r = p >= 0 && p < R.pcap ? R.cur[p] : -1
  return x !== undefined && x.polity === p && x.spent === 0 && r >= 0 && R.rDyn[r] >= 0 && R.rDyn[r] !== x.house && R.union[p] < 0
}

/** The chance that a rising in the name of row `row` takes p's throne now, helped by realm `host` (-1 none). */
export function riseChance(s: HistoryState, ps: PolityState, R: RulerState, p: number, host: number): number {
  const X = CLAIM, r = R.cur[p]
  let help = host >= 0 && ps.pEnded[host] < 0 ? ps.pPop[host] / (ps.pPop[p] + 1) : 0
  if (help > 2) help = 2
  const weak = 1 - R.rAbility[r]
  const x = X.base + X.host * help + (weak > 0 ? X.weak * weak : 0) + (ps.pCrisisUntil[p] > s.year ? X.crisis : 0)
  return x < X.min ? X.min : x > X.max ? X.max : x
}

/** The strongest neighbour of p that is at odds with it, sworn neither to it nor over it (-1): who would shelter its exiles. */
export function shelterOf(ps: PolityState, p: number, known: (q: number) => boolean): number {
  let best = -1, bs = 0
  const lord = ps.pSub[p] >= 0 ? ps.bB[ps.pSub[p]] : -1 // (polity/bonds.ts overlordOf, not imported: this file stays a leaf)
  for (let x = 0; x < ps.relA.length; x++) {
    const q = ps.relA[x] === p ? ps.relB[x] : ps.relB[x] === p ? ps.relA[x] : -1
    if (q < 0 || ps.pEnded[q] >= 0 || ps.pCapital[q] < 0 || ps.relEdges[x].length === 0 || ps.pSub[q] >= 0 || lord === q || !known(q)) continue
    const v = ps.pPop[q] * (0.3 + ps.relR[x])
    if (v > bs) { bs = v; best = q }
  }
  return best
}

/** ExileRises, given: the draw. True: the exile wins (exileReturns does it at the succession pass). */
export function exileRises(s: HistoryState, ps: PolityState, R: RulerState, p: number, row: number): boolean {
  const c = R.claims
  c.rows[row].spent = 1
  const win = rngOf(s, c).next() < riseChance(s, ps, R, p, shelterOf(ps, p, () => true))
  if (win) c.won.set(p, row)
  return win
}

/** ExileHome, given: the exile joins the ruling house's pool (someone who only bears the name lives as long as anyone). */
export function exileHome(s: HistoryState, R: RulerState, p: number, row: number): void {
  const c = R.claims, x = c.rows[row], o = p * H
  x.spent = 1
  if (x.death <= s.year) x.death = deathYear(R, x.born, s.year, rngOf(s, c).next())
  let k = R.hN[p]
  if (k >= H) { // (a full pool: the eldest who is not the ruler's child makes room, else the last)
    k = H - 1
    for (let j = 0; j < H; j++) if (!R.hChild[o + j] && (R.hChild[o + k] || R.hBorn[o + j] < R.hBorn[o + k])) k = j
  } else R.hN[p] = k + 1
  R.hBorn[o + k] = x.born; R.hDeath[o + k] = x.death; R.hLegit[o + k] = 1; R.hFemale[o + k] = x.female; R.hChild[o + k] = 0; R.hParent[o + k] = x.parent
}

/** What exileReturns needs of the system (passed in: system.ts imports this file). */
export interface Accession {
  endReign(cause: number): void
  accede(born: number, female: number, house: number, how: number, parent: number): number
  children(r: number): void
  after(last: number): void
}

/** The succession pass (rulerYear) of p: a rising that won takes the throne now. Draws only from the claimants' stream. Returns whether it did. */
export function exileReturns(s: HistoryState, ps: PolityState, R: RulerState, p: number, sys: Accession): boolean {
  const c = R.claims, row = c.won.get(p)
  if (row === undefined) return false
  c.won.delete(p)
  const x = c.rows[row], last = R.cur[p]
  if (R.union[p] >= 0 || last < 0 || R.rDyn[last] < 0 || R.rDyn[last] === x.house) return false
  const own = R.rng
  R.rng = rngOf(s, c)
  sys.endReign(ReignEnd.Deposed)
  R.hN[p] = 0
  R.dEnded[x.house] = -1 // (the house reigns again)
  const r = sys.accede(x.born, x.female, x.house, AccessionHow.Claimed, x.parent)
  sys.children(r)
  if (ps.pCrisisUntil[p] < s.year + CLAIM.unsettled) ps.pCrisisUntil[p] = s.year + CLAIM.unsettled
  sys.after(last)
  R.rng = own
  return true
}
