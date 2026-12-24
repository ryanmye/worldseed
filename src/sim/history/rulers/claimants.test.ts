// The heirs of houses driven out (claimants.ts): remembered without a draw, home or back in arms only by an order, on their own stream.
import { describe, expect, it } from 'vitest'
import { AccessionHow, ReignEnd } from '../../../contract.ts'
import { createRng } from '../../rng.ts'
import { CLAIM, claimOpen, createClaims, exileHome, exileReturns, exileRises, rememberExiles, riseChance, shelterOf, type Accession } from './claimants.ts'
import { RULERS } from './params.ts'
import { survival, type RulerState } from './state.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'

const H = RULERS.heirs
function world(year = 800, ability = 1.2) {
  const pool = (xs: number[]) => { const a = new Int32Array(2 * H); a.set(xs); return a }
  const R = {
    rng: createRng(7, 'history-rulers'), pcap: 2, cur: [0, -1], union: [-1, -1], rDyn: [0, 1], rAbility: [ability, ability], dEnded: [-1, -1],
    hN: [3, 0], hBorn: pool([790, 795, 740]), hDeath: pool([850, 799, 830]), hLegit: pool([1, 1, 1]), hFemale: pool([1, 0, 0]), hChild: pool([1, 1, 0]), hParent: pool([0, 0, -1]),
    surv: survival(), claims: createClaims(),
  } as unknown as RulerState
  const s = { year, world: { seed: 7 } } as unknown as HistoryState
  const ps = { pEnded: [-1, -1, -1], pPop: [100, 300, 50], pCrisisUntil: [0, 0, 0], pSub: [-1, -1, -1], pCapital: [0, 1, 2], relA: [0, 0], relB: [1, 2], relR: [0.5, 0.9], relEdges: [[0, 1, 1], [0, 2, 1]] } as unknown as PolityState
  return { R, s, ps }
}
/** A usurper of house 1 has the throne; the old house's heirs are remembered. */
function usurped(ability?: number) { const x = world(800, ability); rememberExiles(x.s, x.R, 0, AccessionHow.Usurped); x.R.cur[0] = 1; x.R.hN[0] = 0; return x }

describe('claimants', () => {
  it('remembers the living lawful heirs of a house driven out, and draws nothing', () => {
    const { R } = usurped()
    expect(R.claims.rows.map((x) => [x.born, x.house, x.year])).toEqual([[790, 0, 800]]) // (795 is dead; 740 is too old)
    expect(R.claims.rng).toBe(null)
    expect(R.rng.next()).toBe(createRng(7, 'history-rulers').next())
    const y = world(); rememberExiles(y.s, y.R, 0, AccessionHow.Elected)
    expect(y.R.claims.rows.length).toBe(0)
  })
  it('one brought home joins the heirs, once', () => {
    const { R, s } = usurped()
    expect(claimOpen(R, 0, 0)).toBe(true)
    exileHome(s, R, 0, 0)
    expect([R.hN[0], R.hBorn[0], R.hFemale[0], R.hDeath[0]]).toEqual([1, 790, 1, 850])
    expect(claimOpen(R, 0, 0)).toBe(false)
  })
  it('a rising is likelier against a weak ruler in a crisis and with a great helper, within its bounds', () => {
    const a = usurped(1.2), b = usurped(0.5); b.ps.pCrisisUntil[0] = 805
    expect(shelterOf(a.ps, 0, () => true)).toBe(1)
    expect(riseChance(a.s, a.ps, a.R, 0, -1)).toBe(CLAIM.base)
    expect(riseChance(a.s, a.ps, a.R, 0, 1)).toBeGreaterThan(CLAIM.base)
    expect(riseChance(b.s, b.ps, b.R, 0, 1)).toBe(CLAIM.max)
  })
  it('a rising that wins takes the throne at the succession pass, on the claimants’ stream only', () => {
    let wins = 0
    for (let seed = 1; seed <= 200; seed++) {
      const { R, s, ps } = usurped(1.2)
      ;(s.world as { seed: number }).seed = seed
      const own = R.rng, log: number[][] = []
      const sys: Accession = { endReign: (c) => { log.push([c]) }, accede: (b, f, h, how) => { expect(R.rng === own).toBe(false); log.push([b, f, h, how]); return 2 }, children: () => {}, after: (l) => { log.push([l]) } }
      const win = exileRises(s, ps, R, 0, 0)
      expect(exileReturns(s, ps, R, 0, sys)).toBe(win)
      expect(R.rng === own).toBe(true)
      if (win) { wins++; expect(log).toEqual([[ReignEnd.Deposed], [790, 1, 0, AccessionHow.Claimed], [1]]); expect(ps.pCrisisUntil[0]).toBe(803) } else expect(log).toEqual([])
      expect(exileReturns(s, ps, R, 0, sys)).toBe(false)
    }
    expect(wins).toBeGreaterThan(40)
    expect(wins).toBeLessThan(120)
  })
})
