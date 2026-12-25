// Scenarios: the picks (picks.ts, written by scripts/scenarios.ts) as links, and their words. A link carries its own goal (scn=), so a game kept
// under old picks is judged by the goal it was begun with after the picks have changed. DOM-free.
import { AmbitionKind, decodeSeat, encodeSeat, SeatKind } from '../contract.ts'
import type { SeatOptions } from '../contract.ts'
import { SPAN, THEMES, type Theme } from './finder.ts'
import type { Goal, GoalKind, Start, Verdict } from './goals.ts'

export interface Pick extends Start {
  theme: Theme
  /** The link version it was found and played in: its link pins it. */
  v: number
  facts: Record<string, number>
  names: { realm: string; ruler: string; foe?: string }
  /** The test reigns: the scores (0..100; 100 won) of the bots that played it. */
  tests: number[]
}

export const KIND: Record<Theme, GoalKind> = { child: 'house', debt: 'debt', giant: 'stand', last: 'regrow', yoke: 'free', lion: 'regrow', strings: 'strings', war: 'stand', fallen: 'house', claim: 'house', torn: 'house', oldwar: 'stand', unpaid: 'stand', heir: 'house' }

/** The goal of a theme's link: a crown to keep for `need` years, or (a need that is not the span: link version 9's starts) for the span, and `need` towns at its end. */
export const goalFor = (theme: Theme, span: number, need: number): Goal => ({ kind: KIND[theme] === 'house' && need !== span ? 'crown' : KIND[theme], need })

/** scn=: `<id>.<theme>.<span>.<need>`; id is the theme for the six, the date for a daily. */
export const encodeScn = (id: string, theme: Theme, span: number, g: Goal): string => `${id}.${theme}.${span}.${g.need}`

export interface Attempt extends Start { id: string; theme: Theme; daily: boolean }
export const isDate = (x: string): boolean => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`))

/** The attempt an address is (null: an ordinary game, or a scn= that does not parse). */
export function attemptOf(search: string): Attempt | null {
  const q = new URLSearchParams(search), seat = decodeSeat(q.get('seat') ?? ''), f = (q.get('scn') ?? '').split('.')
  const theme = THEMES.find((t) => t === f[1])
  const n = f.slice(2).map(Number)
  if (!seat || !theme || seat.kind !== (theme === 'strings' ? SeatKind.Network : SeatKind.Polity) || f.length !== 4 || n.some((x) => !Number.isInteger(x) || x < 0) || !(n[0] >= 10 && n[0] <= 500) || n[1] < 1) return null
  return { id: f[0], theme, daily: isDate(f[0]), seed: Number(q.get('seed')) || 0, polity: seat.id, from: seat.from, span: n[0], goal: goalFor(theme, n[0], n[1]) }
}

/**
 * The seat of a start. Its goal is the reign's purpose, so the throne is taken with an ambition already named (Endure, which no start outlasts):
 * link version 6 then asks for none on its first card, and the page shows the goal's line in the ambition's place (keeper.ts, play.css).
 */
export const seatOf = (theme: Theme, id: number, from: number): SeatOptions => (theme === 'strings' ? { kind: SeatKind.Network, id, from } : { kind: SeatKind.Polity, id, from, ambitions: [AmbitionKind.Endure] })

/** The start's address: an ordinary throne link with its goal. */
export function pickLink(p: Pick, id: string = p.theme): string {
  const q = new URLSearchParams({ seed: String(p.seed), seat: encodeSeat(seatOf(p.theme, p.polity, p.from)), preset: 'dramatic', lang: '1', v: String(p.v), scn: encodeScn(id, p.theme, p.span, p.goal) })
  return `?${q}`
}

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`
const big = (x: number) => (x >= 3 ? `${Math.round(x)} times` : x >= 1.8 ? 'twice' : x >= 1.3 ? 'half again' : 'about')

