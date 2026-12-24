// T22, the conqueror without a grown heir: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(22, 'conqueror', DecisionKind.StoryKin, 'Ready: a ruler of 40 or more who won four towns or more and has no grown child, 1.7 / 1.4 a seat.')
