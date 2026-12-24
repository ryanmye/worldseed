// T7, the outsider minister's rise and fall: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(7, 'minister', DecisionKind.StoryCourt, 'Does not occur: the sim has no ministers (court politics is parked).')
