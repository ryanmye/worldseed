// Does a pick still offer what its words promise? The start, simulated from its own link's rules (as main.ts reads them) to its first year.
// Used by picks.test.ts (the six) and scripts/scenarios.ts check (the daily's pool too).
import type { HistoryOptions } from '../contract.ts'
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { presetOptionsFromParams } from '../sim/history/presets.ts'
import { goalOf, opensOn, promise } from './finder.ts'
import { judge } from './goals.ts'
import { attemptOf, pickLink, seatOf, type Pick } from './scenarios.ts'

/** '' when it holds, else what does not. */
export function broken(p: Pick): string {
  const q = new URLSearchParams(pickLink(p)), a = attemptOf(pickLink(p))
  if (!a) return 'its link has no goal'
  // (from version 9 on with the seat taken: its first card is looked at too)
  const o: HistoryOptions = { ...presetOptionsFromParams(q), language: true, years: p.from + 1, ...(p.v >= 9 ? { seat: seatOf(p.theme, p.polity, p.from) } : {}) }
  const h = simulateHistory(generateWorld(p.seed, { subdivisions: 48 }), o)
  const f = promise(h, p.theme, p.polity, p.from)
  if (!f) return `no longer offers "${p.theme}"`
  if (JSON.stringify(f) !== JSON.stringify(p.facts)) return `its facts are ${JSON.stringify(f)}, the words say ${JSON.stringify(p.facts)}`
  // (from version 9 on each start has its own span and need)
  if (p.v < 9 && JSON.stringify(goalOf(p.theme, f)) !== JSON.stringify(p.goal)) return 'its goal is another'
  if (judge(h, a).state !== 'open') return 'its goal is decided before it begins'
  // (from version 9 on a start is only taken when its first card, in the seat's first year, is about its title)
  const D = h.seat?.decisions
  return p.v < 9 || (D && D.count > 0 && opensOn(p.theme, D.kind[0], D.info?.[0] ?? -1)) ? '' : `its first card (kind ${D?.kind[0]}) is not about its title`
}
