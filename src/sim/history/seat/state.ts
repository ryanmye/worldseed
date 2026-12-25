// seat: the state of the player's seat in a run (HistoryOptions.seat; seat-mode §3.4): which polity it holds year by year, and
// the decisions the watcher (watch.ts) recorded, struct-of-arrays as History.seat.decisions. Kept by the runner (index.ts), not
// in HistoryState: no system reads it.
import { DECISION_KIND_COUNT, SeatKind } from '../../../contract.ts'
import type { SeatGoal, SeatOptions, SeatOutlook, SeatWarWhy } from '../../../contract.ts'
import { createStories, type StoryState } from './stories/director.ts' // lane ts0
import { STORIES_V } from './stories/params.ts' // lane ts0
import type { RivalState } from './rival.ts' // lane Y2
import { RECKON_V, RIVAL_V } from '../presets.ts' // lane Y2
import { createQuiet, type QuietState } from './quiet.ts' // lane v8a
import { TIDINGS_V } from '../presets.ts' // lane v9a
import type { NetworkState } from '../network/state.ts' // lane sn0
import type { LandmarksState } from '../landmarks/state.ts'

export interface SeatState {
  /** Merge v8: the link version of the run's throne rules (HistoryState.seatRules). */
  rules: number
  opts: SeatOptions
  /** The seat was taken (year >= opts.from), and lost (lostYear >= 0). */
  taken: boolean
  lostYear: number
  /** This year: the polity held (-1), its people (the fog's knower; -1 gone), the house of its ruler (-1). */
  polity: number
  people: number
  house: number
  /** Per year from opts.from: polity and people. */
  polityAt: number[]
  peopleAt: number[]
  /** Decisions (see SeatDecisions). */
  dYear: number[]
  dKind: number[]
  dPolity: number[]
  dSubject: number[]
  dPlace: number[]
  optStart: number[]
  optKey: number[]
  orderStart: number[]
  orderKind: number[]
  orderActor: number[]
  orderTarget: number[]
  /** Per decision: how divisive (0..1), and the option a cautious court takes (seat/watch.ts). */
  dDiv: number[]
  dCourt: number[]
  /** lane N3: per decision a kind's detail (Crisis: the event type behind it; Revolt: 1 put down; Opening: 1 a plain weakness,
   * 0 turmoil; Heir: the law's heir's birth year), the HUD row (seat/hud.ts, HUD_N each) and the heirs of the house then
   * (heirStart ragged: birth year, flags bit 0 woman, 1 legitimate, 2 the ruler's child). */
  dInfo: number[]
  hud: number[]
  heirStart: number[]
  heirBorn: number[]
  heirFlags: number[]
  /** lane W1: per decision the realms a war on it would be fought against, or the attacker and the ally to seek (foeStart ragged; seat/foes.ts). */
  foeStart: number[]
  foePolity: number[]
  foeRole: number[]
  foeStrength: number[]
  foeJoin: number[]
  foeNear: number[]
  foeCost: number[]
  foeWin: number[]
  /** lane v10b: what the wars of a card are worth, all together (seat/reckon.ts; null before link version 10). */
  outlooks: SeatOutlook[] | null
  /** lane words10: what those odds rest on (seat/warWhy.ts): for the words of the cards, read by nothing here. */
  warWhys: SeatWarWhy[]
  /** lane N3: the reign an Heir card was last given for and the law's heir it named (re-offered only when that changes). */
  heirReign: number
  heirLaw: number
  /** lane N3: the landmarks' state (the Monument ambition), when landmarks are on. */
  lm?: LandmarksState
  /** Events looked at for the year's Choice records (the deference pass, seat/system.ts). */
  chSeen: number
  /** Decision rows recorded this year (the pause test of HistoryRunner.playSeat). */
  newRows: number
  /** Year of the last decision; per DecisionKind the year of its last decision. */
  lastCard: number
  lastKind: Int32Array
  /** Epidemics already put to the player (Plague: once each). */
  epidemics: Set<number>
  /** Events looked at up to here (the watcher's scan). */
  evSeen: number
  /** Per ambition asked (opts.ambitions order): year fulfilled (-1), and the years running of its condition. */
  ambitionYear: number[]
  ambitionRun: number[]
  /** lane N3b (Unify): towns taken in the realm's wars since the seat was taken, the events counted so far, and the realm's
   * share of its landmass at the first year judged (-1 not yet). */
  townsTaken: number
  /** Merge r5: per year from opts.from, how far the first ambition has come (SeatHistory.ambitionAt); null before link version 5. */
  ambitionAt: number[] | null
  /** lane N3b (Unify): the player chose a war option on a card (Strike, Fight on, Join the war, Avenge it, Call the bluff). */
  warChoice: boolean
  ambSeen: number
  share0: number
  /** lane ts0: the throne's stories (null before link version 5). */
  stories: StoryState | null
  /** lane Y2 (link version 6): the ambitions as the realm found them (null before; [] until the seat's year), the year the card asked (-1) and was answered, the towns won since, and the year the house on the throne came to it. */
  goals: SeatGoal[] | null
  goalAsked: number
  goalFrom: number
  wonTowns: Set<number>
  /** lane v8a (link version 8): towns the realm has held since then without winning them: they do not count when they come back. */
  homeTowns: Set<number>
  houseSince: number
  /** lane Y2: the realm's rival (null before link version 6; set by index.ts). */
  rival: RivalState | null
  /** lane sn0: the shadow network (a Network seat from link version 6), else null. */
  net: NetworkState | null
  /** lane v8a: what is brought to the throne in quiet years (null before link version 8, and for a network). */
  quiet: QuietState | null
}

