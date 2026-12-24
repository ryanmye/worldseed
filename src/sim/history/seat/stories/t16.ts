// T16, the uncle on the nephew's throne: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(16, 'nephew', DecisionKind.StoryKin, 'Rare: a kinsman takes the throne over a child, 0.4 / 0.3 a seat.')
