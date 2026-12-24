// Throne stories: the director. After the year's ordinary cards are gathered (seat/watch.ts), it moves the running stories on
// and lets a new one begin, at most one story card a year. Pure reads (no draw, no event). On from link version 5 (STORIES_V):
// SeatState.stories is null in older links, and nothing here runs.
//
// Room: at most MAX_ACTIVE stories run at once, story cards stand at least GAP years apart, and their number is held to about
// one a reign by a budget: PER_YEAR is earned a year (at most PURSE kept), a card costs 1, a card that replaces an ordinary one
// costs nothing. A story needs START in hand to begin; once begun its essential cards may run the purse into debt, so a
// story that opened is never left without its next act, and the debt keeps the next one away. A story's card stands in for an
// ordinary one (`stands` of them, as few are routine enough): the next routine matter (params.ts yieldsToStory) due at the throne is left to
// the court instead (seat/watch.ts).
import type { HistoryState } from '../../state.ts'
import type { SeatState } from '../state.ts'
import type { StoryCard, StoryDef, StoryRun, StoryView } from './types.ts'
import { End } from './types.ts'
import { STORIES } from './index.ts'

export const STORY = { maxActive: 2, gap: 5, perYear: 1 / 34, purse: 2, start: 0.8, wait: 4, again: 4, owe: 3, stands: 1.25 } as const

export interface StoryState {
  runs: StoryRun[]
  purse: number
  /** Year of the last story card; per story id, the year it last began. */
  last: number
  begun: Map<number, number>
  /** Merge r5: per story id, how often it began in this seat. */
  times: Map<number, number>
  /** Merge r5: ordinary cards the stories' cards still stand in for (seat/watch.ts yields). */
  owed: number
  /** A card the year it was asked: [run, stage, first year asked]. */
  waiting: [number, number, number][]
}

export const createStories = (): StoryState => ({ runs: [], purse: STORY.purse / 2, last: -1000, begun: new Map(), times: new Map(), owed: 0, waiting: [] })

/** A card for the watcher, with the run it belongs to (-1: a story that begins if the card is shown). */
export interface StoryAsk { def: StoryDef; run: number; card: StoryCard; data: number[] }

function viewOf(s: HistoryState, st: SeatState, from: number): StoryView | null {
  const ps = s.pol, R = s.rul, p = st.polity
  if (ps === null || R === null || p < 0 || p >= R.pcap || R.cur[p] < 0 || ps.pCapital[p] < 0) return null
  const r = R.cur[p]
  return { s, st, ps, R, year: s.year, p, k: st.people, cap: ps.pCapital[p], r, house: R.rDyn[r], from }
}

export function endStory(T: StoryState, i: number, year: number, outcome: number): void {
  const run = T.runs[i]
  if (run.end >= 0) return
  run.end = year
  run.outcome = outcome
  T.waiting = T.waiting.filter((x) => x[0] !== i)
}

/** How many times its `cool` a story waits after its n-th telling in a seat: 1, then 4, then 9. */
const waits = (n: number): number => n * n

/** The year's story card, or null; endings are recorded on the way (`defs`: the tests' own stories). */
export function storyPass(s: HistoryState, st: SeatState, from: number, defs: readonly StoryDef[] = STORIES): StoryAsk | null {
  const T = st.stories
  if (T === null) return null
  T.purse = Math.min(STORY.purse, T.purse + STORY.perYear)
  const v = viewOf(s, st, from)
  const asks: StoryAsk[] = []
  let active = 0
  for (let i = 0; i < T.runs.length; i++) {
    const run = T.runs[i]
    if (run.end >= 0) continue
    const def = defs.find((x) => x.id === run.id)!
    // (a card nobody answered, a replay without its choices: the court's own course, as its option without orders)
    const c = run.cards[run.cards.length - 1]
    if (c.key < 0 && s.year > c.year) for (let o = st.optStart[c.d]; o < st.optStart[c.d + 1]; o++) if (st.orderStart[o] === st.orderStart[o + 1] && !c.effects.some(([k, e]) => k === o - st.optStart[c.d] && e[0] === 'reclaim')) { c.key = st.optKey[o]; break }
    if (v === null || v.p !== run.polity || v.house !== run.house) { endStory(T, i, s.year, End.Swept); continue }
    const x = def.step(v, run)
    if (x !== null && 'end' in x) { endStory(T, i, s.year, x.end); continue }
    if (s.year - run.start >= def.maxYears) { endStory(T, i, s.year, End.Faded); continue }
    active++
    if (x === null) continue
    const w = T.waiting.find((y) => y[0] === i && y[1] === x.card.stage)
    if (!w) T.waiting.push([i, x.card.stage, s.year])
    else if (s.year - w[2] >= STORY.wait) { endStory(T, i, s.year, End.Faded); active--; continue } // (never shown: the moment passed)
    if (x.card.optional && (T.purse < 0 || s.year - T.last < STORY.gap)) continue
    asks.push({ def, run: i, card: x.card, data: run.data })
  }
  if (asks.length > 0) return asks.sort((a, b) => b.def.drama - a.def.drama || a.run - b.run)[0]
  if (v === null || active >= STORY.maxActive || T.purse < STORY.start || s.year - T.last < STORY.gap) return null
  for (const def of defs) {
    // (merge r5: a story told before in this seat waits longer each time, and gives way to one not yet told)
    if (!def.ready || s.year - (T.begun.get(def.id) ?? -1e6) < def.cool * waits(T.times.get(def.id) ?? 1) || T.runs.some((r) => r.id === def.id && r.end < 0)) continue
    const b = def.begin(v)
    if (b !== null) asks.push({ def, run: -1, card: b.card, data: b.data })
  }
  const worth = (a: StoryAsk) => a.def.drama - STORY.again * (T.times.get(a.def.id) ?? 0)
  return asks.length > 0 ? asks.sort((a, b) => worth(b) - worth(a) || a.def.id - b.def.id)[0] : null
}

/** The watcher will show the ask's card this year: its run (a new one begins now) and the card's stage, as the decision's info. */
export function storyShown(s: HistoryState, st: SeatState, ask: StoryAsk, d: number, keys: readonly number[]): number {
  const T = st.stories!
  let i = ask.run
  if (i < 0) {
    const R = s.rul!, p = st.polity
    i = T.runs.length
    T.runs.push({ id: ask.def.id, polity: p, house: R.rDyn[R.cur[p]], reign: R.cur[p], start: s.year, end: -1, outcome: 0, data: ask.data, cards: [] })
    T.begun.set(ask.def.id, s.year)
    T.times.set(ask.def.id, (T.times.get(ask.def.id) ?? 0) + 1)
  }
  T.waiting = T.waiting.filter((x) => x[0] !== i)
  T.last = s.year
  if (!ask.card.replaces?.length) { T.purse -= 1; T.owed = Math.min(STORY.owe, T.owed + STORY.stands) }
  const effects: StoryRun['cards'][number]['effects'] = []
  keys.forEach((k, o) => { for (const e of ask.card.options.find((x) => x.key === k)?.effects ?? []) effects.push([o, e]) })
  T.runs[i].cards.push({ d, stage: ask.card.stage, key: -1, year: s.year, data: T.runs[i].data.slice(), effects })
  return i * 8 + ask.card.stage
}

/** A copy for the History (the run goes on). */
export const copyStories = (T: StoryState): StoryRun[] => T.runs.map((r) => ({ ...r, data: r.data.slice(), cards: r.cards.map((c) => ({ ...c, data: c.data.slice(), effects: c.effects.map(([o, e]) => [o, e.slice() as typeof e]) })) }))
