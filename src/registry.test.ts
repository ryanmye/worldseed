// Registry tests (MASTER-PLAN §3, §4.2): EventType names and ids are unique. A duplicate key in the EventType literal is a
// tsc error, but a duplicate *id* is not, and a name repeated in another block (R4b RegimeChanged, R4c Concession) only
// shows up as one entry silently replacing the other; this test reads the source too, so neither can slip through.
import { describe, expect, it } from 'vitest'
import contractSource from './contract.ts?raw'
import * as contract from './contract.ts'
import { DeferenceCause } from './sim/history/rulers/deference.ts'
import {
  DECISION_KIND_COUNT, EventType, ORDER_KIND_COUNT, OrderKind, decodeOrders, describeDecisionKinds, describeOrderKinds, encodeOrders, orderKindReserved,
  type Order,
} from './contract.ts'

function literalKeys(src: string, name: string): string[] {
  const start = src.indexOf(`export const ${name} = {`)
  if (start < 0) throw new Error(`${name} not found`)
  const end = src.indexOf('} as const', start)
  const body = src.slice(start, end)
  return [...body.matchAll(/^\s+([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map((m) => m[1])
}

describe('EventType registry', () => {
  it('every EventType name appears once in the source literal', () => {
    const keys = literalKeys(contractSource, 'EventType')
    const seen = new Set<string>()
    const dup = keys.filter((k) => (seen.has(k) ? true : (seen.add(k), false)))
    expect(dup).toEqual([])
    expect(keys.slice().sort()).toEqual(Object.keys(EventType).sort())
  })

  it('every EventType id is used by one name only, and ids are non-negative integers', () => {
    const byId = new Map<number, string[]>()
    for (const [k, v] of Object.entries(EventType)) {
      expect(Number.isInteger(v) && v >= 0, k).toBe(true)
      byId.set(v, [...(byId.get(v) ?? []), k])
    }
    expect([...byId.values()].filter((names) => names.length > 1)).toEqual([])
  })
})

describe('shared enums (docs/REGISTRY.md)', () => {
  // Every exported enum object of contract.ts (a PascalCase const of numbers), plus DeferenceCause (rulers/deference.ts): no two
  // names share a value. Plans written in parallel reserve values in prose; this catches two lanes landing the same value.
  const enums = Object.entries({ ...contract, DeferenceCause } as Record<string, unknown>).filter(
    ([k, v]) => /^[A-Z][a-z]/.test(k) && v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v)
      && Object.values(v as object).length > 1 && Object.values(v as object).every((x) => typeof x === 'number'),
  ) as [string, Record<string, number>][]
  it('the scan sees the registry enums', () => {
    const names = enums.map(([k]) => k)
    for (const k of ['EventType', 'OrderKind', 'DecisionKind', 'GrievanceKind', 'UnrestPart', 'RivalryPart', 'ReignEnd', 'AccessionHow', 'SeatOptionKey', 'SeatEnd', 'AmbitionKind', 'CommanderFate', 'DeferenceCause']) expect(names, k).toContain(k)
  })
  it('no enum value is used by two names', () => {
    const dups: string[] = []
    for (const [name, o] of enums) {
      const by = new Map<number, string[]>()
      for (const [k, v] of Object.entries(o)) by.set(v, [...(by.get(v) ?? []), k])
      for (const [v, ks] of by) if (ks.length > 1) dups.push(`${name} ${v}: ${ks.join(', ')}`)
    }
    expect(dups).toEqual([])
  })
})

describe('reserved order and decision rows (R40)', () => {
  it('ORDER_KINDS is contiguous 0..143: 0–20, 22, 136 and 143 live, 21, 23–135 and 137–142 reserved placeholders with no encode key', () => {
    const K = describeOrderKinds()
    expect(K.length).toBe(ORDER_KIND_COUNT)
    expect(ORDER_KIND_COUNT).toBe(169)
    K.forEach((k, i) => expect(k.kind).toBe(i))
    expect(K.filter((k) => !k.reserved).map((k) => k.kind)).toEqual(Object.values(OrderKind))
    for (const k of K.filter((x) => x.reserved)) {
      expect(k.key).toBe('')
      expect(k.years).toBe(0)
      expect(orderKindReserved(k.kind)).toBe(true)
      expect(k.reservedFor?.length).toBeGreaterThan(0)
    }
    // registry spot checks (§3.2)
    expect(K[10].key).toBe('choice') // (seat-mode step 3: live)
    expect(K[11].key).toBe('renounce') // (seat-mode steps 8, 9, 13: live)
    expect(K[22].key).toBe('betray')
    expect(K[21].reservedFor).toBe('seat-mode: Charter') // (until city-states lands)
    expect(K[30].reservedFor).toBe('riots: Crackdown')
    expect(K[41].reservedFor).toBe('character-mode: PChoice')
    expect(K[59].reservedFor).toBe('migration: Gates')
    expect(K[62].reservedFor).toBe('modern-ideologies: Franchise')
    expect(K[68].reservedFor).toBe('infrastructure: BuildLine')
    expect(K[71].reservedFor).toBe('world-builder-divine: Portent')
    expect(K[82].reservedFor).toBe('world-builder-divine: Curse')
    expect(K[83].reservedFor).toBe('religious-evolution: Council')
    expect(K[84].reservedFor).toBe('barriers: Brink')
    expect(K[85].key).toBe('nethouse') // (lane sn0: the shadow network)
    expect([K[86].key, K[90].key]).toEqual(['netdoor', 'nethost']) // (lane z3)
    expect(K[112].key).toBe('nethand')
    expect(K[117].reservedFor).toBe('shadow-network')
    expect(K[118].reservedFor).toBe('throne arcs')
    expect([K[120].key, K[121].key]).toEqual(['exilerises', 'exilehome']) // (lane tsB: T5, T11)
    expect(K[122].reservedFor).toBe('throne arcs')
    expect(K[126].reservedFor).toBe('shadow-network: NetConfide')
    expect(K[135].reservedFor).toBe('battles-fiction')
    expect(K[142].reservedFor).toBe('battles-fiction')
    expect(K[143].key).toBe('commission') // (lane N3c)
    expect(K[136].key).toBe('recall') // (lane R5: battles-fiction's Recall, live)
    expect(K[155].key).toBe('march') // (lane W1)
    expect([156, 157, 158, 159].map((k) => K[k].key)).toEqual(['buypeace', 'cede', 'dowry', 'reprisal']) // (lane Y2)
    expect(K[144].reservedFor).toBe('throne lanes')
    expect(K[137].reservedFor).toBe('battles-fiction')
  })

  it('a reserved kind never encodes to a key, never decodes, and is SystemOff', () => {
    const o: Order = { year: 10, kind: 30 as Order['kind'], actor: 1, target: 2 }
    expect(encodeOrders([o])).toBe('10:30:1:2')
    expect(decodeOrders('10:30:1:2')).toEqual([])
    expect(decodeOrders('10::1:2')).toEqual([])
  })

  it('DecisionKind table is contiguous 0..130: 0–17 seat-mode (live), 18–79 and 86–101 reserved, 80–85 throne stories (live), 102–112 surfacing, 113 patronage and 114 recall (live), 115–124 reserved, 125 free town, 126 ambition, 127 rival, 128 war under way, 129 reckoning and 130 tidings (live)', () => {
    const D = describeDecisionKinds()
    expect(D.length).toBe(DECISION_KIND_COUNT)
    expect(DECISION_KIND_COUNT).toBe(131)
    D.forEach((d, i) => { expect(d.kind).toBe(i); if (i < 18 || (i >= 80 && i < 86) || [56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 72, 74, 75, 76].includes(i) || (i >= 102 && i < 115) || i >= 125) { expect(d.reserved).toBeUndefined(); expect(d.key.length).toBeGreaterThan(0) } else { expect(d.reserved).toBe(true); expect(d.reservedFor?.length).toBeGreaterThan(0) } })
    expect(D[0].key).toBe('warOnUs')
    expect(D[17].key).toBe('idea')
    expect(D[18].reservedFor).toBe('court-politics: Estates')
    expect(D[25].reservedFor).toBe('tech-tree: BanIdea')
    expect(D[45].reservedFor).toBe('migration: Borders')
    expect(D[47].reservedFor).toBe('modern-ideologies: Franchise')
    expect(D[50].reservedFor).toBe('future-politics: Mandate')
    expect(D[53].reservedFor).toBe('infrastructure: Infrastructure')
    expect(D[54].reservedFor).toBe('religious-evolution: Doctrine')
    expect(D[55].reservedFor).toBe('barriers: Brink')
    expect(D[80].key).toBe('storyCourt') // (lane ts0)
    expect(D[85].key).toBe('storyRealm')
    expect(D[86].reservedFor).toBe('shadow-network: NetConfide')
    expect(D[94].reservedFor).toBe('battles-fiction: Relief')
    expect(D[102].key).toBe('default')
    expect(D[112].key).toBe('houses')
    expect(D[113].key).toBe('patronage')
    expect(D[114].key).toBe('recall') // (lane R5)
    expect(D[125].key).toBe('freeTown') // (lane W1)
    expect([D[126].key, D[127].key]).toEqual(['ambition', 'rival']) // (lane Y2)
  })
})
