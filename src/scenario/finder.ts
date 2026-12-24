// Scenarios: finds starts in a history nobody rules (pure). A start's year and before are the same with a seat on, so what is found here
// is what the player meets; what comes after (`fate`) is only used to rank, never shown.
import { AccessionHow, BondKind, WarKind } from '../contract.ts'
import type { History } from '../contract.ts'
import { debtOf, judge, overlordAt, peopleOf, townsOf, type Goal, type Start } from './goals.ts'

export const THEMES = ['child', 'debt', 'giant', 'last', 'yoke', 'lion', 'strings'] as const
export type Theme = (typeof THEMES)[number]
export interface Found extends Start {
  theme: Theme
  /** Numbers of the start the words use (and the promise test checks). */
  facts: Record<string, number>
  /** What happens with nobody on the throne: won, lost or open, and when. */
  fate: string
}

export const SPAN: Record<Theme, number> = { child: 60, debt: 30, giant: 80, last: 100, yoke: 80, lion: 60, strings: 60 }

/** strings: the realm whose capital town c is at y, -1. */
export function capitalOfAt(h: History, c: number, y: number): number {
  for (const P of h.polities ?? []) {
    if (P.foundedYear > y || (P.endedYear >= 0 && P.endedYear <= y)) continue
    let k = P.capitals.length - 1
    while (k > 0 && P.capitalYears[k] > y) k--
    if (P.capitals[k] === c) return P.id
  }
  return -1
}

/** Does the start still offer what its theme promises? The facts, or null. Reads nothing after `from` (a child crowned in the seat's first year: that year). */
export function promise(h: History, theme: Theme, p: number, from: number): Record<string, number> | null {
  if (theme === 'strings') {
    // (the seat is a town: the capital of a realm worth ruling)
    const q = capitalOfAt(h, p, from), towns = townsOf(h, q, from)
    return q >= 0 && towns >= 10 ? { towns, people: Math.round(peopleOf(h, q, from)), foe: q } : null
  }
  const P = h.polities?.[p]
  if (!P || P.foundedYear >= from || (P.endedYear >= 0 && P.endedYear <= from)) return null
  const towns = townsOf(h, p, from), people = peopleOf(h, p, from), lord = overlordAt(h, p, from)
  let r = null as (typeof h.rulers)[number] | null
  for (const x of h.rulers ?? []) if (x.polity === p && x.acceded <= from && (x.ended < 0 || x.ended > from)) r = x
  if (theme === 'child' && r && !(from - r.born <= 10)) {
    // (or the old ruler dies in the seat's first year and the child follows him: the regency then begins under the player, "Who holds the seal?")
    const old = r, next = (h.rulers ?? []).find((x) => x.polity === p && x.acceded === from + 1 && x.dynasty === old.dynasty)
    return next && next.how === AccessionHow.Inherited && from + 1 - next.born >= 3 && from + 1 - next.born <= 10 && towns >= 5 && lord < 0 ? { towns, people: Math.round(people), age: from + 1 - next.born, crowned: from + 1 } : null
  }
  if (!r || r.dynasty < 0) return null
  const base = { towns, people: Math.round(people), age: from - r.born }
  switch (theme) {
    case 'child':
      return from - r.born >= 3 && from - r.born <= 10 && r.how === AccessionHow.Inherited && from - r.acceded <= 1 && towns >= 5 && lord < 0 ? base : null
    case 'debt': {
      const debt = debtOf(h, p, from)
      return debt >= 2 && towns >= 5 && lord < 0 && base.age >= 16 ? { ...base, debt: Math.round(debt * 10) / 10 } : null
    }
    case 'giant': {
      // the strongest realm that made war on us in the last 60 years, at least three times our people
      let q = -1, best = 0
      const W = h.wars
      for (let w = 0; w < W.count; w++) {
        if (W.kind[w] !== WarKind.Conquest || W.defender[w] !== p || W.startYear[w] > from || W.startYear[w] < from - 60) continue
        const a = W.attacker[w], n = peopleOf(h, a, from)
        if (n > best) { best = n; q = a }
      }
      return q >= 0 && best >= 3 * people && towns >= 4 && lord < 0 && base.age >= 16 ? { ...base, foe: q, times: Math.round((10 * best) / people) / 10 } : null
    }
    case 'last': {
      let peak = 0, peakY = 0
      for (let y = Math.max(P.foundedYear, from - 200); y < from; y += h.snapshotInterval) { const n = townsOf(h, p, y); if (n > peak) { peak = n; peakY = y } }
      return towns >= 1 && towns <= 2 && peak >= 8 && base.age >= 16 ? { ...base, peak, peakYear: peakY } : null
    }
    case 'lion': {
      // a young and warlike ruler, new to the throne of a middling realm
      return base.age >= 16 && base.age <= 26 && r.warlike >= 0.6 && from - r.acceded <= 1 && r.how === AccessionHow.Inherited && towns >= 6 && towns <= 30 && lord < 0 ? base : null
    }
    case 'yoke': {
      if (lord < 0 || towns < 4 || base.age < 16) return null
      let since = from, vassal = 0
      const B = h.bonds
      for (let k = 0; k < B.count; k++) if (B.a[k] === p && B.b[k] === lord && B.startYear[k] <= from && (B.endYear[k] < 0 || B.endYear[k] > from) && (B.kind[k] === BondKind.Vassal || B.kind[k] === BondKind.Tribute)) { since = B.startYear[k]; vassal = B.kind[k] === BondKind.Vassal ? 1 : 0 }
      return vassal && from - since >= 3 ? { ...base, foe: lord, since, times: Math.round((10 * peopleOf(h, lord, from)) / people) / 10 } : null
    }
  }
}

export function goalOf(theme: Theme, f: Record<string, number>): Goal {
  switch (theme) {
    case 'child': return { kind: 'house', need: SPAN.child }
    case 'debt': return { kind: 'debt', need: SPAN.debt }
    case 'giant': return { kind: 'stand', need: Math.max(3, Math.ceil(f.towns / 2)) }
    case 'last': return { kind: 'regrow', need: 6 }
    case 'yoke': return { kind: 'free', need: 10 }
    case 'strings': return { kind: 'strings', need: 4 }
    case 'lion': return { kind: 'regrow', need: f.towns + Math.max(5, Math.ceil(f.towns / 2)) }
  }
}

/** Every start of h between `lo` and `hi`, the first year of each chance only (a realm offers a theme again after 60 years). */
export function findStarts(h: History, seed: number, lo = 500, hi = h.years - 110): Found[] {
  const out: Found[] = []
  const last = new Map<string, number>()
  for (let y = lo; y <= hi; y++) {
    for (const P of h.polities ?? []) {
      if (P.foundedYear >= y || (P.endedYear >= 0 && P.endedYear <= y)) continue
      for (const theme of THEMES) {
        if (theme === 'strings') continue // (any capital will do: chosen by hand, favourites.txt)
        // (all but the child's are read from snapshots)
        if (theme !== 'child' && theme !== 'lion' && y % 10 !== 0) continue
        const key = `${theme}:${P.id}`
        if (y - (last.get(key) ?? -999) < 60) continue
        const facts = promise(h, theme, P.id, y)
        if (!facts) continue
        last.set(key, y)
        const s: Start = { seed, polity: P.id, from: y, span: SPAN[theme], goal: goalOf(theme, facts) }
        const v = judge(h, s, y + SPAN[theme])
        out.push({ ...s, theme, facts, fate: `${v.state}${v.why ? `:${v.why}` : ''}@${v.year}` })
      }
    }
  }
  return out
}
