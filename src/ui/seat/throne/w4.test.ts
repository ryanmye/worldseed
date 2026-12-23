// Lane W4 (text sweep, AI play-test #4): one test for each class of bug, on small synthetic Histories: a sum said twice, a usurper's
// kin and whose friends a purge breaks, who chose a war, a town spelled two ways in one line, repeated card text, a calamity's
// hint, and the chronicle's commonest lines. (scripts/text-sweep.ts scans whole worlds for the same classes.)
import { describe, expect, it } from 'vitest'
import { AccessionHow, DEFER_OPTIONS, DecisionKind, EventType, LandmarkKind, OrderKind, OrderStatus, PolityEnd, ReignEnd, SeatKind, SeatOptionKey, VarietyKind } from '../../../contract.ts'
import type { History, HistoryEvent } from '../../../contract.ts'
import { HUD, HUD_N } from '../../../sim/history/seat/hud.ts'
import { SEIZED } from '../../../sim/history/seat/hiddenDrama.ts'
import { choiceWords, decisionSituation, decisionTitle, describeSeatEvent, optionExpects, optionMeta } from '../seatFormat.ts'
import { deferHint } from '../cardModel.ts'
import { syllables } from './heirs.ts'
import { callbacksAt, realmNews } from './callbacks.ts'
import { describePeoplesBurst } from '../../format.ts'
import { describeRevolts } from '../../polityFormat.ts'
import { goodsOf, depositSaid, traditionSaid, type GoodsData } from '../../goodsData.ts'
import { describeGoodsEvent } from '../../goodsFormat.ts'
import { withEventNames } from '../../renamingData.ts'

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


const masonsAsk = (treasury: number) => mk([{ kind: DecisionKind.Patronage, year: 827, subject: 1, info: 16 + LandmarkKind.GreatTemple, opts: [[K.Commission, [[OrderKind.Commission, 0, 1]]], [K.Retrench, []]], hud: { [HUD.Treasury]: treasury } }])

describe('lane W4: one sum, said alike', () => {
  it('the masons’ badge is the sum the text asks (0.3 of a rich treasury, else 0.75 of a year)', () => {
    const rich = masonsAsk(5)
    expect(decisionSituation(rich, 0)).toMatch(/they ask for 1\.5 years of the crown’s revenue/)
    expect(optionMeta(rich, 0, 0).badge).toBe('−1.5 yrs revenue')
    const poor = masonsAsk(2)
    expect(decisionSituation(poor, 0)).toMatch(/75% of a year of the crown’s revenue/)
    expect(optionMeta(poor, 0, 0).badge).toBe('−0.75 yr revenue')
    const one = masonsAsk(3.4)
    expect(decisionSituation(one, 0)).toMatch(/they ask for 1 year of/)
    expect(optionMeta(one, 0, 0).badge).toBe('−1 yr revenue')
  })
})

/** King Tulzele (house 0) gives way to Queen Emuga in 827. */
function seizure(cause: number, info: number, parent: number, dynasty: number): History {
  const reign = (id: number, x: object) => ({ id, regnal: 1, polity: 0, died: -1, law: 0, person: id, parent: -1, predecessor: id - 1, ability: 1, warlike: 0, piety: 0, tolerance: 0, faith: -1, ...x })
  return mk([{ kind: DecisionKind.Crisis, year: 827, info, opts: [[K.Placate, [[OrderKind.Placate, 0, -1]]], [K.Purge, [[OrderKind.Purge, 0, -1]]], [K.Endure, []]], chosen: 1 }], {
    rulers: [
      reign(0, { name: 'Tulzele', female: false, born: 770, acceded: 800, ended: 827, dynasty: 0, how: AccessionHow.Inherited, end: cause }),
      reign(1, { name: 'Emuga', female: true, born: 800, acceded: 827, ended: -1, dynasty, how: AccessionHow.Usurped, end: ReignEnd.Reigning, parent }),
    ],
    dynasties: [{ id: 0, name: 'Tidar', founder: 0, founded: 800, ended: -1 }, { id: 1, name: 'Mera', founder: 1, founded: 827, ended: -1 }],
    reignOffsets: Int32Array.from([0, 2, 2]), reignIds: Int32Array.from([0, 1]),
  } as unknown as Partial<History>)
}

