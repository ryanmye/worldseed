// Throne slice (lane N3): the reign's end in words (EVALUATION §4 Lane 3: "a reign-end summary card: what you decided, what
// came of it, your epithet and a share link"). DOM-free: the controller shows it as a message, the bots log it.
import { AIM_KEYS } from '../../../sim/history/seat/goals.ts' // lane words10
import { DecisionKind, EventType, LandmarkRank, OrderKind, OrderStatus, SeatOptionKey, decodeOrders, encodeOrders } from '../../../contract.ts'
import type { History, Ruler } from '../../../contract.ts'
import { Ctx } from '../../sagas/facts.ts'
import { reignFacts, rulerEpithet } from '../../sagas/epithets.ts'
import { optionLabel, decisionTitle } from '../seatFormat.ts'
import { landmarkNameSaid } from '../../languageData.ts'
import { rivalEpitaphs } from './rival.ts' // lane Y2
import { goalNow } from './ambition.ts' // lane Y2
import { callbacksAt, choiceClause, nYears, ordersOfDecisions, rulerTitle } from './callbacks.ts'
import { crownedAs } from './heirs.ts'
import { houseLost } from './houseLost.ts' // lane v8b
import { warsEnded } from './warEnd.ts' // lane W3
import { isStoryKind, storyEpitaphs } from '../stories.ts' // lane ts0

/** lane Y4: one choice of the reign and what came of it (a choice made again with the same outcome is one row of several years). */
export interface ReignRow {
  years: number[]
  /** "Strike at East Gufal". */
  what: string
  /** "won: Zeso won; East Gufal is our vassal" ('' when nothing more is to be said). */
  came: string
  /** How much it moved (the greatest few are shown at once). */
  weight: number
}
export interface ReignSummary {
  ruler: number
  title: string
  /** "the Long-reigning" ('' none). */
  epithet: string
  /** lane Y4 (AI play-test #5: "one unbroken paragraph that lists every choice twice"): short lines, each thing said once: the
   * reign's best moment ('' none), how long it was and how it ended, its other wars, works and stories, and a row a choice. */
  best: string
  reign: string
  also: string[]
  rows: ReignRow[]
  /** lane v8d: what is said where no card of the reign came to the player. */
  none: string
  /** All of it as lines, in that order (the bots). */
  lines: string[]
  /** Decisions of the reign whose outcomes the summary tells (the bots' visible-consequence metric). */
  callbacks: number[]
  /** The share link's query: seat=, o= and the year the reign ended (the page adds the rest). */
  year: number
}

const END: Record<number, string> = { 1: 'died', 2: 'fell in battle', 3: 'was killed when the capital fell', 4: 'was overthrown and killed', 5: 'was deposed', 6: 'died of the plague', 7: 'saw the realm end', 8: 'came to the end of the term' }

const MAJORITY = 16
/** A stable pick among synonyms for reign r. */
const pickOf = (r: number, xs: readonly string[]) => xs[((r * 2654435761) >>> 0) % xs.length]
const SYNONYMS: Record<string, readonly string[]> = {
  'the Feeble': ['the Feeble', 'the Unready', 'the Weak'], 'the Devout': ['the Devout', 'the Godly'], 'the Warlike': ['the Warlike', 'the Bold'],
  'the Peaceable': ['the Peaceable', 'the Mild'], 'the Great': ['the Great', 'the Wise'], 'the Fallen': ['the Fallen', 'the Slain'],
}

/** lane R4: the kinds of the great works of reign r finished within it (by `year`): the only ones its epithet may name. */
export function finishedWorks(h: History, r: Ruler, year: number): number[] {
  const L = h.landmarks, upTo = r.ended >= 0 ? Math.min(r.ended, year) : year
  const works: number[] = []
  if (L) for (let i = 0; i < L.count; i++) if (L.ruler[i] === r.id && L.rank[i] === LandmarkRank.Great && L.begunYear[i] <= year && L.completedYear[i] >= 0 && L.completedYear[i] <= upTo) works.push(L.kind[i])
  return works
}

/**
 * lane N3d: the reign summary's epithet (play-test #2: "the Feeble" three reigns running; "the Child-king" for a king crowned at
 * 15 who reigned 32 years). The sagas' own rule (sagas/epithets.ts, unchanged: their golden texts) with: the child-king only for
 * one crowned a minor who had a regency of some years; a brief or young reign named as such before a trait; a trait's word
 * from a few synonyms; and not the epithet the reign before it bore, when another fits.
 */
