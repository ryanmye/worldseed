// Lane R4 (throne text sweep, play-test #3): each fix on a small synthetic History (no simulation): the masons' ask card, the
// work's odds, the option lines that began with another order's words, the old court's purge, the court's move, the seat lost,
// the flood's toll, Borrow in a war, the treasury's reason, the odds-why direction, walls a town cannot raise, the reign summary
// and the epithet of an unfinished work.
import { describe, expect, it } from 'vitest'
import { DecisionKind, EventType, LandmarkKind, LandmarkRank, OrderKind, OrderStatus, PolityEnd, ReignEnd, SeatEnd, SeatKind, SeatOptionKey, StructureType } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { HUD, HUD_N } from '../../../sim/history/seat/hud.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { choiceWords, crisisPurgeAt, decisionSituation, decisionTitle, describeSeatEvent, optionExpects, optionMeta, seatEndWords } from '../seatFormat.ts'
import { decisionCardModel, deferHint } from '../cardModel.ts'
import { masonsAsk, stakesOf, wallsNoop, workOdds } from './stakes.ts'
import { callbacksAt } from './callbacks.ts'
import { oddsPct, oddsWhy, hudModel } from './hudModel.ts'
import { finishedWorks, reignSummary } from './summary.ts'
import { orderStory } from '../../nudgeFormat.ts'

const K = SeatOptionKey
/** A decision: kind, year, subject, info and its options as [key, [orderKind, actor, target][]]. */
interface Dec { kind: number; year: number; subject?: number; info?: number; place?: number; opts: [number, [number, number, number][]][]; chosen?: number; divisive?: number; hud?: Partial<Record<number, number>> }

/** A small History: towns 0..4 (0 the capital of polity 0, "Frudau"), polity 0 "Tidu" and 1 "Rise", the decisions given. */
function mk(decs: Dec[], extra: Partial<History> = {}): History {
  const towns = ['Frudau', 'Dengi', 'Ongadu', 'Veara', 'Tona']
  const settlements = towns.map((name, i) => ({ id: i, name, foundedYear: 0, abandonedYear: -1, people: 0, outpost: false, cell: i }))
  const n = decs.length
  const optStart = [0], optKey: number[] = [], orderStart = [0], orderKind: number[] = [], orderActor: number[] = [], orderTarget: number[] = []
  for (const d of decs) {
    for (const [key, os] of d.opts) {
      optKey.push(key)
      for (const [k, a, t] of os) { orderKind.push(k); orderActor.push(a); orderTarget.push(t) }
      orderStart.push(orderKind.length)
    }
    optStart.push(optKey.length)
  }
  const hud = new Float32Array(n * HUD_N)
  decs.forEach((d, i) => {
    hud.fill(0, i * HUD_N, (i + 1) * HUD_N)
    hud[i * HUD_N + HUD.Treasury] = 2; hud[i * HUD_N + HUD.Debt] = 0; hud[i * HUD_N + HUD.DeathYear] = 0.02; hud[i * HUD_N + HUD.Contest] = 0.3
    for (const [k, v] of Object.entries(d.hud ?? {})) hud[i * HUD_N + Number(k)] = v as number
  })
  const h = {
    years: 900, snapshotInterval: 10, snapshotCount: 91, settlements, renamings: { count: 0, year: [], settlement: [], name: [], cause: [] },
    population: new Float32Array(91 * towns.length).fill(2000), polity: new Int32Array(91 * towns.length).fill(0),
    polities: [
      { id: 0, name: 'Tidu', qualifier: 0, foundedYear: 300, endedYear: -1, endCause: PolityEnd.Alive, capitals: [0], capitalYears: [300] },
      { id: 1, name: 'Rise', qualifier: 0, foundedYear: 300, endedYear: -1, endCause: PolityEnd.Alive, capitals: [4], capitalYears: [300] },
    ],
    peoples: [{ name: 'Tidi' }], events: [], rulers: [], structures: [],
    wars: { count: 0, attacker: [], defender: [], startYear: [], endYear: [], outcome: [], taken: [] },
    orders: [], orderOutcomes: [],
    seat: {
      seat: { kind: SeatKind.Polity, id: 0, from: 700 }, lostYear: -1, polityAt: new Int32Array(300).fill(0), peopleAt: new Int32Array(300),
      decisions: {
        count: n, kind: decs.map((d) => d.kind), year: decs.map((d) => d.year), subject: decs.map((d) => d.subject ?? 0), polity: decs.map(() => 0),
        place: decs.map((d) => d.place ?? 0), info: decs.map((d) => d.info ?? -1), divisive: decs.map((d) => d.divisive ?? 0.2),
        chosen: decs.map((d) => d.chosen ?? -1), deferred: decs.map(() => 0), courtPick: decs.map(() => 0),
        optStart, optKey, orderStart, orderKind, orderActor, orderTarget, hud,
      },
    },
    ...extra,
  }
  return h as unknown as History
}

