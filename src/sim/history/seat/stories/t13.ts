// T13, the house's curse: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(13, 'curse', DecisionKind.StoryClaim, 'Rare: two violent ends or three short reigns of one house in 50 years, 0.4 / 0.4 a seat.')
