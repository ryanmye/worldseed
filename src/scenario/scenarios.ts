// Scenarios: the picks (picks.ts, written by scripts/scenarios.ts) as links, and their words. A link carries its own goal (scn=), so a game kept
// under old picks is judged by the goal it was begun with after the picks have changed. DOM-free.
import { decodeSeat, encodeSeat, SeatKind } from '../contract.ts'
import { THEMES, type Theme } from './finder.ts'
import type { Goal, GoalKind, Start, Verdict } from './goals.ts'

export interface Pick extends Start {
  theme: Theme
  /** The link version it was found and played in: its link pins it. */
  v: number
  facts: Record<string, number>
  names: { realm: string; ruler: string; foe?: string; city?: string }
  /** The test reigns: the scores (0..100; 100 won) of the bots that played it. */
  tests: number[]
}

export const KIND: Record<Theme, GoalKind> = { child: 'house', debt: 'debt', giant: 'stand', last: 'regrow', stolen: 'city', yoke: 'free', lion: 'regrow' }

/** scn=: `<id>.<theme>.<span>.<need>[.<town>]`; id is the theme for the six, the date for a daily. */
export const encodeScn = (id: string, theme: Theme, span: number, g: Goal): string => `${id}.${theme}.${span}.${g.need}${g.city !== undefined ? `.${g.city}` : ''}`

export interface Attempt extends Start { id: string; theme: Theme; daily: boolean }
export const isDate = (x: string): boolean => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`))

/** The attempt an address is (null: an ordinary game, or a scn= that does not parse). */
export function attemptOf(search: string): Attempt | null {
  const q = new URLSearchParams(search), seat = decodeSeat(q.get('seat') ?? ''), f = (q.get('scn') ?? '').split('.')
  const theme = THEMES.find((t) => t === f[1])
  const n = f.slice(2).map(Number)
  if (!seat || seat.kind !== SeatKind.Polity || !theme || f.length < 4 || f.length > 5 || n.some((x) => !Number.isInteger(x) || x < 0) || !(n[0] >= 10 && n[0] <= 500) || n[1] < 1) return null
  if ((theme === 'stolen') !== (n.length === 3)) return null
  return { id: f[0], theme, daily: isDate(f[0]), seed: Number(q.get('seed')) || 0, polity: seat.id, from: seat.from, span: n[0], goal: { kind: KIND[theme], need: n[1], ...(n.length === 3 ? { city: n[2] } : {}) } }
}

/** The start's address: an ordinary throne link with its goal. */
export function pickLink(p: Pick, id: string = p.theme): string {
  const q = new URLSearchParams({ seed: String(p.seed), seat: encodeSeat({ kind: SeatKind.Polity, id: p.polity, from: p.from }), preset: 'dramatic', lang: '1', v: String(p.v), scn: encodeScn(id, p.theme, p.span, p.goal) })
  return `?${q}`
}

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`
const big = (x: number) => (x >= 3 ? `${Math.round(x)} times` : x >= 1.8 ? 'twice' : x >= 1.3 ? 'half again' : 'about')

export const TITLE: Record<Theme, string> = {
  child: 'A child on the throne', debt: 'The empty treasury', giant: 'In the giant’s shadow', last: 'What is left of an empire', stolen: 'The stolen capital', yoke: 'Under the yoke', lion: 'The young lion',
}
/** The hook: one or two lines, only of what is so on the first day. */
export function hook(p: Pick): string {
  const f = p.facts, N = p.names
  switch (p.theme) {
    case 'child': return `${N.ruler} of ${N.realm} is ${f.age} years old. The regents bow low, and count the years.`
    case 'debt': return `${N.realm} owes ${n(Math.round(f.debt), 'year')} of everything the crown earns. The lenders have stopped smiling.`
    case 'giant': return `${N.foe} has ${big(f.times)} our people, and has marched on ${N.realm} before.`
    case 'last': return `In ${f.peakYear} ${N.realm} ruled ${f.peak} towns. Today it rules ${f.towns === 1 ? 'one' : 'two'}.`
    case 'stolen': return `${N.foe} took ${N.city} in ${f.lost}. It was the capital of ${N.realm}, and the old kings lie buried there.`
    case 'yoke': return `${N.realm} has knelt to ${N.foe} since ${f.since}. Realms that kneel too long are swallowed whole.`
    case 'lion': return `${N.ruler} is ${f.age}, newly crowned, and already bored with ${f.towns} towns.`
  }
}
export function goalWords(theme: Theme, span: number, g: Goal, city = 'the old capital'): string {
  switch (theme) {
    case 'child': return `Keep the crown in the child’s family for ${span} years.`
    case 'debt': return `Pay it all back within ${span} years, and never default.`
    case 'giant': return `Kneel to nobody for ${span} years, and still hold ${g.need} towns.`
    case 'last': return `Rule ${g.need} towns again within ${span} years.`
    case 'stolen': return `Take ${city} back within ${span} years.`
    case 'lion': return `Rule ${g.need} towns within ${span} years.`
    case 'yoke': return `Be free for ${g.need} years running, within ${span} years.`
  }
}
/** "Hard: 2 of 8 test reigns won it": the bots' own count, nothing smoothed. */
export function difficulty(tests: readonly number[]): { word: string; won: number; of: number } {
  const won = tests.filter((x) => x >= 100).length, of = tests.length, r = of ? won / of : 0
  return { won, of, word: r >= 0.7 ? 'Gentle' : r >= 0.45 ? 'Even' : r >= 0.2 ? 'Hard' : 'Brutal' }
}