const commission = (year: number, town = 1, kind: number = LandmarkKind.GreatTemple): Dec => ({ kind: DecisionKind.Patronage, year, subject: town, info: kind, opts: [[K.Commission, [[OrderKind.Commission, 0, town]]], [K.Retrench, []]], chosen: 0 })
const ask = (year: number, town = 1, kind: number = LandmarkKind.GreatTemple): Dec => ({ kind: DecisionKind.Patronage, year, subject: town, info: 16 + kind, opts: [[K.Commission, [[OrderKind.Commission, 0, town]]], [K.Retrench, []]], chosen: 0 })

describe('lane R4: the masons', () => {
  const h = mk([commission(820), ask(827), ask(833)])
  it('the ask has its own title and its own badge', () => {
    expect(decisionTitle(h, 0)).toBe('A full treasury: Dengi')
    expect(decisionTitle(h, 1)).toBe('The masons ask for more: Dengi')
    expect(optionMeta(h, 0, 0).badge).toBe(`−${SEAT.commissionDown} yrs revenue`)
    expect(optionMeta(h, 1, 0).badge).toBe(`−${SEAT.overrunCost} yr revenue`)
    expect(optionExpects(h, 1, 0)).toBe('') // (not the whole commission sentence again)
  })
  it('counts the asks and the years left, and the asks still to come', () => {
    expect(masonsAsk(h, 1).n).toBe(1)
    expect(masonsAsk(h, 2).n).toBe(2)
    expect(masonsAsk(h, 1).from).toBe(0)
    // (lane R2: SEAT.overrunAsks 3, the asks a quarter of the way apart: 6 years at the first ask, about 24 in all (within
    // 15-35), 18 left; 12 at the second: about 24, 12 left)
    expect(Math.round(masonsAsk(h, 1).left)).toBe(18)
    expect(Math.round(masonsAsk(h, 2).left)).toBe(12)
    expect(stakesOf(h, 0, 0).odds).toMatch(/the masons will ask for more 3 times on the way/)
    expect(stakesOf(h, 1, 0).odds).toMatch(/the masons will ask for more twice on the way/)
    expect(stakesOf(h, 2, 0).odds).toMatch(/the masons may ask once more/)
    expect(stakesOf(h, 2, 0).odds).not.toMatch(/last ask/)
  })
  it('the finish odds say the years left and the yearly risk, and never 100%', () => {
    const r = new Float32Array(HUD_N)
    expect(workOdds(r, LandmarkKind.GreatTemple, 6, 0)).toMatch(/^Odds the work is finished: >99% \(about 6 more years of a 15–35-year work; almost nothing threatens it now/)
    r[HUD.Revolt] = 0.088
    expect(workOdds(r, LandmarkKind.GreatTemple, -1, 2)).toMatch(/^Odds the work is finished: 11% \(15–35 years of work, about 25; a coup, a rising or a default threatens it at 8\.8% a year now/)
    expect(oddsPct(1)).toBe('>99%')
    expect(oddsPct(0.996)).toBe('>99%')
    expect(oddsPct(0.7)).toBe('70%')
    expect(oddsPct(0.001)).toBe('<1%')
  })
})

describe('lane R4: option lines', () => {
  it('Refuse the debts and Garrison the town do not begin with another order’s words', () => {
    const h = mk([
      { kind: DecisionKind.Credit, year: 800, opts: [[K.Borrow, [[OrderKind.Borrow, 0, -1]]], [K.Levy, [[OrderKind.Levy, 0, -1]]], [K.RepudiateDebts, [[OrderKind.Repudiate, 0, 0]]], [K.Retrench, []]] },
      { kind: DecisionKind.Revolt, year: 800, subject: 2, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Fortify, [[OrderKind.Fortify, 0, -1]]], [K.Crush, [[OrderKind.Fortify, 2, -1]]], [K.Ignore, []]] },
    ])
    expect(optionExpects(h, 0, 2)).toBe('')
    expect(decisionCardModel(h, 0, 1, 1).options[2].note).toMatch(/^Every debt gone/)
    expect(decisionCardModel(h, 0, 1, 1).options[2].note).not.toMatch(/alliance/)
    const g = decisionCardModel(h, 1, 1, 1).options.find((o) => o.key === K.Crush)!
    expect(g.note).toMatch(/^Walls and a garrison at /)
    expect(g.note).not.toMatch(/even without danger/)
  })
  it('Borrow in a war is for the war, not "even in peace"; at peace it covers what is lacking', () => {
    const war = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Borrow, [[OrderKind.Borrow, 0, -1]]], [K.Retrench, []]], hud: { [HUD.Wars]: 1 } }])
    expect(optionExpects(war, 0, 0)).toBe('The treasury borrows to pay for the war, if lenders will lend.')
    const peace = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Borrow, [[OrderKind.Borrow, 0, -1]]], [K.Retrench, []]] }])
    expect(optionExpects(peace, 0, 0)).not.toMatch(/even in peace/)
  })
  it('the treasury card names its reason', () => {
    const wars = { count: 1, attacker: [1], defender: [0], startYear: [790], endYear: [-1], outcome: [0], taken: [0] }
    const h = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Retrench, []]], hud: { [HUD.Wars]: 1 } }], { wars } as unknown as Partial<History>)
    expect(decisionSituation(h, 0)).toBe('The treasury of Tidu is short: the war with Rise must be paid for.')
    const debt = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Retrench, []]], hud: { [HUD.Debt]: 2.4, [HUD.Treasury]: -0.2 } }])
    expect(decisionSituation(debt, 0)).toBe('The treasury of Tidu is short: the soldiers’ pay is already behind, and the crown owes 2.4× its yearly revenue.')
    const dflt = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Retrench, []]] }], { events: [{ year: 790, type: EventType.CrownDefault, settlement: 0, other: -1, value: 0 }] } as unknown as Partial<History>)
    expect(decisionSituation(dflt, 0)).toMatch(/defaulted in 790, and lenders are wary/)
    expect(decisionSituation(dflt, 0)).not.toMatch(/ or /)
  })
  it('merge v6: lenders who do not lend are told of two years after the asking, once, not when the order runs out (AI play-test #6)', () => {
    const h = mk([{ kind: DecisionKind.WarChest, year: 958, subject: 1, info: 1, opts: [[K.Borrow, [[OrderKind.Borrow, 0, -1]]], [K.Retrench, []]], chosen: 0 }])
    h.orders = [{ year: 959, kind: OrderKind.Choice, actor: 0, target: 0 }, { year: 959, kind: OrderKind.Borrow, actor: 0 }] as History['orders']
    const told = (status: number, year: number, from: number, to: number) => { h.orderOutcomes = [{ status: OrderStatus.Fulfilled, reason: 0, year: 959, acted: 959, product: -1, place: -1 }, { status, reason: 0, year, acted: -1, product: -1, place: -1 }] as History['orderOutcomes']; return callbacksAt(h, to, from).map((c) => c.text) }
    for (const [status, year] of [[OrderStatus.Active, -1], [OrderStatus.Expired, 969]]) {
      expect(told(status, year, 958, 960)).toEqual([])
      expect(told(status, year, 960, 965)).toHaveLength(1)
      expect(told(status, year, 960, 965)[0]).toMatch(/no one would lend \(961\)\.$/)
      expect(told(status, year, 965, 970)).toEqual([])
    }
    expect(told(OrderStatus.Fulfilled, 960, 958, 965)[0]).toMatch(/the lenders lent \(960\)/)
  })
  it('Move the court says where', () => {
    const h = mk([{ kind: DecisionKind.Disaster, year: 803, subject: 0, opts: [[K.SendRelief, [[OrderKind.Placate, 0, -1]]], [K.MoveCourt, [[OrderKind.Seat, 0, 1]]], [K.Endure, []]], chosen: 1 }])
    expect(optionExpects(h, 0, 1)).toMatch(/to Dengi/)
    expect(stakesOf(h, 0, 1).likely).toMatch(/in Dengi/)
    h.orders = [{ year: 804, kind: OrderKind.Choice, actor: 0, target: 1 }, { year: 804, kind: OrderKind.Seat, actor: 0, target: 1 }] as History['orders']
    h.orderOutcomes = [{ status: OrderStatus.Fulfilled, reason: 0, year: 804, acted: 804, product: -1, place: -1 }, { status: OrderStatus.Fulfilled, reason: 0, year: 812, acted: 812, product: 1, place: 1 }] as History['orderOutcomes']
    expect(callbacksAt(h, 815, 803).map((c) => c.text)).toEqual(['Because you chose to move the court (a disaster) in 803: the court moved to Dengi (812).'])
  })
  it('walls a town cannot raise, or has, are not offered', () => {
    const pop = new Float32Array(91 * 5).fill(2000)
    for (let q = 0; q < 91; q++) pop[q * 5 + 2] = 150 // (Ongadu: under ORDERS.fortifyPop x WALLS.pop)
    const structures = [{ id: 0, type: StructureType.Walls, cell: 0, settlement: 0, builtYear: 500, lostYear: -1 }]
    const h = mk([{ kind: DecisionKind.Revolt, year: 800, subject: 2, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Fortify, [[OrderKind.Fortify, 0, -1]]], [K.Crush, [[OrderKind.Fortify, 2, -1]]], [K.Ignore, []]] }], { population: pop, structures } as unknown as Partial<History>)
    expect(wallsNoop(h, 0, 1)).toBe('its walls are already up')
    expect(wallsNoop(h, 0, 2)).toBe('too small a town')
    const m = decisionCardModel(h, 0, 1, 1)
    expect(m.options.map((o) => o.key)).toEqual([K.Placate, K.Ignore])
    expect(m.options.map((o) => o.option)).toEqual([0, 3]) // (the index sent is the decision's own)
    const big = mk([{ kind: DecisionKind.Revolt, year: 800, subject: 2, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Crush, [[OrderKind.Fortify, 2, -1]]]] }])
    expect(decisionCardModel(big, 0, 1, 1).options.length).toBe(2)
  })
})

