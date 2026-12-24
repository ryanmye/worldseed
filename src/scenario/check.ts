// Does a pick still offer what its words promise? The start, simulated from its own link's rules (as main.ts reads them) to its first year.
// Used by picks.test.ts (the six) and scripts/scenarios.ts check (the daily's pool too).
import type { HistoryOptions } from '../contract.ts'
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { presetOptionsFromParams } from '../sim/history/presets.ts'
import { goalOf, promise } from './finder.ts'
import { judge } from './goals.ts'
import { attemptOf, pickLink, type Pick } from './scenarios.ts'

/** '' when it holds, else what does not. */
export function broken(p: Pick): string {
  const q = new URLSearchParams(pickLink(p)), a = attemptOf(pickLink(p))
  if (!a) return 'its link has no goal'
  const o: HistoryOptions = { ...presetOptionsFromParams(q), language: true, years: p.from + 1 }
  const h = simulateHistory(generateWorld(p.seed, { subdivisions: 48 }), o)
  const f = promise(h, p.theme, p.polity, p.from)
  if (!f) return `no longer offers "${p.theme}"`
  if (JSON.stringify(f) !== JSON.stringify(p.facts)) return `its facts are ${JSON.stringify(f)}, the words say ${JSON.stringify(p.facts)}`
  if (JSON.stringify(goalOf(p.theme, f)) !== JSON.stringify(p.goal)) return 'its goal is another'
  return judge(h, a).state === 'open' ? '' : 'its goal is decided before it begins'
}
