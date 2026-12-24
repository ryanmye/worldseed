// Lane W1 (war honesty, from AI play-test #4): the words of a war card name who it would be fought against and how strong they
// are; "weak" is said only of a neighbour that is; the first card of seed 1234's Gufal, whose Strike ended the realm in two
// years, is told with its unnamed ally on an old link and not offered under the new throne rules (link version 4).
import { describe, expect, it } from 'vitest'
import { DecisionKind, OrderKind, SeatOptionKey, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { FoeRole, doomed, sideStrength, type Foe } from '../../../sim/history/seat/foes.ts'
import { claimInfo } from '../../../sim/history/seat/levers.ts'
import { WAR_HONESTY_V, seatRulesOf } from '../../../sim/history/presets.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { decisionCardModel } from '../cardModel.ts'
import { decisionSituation, decisionTitle, optionLabel } from '../seatFormat.ts'
import { openingKind, seekAllyLikely, strengthWords, warOptionWords } from './warWords.ts'

const K = SeatOptionKey
/** A History with one decision (realm 0 the seat's, 1 the subject, 2 a friend) and its foes [polity, role, strength, join]. */
function one(kind: number, info: number, options: [number, number, number][], foes: [number, number, number, number][]): History {
  const name = (n: string) => ({ name: n, qualifier: 0, capitals: [0], capitalYears: [0], endedYear: -1 })
  return {
    settlements: [], polities: [name('Us'), name('Them'), name('Friend')],
    seat: { decisions: {
      count: 1, year: [701], kind: [kind], polity: [0], subject: [1], place: [-1], info: [info], optStart: [0, options.length], optKey: options.map((o) => o[0]),
      orderStart: [0, ...options.map((_, i) => options.slice(0, i + 1).filter((o) => o[1] >= 0).length)], orderKind: options.filter((o) => o[1] >= 0).map((o) => o[1]), orderTarget: options.filter((o) => o[1] >= 0).map((o) => o[2]),
      foeStart: [0, foes.length], foePolity: foes.map((f) => f[0]), foeRole: foes.map((f) => f[1]), foeStrength: foes.map((f) => f[2]), foeJoin: foes.map((f) => f[3]),
    } },
  } as unknown as History
}
const STRIKE: [number, number, number][] = [[K.Strike, OrderKind.War, 1], [K.StayOut, -1, -1]]

describe('war honesty (lane W1)', () => {
  it('the target, its overlord or ally, and what they add up to are told on the war option', () => {
    const h = one(DecisionKind.Opening, 1, STRIKE, [[1, FoeRole.Target, 0.33, 1], [2, FoeRole.Overlord, 2.1, 0.6]])
    expect(warOptionWords(h, 0)).toMatch(/^Them is about a third of our strength\. Friend, its overlord, 2\.1× our strength, will likely come to its aid\. Together they would be 2\.4× our strength\. .*end of the realm/)
    expect(warOptionWords(one(DecisionKind.Opening, 1, STRIKE, [[1, FoeRole.Target, 0.33, 1]]), 0)).toMatch(/no friend of theirs/)
    expect(warOptionWords(one(DecisionKind.Opening, 1, STRIKE, []), 0)).toBe('') // (a history without the rows says what it said before)
  })

  it('"weak" only when the neighbour and its friends are weaker than we are', () => {
    const weak = one(DecisionKind.Opening, 1, STRIKE, [[1, FoeRole.Target, 0.4, 1]])
    const friends = one(DecisionKind.Opening, 1, STRIKE, [[1, FoeRole.Target, 0.33, 1], [2, FoeRole.Ally, 0.84, 0.4]])
    const strong = one(DecisionKind.Opening, 1, STRIKE, [[1, FoeRole.Target, 6.3, 1]])
    const claim = one(DecisionKind.Opening, claimInfo(3), STRIKE, [[1, FoeRole.Target, 0.33, 1], [2, FoeRole.Ally, 0.84, 0.4]])
    expect([weak, friends, strong].map((h) => openingKind(h, 0))).toEqual(['weak', 'friends', 'strong'])
    expect(decisionTitle(weak, 0)).toBe('A neighbour is weak: Them')
    expect(decisionTitle(friends, 0)).toBe('A neighbour with strong friends: Them')
    expect(decisionTitle(strong, 0)).toBe('A border left thin: Them')
    expect(decisionTitle(claim, 0)).toBe('A neighbour with strong friends: Them')
    expect(decisionSituation(strong, 0)).toMatch(/6\.3× our strength/)
    expect(decisionSituation(friends, 0)).toMatch(/does not stand alone\. Friend, its ally, weaker than we are, may come/)
    for (const h of [friends, strong]) expect(decisionTitle(h, 0) + decisionSituation(h, 0)).not.toMatch(/\bis weak\b/)
    expect(strengthWords(1)).toBe('about as strong as we are')
  })

  it('War is declared on us tells the enemy’s strength and names the ally to ask', () => {
    const opts: [number, number, number][] = [[K.FightOn, -1, -1], [K.SeekAlly, OrderKind.Ally, 2]]
    const h = one(DecisionKind.WarOnUs, -1, opts, [[1, FoeRole.Target, 1.8, 1], [2, FoeRole.OurAlly, 1, 0.4]])
    expect(decisionSituation(h, 0)).toMatch(/They are 1\.8× our strength\. Friend, about as strong as we are, .*could be asked/)
    expect(optionLabel(h, 0, 1)).toBe('Seek an ally: Friend')
    expect(seekAllyLikely(h, 0, 1)).toMatch(/takes the field beside us, or refuses\. They may well come/)
    expect(seekAllyLikely(one(DecisionKind.WarOnUs, -1, opts, [[1, FoeRole.Target, 1.8, 1], [2, FoeRole.OurAlly, 1, -1]]), 0, 1)).toMatch(/too late/)
  })

  it('a war is doomed by an army that overmatches us at home, whoever brings it, not by a distant one', () => {
    const f = (mass: number, capital: number, shadow: number, join = 1, role: number = FoeRole.Target): Foe => ({ polity: 1, role, strength: mass, mass, capital, shadow, join, known: true })
    expect(doomed([f(0.36, 0.1, 0.1), f(1.5, 1.2, 1.1, 0.4, FoeRole.Ally)])).toBe(true)
    expect(doomed([f(0.36, 0.1, 0.1)])).toBe(false)
    expect(doomed([f(0.36, 0.1, 0.1), f(3, 0, 0.2, 0.6, FoeRole.Ally)])).toBe(false) // (strong, but far)
    expect(doomed([f(0.36, 0, 2)])).toBe(true) // (no border at the capital, but its power stands over it)
    expect(doomed([f(0.36, 0.1, 0.1), f(1.5, 1.2, 1.1, 0.4, FoeRole.OurAlly)])).toBe(false)
    expect(sideStrength([f(0.4, 0, 0), f(1, 0, 0, 0.1, FoeRole.Ally)], (x) => x.mass)).toBeCloseTo(0.4)
  })

  it('the throne rules follow the link version', () => {
    expect(seatRulesOf({ preset: 'off' })).toBe(1)
    expect(seatRulesOf({ preset: 'realistic', presetVersion: 3 })).toBe(3)
    expect(seatRulesOf({ preset: 'dramatic', presetVersion: WAR_HONESTY_V })).toBeGreaterThanOrEqual(WAR_HONESTY_V)
  })

  it('seed 1234 Realistic, Gufal from 700: an older link keeps its first card and says who would come; the new rules do not offer the war', () => {
    const seat = decodeSeat('polity:0:700')!
    const world = generateWorld(1234, { subdivisions: 48 })
    const run = (v: number, years: number, orders?: string) => simulateHistory(world, { ...resolveRun('realistic').historyOptions, presetVersion: v, years, seat, ...(orders ? { orders: decodeOrders(orders) } : {}) })
    const old = run(3, 703, '702:choice:0:0;702:war:0:2')
    const D = old.seat!.decisions
    expect([D.year[0], D.kind[0], D.subject[0]]).toEqual([701, DecisionKind.Opening, 2])
    expect(Array.from(D.optKey.slice(0, D.optStart[1]))).toEqual([K.Strike, K.StayOut, K.OfferMatch])
    expect(old.seat!.lostYear).toBe(703) // (the shared link's history is what it was)
    const m = decisionCardModel(old, 0, 1, 1)
    expect(m.title).toMatch(/^A neighbour with strong friends: East Gufal/)
    expect(m.situation).toMatch(/Slozios, its ally/)
    expect(m.options[0].note).toMatch(/Slozios, its ally, .*Together they would be.*next to our capital.*end of the realm/)
    expect(m.options[0].stakes.risk).toBe('grave')
    const now = run(WAR_HONESTY_V, 706)
    const N = now.seat!.decisions
    // (from 709 Slozios is a third of our strength, and the same war is a fair one: the card may come then)
    expect(N.year[0]).toBe(701)
    for (let d = 0; d < N.count && N.year[d] < 705; d++) expect(N.kind[d]).not.toBe(DecisionKind.Opening)
  }, 900_000)
})
