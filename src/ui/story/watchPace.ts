// lane W6 (play-test 4 §4): WHEN a followed story's captions show. Lane W3 owns which events are beats and how much they
// weigh (realmFollow.ts REALM_RULES, drama.ts); this file only says which of them must not be passed over (greatEvent), which
// may only fill an empty stretch (isTrivia), and how long a stretch may stay empty at each speed (gapYears). plan.ts applies
// them, director.ts plays them, watchStats.ts measures them. DOM-free and CSS-free.

import { AccessionHow, EventType, type History, type HistoryEvent } from '../../contract.ts'
import { capitalAt, polityAtYear, type PolitiesData } from '../politiesData.ts'

const T = EventType

/** A flood that took less than this share of a town, a battle with fewer men than this on the field: small news. */
export const TRIVIA_FLOOD = 0.05
export const TRIVIA_MEN = 800

/** Small news: told only when a stretch has nothing better (a flood that took 1%, "its silk is renowned", a skirmish). */
export function isTrivia(h: History, e: HistoryEvent): boolean {
  switch (e.type as number) {
    case T.Flood: return !((e.extra ?? 0) >= TRIVIA_FLOOD)
    case T.TraditionRenowned: case T.PlaceRenamed: case T.Boom: case T.FamilyBranch: case T.FamilyMoved: case T.FamilyHead: return true
    case T.BattleFought: {
      const b = h.battles
      return !!b && e.value >= 0 && e.value < b.count && b.menA[e.value] + b.menD[e.value] < TRIVIA_MEN
    }
    default: return false
  }
}

/** The great events of a realm's story by kind (greatKind), 0 none. */
export const Great = { None: 0, End: 1, Bows: 2, Throne: 3, Default: 4, Divided: 5, Claimant: 6, Capital: 7 } as const
export type Great = (typeof Great)[keyof typeof Great]
/** Two great events of one kind this close (years) are one story: one caption (a run of defaults, a capital taken and sacked). */
export const GREAT_AGAIN: Record<number, number> = { 1: 0, 2: 25, 3: 3, 4: 60, 5: 25, 6: 25, 7: 10 }
/** Which of several in one story is told: the higher (a general's seizure over the accession it made, a fall over its sack). */
const GREAT_RANK: Partial<Record<number, number>> = { [T.GeneralSeized]: 2, [T.CrownDefault]: 2, [T.Partitioned]: 2, [T.Conquered]: 2 }

/** An event the story of realm `p` must tell at every speed: its end, its bowing to another, a throne seized, a default, a
 * civil war or a partition, a claimant's war for its crown, its capital taken or sacked. */
export function greatKind(h: History, pd: PolitiesData, p: number, e: HistoryEvent): Great {
  const of = (s: number) => (s >= 0 && s < h.settlements.length ? polityAtYear(pd, s, e.year) : -1)
  const atCapital = () => e.settlement >= 0 && capitalAt(pd, p, e.year - 1) === e.settlement
  const mine = () => atCapital() || of(e.settlement) === p
  switch (e.type as number) {
    case T.PolityEnded: return e.value === p ? Great.End : Great.None
    case T.CrownDefault: case T.Repudiation: return e.value === p ? Great.Default : Great.None
    case T.Partitioned: return e.value === p ? Great.Divided : Great.None
    // (1000 +: it only pays tribute; extra 1: the vassal threw the bond off)
    case T.BecameVassal: return (e.extra ?? 0) === 0 && e.value < 1000 && e.value !== p && mine() ? Great.Bows : Great.None
    case T.UnionFormed: return mine() ? Great.Bows : Great.None
    case T.GeneralSeized: return mine() ? Great.Throne : Great.None
    case T.RulerAcceded: return e.extra === AccessionHow.Usurped && h.rulers?.[e.value]?.polity === p ? Great.Throne : Great.None
    case T.CivilWar: return e.other >= 0 && (capitalAt(pd, p, e.year - 1) === e.other || of(e.other) === p) ? Great.Divided : Great.None
    case T.SuccessionWar: return e.other >= 0 && (capitalAt(pd, p, e.year - 1) === e.other || of(e.other) === p) ? Great.Claimant : Great.None
    case T.Conquered: case T.Sacked: return atCapital() ? Great.Capital : Great.None
    default: return Great.None
  }
}

/** Which of a realm's events (`list`, in year order, each with its kind) get their own caption: one per story (GREAT_AGAIN),
 * and none for a capital lost in the year the realm ends (its end tells it). Returns a flag per item. */
export function greatTold(list: readonly { year: number; type: number; kind: Great }[]): Uint8Array {
  const out = new Uint8Array(list.length)
  const last = new Map<number, number>() // kind -> the item told last
  for (let i = 0; i < list.length; i++) {
    const x = list[i]
    if (x.kind === Great.None) continue
    if ((x.kind === Great.Capital || x.kind === Great.Bows) && list.some((y) => y.kind === Great.End && y.year >= x.year && y.year - x.year <= 1)) continue
    const j = last.get(x.kind)
    if (j !== undefined && x.year - list[j].year <= GREAT_AGAIN[x.kind]) {
      // (the same year: the better of the two; later: the first stands)
      if (x.year - list[j].year > 1 || (GREAT_RANK[x.type] ?? 1) <= (GREAT_RANK[list[j].type] ?? 1)) continue
      out[j] = 0
    }
    out[i] = 1
    last.set(x.kind, i)
  }
  return out
}

/** The longest stretch (years) a story leaves with no caption at a playback speed, when the realm (or the world) has anything
 * to tell in it. In real time (6.7 years a second at 1x): realm 12, 9, 4 and 2 s; world 15, 12, 6 and 4 s, all under the
 * 15 s target. In years they keep the owner's complaint in mind too: at 4x, 200 years went by unsaid. */
export interface GapRule {
  speed: number
  years: number
}
export const REALM_GAPS: readonly GapRule[] = [{ speed: 16, years: 240 }, { speed: 4, years: 100 }, { speed: 1, years: 60 }, { speed: 0.25, years: 20 }]
export const WORLD_GAPS: readonly GapRule[] = [{ speed: 16, years: 400 }, { speed: 4, years: 160 }, { speed: 1, years: 80 }, { speed: 0.25, years: 25 }]
/** The weight of small news when a stretch is filled: told only if nothing else there comes near it. */
export const TRIVIA_WEIGHT = 0.15
