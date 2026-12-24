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
import { expD, logD } from '../../detMath.ts'
import type { PolityState } from '../polity/state.ts'
import { localOf, projAt } from '../polity/state.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { advantageAt, overlordOf } from '../polity/bonds.ts'
import { relIdx } from '../polity/relations.ts'
import { ARMS, POLITY, WAR } from '../polity/params.ts'
import { armsAgainst } from '../polity/arms.ts'
import { joinChance } from '../polity/oaths.ts'
import { nextFront } from '../polity/war.ts'
import { finRevOrd } from '../finance/hooks.ts'
import { believedMass } from '../beliefs/system.ts'
import { isSecret } from '../beliefs/deception.ts'
import { SEAT } from './params.ts'

/** What a foe row's realm is to the card (SeatDecisions.foeRole): the target, its overlord, its ally, the ally we would seek, or a free town we would march on (polity -1; join: the chance it falls). */
export const FoeRole = { Target: 0, Overlord: 1, Ally: 2, OurAlly: 3, Town: 4 } as const

export interface Foe {
  polity: number
  role: number
  /** Its army over ours, as our court believes it (the dashboard's "x our strength"). */
  strength: number
  /** Its army over ours, in truth (never shown). */
  mass: number
  /** Its strike at our capital when its towns border it: its power there over our defence, as a battle weighs it (0: the capital is no front; truth, never shown). */
  capital: number
  /** Its power projected to our capital over our own (bonds.ts advantageAt; truth, never shown). */
  shadow: number
  /** The chance it comes (the target: 1). */
  join: number
  /** Our court knows of its bond with the target. */
  known: boolean
}

/** x's strike at p's capital from a town of its own next to it (polity/war.ts strike, before walls' siege years), 0 when none borders it. */
export function capitalStrike(s: HistoryState, ps: PolityState, x: number, p: number): number {
  const v = ps.pCapital[p], nb = ps.gNb[v], co = ps.gCost[v]
  if (!nb) return 0
  const def = projAt(ps, p, ps.dist[v]) * WAR.capitalField * ps.defense[s.cell[v]] + localOf(s, ps, v) + 1e-9
  let best = 0
  for (let k = 0; k < nb.length; k++) {
    const u = nb[k]
    if (ps.polity[u] !== x || s.abandoned[u] >= 0) continue
    const r = projAt(ps, x, ps.dist[u] + co[k]) / def
    if (r > best) best = r
  }
  return best
}

/** lane Y3: how much weaker our army is in the field once one more war is declared (polity/state.ts projAt: POLITY.multiWar): 1 at peace, 1.5 with a war on. */
export const spread = (ps: PolityState, p: number): number => { const w = ps.pWars[p]; return w > 0 ? (1 + POLITY.multiWar * w) / (1 + POLITY.multiWar * (w - 1)) : 1 }

/**
 * lane Y3 (seated runs of link version 6): the chance a year that x takes our capital once this war is on, from its towns beside it: the
 * counteroffensive of polity/war.ts campaigns, which goes for the capital first and is dared from odds of WAR.counter. Seed 2718's throne struck
 * at a neighbour of 4 towns in 1493 for a village of 87 people; its walled capital stood next to our open one, half our army was held by a
 * war of 13 years, and the capital fell the next year. The nearer army is in sight of our walls: the greater of what we believe and what is true.
 */
export function gateDanger(s: HistoryState, ps: PolityState, x: number, p: number, on = false): number {
  const v = ps.pCapital[p], nb = ps.gNb[v], co = ps.gCost[v]
  if (!nb) return 0
  const og = ps.og !== null && ps.og.arms ? ps.og : null
  const local = localOf(s, ps, v), sp = on ? 1 : spread(ps, p), sx = on ? 1 : spread(ps, x) // (lane Z1: `on`, the war is under way and counted already)
  const def = ((projAt(ps, p, ps.dist[v]) / sp) * WAR.capitalField * ps.defense[s.cell[v]] + local) * (og ? 1 + ARMS.proj * armsAgainst(ps, og, p, x) : 1) + 1e-9
  const size = Math.max(1, believedMass(s, ps, p, x) / (ps.pMass[x] + 1e-9)) / sx * (og ? 1 + ARMS.proj * armsAgainst(ps, og, x, p) : 1)
  let r = 0
  for (let k = 0; k < nb.length; k++) {
    const u = nb[k]
    if (ps.polity[u] === x && s.abandoned[u] < 0) r = Math.max(r, (projAt(ps, x, ps.dist[u] + co[k]) / (1 + 0.5 * ps.ravage[u])) * size / def)
  }
  return r >= (on ? 0.3 : SEAT.gateFrom * WAR.counter) ? (r * r) / (r * r + 1) : 0
}

