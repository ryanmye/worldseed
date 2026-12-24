// lane sn0: the shadow network's seat (sim/history/network): it changes nothing until it acts, replays from its URL, keeps to its rules, and its words
// keep the owner's register. One seed at 48 subdivisions, short spans.
import { describe, expect, it } from 'vitest'
import { DecisionKind, EventType, NetLog, NetStage, NetWordKind, OrderKind, SeatEnd, SeatKind, SeatOptionKey as K, decisionOrders, decodeOrders, decodeSeat, encodeOrders, encodeSeat } from '../../../contract.ts'
import type { History, HistoryOptions, Order, SeatOptions } from '../../../contract.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { netCallbacks, netNews } from '../../../ui/seat/network/words.ts'
import { hashAll, hashWithout } from '../seat/hashing.ts'
import { LINK_VERSION, NETWORK_V, presetOptionsFromParams, seatRulesOf } from '../presets.ts'
import { personName } from '../../../ui/seat/network/people.ts'
import { NET, NET_RISK, OPEN, OPEN_V } from './params.ts'
import { pickNetworkSeat } from '../../../bots/headless.ts'

const SEED = 42, FROM = 700
const opts: HistoryOptions = { preset: 'realistic', presetVersion: NETWORK_V }
const world = () => generateWorld(SEED, { subdivisions: 48 })
let seat: SeatOptions | null = null
function theSeat(): SeatOptions {
  if (seat) return seat
  const h = simulateHistory(world(), { ...opts, years: FROM })
  const N = h.settlements.length, q = h.snapshotCount - 1
  let t = -1
  for (let i = 0; i < N; i++) if (h.polity[q * N + i] >= 0 && (t < 0 || h.population[q * N + i] > h.population[q * N + t])) t = i
  return (seat = { kind: SeatKind.Network, id: t, from: FROM })
}
/** Plays to `until`, answering each card with the first of `want` it offers (else its last option). */
function play(until: number, want: readonly number[]): { h: History; orders: Order[] } {
  const run = createHistoryRun(world(), { ...opts, seat: theSeat() })
  const orders: Order[] = []
  let h = run.advanceTo(run.year)
  while (run.year < until) {
    run.playSeat(until)
    h = run.advanceTo(run.year)
    if (h.seat!.lostYear >= 0) break
    const D = h.seat!.decisions
    for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
      const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1]))
      let o = keys.length - 1
      for (const k of want) { const i = keys.indexOf(k); if (i >= 0) { o = i; break } }
      const x = decisionOrders(h, d, o)
      orders.push(...x)
      run.addOrders(x)
    }
  }
  return { h, orders: orders.filter((o) => o.year <= h.years) } // (a card of the last year is answered after h)
}

