// orders: lane W1, the march on a free town (OrderKind.March, given by a seat card; link version 4: presets.ts WAR_HONESTY_V).
//
// The war system fights realms only. The probe (runs/w1/iso.txt) found why seed 61343's Tidu, the curated throne, saw no war card
// in 103 years: Dramatic's 700 has two realms in the whole world, and Tidu, with 44-80 towns, borders none of them; its rivals
// are the great free towns on its borders (3,300 and 2,800 people), and the provinces that rose and now govern themselves. No
// army could be sent against either. A march is that war: the realm's power at the town over the town's own defence (its Local:
// people, cohesion, ground, walls, as in a battle on a stateless town) decides one contest, the year the order is given.
//   won   the town is the realm's (as a town ceded or conquered: conqueredAt, unrest 0.3, its fields ravaged);
//   lost  the levies come home beaten: the realm is worn by marchWorn (war exhaustion: it fades in years at peace).
// Either way men die on both sides (WAR.battle's share). One draw of the orders' stream; no war row, no truce, no grievance: a
// free town has no realm to hold one.
import { EventType, TOWN_POPULATION } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import { logEvent } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, localOf, projAt, setPolity } from '../polity/state.ts'
import { WAR } from '../polity/params.ts'
import { SEAT } from '../seat/params.ts'
import type { OrdersState } from './state.ts'

/** Town v is free (of no realm) and not a base. */
export const freeTown = (s: HistoryState, ps: PolityState, v: number): boolean => v >= 0 && v < s.count && v < ps.polity.length && s.abandoned[v] < 0 && !s.outpost[v] && ps.polity[v] < 0

/** p's best road to the free town v: [its power there over the town's defence, the town it marches from, the graph cost] (0, -1 when it borders none of ours). Pure. */
export function marchFront(s: HistoryState, ps: PolityState, p: number, v: number): [number, number, number] {
  const nb = ps.gNb[v], co = ps.gCost[v]
  let best = 0, from = -1, dist = FAR
  if (nb) {
    const local = localOf(s, ps, v) + 1e-9
    for (let k = 0; k < nb.length; k++) {
      const u = nb[k]
      if (u >= ps.polity.length || ps.polity[u] !== p || s.abandoned[u] >= 0 || !(ps.dist[u] < FAR)) continue
      const d = ps.dist[u] + co[k]
      const r = projAt(ps, p, d) / (1 + 0.5 * ps.ravage[u]) / local
      if (r > best) { best = r; from = u; dist = d }
    }
  }
  return [best, from, dist]
}

/** The chance a march at power ratio r carries the town (the battles' own odds: r^2 to 1). */
export const marchChance = (r: number): number => (r * r) / (r * r + 1)

/** At give: March order k (a -> the free town). True when the town fell. */
export function seatMarch(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): boolean {
  const p = ox.actor[k], v = ox.target[k]
  const [r, u, d] = marchFront(s, ps, p, v)
  if (u < 0) return false
  const won = ox.rng.next() < marchChance(r)
  s.pop[u] -= WAR.battle * s.pop[u]
  s.pop[v] -= WAR.battle * s.pop[v]
  if (ps.ravage[v] < WAR.ravage) ps.ravage[v] = WAR.ravage
  if (!won) { ps.pExh[p] += SEAT.marchWorn; return false }
  setPolity(s, ps, v, p, d)
  ps.conqueredAt[v] = s.year
  ps.unrest[v] = 0.3
  if (s.pop[v] >= TOWN_POPULATION) logEvent(s, EventType.Joined, v, ps.pCapital[p], p)
  return true
}
