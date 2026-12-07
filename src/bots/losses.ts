// lane R1: the share of the seat's big losses the player saw as a card before or when they happened (play-test #3: Tidu became
// a vassal, lost its throne to a kinsman, lost a province and was absorbed with one card in ten years). A loss and the cards that
// count as seeing it:
//   vassal     the realm bowed as a vassal or tributary (BecameVassal, extra 0)  an Overlord or War-on-us card in [y - 5, y]
//   usurp      a ruler of the realm took the throne by usurpation                a Crisis card in y, or a General card in [y - 10, y]
//   breakaway  towns rose and left the realm, or a province or colony seceded   a Revolt card in y (one loss a year)
//   absorb     the realm was absorbed whole (PolityEnded, cause Absorbed)       an absorption warning (Overlord info 1 or 7) in [y - 30, y]
// The evaluator reads the History; the bot never does (personas.ts).
import { AccessionHow, DecisionKind, EventType, PolityEnd, PolityOrigin } from '../contract.ts'
import type { History } from '../contract.ts'

export type LossKind = 'vassal' | 'usurp' | 'breakaway' | 'absorb'
export interface BigLoss { year: number; kind: LossKind; seen: boolean }
export interface LossCoverage { losses: number; seen: number; byKind: Record<LossKind, [number, number]>; list: BigLoss[] }

/** The capital of polity p at `year` (History.polities capitals), -1. */
function capitalAt(h: History, p: number, year: number): number {
  const P = h.polities?.[p]
  if (!P) return -1
  let c = -1
  for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] <= year) c = P.capitals[i]
  return c
}
/** The polity holding town id at the first snapshot at or after `year`. */
function townAfter(h: History, id: number, year: number): number {
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.ceil(year / h.snapshotInterval)))
  return id >= 0 && id < N ? h.polity[q * N + id] : -1
}

/** The seat's big losses in (from, years] and whether a card (the decisions `shown`) told of each. */
export function lossCoverage(h: History, shown: readonly number[]): LossCoverage {
  const S = h.seat
  const out: LossCoverage = { losses: 0, seen: 0, byKind: { vassal: [0, 0], usurp: [0, 0], breakaway: [0, 0], absorb: [0, 0] }, list: [] }
  if (!S) return out
  const D = S.decisions, from = S.seat.from, Y = h.years
  const polAt = (y: number) => (y >= from && y - from < S.polityAt.length ? S.polityAt[y - from] : -1)
  const cards = shown.map((d) => ({ y: D.year[d], k: D.kind[d], i: D.info?.[d] ?? -1 }))
  const any = (lo: number, hi: number, f: (c: { k: number; i: number }) => boolean) => cards.some((c) => c.y >= lo && c.y <= hi && f(c))
  const add = (year: number, kind: LossKind, seen: boolean) => { out.list.push({ year, kind, seen }); out.losses++; out.byKind[kind][0]++; if (seen) { out.seen++; out.byKind[kind][1]++ } }
  const E = h.events
  const riseYears = new Set<number>()
  for (let e = 0; e < E.length; e++) {
    const x = E[e]
    if (x.year <= from || x.year > Y) continue
    const p = polAt(x.year) >= 0 ? polAt(x.year) : x.type === EventType.PolityEnded ? polAt(x.year - 1) : -1 // (the year the realm ends the seat holds none)
    if (p < 0) continue
    const cap = capitalAt(h, p, x.year)
    if (x.type === EventType.BecameVassal && (x.extra ?? 0) === 0 && x.settlement === cap) {
      add(x.year, 'vassal', any(x.year - 5, x.year, (c) => c.k === DecisionKind.Overlord || c.k === DecisionKind.WarOnUs))
    } else if (x.type === EventType.Revolt && x.other === cap && !riseYears.has(x.year)) {
      let crushed = false
      for (let j = e + 1; j < E.length && E[j].year === x.year; j++) if (E[j].type === EventType.RevoltCrushed && E[j].settlement === x.settlement) { crushed = true; break }
      if (crushed || townAfter(h, x.settlement, x.year + 1) === p) continue
      riseYears.add(x.year)
    } else if (x.type === EventType.PolityFounded && h.polities?.[x.value]?.parent === p && (h.polities[x.value].origin === PolityOrigin.Revolt || h.polities[x.value].origin === PolityOrigin.Colonial)) {
      riseYears.add(x.year)
    } else if (x.type === EventType.PolityEnded && x.value === p && h.polities?.[p]?.endCause === PolityEnd.Absorbed) {
      add(x.year, 'absorb', any(x.year - 30, x.year, (c) => c.k === DecisionKind.Overlord && (c.i === 1 || c.i === 7)))
    }
  }
  for (const y of riseYears) add(y, 'breakaway', any(y, y, (c) => c.k === DecisionKind.Revolt))
  for (const r of h.rulers ?? []) {
    if (r.how !== AccessionHow.Usurped || r.acceded <= from || r.acceded > Y || polAt(r.acceded) !== r.polity) continue
    add(r.acceded, 'usurp', any(r.acceded, r.acceded, (c) => c.k === DecisionKind.Crisis) || any(r.acceded - 10, r.acceded, (c) => c.k === DecisionKind.General))
  }
  out.list.sort((a, b) => a.year - b.year)
  return out
}