describe('the shadow network', () => {
  it('has a seat in the address, from link version 6', () => {
    const s: SeatOptions = { kind: SeatKind.Network, id: 7, from: 700 }
    expect(encodeSeat(s)).toBe('network:7:700')
    expect(decodeSeat('network:7:700')).toEqual(s)
    expect(NETWORK_V).toBe(6)
    if (LINK_VERSION < NETWORK_V) expect(presetOptionsFromParams(new URLSearchParams('v=6')).presetVersion).toBe(6)
    expect(seatRulesOf(opts)).toBe(6)
  })
  it('an older link has no network: the seat is over at once', () => {
    const h = simulateHistory(world(), { preset: 'realistic', presetVersion: 5, years: FROM + 2, seat: theSeat() })
    expect(h.seat!.network).toBeUndefined()
    expect(h.seat!.lostYear).toBe(FROM)
    expect(h.events.find((e) => e.type === EventType.SeatLost)!.extra).toBe(SeatEnd.Broken)
  }, 900_000)
  it('changes nothing in the world until it acts', () => {
    const years = FROM + 80
    const a = simulateHistory(world(), { ...opts, years }), b = simulateHistory(world(), { ...opts, years, seat: theSeat() })
    const own = (t: number) => (t >= 270 && t <= 273) || t === EventType.NetCrackdown
    expect(b.seat!.decisions.count).toBeGreaterThan(5)
    expect(hashWithout(b, ['seat'], own)).toBe(hashWithout(a, ['seat'], own))
  }, 900_000)
  it('merge v6: every option of "Word from the court" does what it says, whatever the word is (AI play-test #6: a war\'s word promised cheaper officials, and the price stood)', () => {
    const house = pickNetworkSeat(SEED, FROM, opts) // (the capital of the largest realm: within 115 years all kinds of word but one)
    const run = createHistoryRun(world(), { ...opts, seat: house }), given: Order[] = [], words = new Map<number, { d: number; year: number; before: Order[] }>()
    while (run.year < FROM + 115) {
      run.playSeat(FROM + 115)
      const h = run.advanceTo(run.year), D = h.seat!.decisions
      if (h.seat!.lostYear >= 0) break
      for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
        const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1]))
        if (D.kind[d] === DecisionKind.NetSuccession && !words.has(D.info![d])) words.set(D.info![d], { d, year: D.year[d], before: [...given] })
        const i = [K.PlaceInformer, K.OpenHouse, K.PayInformer].map((k) => keys.indexOf(k)).find((x) => x >= 0) ?? keys.length - 1
        const x = decisionOrders(h, d, i)
        given.push(...x); run.addOrders(x)
      }
    }
    expect([...words.keys()]).toEqual(expect.arrayContaining([NetWordKind.War, NetWordKind.NewReign]))
    let cheaper = 0
    for (const [info, { d, year, before }] of words) {
      const at = simulateHistory(world(), { ...opts, seat: house, years: year, orders: before }), D = at.seat!.decisions, c = at.seat!.network!.cards[d], q = D.polity[d] >= 0 ? D.polity[d] : c.polity
      const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1])), last = keys.length - 1
      const go = (os: Order[], years = year + 1) => simulateHistory(world(), { ...opts, seat: house, years, orders: [...before, ...os] }).seat!
      const kept = go(decisionOrders(at, d, keys.indexOf(K.KeepWord)))
      expect(keys[last]).toBe(K.KeepWord)
      expect(kept.network!.log.filter((l) => l.d === d)).toEqual([])
      keys.forEach((key, o) => {
        const x = c.options[o]
        if (key === K.SellWord) { // (the year's own costs take a little of it)
          const got = go(decisionOrders(at, d, o)).network!.coin - kept.network!.coin
          expect(got, `sold, word ${info}`).toBeLessThanOrEqual(x.gain + 1e-6)
          expect(got, `sold, word ${info}`).toBeGreaterThan(0.9 * x.gain)
        }
        if (key === K.StandBehind) {
          const n = go(decisionOrders(at, d, o)).network!
          expect(kept.network!.coin - n.coin, 'the coronation gold').toBeGreaterThan(0.9 * x.cost)
          expect(n.log.some((l) => l.kind === NetLog.Friend && l.polity === q && l.d === d)).toBe(true)
        }
        if (key === K.UseWord) {
          // (beside the same look at the court without the word: mode 1)
          const used = decisionOrders(at, d, o), plain = used.map((y) => (y.kind === OrderKind.NetFocus ? { ...y, target: q * 8 + 1 } : y))
          expect(plain).not.toEqual(used)
          const list = (os: Order[]) => { const S = go(os, year + 3), e = Array.from(S.decisions.kind).findIndex((k, j) => j > d && k === DecisionKind.NetPick); expect(e, `no list after word ${info}`).toBeGreaterThan(0); return S.network!.cards[e].options.filter((y) => y.who >= 0).map((y) => [y.who, y.detail] as const) }
          const a = list(used), b = new Map(list(plain))
          expect(a.length).toBeGreaterThan(0)
          const young = at.rulers!.some((y) => y.polity === q && y.acceded + NET.cheapYears > year) // (a new reign's court is cheaper by itself)
          if (!young) cheaper++
          for (const [who, price] of a) if (b.has(who)) expect(price / b.get(who)!, `word ${info}, official ${who}`).toBeCloseTo(young ? 1 : NET.cheapMul, 1)
        }
      })
    }
    expect(cheaper).toBeGreaterThan(0)
  }, 900_000)
  it('plays, replays from its orders, and shows only what is so', () => {
    const { h, orders } = play(FROM + 110, [K.PullLevy, K.PutForward, K.PlaceInformer, K.RemoveRuler, K.SaveThem, K.GiveMaster, K.StandBehind, K.OpenHouse, K.OfferWant, K.BuyOfficial, K.Approach, K.LookOver, K.UseWord, K.SellWord, K.GoHome])
    const again = simulateHistory(world(), { ...opts, years: h.years, seat: theSeat(), orders: decodeOrders(encodeOrders(orders)) })
    expect(hashAll(again)).toBe(hashAll(h))
    const N = h.seat!.network!, D = h.seat!.decisions
    expect(D.count).toBe(N.cards.length)
    // one card a year at most; the price of every option can be paid; the words are whole
    for (let d = 0; d < D.count; d++) {
      if (d > 0) expect(D.year[d]).toBeGreaterThan(D.year[d - 1])
      const c = N.cards[d]
      expect(c.d).toBe(d)
      expect(c.options.length).toBe(D.optStart[d + 1] - D.optStart[d])
      expect(c.options.length).toBeLessThanOrEqual(6) // (6 and 7 are the Choice record's own: DEFER_OPTIONS)
      for (const o of c.options) { expect(o.cost).toBeLessThanOrEqual(c.coin + 1e-9); expect(Number.isFinite(o.exposure)).toBe(true) }
      // what is shown greyed is too dear, or a door that is shut
      for (const o of c.short) expect(o.why === 1 ? o.detail > D.year[d] : o.cost > c.coin, `${D.year[d]}: greyed ${o.key}`).toBe(true)
      const m = decisionCardModel(h, d, 1, 1)
      // waiting for the crown that knows is not called safe
      if (c.stage === NetStage.Known) for (const o of m.options) if (o.key === K.Bide) expect(o.stakes.risk).toBe('grave')
      // no house is offered twice
      const doors = c.options.filter((_, i) => { const k = D.optKey[D.optStart[d] + i]; return k === K.OpenHouse || k === K.OpenAbroad }).map((o) => `${o.at}:${o.detail}`)
      expect(new Set(doors).size).toBe(doors.length)
      expect(m.network).toBeDefined()
      const text = JSON.stringify(m)
      expect(text).not.toMatch(/undefined|NaN|\bnull years/)
      for (const o of m.options) expect(o.note.length, `${m.title}: ${o.label}`).toBeGreaterThan(8)
    }
    // everyone named, and one name each
    const names = N.people.filter((x) => x.source === 0).map((x) => personName(h, x))
    expect(new Set(names).size).toBe(names.length)
    for (const x of N.people) expect(personName(h, x)).toMatch(/^\p{Lu}/u)
    // the crown that knows is no bluff: the year after, every house there is shut, unless the player's own act changed the hunt
    for (const l of N.log) if (l.kind === NetLog.Stage && l.a === NetStage.Known && l.year < h.years) {
      const next = N.log.filter((x) => x.polity === l.polity && x.year === l.year + 1)
      const answered = next.some((x) => x.d >= 0 && (x.kind === NetLog.Silence || x.kind === NetLog.Given || x.kind === NetLog.Fled))
      expect(answered || next.some((x) => x.kind === NetLog.Crackdown), `the crackdown of ${l.year + 1}`).toBe(true)
    }
    // one who refused is not asked again while the door is shut; a hold lost had not lasted as long as the ending asks
    for (const l of N.log) if (l.kind === NetLog.Refused && l.b === 0) expect(N.log.some((x) => x.kind === NetLog.Approach && x.b === 1 && x.a === l.a && x.year > l.year && x.year < l.year + NET.doorYears)).toBe(false)
    for (const x of N.held) if (x.ruled < 0 && x.to >= 0) expect(x.to - x.from).toBeLessThan(NET.ruleYears)
    // the ruler removed is a reign that ended so, and the deed is in the log
    const struck = N.log.filter((l) => l.kind === NetLog.Struck)
    expect(struck.length).toBeGreaterThan(0)
    for (const l of struck) if (l.b & 1) expect(h.rulers![l.a].end).toBe(10)
    expect([...netCallbacks(h, FROM, h.years).map((c) => c.text), ...netNews(h, FROM, h.years)].join(' ')).not.toMatch(/undefined|NaN/)
  }, 900_000)
  it('lane z3: from link version 7 the first act is played, replays from its orders, and every card says what is so', () => {
    const o7: HistoryOptions = { ...opts, presetVersion: OPEN_V }, house = pickNetworkSeat(SEED, FROM, o7)
    const run = createHistoryRun(world(), { ...o7, seat: house }), given: Order[] = [], until = FROM + 60
    let checked = 0
    const called = new Map<number, string>()
    while (run.year < until) {
      run.playSeat(until)
      const h = run.advanceTo(run.year), D = h.seat!.decisions, N = h.seat!.network!
      if (h.seat!.lostYear >= 0) break
      for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
        const c = N.cards[d], keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1])), m = decisionCardModel(h, d, 1, 1)
        for (const x of N.people) { const n = personName(h, x); expect(n, `person ${x.id} in ${run.year}`).toBe(called.get(x.id) ?? n); called.set(x.id, n) } // (one name each, at every pause)
        const all = N.people.filter((x) => x.source !== 1 && (x.source === 0 || !N.people.some((y) => y.id < x.id && y.source === x.source && y.ref === x.ref && y.born === x.born)))
        expect(new Set(all.map((x) => personName(h, x))).size, `names in ${run.year}`).toBe(all.length)
        if (d === 0) { expect(D.kind[d]).toBe(DecisionKind.NetOrigin); expect(keys).toContain(K.OriginHouse) }
        expect(D.kind[d]).not.toBe(DecisionKind.NetApproach)
        expect(keys.length).toBeLessThanOrEqual(6)
        expect(JSON.stringify(m)).not.toMatch(/undefined|NaN/)
        expect(new Set(m.options.map((x) => x.label)).size, m.title).toBe(m.options.length)
        for (const x of m.options) expect(x.note.length, `${m.title}: ${x.label}`).toBeGreaterThan(8)
        for (const x of c.options) {
          expect(x.cost).toBeLessThanOrEqual(c.coin + 1e-9)
          if (x.asks) { expect(x.asks.reduce((a, y) => a + y.cost, 0)).toBeCloseTo(x.cost, 6); expect(new Set(x.asks.map((y) => y.who)).size).toBe(x.asks.length); expect(new Set(x.asks.map((y) => y.way)).size).toBe(1) }
        }
        const answers = keys.length - 1, i = D.kind[d] === DecisionKind.NetOrigin ? 0 : D.kind[d] === DecisionKind.NetDoor ? d % answers : D.kind[d] === DecisionKind.NetPick ? 0 : [K.PlaceInformer, K.GreatEvening, K.OpenHouse, K.GoodName].map((k) => keys.indexOf(k)).find((x) => x >= 0) ?? answers
        const x = decisionOrders(h, d, i)
        given.push(...x); run.addOrders(x)
        // (each of a season's asks was drawn at the price the card showed)
        const asked = c.options[i].asks
        if (asked && asked.length > 1) {
          const at = (orders: Order[]) => simulateHistory(world(), { ...o7, seat: house, years: run.year + 1, orders }).seat!.network!
          const after = at(given), plain = at(given.slice(0, given.length - x.length))
          const lost = plain.coin - after.coin, said = asked.reduce((a, y) => a + (after.people[y.who].from >= 0 ? y.cost - y.yearly : y.cost / 2), 0)
          if (after.coin > 15) expect(Math.abs(lost - said), `the season of ${run.year}`).toBeLessThan(4) // (the year's stipends counted; half the purse comes back from those who refuse)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
    const h = simulateHistory(world(), { ...o7, seat: house, years: until, orders: decodeOrders(encodeOrders(given)) }), N = h.seat!.network!
    const again = simulateHistory(world(), { ...o7, seat: house, years: until, orders: given })
    expect(hashAll(again)).toBe(hashAll(h))
    expect(N.tales!.length).toBeGreaterThan(4)
    N.tales!.forEach((t, i) => expect(N.tales!.some((u, j) => j < i && u.id === t.id && t.year - u.year < (t.id >= 9 ? OPEN.poorAgain : OPEN.again)), `story ${t.id} of ${t.year}`).toBe(false)) // (nobody comes twice within a long memory)
    expect([...netCallbacks(h, FROM, until).map((c) => c.text), ...netNews(h, FROM, until)].join(' ')).not.toMatch(/undefined|NaN/)
  }, 900_000)
  it('lane z3: a poor network is never left alone for more than four years', () => {
    const o7: HistoryOptions = { ...opts, presetVersion: OPEN_V }, house = pickNetworkSeat(SEED, FROM, o7)
    for (const origin of [0, 1]) {
      // (no house but the first, every purse carried to somebody, no bill ever refused)
      const run = createHistoryRun(world(), { ...o7, seat: house }), until = FROM + 90
      let h = run.advanceTo(run.year), last = -1, poor = 0
      while (run.year < until) {
        run.playSeat(until)
        h = run.advanceTo(run.year)
        if (h.seat!.lostYear >= 0) break
        const D = h.seat!.decisions, N = h.seat!.network!
        for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
          if (last >= 0) expect(run.year - last, `silence before ${run.year}`).toBeLessThanOrEqual(4)
          last = run.year
          if (N.cards[d].coin < 45) poor++
          expect(JSON.stringify(decisionCardModel(h, d, 1, 1))).not.toMatch(/undefined|NaN/)
          const keys = Array.from(D.optKey.subarray(D.optStart[d], D.optStart[d + 1]))
          const i = D.kind[d] === DecisionKind.NetOrigin ? origin : [K.PlaceInformer, K.GoodName, K.GreatEvening, K.BuyOfficial, K.OfferWant, K.LeanOn, K.PutForward, K.PayInformer].map((k) => keys.indexOf(k)).find((x) => x >= 0) ?? keys.length - 1
          run.addOrders(decisionOrders(h, d, i))
        }
      }
      expect(poor, 'the policy is meant to be poor').toBeGreaterThan(3)
      expect(h.seat!.network!.tales![0].year).toBe(FROM + 2)
    }
  }, 900_000)
  it('lane z3: version 6 has none of it', () => {
    const N = simulateHistory(world(), { ...opts, seat: theSeat(), years: FROM + 8 }).seat!.network!
    expect(N.tales).toBeUndefined()
    expect(N.cards.some((c) => c.asks !== undefined || c.hoard !== undefined)).toBe(false)
  }, 900_000)
  it('the elders’ risk table puts waiting under every act', () => {
    for (const k of [K.OpenHouse, K.RemoveRuler, K.PullWar]) expect(NET_RISK[k]).toBeGreaterThan(NET_RISK[K.Bide])
    expect(NET.control).toBe(4)
  })
})

const SOURCES = import.meta.glob(['./*.ts', '!./*.test.ts', '../../../ui/seat/network/*.ts', '!../../../ui/seat/network/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
describe('the register', () => {
  it('names no means and nothing explicit, in text, code or comments', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThanOrEqual(11)
    const banned = /\b(poison\w*|dagger\w*|kni(fe|ves)|blade\w*|venom\w*|stab\w*|strangl\w*|throat\w*|garrott?e\w*|toxi\w*|arsenic|bomb\w*|explosive\w*|sniper\w*|brothel\w*|prostitut\w*|courtesan\w*|sex\w*|naked|erotic\w*|bed(room|chamber)s?)\b/i
    for (const [f, text] of Object.entries(SOURCES)) expect(text.match(banned)?.[0], f).toBeUndefined()
  })
})