describe('lane W4: a usurper of the house', () => {
  it('a daughter is "his daughter", not "a kinsman"', () => {
    expect(decisionSituation(seizure(ReignEnd.Natural, SEIZED + ReignEnd.Natural, 0, 0), 0)).toMatch(/Queen Emuga, his daughter, seized the throne/)
    expect(decisionSituation(seizure(ReignEnd.Deposed, 1000 + ReignEnd.Deposed, 0, 0), 0)).toMatch(/Queen Emuga, his daughter, has seized the throne/)
  })
  it('a cadet is a kinswoman when she is a woman', () => {
    expect(decisionSituation(seizure(ReignEnd.Natural, SEIZED + ReignEnd.Natural, -1, 0), 0)).toMatch(/Queen Emuga, a kinswoman of the same house, seized/)
  })
  it('her purge breaks the old ruler’s friends, not "the old house"; a new house’s purge still breaks the old house’s', () => {
    const say = (h: History) => {
      h.orders = [{ year: 828, kind: OrderKind.Choice, actor: 0, target: 1 }, { year: 828, kind: OrderKind.Purge, actor: 0, target: -1 }] as History['orders']
      h.orderOutcomes = [{ status: OrderStatus.Fulfilled, reason: 0, year: 828, acted: 828, product: -1, place: -1 }, { status: OrderStatus.Fulfilled, reason: 0, year: 840, acted: 828, product: -1, place: 0 }] as History['orderOutcomes']
      return [optionExpects(h, 0, 1), choiceWords(h, 0, 1, false), choiceWords(h, 0, 1, true), callbacksAt(h, 842, 827)[0].text, describeSeatEvent(h, { year: 828, type: EventType.GeneralPurged, settlement: 0, other: -1, value: 0, extra: 0 })]
    }
    for (const t of say(seizure(ReignEnd.Natural, SEIZED + ReignEnd.Natural, 0, 0))) { expect(t).toMatch(/old ruler’s/i); expect(t).not.toMatch(/old house/i) }
    for (const t of say(seizure(ReignEnd.Deposed, 1000 + ReignEnd.Deposed, -1, 1))) expect(t).toMatch(/old house’s/i)
  })
})

describe('lane W4: heirs’ names', () => {
  it('no syllable begins with a cluster no one can say', () => {
    expect(syllables('Elgak')).toEqual(['el', 'gak'])
    expect(syllables('Lipit')).toEqual(['li', 'pit'])
    expect(syllables('Kembom')).toEqual(['kem', 'bom'])
    expect(syllables('Mechil')).toEqual(['me', 'chil'])
    expect(syllables('Globitra')).toEqual(['glo', 'bi', 'tra'])
  })
})

describe('lane W4: who chose the war', () => {
  const war = (target: number | null): History => {
    const h = mk([
      { kind: DecisionKind.Opening, year: 800, subject: 1, info: 1, opts: [[K.Strike, [[OrderKind.War, 0, 1]]], [K.StayOut, []]], chosen: 0 },
      { kind: DecisionKind.WarChest, year: 801, subject: 1, info: 1, opts: [[K.Borrow, [[OrderKind.Borrow, 0, -1]]], [K.Retrench, []]] },
    ], { wars: { count: 1, attacker: [0], defender: [1], startYear: [801], endYear: [-1], outcome: [0], taken: [0] } } as unknown as Partial<History>)
    if (target !== null) {
      h.orders = [{ year: 801, kind: OrderKind.Choice, actor: 0, target }, { year: 801, kind: OrderKind.War, actor: 0, target: 1 }] as History['orders']
      h.orderOutcomes = [0, 1].map(() => ({ status: OrderStatus.Fulfilled, reason: 0, year: 801, acted: 801, product: 0, place: 0 })) as History['orderOutcomes']
    }
    return h
  }
  it('the player’s Strike, the court’s pick, the ruler’s own', () => {
    expect(decisionSituation(war(0), 1)).toMatch(/^At your word, we have declared war on Rise\./)
    expect(decisionSituation(war(DEFER_OPTIONS.defer), 1)).toMatch(/^The court, to which you left the matter, has declared war on Rise\./)
    expect(decisionSituation(war(null), 1)).toMatch(/^Our court has declared war on Rise\./)
    const news = (h: History) => realmNews(h, 0, 800, 801).map((x) => x.text)
    expect(news(war(0))).toEqual(['801: we declare war on Rise.'])
    expect(news(war(null))).toEqual(['801: our court declares war on Rise.'])
  })
})