export function throneEpithet(h: History, r: Ruler, year: number, depth = 0): string {
  const c = new Ctx(h, null, year)
  const f = reignFacts(c, r.id)
  const crownedMinor = r.acceded - r.born <= MAJORITY - 3
  const childOk = crownedMinor && f.regency >= 3
  // (lane R4: a work's epithet only for one finished in the reign: play-test #3 "Market-maker" for a hall begun and not built,
  // "Temple-raiser" for a king deposed with the temple barely begun)
  const alt = { ...f, regency: childOk ? f.regency : 0, works: finishedWorks(h, r, year) }
  let e = rulerEpithet(alt)
  const ended = r.ended >= 0
  const fromTrait = e === 'the Feeble' || e === 'the Devout' || e === 'the Warlike' || e === 'the Peaceable' || e === 'the Great' || e === ''
  if (fromTrait && ended && r.ended - r.acceded <= 2) e = 'the Brief'
  else if (fromTrait && ended && (r.end === 1 || r.end === 6) && r.ended - r.born < 30) e = 'the Young'
  else if (SYNONYMS[e]) e = pickOf(r.id, SYNONYMS[e])
  // (not the same as the reign before, when it is a word of choice: the brief, the young or a trait's)
  if (depth === 0 && e && r.predecessor >= 0) {
    const prev = (h.rulers ?? [])[r.predecessor]
    if (prev && prev.polity === r.polity && throneEpithet(h, prev, year, 1) === e) {
      const base = Object.entries(SYNONYMS).find(([, xs]) => xs.includes(e))
      if (base) { const xs = base[1]; e = xs[(xs.indexOf(e) + 1) % xs.length] }
      else if (e === 'the Brief' || e === 'the Young') e = f.traits.includes('feeble') ? 'the Unready' : ''
    }
  }
  return e
}

const K = SeatOptionKey
/** lane R4: what came of a choice with no orders (the court's own course), by "kind:key" ("*" any kind). */
const NO_ORDER: Record<string, string> = {
  [`${DecisionKind.AllyCalls}:${K.StayOut}`]: 'our ally fought its war without us',
  [`${DecisionKind.Opening}:${K.StayOut}`]: 'the chance passed, and the peace held',
  [`${DecisionKind.FreeTown}:${K.StayOut}`]: 'the free town kept its gates shut, and its peace', // lane W1
  [`${DecisionKind.Bluff}:${K.StayOut}`]: 'we kept the peace',
  [`${DecisionKind.Commune}:${K.StayOut}`]: 'the town went its own way',
  [`*:${K.LawDecides}`]: 'the law was left to choose the heir',
  [`*:${K.Endure}`]: 'nothing was done, and the matter ran its course',
  [`*:${K.Ignore}`]: 'nothing was done, and the matter ran its course',
  [`*:${K.Decline}`]: 'nothing was done: no match, no treaty',
  [`${DecisionKind.Patronage}:${K.Retrench}`]: 'the crown kept its coin',
  [`*:${K.Retrench}`]: 'no new coin was raised',
  [`*:${K.Pay}`]: 'the tribute went on being paid',
  [`*:${K.KeepPaying}`]: 'the tribute went on being paid',
  [`*:${K.Honour}`]: 'the treaty held',
  [`*:${K.StandBy}`]: 'we fought on beside the ally',
  [`*:${K.FightOn}`]: 'the war went on',
  [`*:${K.KeepWays}`]: 'the ruler kept the old faith',
  [`*:${K.Stay}`]: 'no one went to the new lands',
}

