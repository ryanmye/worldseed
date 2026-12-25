// lane W6 (play-test 4: replaying a throne link queued 6+ reign summaries before the card).
import { describe, expect, it } from 'vitest'
import { SeatKind, type History, type Order, type SeatOptions } from '../../contract.ts'
import type { DecisionCard } from './decisionCard.ts'
import { createSeatController, replayStart } from './seatController.ts'

const at = (year: number) => ({ year }) as unknown as Order

describe('replayStart', () => {
  it('a fresh seat plays on from its first year, its reigns told', () => {
    expect(replayStart(700, [])).toEqual({ from: 700, live: false, tellUntil: Infinity })
    expect(replayStart(700, [at(300)])).toMatchObject({ live: false }) // (a nudge from before the seat is not a choice)
  })
  it('a link with choices opens at its live card', () => {
    expect(replayStart(700, [at(702), at(880)])).toMatchObject({ live: true })
    expect(replayStart(700, [at(702), at(880)], 750)).toMatchObject({ live: true }) // (year= long before its last choice)
  })
  it("a reign's share link opens at its year and tells that reign", () => {
    expect(replayStart(700, [at(702), at(751)], 750)).toEqual({ from: 749, live: false, tellUntil: 750 })
  })
})

describe('the controller', () => {
  const run = async (orders: Order[], viewFrom?: number, lost: object | null = null) => {
    const seat = { kind: SeatKind.Polity, id: 3, from: 700 } as unknown as SeatOptions
    const reign = (id: number, acceded: number, ended: number) => ({ id, polity: 3, acceded, ended, born: acceded - 30, end: 1, dynasty: 0, predecessor: -1, name: `K${id}` })
    const h = {
      years: 880, events: [], wars: { count: 0 }, rulers: [reign(0, 690, 720), reign(1, 720, 750), reign(2, 750, 790), reign(3, 790, 860)],
      seat: { seat, lostYear: -1, polityAt: new Int32Array(181).fill(3), ...lost, decisions: { count: 1, year: [880], place: [-1], polity: [3], chosen: [-1] } },
    } as unknown as History
    const log: string[] = []
    const card = { open: false, show: (...a: unknown[]) => log.push(a[6] ? 'card, past reigns' : 'card'), message: (t: string, text: string) => log.push(t === 'The seat is lost' ? `${t}: ${text}` : t), hide() {} } as unknown as DecisionCard
    let keep = -1
    const ctl = createSeatController({
      card, post() {}, replaceHistory: (_h, _ms, y) => { keep = y }, year: () => Infinity, getOrders: () => orders, setOrders() {}, setUrlParam() {},
      pastReigns() {}, flyTo() {}, watchYears: (y) => y, progress() {},
    })
    ctl.start(seat, undefined, viewFrom)
    ctl.onPause(h, 1, lost ? [] : [0], lost !== null)
    await new Promise((r) => setTimeout(r, 260))
    return { log, keep }
  }
  it('goes straight to the live card, the view at its year, no summary queued', async () => {
    const { log, keep } = await run([at(702), at(880)])
    expect(log).toEqual(['Returning to your throne…', 'card, past reigns'])
    expect(keep).toBe(880)
  })
  it('lane v10house: a network opened again in the year of its ending is told it (a link, Continue: AI play-test #10)', async () => {
    const seat = { kind: SeatKind.Network, id: 0, from: 700 } as unknown as SeatOptions
    const at0 = (years: number, before: number) => ({
      years, events: [], wars: { count: 0 }, rulers: [], polities: [{ id: 0, name: 'Luta', qualifier: 0, capitals: [0], capitalYears: [600], foundedYear: 600, endedYear: -1 }], settlements: [{ id: 0, name: 'Pese' }],
      seat: { seat, lostYear: -1, polityAt: new Int32Array(years - 699).fill(-1), decisions: { count: 3, year: [870, before, years], place: [-1, -1, -1], polity: [-1, -1, -1], chosen: [0, 0, -1] },
        network: { town: 0, family: -1, coin: 0, venues: [], ties: [], people: [], log: [], cards: [], tales: [], origin: 0, held: [{ polity: 0, from: 868, to: -1, ruled: 880 }] } },
    }) as unknown as History
    const open = async (years: number, before: number): Promise<string[]> => {
      const log: string[] = []
      const card = { open: false, show: () => log.push('card'), message: (t: string) => log.push(t), hide() {} } as unknown as DecisionCard
      const ctl = createSeatController({ card, post() {}, replaceHistory() {}, year: () => Infinity, getOrders: () => [at(871), at(years)], setOrders() {}, setUrlParam() {}, pastReigns() {}, flyTo() {}, watchYears: (y) => y, progress() {} })
      ctl.start(seat); ctl.onPause(at0(years, before), 1, [2], false)
      await new Promise((r) => setTimeout(r, 260))
      return log
    }
    expect((await open(880, 879))[1]).toMatch(/^The hand behind the throne of /)
    expect((await open(884, 879))[1]).toMatch(/^The hand behind the throne of /) // (it fell in a year without a card)
    expect((await open(884, 882))[1]).toBe('card') // (it was told before the card of 882)
  })
  it('lane v10house: a throne opened again in the year its ambition was won is told so', async () => {
    const seat = { kind: SeatKind.Polity, id: 3, from: 700, ambitions: [0] } as unknown as SeatOptions
    const open = async (won: number): Promise<string[]> => {
      const h = {
        years: 880, events: [], wars: { count: 0, attacker: [], defender: [], startYear: [], endYear: [] }, rulers: [], polities: [],
        seat: { seat, rules: 9, lostYear: -1, polityAt: new Int32Array(181).fill(3), ambitionYear: [won], goals: { 0: { need: 100, who: -1 } }, decisions: { count: 2, year: [871, 880], kind: [0, 0], place: [-1, -1], polity: [3, 3], chosen: [0, -1], optKey: [], optStart: [0, 0, 0] } },
      } as unknown as History
      const log: string[] = []
      const card = { open: false, show: () => log.push('card'), message: (t: string) => log.push(t), hide() {} } as unknown as DecisionCard
      const ctl = createSeatController({ card, post() {}, replaceHistory() {}, year: () => Infinity, getOrders: () => [at(872), at(880)], setOrders() {}, setUrlParam() {}, pastReigns() {}, flyTo() {}, watchYears: (y) => y, progress() {} })
      ctl.start(seat); ctl.onPause(h, 1, [1], false)
      await new Promise((r) => setTimeout(r, 260))
      return log
    }
    expect((await open(880))[1]).toMatch(/: done$/)
    expect((await open(870))[1]).toBe('card') // (told before the card of 871)
  })
  it('merge r5: a story that ends in the year the seat is lost is told with the loss', async () => {
    const story = (start: number, end: number) => ({ id: 13, polity: 3, house: 0, reign: 3, start, end, outcome: -1, data: [2, 9, 5, 0, 0, 0, 0, 0, 870, 0, 0, 0], cards: [{ d: 0, stage: 0, key: 44, year: start, data: [2, 9, 5, 0, 0, 0, 0, 0, 870, 0, 0, 0], effects: [] }] })
    const { log } = await run([], undefined, { lostYear: 880, stories: [story(870, 880)] })
    const said = log.find((x) => x.startsWith('The seat is lost'))!
    expect(said).toMatch(/so ends the story of .*\. \S.{40,}/)
    const { log: none } = await run([], undefined, { lostYear: 880, stories: [] })
    expect(none.find((x) => x.startsWith('The seat is lost'))!.length).toBeLessThan(said.length - 40)
  })
  it('a fresh seat tells the reigns as they end; its card has no past-reigns button', async () => {
    const { log } = await run([])
    expect(log[0]).toBe('Reaching your reign…')
    expect(log[1]).toMatch(/^The reign of .* ends$/)
    expect(log).not.toContain('card, past reigns')
  })
  it('merge v10: the ruler who died before the first card is not told as a reign of the player\'s; the next ones are', async () => {
    const seat = { kind: SeatKind.Polity, id: 3, from: 700 } as unknown as SeatOptions
    const reign = (id: number, acceded: number, ended: number) => ({ id, polity: 3, acceded, ended, born: acceded - 30, end: 1, dynasty: 0, predecessor: id - 1, name: `K${id}` })
    const at0 = (years: number, asked: number[]) => ({
      years, events: [], wars: { count: 0 }, rulers: [reign(0, 680, 701), reign(1, 701, 730), reign(2, 730, -1)],
      seat: { seat, lostYear: -1, polityAt: new Int32Array(years - 699).fill(3), decisions: { count: asked.length, year: asked, place: asked.map(() => -1), polity: asked.map(() => -1), kind: asked.map(() => 0), chosen: asked.map((_, i) => (i < asked.length - 1 ? 0 : -1)), optStart: asked.map(() => 0).concat(0), optKey: [], orderStart: [0, 0] } },
    }) as unknown as History
    const log: string[] = []
    const card = { open: false, show: () => log.push('card'), message: (t: string, _x: string, b?: { run(): void }[] | null) => { log.push(t); b?.[0].run() }, hide() {} } as unknown as DecisionCard
    const ctl = createSeatController({ card, post() {}, replaceHistory() {}, year: () => Infinity, getOrders: () => [], setOrders() {}, setUrlParam() {}, pastReigns() {}, flyTo() {}, watchYears: (y) => y, progress() {} })
    ctl.start(seat); ctl.onPause(at0(702, [702]), 1, [0], false)
    await new Promise((r) => setTimeout(r, 260))
    expect(log).toEqual(['Reaching your reign…', 'card'])
    ctl.onPause(at0(731, [702, 731]), 1, [1], false)
    await new Promise((r) => setTimeout(r, 260))
    expect(log.slice(2)).toEqual([expect.stringMatching(/^The reign of .*K1.* ends$/), 'card'])
  })
})
