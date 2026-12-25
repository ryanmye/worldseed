// lane W3 (AI play-test #4: "888: the war with Kiwuna ends badly for us", and nothing else): how a war ended, told whole, on a
// small synthetic History (no simulation); then the play-test's own fall of Gufal (seed 1234), simulated.
import { describe, expect, it } from 'vitest'
import { BondKind, CommanderFate, DecisionKind, EventType, OrderKind, OrderStatus, PolityEnd, ReignEnd, SeatKind, SeatOptionKey, WarOutcome, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { decisionSituation, decisionTitle, optionLabel } from '../seatFormat.ts'
import { decisionCardModel } from '../cardModel.ts'
import { realmNews } from './callbacks.ts'
import { reignSummary } from './summary.ts'
import { warEnds, warReport, warsEnded } from './warEnd.ts'

const K = SeatOptionKey
interface W { att: number; def: number; from: number; to: number; outcome: number; dead?: number; falls?: [number, number][] }
interface D { kind: number; year: number; subject: number; info?: number; opts: [number, [number, number, number][]][]; chosen: number }
/** Towns 0-2 (0 the capital) are Tidu's (polity 0), 3-5 (3 the capital) Kiwuna's (polity 1), at every snapshot. */
function mk(wars: W[], decs: D[] = [], extra: Partial<History> = {}): History {
  const names = ['Frudau', 'Dengi', 'Laiku', 'Kiwu', 'Veara', 'Tona'], N = names.length, S = 101
  const optStart = [0], optKey: number[] = [], orderStart = [0], orderKind: number[] = [], orderActor: number[] = [], orderTarget: number[] = []
  const orders: unknown[] = [], outcomes: unknown[] = []
  decs.forEach((d, i) => {
    for (const [key, os] of d.opts) {
      optKey.push(key)
      for (const [k, a, t] of os) { orderKind.push(k); orderActor.push(a); orderTarget.push(t) }
      orderStart.push(orderKind.length)
    }
    optStart.push(optKey.length)
    orders.push({ year: d.year + 1, kind: OrderKind.Choice, actor: 0, target: i * 8 + d.chosen })
    outcomes.push({ status: OrderStatus.Fulfilled, year: d.year + 1, acted: d.year + 1, product: -1, reason: 0 })
    for (const [k, a, t] of d.opts[d.chosen][1]) { orders.push({ year: d.year + 1, kind: k, actor: a, target: t }); outcomes.push({ status: OrderStatus.Fulfilled, year: d.year + 1, acted: d.year + 1, product: -1, reason: 0 }) }
  })
  const polity = new Int16Array(S * N)
  for (let s = 0; s < S; s++) for (let i = 0; i < N; i++) polity[s * N + i] = i < 3 ? 0 : 1
  const realm = (id: number, name: string, c: number) => ({ id, name, qualifier: 0, foundedYear: 300, endedYear: -1, endCause: PolityEnd.Alive, capitals: [c], capitalYears: [300] })
  return {
    years: 900, snapshotInterval: 10, snapshotCount: S, settlements: names.map((name, i) => ({ id: i, name, foundedYear: 0, abandonedYear: -1, people: 0, outpost: false, cell: i })),
    renamings: { count: 0, year: [], settlement: [], name: [], cause: [] }, population: new Float32Array(S * N).fill(2000), polity,
    polities: [realm(0, 'Tidu', 0), realm(1, 'Kiwuna', 3)], peoples: [{ name: 'Tidi' }], rulers: [], structures: [],
    events: wars.flatMap((w, i) => (w.falls ?? []).map(([t, y]) => ({ year: y, type: EventType.Conquered, settlement: t, other: -1, value: i }))).sort((a, b) => a.year - b.year),
    wars: { count: wars.length, kind: wars.map(() => 0), attacker: wars.map((w) => w.att), defender: wars.map((w) => w.def), startYear: wars.map((w) => w.from), endYear: wars.map((w) => w.to), outcome: wars.map((w) => w.outcome), taken: wars.map((w) => w.falls?.length ?? 0), dead: wars.map((w) => w.dead ?? 0) },
    orders, orderOutcomes: outcomes,
    seat: { seat: { kind: SeatKind.Polity, id: 0, from: 700 }, lostYear: -1, polityAt: new Int32Array(300), peopleAt: new Int32Array(300), decisions: {
      count: decs.length, kind: decs.map((d) => d.kind), year: decs.map((d) => d.year), subject: decs.map((d) => d.subject), polity: decs.map(() => 0), place: decs.map(() => 0), info: decs.map((d) => d.info ?? -1),
      divisive: decs.map(() => 0.2), chosen: decs.map((d) => d.chosen), deferred: decs.map(() => 0), courtPick: decs.map(() => 0), optStart, optKey, orderStart, orderKind, orderActor, orderTarget,
    } },
    ...extra,
  } as unknown as History
}
const strike: D = { kind: DecisionKind.Opening, year: 880, subject: 1, info: 1, opts: [[K.Strike, [[OrderKind.War, 0, 1]]], [K.StayOut, []]], chosen: 0 }

describe('how a war ended (lane W3)', () => {
  it('a war the player struck and lost: the towns by name, the dead, and the choice behind it', () => {
    const h = mk([{ att: 0, def: 1, from: 881, to: 888, outcome: WarOutcome.DefenderGains, dead: 1240, falls: [[1, 884], [2, 886]] }], [strike])
    const r = warReport(h, 0, 0)!
    expect(r.title).toBe('The war with Kiwuna is lost (881–888, 7 years)')
    expect(r.text).toBe('Dengi and Laiku are lost to them. Some 1,200 died, soldiers and townsfolk of both sides. It began when you chose to strike in 880.')
    expect(r.d).toBe(0)
    // (and from the other side it is won)
    expect(warReport(h, 1, 0)!.title).toMatch(/^The war with Tidu is won/)
    expect(warReport(h, 1, 0)!.gained.sort()).toEqual([1, 2])
    // the feed tells the same
    const news = realmNews(h, 0, 880, 890).filter((x) => x.kind === 'war').map((x) => x.text)
    expect(news.some((t) => t.startsWith('888: The war with Kiwuna is lost') && t.includes('Dengi and Laiku'))).toBe(true)
    expect(news.join(' ')).not.toMatch(/ends badly/)
  })
  it('towns taken and won back, a town for a town, and nothing won', () => {
    const back = warReport(mk([{ att: 1, def: 0, from: 850, to: 853, outcome: WarOutcome.WhitePeace, falls: [[1, 851], [1, 852]] }]), 0, 0)!
    expect(back.result).toBe('drawn')
    expect(back.back).toEqual([1])
    expect(back.text).toMatch(/^Dengi fell and was won back\. No town changed hands for good\./)
    const even = warReport(mk([{ att: 1, def: 0, from: 850, to: 853, outcome: WarOutcome.WhitePeace, falls: [[1, 851], [4, 852]] }]), 0, 0)!
    expect(even.title).toMatch(/ends even/)
    expect(even.text).toMatch(/Dengi is lost to them\. Veara is ours now\. 2,000 people went with the town lost, 2,000 came with the town gained\./)
    expect(warReport(mk([{ att: 1, def: 0, from: 850, to: -1, outcome: WarOutcome.Ongoing }]), 0, 0)).toBeNull()
  })
  it('lane Y4: more towns lost than gained is not a war won, whatever the peace says, and a mixed end says so', () => {
    const T = WarOutcome.AttackerGains
    const bad = warReport(mk([{ att: 0, def: 1, from: 850, to: 853, outcome: T, falls: [[1, 851], [2, 851], [4, 852]] }]), 0, 0)!
    expect(bad.result).toBe('lost')
    expect(bad.title).toBe('The war with Kiwuna costs us more than it won: 2 towns lost, 1 gained (850–853, 3 years)')
    expect(warReport(mk([{ att: 0, def: 1, from: 850, to: 853, outcome: T, falls: [[1, 851], [2, 851], [4, 852]] }]), 1, 0)!.title).toMatch(/is won at a price: 1 town lost, 2 gained/)
    // (one great city for two villages: neither)
    const h = mk([{ att: 0, def: 1, from: 850, to: 853, outcome: T, falls: [[1, 851], [2, 851], [4, 852]] }])
    for (let s = 0; s < h.snapshotCount; s++) h.population[s * h.settlements.length + 4] = 9000
    expect(warReport(h, 0, 0)!).toMatchObject({ result: 'drawn', title: 'The war with Kiwuna ends neither won nor lost: 2 towns lost, 1 gained (850–853, 3 years)' })
    // nothing changed: the recorded gain is no victory
    expect(warReport(mk([{ att: 0, def: 1, from: 850, to: 853, outcome: T }]), 0, 0)!.title).toMatch(/ends with nothing won/)
  })
  it('the terms: a vassal or a tributary, whichever side attacked', () => {
    const bond = (a: number, b: number, kind: number) => ({ bonds: { count: 1, kind: [kind], a: [a], b: [b], startYear: [860], endYear: [-1], end: [0] } }) as unknown as Partial<History>
    const war = [{ att: 0, def: 1, from: 855, to: 860, outcome: WarOutcome.Vassalage }]
    const bowed = warReport(mk(war, [], bond(0, 1, BondKind.Vassal)), 0, 0)!
    expect(bowed.result).toBe('lost') // (we attacked, and it is we who bowed)
    expect(bowed.text).toMatch(/By its terms we are Kiwuna’s vassal\./)
    const paid = warReport(mk(war, [], bond(1, 0, BondKind.Tribute)), 0, 0)!
    expect(paid.result).toBe('won')
    expect(paid.text).toMatch(/Kiwuna pays us tribute/)
  })
  it('who led, who fell; the capital', () => {
    const battles = { count: 3, war: [0, 0, 0], attacker: [0, 1, 1], defender: [1, 0, 0], cmdA: [0, 1, 1], cmdD: [1, 0, 0], winner: [0, 0, 0], target: [4, 1, 0] }
    const commanders = { count: 2, polity: [0, 1], reign: [-1, -1], name: ['Tol', 'Aru'], fame: [1, 2], fate: [CommanderFate.Slain, CommanderFate.Serving], fateYear: [886, -1], fateBattle: [2, -1] }
    const rulers = [{ id: 0, polity: 0, name: 'Emuga', regnal: 1, female: true, born: 850, acceded: 870, ended: 886, end: ReignEnd.Sack, dynasty: 0, how: 1, predecessor: -1 }]
    const h = mk([{ att: 1, def: 0, from: 884, to: 887, outcome: WarOutcome.AttackerGains, falls: [[0, 886]] }], [], { battles, commanders, rulers } as unknown as Partial<History>)
    const r = warReport(h, 0, 0)!
    expect(r.text).toMatch(/Frudau, our capital, fell in 886\./)
    expect(r.text).toMatch(/Tol led our army: we won 1 of 3 battles\./)
    expect(r.text).toMatch(/Queen Emuga was killed when the capital fell \(886\)\./)
    expect(r.text).toMatch(/Tol was killed at Frudau \(886\)\./)
  })
  it('a war after Defy, after Stay out, and one the player fought on', () => {
    const war = [{ att: 1, def: 0, from: 885, to: 888, outcome: WarOutcome.AttackerGains, falls: [[1, 886]] as [number, number][] }]
    const defy: D = { kind: DecisionKind.Overlord, year: 883, subject: 1, opts: [[K.Pay, []], [K.Defy, [[OrderKind.Defy, 0, 1]]]], chosen: 1 }
    const fight: D = { kind: DecisionKind.WarOnUs, year: 885, subject: 1, opts: [[K.FightOn, []], [K.SuePeace, [[OrderKind.Peace, 0, 1]]]], chosen: 0 }
    expect(warReport(mk(war, [defy, fight]), 0, 0)!.text).toMatch(/It came after you chose to defy in 883\.$/)
    expect(warReport(mk(war, [{ ...strike, chosen: 1 }, fight]), 0, 0)!.text).toMatch(/When it was fought, you chose to fight on in 885\.$/)
    expect(warReport(mk(war, [{ ...strike, chosen: 1 }]), 0, 0)!.text).toMatch(/Before it, you chose to stay out in 880\.$/)
  })
  it('a protector that came in for the realm the player struck: the strike is named', () => {
    const hit: D = { ...strike, subject: 2, opts: [[K.Strike, [[OrderKind.War, 0, 2]]], [K.StayOut, []]] }
    const fight: D = { kind: DecisionKind.WarOnUs, year: 881, subject: 1, opts: [[K.FightOn, []], [K.SuePeace, [[OrderKind.Peace, 0, 1]]]], chosen: 0 }
    const wars = [{ att: 0, def: 2, from: 881, to: 883, outcome: WarOutcome.WhitePeace }, { att: 1, def: 0, from: 881, to: 883, outcome: WarOutcome.AttackerGains, falls: [[1, 882]] as [number, number][] }]
    const h = mk(wars, [hit, fight], { bonds: { count: 1, kind: [BondKind.Vassal], a: [2], b: [1], startYear: [850], endYear: [-1], end: [0] } } as unknown as Partial<History>)
    h.polities.push({ ...h.polities[1], id: 2, name: 'Vosk' })
    const r = warReport(h, 0, 1)!
    expect(r.text).toMatch(/Kiwuna came in for Vosk, after you chose to strike \(Vosk\) in 880\.$/)
    expect(r.d).toBe(0)
  })
  it('on the next card, once, and not in its news too; at most two told whole', () => {
    const later: D = { kind: DecisionKind.Crisis, year: 889, subject: 0, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Endure, []]], chosen: 1 }
    const h = mk([{ att: 0, def: 1, from: 881, to: 888, outcome: WarOutcome.DefenderGains, falls: [[1, 884]] }], [strike, later])
    const m = decisionCardModel(h, 1, 1, 1)
    expect(m.warEnds.map((x) => [x.year, x.result, x.d])).toEqual([[888, 'lost', 0]])
    expect(m.news.some((t) => /is lost/.test(t))).toBe(false)
    expect(decisionCardModel(h, 1, 2, 2).warEnds).toEqual([])
    const many = mk([0, 1, 2].map((i) => ({ att: 1, def: 0, from: 850 + i, to: 860 + i, outcome: WarOutcome.WhitePeace, dead: 100 * (i + 1) })))
    const e = warEnds(many, 0, 855, 865)
    expect(e.full.map((x) => x.war)).toEqual([1, 2])
    expect(e.rest).toEqual(['860: the war with Kiwuna (850–860), nothing won.'])
    expect(warsEnded(many, 0, 860, 865).length).toBe(2)
  })
  it('the reign’s summary names its wars', () => {
    const r = { id: 0, polity: 0, name: 'Emuga', regnal: 1, female: true, born: 850, acceded: 870, ended: 895, end: ReignEnd.Natural, dynasty: 0, how: 1, predecessor: -1 }
    const h = mk([{ att: 0, def: 1, from: 881, to: 888, outcome: WarOutcome.DefenderGains, falls: [[1, 884]] }], [strike], { rulers: [r] } as unknown as Partial<History>)
    expect(reignSummary(h, r as unknown as NonNullable<History['rulers']>[number], 900).lines.join(' ')).toMatch(/888: The war with Kiwuna \(881–888\), lost: Dengi lost\. You chose to strike \(Kiwuna\) in 880\./)
  })
  it('"A common enemy" names the rival, and the friend on the button (a rival our court does not know stays unnamed, and is never the friend)', () => {
    const d = (info: number): D => ({ kind: DecisionKind.AllianceSought, year: 800, subject: 1, info, opts: [[K.SeekAlly, [[OrderKind.Ally, 0, 1]]], [K.Decline, []]], chosen: 0 })
    const h = mk([], [d(2)])
    h.polities.push({ ...h.polities[1], id: 2, name: 'Rise' })
    expect(decisionTitle(h, 0)).toBe('A common enemy: Rise')
    expect(decisionSituation(h, 0)).toMatch(/^Rise, a rival at least our size, threatens Tidu, and Kiwuna too\./)
    expect(optionLabel(h, 0, 0)).toBe('Seek an alliance with Kiwuna')
    const old = mk([], [d(-1)])
    expect(decisionTitle(old, 0)).toBe('A common enemy')
    expect(optionLabel(old, 0, 0)).toBe('Seek an ally: Kiwuna')
  })
  it('seed 1234, Gufal strikes on its first card and is taken whole (play-test #4): the war that ended it is told', () => {
    const seat = decodeSeat('polity:0:700')!
    const h = simulateHistory(generateWorld(1234, { subdivisions: 48 }), { ...resolveRun('realistic').historyOptions, years: 710, seat, orders: decodeOrders('702:choice:0:0;702:war:0:1') })
    const ends = warsEnded(h, 0, 700, h.years)
    if (h.seat!.lostYear >= 0) {
      const last = ends.filter((r) => r.year === h.seat!.lostYear && r.result === 'lost')
      expect(last.length).toBeGreaterThan(0)
      expect(last[0].text).toMatch(/our capital, fell in \d+\. The realm did not outlive it\./)
    }
    for (const r of ends) expect(r.lost.length + r.gained.length + 2 * r.back.length).toBeLessThanOrEqual(h.wars.taken[r.war])
  }, 900_000)
})
