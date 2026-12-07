// lane R3 (AI play-test 3, watch/UI): Esc closes the topmost thing only and leaves a followed realm last; Space is play /
// pause even on a focused button; a place is named as said in the year everywhere (landmark names, cards, lines; the
// globe labels use the same spokenName); "or follow one realm" picks the realm with the most people-years; a hazard's
// arrow only when the numbers read differently.
import { beforeAll, describe, expect, it } from 'vitest'
import { EventType, landmarkNameAt, landmarkTownAt, settlementNameAt, type History } from '../contract.ts'
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { describeEvent } from './format.ts'
import { landmarkNameSaid, townNameSaid } from './languageData.ts'
import { withEventNames } from './renamingData.ts'
import { politiesOf } from './politiesData.ts'
import { defaultRealm } from './story/realmFollow.ts'
import { arrow } from './seat/throne/hudModel.ts'
import { worksInProgress } from './seat/throne/callbacks.ts'

// ---------- a minimal DOM for shortcuts.ts (node environment) ----------
type Key = { key: string; target: unknown; shiftKey?: boolean }
let onKey: ((e: Key & { metaKey: boolean; ctrlKey: boolean; altKey: boolean; defaultPrevented: boolean; preventDefault(): void }) => void) | null = null
class FakeEl {
  isContentEditable = false
  tagName: string
  type: string
  attrs: Record<string, string>
  constructor(tagName: string, type = '', attrs: Record<string, string> = {}) {
    this.tagName = tagName
    this.type = type
    this.attrs = attrs
  }
  getAttribute(k: string) { return this.attrs[k] ?? null }
}
beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>
  g.HTMLElement = FakeEl
  g.HTMLInputElement = FakeEl
  g.window = { addEventListener: (_t: string, fn: typeof onKey) => { onKey = fn } }
})
function press(key: string, target: unknown = new FakeEl('BODY')): boolean {
  let prevented = false
  onKey!({ key, target, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, defaultPrevented: false, preventDefault: () => { prevented = true } })
  return prevented
}

describe('R3: keys', () => {
  it('Esc: the first that applies, the followed realm last; Space plays on a focused button, Enter presses it', async () => {
    const { addShortcut } = await import('./shortcuts.ts')
    const log: string[] = []
    let whyOpen = true, selected = true, realm = true
    addShortcut({ keys: ['Escape'], label: 'Esc', description: 'Why', group: 'Panels', first: true, run: () => { if (!whyOpen) return false; whyOpen = false; log.push('why') } })
    addShortcut({ keys: ['Escape'], label: 'Esc', description: 'realm', group: 'View', last: true, run: () => { if (!realm) return false; realm = false; log.push('realm') } })
    // (registered after the realm's, as the panels created later are: still before it)
    addShortcut({ keys: ['Escape'], label: 'Esc', description: 'deselect', group: 'Panels', run: () => { if (!selected) return false; selected = false; log.push('deselect') } })
    let plays = 0
    addShortcut({ keys: [' '], label: 'Space', description: 'Play', group: 'Timeline', run: () => { plays++ } })
    press('Escape')
    expect(log).toEqual(['why'])
    expect(realm).toBe(true)
    press('Escape')
    expect(log).toEqual(['why', 'deselect'])
    press('Escape')
    expect(log).toEqual(['why', 'deselect', 'realm'])
    // Space: a focused button, a checkbox, a chronicle row (role=button) do not take it; a text field does
    expect(press(' ', new FakeEl('BUTTON'))).toBe(true)
    expect(press(' ', new FakeEl('INPUT', 'checkbox'))).toBe(true)
    expect(press(' ', new FakeEl('LI', '', { role: 'button' }))).toBe(true)
    expect(plays).toBe(3)
    expect(press(' ', new FakeEl('INPUT', 'text'))).toBe(false)
    expect(plays).toBe(3)
  })
})

describe('R3: hazard arrows', () => {
  it('no arrow when the two numbers read the same', () => {
    const f = (x: number) => `${(x * 100).toFixed(1)}%`
    expect(arrow(0.0112, 0.0108, 0.0002, f)).toBe('')
    expect(arrow(0.02, 0.011, 0.0002, f)).toBe('▲ from 1.1%')
  })
})