export const TITLE: Record<Theme, string> = {
  child: 'A child on the throne', debt: 'The empty treasury', giant: 'In the giant’s shadow', last: 'What is left of an empire', yoke: 'Under the yoke', lion: 'The young lion', strings: 'The hand behind the throne',
  war: 'War before breakfast', fallen: 'An empty saddle', claim: 'Two heirs, one chair', torn: 'A kingdom in two pieces', oldwar: 'The war nobody finished', unpaid: 'Nobody has paid the army', heir: 'The wrong heir',
}
/** The hook: one or two lines, only of what is so on the first day, or comes true in the first year (finder.ts OPENED). */
export function hook(p: Pick): string {
  const f = p.facts, N = p.names
  switch (p.theme) {
    case 'child': return `${N.ruler} of ${N.realm} is ${f.age} years old. The regents bow low, and count the years.`
    case 'debt': return `${N.realm} owes ${n(Math.round(f.debt), 'year')} of everything the crown earns. The lenders have stopped smiling.`
    case 'giant': return `${N.foe} has ${big(f.times)} our people, and has marched on ${N.realm} before.`
    case 'last': return `In ${f.peakYear} ${N.realm} ruled ${f.peak} towns. Today it rules ${f.towns === 1 ? 'one' : 'two'}.`
    case 'yoke': return `${N.realm} has knelt to ${N.foe} since ${f.since}. Realms that kneel too long are swallowed whole.`
    case 'strings': return `${N.realm} has a crown, ${f.towns} towns and five great officers of state. You have honest shops, and a door behind them.`
    case 'lion': return `${N.ruler} is ${f.age}, newly crowned, and already bored with ${f.towns} towns.`
    case 'war': return `${N.foe} ${f.times >= 1.3 ? `has ${big(f.times)} our people, and its` : 'is a good neighbour until tomorrow. Its'} letter is at the gate of ${N.realm}. It is not an invitation.`
    case 'fallen': return `${N.ruler} of ${N.realm} is leading the army against ${N.foe} in person. The horse will come home first.`
    case 'claim': return `${N.ruler} of ${N.realm} is ${f.age} and will not see another winter. Two relatives have already measured the chair.`
    case 'torn': return `Part of ${N.realm} is about to swear to another crown. Both armies will carry the same flag.`
    case 'oldwar': return `${N.realm} has been at war with ${N.foe} since ${f.since}. The reasons were very good at the time.`
    case 'unpaid': return `${N.realm} is at war with ${N.foe}, and the chest is empty. The soldiers have not been told.`
    case 'heir': return `${N.ruler} of ${N.realm} is dying, and has a lawful heir. Somebody else in the family is quicker.`
  }
}
export function goalWords(theme: Theme, span: number, g: Goal): string {
  const towns = g.kind === 'crown' ? `, and rule ${g.need} towns at the end of it` : ''
  switch (theme) {
    case 'child': return `Keep the crown in the child’s family for ${span} years${towns}.`
    case 'debt': return `Go ${span} years without breaking the crown’s word to a lender.`
    // (a start with its own span may ask for more towns than there are)
    case 'giant': case 'war': case 'oldwar': case 'unpaid': return `Kneel to nobody for ${span} years, and ${span === SPAN.giant ? `still hold ${g.need} towns` : `rule ${g.need} towns at the end of it`}.`
    case 'last': return `Rule ${g.need} towns again within ${span} years.`
    case 'strings': return `Have ${g.need} of the five officers in your pocket within ${span} years.`
    case 'lion': return `Rule ${g.need} towns within ${span} years.`
    case 'fallen': case 'claim': case 'heir': case 'torn': return `Keep the crown in the same family for ${span} years${towns}.`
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
    case 'child': case 'fallen': case 'claim': case 'heir': case 'torn': return `The family’s crown: ${v.value} of ${v.need} years${s.goal.kind === 'crown' ? ` · ${s.goal.need} towns at the end` : ''}`
    case 'giant': case 'war': case 'oldwar': case 'unpaid': return `Unbowed: ${v.value} of ${v.need} years${s.span === SPAN.giant ? '' : ` · ${s.goal.need} towns at the end`}`
    case 'debt': return `Word kept to the lenders: ${v.value} of ${v.need} years`
    case 'strings': return `${v.value} of ${v.need} officers ours · ${left}`
    case 'last': case 'lion': return `${v.value} of ${v.need} towns · ${left}`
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
      case 'debt': return { head: 'Good as its word', text: `${s.span} years of thin soup and honest books. The lenders bow when the crown goes by.` }
      case 'giant': return { head: 'It never knelt', text: `${s.span} years beside the giant, and no lord above yours.` }
      case 'last': return { head: 'An empire again, almost', text: `${v.value} towns fly your colours in ${v.year}.${soon}` }
      case 'strings': return { head: 'The crown nods when you nod', text: `Since ${v.year} nothing is signed there before you have read it.${soon}` }
      case 'lion': return { head: 'They remember the name', text: `${v.value} towns under one crown in ${v.year}.${soon}` }
      case 'war': return { head: 'Breakfast was served', text: `${s.span} years after the letter came, and nobody has made you kneel.` }
      case 'oldwar': return { head: 'Somebody finished it', text: `${s.span} years, and no lord above yours. The reasons are still very good.` }
      case 'unpaid': return { head: 'The army was paid, more or less', text: `${s.span} years on, the realm stands and kneels to nobody.` }
      case 'fallen': return { head: 'Somebody caught the horse', text: `${s.span} years, and the same family is still in the saddle.` }
      case 'claim': return { head: 'One chair was enough', text: `${s.span} years, and the crown never left the family. The family still does not talk.` }
      case 'heir': return { head: 'The right one after all', text: `${s.span} years, and the crown is still in the family. Nobody mentions how it got there.` }
      case 'torn': return { head: 'In one piece', text: `${s.span} years, one crown and one flag. The other half says it was never really gone.` }
      case 'yoke': return { head: 'No lord above you', text: `${v.need} years free. By ${v.year} the young have never seen tribute carried out of the gate.${soon}` }
    }
  }
  if (v.why === 'seat' && theme === 'strings') return { head: 'They came at dawn', text: `The last house was shut in ${v.year}, ${n(held, 'year')} after the first one opened.` }
  if (v.why === 'seat') return { head: 'The realm is gone', text: `It lasted ${n(held, 'year')} under you, to ${v.year}.` }
  switch (theme) {
    case 'child': case 'fallen': case 'claim': case 'heir': case 'torn':
      if (v.why === 'time') return { head: 'The right family, a small realm', text: `The crown stayed in the family for ${s.span} years, but it rules fewer than ${s.goal.need} towns.` }
      return { head: 'Another house has the crown', text: `The family held it ${held} of ${s.span} years.` }
    case 'debt': return { head: 'The crown broke its word', text: `${held} of ${s.span} years. In ${v.year} the lenders were told there would be no more payments.` }
    case 'giant': case 'war': case 'oldwar': case 'unpaid': return v.why === 'bowed' ? { head: 'You knelt', text: `${held} of ${s.span} years unbowed. In ${v.year} the realm took a lord above its own.` } : { head: 'Free, and very small', text: `Nobody’s vassal after ${s.span} years, but with fewer than ${s.goal.need} towns to be proud of it.` }
    case 'last': return { head: 'The map did not change back', text: `${v.value} of ${v.need} towns after ${s.span} years.` }
    case 'strings': return { head: 'Still only a tavern', text: `${v.value} of ${v.need} officers after ${s.span} years. The crown makes its own decisions.` }
    case 'lion': return { head: 'The lion grew old', text: `${n(v.value, 'town')} after ${s.span} years, and ${v.need} were wanted.` }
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
