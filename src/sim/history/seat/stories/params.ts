// Throne stories: the numbers the seat's tables need for the stories' own ids (DecisionKind 80-85, SeatOptionKey 40-59), kept
// here so that a story lane never touches seat/params.ts.
import { AmbitionKind, DecisionKind, SeatOptionKey as K } from '../../../../contract.ts'

/** The first link version with throne stories: an older link has none and replays its cards unchanged (presets.ts seatRulesOf). */
export { STORIES_V } from '../../presets.ts'

/** The stories' decision kinds, by family (two a lane). */
export const STORY_KINDS: readonly number[] = [
  DecisionKind.StoryCourt, DecisionKind.StoryCaptain, DecisionKind.StoryKin, DecisionKind.StoryClaim, DecisionKind.StoryCrown, DecisionKind.StoryRealm,
]
export const isStoryKind = (k: number): boolean => k >= 80 && k <= 85

/**
 * Merge r5: the routine matters a story's card may stand in for (seat/watch.ts): a rising already in hand (not a town broken away, info 2), the
 * treasury's needs, unpaid soldiers (not a war just declared, info 1), news of new lands, spies' reports, a match, a crop, an idea, a full
 * treasury (not the masons' second ask, info 16 and up); never what the seat's first ambition is won by. Never a war or a free town, an heir, a
 * crisis, an overlord or a faith.
 */
export function yieldsToStory(kind: number, info: number, ambition: number): boolean {
  switch (kind) {
    case DecisionKind.Revolt: return info !== 2
    case DecisionKind.WarChest: return info !== 1
    case DecisionKind.Credit: case DecisionKind.Intelligence: case DecisionKind.ColdWar: case DecisionKind.Houses: case DecisionKind.Frontier: return true
    case DecisionKind.Match: return ambition !== AmbitionKind.Union
    case DecisionKind.Crop: case DecisionKind.Idea: return ambition !== AmbitionKind.Riches && ambition !== AmbitionKind.Monument
    case DecisionKind.Patronage: return info < 16 && ambition !== AmbitionKind.Monument
  }
  return false
}

/** How divisive a story's matter is (seat/params.ts DIVISIVE): the throne's own affairs, grave ones to leave to others. */
export const STORY_DIVISIVE = 0.7

/** The risk a cautious court sees in each option key of the stories (as OPTION_RISK): left a story's matter, it takes the least. */
export const STORY_RISK: Readonly<Record<number, number>> = {
  [K.StoryEntrust]: 0.3, [K.StoryShare]: 0.2, [K.StoryGuard]: 0.35, [K.StoryTake]: 0.7, [K.StoryWait]: 0.25, [K.StoryBuy]: 0.22,
  [K.StoryBreak]: 0.85, [K.StorySpare]: 0.35, [K.StoryExile]: 0.5, [K.StoryProbe]: 0.4, [K.StoryRaise]: 0.4, [K.StoryWed]: 0.3,
  [K.StoryNameHeir]: 0.45, [K.StoryMarch]: 0.8,
}
