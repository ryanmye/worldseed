// lane v10house (link version 10): a great noble house as a network's third origin, and an order that lives on belief. One seed at 48 subdivisions, from 1000.
import { describe, expect, it } from 'vitest'
import { DecisionKind, NetLog, NetOrigin, NetStage, NetTaleId, NobleKind, NobleLog, SeatOptionKey as K, decisionOrders, decodeOrders, encodeOrders } from '../../../contract.ts'
import type { History, HistoryOptions, Order, SeatOptions } from '../../../contract.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { netBrokenWords, netCallbacks, netEpilogue, netNews } from '../../../ui/seat/network/words.ts'
import { SHORT, netOptionLabel } from '../../../ui/seat/network/words.ts'
import { hashAll } from '../seat/hashing.ts'
import { pickNetworkSeat } from '../../../bots/headless.ts'
import { doorOptions } from './answers.ts'
import { HOUSE_V, LAMP, NET } from './params.ts'

const SEED = 8005, FROM = 1000
const opts = (v: number): HistoryOptions => ({ preset: 'realistic', presetVersion: v })
const world = () => generateWorld(SEED, { subdivisions: 48 })
let seat: SeatOptions | null = null
const theSeat = (): SeatOptions => (seat ??= pickNetworkSeat(SEED, FROM, opts(HOUSE_V)))

const STEPS = [K.PlaceInformer, K.OpenHouse, K.PutForward, K.PayInformer, K.SaveThem, K.OfferWant, K.BuyOfficial, K.LeanOn, K.StandBehind, K.LookOver, K.GreatEvening]
/** Plays `origin` to `until`: the stories answered in turn, else the first of `want` a card offers, else its last option. `see` looks at every card. */
function play(origin: number, until: number, v: number, want: readonly number[] = STEPS, see: (h: History, d: number) => void = () => {}): { h: History; orders: Order[] } {
  const run = createHistoryRun(world(), { ...opts(v), seat: theSeat() }), orders: Order[] = []
  let h = run.advanceTo(run.year)
  while (run.year < until) {
    run.playSeat(until)
    h = run.advanceTo(run.year)
    if (h.seat!.lostYear >= 0) break
    const D = h.seat!.decisions
    for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
      see(h, d)
      const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1]))
      const o = D.kind[d] === DecisionKind.NetOrigin ? keys.indexOf(origin) : D.kind[d] === DecisionKind.NetDoor ? d % Math.max(1, keys.length - 1) : want.map((k) => keys.indexOf(k)).find((i) => i >= 0) ?? keys.length - 1
      const x = decisionOrders(h, d, o)
      orders.push(...x); run.addOrders(x)
    }
  }
  return { h, orders: orders.filter((o) => o.year <= h.years) }
}
/** What every card must be. */
function sound(h: History, d: number): void {
  const D = h.seat!.decisions, c = h.seat!.network!.cards[d], m = decisionCardModel(h, d, 1, 1)
  expect(JSON.stringify(m)).not.toMatch(/undefined|NaN/)
  expect(new Set(m.options.map((x) => x.label)).size, m.title).toBe(m.options.length)
  for (const x of m.options) expect(x.note.length, `${m.title}: ${x.label}`).toBeGreaterThan(8)
  for (const x of c.options) expect(x.cost, m.title).toBeLessThanOrEqual(c.coin + 1e-9)
  // (what is greyed is named by its own words, not by another answer's)
  c.short.forEach((_, i) => { const t = netOptionLabel(h, d, SHORT + i); if (D.kind[d] === DecisionKind.NetDoor) expect(m.options.map((x) => x.label)).not.toContain(t) })
}

