// T18, the royal selection: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(18, 'election', DecisionKind.StoryCrown, 'Ready where the crown is elective: 6.2 / 10 a seat, all of it in seeds 42 and 1234; none in 1 and 61343.')
