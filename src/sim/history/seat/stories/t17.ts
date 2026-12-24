// T17, the invited ally becomes master: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(17, 'guest', DecisionKind.StoryRealm, 'Does not occur: an ally turned lord or foe, 0 / 0.1 a seat.')
