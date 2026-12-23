// seat: lane W1 (war honesty). Who a war chosen on a card would really be fought against: the target, and the overlord and allies
// of the target who would join it (polity/war.ts declare: protectorsOf, a land border with us, a free hand). AI play-test #4:
// seed 1234's Gufal, card 1, "A neighbour is weak: East Gufal"; Strike brought in Slozios, its ally, 1.5 times our strength,
// which the card did not name, and the seat was lost two years later. The Opening's old test compared people, not armies.
//
// Pure reads: no draw, no event. The rows go onto the decision (History.seat.decisions foe*), so the card can say them; what the
// court is told is what it believes (beliefs/system.ts believedMass, the dashboard's "x our strength"), and a secret pact is
// never told (`known` false: it is counted only when a rule decides whether a card may be offered at all).
import { BondKind } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { overlordOf } from '../polity/bonds.ts'
import { relIdx } from '../polity/relations.ts'
import { WAR } from '../polity/params.ts'
import { joinChance } from '../polity/oaths.ts'
import { believedMass } from '../beliefs/system.ts'
import { isSecret } from '../beliefs/deception.ts'
import { borderAdvantage } from './watch.ts'
import { SEAT } from './params.ts'

/** What a foe row's realm is to the card (SeatDecisions.foeRole): the target, its overlord, its ally, or the ally we would seek. */
export const FoeRole = { Target: 0, Overlord: 1, Ally: 2, OurAlly: 3 } as const

export interface Foe {
  polity: number
  role: number
  /** Its army over ours, as our court believes it (the dashboard's "x our strength"). */
  strength: number
  /** Its army over ours, in truth (never shown). */
  mass: number
  /** Its best front over us: its power at our nearest towns over ours there (truth; never shown). */
  reach: number
  /** The chance it comes (the target: 1). */
  join: number
  /** Our court knows of its bond with the target. */
  known: boolean
}

function row(s: HistoryState, ps: PolityState, p: number, x: number, role: number, join: number, known: boolean): Foe {
  const m = ps.pMass[p] + 1e-9
  return { polity: x, role, strength: believedMass(s, ps, p, x) / m, mass: ps.pMass[x] / m, reach: borderAdvantage(ps, x, p), join, known }
}

/** The realms p would face in a war it declares on q now: q first, then those who may join it, the strongest first. */
export function foesOf(s: HistoryState, ps: PolityState, p: number, q: number, contacted: (x: number) => boolean): Foe[] {
  const out: Foe[] = [row(s, ps, p, q, FoeRole.Target, 1, true)]
  const lord = overlordOf(ps, q)
  const seen = new Set<number>([p, q])
  for (const k of ps.activeBonds) {
    const kind = ps.bKind[k]
    const x = kind === BondKind.Alliance ? (ps.bA[k] === q ? ps.bB[k] : ps.bB[k] === q ? ps.bA[k] : -1) : kind === BondKind.Vassal && ps.bA[k] === q ? ps.bB[k] : -1
    if (x < 0 || seen.has(x) || ps.pEnded[x] >= 0 || ps.pWars[x] >= WAR.maxWars || atWar(ps, x, p) || bound(ps, x, p)) continue
    const r = relIdx(ps, x, p)
    if (r < 0 || ps.relEdges[r].length === 0) continue // (no common border: it cannot come)
    seen.add(x)
    out.push(row(s, ps, p, x, x === lord ? FoeRole.Overlord : FoeRole.Ally, joinChance(s, ps, p, q, x), !(kind === BondKind.Alliance && isSecret(s.bel, k)) && contacted(x)))
  }
  return [out[0], ...out.slice(1).sort((a, b) => b.strength - a.strength || a.polity - b.polity)]
}

/**
 * A war on these foes would likely be the realm's end: one of them overmatches us at our own towns (reach >= SEAT.doomReach) and
 * the side together is the stronger army (mass >= SEAT.doomMass of ours). The truth, not the belief: it decides only what is
 * offered (a first card, an Opening), and is never told.
 */
export function doomed(foes: readonly Foe[]): boolean {
  let reach = 0
  for (const f of foes) if (f.role !== FoeRole.OurAlly && f.join >= SEAT.foeLikely && f.reach > reach) reach = f.reach
  return reach >= SEAT.doomReach && sideStrength(foes, (f) => f.mass) >= SEAT.doomMass
}

/** The strength of the target with everyone likely to come (join >= SEAT.foeLikely), by `of` (believed strength, or the truth). */
export function sideStrength(foes: readonly Foe[], of: (f: Foe) => number, likely: number = SEAT.foeLikely): number {
  let x = 0
  for (const f of foes) if (f.role !== FoeRole.OurAlly && f.join >= likely) x += of(f)
  return x
}
