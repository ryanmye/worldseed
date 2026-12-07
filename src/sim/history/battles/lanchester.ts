// battles: the Lanchester square law in closed form (Lanchester 1916, Aircraft in Warfare), pure, + - * / sqrt only.
//
//   dA/dt = -beta D,  dD/dt = -alpha A,  invariant alpha A^2 - beta D^2 = const
// With a = A/A0, d = D/D0 and x = alpha A0^2 / (beta D0^2) (the attacker's square-law strength ratio): x a^2 - d^2 = x - 1.
// A side breaks when it falls to the fraction b of its strength (its morale; BATTLE.break0 = 0.8 is a design default: the
// data show no fixed breakpoint, Clark 1954 and Dupuy 1990 as summarised by The Dupuy Institute 2018a). The attacker wins
// iff x (1 - bA^2) >= 1 - bD^2, i.e. x >= x* = (1 - bD^2) / (1 - bA^2). Losses (fractions of the side's men):
//   attacker wins: fA = 1 - sqrt(1 - (1 - bD^2) / x),  fD = (1 - bD) + bD rho   (rho: the rout's share of what is left)
//   defender wins: fD = 1 - sqrt(1 - x (1 - bA^2)),    fA = (1 - bA) + bA rho
// Duration: with tau = sqrt(alpha beta) t and rs = sqrt(x), d(tau) = cosh tau - rs sinh tau and a(tau) = cosh tau - sinh tau / rs;
// d reaches b at z = e^tau = (rs + 1) / (sqrt(b^2 + rs^2 - 1) + b) (the earlier root, written without cancellation), and tau =
// ln z by lnSqrt (util.ts). The mirror (rs -> 1 / rs, b -> bA) when the attacker breaks.
//
// Luck: the day's luck multiplies the attacker's effectiveness by L = (1 - U) / U (log-logistic, U the war's single uniform
// draw), so P(x L >= x*) = x / (x + x*), the ratio-form contest success function (Tullock 1980; Hirshleifer 1989; Jia 2008).
// The outcome test `U < x / (x + x*)` is therefore today's `rng.next() < r*r / (r*r + 1)` when x = r*r and x* = 1 (bit for
// bit), and the realised ratio x' = x L drives losses and duration, so the record agrees with the outcome.
//
// Empirical standing: a stylised model. Engel (1954) fitted Iwo Jima with the square law; Willard (1962) found land battles
// of 1618-1905 far from it; Bracken (1995) found the linear law fit the Ardennes better; Lucas & Turkes (2004) found no law
// fits Kursk or the Ardennes well. Exponent 2 is kept because the baseline contest is exponent 2.

import { lnSqrt } from '../../util.ts'

/** The result of resolve (one reused object: copy what you keep). */
export interface Resolution {
  /** 0 the attacker won (the defenders broke), 1 the defender won. */
  winner: number
  /** Fractions of each side's men lost (killed, wounded, taken, scattered). */
  fA: number
  fD: number
  /** The realised ratio x' = x L. */
  xEff: number
  /** Dimensionless time to the break, sqrt(alpha beta) t. */
  tau: number
}

const out: Resolution = { winner: 0, fA: 0, fD: 0, xEff: 1, tau: 0 }

/** Luck factors are kept within [1/LMAX, LMAX] (U at 0 or 1 would be infinite odds). */
const LMAX = 1e6

/** tau at which a side of normalised ratio rs (its foe's strength over its own, square-law) falls to b. */
export function breakTime(rs: number, b: number): number {
  let q = b * b + rs * rs - 1
  if (q < 0) q = 0
  const z = (rs + 1) / (Math.sqrt(q) + b)
  return z > 1 ? lnSqrt(z) : 0
}

/**
 * One battle: x the attacker's square-law ratio (with modifiers), xs the threshold x* (1 with equal breaks), bA and bD the
 * break fractions, rho the rout share applied to the loser, U the outcome draw in [0, 1). The winner is decided exactly by
 * `U < x / (x + xs)`; the losses and the duration follow from x' = x (1 - U) / U.
 */
export function resolve(x: number, xs: number, bA: number, bD: number, rho: number, U: number): Resolution {
  const won = U < x / (x + xs)
  let L = U > 0 ? (1 - U) / U : LMAX
  if (L > LMAX) L = LMAX
  if (L < 1 / LMAX) L = 1 / LMAX
  const xe = x * L
  out.xEff = xe
  out.winner = won ? 0 : 1
  if (won) {
    let k = 1 - (1 - bD * bD) / xe
    if (k < bA * bA) k = bA * bA // (rounding at the threshold: the winner stops at its own break at worst)
    out.fA = 1 - Math.sqrt(k)
    out.fD = 1 - bD + bD * rho
    out.tau = breakTime(Math.sqrt(xe), bD)
  } else {
    let k = 1 - xe * (1 - bA * bA)
    if (k < bD * bD) k = bD * bD
    out.fD = 1 - Math.sqrt(k)
    out.fA = 1 - bA + bA * rho
    out.tau = breakTime(1 / Math.sqrt(xe), bA)
  }
  return out
}