describe('lane W4: cards that come again', () => {
  it('"A full treasury" never reads the same twice, and says what came of the last time', () => {
    const h = mk([800, 820, 840, 860, 880, 890, 895, 899].map((year, i) => ({ kind: DecisionKind.Patronage, year, subject: 0, info: LandmarkKind.MarketHall, opts: [[K.Commission, [[OrderKind.Commission, 0, 0]]], [K.Retrench, []]] as Dec['opts'], chosen: i === 2 ? 0 : 1 })))
    const texts = Array.from({ length: 8 }, (_, d) => decisionSituation(h, d))
    expect(new Set(texts).size).toBe(8)
    expect(texts[0]).toBe('The treasury of Tidu is full, and the realm is at peace. The masons of Frudau could raise a market hall, if the crown pays: 14–24 years of work, 2 years of the crown’s revenue at once and 25% of a year’s every year after.')
    expect(texts[1]).toMatch(/800/)
    expect(texts[3]).toMatch(/The crown last called for masons in 840/)
    for (const t of texts) expect(t).toMatch(/14–24 years.*market hall|market hall.*14–24 years/)
    expect(decisionSituation(h, 5)).toBe(texts[5]) // (a function of the history alone)
  })
  it('floods: the toll, and what the crown did last time; the title says where', () => {
    const disasters = { count: 3, kind: [3, 3, 3], year: [781, 812, 850], deaths: [3400, 210, 4], struck: [4, 1, 1], size: [1, 1, 1], dT: [0, 0, 0], settlement: [0, 0, 0] }
    const h = mk([781, 812, 850].map((year, i) => ({ kind: DecisionKind.Disaster, year, subject: i, opts: [[K.SendRelief, [[OrderKind.Placate, 0, -1]]], [K.Endure, []]] as Dec['opts'], chosen: i === 0 ? 0 : 1 })), { disasters } as unknown as Partial<History>)
    const t = [0, 1, 2].map((d) => decisionSituation(h, d))
    expect(new Set(t).size).toBe(3)
    expect(t[0]).toMatch(/Some 3,400 are dead/)
    expect(t[1]).toMatch(/Some 210 are dead.* in 781, the crown sent grain and silver/)
    expect(t[2]).toMatch(/Few died outright.* in 812, the crown sent nothing/)
    expect(decisionTitle(h, 0)).toMatch(/ at Frudau$/)
    expect(deferHint(h, 0)).toMatch(/^A calamity \(some 3,400 dead/)
    expect(deferHint(h, 0)).not.toMatch(/little authority/)
    expect(deferHint(h, 2)).toMatch(/little authority is lost/)
  })
})

describe('lane W4: one town, one spelling in a line', () => {
  // Frudau is said "Dengibar" from 700 (a renaming stands in for a sound change: both go through townNameSaid)
  const h = mk([], {
    renamings: { count: 1, year: [700], settlement: [0], name: ['Dengibar'], cause: [0], previous: [-1], form: [0] },
    varieties: [{ id: 0, good: 0, kind: 0, source: -1, people: -1, maker: '', value: 0, firstYear: 0 }, { id: 1, good: 10, kind: VarietyKind.Tradition, source: 0, people: 0, maker: 'Frudau', value: 1, firstYear: 600 }, { id: 2, good: 11, kind: VarietyKind.Deposit, source: 0, people: 0, maker: 'Frudau', value: 1, firstYear: 600 }],
    traditions: [{ id: 0, craft: 1, good: 10, variety: 1, people: 0, maker: 'Frudau', bornYear: 600, bornAt: 0, endYear: -1, parent: -1, seats: [0], seatFrom: [600], seatTo: [-1] }],
    deposits: [{ id: 0, kind: 1, cell: 3, richness: 1, foundYear: 600, foundBy: 0, exhaustedYear: -1, variety: 2 }],
    tradeSnapshotCount: 10, tradeInterval: 100,
  } as unknown as Partial<History>)
  const line = (type: number, year: number, settlement = 0) => withEventNames(year, () => describeGoodsEvent(h, { year, type, settlement, other: -1, value: 0, extra: 0 } as HistoryEvent))
  it('a craft and its town, a mine and its hills', () => {
    const gd = goodsOf(h) as GoodsData
    expect(gd).toBeTruthy()
    expect(line(EventType.TraditionRenowned, 650)).toMatch(/^Frudau .* far beyond Frudau$/)
    expect(line(EventType.TraditionRenowned, 750)).toMatch(/^Dengibar .* far beyond Dengibar$/)
    expect(line(EventType.DepositFound, 750)).toBe('Prospectors from Dengibar strike silver in the hills nearby')
    expect(line(EventType.DepositFound, 750, 1)).toBe('Prospectors from Dengi strike silver in the hills of Dengibar')
    expect(withEventNames(650, () => [traditionSaid(gd, 0), depositSaid(gd, 0)]).every((x) => x.startsWith('Frudau '))).toBe(true)
  })
})

describe('lane W4: the chronicle’s commonest lines', () => {
  const ev = (type: number, settlement: number, year = 800): HistoryEvent => ({ year, type, settlement, other: 0, value: 0, extra: 0 }) as HistoryEvent
  it('floods name their places', () => {
    const f = [ev(EventType.Flood, 0), ev(EventType.Flood, 1)]
    expect(describePeoplesBurst(mk([]), f[1], 2, 0, [0, 1])).toBe('2 great floods at Frudau and Dengi')
    expect(describePeoplesBurst(mk([]), f[1], 2, 0, [1, 1])).toBe('2 great floods at Dengi')
    expect(describePeoplesBurst(mk([]), f[1], 4, 0, [0, 1, 2, 3])).toBe('4 great floods, among them at Dengi')
  })
  it('a lone rising says who rose, and its end; several name two towns', () => {
    const h = mk([])
    const one = describeRevolts(h, [ev(EventType.Revolt, 1), ev(EventType.RevoltCrushed, 1)])
    expect(one).toMatch(/Dengi.*, and are put down$/)
    const two = describeRevolts(h, [ev(EventType.Revolt, 1), ev(EventType.RevoltCrushed, 1), ev(EventType.Revolt, 2)])
    expect(two).toMatch(/: 2 risings at Dengi and Ongadu; 1 crushed$/)
  })
})
