// lane v8a (link version 8): a realm held from behind the throne asks other things as its state changes; and the door's stories are worded by the world.
import { describe, expect, it } from 'vitest'
import { DecisionKind, HoldMatter, OrderKind, SeatOptionKey as K, decisionOrders, decodeOrders, decodeSeat, type History, type Order } from '../../../contract.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { doorWords } from '../../../ui/seat/network/door.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { hashAll } from '../seat/hashing.ts'

/** The first years of a session that won Moledros in 1027 (runs/v8a, the player of runs/z3/open.ts). */
const WON = '1002:choice:1:0;1002:nethost:0:7;1003:choice:1:11;1003:netdoor:0:3;1004:choice:1:17;1004:netear:0:80;1006:choice:1:26;1006:netdoor:0:10;1009:choice:1:34;1009:netdoor:0:18;1010:choice:1:40;1010:nethouse:0:161;1011:choice:1:48;1011:netdoor:0:4;1012:choice:1:57;1012:nettie:0:18;1012:nettie:0:74;1013:choice:1:67;1014:choice:1:73;1014:netdoor:0:25;1016:choice:1:80;1016:netbribe:0:10;1019:choice:1:90;1019:nettie:0:5;1020:choice:1:96;1020:netmove:0:80;1021:choice:1:106;1021:netdoor:0:34;1022:choice:1:112;1022:netwant:0:56;1023:choice:1:120;1023:netbribe:0:10;1026:choice:1:128;1026:netmove:0:80;1027:choice:1:136;1027:nettie:0:90;1027:nettie:0:98;1028:choice:1:146;1028:levy:10;1028:nethand:0:83;1029:choice:1:153;1029:netbribe:0:10'
/** What a careful head of the house does, in this order; else the last option. */
const WISH = [K.OriginHouse, K.EmptyRooms, K.SaveThem, K.PutForward, K.PayInformer, K.BuySilence, K.PlaceInformer, K.OfferWant, K.BuyOfficial, K.LookOver, K.OpenHouse, K.UseWord]
function play(seed: number, years: number, v: number): { h: History; orders: Order[] } {
  const o = { preset: 'realistic' as const, presetVersion: v }, run = createHistoryRun(generateWorld(seed, { subdivisions: 48 }), { ...o, seat: decodeSeat('network:8:1000')! }), orders: Order[] = decodeOrders(WON)
  run.addOrders!(orders.slice())
  let h = run.advanceTo(1029)
  while (run.year < 1000 + years) {
    run.playSeat!(1000 + years)
    h = run.advanceTo(run.year)
    if (h.seat!.lostYear >= 0) break
    const D = h.seat!.decisions, add: Order[] = []
    for (let d = 0; d < D.count; d++) if (D.year[d] === run.year) {
      const keys = [...D.optKey.slice(D.optStart[d], D.optStart[d + 1])], c = h.seat!.network!.cards[d]
      let pick = keys.length - 1
      for (const k of WISH) { const i = keys.indexOf(k); if (i >= 0 && c.options[i].cost <= 0.6 * c.coin && (k !== K.BuySilence || c.exposure > 42) && (k !== K.OpenHouse || c.houses < 3)) { pick = i; break } }
      add.push(...decisionOrders(h, d, pick))
    }
    run.addOrders!(add)
    orders.push(...add)
  }
  return { h, orders: orders.filter((x) => x.year <= h.years) }
}

describe('link version 8: behind the throne', () => {
  const { h, orders } = play(2024, 130, 8), S = h.seat!, D = S.decisions, N = S.network!
  const nudges = Array.from({ length: D.count }, (_, d) => d).filter((d) => D.kind[d] === DecisionKind.NetNudge)
  it('the card is about what goes on in the realm, never the same matter twice running with the same answers', () => {
    expect(N.held.length).toBeGreaterThan(0)
    expect(nudges.length).toBeGreaterThan(4)
    expect(new Set(nudges.map((d) => D.info![d] & 7)).size).toBeGreaterThan(2)
    const said = nudges.map((d) => { const m = decisionCardModel(h, d, 1, 1); expect(`${m.title} ${m.situation} ${m.options.map((o) => o.label + o.note).join(' ')}`).not.toMatch(/undefined|NaN/); return `${m.title}|${m.situation.split(' says: ')[0]}|${m.options.map((o) => o.key).join()}` })
    for (let i = 1; i < said.length; i++) expect(said[i]).not.toBe(said[i - 1])
    for (const d of nudges) {
      const c = N.cards[d], m = D.info![d] & 7
      expect(D.optStart[d + 1] - D.optStart[d]).toBeGreaterThanOrEqual(2)
      if (m === HoldMatter.Eyes) expect(c.exposure > 0 || c.stage > 0).toBe(true)
      if (m === HoldMatter.Cold) expect(N.people[D.info![d] >> 3].polity).toBe(c.polity)
      if (m === HoldMatter.War) expect([...D.orderKind.slice(D.orderStart[D.optStart[d]], D.orderStart[D.optStart[d + 1]])]).toContain(OrderKind.Peace)
    }
  })
  it('replays exactly', () => {
    expect(hashAll(simulateHistory(generateWorld(2024, { subdivisions: 48 }), { preset: 'realistic', presetVersion: 8, years: h.years, seat: decodeSeat('network:8:1000')!, orders }))).toBe(hashAll(h))
  })
  it('version 7 has none of it; a story is worded otherwise in another world and in another kind of house', () => {
    const old = play(2024, 60, 7).h, o = old.seat!
    expect(o.network!.telling).toBeUndefined()
    for (let d = 0; d < o.decisions.count; d++) if (o.decisions.kind[d] === DecisionKind.NetNudge) expect(o.decisions.info![d]).toBe(0)
    const told = (x: object): string[] => { const g = { ...h, seat: { ...S, network: { ...N, ...x } } } as History; return N.tales!.map((t) => doorWords(g, t, false, t.year, -1)) }
    const a = told({}), others = [told({ telling: 7 }), told({ telling: 42 }), told({ telling: 61343 }), told({ origin: 1 })]
    let same = 0
    for (const b of others) b.forEach((t, i) => { if (t === a[i]) same++ })
    expect(same / (others.length * a.length)).toBeLessThan(0.2)
    expect(told({})).toEqual(a)
  })
})