/** The summary of reign r of the seat's realm, as of `year`. */
export function reignSummary(h: History, r: Ruler, year: number): ReignSummary {
  let epithet = ''
  try { epithet = throneEpithet(h, r, year) } catch { epithet = '' }
  const D = h.seat!.decisions
  const end = r.ended >= 0 ? r.ended : year
  const ds: number[] = []
  for (let d = 0; d < D.count; d++) if (D.polity[d] === r.polity && D.year[d] >= r.acceded && D.year[d] < end && D.chosen[d] >= 0) ds.push(d)
  // (lane R4: every decision of the reign and an outcome for each: play-test #3 "(and 1 more)" hid one, and "Stay out" or a
  // "Seek an ally" still awaited had no line)
  const came = new Map<number, string>()
  for (const c of callbacksAt(h, end + 1, r.acceded, end - r.acceded + 30, 1000)) if (ds.includes(c.d) && !came.has(c.d)) came.set(c.d, c.text)
  const byD = ordersOfDecisions(h)
  const wars = warsEnded(h, r.polity, r.acceded - 1, end)
  /** What came of decision d, without the choice, and its weight. */
  const outcome = (d: number): [string, number] => {
    const war = wars.find((w) => w.d === d)
    if (war) return [`${war.verdict} (${war.year})`, 10 + war.lost.length + war.gained.length]
    if (D.kind[d] === DecisionKind.Ambition) { // lane Y2: what the reign was for, and how far it came
      // lane words10 (AI play-test #11: the first ambition's row told how the second stood): one won is told by its own year, one put aside for another says so
      const kind = AIM_KEYS.indexOf(D.optKey[D.optStart[d] + D.chosen[d]])
      let next = -1
      for (let e = d + 1; e < D.count && next < 0; e++) if (D.kind[e] === DecisionKind.Ambition && D.chosen[e] >= 0 && D.year[e] > D.year[d]) next = D.year[e]
      const won = h.events.find((e) => e.type === EventType.AmbitionFulfilled && e.value === kind && e.year >= D.year[d] && e.year <= (next >= 0 ? next : end))
      if (won) return [`done in ${won.year}`, 11]
      if (next >= 0 && next <= end) return [`put aside in ${next} for another`, 6]
      const g = goalNow(h, end)
      return [g ? (g.met >= 0 ? `done in ${g.met}` : `${g.count} when the reign ended`) : 'open when the reign ended', g && g.met >= r.acceded ? 11 : 6]
    }
    const o = D.optStart[d] + D.chosen[d], ks = byD.get(d) ?? []
    const kind = ks.length ? h.orders![ks[0]].kind : -1
    const done = ks.some((k) => h.orderOutcomes?.[k]?.status === OrderStatus.Fulfilled)
    const text = came.get(d)
    if (text) {
      const pre = `Because ${choiceClause(h, d)}`
      if (!text.startsWith(pre)) return [cap(text.replace(/^Because /, '').replace(/\.$/, '')), 8] // (a story's end)
      const t = text.slice(pre.length).replace(/^: /, '').replace(/\.$/, '').trim()
      const w = !t ? 1 : kind === OrderKind.Commission ? (/ was finished /.test(t) ? 9 : 3) : isStoryKind(D.kind[d]) ? 8 : BIG_ORDERS.has(kind) ? (done ? 7 : 5) : MIDDLE_ORDERS.has(kind) ? 4 : done ? 3 : 2
      return [t, w]
    }
    if (D.orderStart[o] === D.orderStart[o + 1]) return [D.kind[d] === DecisionKind.Patronage && (D.info?.[d] ?? -1) >= 16 ? 'the masons went unpaid, and they go home' : NO_ORDER[`${D.kind[d]}:${D.optKey[o]}`] ?? NO_ORDER[`*:${D.optKey[o]}`] ?? 'nothing was ordered, and events took their course', 1]
    const open = ks.length === 0 || ks.some((k) => { const x = h.orderOutcomes?.[k]; return !x || x.year < 0 || x.year > end || x.status === OrderStatus.Active || x.status === OrderStatus.Pending })
    return [open ? 'still in hand when the reign ended' : 'nothing more is recorded of it', open ? 2 : 1]
  }
  const rows: ReignRow[] = []
  const same = new Map<string, ReignRow>()
  for (const d of ds) {
    const [text, weight] = outcome(d), what = choiceShort(h, d), y = D.year[d]
    // (the same choice with the same outcome is one row; the outcome's year goes when it is the choice's own)
    const plain = text.replace(/ \((?:to )?\d+\)$/, '')
    const key = `${what}|${plain}`, had = same.get(key)
    if (had) { had.years.push(y); had.came = plain; continue }
    const row = { years: [y], what, came: text.endsWith(` (${y})`) || text.endsWith(` (${y + 1})`) ? plain : text, weight }
    same.set(key, row)
    rows.push(row)
  }
  // the best moment: a war's end, a great work finished, a story, else the choice that moved most
  const other = wars.filter((w) => w.d < 0 || !ds.includes(w.d))
  const moments: { score: number; text: string; row?: ReignRow }[] = []
  for (const w of wars) {
    const row = other.includes(w) ? undefined : same.get([...same.keys()].find((k) => k.startsWith(`${choiceShort(h, w.d)}|${w.verdict}`)) ?? '')
    const score = (w.result === 'won' ? 12 : w.result === 'lost' ? 7 : 4) + w.gained.length + 0.5 * w.lost.length
    moments.push({ score, text: `${w.year}: ${cap(w.brief)}.${row ? ` ${cap(choiceClause(h, w.d))}.` : ''}`, row })
  }
  const works = finishedNames(h, r, end)
  for (const w of works) moments.push({ score: 11, text: w })
  const epitaphs = storyEpitaphs(h, r.id, end) // lane ts0
  epitaphs.push(...rivalEpitaphs(h, r.polity, r.acceded, end, [...epitaphs, ...came.values()].join(' '))) // lane Y2
  for (const t of epitaphs) moments.push({ score: 10, text: t })
  for (const row of rows) if (row.weight >= 7 && !moments.some((m) => m.row === row)) moments.push({ score: row.weight, text: rowText(row), row })
  const best = moments.filter((m) => m.score >= 7).sort((a, b) => b.score - a.score)[0]
  const who = crownedAs(h, r)
  const how = r.end === 2 && r.ended - r.born < 16 ? 'was killed in the fighting' : END[r.end] ?? 'left the throne' // (lane N3d: a child does not lead the army)
  const next = r.ended >= 0 ? houseLost(h, r.polity, r.ended - 1, r.ended) : null // lane v8b: the house went with the ruler
  const reign = `${who}${who.includes(', crowned as') ? ',' : ''} reigned ${nYears(end - r.acceded)} (${r.acceded}–${end})${r.ended >= 0 ? ` and ${how}, aged ${r.ended - r.born}` : ''}.${next && next.old.id === r.id ? ` Your house lost the throne with ${r.female ? 'her' : 'him'}: ${rulerTitle(next.now)} is of another.` : ''}`
  const also = [...other.map((w) => `${w.year}: ${cap(w.brief)}.`), ...works, ...epitaphs].map(cap).filter((t) => !best || t !== cap(best.text))
  const left = rows.filter((x) => x !== best?.row)
  const lead = best ? cap(best.text) : ''
  // lane v8d (AI play-test #9: a throne taken in a king's last year): a reign over before the player's first card
  let asked = false
  for (let d = 0; d < D.count; d++) if (D.year[d] < end && D.chosen[d] >= 0) asked = true
  const none = asked ? 'No matter of this reign came to you.' : 'It ended before you were asked to decide anything.'
  const lines = [...(lead ? [lead] : []), reign, ...also, ...(ds.length === 0 ? [none] : left.map(rowText))]
  return { ruler: r.id, title: `${rulerTitle(r)}${epithet ? ` ${epithet}` : ''}`, epithet, best: lead, reign, also, rows: left, none, lines, callbacks: ds, year: end }
}

