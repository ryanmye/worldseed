// Throne slice (lane N3): the throne HUD as data (ui-additions 3, 3b, 3c). DOM-free, so the bots read the same numbers the
// dashboard draws (fun-harness rule: what the screen shows, nothing more). Values come from the HUD row the seat recorded at
// each decision (sim/history/seat/hud.ts: the systems' own hazard functions, the believed strength of enemies), so the
// dashboard shows the state at the last decision, with ▲/▼ against the decision before it.
//
// "Odds of 50 years unshaken" (3c): the chance that no blow falls in 50 years (odds.ts, lane W2: what is under way, a war, a
// crisis, an order's cover, weighs for its own years, then the realm's ordinary risk; calibrated on the sim's histories). Age is
// shown, and is not a risk: states do not die of old age (ui-additions 3b).
import { AccessionHow, SeatKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { HUD, HUD_N } from '../../../sim/history/seat/hud.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { reignAt } from './heirs.ts'
import { ODDS, oddsOfRow, oddsParts, stillOfRow } from './odds.ts'
import type { OddsPart } from './odds.ts'
import { spokenNameAt } from '../../../sim/names/spoken.ts'

import { authorityWhy, chestWhy } from './bind.ts' // lane Z2

export { HUD, HUD_N, oddsOfRow }

export interface Meter {
  key: string
  label: string
  /** Display text ("4.2 years of revenue", "38%"). */
  text: string
  value: number
  /** -1 worse, 0 same, +1 better since the decision before (for the player: ▼ red / ▲ green). */
  trend: -1 | 0 | 1
  /** The arrow and the change in words ("▲ from 31%"). */
  change: string
  why: string
}

export interface Hazard {
  key: string
  label: string
  /** Yearly chance 0..1. */
  yearly: number
  text: string
  trend: -1 | 0 | 1
  change: string
  /** The "Why?" line: its compose-stack factors in words. */
  why: string
}

export interface HudModel {
  year: number
  /** The decision row the HUD is read from (-1: none yet). */
  d: number
  realm: string
  /** Realm age in years (from its founding); a milestone notice when it passes a century (ui-additions 3d). */
  realmAge: number
  rulerAge: number
  meters: Meter[]
  hazards: Hazard[]
  /** 0..1, and its words. */
  odds: number
  oddsText: string
  oddsChange: string
  oddsTrend: -1 | 0 | 1
  /** lane hud9: the chance the player still holds the throne after the same 50 years, shaken or not (odds.ts stillOfRow), and its words ('' for a seat that is no throne: a people or a house). */
  still: number
  stillText: string
  /** "Age is not a risk": the explicit note. */
  ageNote: string
  /** lane N3d: why the odds moved by ODDS_WHY or more since the decision before ('' otherwise). */
  oddsWhy: string
  /** lane v8b: the same in a clause beside the figure on the card, from ODDS_NOTE on (AI play-test #8: 46% → 55% the year a child was crowned, and no word why). */
  oddsNote: string
}

/** lane N3d: a move of the 50-year odds this large (0..1) between two decisions is explained (play-test #2: ±30 with no word). */
export const ODDS_WHY = 0.1
/** lane v8b: a move this large has its cause beside the figure on the card. */
export const ODDS_NOTE = 0.05
/** The cause alone, out of the why-line, without its reckoning. */
export const oddsNote = (why: string): string => { const m = /: (you rule another realm now)\.$/.exec(why) ?? /: mostly (.*)\.$/.exec(why); return m ? m[1].replace(/, and at (\d+) the new ruler may reign.*$/, ', and the ruler is $1').replace(/, and the new reign has begun/, '').replace(/\. Realms under .*$/, '') : '' }

/** lane Y4: a ruler younger than this reigns through others. */
const CHILD = 16

/** What else the why-line knows of the time between the two rows. */
export interface OddsSince {
  /** A usurper took the throne since. */
  usurped?: boolean
  /** The seat passed to another realm since: the two figures are of two realms. */
  passed?: boolean
  /** lane Y4: another ruler reigns since. */
  crowned?: boolean
}

/**
 * "Why the odds fell (55% → 42%): mostly the chance of a contested succession (the ruler is 61)": the part of the odds
 * (odds.ts) that changed most the way they went, said that way. Lane W2: each part is named by what changed in it, checked
 * against the two rows, and bad news that came meanwhile (a crisis, a usurpation, a war) is never given as the reason of a
 * rise: the line says the odds rose in spite of it.
 */
export function oddsWhy(r: ArrayLike<number>, p0: ArrayLike<number>, age: number, since: OddsSince = {}, least = ODDS_WHY): string {
  const now = oddsOfRow(r), was = oddsOfRow(p0)
  if (!(Math.abs(now - was) >= least)) return ''
  const up = now > was
  const head = `Why the odds ${up ? 'rose' : 'fell'} (${oddsPct(was)} → ${oddsPct(now)})`
  if (since.passed) return `${head}: you rule another realm now.`
  const v = (x: ArrayLike<number>, i: number) => (i < x.length && Number.isFinite(x[i]) ? x[i] : 0)
  const crisis = v(r, HUD.Crisis) > 0, crisis0 = v(p0, HUD.Crisis) > 0
  const a = oddsParts(r), b = oddsParts(p0)
  let part: OddsPart | '' = '', gain = 0
  for (const k of Object.keys(a) as OddsPart[]) {
    const g = (b[k] - a[k]) * (up ? 1 : -1) // (> 0: this part moved the odds the way they went)
    if (g > gain) { gain = g; part = k }
  }
  if (!part) return ''
  const cause = (): string => {
    switch (part) {
      case 'succession': {
        // (the ruler's years, or the strength of the heir's claim: whichever moved the part more)
        const x = Array.from(r)
        x[HUD.DeathYear] = p0[HUD.DeathYear]
        // lane Y4 (AI play-test #5: "33 → 49 under a disputed succession, when a child of 5 takes over ... reads backwards"). The
        // rise is right: docs/odds-calibration.md "A child on the throne": the succession the old figure feared has happened, and
        // the next is a lifetime away; so the line says that, and what is known of realms under a child
        if (up && since.crowned) return `the succession we feared is behind us, and ${age >= 0 && age < 40 ? `at ${age} the new ruler may reign for decades, so the next is far off` : 'the new reign has begun'}${age >= 0 && age < CHILD ? '. Realms under a child have kept 50 quiet years as often as others' : ''}`
        const years = Math.abs(oddsParts(x).succession - a.succession) >= Math.abs(a.succession - b.succession) / 2
        if (years) return up ? `a contested succession less near${age >= 0 ? ` (the ruler is ${age}${age < 40 ? ', with years ahead' : ''})` : ''}` : `the chance of a contested succession${age >= 0 ? ` (the ruler is ${age})` : ''}`
        return up ? 'a surer succession' : 'a less sure succession'
      }
      case 'overthrow':
        if (!up && crisis && !crisis0) return 'an open crisis at court, which makes an overthrow likelier'
        if (up && crisis0 && !crisis) return 'the crisis at court, now over'
        return up ? 'a lower overthrow hazard' : 'the overthrow hazard'
      case 'war': {
        const w = v(r, HUD.WarLoss), w0 = v(p0, HUD.WarLoss)
        if (up) return w0 > 0 && w <= 0 ? 'the war, now over' : w < w0 ? 'the war going better' : 'a larger realm, harder to take'
        return w > 0 && w0 <= 0 ? 'the war' : w > w0 ? 'a stronger foe in the war' : 'a smaller realm, easier to take'
      }
      case 'default': return up ? 'the crown’s debts eased' : 'the crown’s debts'
      case 'risings': return up ? 'calmer towns' : 'the towns’ unrest'
      default: return up ? 'the realm bows to no overlord now' : 'an overlord over the realm, who may take it whole'
    }
  }
  const spite: string[] = []
  if (up) {
    if (since.usurped) spite.push('the usurpation')
    if (since.crowned && age >= 0 && age < CHILD) spite.push('a child on the throne')
    if (crisis && !crisis0) spite.push('the crisis at court')
    if (v(r, HUD.Wars) > v(p0, HUD.Wars)) spite.push('the new war')
  }
  return `${head}${spite.length ? `, in spite of ${spite.length > 1 ? `${spite.slice(0, -1).join(', ')} and ${spite[spite.length - 1]}` : spite[0]}` : ''}: mostly ${cause()}.`
}

const pct = (x: number) => `${x < 0.01 && x > 0 ? '<1' : Math.round(x * 100)}%`
/** lane R4: odds in words: never a certain "100%" (or "0%") for a chance (play-test #3: "70% → 100%"). */
export const oddsPct = (x: number): string => (!Number.isFinite(x) ? '?' : x > 0.995 ? '>99%' : x < 0.005 ? '<1%' : `${Math.round(x * 100)}%`)
const yrPct = (x: number) => (x <= 0 ? 'none' : x < 0.001 ? '<0.1% a year' : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}% a year`)

/** The HUD row of decision d (HUD_N values; null when not recorded). */
export function hudRowOf(h: History, d: number): Float32Array | null {
  const D = h.seat?.decisions
  if (!D || !D.hud || d < 0 || d >= D.count || D.hud.length < (d + 1) * HUD_N) return null
  return D.hud.subarray(d * HUD_N, (d + 1) * HUD_N)
}

/** Legitimacy (UI meter, 0..1): how the realm sees the ruler's right, from the way they came to the throne, growing with years on it. */
export function legitimacy(how: number, years: number): number {
  const L0 = how === AccessionHow.Usurped ? 0.4 : how === AccessionHow.Conquered ? 0.5 : how === AccessionHow.Claimed ? 0.6 : how === AccessionHow.Elected ? 0.85 : 1
  return Math.min(1, L0 + 0.02 * Math.max(0, years))
}

function trendOf(now: number, before: number, goodUp: boolean, eps: number): -1 | 0 | 1 {
  if (!Number.isFinite(now) || !Number.isFinite(before) || Math.abs(now - before) <= eps) return 0
  return (now > before) === goodUp ? 1 : -1
}
/** "▲ from 31%"; '' when unchanged, or when the two read the same once written (lanes R3 and R4, play-test 3: "1.1% a year ▼ from
 * 1.1%"). */
export const arrow = (now: number, before: number, eps: number, fmt: (x: number) => string) =>
  !Number.isFinite(before) || Math.abs(now - before) <= eps || fmt(now) === fmt(before) ? '' : `${now > before ? '▲' : '▼'} from ${fmt(before)}`

/** The seat's decision rows for its polity, in order. */
function rowsOf(h: History): number[] {
  const D = h.seat?.decisions
  const out: number[] = []
  if (D) for (let d = 0; d < D.count; d++) out.push(d)
  return out
}

/** The HUD at decision d (the card's moment), or at the last decision up to `year` when d < 0. */
export function hudModel(h: History, d: number, year: number): HudModel | null {
  const S = h.seat
  if (!S) return null
  const rows = rowsOf(h)
  if (d < 0) for (const x of rows) if (S.decisions.year[x] <= year) d = x
  const r = hudRowOf(h, d)
  if (!r) return null
  const prevD = rows.filter((x) => x < d).pop() ?? -1
  const p0 = hudRowOf(h, prevD)
  const before = (i: number) => (p0 ? p0[i] : NaN)
  const y = S.decisions.year[d]
  const p = S.decisions.polity[d]
  const P = h.polities?.[p]
  const realm = P?.name ?? 'the realm'
  const ruler = reignAt(h, p, y)
  const z = h.seat?.binds?.[d] ?? null // lane Z2 (link version 7)
  const meters: Meter[] = []
  if (Number.isFinite(r[HUD.Treasury])) {
    const t = r[HUD.Treasury], b = before(HUD.Treasury)
    meters.push({ key: 'treasury', label: 'Treasury', value: t, text: t < 0 ? 'in arrears' : `${t.toFixed(1)} years of revenue`, trend: trendOf(t, b, true, 0.05), change: arrow(t, b, 0.05, (x) => x.toFixed(1)), why: z ? chestWhy(z, r[HUD.Debt]) : 'Coin in the treasury, as years of the crown’s revenue (negative: arrears, the army unpaid).' })
    const db = r[HUD.Debt], bd = before(HUD.Debt)
    meters.push({ key: 'debt', label: 'Debt', value: db, text: `${db.toFixed(1)}× revenue`, trend: trendOf(db, bd, false, 0.05), change: arrow(db, bd, 0.05, (x) => `${x.toFixed(1)}×`), why: `The crown's debts over its ordinary revenue. The interest due is ${pct(r[HUD.DebtService])} of what the crown can bear before it defaults.` })
  }
  if (ruler) {
    const L = legitimacy(ruler.how, y - ruler.acceded)
    const Lb = p0 && prevD >= 0 ? (() => { const r0 = reignAt(h, p, S.decisions.year[prevD]); return r0 ? legitimacy(r0.how, S.decisions.year[prevD] - r0.acceded) : NaN })() : NaN
    meters.push({ key: 'legitimacy', label: 'Legitimacy', value: L, text: pct(L), trend: trendOf(L, Lb, true, 0.005), change: arrow(L, Lb, 0.005, pct), why: 'How the realm sees the ruler’s right: by the way they came to the throne (a usurper starts low) and the years on it. A reading of the record, not a number the simulation uses.' })
  }
  {
    const u = r[HUD.Unrest], b = before(HUD.Unrest)
    meters.push({ key: 'unrest', label: 'Unrest', value: u, text: pct(Math.min(1.5, u)), trend: trendOf(u, b, false, 0.01), change: arrow(u, b, 0.01, pct), why: 'The towns’ unrest, by people, against the level at which a town rises (100%).' })
    const dv = r[HUD.Deference], bv = before(HUD.Deference)
    const auth = Math.max(0, 1 - dv / SEAT.deferFull), ab = Number.isFinite(bv) ? Math.max(0, 1 - bv / SEAT.deferFull) : NaN
    meters.push({ key: 'authority', label: 'Authority', value: auth, text: pct(auth), trend: trendOf(auth, ab, true, 0.005), change: arrow(auth, ab, 0.005, pct), why: z ? authorityWhy(z, 'the court') : 'How far the realm still waits on you: each matter left to the court lowers it, each decision taken restores it.' })
    const w = r[HUD.Wars], bw = before(HUD.Wars)
    const ratio = r[HUD.EnemyRatio]
    meters.push({ key: 'war', label: 'War', value: w, text: w <= 0 ? 'at peace' : `${w} war${w > 1 ? 's' : ''}${ratio > 0 ? `; the strongest foe ${ratio >= 1 ? `${ratio.toFixed(1)}× our strength` : `${pct(ratio)} of ours`} (as our spies tell it)` : ''}`, trend: trendOf(w, bw, false, 0), change: !Number.isFinite(bw) || w === bw ? '' : `${w > bw ? '▲' : '▼'} from ${bw}`, why: 'Wars the realm is fighting, and the strongest enemy as the court believes it (fog: not the true figure).' })
  }
  const hz = (key: string, label: string, v: number, b: number, why: string): Hazard => ({ key, label, yearly: v, text: yrPct(v), trend: trendOf(v, b, false, 0.0005), change: arrow(v, b, 0.0005, (x) => yrPct(x).replace(' a year', '')), why })
  const hazards: Hazard[] = []
  {
    const f = (i: number) => (Number.isFinite(r[i]) && Math.abs(r[i] - 1) > 0.005 ? r[i] : 1)
    const parts: string[] = []
    if (r[HUD.OvBase] > 0) parts.push(`a ruler of middling ability on the throne: ${yrPct(r[HUD.OvBase])} at base`)
    else parts.push('the ruler is able, or new to the throne: not exposed')
    if (f(HUD.OvFin) !== 1) parts.push(`an unpaid army ×${f(HUD.OvFin).toFixed(2)}`)
    if (f(HUD.OvMagnates) !== 1) parts.push(`ambitious magnates ×${f(HUD.OvMagnates).toFixed(2)}`)
    if (f(HUD.OvGeneral) !== 1) parts.push(`a famous general ×${f(HUD.OvGeneral).toFixed(2)}`)
    if (f(HUD.OvOrders) !== 1) parts.push(`your orders (gold for the court, a purge) ×${f(HUD.OvOrders).toFixed(2)}`)
    if (f(HUD.OvDefer) !== 1) parts.push(`${z ? 'Authority, a hoard and gifts remembered' : 'matters left to the court'} ×${f(HUD.OvDefer).toFixed(2)}`)
    hazards.push(hz('overthrow', 'Overthrow', r[HUD.Overthrow] || 0, before(HUD.Overthrow), `Overthrow: ${parts.join('; ')}.`))
  }
  {
    const c = r[HUD.Contest] || 0, dy = r[HUD.DeathYear] || 0
    const cb = before(HUD.Contest) * before(HUD.DeathYear)
    hazards.push(hz('succession', 'Contested succession', c * dy, cb, `If the ruler died now the succession would be contested with chance ${pct(c)}; at ${ruler ? y - ruler.born : '?'} the ruler's yearly chance of death is ${yrPct(dy)} (the life table, not a foretelling).`))
  }
  if (r.length > HUD.Crisis && r[HUD.Crisis] > 0) hazards.push({ key: 'crisis', label: 'An open crisis', yearly: 0, text: 'the throne is less safe', trend: -1, change: '', why: `A succession crisis or a regency is open: an overthrow is likelier while it lasts (about ${ODDS.crisisYears} more years, as such crises go; the odds count it for those years only). Placating the court ends it.` })
  if (Number.isFinite(r[HUD.Default])) hazards.push(hz('default', 'Crown default', r[HUD.Default], before(HUD.Default), `The crown defaults when the interest due passes what it can bear or the army goes unpaid for years: the interest is now ${pct(r[HUD.DebtService])} of that.`))
  {
    // (lane N3d: the towns named, and what moves it: the play-test's "Why?" named no town and no lever)
    const towns = [HUD.BreakTown1, HUD.BreakTown2].map((i) => (r.length > i && r[i] >= 0 ? r[i] : -1)).filter((i) => i >= 0 && i < h.settlements.length).map((i) => spokenNameAt(h, i, y))
    const b = r[HUD.Breakaway] || 0
    const why = b <= 0
      ? 'No town of the realm is restive enough to rise now.'
      : `Towns past the point of rising: together ${yrPct(r[HUD.Revolt] || 0)} that one rises, and ${yrPct(b)} that a rising wins and the town breaks away${towns.length ? `. Likeliest: ${towns.join(' and ')}` : ''}. Gold for the restive (Placate, Send relief) calms them; a garrison holds a town that rose; raising taxes stirs them.`
    hazards.push(hz('revolt', 'A town breaks away', b, before(HUD.Breakaway), why))
  }
  if ((r[HUD.WarLoss] || 0) > 0 || (before(HUD.WarLoss) || 0) > 0) hazards.push(hz('war', 'A war lost badly', r[HUD.WarLoss] || 0, before(HUD.WarLoss), `A quarter of the realm taken, bowed to the enemy, or the realm’s end: from the strongest foe’s strength as our spies tell it, a year at a time while the war lasts (about ${Math.round(ODDS.warYears)} more years, as wars go; the odds count it for those years only).`))
  if (Number.isFinite(r[HUD.Psi])) hazards.push({ key: 'psi', label: 'Elite pressure (Ψ)', yearly: 0, text: r[HUD.Psi].toFixed(2), trend: trendOf(r[HUD.Psi], before(HUD.Psi), false, 0.01), change: arrow(r[HUD.Psi], before(HUD.Psi), 0.01, (x) => x.toFixed(2)), why: 'Society: too many would-be lords for too few posts. It feeds the hazards above (it is not counted again in the odds).' })
  const odds = oddsOfRow(r)
  const ob = p0 ? oddsOfRow(p0) : NaN
  const still = isPolitySeat(h) ? stillOfRow(r, z) : NaN // lane hud9
  const founded = P?.foundedYear ?? y
  const why = (least: number) => (p0 ? oddsWhy(r, p0, ruler ? y - ruler.born : -1, { usurped: !!ruler && ruler.how === AccessionHow.Usurped && ruler.acceded > S.decisions.year[prevD], passed: S.decisions.polity[prevD] !== p, crowned: !!ruler && ruler.acceded > S.decisions.year[prevD] }, least) : '')
  return {
    year: y, d, realm, realmAge: y - founded, rulerAge: ruler ? y - ruler.born : -1, meters, hazards,
    oddsWhy: why(ODDS_WHY), oddsNote: oddsNote(why(ODDS_NOTE)),
    odds, oddsText: oddsPct(odds), oddsTrend: trendOf(odds, ob, true, 0.005), oddsChange: arrow(odds, ob, 0.005, oddsPct),
    still, stillText: Number.isFinite(still) ? oddsPct(still) : '',
    ageNote: `${realm} has stood ${y - founded} years. Age is not a risk: states do not die of old age.`,
  }
}