describe('the network’s other houses (link version 10)', () => {
  it('a great noble house of the world’s own record is offered from version 10, and only then', () => {
    const first = (v: number): History => { const run = createHistoryRun(world(), { ...opts(v), seat: theSeat() }); run.playSeat(FROM + 3); return run.advanceTo(run.year) }
    const old = first(HOUSE_V - 2), now = first(HOUSE_V), N = now.seat!.network!, x = N.noble!
    expect(Array.from(old.seat!.decisions.optKey)).toEqual([K.OriginHouse, K.OriginOrder])
    expect('noble' in old.seat!.network!).toBe(false)
    expect(Array.from(now.seat!.decisions.optKey)).toEqual([K.OriginHouse, K.OriginOrder, K.OriginDuke])
    expect(x.kind).toBe(NobleKind.Fallen)
    // (its last crown was worn in the town its land lies about, which is a town of our realm now)
    const S = now.settlements.length, last = now.snapshotCount - 1, realm = now.polity[last * S + theSeat().id]
    expect(now.polities[x.realm].endedYear).toBe(x.year)
    expect(now.rulers!.some((r) => r.polity === x.realm && r.dynasty === x.house)).toBe(true)
    expect(now.rulers!.some((r) => r.dynasty === x.house && r.ended < 0)).toBe(false)
    expect(now.polity[last * S + x.town]).toBe(realm)
  }, 900_000)
  it('a merchant house plays as it did', () => {
    const a = play(K.OriginHouse, FROM + 45, HOUSE_V - 2), b = play(K.OriginHouse, FROM + 45, HOUSE_V)
    expect(b.orders).toEqual(a.orders)
    expect(b.h.seat!.network!.coin).toBe(a.h.seat!.network!.coin)
    expect(b.h.seat!.network!.log).toEqual(a.h.seat!.network!.log)
  }, 900_000)
  it('a ducal house lives on rents, dines with the officials, marries its cousins, and replays', () => {
    let seasons = 0
    const { h, orders } = play(K.OriginDuke, FROM + 60, HOUSE_V, STEPS.filter((k) => k !== K.PlaceInformer), (x, d) => {
      sound(x, d)
      const c = x.seat!.network!.cards[d]
      if (c.asks) { seasons++; expect(c.asks.some((a) => a.way === 1)).toBe((c.kin ?? 0) > 0) }
    })
    const N = h.seat!.network!
    expect(N.origin).toBe(NetOrigin.Duke)
    expect(seasons, 'a season without an informer').toBeGreaterThan(0)
    expect(N.cards.some((c) => (c.rents ?? 0) > 5)).toBe(true)
    expect(N.tales![0].id).toBe(NetTaleId.Table)
    expect(N.tales!.some((t) => t.id === NetTaleId.Summons)).toBe(true)
    expect(N.tales!.some((t) => t.id === NetTaleId.Doubt || t.id === NetTaleId.Gold), 'an order’s stories').toBe(false)
    expect([...netCallbacks(h, FROM, h.years).map((c) => c.text), ...netNews(h, FROM, h.years)].join(' ')).not.toMatch(/undefined|NaN/)
    expect(hashAll(simulateHistory(world(), { ...opts(HOUSE_V), seat: theSeat(), years: h.years, orders: decodeOrders(encodeOrders(orders)) }))).toBe(hashAll(h))
  }, 900_000)
  it('a duke who is found out is struck from the roll, and it is over', () => {
    const { h } = play(K.OriginDuke, FROM + 150, HOUSE_V, [K.RemoveRuler, K.PlaceInformer, K.OpenAbroad, K.OpenHouse, K.SellWord]), N = h.seat!.network!
    const known = N.log.filter((l) => l.kind === NetLog.Noble && l.a === NobleLog.Attainted)
    expect(h.seat!.lostYear, 'this player strikes at every ruler').toBeGreaterThan(0)
    expect(known.length).toBe(1)
    // (judged by its peers the year after the crown knew, and at no other time)
    for (const l of N.log) if (l.kind === NetLog.Noble && (l.a === NobleLog.Attainted || l.a === NobleLog.Spared)) expect(N.log.some((x) => x.kind === NetLog.Stage && x.a === NetStage.Known && x.polity === l.polity && x.year === l.year - 1)).toBe(true)
    expect(N.noble!.attainted).toBe(h.seat!.lostYear)
    expect(`${netBrokenWords(h)} ${netEpilogue(h)}`).toMatch(/struck House \S+ from the roll/)
    expect(netEpilogue(h)).not.toMatch(/undefined|NaN/)
  }, 900_000)
  it('no duke is judged without the card before it: the chance told, and something to do about it, house or no house (AI play-test #10)', () => {
    // (a quick hunt and a sure raid for this test, so that a duke without a house meets the peers early: numbers of params.ts, not rules)
    const was = { steps: NET.steps, watchRaid: NET.watchRaid, stepDown: NET.stepDown }
    let bare = 0, judged = 0
    try {
      Object.assign(NET, { steps: [1, 2, 3, 6], watchRaid: [0, 1, 1, 1, 1], stepDown: 100 })
      for (const plead of [true, false]) {
        const { h } = play(K.OriginDuke, FROM + 40, HOUSE_V, plead ? [K.DoorDeal, K.DoorBack] : [], (x, d) => { sound(x, d) }), N = h.seat!.network!, D = h.seat!.decisions
        for (const l of N.log) if (l.kind === NetLog.Noble && (l.a === NobleLog.Attainted || l.a === NobleLog.Spared)) {
          judged++
          const d = Array.from(D.year).indexOf(l.year - 1), c = N.cards[d], keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1]))
          expect([D.kind[d], D.info![d]], `the card before the judgement of ${l.year}`).toEqual([DecisionKind.NetCrackdown, NetStage.Known])
          expect(c.peers!).toBeGreaterThan(0)
          expect(keys).toContain(K.DoorBack)
          expect(c.options[keys.indexOf(K.DoorBack)].odds).toBeGreaterThan(c.peers!)
          expect(decisionCardModel(h, d, 1, 1).situation).toMatch(/\d+% that they spare us/)
          if (c.houses === 0) bare++
        }
      }
    } finally { Object.assign(NET, was) }
    expect(judged).toBeGreaterThan(1)
    expect(bare, 'one of them had no house left').toBeGreaterThan(0)
  }, 900_000)
  it('what comes of a tie is told once, by its own card', () => {
    const { h } = play(K.OriginDuke, FROM + 60, HOUSE_V, [K.BuyOfficial, K.LeanOn, K.OpenHouse, K.OfferWant], sound), N = h.seat!.network!
    const back = N.tales!.filter((t) => t.id === NetTaleId.Kin || t.id === NetTaleId.Grown)
    expect(back.length).toBeGreaterThan(0)
    expect(new Set(back.map((t) => `${t.id}:${t.who}`)).size).toBe(back.length)
    for (const t of back) if (t.id === NetTaleId.Kin) expect(N.ties.some((x) => x.who === t.who && x.from < t.year)).toBe(true)
  }, 900_000)
  it('an order’s belief thins as it grows and as its chest fills, and it replays', () => {
    const { h, orders } = play(K.OriginOrder, FROM + 60, HOUSE_V, STEPS, sound), N = h.seat!.network!
    expect(N.cards.slice(1).every((c) => c.lamp !== undefined && c.lamp >= 0 && c.lamp <= 100)).toBe(true)
    const few = N.cards.slice(1).find((c) => c.offices === 0 && c.houses === 1 && c.coin < NET.coin0 * 1.5)!, many = [...N.cards].reverse().find((c) => c.houses > 2 || c.offices > 0)!
    expect(many.lampTo!).toBeLessThan(few.lampTo!)
    expect(few.lampTo!).toBeLessThanOrEqual(LAMP.rest)
    expect(N.tales!.some((t) => t.id >= NetTaleId.Table && t.id <= NetTaleId.Rival)).toBe(false)
    expect(hashAll(simulateHistory(world(), { ...opts(HOUSE_V), seat: theSeat(), years: h.years, orders: decodeOrders(encodeOrders(orders)) }))).toBe(hashAll(h))
  }, 900_000)
  it('when the lamp burns low, whoever may be sent home is one of ours, and goes', () => {
    // (doubt set in early for this test, so that a short game meets it: the bound is a number of params.ts, not a rule)
    const low = LAMP.low, sent: { who: number; year: number }[] = []
    try {
      Object.assign(LAMP, { low: 72 })
      const run = createHistoryRun(world(), { ...opts(HOUSE_V), seat: theSeat() }), until = FROM + 60
      while (run.year < until) {
        run.playSeat(until)
        const h = run.advanceTo(run.year), D = h.seat!.decisions, N = h.seat!.network!
        if (h.seat!.lostYear >= 0) break
        for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
          sound(h, d)
          const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1])), t = D.kind[d] === DecisionKind.NetDoor ? N.tales![D.info![d] >> 1] : null
          let o = D.kind[d] === DecisionKind.NetOrigin ? keys.indexOf(K.OriginOrder) : STEPS.map((k) => keys.indexOf(k)).find((i) => i >= 0) ?? keys.length - 1
          if (t?.id === NetTaleId.Doubt && keys.includes(K.DoorAgainst)) {
            o = keys.indexOf(K.DoorAgainst)
            const y = N.people[N.cards[d].options[o].who]
            expect(y.from >= 0 && y.to < 0, 'one of ours').toBe(true)
            sent.push({ who: y.id, year: run.year })
          }
          run.addOrders(decisionOrders(h, d, o))
        }
        for (const x of sent) if (x.year < run.year) expect(N.ties.some((t) => t.who === x.who && t.to === x.year + 1) || N.log.some((l) => l.kind === NetLog.Left && l.a === x.who && l.year === x.year + 1), `the one named in ${x.year} went`).toBe(true) // (they may be asked again, years later)
      }
    } finally { Object.assign(LAMP, { low }) }
    expect(sent.length).toBeGreaterThan(0)
  }, 900_000)
  it('every story has answers with keys of their own', () => {
    for (const id of Object.values(NetTaleId)) for (const second of [false, true]) { const xs = doorOptions({ id } as never, second); expect(new Set(xs.map(([k]) => k)).size).toBe(xs.length); expect(new Set(xs.map(([, n]) => n)).size).toBe(xs.length) }
  })
})