/** [gateDanger, the share of such wars in which that capital fell before they were over]: a war declared on the realm; one it declared itself. */
const GATE_ON_US: readonly (readonly [number, number])[] = [[0, 0], [0.11, 0.16], [0.19, 0.36], [0.28, 0.6], [0.42, 0.68], [0.74, 0.89], [1, 0.95]]
const GATE_OURS: readonly (readonly [number, number])[] = [[0, 0], [0.11, 0], [0.19, 0.07], [0.3, 0.4], [0.43, 0.5], [0.62, 0.88], [1, 0.95]]
/**
 * lane Z1b: the chance that the capital falls before the war is over, from the danger of a year (gateDanger). It was told as the chance of each year,
 * which it is not: a danger of 0.42 took 28 capitals in 100 war-years and 66 in 100 wars. The shares are those of 2,823 wars of realms of 3
 * towns or more (8 seeds, 2,000 years, both presets; runs/z1b/cal.jsonl, tools/gate.py).
 */
export function gateFalls(x: number, attacked: boolean): number {
  const T = attacked ? GATE_ON_US : GATE_OURS
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (x - T[i - 1][0])) / (T[i][0] - T[i - 1][0])
  return T[T.length - 1][1]
}

const cut = (x: number, a: number, b: number): number => logD(x < a ? a : x > b ? b : x)
const chance = (z: number): number => 1 / (1 + expD(-z))
/**
 * lane Z1, Z1b: what a war p declares on q is worth, counted in towns when it is over, with the wars its friends bring: the chance that p has lost
 * more towns for good than it won (or is no more), and that it has won more than it lost. What is left over is a war that settles nothing.
 * What tells is the campaign's own next strike, each way (polity/war.ts nextFront): walls, distance and the capital are in it, which the first fit
 * (the borders alone) left out. Refitted on the 511 wars the seat's realm declared in 90 reigns of 250 years under version 7's rules (16 seeds, both
 * presets, four ways to play; runs/z1b/a.jsonl, tools/fit.py; each seed told by a fit on the others): within 10 points in every band of a
 * tenth with 40 wars or more, AUC 0.82 and 0.87 (0.74 and 0.76 before).
 */
export function warOdds(s: HistoryState, ps: PolityState, p: number, q: number): { cost: number; win: number } {
  const ours = cut(nextFront(s, ps, -1, p, q)[0], 0.2, 5), theirs = cut(nextFront(s, ps, -1, q, p)[0], 0.1, 3)
  let side = 0, friends = 0
  for (const f of foesOf(s, ps, p, q, () => true)) { if (f.known && f.join >= SEAT.foeLikely) side += f.mass; if (f.known && f.role !== FoeRole.Target) friends += f.join }
  const S = cut(side, 0.1, 4), worn = Math.min(2, ps.pExh[p]), R = finRevOrd(s, p), chest = R > 0 ? Math.min(2, s.fin!.treas[p] / R) : 0
  return {
    cost: chance(-0.63 - 0.83 * ours + 1.25 * theirs + 0.38 * S + 1.15 * friends + 1.12 * ps.pWars[p]),
    win: chance(-0.74 + 1.01 * ours - 0.62 * theirs - 0.58 * S + 0.11 * chest - 0.83 * worn),
  }
}
/**
 * lane Z1b: the same of a war q has declared on p, asked in the year it begins. (Before, the odds of a war of q's own choosing were read backwards: told
 * a loss at 54 in 100 where 44 came, and off by up to 30 in a band.) Fitted on the 158 such wars of the same reigns: AUC 0.84 and 0.86.
 */
export function warOddsOnUs(s: HistoryState, ps: PolityState, p: number, q: number): { cost: number; win: number } {
  const ours = cut(nextFront(s, ps, -1, p, q)[0], 0.2, 5), theirs = cut(nextFront(s, ps, -1, q, p)[0], 0.1, 3)
  return { cost: chance(-0.36 - 0.96 * ours + 1.57 * theirs), win: chance(-1.18 + 1.52 * ours - 1.04 * theirs) }
}

function row(s: HistoryState, ps: PolityState, p: number, x: number, role: number, join: number, known: boolean): Foe {
  const m = ps.pMass[p] + 1e-9
  return { polity: x, role, strength: believedMass(s, ps, p, x) / m, mass: ps.pMass[x] / m, capital: capitalStrike(s, ps, x, p), shadow: advantageAt(s, ps, x, p), join, known }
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
 * A war on these foes would likely be the realm's end: one of them who would likely come can strike our capital from next door at
 * about 4 chances in 10 a year (capital >= SEAT.doomCapital), or stands far over it (shadow >= SEAT.doomShadow). A realm dies in
 * war when its capital falls (polity/war.ts capitalFalls). Calibrated on the 1,085 wars of conquest that realms of 3 towns or more
 * declared in 6 seeds and both presets (runs/w1/doom2.py): the attacker was gone within 5 years in 30% of the 79 this flags and
 * 1% of the rest. The truth, not the belief: it decides only what is offered (a first card, an Opening), and is never told.
 */
export function doomed(foes: readonly Foe[]): boolean {
  return foes.some((f) => f.role !== FoeRole.OurAlly && f.join >= SEAT.foeLikely && (f.capital >= SEAT.doomCapital || f.shadow >= SEAT.doomShadow))
}

/** The strength of the target with everyone likely to come (join >= SEAT.foeLikely), by `of` (believed strength, or the truth). */
export function sideStrength(foes: readonly Foe[], of: (f: Foe) => number, likely: number = SEAT.foeLikely): number {
  let x = 0
  for (const f of foes) if (f.role !== FoeRole.OurAlly && f.join >= likely) x += of(f)
  return x
}
