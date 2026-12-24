// lane Z4 (AI play-test #6: "Quiet years: nothing great until..." eight times in five minutes, once over a kingdom's fall). A
// stretch with no caption is spent on something small and true instead: a town growing, a border moving, a ship's first
// crossing, a wall going up. The camera goes there and one line says what it is. Read from the History, no RNG, DOM-free;
// storyView.ts shows it, watchTold.ts counts it.
import { EventType, type History } from '../../contract.ts'
import { describeEvent, formatInt } from '../format.ts'
import { capitalAt, statIndex, type PolitiesData } from '../politiesData.ts'
import { townAt } from '../battlesData.ts'
import { withEventNames } from '../renamingData.ts'
import { routeBySeaAt, type TradeData } from '../historyIndex.ts'

const T = EventType
export const GLANCE = {
  /** Real seconds: the least free time before the next caption's flight worth a look, how long before that flight the look must
   * begin, the first one's delay, and the time from one look to the next. */
  least: 4.5,
  lead: 3,
  delay: 0.7,
  every: 7,
  /** A town (a realm) has grown: by this factor in GROW_YEARS years, to at least this many people (towns). */
  growYears: 100,
  growBy: 1.6,
  growPop: 800,
  spreadYears: 60,
  spreadBy: 1.5,
  spreadTowns: 5,
} as const
export const GlanceKind = { Town: 0, Border: 1, Ship: 2, Road: 3, Work: 4, Shore: 5, Explorers: 6 } as const
export type GlanceKind = (typeof GlanceKind)[keyof typeof GlanceKind]
const ICON: readonly string[] = ['⌂', '⚑', '⚓', '⇄', '▲', '⚓', '✦']

export interface Glance {
  year: number
  kind: GlanceKind
  /** The settlement looked at. */
  place: number
  icon: string
  text: string
}

/** Real seconds of playback free before the caption of `until` starts to be led to. */
export const freeSeconds = (year: number, until: number, yps: number, lead: number) => (until - year) / yps - lead

/**
 * The look for the years [from, to] of h: the best small thing in them. `met`: the realms the viewer knows (theirs come first);
 * `last`: the kinds looked at before, latest last (another kind is better); `seen`: places looked at before; `only`: of this realm alone (-1 any).
 */
