// Throne slice (lane N3): the reign's end in words (EVALUATION §4 Lane 3: "a reign-end summary card: what you decided, what
// came of it, your epithet and a share link"). DOM-free: the controller shows it as a message, the bots log it.
import { DecisionKind, LandmarkRank, OrderStatus, SeatOptionKey, decodeOrders, encodeOrders } from '../../../contract.ts'
import type { History, Ruler } from '../../../contract.ts'
import { Ctx } from '../../sagas/facts.ts'
import { reignFacts, rulerEpithet } from '../../sagas/epithets.ts'
import { optionLabel, decisionTitle } from '../seatFormat.ts'
import { rivalEpitaphs } from './rival.ts' // lane Y2
import { goalNow } from './ambition.ts' // lane Y2
import { callbacksAt, choiceClause, nYears, ordersOfDecisions, rulerTitle } from './callbacks.ts'
import { crownedAs } from './heirs.ts'
import { warsEnded } from './warEnd.ts' // lane W3
import { storyEpitaphs } from '../stories.ts' // lane ts0

export interface ReignSummary {
  ruler: number
  title: string
  /** "the Long-reigning" ('' none). */
  epithet: string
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
  const decided: string[] = []
  const ds: number[] = []
  for (let d = 0; d < D.count; d++) {
    if (D.polity[d] !== r.polity || D.year[d] < r.acceded || D.year[d] >= end || D.chosen[d] < 0) continue
    ds.push(d)
    decided.push(`${D.year[d]}, ${decisionTitle(h, d)}: ${D.deferred?.[d] === 1 ? `left to the court (${optionLabel(h, d, D.chosen[d]).toLowerCase()})` : optionLabel(h, d, D.chosen[d])}`)
  }
  // (lane R4: every decision of the reign and an outcome for each: play-test #3 "(and 1 more)" hid one, and "Stay out" or a
  // "Seek an ally" still awaited had no line)
  const came = callbacksAt(h, end + 1, r.acceded, end - r.acceded + 30, 1000).filter((c) => ds.includes(c.d))
  const byD = ordersOfDecisions(h)
  for (const d of ds) {
    if (came.some((c) => c.d === d)) continue
    const o = D.optStart[d] + D.chosen[d]
    const none = D.orderStart[o] === D.orderStart[o + 1]
    if (D.kind[d] === DecisionKind.Ambition) { // lane Y2: what the reign was for, and how far it came
      const g = goalNow(h, end)
      came.push({ d, year: D.year[d], text: `Because you set your house on one thing in ${D.year[d]}, ${optionLabel(h, d, D.chosen[d]).toLowerCase()}: ${g ? (g.met >= 0 ? `it was done in ${g.met}` : `${g.count} when the reign ended`) : 'it stood open when the reign ended'}.` })
      continue
    }
    let what: string
    if (none && D.kind[d] === DecisionKind.Patronage && (D.info?.[d] ?? -1) >= 16) what = 'the masons went unpaid, and they go home'
    else if (none) what = NO_ORDER[`${D.kind[d]}:${D.optKey[o]}`] ?? NO_ORDER[`*:${D.optKey[o]}`] ?? 'nothing was ordered, and events took their course'
    else {
      const ks = byD.get(d) ?? []
      const open = ks.length === 0 || ks.some((k) => { const x = h.orderOutcomes?.[k]; return !x || x.year < 0 || x.year > end || x.status === OrderStatus.Active || x.status === OrderStatus.Pending })
      what = open ? 'it was still in hand when the reign ended' : 'nothing more is recorded of it'
    }
    came.push({ d, year: D.year[d], text: `Because ${choiceClause(h, d)}: ${what}.` })
  }
  came.sort((a, b) => D.year[a.d] - D.year[b.d] || a.d - b.d)
  const lines: string[] = []
  const who = crownedAs(h, r)
  const how = r.end === 2 && r.ended - r.born < 16 ? 'was killed in the fighting' : END[r.end] ?? 'left the throne' // (lane N3d: a child does not lead the army)
  lines.push(`${who}${who.includes(', crowned as') ? ',' : ''} reigned ${nYears(end - r.acceded)} (${r.acceded}–${end})${r.ended >= 0 ? ` and ${how}, aged ${r.ended - r.born}` : ''}.`)
  if (decided.length) lines.push(`You decided: ${decided.join('; ')}.`)
  else lines.push('No matter of this reign came to you.')
  // (lane N3d: each line its own sentence, capitalised: the play-test's ". you chose…")
  if (came.length) lines.push(`What came of it: ${came.map((c, i) => { const t = c.text.replace(/^Because /, '').replace(/^(you left it to [^:]*?), they chose/, '$1, and they chose'); return i === 0 ? t : t.charAt(0).toUpperCase() + t.slice(1) }).join(' ')}`)
  // lane W3: the reign's wars and what each came to
  const wars = warsEnded(h, r.polity, r.acceded - 1, end)
  if (wars.length) lines.push(`${wars.length > 1 ? 'Its wars' : 'Its war'}: ${wars.slice(0, 4).map((w) => w.brief).join('. ').replace(/\. the/g, '. The')}${wars.length > 4 ? `. And ${wars.length - 4} more` : ''}.`)
  lines.push(...storyEpitaphs(h, r.id, end)) // lane ts0
  lines.push(...rivalEpitaphs(h, r.polity, r.acceded, end, lines.join(' '))) // lane Y2
  return { ruler: r.id, title: `${rulerTitle(r)}${epithet ? ` ${epithet}` : ''}`, epithet, lines, callbacks: came.map((c) => c.d), year: end }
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
