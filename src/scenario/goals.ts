// Scenarios: the goals, judged on a History alone (DOM-free: the app, the bots, the finder script and the tests use the same function).
// A History up to a pause is the first years of any longer one, so a goal is judged on what the player has seen, never on the future.
import { BondKind, EventType } from '../contract.ts'
import type { History } from '../contract.ts'

export type GoalKind =
  | 'house' // the house that held the throne at the start still holds it at the end year
  | 'debt' // the crown's debts paid (under DEBT_PAID years of revenue) without a default or a refusal
  | 'stand' // unbowed at the end year: alive, never another's vassal or tributary, with at least `need` towns
  | 'regrow' // `need` towns at once
  | 'city' // town `city` held
  | 'free' // no overlord for `need` years running

export interface Goal {
  kind: GoalKind
  need: number
  /** city: the town. */
  city?: number
}
export interface Start {
  seed: number
  /** The realm (History.polities id) and the year the throne is taken. */
  polity: number
  from: number
  /** Years to reach the goal in. */
  span: number
  goal: Goal
}

export interface Verdict {
  state: 'open' | 'won' | 'lost'
  /** The year it was decided, or the year judged at while open. */
  year: number
  /** How far it has come, out of `need`: years held, towns, ... */
  value: number
  need: number
  /** 0..100: what the ending and the test reigns are compared by. Won: 100. */
  score: number
  /** Why it was lost. */
  why?: 'seat' | 'house' | 'default' | 'bowed' | 'time'
}

/** Debts under this many years of revenue count as paid. */
export const DEBT_PAID = 0.1

/** The realm the seat holds at year y, or the start's own realm in a history without a seat (-1 none). */
function realmAt(h: History, s: Start, y: number): number {
  const S = h.seat
  if (S) return y < S.seat.from ? s.polity : S.polityAt[y - S.seat.from] ?? -1
  const P = h.polities?.[s.polity]
  return P && P.foundedYear <= y && (P.endedYear < 0 || P.endedYear > y) ? s.polity : -1
}
export function townsOf(h: History, p: number, y: number): number {
  const N = h.settlements.length, q = Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval))
  let n = 0
  if (p >= 0) for (let i = 0; i < N; i++) if (h.polity[q * N + i] === p) n++
  return n
}
export function peopleOf(h: History, p: number, y: number): number {
  const N = h.settlements.length, q = Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval))
  let n = 0
  if (p >= 0) for (let i = 0; i < N; i++) if (h.polity[q * N + i] === p) n += h.population[q * N + i]
  return n
}
/** The realm p bows to at y (vassal or tributary), -1 none. */
export function overlordAt(h: History, p: number, y: number): number {
  const B = h.bonds
  for (let k = 0; B && k < B.count; k++) {
    if ((B.kind[k] === BondKind.Vassal || B.kind[k] === BondKind.Tribute) && B.a[k] === p && B.startYear[k] <= y && (B.endYear[k] < 0 || B.endYear[k] > y)) return B.b[k]
  }
  return -1
}
/** The crown's debts in years of revenue at y (0 without finance). */
export function debtOf(h: History, p: number, y: number): number {
  const P = h.polities?.length ?? 0, q = Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)), i = q * P + p
  if (p < 0 || !h.crownDebt || i >= h.crownDebt.length) return 0
  return h.crownDebt[i] / Math.max(1e-6, h.crownRevenue[i])
}
export function houseAt(h: History, p: number, y: number): number {
  let d = -1
  for (const r of h.rulers ?? []) if (r.polity === p && r.acceded <= y && (r.ended < 0 || r.ended > y)) d = r.dynasty
  return d
}

/** The goal of start s as history h leaves it at year `at` (its last year by default). */
export function judge(h: History, s: Start, at = h.years): Verdict {
  const end = s.from + s.span, Y = Math.min(at, end), g = s.goal, I = h.snapshotInterval
  let need = g.need
  const out = (state: Verdict['state'], year: number, value: number, score: number, why?: Verdict['why']): Verdict => ({ state, year, value, need, score: Math.round(Math.max(0, Math.min(state === 'won' ? 100 : 99, score))), ...(why ? { why } : {}) })
  const house0 = houseAt(h, s.polity, s.from), debt0 = debtOf(h, s.polity, s.from)
  let defaults: Set<number> | null = null
  if (g.kind === 'debt') {
    defaults = new Set()
    for (const e of h.events) if ((e.type === EventType.CrownDefault || e.type === EventType.Repudiation) && e.year > s.from && e.year <= Y && e.value === realmAt(h, s, e.year)) defaults.add(e.year)
  }
  if (g.kind === 'house' || g.kind === 'stand') need = s.span
  let best = 0, run = 0
  for (let y = s.from + 1; y <= Y; y++) {
    const p = realmAt(h, s, y), held = y - s.from
    // (a realm that is gone: every goal but the house's needs one, and a house without a throne has lost too)
    if (p < 0) return out('lost', y, g.kind === 'house' || g.kind === 'stand' ? held : best, g.kind === 'house' || g.kind === 'stand' ? (100 * held) / s.span : (100 * best) / need / 2, 'seat')
    switch (g.kind) {
      case 'house': {
        const d = houseAt(h, p, y)
        if (d !== house0 && d >= 0) return out('lost', y, held, (100 * held) / s.span, 'house')
        if (y === end) return out('won', y, held, 100)
        break
      }
      case 'stand': {
        if (overlordAt(h, p, y) >= 0) return out('lost', y, held, (100 * held) / s.span, 'bowed')
        if (y === end) return townsOf(h, p, y) >= g.need ? out('won', y, held, 100) : out('lost', y, held, 90, 'time')
        break
      }
      case 'debt': {
        if (defaults!.has(y)) return out('lost', y, best, best / 2, 'default')
        if (y % I !== 0) break
        const x = debtOf(h, p, y), paid = debt0 > 0 ? Math.round(100 * Math.max(0, 1 - x / debt0)) : 100
        if (x <= DEBT_PAID) return out('won', y, 100, 100)
        best = paid
        break
      }
      case 'regrow': {
        if (y % I !== 0) break
        best = townsOf(h, p, y)
        if (best >= need) return out('won', y, best, 100)
        break
      }
      case 'city': {
        if (y % I !== 0) break
        const N = h.settlements.length, q = Math.min(h.snapshotCount - 1, y / I)
        if (h.polity[q * N + g.city!] === p) return out('won', y, 1, 100)
        break
      }
      case 'free': {
        run = overlordAt(h, p, y) < 0 ? run + 1 : 0
        best = run
        if (run >= need) return out('won', y, run, 100)
        break
      }
    }
  }
  const n = Y - s.from
  const value = g.kind === 'house' || g.kind === 'stand' ? n : best
  if (Y >= end) return out('lost', end, value, (100 * value) / need, 'time')
  return out('open', Y, value, (100 * value) / need)
}
