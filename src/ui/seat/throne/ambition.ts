// Throne slice (lane N3): the declared ambition in words (play-test #1: "amb= alone is invisible"). The first ambition of
// seat= (amb=) is the reign's ambition: the HUD shows it with how it stands, the reach screen offers the choice, and with
// Unify first the "neighbour is weak" card comes more often (sim/history/seat/watch.ts coolOf). DOM-free.
import { AmbitionKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'

export const AMBITIONS: readonly { kind: number; label: string; goal: string; hint: string }[] = [
  { kind: AmbitionKind.Endure, label: 'Endure', goal: `Hold the throne ${SEAT.endureYears} years`, hint: 'Keep the house on the throne: placate the lords, name heirs, avoid reckless wars.' },
  { kind: AmbitionKind.Unify, label: 'Unify the land', goal: `Lead the realm to war yourself (Strike, Fight on, Join the war…), take ${SEAT.unifyTaken} towns in wars it declares, and hold your share of the landmass's people (vassals count; at most ${Math.round(SEAT.unifyKeep * 100)} points below where you began) ${SEAT.unifyYears} years running`, hint: 'Strike weak neighbours and hold what you take: placate the towns that rise; the war cards come more often.' },
  { kind: AmbitionKind.Faith, label: 'A faith of the realm', goal: 'A universal faith founded in the realm, or the state faith’s holy city in it', hint: 'Embrace a faith when many of your people follow it.' },
  { kind: AmbitionKind.Riches, label: 'The richest realm', goal: `The richest realm for ${SEAT.richesYears} years running`, hint: 'Take up crops and ideas, keep the peace, keep the treasury sound.' },
  { kind: AmbitionKind.Union, label: 'Two crowns', goal: 'The house holds two thrones at once', hint: 'Arrange matches with neighbouring houses; a marriage claim may bring their crown.' },
  { kind: AmbitionKind.Monument, label: 'A great monument', goal: 'A great work of your doing, begun and finished in your time: one you commissioned when the treasury was full, a victory monument after a war you ordered, a great temple to a faith you embraced, a library or market hall after an idea or crop you sought', hint: 'Commission a great work when the treasury is full (the "A full treasury" card) and keep the peace while it rises: a war halts it, a default or a rising ends it.' },
]

/** The realm the seat held at `year` (-1). */
const heldAt = (h: History, year: number): number => { const S = h.seat!; return S.polityAt[Math.max(0, Math.min(S.polityAt.length - 1, year - S.seat.from))] ?? -1 }

/** Merge r5: how far the ambition has come, where it can be counted ('' where it cannot). */
function progress(h: History, kind: number, year: number): string {
  const S = h.seat!, p = heldAt(h, year)
  if (kind === AmbitionKind.Endure) return `${Math.max(0, year - S.seat.from)} of ${SEAT.endureYears} years held`
  // (as the simulation counts them: sim/history/seat/ambitions.ts; not recorded in links before version 5)
  const n = S.ambitionAt?.[Math.min(S.ambitionAt.length - 1, year - S.seat.from)]
  if (kind === AmbitionKind.Unify && n !== undefined) return n >= SEAT.unifyTaken ? `${n} towns won, and ${SEAT.unifyTaken} were needed; now to hold our share of the land’s people` : `${n} of ${SEAT.unifyTaken} towns won`
  if (kind === AmbitionKind.Riches && n !== undefined) return n > 0 ? `the richest realm for ${n} of ${SEAT.richesYears} years` : 'another realm is richer'
  if (kind === AmbitionKind.Union) {
    const now = (h.rulers ?? []).filter((r) => r.acceded <= year && (r.ended < 0 || r.ended > year)), house = now.find((r) => r.polity === p)?.dynasty ?? -1
    return house < 0 ? '' : `${new Set(now.filter((r) => r.dynasty === house).map((r) => r.polity)).size} of 2 thrones held`
  }
  return ''
}

/** "Ambition: Unify the land: 3 of 8 towns won. Lead the realm…", or "achieved in 812". '' when none declared. */
export function ambitionLine(h: History, year: number): string {
  const { line, more } = ambitionParts(h, year)
  return more ? `${line} ${more}` : line
}
/** Merge r6d: the same in two parts: the short line with its progress, and what the ambition asks (the card shows it on a tap). */
export function ambitionParts(h: History, year: number): { line: string; more: string } {
  const S = h.seat
  const a = S?.seat.ambitions?.[0]
  if (!S || a === undefined) return { line: '', more: '' }
  const A = AMBITIONS.find((x) => x.kind === a)
  if (!A) return { line: '', more: '' }
  const y = S.ambitionYear?.[0] ?? -1
  if (y >= 0 && y <= year) return { line: `Ambition: ${A.label}: achieved in ${y}.`, more: '' }
  const so = progress(h, a, year)
  return { line: `Ambition: ${A.label}: ${so || 'not yet'}.`, more: `${A.goal}. ${A.hint}` }
}
