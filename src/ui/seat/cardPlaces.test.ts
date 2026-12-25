// lane split: what the map beside a decision card marks. No simulation: a small made-up world.
import { describe, expect, it } from 'vitest'
import { DecisionKind as K, OrderKind as O } from '../../contract.ts'
import type { History } from '../../contract.ts'
import type { CardModel } from './cardModel.ts'
import { cardPlaces } from './cardPlaces.ts'

// towns along the equator: ours (realm 0) 0 Home, 1 Near; theirs (realm 1) 2 Edge, 3 Throne; 4 Free, of no realm; 5 Hidden, theirs
const NAMES = ['Home', 'Near', 'Edge', 'Throne', 'Free', 'Hidden'], LON = [0, 0.1, 0.15, 0.3, 0.12, 0.4], OWN = [0, 0, 1, 1, -1, 1]
const at = (t: number) => [Math.cos(LON[t]), 0, Math.sin(LON[t])] as const
interface Opt { label: string; note?: string; price?: string; orders: [number, number, number][] }
function card(kind: number, subject: number, place: number, opts: Opt[], seat: object = {}): [History, CardModel] {
  const orderStart = [0], all = opts.flatMap((o) => { orderStart.push(orderStart[orderStart.length - 1] + o.orders.length); return o.orders })
  const h = {
    years: 100, snapshotInterval: 10, snapshotCount: 11, events: [], settlements: NAMES.map((name, id) => ({ id, name, people: 0, cell: id })), polity: Int16Array.from({ length: 66 }, (_, i) => OWN[i % 6]), population: new Float32Array(66).fill(100),
    wars: { count: 0, attacker: [], defender: [], startYear: [], endYear: [], kind: [] }, rulers: [],
    polities: [{ name: 'Us', capitals: [0], capitalYears: [0] }, { name: 'Them', capitals: [3], capitalYears: [0] }],
    seat: { seat: { from: 50, id: 0, kind: 0 }, ...seat, decisions: { count: 1, year: [100], kind: [kind], polity: [0], subject: [subject], place: [place], info: [0], optStart: [0, opts.length], orderStart, orderKind: all.map((x) => x[0]), orderActor: all.map((x) => x[1]), orderTarget: all.map((x) => x[2]) } },
  } as unknown as History
  return [h, { title: 'T', situation: 'S.', options: opts.map((o, option) => ({ option, label: o.label, note: o.note ?? '', stakes: { win: '', price: o.price ?? '', likely: '' } })) } as unknown as CardModel]
}
const places = (...x: Parameters<typeof card>) => cardPlaces(card(...x)[0], 0, card(...x)[1], at)

describe('the map beside a card', () => {
  it('a war opens at the front: the enemy’s seat and our town nearest to it; the capital is a tap away', () => {
    const p = places(K.Opening, 1, 3, [{ label: 'Strike', orders: [[O.War, 0, 1]] }, { label: 'Stay out', orders: [] }, { label: 'Offer a match', orders: [[O.Marry, 0, 1]] }])
    expect([p.us, p.them]).toEqual([0, 1])
    expect(p.views.map((v) => v.label)).toEqual(['Front', 'Capital'])
    expect(p.views[0].towns).toEqual([3, 1])
    expect(p.options[0].line).toEqual({ from: 1, to: 3, war: true })
    expect(p.options[0].towns).toEqual([2, 5])
    expect(p.options[1]).toEqual({ marks: [], line: null, towns: [] })
    expect(p.options[2]).toMatchObject({ marks: [{ town: 3, kind: 'tie' }], line: { from: 0, to: 3, war: false } })
  })
  it('a matter of the court opens at the capital', () => {
    const p = places(K.Heir, 0, 0, [{ label: 'Wait', orders: [] }])
    expect(p.views).toEqual([{ label: 'Home', towns: [0, 1], centre: 0 }])
    expect(p.them).toBe(-1)
  })
  it('a free town: the march goes to it; walls and a town given up are marked where they are', () => {
    expect(places(K.FreeTown, 4, 4, [{ label: 'March on Free', orders: [[O.March, 0, 4]] }]).options[0].line).toEqual({ from: 1, to: 4, war: true })
    const p = places(K.Rival, 1, 3, [{ label: 'Give up Near', orders: [[O.CedeTown, 0, 1]] }, { label: 'Wall Near', orders: [[O.Fortify, 1, -1]] }])
    expect(p.options[0].marks).toEqual([{ town: 1, kind: 'lost', tag: 'given up' }])
    expect(p.options[1].marks).toEqual([{ town: 1, kind: 'hold', tag: '' }])
    expect(p.views[0].towns).toContain(1) // (at stake: in sight from the start)
  })
  it('a town of theirs is marked only where the card’s words name it', () => {
    const at5 = (label: string) => places(K.Rival, 1, 3, [{ label, orders: [[O.Reprisal, 0, 5]] }]).options[0].marks
    expect(at5('Burn Hidden')).toEqual([{ town: 5, kind: 'strike', tag: '' }])
    expect(at5('Send the riders')).toEqual([{ town: 3, kind: 'strike', tag: '' }]) // (the realm alone)
  })
  it('a network’s map shows the court’s town and our open houses, and a new house only where the option names the town', () => {
    const net = { network: { town: 1, venues: [{ town: 1, kind: 0, opened: 60, closed: -1 }, { town: 5, kind: 0, opened: 60, closed: 80 }, { town: 2, kind: 0, opened: 120, closed: -1 }] } }
    const p = places(K.NetVenue, 1, 3, [{ label: 'Open a tavern at Free', orders: [[O.NetVenue, 0, 4 * 8]] }, { label: 'Open a house', orders: [[O.NetVenue, 0, 2 * 8]] }, { label: 'Look for someone', orders: [[O.NetInformer, 0, 8]] }], net)
    expect(p.marks.map((m) => m.town)).toEqual([3, 1])
    expect(p.options[0].marks.map((m) => m.town)).toEqual([4])
    expect(p.options[1].marks).toEqual([])
    expect(p.options[2].marks).toEqual([])
    expect(p.them).toBe(-1)
  })
})
