import { describe, expect, it } from 'vitest'
import { PRESET_URL_KEYS } from '../sim/history/presets.ts'
import { continues, createSaves, runLink, RUN_KEYS, type SavedGame, type Store } from './saves.ts'

function memory(limit = Infinity): Store & { m: Map<string, string> } {
  const m = new Map<string, string>()
  return { m, get length() { return m.size }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, removeItem: (k) => void m.delete(k),
    setItem: (k, v) => { if (v.length > limit) throw new DOMException('full', 'QuotaExceededError'); m.set(k, v) } }
}
const L = '?seed=7&seat=polity%3A2%3A900&lang=1&v=5&preset=dramatic'
const game = (id: string, link: string, updated: number, x: Partial<SavedGame> = {}): SavedGame => ({ v: 1, id, link: runLink(link), created: 1, updated, year: 950, seed: 7, polity: 2, realm: 'Oru', ruler: 'Queen Ane', line: 'x', over: false, ...x })

describe('a saved game', () => {
  it('is its run: the view is left out, every rules switch is kept, in one order', () => {
    expect(runLink(`?follow=1&o=901%3Awar%3A2%3A3&year=950&lon=3&${L.slice(1)}&battles=0`)).toBe(runLink(`${L}&battles=0&o=901:war:2:3`))
    expect(runLink(`${L}&year=950&play=0`)).toBe(runLink(L))
    for (const k of PRESET_URL_KEYS) expect(RUN_KEYS).toContain(k)
    for (const k of ['seed', 'seat', 'o', 'c', 'lang', 'sub', 'scn']) expect(RUN_KEYS).toContain(k)
  })
  it('is played on by a link with more orders, not by a fork, another world or a shorter one', () => {
    const a = `${L}&o=1:a;2:b`
    expect(continues(a, `${L}&o=1:a;2:b;3:c`)).toBe(true)
    expect(continues(a, a)).toBe(true)
    expect(continues(a, `${L}&o=1:a`)).toBe(false)
    expect(continues(a, `${L}&o=1:a;2:x;3:c`)).toBe(false)
    expect(continues(a, `${L}&o=1:a;2:bb`)).toBe(false)
    expect(continues(a, `${L.replace('v=5', 'v=6')}&o=1:a;2:b`)).toBe(false)
  })
})
describe('the store', () => {
  it('lists newest first, finds the game a link plays on, and offers the last one not over', () => {
    const s = createSaves(memory())
    s.put(game('a', `${L}&o=1:a`, 1)); s.put(game('b', `${L}&o=1:a;2:b`, 2)); s.put(game('c', '?seed=9&seat=polity:1:700', 3, { over: true }))
    expect(s.list().map((g) => g.id)).toEqual(['c', 'b', 'a'])
    expect(s.match(`${L}&o=1:a;2:b;3:c`)?.id).toBe('b')
    expect(s.match(`${L}&o=1:z`)).toBeNull()
    expect(s.latest()?.id).toBe('b')
    const gone = s.remove('b')!
    expect(s.latest()?.id).toBe('a')
    s.put(gone)
    expect(s.latest()).toEqual(gone)
  })
  it('leaves out broken entries and survives a full, blocked or missing storage', () => {
    const m = memory()
    m.m.set('worldseed.game.x', '{"v":1'); m.m.set('worldseed.game.y', '{"v":1,"id":"y","link":"javascript:1"}'); m.m.set('worldseed.game.z', 'null'); m.m.set('other', '1')
    expect(createSaves(m).list()).toEqual([])
    const full = createSaves(memory(10))
    expect(full.put(game('a', L, 1))).toBe(false)
    expect(full.working).toBe(false)
    const none = createSaves(null)
    expect(none.put(game('a', L, 1))).toBe(false)
    expect(none.list()).toEqual([])
    expect(none.match(L)).toBeNull()
  })
  it('goes out as one copy and comes back, keeping the newer of two', () => {
    const a = createSaves(memory()), b = createSaves(memory())
    a.put(game('a', `${L}&o=1:a`, 5)); a.put(game('b', L, 6))
    b.put(game('a', `${L}&o=1:a;2:b`, 9))
    expect(b.bring(a.copy())).toBe(1)
    expect(b.get('a')?.updated).toBe(9)
    expect(b.list()).toHaveLength(2)
    expect(b.bring('hello')).toBe(-1)
    expect(b.bring('{"worldseed":1,"link":"?seed=1"}')).toBe(-1)
  })
})