/** The odds' sentence (the dashboard's tooltip). */
export function oddsSentence(m: HudModel): string {
  return `${m.oddsText} that the next 50 years pass ${m.realm} by without a blow: no overthrow, contested succession, default, quarter of the realm lost to risings, or war lost badly. A war or a crisis under way counts for the years such things last.${m.stillText ? ` ${m.stillText} that you still hold the throne then, shaken or not.` : ''}`
}

/** lane hud9: the two figures of the card in a plain sentence each (under Details). */
export const UNSHAKEN_IS = 'Unshaken: 50 years with no overthrow, contested succession, default, lost war, or loss of a quarter of the realm to risings.'
export const STILL_IS = 'Still standing: you hold the throne when the 50 years are over, whatever shook it on the way.'

/** A realm-age milestone at `year` for a realm founded in `founded` ("has stood three centuries"), or null. */
export function ageMilestone(realm: string, founded: number, from: number, to: number): string | null {
  const WORDS = ['', 'a century', 'two centuries', 'three centuries', 'four centuries', 'five centuries', 'six centuries', 'seven centuries', 'eight centuries', 'nine centuries', 'a thousand years']
  for (let c = Math.floor((to - founded) / 100); c >= 1; c--) {
    const y = founded + 100 * c
    if (y > from && y <= to) return `${realm} has stood ${WORDS[c] ?? `${c} centuries`}.`
  }
  return null
}

export const isPolitySeat = (h: History) => h.seat?.seat.kind === SeatKind.Polity