const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
const BIG_ORDERS: ReadonlySet<number> = new Set([OrderKind.War, OrderKind.March, OrderKind.Defy])
const MIDDLE_ORDERS: ReadonlySet<number> = new Set([OrderKind.Marry, OrderKind.Ally, OrderKind.Designate, OrderKind.Seat, OrderKind.Faith, OrderKind.Repudiate, OrderKind.Peace, OrderKind.Submit])
const lc = (t: string) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t)
/** Labels that do not say what the matter was. */
const VAGUE = /^(Placate them|Endure|Raise taxes|Retrench|Do nothing|Ignore it|Decline)$/
/** "Strike at East Gufal", "Stay out (Rise)", "Left to the court: endure": the choice of decision d without its year. */
function choiceShort(h: History, d: number): string {
  const y = h.seat!.decisions.year[d], t = choiceClause(h, d)
  if (h.seat!.decisions.kind[d] === DecisionKind.Ambition) return `Set your house on one thing: ${lc(optionLabel(h, d, h.seat!.decisions.chosen[d]))}`
  const left = /^you left it to (.*?) in \d+, and they chose to (.*)$/.exec(t)
  if (left) return `Left to ${left[1]}: ${left[2]}`
  const what = cap(t.replace(/^you chose to /, '').replace(new RegExp(` in ${y}$`), ''))
  return VAGUE.test(what) ? `${what} (${lc(decisionTitle(h, d))})` : what
}
/** "709: Strike at East Gufal: won: Zeso won." */
export const rowText = (x: ReignRow): string => `${x.years.join(', ')}: ${x.what}${x.came ? `: ${x.came}` : ''}.`
/** The great works finished in reign r, a line each. */
function finishedNames(h: History, r: Ruler, end: number): string[] {
  const L = h.landmarks, out: string[] = []
  if (L) for (let i = 0; i < L.count; i++) if (L.ruler[i] === r.id && L.rank[i] === LandmarkRank.Great && L.completedYear[i] >= r.acceded && L.completedYear[i] <= end) out.push(`${L.completedYear[i]}: ${cap(landmarkNameSaid(h, i, L.completedYear[i]))} is finished.`)
  return out
}

/**
 * The share link: the page's address with the reign's year (a reload replays the same reign to that year). lane N3b: the
 * choices made after the reign (o= orders past year + 1, the year after its last pause) are dropped, so the replay stops at
 * the first pause after it instead of the last pause of the whole seat, and the page starts its view there (year=).
 */
export function shareLink(href: string, year: number): string {
  try {
    const u = new URL(href)
    u.searchParams.set('year', String(year))
    const o = u.searchParams.get('o')
    if (o) {
      const kept = decodeOrders(o).filter((x) => x.year <= year + 1)
      if (kept.length > 0) u.searchParams.set('o', encodeOrders(kept))
      else u.searchParams.delete('o')
    }
    return u.href
  } catch { return href }
}
