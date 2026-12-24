// Throne stories: the answer to a story's card, read with the Choice record the year after it (seat/system.ts seatChoices): the
// option's key goes into the run, and its effects into the realm's deference. Draws nothing.
import type { HistoryState } from '../../state.ts'
import type { SeatState } from '../state.ts'
import { OrderKind, OrderStatus } from '../../../../contract.ts'
import { DeferenceCause, addDeference, deferenceOf, deferenceRelease, reclaimPower } from '../../rulers/deference.ts'
import { endStory } from './director.ts'
import { isStoryKind } from './params.ts'
import { End } from './types.ts'

export function storyChoice(s: HistoryState, st: SeatState, d: number, option: number): void {
  const T = st.stories
  if (T === null || !isStoryKind(st.dKind[d]) || option < 0 || st.optStart[d] + option >= st.optStart[d + 1]) return
  const run = T.runs[st.dInfo[d] >> 3]
  const c = run?.cards.find((x) => x.d === d)
  if (!c || c.key >= 0) return
  c.key = st.optKey[st.optStart[d] + option]
  const p = st.dPolity[d]
  if (failedNow(s, d)) c.failed = true
  for (const [o, e] of c.effects) {
    if (o !== option) continue
    if (e[0] === 'defer') addDeference(s, p, e[1], DeferenceCause.Player)
    else if (e[0] === 'reclaim') reclaimPower(s, p)
    else if (!c.failed && deferenceOf(s, p) > 0) deferenceRelease(s, p, e[1])
  }
}

/** An order of decision d's option (given after its Choice record, in the same year) failed when it was given. */
export function failedNow(s: HistoryState, d: number): boolean {
  const ox = s.orders
  if (ox === null) return false
  let on = false
  for (let k = 0; k < ox.n; k++) {
    if (ox.year[k] !== s.year) continue
    if (ox.kind[k] === OrderKind.Choice) on = ox.target[k] >> 3 === d
    else if (on && ox.status[k] === OrderStatus.Failed) return true
  }
  return false
}

/** The seat is lost: the stories still running end with it. */
export function storySeatLost(s: HistoryState, st: SeatState): void {
  const T = st.stories
  if (T !== null) T.runs.forEach((_, i) => endStory(T, i, s.year, End.Swept))
}
