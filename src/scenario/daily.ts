// The daily challenge: the date alone picks the start, out of the checked pool (picks.ts), so it is the same for everyone with this version of
// the page. The day is the player's own calendar day. The first finished try is the day's result.
import type { History } from '../contract.ts'
import { EventType, NetLog } from '../contract.ts'
import { THEMES } from './finder.ts'
import type { Start, Verdict } from './goals.ts'
import type { Pick } from './scenarios.ts'

export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dayNumber = (key: string): number => Math.round(Date.parse(`${key}T00:00:00Z`) / 86_400_000)
export const nextDay = (key: string, by = 1): string => new Date((dayNumber(key) + by) * 86_400_000).toISOString().slice(0, 10)

/** A shared day's link opens that day, but no day before its time. */
export const isPlayable = (key: string, today: string): boolean => dayNumber(key) <= dayNumber(today) && dayNumber(key) > dayNumber(today) - 400

/** A pool in the order of the days (done once, when the edition is written): each theme's starts spread evenly over the round, so that two days running are never the same kind of throne. */
export function round(pool: readonly Pick[]): Pick[] {
  const left = THEMES.map((t) => pool.filter((p) => p.theme === t)), size = left.map((x) => x.length), out: Pick[] = []
  while (out.length < pool.length) {
    let k = -1
    // (the theme with the largest share of its starts still to come, but not yesterday's)
    for (let i = 0; i < left.length; i++) if (left[i].length && left[i][0].theme !== out.at(-1)?.theme && (k < 0 || left[i].length / size[i] > left[k].length / size[k] || (left[i].length / size[i] === left[k].length / size[k] && size[i] > size[k]))) k = i
    if (k < 0) k = left.findIndex((x) => x.length)
    out.push(left[k].shift()!)
  }
  // (the round begins again after its last day: that one too must differ from the first)
  const z = out.at(-1), at = z && out.length > 2 && z.theme === out[0].theme ? out.findIndex((p, i) => i > 0 && i < out.length - 1 && p.theme !== z.theme && out[i - 1].theme !== z.theme) : -1
  if (at > 0) out.splice(at, 0, out.pop()!)
  return out
}
/**
 * The daily's starts are published in editions, each from a day on. A day belongs to the last edition begun by then, for good: a release in the
 * middle of a day adds an edition that begins some days later (scripts/scenarios.ts write), and the days before it keep their starts, whose links
 * pin the rules they were picked under. So a page from before the release and one from after it give the same throne.
 */
export interface Edition { from: string; pool: readonly Pick[] }
export function dailyPick(key: string, editions: readonly Edition[]): Pick {
  const e = editions.filter((x) => x.from <= key).at(-1) ?? editions[0], n = e.pool.length, d = dayNumber(key) - dayNumber(e.from)
  return e.pool[((d % n) + n) % n]
}

export interface DayResult { won: boolean; score: number; marks: string; line: string; tries: number }
const KEY = 'worldseed.daily'
type S = globalThis.Pick<Storage, 'getItem' | 'setItem'>
export function dayResults(store: S | null): Record<string, DayResult> {
  try { const x = JSON.parse(store?.getItem(KEY) ?? '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {} } catch { return {} }
}
/** Keeps a finished try: the first one stands, later ones are counted. */
export function keepDay(store: S | null, key: string, r: Omit<DayResult, 'tries'>): DayResult {
  const all = dayResults(store), was = all[key]
  const now = was ? { ...was, tries: was.tries + 1 } : { ...r, tries: 1 }
  all[key] = now
  // (a year of days is enough for any streak shown)
  for (const k of Object.keys(all).sort().slice(0, -400)) delete all[k]
  try { store?.setItem(KEY, JSON.stringify(all)) } catch { /* not kept: the result is still shown */ }
  return now
}
/** Days in a row with a finished try, up to `today` (a day not played yet does not break it). */
export function streak(all: Record<string, DayResult>, today: string): number {
  let k = all[today] ? today : nextDay(today, -1), n = 0
  while (all[k]) { n++; k = nextDay(k, -1) }
  return n
}

/** The run in ten marks: quiet years, years of war, a town lost to a rising, and how it ended. No names, no years. */
export function marks(h: History, s: Start, v: Verdict): string {
  const at = (y: number) => h.seat?.polityAt[y - h.seat.seat.from] ?? s.polity
  let out = ''
  for (let i = 0; i < 10; i++) {
    const a = s.from + Math.floor((s.span * i) / 10), b = s.from + Math.floor((s.span * (i + 1)) / 10)
    if (a >= v.year) { out += '⬛'; continue }
    if (b >= v.year) { out += v.state === 'won' ? '👑' : '💀'; continue }
    let war = false, rose = false
    // (a shadow network has no wars of its own: a raid or someone taken, and questions asked)
    const net = h.seat?.network?.log.filter((l) => l.year > a && l.year <= b)
    if (net) { out += net.some((l) => l.kind === NetLog.Raid || l.kind === NetLog.Crackdown || l.kind === NetLog.Taken) ? '🟥' : net.some((l) => l.kind === NetLog.Stage && l.a > l.b) ? '🟨' : '🟩'; continue }
    for (let w = 0; w < h.wars.count; w++) { const p = at(Math.max(a, h.wars.startYear[w])); if ((h.wars.attacker[w] === p || h.wars.defender[w] === p) && h.wars.startYear[w] <= b && (h.wars.endYear[w] < 0 || h.wars.endYear[w] > a)) war = true }
    for (const e of h.events) if (e.type === EventType.Revolt && e.year > a && e.year <= b && e.settlement >= 0 && h.polity[Math.max(0, Math.ceil(e.year / h.snapshotInterval) - 1) * h.settlements.length + e.settlement] === at(e.year - 1)) rose = true
    out += war ? '🟥' : rose ? '🟨' : '🟩'
  }
  return out
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const dayWords = (key: string): string => `${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`

export function shareText(title: string, key: string | null, r: Omit<DayResult, 'tries'>, days: number, url: string): string {
  return [`worldseed${key ? `, ${dayWords(key)}` : ''}: ${title}`, r.marks, `${r.line}${days > 1 ? ` ${days} days in a row.` : ''}`, url].join('\n')
}
/** The spoiler-free line: "Won with 14 years to spare." / "Lost after 43 of 60 years." */
export function resultLine(s: Start, v: Verdict): string {
  const left = s.from + s.span - v.year
  return v.state === 'won' ? (left > 0 ? `Won with ${left} ${left === 1 ? 'year' : 'years'} to spare.` : 'Won.') : `Lost after ${v.year - s.from} of ${s.span} years.`
}
