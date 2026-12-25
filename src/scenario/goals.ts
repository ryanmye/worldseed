// Scenarios: the goals, judged on a History alone (DOM-free: the app, the bots, the finder script and the tests use the same function).
// A History up to a pause is the first years of any longer one, so a goal is judged on what the player has seen, never on the future.
import { BondKind, EventType, NET_OFFICE_COUNT } from '../contract.ts'
import type { History } from '../contract.ts'

export type GoalKind =
  | 'house' // the house that held the throne at the start still holds it at the end year
  | 'crown' // the same, and the realm has `need` towns at the end year
  | 'debt' // no default and no refusal of the crown's debts to the end year
  | 'stand' // unbowed at the end year: alive, never another's vassal or tributary, with at least `need` towns
  | 'regrow' // `need` towns at once
  | 'free' // no overlord for `need` years running
  | 'strings' // a shadow network holds `need` great offices of one realm at once

export interface Goal {
  kind: GoalKind
  need: number
}
export interface Start {
  seed: number
  /** The seat: the realm (History.polities id; strings: the network's town), and the year it is taken. */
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

/** The most great offices of one realm the network holds at y. */
function officesAt(h: History, y: number): number {
  const by = new Map<number, Set<number>>()
  for (const t of h.seat?.network?.ties ?? []) if (t.office < NET_OFFICE_COUNT && t.from >= 0 && t.from <= y && (t.to < 0 || t.to > y)) by.set(t.polity, (by.get(t.polity) ?? new Set()).add(t.office))
  return Math.max(0, ...[...by.values()].map((x) => x.size))
}

/** The goal of start s as history h leaves it at year `at` (its last year by default). */
export function judge(h: History, s: Start, at = h.years): Verdict {
  const end = s.from + s.span, Y = Math.min(at, end), g = s.goal, I = h.snapshotInterval
  let need = g.need
  const out = (state: Verdict['state'], year: number, value: number, score: number, why?: Verdict['why']): Verdict => ({ state, year, value, need, score: Math.round(Math.max(0, Math.min(state === 'won' ? 100 : 99, score))), ...(why ? { why } : {}) })
  const house0 = houseAt(h, s.polity, s.from)
  let defaults: Set<number> | null = null
  if (g.kind === 'debt') {
    defaults = new Set()
    for (const e of h.events) if ((e.type === EventType.CrownDefault || e.type === EventType.Repudiation) && e.year > s.from && e.year <= Y && e.value === realmAt(h, s, e.year)) defaults.add(e.year)
  }
  const years = g.kind === 'house' || g.kind === 'crown' || g.kind === 'stand' || g.kind === 'debt'
  if (years) need = s.span
  let best = 0, run = 0
  for (let y = s.from + 1; y <= Y; y++) {
    const p = realmAt(h, s, y), held = y - s.from
    if (g.kind === 'strings') {
      if (h.seat && h.seat.lostYear >= 0 && y >= h.seat.lostYear) return out('lost', y, best, (100 * best) / need / 2, 'seat')
      best = officesAt(h, y)
      if (best >= need) return out('won', y, best, 100)
      continue
    }
    // (a realm that is gone: every goal but the house's needs one, and a house without a throne has lost too)
    if (p < 0) return out('lost', y, years ? held : best, years ? (100 * held) / s.span : (100 * best) / need / 2, 'seat')
    switch (g.kind) {
      case 'house': case 'crown': {
        const d = houseAt(h, p, y)
        if (d !== house0 && d >= 0) return out('lost', y, held, (100 * held) / s.span, 'house')
        if (y === end && g.kind === 'crown' && townsOf(h, p, y) < g.need) return out('lost', y, held, 90, 'time')
        if (y === end) return out('won', y, held, 100)
        break
      }
      case 'stand': {
        if (overlordAt(h, p, y) >= 0) return out('lost', y, held, (100 * held) / s.span, 'bowed')
        if (y === end) return townsOf(h, p, y) >= g.need ? out('won', y, held, 100) : out('lost', y, held, 90, 'time')
        break
      }
      case 'debt': {
        if (defaults!.has(y)) return out('lost', y, held, (100 * held) / s.span, 'default')
        if (y === end) return out('won', y, held, 100)
        break
      }
      case 'regrow': {
        if (y % I !== 0) break
        best = townsOf(h, p, y)
        if (best >= need) return out('won', y, best, 100)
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
  // (lane v8d, AI play-test #9: "0 of 29 towns" for a realm of 19: until the first count the realm has the towns it has; only what is shown of an attempt still open)
  if (g.kind === 'regrow' && Y < end && Math.floor(Y / I) * I <= s.from) best = townsOf(h, realmAt(h, s, Y), Y)
  const value = years ? n : best
  if (Y >= end) return out('lost', end, value, (100 * value) / need, 'time')
  return out('open', Y, value, (100 * value) / need)
}