// --- Lane R5: the two-phase day (battles-fiction A5 relief, A7 defection; + - * / sqrt only) ---
//
// Units A0 = D0 = 1, ratio x (pre-luck), breaks bA, bD; the would-be loser is the side with x / (x + x*) < 1/2 (the defenders
// when x >= x*). Phase 1 runs until it falls to s = (1 + b_L) / 2; from the invariant x (1 - a^2) = 1 - d^2 the other side
// stands at sqrt(1 - (1 - s^2) / x) (defenders falling) or sqrt(1 - x (1 - s^2)) (attackers falling). Then the turn:
//   join    J (units of the side it joins) comes up on the would-be loser's side (its break measured on 1 + J);
//   defect  a share delta of side `ds`'s current strength goes over, each unit keeping its fighting worth: sqrt(x) of the
//           defenders' units for an attackers' unit (the square law's per-unit ratio at A0 = D0), 1 / sqrt(x) the other way.
// Phase 2 is one Lanchester fight from the new strengths: x2 = x a'^2 / d'^2, breaks rescaled to the strengths now
// (b2 = b T / now, T the side's original strength with the joiner), clamped to [phaseBreakMin, phaseBreakMax]; x*2 from them.
// The caller decides with the same U: `U < x2 / (x2 + x*2)` (monotone in U, so the single war draw still orders the outcomes).

/** The result of twoPhase (one reused object: copy what you keep). */
export interface TwoPhase {
  /** Strengths at the turn (units of each side's own start), the turn's time, the phase-2 problem. */
  a1: number
  d1: number
  tau1: number
  a2: number
  d2: number
  x2: number
  xs2: number
  bA2: number
  bD2: number
  /** The units that came over to each side (the joiner, the turned wing): not the side's own men. */
  gainA: number
  gainD: number
}

const tp: TwoPhase = { a1: 1, d1: 1, tau1: 0, a2: 1, d2: 1, x2: 1, xs2: 1, bA2: 0.8, bD2: 0.8, gainA: 0, gainD: 0 }

/**
 * Phase 1 and the turn: `joinSide` (0 attackers, 1 defenders, -1 none) gets J units; `defSide` (0, 1, -1) loses `delta` of its
 * strength at the turn to the other side. Phase-2 breaks clamped to [bMin, bMax].
 */
export function twoPhase(x: number, bA: number, bD: number, joinSide: number, J: number, defSide: number, delta: number, bMin: number, bMax: number): TwoPhase {
  const xs = (1 - bD * bD) / (1 - bA * bA)
  const defLoses = x >= xs
  let a: number, d: number
  if (defLoses) {
    const s = (1 + bD) / 2
    let k = 1 - (1 - s * s) / x
    if (k < bA * bA) k = bA * bA
    a = Math.sqrt(k); d = s
    tp.tau1 = breakTime(Math.sqrt(x), s)
  } else {
    const s = (1 + bA) / 2
    let k = 1 - x * (1 - s * s)
    if (k < bD * bD) k = bD * bD
    a = s; d = Math.sqrt(k)
    tp.tau1 = breakTime(1 / Math.sqrt(x), s)
  }
  tp.a1 = a; tp.d1 = d
  let TA = 1, TD = 1, gA = 0, gD = 0
  if (joinSide === 0) { a += J; TA += J; gA = J } else if (joinSide === 1) { d += J; TD += J; gD = J }
  const rx = Math.sqrt(x)
  if (defSide === 0) { const m = delta * a; a -= m; d += m * rx; gD += m * rx } else if (defSide === 1) { const m = delta * d; d -= m; a += m / rx; gA += m / rx }
  if (a < 1e-6) a = 1e-6
  if (d < 1e-6) d = 1e-6
  tp.a2 = a; tp.d2 = d; tp.gainA = gA; tp.gainD = gD
  tp.x2 = (x * a * a) / (d * d)
  let b2a = (bA * TA) / a, b2d = (bD * TD) / d
  b2a = b2a < bMin ? bMin : b2a > bMax ? bMax : b2a
  b2d = b2d < bMin ? bMin : b2d > bMax ? bMax : b2d
  tp.bA2 = b2a; tp.bD2 = b2d
  tp.xs2 = (1 - b2d * b2d) / (1 - b2a * b2a)
  return tp
}