let cache: History | null = null
const seeded = () => (cache ??= simulateHistory(generateWorld(7), { years: 1200, language: true, preset: 'dramatic' }))

describe('R3: one name for a place at a year', () => {
  it('landmarks, their lines and the works news name their town as said that year, never the written form beside it', { timeout: 900_000 }, () => {
    const h = seeded()
    const L = h.landmarks
    expect(L && L.count).toBeGreaterThan(0)
    let templated = 0, differs = 0
    for (let i = 0; i < L.count; i++) {
      const t = L.nameTemplate?.[i]
      if (!t || !t.includes('{town}')) continue
      templated++
      for (const y of [L.begunYear[i], Math.min(h.years, L.begunYear[i] + 150)]) {
        const town = landmarkTownAt(h, i, y)
        const said = townNameSaid(h, town, y), written = settlementNameAt(h, town, y)
        const n = landmarkNameSaid(h, i, y)
        expect(n).toContain(said)
        if (said !== written) {
          differs++
          expect(landmarkNameAt(h, i, y)).toContain(written) // (the contract's form: the written name)
          expect(n.includes(written) && !said.includes(written)).toBe(false)
        }
      }
    }
    expect(templated).toBeGreaterThan(0)
    expect(differs).toBeGreaterThan(0) // (the case the fix is for exists in this run)
    // the chronicle's landmark lines: the town named once, as said in the event's year
    let lines = 0
    for (const e of h.events) {
      if ((e.type as number) !== EventType.LandmarkBegun && (e.type as number) !== EventType.LandmarkCompleted) continue
      if (e.settlement < 0) continue
      const said = townNameSaid(h, e.settlement, e.year), written = settlementNameAt(h, e.settlement, e.year)
      const line = withEventNames(e.year, () => describeEvent(h, e))
      // (the written form as a word: a realm's or ruler's title may hold it inside a longer name, e.g. 'Tokotaubau' beside 'Tokotau')
      const asWord = new RegExp(`(^|[^\\p{L}])${written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u')
      if (said !== written && !said.includes(written)) expect(asWord.test(line), line).toBe(false)
      lines++
    }
    expect(lines).toBeGreaterThan(0)
    // (the throne's works news uses the same name: no commissioned work in a run without a seat)
    expect(worksInProgress(h, 0, h.years)).toEqual([])
  })
})

describe('R3: or follow one realm', () => {
  it('picks the realm with the most people-years over the run', { timeout: 900_000 }, () => {
    const h = seeded()
    const pd = politiesOf(h)!
    const p = defaultRealm(pd, 0, h.years)
    expect(p).toBeGreaterThanOrEqual(0)
    const area = (q: number) => {
      let v = 0
      for (let s = Math.max(0, pd.firstSnap[q]); s >= 0 && s <= pd.lastSnap[q] && s < pd.snapshotCount; s++)
        for (let k = pd.aliveOffsets[s]; k < pd.aliveOffsets[s + 1]; k++) if (pd.aliveId[k] === q) v += pd.alivePop[k]
      return v
    }
    const ap = area(p)
    for (let q = 0; q < pd.count; q++) {
      const x = pd.list[q]
      if ((x.endedYear >= 0 ? x.endedYear : h.years) < 50) continue
      expect(area(q)).toBeLessThanOrEqual(ap)
    }
    // the great power of its time: among the three most populous realms at the middle of its life
    const x = pd.list[p]
    const mid = Math.floor((x.foundedYear + (x.endedYear >= 0 ? x.endedYear : h.years)) / 2)
    const s = Math.min(pd.snapshotCount - 1, Math.floor(mid / pd.interval))
    const alive: [number, number][] = []
    for (let k = pd.aliveOffsets[s]; k < pd.aliveOffsets[s + 1]; k++) alive.push([pd.aliveId[k], pd.alivePop[k]])
    alive.sort((a, b) => b[1] - a[1])
    expect(alive.slice(0, 3).map((a) => a[0])).toContain(p)
  })
})