export function glanceFor(h: History, pd: PolitiesData | null, trade: TradeData | null, from: number, to: number, met: ReadonlySet<number>, last: readonly GlanceKind[] = [], seen: ReadonlySet<number> = new Set(), only = -1): Glance | null {
  if (!(to > from)) return null
  const N = h.settlements.length
  let best: (Omit<Glance, 'text'> & { say: () => string }) | null = null, bestS = 0
  const owner = (s: number, y: number) => (pd ? pd.polity[Math.max(0, Math.min(pd.snapshotCount - 1, Math.floor(y / pd.interval))) * N + s] : -1)
  const offer = (s0: number, kind: GlanceKind, place: number, year: number, say: () => string) => {
    if (place < 0 || place >= N || (only >= 0 && owner(place, year) !== only)) return
    let s = s0 * (met.has(owner(place, year)) ? 1.8 : 1) * (seen.has(place) ? 0.5 : 1)
    if (last[last.length - 1] === kind) s *= 0.35
    else if (last[last.length - 2] === kind) s *= 0.65
    if (s > bestS + 1e-9) { bestS = s; best = { year, kind, place, icon: ICON[kind], say } }
  }
  // ---- what happens in these years
  const ev = h.events
  let a = 0, b = ev.length
  while (a < b) { const m = (a + b) >>> 1; if (ev[m].year < from) a = m + 1; else b = m }
  for (let i = a; i < ev.length && ev[i].year <= to; i++) {
    const e = ev[i], own = () => withEventNames(e.year, () => describeEvent(h, e))
    switch (e.type as number) {
      case T.BecameTown: offer(2, GlanceKind.Town, e.settlement, e.year, own); break
      case T.BecameCity: offer(3, GlanceKind.Town, e.settlement, e.year, own); break
      case T.LandmarkBegun: offer(2.4, GlanceKind.Work, e.settlement, e.year, own); break
      case T.LandmarkCompleted: offer(3, GlanceKind.Work, e.settlement, e.year, own); break
      case T.Landfall: offer(3, GlanceKind.Shore, e.settlement, e.year, own); break
      case T.ExpeditionReturned: offer(1.6, GlanceKind.Explorers, e.settlement, e.year, own); break
      case T.Joined: offer(1.7, GlanceKind.Border, e.settlement, e.year, own); break
      case T.CapitalMoved: offer(2.2, GlanceKind.Border, e.settlement, e.year, own); break
      case T.TradeOpened: {
        if (!trade || e.value < 0 || e.other < 0) break
        const sea = routeBySeaAt(trade, e.value, e.year), pop = h.population[Math.floor(e.year / h.snapshotInterval) * N + e.settlement] + h.population[Math.floor(e.year / h.snapshotInterval) * N + e.other]
        const big = Math.min(1.5, 0.6 + (pop || 0) / 4000)
        offer((sea ? 2 : 1.3) * big, sea ? GlanceKind.Ship : GlanceKind.Road, e.settlement, e.year, () => withEventNames(e.year, () => `${sea ? 'Ships begin to sail' : 'Traders open the way'} between ${townAt(h, e.settlement, e.year)} and ${townAt(h, e.other, e.year)}`))
        break
      }
    }
  }
  // ---- what has changed by now
  const y = Math.floor(from), iv = h.snapshotInterval, s1 = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / iv))), y1 = s1 * iv
  const s0 = Math.floor((y1 - GLANCE.growYears) / iv)
  if (s0 >= 0) for (let id = 0; id < N; id++) {
    const p1 = h.population[s1 * N + id], p0 = h.population[s0 * N + id]
    if (p1 < GLANCE.growPop || p0 < 50 || p1 < GLANCE.growBy * p0) continue
    offer(1.6 * Math.min(1.6, 0.7 + p1 / 8000) * Math.min(1.3, 0.6 + p1 / p0 / 4), GlanceKind.Town, id, from, () => `${townAt(h, id, y)} has grown from ${round(p0)} people to ${round(p1)} in ${GLANCE.growYears} years`)
  }
  if (pd) {
    const q1 = Math.max(0, Math.min(pd.snapshotCount - 1, Math.floor(y / pd.interval))), q0 = Math.floor((q1 * pd.interval - GLANCE.spreadYears) / pd.interval)
    if (q0 >= 0) for (let k = pd.aliveOffsets[q1]; k < pd.aliveOffsets[q1 + 1]; k++) {
      const p = pd.aliveId[k], k0 = statIndex(pd, p, q0)
      if (k0 < 0) continue
      const m1 = pd.aliveMembers[k], m0 = pd.aliveMembers[k0]
      if (m1 >= GLANCE.spreadTowns && m1 >= GLANCE.spreadBy * m0) offer(2.2 * Math.min(1.4, m1 / m0 / 2 + 0.3), GlanceKind.Border, capitalAt(pd, p, y), from, () => `${pd.names[p]} has spread from ${formatInt(m0)} ${m0 === 1 ? 'place' : 'places'} to ${formatInt(m1)} in ${GLANCE.spreadYears} years`)
      else if (m0 >= GLANCE.spreadTowns && m0 >= GLANCE.spreadBy * m1) offer(2.2 * Math.min(1.4, m0 / m1 / 2 + 0.3), GlanceKind.Border, capitalAt(pd, p, y), from, () => `${pd.names[p]} has shrunk from ${formatInt(m0)} places to ${formatInt(m1)} in ${GLANCE.spreadYears} years`)
    }
  }
  if (!best) return null
  const { say, ...g } = best as Omit<Glance, 'text'> & { say: () => string }
  const text = say()
  return text ? { ...g, text } : null
}
const round = (x: number) => formatInt(x < 1000 ? Math.round(x / 10) * 10 : x < 1e5 ? Math.round(x / 100) * 100 : Math.round(x / 1e4) * 1e4)