describe('lane R4: the purge of the old court', () => {
  const h = mk([{ kind: DecisionKind.Crisis, year: 827, info: 1000 + ReignEnd.Deposed, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Purge, [[OrderKind.Purge, 0, -1]]], [K.Endure, []]], chosen: 1 }])
  h.orders = [{ year: 828, kind: OrderKind.Choice, actor: 0, target: 1 }, { year: 828, kind: OrderKind.Purge, actor: 0, target: -1 }] as History['orders']
  h.orderOutcomes = [{ status: OrderStatus.Fulfilled, reason: 0, year: 828, acted: 828, product: -1, place: -1 }, { status: OrderStatus.Fulfilled, reason: 0, year: 840, acted: 828, product: -1, place: 0 }] as History['orderOutcomes']
  it('callbacks, chronicle and order story speak of the old house, not the general', () => {
    expect(crisisPurgeAt(h, 0, 828)).toBe(true)
    const cb = callbacksAt(h, 842, 827).map((c) => c.text).join(' ')
    expect(cb).toMatch(/the old house’s friends at court were broken/)
    expect(cb).not.toMatch(/general/)
    expect(describeSeatEvent(h, { year: 828, type: EventType.GeneralPurged, settlement: 0, other: -1, value: 0, extra: 0 })).toBe('The ruler of Tidu breaks the old house’s friends at court')
    expect(orderStory(h, 1)).toMatch(/^Tidu, ordered to purge the old court, breaks the old house’s friends at court in 840/)
    expect(choiceWords(h, 0, 1, false)).toMatch(/old house’s friends/)
  })
})

