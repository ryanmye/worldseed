// lane v8b (AI play-test #8: the great men gave the crown to another house, and the card said "What your house set out to do is done, and the
// poets are paid"): the year the seat's house lost the throne while the realm lived, who lost it, who has it, and who was passed over.
// DOM-free; from the rulers on record and the heirs the court knew at its last card.
import { ReignEnd } from '../../../contract.ts'
import type { History, Ruler } from '../../../contract.ts'
import { heirsAt } from './heirs.ts'
import { rulerTitle } from './callbacks.ts'

export interface HouseLost { year: number; old: Ruler; now: Ruler; /** The old ruler's heirs as last known, oldest first, by name. */ heirs: { name: string; relation: string }[] }

/** The last time in (from, to] that the throne of realm p went to another house (null: it did not). */
export function houseLost(h: History, p: number, from: number, to: number): HouseLost | null {
  const R = h.rulers ?? []
  let out: HouseLost | null = null
  for (const now of R) {
    const old = now.predecessor >= 0 ? R[now.predecessor] : null
    if (now.polity !== p || now.acceded <= from || now.acceded > to || !old || old.polity !== p || old.dynasty < 0 || now.dynasty < 0 || old.dynasty === now.dynasty) continue
    const D = h.seat?.decisions
    let d = -1
    if (D) for (let e = 0; e < D.count; e++) if (D.polity[e] === p && D.year[e] < now.acceded && D.year[e] >= old.acceded) d = e
    out = { year: now.acceded, old, now, heirs: d >= 0 ? heirsAt(h, d).map((x) => ({ name: x.name, relation: x.relation })) : [] }
  }
  return out
}

const TOOK: Record<number, (n: Ruler) => string> = {
  2: (n) => `the great men chose ${rulerTitle(n)}, of another house`,
  3: (n) => `${rulerTitle(n)}, of another house, seized the throne`,
  4: (n) => `a conqueror set ${rulerTitle(n)} on the throne`,
  5: (n) => `the crown passed by a marriage claim to ${rulerTitle(n)}`,
}
/** "When King Tume died in 1094 the great men chose King Relu, of another house." and who was passed over ('' nobody known). */
export function houseLostWords(x: HouseLost): { how: string; passed: string } {
  const gone = x.old.end === ReignEnd.Natural || x.old.end === ReignEnd.Plague ? 'died' : x.old.end === ReignEnd.Battle ? 'fell' : 'was gone'
  const ns = x.heirs.slice(0, 3).map((y) => y.name), more = x.heirs.length - ns.length
  const names = more > 0 ? `${ns.join(', ')} and ${more} more` : ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`
  return {
    how: `When ${rulerTitle(x.old)} ${gone} in ${x.year}, ${(TOOK[x.now.how] ?? ((n: Ruler) => `${rulerTitle(n)}, of another house, took the throne`))(x.now)}.`,
    passed: names ? `Of the old house’s heirs, ${names} ${x.heirs.length === 1 ? 'was' : 'were'} passed over.` : 'It had no heir left that the court knew of.',
  }
}
