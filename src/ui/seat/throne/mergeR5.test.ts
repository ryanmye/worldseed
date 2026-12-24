// Merge r5: no name with a digit in it, the crowned name, the free town's words, risks from the real chance, how grave a small town's
// rising is, and the ambition's progress.
import { describe, expect, it } from 'vitest'
import { AmbitionKind, DecisionKind, OrderKind, OrderStatus, SeatOptionKey as K } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { calledAt, heirName } from './heirs.ts'
import { storyWords } from '../stories.ts'
import { ambitionLine } from './ambition.ts'
import { freeTownWords, smallTownWords } from './freeTown.ts'
import { fightRisk, marchRisk, strengthWords } from './warWords.ts'

const ruler = (name: string, dynasty: number, acceded: number, born: number, x: object = {}) => ({ id: 0, name, dynasty, polity: 0, acceded, ended: -1, born, female: false, regnal: 1, predecessor: -1, parent: -1, how: 1, end: 0, ...x })

describe('names of heirs', () => {
  it('a house with next to no syllables still names every child without a number, each its own name, always the same', () => {
    for (const names of [['Pila'], ['Tupum', 'Tum'], ['Thetel', 'Thete'], ['Orr'], ['Ba', 'Bab']]) {
      const make = (): History => ({ rulers: [...names.map((n, i) => ruler(n, 0, 100 + i, 80)), ruler('Mokora', 1, 90, 60)], dynasties: [{ name: names[0] }, { name: 'Mokora' }] }) as unknown as History
      const h = make(), seen = new Set<string>()
      for (let b = 200; b < 600; b++) { const n = heirName(h, 0, b, b % 2 === 0); expect(n).toMatch(/^\p{Lu}[\p{L}’'-]+$/u); seen.add(n) }
      expect(seen.size).toBe(400)
      const again = make()
      for (let b = 200; b < 600; b++) expect(heirName(again, 0, b, b % 2 === 0)).toBe(heirName(h, 0, b, b % 2 === 0))
    }
  })
  it('every house of three worlds names sixty children without a number (seed 1234 had "Pilas9" in 705)', () => {
    for (const seed of [1, 42, 1234]) {
      const h = simulateHistory(generateWorld(seed, { subdivisions: 48 }), { ...resolveRun('realistic', {}).historyOptions, years: 720 })
      for (const r of h.rulers ?? []) expect(r.name).not.toMatch(/\d/)
      const bad: string[] = []
      for (let y = 0; y < (h.dynasties?.length ?? 0); y++) for (let i = 0; i < 60; i++) { const n = heirName(h, y, 720 - i, i % 3 === 0); if (/\d/.test(n) || n.length < 2) bad.push(`${seed}:${y}:${n}`) }
      expect(bad).toEqual([])
    }
  }, 300000)
  it('someone of the house is called by the given name, and by the crowned one from the accession', () => {
    const h = { rulers: [ruler('Tika', 0, 100, 70), ruler('Belo', 0, 130, 105)], dynasties: [{ name: 'Tika' }] } as unknown as History
    expect(calledAt(h, 0, 105, false, 129)).toBe(heirName(h, 0, 105, false))
    expect(calledAt(h, 0, 105, false, 130)).toBe('Belo')
  })
})

/** Realm 0 with towns 0-2; town 3 is free. Decisions: [year, kind, subject, key, chosen]. */
function realm(ds: { year: number; kind: number; subject: number; key: number }[], x: { pop?: number; won?: boolean } = {}): History {
  const n = ds.length
  const orders = ds.flatMap((d, i) => [{ year: d.year + 1, kind: OrderKind.Choice, actor: 0, target: i * 8 }, ...(d.key === K.MarchOn ? [{ year: d.year + 1, kind: OrderKind.March, actor: 0, target: d.subject }] : [])])
  return {
    settlements: [0, 1, 2, 3].map((id) => ({ id })), structures: [], snapshotInterval: 1000, snapshotCount: 1, population: Float32Array.from([9000, 400, 300, x.pop ?? 350]), polity: Int16Array.from([0, 0, 0, -1]),
    orders, orderOutcomes: orders.map((o) => ({ status: o.kind === OrderKind.March && !x.won ? OrderStatus.Failed : OrderStatus.Fulfilled, year: o.year })),
    seat: { seat: { from: 700, ambitions: [AmbitionKind.Unify] }, polityAt: Int32Array.from([0, 0, 0]), ambitionYear: Int32Array.from([-1]), decisions: {
      count: n, year: ds.map((d) => d.year), kind: ds.map((d) => d.kind), polity: ds.map(() => 0), subject: ds.map((d) => d.subject), chosen: ds.map(() => 0), optStart: ds.map((_, i) => i).concat(n), optKey: ds.map((d) => d.key),
    } },
  } as unknown as History
}
const free = (year: number, key: number, subject = 3) => ({ year, kind: DecisionKind.FreeTown, subject, key })

describe('the free town card', () => {
  it('says what happened last time, and what the town would give us', () => {
    const say = (h: History) => freeTownWords(h, h.seat!.decisions.count - 1, 'Vemei', 'Ikaim')
    expect(say(realm([free(701, K.MarchOn), free(741, K.StayOut)]))).toMatch(/beaten before Vemei in 702.*third largest town of the realm/)
    expect(say(realm([free(701, K.MarchOn), free(741, K.StayOut)], { won: true }))).toMatch(/fell to our levies in 702, and has since slipped the crown/)
    expect(say(realm([free(701, K.StayOut), free(741, K.StayOut)]))).toMatch(/left it in peace/)
    expect(say(realm([{ year: 720, kind: DecisionKind.Revolt, subject: 3, key: K.Endure }, free(741, K.StayOut)]))).toMatch(/rose against Ikaim in 720/)
  })
  it('reads differently for six towns in a row', () => {
    const ds = [0, 1, 2, 3, 4, 5].map((i) => free(700 + i * 40, K.StayOut, i === 5 ? 3 : 100 + i))
    expect(new Set(ds.map((_, i) => freeTownWords(realm(ds.slice(0, i).concat(free(700 + i * 40, K.StayOut))), i, 'Vemei', 'Ikaim').slice(0, 30))).size).toBe(6)
  })
})

describe('risk and weight', () => {
  it('a march’s risk word follows its chance', () => {
    expect([0.92, 0.8, 0.6, 0.45, 0.2].map(marchRisk)).toEqual(['low', 'some', 'some', 'high', 'grave'])
  })
  it('fighting on against an enemy the card calls weaker is never a high risk', () => {
    for (let x = 0.05; x < 3; x += 0.05) if (/weaker|third|half|fraction/.test(strengthWords(x))) expect(['low', 'some']).toContain(fightRisk(x, false))
    expect(fightRisk(1, false)).toBe('high')
    expect(fightRisk(0.5, true)).toBe('grave')
  })
  it('a rising in a place of 76 people is a small matter; in a tenth of the realm it is grave', () => {
    expect(smallTownWords(realm([], { pop: 76 }), 3, 0, 800)).toBe('A small matter (76 of the realm’s 9,800 people)')
    expect(smallTownWords(realm([], { pop: 1000 }), 3, 0, 800)).toBe('')
  })
})

describe('the ambition line', () => {
  it('shows how far it has come where it is recorded, and says nothing it does not know in an older link', () => {
    const h = realm([])
    expect(ambitionLine(h, 702)).toMatch(/^Ambition: Unify the land: not yet\./)
    ;(h.seat as { ambitionAt?: Int32Array }).ambitionAt = Int32Array.from([0, 2, 3])
    expect(ambitionLine(h, 701)).toMatch(new RegExp(`^Ambition: Unify the land: 2 of ${SEAT.unifyTaken} towns won\\.`))
    expect(ambitionLine(h, 702)).toMatch(/: 3 of 8 towns won\./)
  })
})

describe('strangers of a seat’s stories', () => {
  it('no two stories of a seat share a name, whichever is told first', () => {
    const make = (): History => {
      const story = (start: number) => ({ id: 18, polity: 0, house: 0, reign: 0, start, end: start + 20, outcome: 2, data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], cards: [{ d: 0, stage: 0, key: 42, year: start, data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], effects: [] }] })
      return { rulers: [ruler('Amoka', 0, 100, 70), ruler('Osuli', 0, 130, 100), ruler('Temira', 0, 160, 130), ruler('Balgon', 0, 190, 160)], dynasties: [{ name: 'Amo' }], polities: [{ name: 'Tarsa', capitals: [], capitalYears: [] }], settlements: [], events: [],
        seat: { seat: { from: 200 }, stories: [200, 300, 400, 500, 600].map(story), decisions: { count: 0 } } } as unknown as History
    }
    const name = (h: History, i: number) => { const s = h.seat!.stories![i]; return storyWords(h, s, s.start).stranger(18, false) }
    const h = make(), xs = [0, 1, 2, 3, 4].map((i) => name(h, i)), g = make()
    expect(new Set(xs).size).toBe(5)
    expect([4, 2, 0, 3, 1].map((i) => name(g, i))).toEqual([4, 2, 0, 3, 1].map((i) => xs[i]))
  })
})