describe('lane R4: the seat lost, the flood, the odds', () => {
  it('a realm that submitted is not "conquered"', () => {
    const h = mk([])
    ;(h.polities[0] as { endCause: number }).endCause = PolityEnd.Absorbed
    h.seat!.lostYear = 850
    h.events.push({ year: 850, type: EventType.SeatLost, settlement: 0, other: 4, value: 0, extra: SeatEnd.Conquered })
    h.polity!.fill(1, 85 * 5)
    expect(seatEndWords(h, SeatEnd.Conquered)).toBe('the realm submitted to Rise and was absorbed')
    ;(h.polities[0] as { endCause: number }).endCause = PolityEnd.Conquered
    expect(seatEndWords(h, SeatEnd.Conquered)).toBe('the realm was conquered by Rise')
  })
  it('a killer flood is not "Routine business"', () => {
    const disasters = { count: 1, kind: [3], year: [781], deaths: [3400], struck: [4] }
    const h = mk([{ kind: DecisionKind.Disaster, year: 781, subject: 0, opts: [[K.SendRelief, [[OrderKind.Placate, 0, -1]]], [K.Endure, []]] }], { disasters } as unknown as Partial<History>)
    expect(deferHint(h, 0)).toBe('A calamity (some 3,400 dead, 4 towns struck): leave it, and the survivors will thank those who acted, not you.') // (lane W4)
    const credit = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Retrench, []]] }])
    expect(deferHint(credit, 0)).toMatch(/^Routine business/)
  })
  it('the odds-why credits a part that moved the odds the way they went', () => {
    const was = new Float32Array(HUD_N), now = new Float32Array(HUD_N)
    was[HUD.Overthrow] = 0.03; now[HUD.Overthrow] = 0.005 // (a big fall in the overthrow hazard)
    was[HUD.DeathYear] = now[HUD.DeathYear] = 0.02
    now[HUD.Crisis] = 1 // (a crisis opened: it lowers the odds)
    const t = oddsWhy(now, was, 30)
    // (lane W2: the crisis is named as what the rise came in spite of, never as its reason)
    expect(t).toMatch(/^Why the odds rose \(\d+% → \d+%\), in spite of the crisis at court: mostly a lower overthrow hazard\.$/)
    // (a child king: the succession less near, not "the chance of a contested succession")
    const old = new Float32Array(HUD_N), kid = new Float32Array(HUD_N)
    old[HUD.Contest] = 0.5; old[HUD.DeathYear] = 0.06; kid[HUD.Contest] = 0.5; kid[HUD.DeathYear] = 0.005
    expect(oddsWhy(kid, old, 12)).toMatch(/^Why the odds rose \(\d+% → \d+%\): mostly a contested succession less near \(the ruler is 12, with years ahead\)\.$/)
    // (lane Y4: crowned since: the feared succession is over, and the line says why a child's realm reads better)
    expect(oddsWhy(kid, old, 12, { crowned: true })).toMatch(/^Why the odds rose \(\d+% → \d+%\), in spite of a child on the throne: mostly the succession we feared is behind us, and at 12 the new ruler may reign for decades, so the next is far off\. Realms under a child have kept 50 quiet years as often as others\.$/)
  })
  it('no arrow when the two values read the same', () => {
    const h = mk([{ kind: DecisionKind.Credit, year: 800, opts: [[K.Retrench, []]], hud: { [HUD.Contest]: 0.3, [HUD.DeathYear]: 0.0365 } }, { kind: DecisionKind.Credit, year: 805, opts: [[K.Retrench, []]], hud: { [HUD.Contest]: 0.3, [HUD.DeathYear]: 0.0372 } }])
    const m = hudModel(h, 1, 805)!
    expect(m.hazards.find((x) => x.key === 'succession')!.change).toBe('')
  })
})

