// lane W1: what came of the wars a persona chose on a card (Strike, Join the war, Avenge it, Call the bluff). AI play-test #4:
// Strike on the first card of seed 1234's Gufal brought in the target's unnamed protector and the seat was lost two years later.
// A struck war is one the seat's realm declared on the option's target the year its order was given. `lost5`: the seat was lost
// within STRIKE_YEARS of the choice; `warned`: the card said so (its text or the option's: "grave"). The evaluator reads the
// History; the bot never does (personas.ts).
import { BondKind, OrderKind, SeatOptionKey, WarOutcome } from '../contract.ts'
import type { History } from '../contract.ts'
import type { CardLog } from './headless.ts'

export const STRIKE_YEARS = 5
export const WAR_KEYS: ReadonlySet<number> = new Set<number>([SeatOptionKey.Strike, SeatOptionKey.JoinWar, SeatOptionKey.Avenge, SeatOptionKey.CallBluff])
export interface StrikeRow { year: number; kind: number; target: number; declared: boolean; result: 'won' | 'lost' | 'drawn' | 'open' | 'none'; lost5: boolean; warned: boolean }
export interface StrikeStats { chosen: number; declared: number; won: number; lost: number; drawn: number; lost5: number; lost5Unwarned: number; list: string[] }

/** War w from the attacker's side. */
export function warResult(h: History, w: number): StrikeRow['result'] {
  const W = h.wars, a = W.attacker[w], b = W.defender[w]
  if (W.endYear[w] < 0) return 'open'
  switch (W.outcome[w]) {
    case WarOutcome.AttackerGains: case WarOutcome.Conquest: return 'won'
    case WarOutcome.Tribute: case WarOutcome.Vassalage: {
      const B = h.bonds
      if (B) for (let i = 0; i < B.count; i++) if (B.a[i] === a && B.b[i] === b && B.kind[i] !== BondKind.Alliance && B.startYear[i] === W.endYear[w]) return 'lost'
      return 'won'
    }
    case WarOutcome.DefenderGains: return 'lost'
  }
  return (h.polities?.[a]?.endedYear ?? -1) === W.endYear[w] ? 'lost' : 'drawn'
}

export function strikeStats(h: History, cards: readonly CardLog[]): { stats: StrikeStats; rows: StrikeRow[] } {
  const D = h.seat!.decisions, W = h.wars, lostYear = h.seat!.lostYear
  const rows: StrikeRow[] = []
  for (const c of cards) {
    const d = c.model.d, o = c.model.options.find((x) => x.option === c.decision.option)
    if (!o || !WAR_KEYS.has(o.key)) continue
    const at = D.optStart[d] + o.option
    let t = -1
    for (let k = D.orderStart[at]; k < D.orderStart[at + 1]; k++) if (D.orderKind[k] === OrderKind.War) t = D.orderTarget[k]
    const y = D.year[d]
    let w = -1
    for (let i = 0; i < W.count && w < 0; i++) if (W.attacker[i] === D.polity[d] && W.defender[i] === t && W.startYear[i] === y + 1) w = i
    rows.push({ year: y, kind: D.kind[d], target: t, declared: w >= 0, result: w >= 0 ? warResult(h, w) : 'none', lost5: lostYear >= 0 && lostYear <= y + STRIKE_YEARS, warned: /ruin|end of the realm/i.test(`${c.model.situation} ${o.note} ${o.stakes.likely}`) })
  }
  const n = (f: (r: StrikeRow) => boolean) => rows.filter(f).length
  return {
    rows,
    stats: {
      chosen: rows.length, declared: n((r) => r.declared), won: n((r) => r.result === 'won'), lost: n((r) => r.result === 'lost'), drawn: n((r) => r.result === 'drawn'),
      lost5: n((r) => r.lost5), lost5Unwarned: n((r) => r.lost5 && !r.warned),
      list: rows.map((r) => `${r.year} on ${h.polities?.[r.target]?.name ?? r.target}: ${r.result}${r.lost5 ? ', SEAT LOST' + (r.warned ? ' (warned)' : ' UNWARNED') : ''}`),
    },
  }
}
