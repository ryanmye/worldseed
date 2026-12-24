// Throne stories: every template's file (T1 and T3 are told by ui/story/arcs.ts since lane N3). All are listed from the start, so building a
// story means editing its own file only; the director plays those with `ready` true. stories.test.ts checks that no file is missing.
import type { StoryDef } from './types.ts'
import { story as t02 } from './t02.ts'
import { story as t04 } from './t04.ts'
import { story as t05 } from './t05.ts'
import { story as t06 } from './t06.ts'
import { story as t07 } from './t07.ts'
import { story as t08 } from './t08.ts'
import { story as t09 } from './t09.ts'
import { story as t10 } from './t10.ts'
import { story as t11 } from './t11.ts'
import { story as t12 } from './t12.ts'
import { story as t13 } from './t13.ts'
import { story as t14 } from './t14.ts'
import { story as t15 } from './t15.ts'
import { story as t16 } from './t16.ts'
import { story as t17 } from './t17.ts'
import { story as t18 } from './t18.ts'
import { story as t19 } from './t19.ts'
import { story as t20 } from './t20.ts'
import { story as t21 } from './t21.ts'
import { story as t22 } from './t22.ts'
import { story as t23 } from './t23.ts'
import { story as t24 } from './t24.ts'

export const STORIES: readonly StoryDef[] = [t02, t04, t05, t06, t07, t08, t09, t10, t11, t12, t13, t14, t15, t16, t17, t18, t19, t20, t21, t22, t23, t24]

export const storyOf = (id: number): StoryDef | undefined => STORIES.find((x) => x.id === id)