describe('lane R4: the reign summary', () => {
  it('lists every decision and an outcome for Stay out and for an order still in hand', () => {
    const decs: Dec[] = []
    for (let i = 0; i < 7; i++) decs.push({ kind: DecisionKind.Credit, year: 1101 + i, opts: [[K.Retrench, []]], chosen: 0 })
    decs.push({ kind: DecisionKind.AllyCalls, year: 1110, subject: 1, opts: [[K.JoinWar, [[OrderKind.War, 0, 1]]], [K.StayOut, []]], chosen: 1 })
    decs.push({ kind: DecisionKind.AllianceSought, year: 1120, subject: 1, opts: [[K.SeekAlly, [[OrderKind.Ally, 0, 1]]], [K.Decline, []]], chosen: 0 })
    const h = mk(decs)
    h.orders = [{ year: 1121, kind: OrderKind.Choice, actor: 0, target: 8 * 8 }, { year: 1121, kind: OrderKind.Ally, actor: 0, target: 1 }] as History['orders']
    h.orderOutcomes = [{ status: OrderStatus.Fulfilled, reason: 0, year: 1121, acted: 1121, product: -1, place: -1 }, { status: OrderStatus.Active, reason: 0, year: -1, acted: -1, product: -1, place: -1 }] as History['orderOutcomes']
    const r = { id: 0, polity: 0, name: 'Tulzele', regnal: 3, female: false, born: 1060, acceded: 1100, ended: 1124, end: ReignEnd.Natural, how: 1, dynasty: -1, predecessor: -1, parent: -1 }
    h.rulers = [r] as unknown as History['rulers']
    const s = reignSummary(h, r as unknown as NonNullable<History['rulers']>[number], 1124)
    const text = s.lines.join(' ')
    expect(text).not.toMatch(/more\)/)
    // (lane Y4: the same choice with the same outcome is one row of its years, and nothing is said twice)
    expect(text).toMatch(/1101, 1102, 1103, 1104, 1105, 1106, 1107: Retrench/)
    expect(s.rows.flatMap((x) => x.years).length).toBe(9)
    expect(text).toMatch(/1110: Stay out \(Rise\): our ally fought its war without us\./)
    expect(text).toMatch(/1120: Seek an ally: Rise: still in hand when the reign ended\./)
  })
  it('no work epithet for a work not finished in the reign', () => {
    const r = { id: 0, polity: 0, name: 'Raisir', regnal: 4, female: false, born: 650, acceded: 690, ended: 711, end: ReignEnd.Natural, how: 1, dynasty: -1, predecessor: -1, parent: -1, traits: 0 }
    const L = { count: 1, kind: [LandmarkKind.MarketHall], rank: [LandmarkRank.Great], ruler: [0], begunYear: [706], completedYear: [720], name: ['the Lairaisir Market'] }
    const h = mk([], { landmarks: L } as unknown as Partial<History>)
    h.rulers = [r] as unknown as History['rulers']
    const R = r as unknown as NonNullable<History['rulers']>[number]
    expect(finishedWorks(h, R, 760)).toEqual([])
    expect(finishedWorks(h, { ...R, ended: 725 }, 760)).toEqual([LandmarkKind.MarketHall])
    expect(finishedWorks(h, { ...R, ended: -1 }, 715)).toEqual([])
  })
})

