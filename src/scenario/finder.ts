// Scenarios: finds starts in a history nobody rules (pure). A start's year and before are the same with a seat on, so what is found here
// is what the player meets; what comes after (`fate`) is only used to rank, never shown.
import { AccessionHow, BondKind, DecisionKind, EventType, ReckonWhy, ReignEnd, TidingWhy, WarKind } from '../contract.ts'
import type { History } from '../contract.ts'
import { debtOf, judge, overlordAt, peopleOf, townsOf, type Goal, type Start } from './goals.ts'

export const THEMES = ['child', 'debt', 'giant', 'last', 'yoke', 'lion', 'strings', 'war', 'fallen', 'claim', 'torn', 'oldwar', 'unpaid', 'heir'] as const
export type Theme = (typeof THEMES)[number]
/** Themes named after an event of the seat's first year (as a child's crowning can be): it is the first thing the player meets. */
export const OPENED: readonly Theme[] = ['war', 'fallen', 'claim', 'torn', 'oldwar', 'unpaid', 'heir']
export interface Found extends Start {
  theme: Theme
  /** Numbers of the start the words use (and the promise test checks). */
  facts: Record<string, number>
  /** What happens with nobody on the throne: won, lost or open, and when. */
  fate: string
}

export const SPAN: Record<Theme, number> = { child: 60, debt: 30, giant: 80, last: 100, yoke: 80, lion: 60, strings: 60, war: 40, fallen: 50, claim: 50, torn: 50, oldwar: 40, unpaid: 40, heir: 50 }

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

