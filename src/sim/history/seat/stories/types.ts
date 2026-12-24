// Throne stories (lane ts0; docs: plans/throne-stories-fiction.md, plans/THRONE_STORIES_SPLIT.md): the shape of one story.
//
// A story is one file, tNN.ts, exporting `story: StoryDef`: what starts it (begin), what happens next (step), its cards (the
// orders and effects of every option), its words (cards, outcome lines, endings, epitaph), its primer entry and its persona
// note. All 24 files exist and are listed in index.ts, so a lane fills in its own files and touches nothing shared.
//
// Rules (stories.test.ts checks them):
// - begin and step are pure reads of the state: no draw, no event, no write (as seat/watch.ts), and only what a court could
//   know (no scheduled death, no scheduled kill, no end year of a crisis). `run.data` is the story's own memory: step may write it.
// - Every card has 2-4 options with different keys, exactly one of them without orders and without a `reclaim` effect (the
//   court's own course). What an option does goes through existing orders and the effects below, so a replay of the choices
//   (o=) gives the same history.
// - An option that is paid for can fail (cards[].failed): step must then treat it as not done (its `ease` was not applied).
// - Once a card was shown the story must end: step returns an ending, or the director ends it at `maxYears` (End.Faded) or when
//   the throne passes out of the house or the realm ends (End.Swept). Every ending has words.
import type { SeatStory, StoryEffect } from '../../../../contract.ts'
import type { HistoryState } from '../../state.ts'
import type { PolityState } from '../../polity/state.ts'
import type { RulerState } from '../../rulers/state.ts'
import type { SeatState } from '../state.ts'

/** An order of an option: kind, actor, target (-1 none). */
export type StoryOrder = [number, number, number]

export interface StoryOption {
  /** SeatOptionKey (40-59 are the stories' own; an older key may be used when it means the same). */
  key: number
  orders: StoryOrder[]
  effects?: StoryEffect[]
}

/** A card a story asks for this year. */
export interface StoryCard {
  /** The story's own number of the card (0 the opening, rising). */
  stage: number
  options: StoryOption[]
  /** Where it is told (settlement id; default the capital). */
  place?: number
  /** Dropped, not awaited, when the director is short of room (spacing, budget). An essential card waits up to WAIT years. */
  optional?: boolean
  /** Ordinary cards of the same year this one tells better: their DecisionKinds are not shown. */
  replaces?: number[]
}

/** One year of the seat's realm, as a story reads it. */
export interface StoryView {
  s: HistoryState
  st: SeatState
  ps: PolityState
  R: RulerState
  year: number
  /** The realm, its people, its capital, the reign now (R.* row) and its house. */
  p: number
  k: number
  cap: number
  r: number
  house: number
  /** The first event of the year (s.events index). */
  from: number
}

/** What a story remembers of itself: History.seat.stories (contract.ts). */
export type StoryRun = SeatStory

/** The endings every story may meet; a story's own endings are 1 and up. */
export const End = { Faded: 0, Swept: -1 } as const

export type StoryStep = { card: StoryCard } | { end: number } | null

/** Words a story is told with: made by the UI from the History (ui/seat/stories.ts); no story reads the History itself. */
export interface StoryWords {
  /** The year of the card or line, the realm, its capital. */
  year: number
  us: string
  capital: string
  /** The ruler in whose reign the story began: "Queen Asha", "Asha", a woman, the age at `year`. */
  ruler: string
  name: string
  female: boolean
  age: number
  /** The ruler before: "King Oru" ('' none). */
  before: string
  /** "she" / "he", "her" / "him", "her" / "his" for the ruler; the same for anyone. */
  he: string
  him: string
  his: string
  pronouns(female: boolean): { he: string; him: string; his: string }
  /** The house's member born in `born`, by the given name (the one the heirs' cards use); `house`: of another house than the story's (an exile's). */
  kin(born: number, female: boolean, house?: number): string
  /** What everyone calls them at `year`: the crowned name once they are on the throne (as the dashboard and the news say it), else the given name. */
  crowned(born: number, female: boolean): string
  /** A name of the realm's own sort for someone outside the house, always the same for the same salt. */
  stranger(salt: number, female?: boolean): string
  realm(q: number): string
  town(id: number): string
  general(c: number): string
  /** One of several wordings, always the same for the same run and salt: a story's second telling does not read like its first. */
  pick(salt: number, xs: readonly string[]): string
}

export interface OptionWords {
  /** The button: a verb phrase ("Give Tarn the seal"); the news says "you chose to give Tarn the seal". */
  label: string
  /** What likely follows, plainly; the risk word and the odds are added by the card. */
  likely: string
  /** What came of it, after "Because you chose to ... in 812: " (no capital, no full stop). `ok` false: its order
   * failed at once: a Purge (they struck first) or anything paid for (Placate with an empty treasury). Write both. */
  came: (ok: boolean) => string
}

export interface CardWords { title: string; situation: string; options: Record<number, OptionWords> }

export interface StoryDef {
  /** The template's number, and its name for the makers. */
  id: number
  key: string
  /** The DecisionKind of its cards (80-85, by family). */
  kind: number
  /** Built: only ready stories are in play. */
  ready: boolean
  /** 1 (quiet) to 10: the director begins the greatest that could begin this year. */
  drama: number
  /** Years before the same story may begin again for this seat, and the longest it may run. */
  cool: number
  maxYears: number
  /** The trigger: the story's first data and its opening card, or null. */
  begin(v: StoryView): { data: number[]; card: StoryCard } | null
  /** Every later year: the next card, the ending, or null (nothing yet). A card asked for again each year until shown. */
  step(v: StoryView, run: StoryRun): StoryStep
  /** The card's words. `data` is the run's data as it stood at the card. */
  card(w: StoryWords, stage: number, data: readonly number[]): CardWords
  /** How it ended, told on the next card, the dashboard and the reign's summary (End.Faded and End.Swept too). */
  ending(w: StoryWords, outcome: number, run: StoryRun): string
  /** One sentence for the ruler's epitaph in the reign's summary ('' none). */
  epitaph(w: StoryWords, outcome: number, run: StoryRun): string
  /** The player primer's entry, and how the personas should play it (docs; scripts/story-primer.ts). */
  primer: string
  persona: string
}

/** A story not built yet: listed, never in play. `trigger` says what the measurement found (runs/ts0, THRONE_STORIES_SPLIT.md). */
export function unbuilt(id: number, key: string, kind: number, trigger: string): StoryDef {
  return {
    id, key, kind, ready: false, drama: 0, cool: 0, maxYears: 0,
    begin: () => null, step: () => null,
    card: () => ({ title: '', situation: '', options: {} }), ending: () => '', epitaph: () => '', primer: '', persona: trigger,
  }
}