/** `rules`: the link version of the run's throne rules (presets.ts seatRulesOf). */
export function createSeatState(opts: SeatOptions, rules = 0, net: NetworkState | null = null): SeatState {
  const amb = opts.ambitions ?? []
  return {
    rules,
    opts: copySeat(opts),
    taken: false, lostYear: -1, polity: -1, people: -1, house: -1, polityAt: [], peopleAt: [],
    dYear: [], dKind: [], dPolity: [], dSubject: [], dPlace: [], optStart: [0], optKey: [], orderStart: [0], orderKind: [], orderActor: [], orderTarget: [], dDiv: [], dCourt: [], dInfo: [], hud: [], heirStart: [0], heirBorn: [], heirFlags: [], foeStart: [0], foePolity: [], foeRole: [], foeStrength: [], foeJoin: [], foeNear: [], foeCost: [], foeWin: [], outlooks: rules >= RECKON_V && opts.kind !== SeatKind.Network ? [] : null, warWhys: [], heirReign: -1, heirLaw: -1, chSeen: 0,
    newRows: 0, lastCard: -1000000, lastKind: new Int32Array(DECISION_KIND_COUNT).fill(-1000000), epidemics: new Set(), evSeen: 0,
    ambitionYear: amb.map(() => -1), ambitionRun: amb.map(() => 0), townsTaken: 0, warChoice: false, ambSeen: 0, share0: -1, ambitionAt: rules >= STORIES_V && opts.kind !== SeatKind.Network ? [] : null, stories: rules >= STORIES_V && opts.kind !== SeatKind.Network ? createStories() : null, net,
    goals: rules >= RIVAL_V && opts.kind !== SeatKind.Network ? [] : null, goalAsked: -1, goalFrom: opts.from, wonTowns: new Set(), homeTowns: new Set(), houseSince: opts.from, rival: null, quiet: rules >= TIDINGS_V && opts.kind !== SeatKind.Network ? createQuiet() : null,
  }
}

/** A copy of seat options (ambitions only when given). */
export function copySeat(o: SeatOptions): SeatOptions {
  const c: SeatOptions = { kind: o.kind, id: o.id, from: o.from }
  if (o.ambitions) c.ambitions = o.ambitions.slice()
  return c
}
