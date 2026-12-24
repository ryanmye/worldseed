// merge v6: link version 6 brings the ambition and the rival (lane Y2), the weighed choices (lane Y3) and the shadow network (lane sn0) at once:
// a throne gets none of the network's cards, a network none of a throne's.
import { describe, expect, it } from 'vitest'
import { DecisionKind, SeatKind } from '../../../contract.ts'
import { pickNetworkSeat, pickSeat, runBot } from '../../../bots/headless.ts'
import { personaOf } from '../../../bots/personas.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { goalNow } from '../../../ui/seat/throne/ambition.ts'
import { rivalNow } from '../../../ui/seat/throne/rival.ts'
import { isNetKind } from '../network/params.ts'
import { isStoryKind } from './stories/params.ts'

const opts = resolveRun('realistic', { presetVersion: 6 }).historyOptions

describe('a throne and a shadow network keep to their own cards', () => {
  it('a network: only its own', async () => {
    const seat = pickNetworkSeat(42, 700, opts)
    expect(seat.kind).toBe(SeatKind.Network)
    const h = (await runBot({ seed: 42, seat, persona: personaOf('greedy:1').persona, span: 120, historyOptions: opts })).history, S = h.seat!
    expect(S.decisions.count).toBeGreaterThan(10)
    for (let d = 0; d < S.decisions.count; d++) expect(isNetKind(S.decisions.kind[d]), `kind ${S.decisions.kind[d]}`).toBe(true)
    expect([S.goals, S.rivals, S.stories]).toEqual([undefined, undefined, undefined])
    expect([goalNow(h, h.years), rivalNow(h, h.years)]).toEqual([null, null])
    const m = decisionCardModel(h, 0, 1, 1)
    expect(m.network).toBeDefined()
    expect([m.goal, m.rival, m.ambitionShort]).toEqual([null, '', ''])
  }, 900000)
  it('a throne: none of the network\'s', async () => {
    const h = (await runBot({ seed: 42, seat: pickSeat(42, 700, opts), persona: personaOf('greedy:1').persona, span: 120, historyOptions: opts })).history, S = h.seat!, kinds = Array.from(S.decisions.kind.slice(0, S.decisions.count))
    expect(kinds.some(isNetKind)).toBe(false)
    expect(S.network).toBeUndefined()
    expect(kinds).toContain(DecisionKind.Ambition)
    expect(kinds).toContain(DecisionKind.Rival)
    expect(kinds.some(isStoryKind)).toBe(true)
    for (let d = 0; d < S.decisions.count; d++) { const m = decisionCardModel(h, d, 1, 1); expect(m.network).toBeUndefined(); expect(m.short ?? []).toEqual([]) }
  }, 900000)
})
