// lane Y4 (AI play-test #5: following Ormithing, 13 of 32 captions were defaults, and 11 of 12 battles an outnumbered defender
// winning: "an upset every time is no upset"). A followed realm's repeats of one kind are one running story: within RUN_AGAIN
// years only one of them is told, and it says how many there have been ("defaults again: the third time in 90 years"); the
// others give way to whatever else the years hold (small news to the plan, so they come back only where nothing else happened).
// DOM-free: realmFollow.ts asks which give way, storyView.ts for the words.

import { AccessionHow, EventType, type History, type HistoryEvent } from '../../contract.ts'
import { townAt } from '../battlesData.ts'
import type { PolitiesData } from '../politiesData.ts'

export const RunKind = { None: 0, Default: 1, Held: 2, Quake: 3, Seized: 4 } as const
export type RunKind = (typeof RunKind)[keyof typeof RunKind]
/** One told per this many years. A default: the first of them, then the next this much later; the others: the greatest. (A throne
 * seized is always told: only its count is said.) */
export const RUN_AGAIN: Record<number, number> = { [RunKind.Default]: 150, [RunKind.Held]: 150, [RunKind.Quake]: 120 }
/** The years back that a running story counts. */
export const RUN_YEARS = 150
/** A defender this much weaker who holds is an upset. */
export const HELD_RATIO = 1.25

const T = EventType
/** Which running story event e of realm p belongs to. */
export function runKind(h: History, p: number, e: HistoryEvent): RunKind {
  switch (e.type as number) {
    case T.CrownDefault: case T.Repudiation: return e.value === p ? RunKind.Default : RunKind.None
    case T.BattleFought: {
      const B = h.battles, b = e.value
      return B && b >= 0 && b < B.count && (B.attacker[b] === p || B.defender[b] === p) && B.winner[b] === 1 && B.menA[b] > HELD_RATIO * B.menD[b] ? RunKind.Held : RunKind.None
    }
    case T.Earthquake: return RunKind.Quake
    case T.RulerAcceded: return e.extra === AccessionHow.Usurped && h.rulers?.[e.value]?.polity === p ? RunKind.Seized : RunKind.None
  }
  return RunKind.None
}

/** Per item (year order) 1 when another of its running story is told near it instead. `led`: it led to something great (a default
 * the year before the throne was seized): told whatever came before it. */
export function givesWay(items: readonly { year: number; kind: RunKind; score: number; led?: boolean }[]): Uint8Array {
  const out = new Uint8Array(items.length)
  for (const kind of [RunKind.Default, RunKind.Held, RunKind.Quake]) {
    const of = items.map((_, i) => i).filter((i) => items[i].kind === kind)
    if (kind !== RunKind.Default) of.sort((a, b) => items[b].score - items[a].score || a - b)
    const told = of.filter((i) => items[i].led)
    for (const i of of) if (items[i].led) continue
    else if (told.some((j) => Math.abs(items[j].year - items[i].year) < RUN_AGAIN[kind])) out[i] = 1
    else told.push(i)
  }
  return out
}

const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const nth = (n: number) => NTH[n] ?? `${n}th`
const within = (years: number) => (years <= 1 ? 'in a year' : years >= 95 && years <= 105 ? 'in a century' : `in ${years} years`)
const list = (xs: readonly (string | number)[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const lower = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${['', '', '', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? n} times`)

export interface RunTold {
  /** The caption's title (null: the event's own). */
  title: string | null
  /** Said before the event's own text, or (with `whole`) instead of it. */
  body: string
  whole: boolean
}
/** The running story told by event e of realm p: null when it is the first of its kind in RUN_YEARS years. */
export function runTold(h: History, pd: PolitiesData, p: number, e: HistoryEvent): RunTold | null {
  const kind = runKind(h, p, e)
  if (kind === RunKind.None || kind === RunKind.Quake) return null
  const us = pd.names[p], y = e.year
  const side = kind === RunKind.Held ? h.battles.attacker[e.value] === p : true
  const before: HistoryEvent[] = []
  for (const x of h.events) {
    if (x.year >= y) break
    if (x.year < y - RUN_YEARS || runKind(h, p, x) !== kind) continue
    if (kind === RunKind.Held && (h.battles.attacker[x.value] === p) !== side) continue
    if (kind === RunKind.Default && before.length > 0 && before[before.length - 1].year === x.year) continue
    before.push(x)
  }
  if (before.length === 0) return null
  const n = before.length + 1, span = within(y - before[0].year)
  switch (kind) {
    case RunKind.Default: {
      const pct = e.type === T.CrownDefault ? Math.round((e.extra ?? 0) * 100) : 0
      const who = e.type === T.CrownDefault && e.other >= 0 ? ` The lenders of ${townAt(h, e.other, y)} lose most.` : ''
      const past = before.length <= 4 ? `It failed its lenders in ${list(before.map((x) => x.year))} too` : `It has failed its lenders ${lower(before.length)} since ${before[0].year}`
      return { title: `${us} defaults again: the ${nth(n)} time ${span}`, body: `${past}; now ${pct >= 1 ? `it writes off ${pct}% of its debts` : 'a new ruler refuses the old debts'}.${who}`, whole: true }
    }
    case RunKind.Held:
      return { title: null, body: side ? `The ${nth(n)} time ${span} that a smaller force holds against ${us}. ` : `The ${nth(n)} time ${span} that ${us} holds with the smaller force. `, whole: false }
    case RunKind.Seized:
      return n >= 3 ? { title: null, body: `The ${nth(n)} time ${span} that the throne of ${us} is taken by force. `, whole: false } : null
  }
  return null
}
