// Merge v7 (link version 7): the seat's court starts no war unasked while the throne's word counts.
import { describe, expect, it } from 'vitest'
import { decodeSeat } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { warChooser, warUnasked } from '../../../ui/seat/seatFormat.ts'
import { generateWorld, simulateHistory } from '../../index.ts'
import { BIND } from './bindParams.ts'
import { lordsMarch } from './bind.ts'
import type { HistoryState } from '../state.ts'

describe('a war nobody ordered', () => {
  const state = (now: number, told: number, bind = true): HistoryState => ({ year: 720, seatHeld: 1, defer: { value: [0, ((100 - now) * 5) / 100] }, bind: bind ? { rows: [{ authority: told }, { authority: 10 }], rowYear: [719, 720] } : null }) as unknown as HistoryState
  it('waits for low Authority that a card of an earlier year has shown; other realms and older links do as they did', () => {
    expect(lordsMarch(state(80, 80), 1)).toBe(false)
    expect(lordsMarch(state(40, 80), 1)).toBe(false)
    expect(lordsMarch(state(80, 40), 1)).toBe(false)
    expect(lordsMarch(state(40, 40), 1)).toBe(true)
    expect(lordsMarch(state(80, 80), 2)).toBe(true)
    expect(lordsMarch(state(80, 80, false), 1)).toBe(true)
  })
  it('is the lords’ or an ally’s in every reign, and is told so', () => {
    for (const [seed, preset, seat] of [[3, 'dramatic', 'polity:1:700'], [7702, 'realistic', 'polity:4:900']] as const) {
      const o = resolveRun(preset, { presetVersion: 7 }).historyOptions, from = Number(seat.split(':')[2])
      const h = simulateHistory(generateWorld(seed, { subdivisions: 48 }), { ...o, years: from + 200, seat: decodeSeat(seat)! })
      const W = h.wars, S = h.seat!
      for (let w = 0; w < W.count; w++) {
        const y = W.startYear[w], p = S.polityAt[y - from - 1]
        if (y <= from + 1 || p === undefined || p < 0 || W.attacker[w] !== p || warChooser(h, p, W.defender[w], y) !== 'court') continue
        const why = warUnasked(h, p, W.defender[w], y)
        expect(why !== null, `${seed} ${y}`).toBe(true)
        if (why === 'lords') { let d = S.decisions.count - 1; while (S.decisions.year[d] >= y) d--; expect(S.binds![d].authority).toBeLessThan(BIND.leagueFrom) }
      }
    }
  })
})
