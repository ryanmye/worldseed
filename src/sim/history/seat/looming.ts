// lane R1: could the seat's realm be taken whole soon? Pure reads of the two tests that end a realm by absorption, as the
// sim runs them (the watcher's absorption warning, the Overlord card info 1 and 7):
//   (a) a chiefdom (fewer than POLITY.absorbMembers members, not a league, a crown that can bow) whose capital would submit to
//       a neighbour of 3x its people (polity/formation.ts absorption(), every POLITY.slowStep years): play-test #3's Tidu became
//       Rise's vassal in 840, lost a province in 845 and was swallowed in 850, ten years into the bond; the old warning, keyed to
//       the bond's age (VASSAL.absorbYears), never came;
//   (b) a vassal bond at least VASSAL.absorbYears old whose overlord projects VASSAL.absorb x the vassal's mass at its capital
//       (polity/bonds.ts bondStep(), every POLITY.step years).
// Both are skipped while the realm is at war (the tests' own pWars check). Nothing here draws or writes.
import { BondKind, PolityOrigin } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, grainShare, inContact, localOf, projAt } from '../polity/state.ts'
import { distTo } from '../polity/control.ts'
import { atWar } from '../polity/formation.ts'
import { distAcross } from '../polity/bonds.ts'
import { POLITY, VASSAL } from '../polity/params.ts'
import { govAbsorbable } from '../government/hooks.ts'
import { unionBond } from '../rulers/marriage.ts'

/** The nearest absorption threat to polity p: who (q), how close (ratio: 1 = the test passes now), which test, the year it is next run. */
export interface AbsorbThreat { q: number; ratio: number; chiefdom: boolean; testYear: number }

const TRIED: number[] = []

/** (a) The chiefdom test of formation.ts absorption() for p now: the neighbour with the highest ratio (>= 1: p would join it whole). */
export function chiefdomThreat(s: HistoryState, ps: PolityState, p: number): AbsorbThreat | null {
  if (p < 0 || ps.pEnded[p] >= 0 || ps.pMembers[p] >= POLITY.absorbMembers || ps.pOrigin[p] === PolityOrigin.League || (s.gov !== null && !govAbsorbable(s, p))) return null
  const c = ps.pCapital[p]
  if (c < 0) return null
  const lc = localOf(s, ps, c)
  const def = ps.pMass[p] > lc ? ps.pMass[p] : lc
  const g = POLITY.subBase + (1 - POLITY.subBase) * grainShare(s, c)
  let best = -1, bestR = 0
  TRIED.length = 0
  for (const m of s.living) {
    if (m >= ps.polity.length || ps.polity[m] !== p) continue
    const mn = ps.gNb[m]
    if (!mn) continue
    for (let e = 0; e < mn.length; e++) {
      const q = ps.polity[mn[e]]
      if (q < 0 || q === p || TRIED.indexOf(q) >= 0) continue
      TRIED.push(q)
      if (ps.pEnded[q] >= 0 || ps.pPop[q] < 3 * ps.pPop[p] || atWar(ps, p, q) || !inContact(s, ps.pPeople[q], ps.pPeople[p])) continue
      const d = distTo(ps, q, c, s.abandoned)
      const dd = d < FAR ? d : ps.dist[mn[e]] + ps.dist[m] + 1
      const foreign = ps.pPeople[q] !== ps.pPeople[p] ? 1 + POLITY.foreign : 1
      const ratio = (projAt(ps, q, dd) * g) / (POLITY.submit * def * foreign + 1e-9)
      if (ratio > bestR) { best = q; bestR = ratio }
    }
  }
  if (best < 0) return null
  const step = POLITY.slowStep
  return { q: best, ratio: bestR, chiefdom: true, testYear: (Math.floor(s.year / step) + 1) * step }
}

/** (b) The vassal bond's test of bondStep() for p now (ratio as if the bond were old enough; testYear when it is). */
export function bondThreat(s: HistoryState, ps: PolityState, p: number): AbsorbThreat | null {
  const k = p >= 0 ? ps.pSub[p] : -1
  if (k < 0 || ps.bKind[k] !== BondKind.Vassal || (s.rul !== null && unionBond(s.rul, k))) return null
  const b = ps.bB[k]
  const d = distAcross(s, ps, b, p)
  if (!(d < FAR)) return null
  const ratio = projAt(ps, b, d) / (VASSAL.absorb * ps.pMass[p] + 1e-9)
  const due = ps.bStart[k] + VASSAL.absorbYears
  const step = POLITY.step
  const next = (Math.floor(s.year / step) + 1) * step
  return { q: b, ratio, chiefdom: false, testYear: next > due ? next : Math.ceil(due / step) * step }
}

/**
 * The threat that would end p soonest, when it is near: the chiefdom test within `near` of passing, or the bond's within
 * `near` of passing and due within `years`. null when neither (or the realm is at war: neither test runs then).
 */
export function absorbThreat(s: HistoryState, ps: PolityState, p: number, near: number, years: number): AbsorbThreat | null {
  if (p < 0 || ps.pEnded[p] >= 0 || ps.pWars[p] > 0) return null
  const a = chiefdomThreat(s, ps, p)
  const b = bondThreat(s, ps, p)
  const okA = a !== null && a.ratio >= near
  const okB = b !== null && b.ratio >= near && b.testYear - s.year <= years
  if (okA && okB) return a!.testYear <= b!.testYear ? a : b
  return okA ? a : okB ? b : null
}