describe('lane R4: the richest realm, years running', () => {
  it('is met after richesYears years of the seat, not in the year before (the seat’s own year is not counted)', async () => {
    const { seatAmbitions } = await import('../../../sim/history/seat/ambitions.ts')
    const { AmbitionKind } = await import('../../../contract.ts')
    const from = 700
    const s = { year: from, events: [] as { year: number; type: number; value: number; extra?: number }[], orders: null, living: [0, 1], wealth: [10, 1], pol: { pcap: 2, alive: [0, 1], polity: new Int32Array([0, 1]), pCapital: new Int32Array([0, 1]) } }
    const st = { opts: { ambitions: [AmbitionKind.Riches], from }, polity: 0, ambitionYear: new Int16Array([-1]), ambitionRun: new Int32Array([0]), ambSeen: 0, warChoice: false, townsTaken: 0, house: -1 }
    let met = -1
    for (let y = from; y <= from + SEAT.richesYears + 1 && met < 0; y++) {
      s.year = y
      seatAmbitions(s as never, st as never)
      if (st.ambitionYear[0] >= 0) met = st.ambitionYear[0]
    }
    expect(met).toBe(from + SEAT.richesYears)
    expect(s.events[0].extra).toBe(SEAT.richesYears)
  })
})

describe('lane R4: option lines wrap', () => {
  it('the card’s line of consequence is not clamped with an ellipsis', async () => {
    const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync(p: URL, e: string): string } // (no Node types in tsconfig; ?raw css is empty under vitest)
    const css = fs.readFileSync(new URL('../seat.css', import.meta.url), 'utf8')
    const rule = css.match(/\.seat-opt-note \{[^}]*\}/)![0]
    expect(rule).not.toMatch(/line-clamp|ellipsis|overflow: hidden/)
    expect(css.match(/\.seat-opt \{[^}]*\}/)![0]).not.toMatch(/aspect-ratio/)
  })
})
