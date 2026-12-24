// T2, the kingmaker who outgrows the king: not built yet (t04.ts is the reference; plans/THRONE_STORIES_SPLIT.md has its lane and order).
import { DecisionKind } from '../../../../contract.ts'
import { unbuilt, type StoryDef } from './types.ts'

export const story: StoryDef = unbuilt(2, 'kingmaker', DecisionKind.StoryCaptain, 'Ready: a contested accession with a famed captain serving, 3.1 a seat in Realistic, 2.3 in Dramatic.')