/** The goal line while playing: how far, and the years left. */
export function progress(theme: Theme, s: Start, v: Verdict): string {
  if (v.state === 'won') return `Goal reached in ${v.year}`
  if (v.state === 'lost') return `Goal lost in ${v.year}`
  const left = `${n(Math.max(0, s.from + s.span - v.year), 'year')} left`
  switch (theme) {
    case 'child': return `The family’s crown: ${v.value} of ${v.need} years`
    case 'giant': return `Unbowed: ${v.value} of ${v.need} years`
    case 'debt': return `Debt paid: ${v.value}% · ${left}`
    case 'last': case 'lion': return `${v.value} of ${v.need} towns · ${left}`
    case 'stolen': return `The old capital: not ours yet · ${left}`
    case 'yoke': return `${v.value > 0 ? `Free for ${v.value} of ${v.need} years` : 'Still kneeling'} · ${left}`
  }
}

/** How it ended: a headline and a line. */
export function ending(theme: Theme, s: Start, v: Verdict): { head: string; text: string } {
  const early = s.from + s.span - v.year, held = v.year - s.from
  if (v.state === 'won') {
    const soon = early > 0 ? ` ${n(early, 'year')} to spare.` : ''
    switch (theme) {
      case 'child': return { head: 'The crown held', text: `${s.span} years, and the child’s own blood still sits on the throne. Nobody counts the years any more.` }
      case 'debt': return { head: 'Paid in full', text: `The last debt was struck from the books in ${v.year}.${soon}` }
      case 'giant': return { head: 'It never knelt', text: `${s.span} years beside the giant, and no lord above yours.` }
      case 'last': return { head: 'An empire again, almost', text: `${v.value} towns fly your colours in ${v.year}.${soon}` }
      case 'lion': return { head: 'They remember the name', text: `${v.value} towns under one crown in ${v.year}.${soon}` }
      case 'stolen': return { head: 'Home', text: `In ${v.year} your banner went up over the old capital.${soon}` }
      case 'yoke': return { head: 'No lord above you', text: `${v.need} years free. By ${v.year} the young have never seen tribute carried out of the gate.${soon}` }
    }
  }
  if (v.why === 'seat') return { head: 'The realm is gone', text: `It lasted ${n(held, 'year')} under you, to ${v.year}.` }
  switch (theme) {
    case 'child': return { head: 'Another house has the crown', text: `The family held it ${held} of ${s.span} years.` }
    case 'debt': return v.why === 'default'
      ? { head: 'The crown broke its word', text: `In ${v.year} the lenders were told there would be no more payments. ${v.value > 0 ? `${v.value}% had been paid.` : 'Nothing had been paid.'}` }
      : { head: 'Still in debt', text: `${s.span} years, and ${v.value > 0 ? `${100 - v.value}% of the debt is` : 'all of the debt is'} still owed.` }
    case 'giant': return v.why === 'bowed' ? { head: 'You knelt', text: `${held} of ${s.span} years unbowed. In ${v.year} the realm took a lord above its own.` } : { head: 'Free, and very small', text: `Nobody’s vassal after ${s.span} years, but fewer than ${s.goal.need} towns are left to be proud of it.` }
    case 'last': return { head: 'The map did not change back', text: `${v.value} of ${v.need} towns after ${s.span} years.` }
    case 'lion': return { head: 'The lion grew old', text: `${n(v.value, 'town')} after ${s.span} years, and ${v.need} were wanted.` }
    case 'stolen': return { head: 'The capital is still theirs', text: `${s.span} years, and another realm’s banner still flies over it.` }
    case 'yoke': return { head: 'Still on your knees', text: v.value > 0 ? `Free for ${n(v.value, 'year')} at the end, and ${v.need} were asked.` : `${s.span} years, and the tribute still goes out of the gate.` }
  }
}
/** Against the test reigns ('' when there are none to compare with). */
export function against(v: Verdict, tests: readonly number[]): string {
  if (!tests.length) return ''
  const won = tests.filter((x) => x >= 100).length
  if (v.state === 'won') return won === 0 ? `None of ${tests.length} test reigns managed it.` : won === tests.length ? `So did all ${won} test reigns.` : `${won} of ${tests.length} test reigns managed it.`
  const less = tests.filter((x) => x < v.score).length
  return less === 0 ? `All ${tests.length} test reigns came at least as far.` : `Further than ${less} of ${tests.length} test reigns.`
}
