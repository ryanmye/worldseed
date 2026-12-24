// T5, the hidden heir returns: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(5, 'exile', DecisionKind.StoryClaim, 'Needs a hook: a house driven out with heirs alive, 0.3 / 0.5 a seat; the sim forgets the heirs (rulers/system.ts newHouseAccede), so nothing can bring one back.')