/** Does the start still offer what its theme promises? The facts, or null. Reads nothing after `from` (a child crowned in the seat's first year, and the OPENED themes: that year). */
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
  // (a republic has no house to lose, but wars and empty chests like anybody's)
  if (!r || (r.dynasty < 0 && !['war', 'torn', 'oldwar', 'unpaid'].includes(theme))) return null
  const base = { towns, people: Math.round(people), age: from - r.born }
  const first = from + 1, W = h.wars
  /** The oldest war of ours that goes on on the first day (its king's last: in the first year) and into the first year (-1 none). */
  const oldWar = (): number => { for (let w = 0; w < W.count; w++) if (W.kind[w] === WarKind.Conquest && (W.attacker[w] === p || W.defender[w] === p) && W.startYear[w] <= (theme === 'fallen' ? first : from) && (W.endYear[w] < 0 || W.endYear[w] >= first)) return w; return -1 }
  const against = (w: number) => { const q = W.attacker[w] === p ? W.defender[w] : W.attacker[w]; return { foe: q, times: Math.round((10 * peopleOf(h, q, from)) / Math.max(1, people)) / 10, since: W.startYear[w] } }
  if (OPENED.includes(theme) && (towns < 5 || base.age < 16 || (lord >= 0 && ['war', 'oldwar', 'unpaid'].includes(theme)))) return null
  switch (theme) {
    case 'war': {
      // (declared on us in the first year, by a realm about our size or larger)
      for (let w = 0; w < W.count; w++) if (W.kind[w] === WarKind.Conquest && W.defender[w] === p && W.startYear[w] === first) { const a = against(w); if (a.times >= 0.8) return { ...base, foe: a.foe, times: a.times } }
      return null
    }
    case 'fallen': {
      const w = oldWar()
      return r.ended === first && r.end === ReignEnd.Battle && w >= 0 ? { ...base, foe: against(w).foe } : null
    }
    case 'claim':
      return r.ended === first && r.end === ReignEnd.Natural && h.events.some((e) => e.type === EventType.SuccessionCrisis && e.year === first && e.value === p) ? base : null
    case 'heir':
      return r.ended === first && r.end === ReignEnd.Natural && (h.rulers ?? []).some((x) => x.polity === p && x.acceded === first && x.how === AccessionHow.Usurped && x.dynasty === r!.dynasty) ? base : null
    case 'torn': {
      for (let w = 0; w < W.count; w++) if (W.kind[w] === WarKind.CivilWar && W.startYear[w] === first && (W.attacker[w] === p || W.defender[w] === p)) return { ...base, foe: against(w).foe }
      return null
    }
    case 'oldwar': case 'unpaid': {
      const w = oldWar()
      return w >= 0 ? { ...base, ...against(w) } : null
    }
    case 'child':
      return from - r.born >= 3 && from - r.born <= 10 && r.how === AccessionHow.Inherited && from - r.acceded <= 1 && towns >= 5 && lord < 0 ? base : null
    case 'debt': {
      const debt = debtOf(h, p, from)
      return debt >= 2 && towns >= 5 && lord < 0 && base.age >= 16 ? { ...base, debt: Math.round(debt * 10) / 10 } : null
    }
    case 'giant': {
      // the strongest realm that made war on us in the last 60 years, at least three times our people
      let q = -1, best = 0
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
    case 'war': case 'oldwar': case 'unpaid': return { kind: 'stand', need: Math.max(3, Math.ceil(0.7 * f.towns)) }
    case 'fallen': case 'claim': case 'heir': case 'torn': return { kind: 'house', need: SPAN[theme] }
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
        if (theme === 'strings' || OPENED.includes(theme)) continue // (any capital will do: chosen by hand, favourites.txt; the first year's: below)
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
  // (those named after an event of the first year: the seat is taken the year before it)
  const at = new Set<string>(), W = h.wars
  const open = (theme: Theme, p: number, from: number) => {
    if (from < lo || from > hi || at.has(`${theme}:${p}:${from}`)) return
    at.add(`${theme}:${p}:${from}`)
    const facts = promise(h, theme, p, from)
    if (!facts) return
    const s: Start = { seed, polity: p, from, span: SPAN[theme], goal: goalOf(theme, facts) }, v = judge(h, s, from + SPAN[theme])
    out.push({ ...s, theme, facts, fate: `${v.state}${v.why ? `:${v.why}` : ''}@${v.year}` })
  }
  for (let w = 0; w < W.count; w++) {
    if (W.kind[w] === WarKind.CivilWar) { open('torn', W.defender[w], W.startYear[w] - 1); open('torn', W.attacker[w], W.startYear[w] - 1) }
    else if (W.kind[w] === WarKind.Conquest) { open('war', W.defender[w], W.startYear[w] - 1); open('oldwar', W.defender[w], W.startYear[w] + 3) }
  }
  for (const r of h.rulers ?? []) if (r.ended > 0) for (const t of ['fallen', 'claim', 'heir'] as const) open(t, r.polity, r.ended - 1)
  for (const e of h.events) if (e.type === EventType.ArmyUnpaid) for (const P of h.polities ?? []) if (P.capitals.includes(e.settlement)) open('unpaid', P.id, e.year - 1)
  return out
}

/**
 * Is the first card (its DecisionKind and `info`) about what the title of its start promises? The card comes before any order, so it is the same
 * for every player. (play-tests 8 and 9: the starts that grip open inside their title; the check of the words is scripts/scenarios.ts about)
 */
export function opensOn(theme: Theme, kind: number, info: number): boolean {
  const K = DecisionKind
  switch (theme) {
    case 'child': return kind === K.StoryCourt
    case 'debt': case 'unpaid': return kind === K.WarTurn || kind === K.WarChest || kind === K.Credit || (kind === K.Reckoning && info !== ReckonWhy.Full && info !== ReckonWhy.League)
    case 'giant': return kind === K.WarTurn || kind === K.WarOnUs || kind === K.Rival
    case 'last': return kind === K.WarTurn || kind === K.WarOnUs || kind === K.Rival || kind === K.Overlord
    case 'yoke': return kind === K.Overlord || kind === K.Rival
    case 'lion': return kind === K.Opening || kind === K.WarOnUs || kind === K.WarTurn
    case 'strings': return kind === K.NetOrigin
    case 'war': return kind === K.WarOnUs
    case 'fallen': return kind === K.Crisis && info === 1000 + ReignEnd.Battle
    case 'claim': return kind === K.Crisis && info === EventType.SuccessionCrisis
    case 'heir': return kind === K.Crisis && info >= 2000
    case 'torn': case 'oldwar': return kind === K.WarTurn
  }
}
/** Can a card of this kind move the count of the goal (`why`: a Tidings card's TidingWhy)? (play-test 9: no goal goes more than about 8 years without one) */
export function movesGoal(kind: number, goal: Goal['kind'], why = -1): boolean {
  if (goal === 'crown') return movesGoal(kind, 'house', why) || movesGoal(kind, 'stand', why)
  const K = DecisionKind
  const war: number[] = [K.WarOnUs, K.Opening, K.Overlord, K.AllianceMade, K.AllianceSought, K.AllyCalls, K.Betrayal, K.Betrayed, K.Battle, K.WarTurn, K.WarChest, K.Rival, K.Recall, K.ColdWar]
  if (kind === K.Tidings) {
    const T = TidingWhy, ours: number[] = goal === 'house' ? [T.Truce, T.HeirGrown, T.NewCrown, T.OwnReign, T.Restless] : goal === 'free' ? [T.Truce, T.TheirWar, T.NewCrown] : [T.Truce, T.TheirWar, T.Restless, T.Walls, T.Land]
    return ours.includes(why)
  }
  switch (goal) {
    case 'strings': return true
    case 'house': return ([K.Heir, K.Crisis, K.Match, K.General, K.Houses, K.Reckoning, K.Revolt, K.WarOnUs, K.WarTurn, K.WarChest, K.Battle, K.Rival, K.Overlord, K.StoryCourt, K.StoryCaptain, K.StoryKin, K.StoryClaim, K.StoryCrown] as number[]).includes(kind)
    case 'debt': return ([K.Credit, K.Default, K.WarChest, K.Reckoning, K.WarOnUs, K.WarTurn, K.Rival, K.Patronage, K.Overlord] as number[]).includes(kind)
    case 'free': return war.includes(kind)
    // (a disputed crown or a mighty general splits a realm, and an army without silver holds no town)
    case 'stand': case 'regrow': return war.includes(kind) || ([K.Revolt, K.Commune, K.FreeTown, K.Crisis, K.General, K.Houses, K.Reckoning] as number[]).includes(kind)
  }
}
