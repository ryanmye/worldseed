// lane Z4: the world's story as threads (threads.ts) and the looks of its quiet stretches (glance.ts): deterministic; a realm of the
// cast that was told of has its fall told; a war told in chapters is told to its end; a caption only refers to what was told; a
// look is true of its years; a chapter is held only at the speeds it is kept at.
import { describe, expect, it } from 'vitest'
import { EventType, type History } from '../../contract.ts'
import { generateWorld, simulateHistory } from '../../sim/index.ts'
import { buildHistoryIndex, type HistoryIndex } from '../historyIndex.ts'
import { politiesOf, type PolitiesData } from '../politiesData.ts'
import { buildStaticDrama, type StaticDrama } from './drama.ts'
import { GLANCE, glanceFor } from './glance.ts'
import { beatHeld, beatKept, type StoryPlan } from './plan.ts'
import { buildRealmStory } from './realmFollow.ts'
import { castOf, deed, LINE_MAX, moreOfWar, realmsOf, threadLine, warEndOwed, warOf, withWar, worldStoryPlan, type Told } from './threads.ts'

let cache: { h: History; ix: HistoryIndex; sd: StaticDrama; pd: PolitiesData; plan: StoryPlan } | null = null
function seeded() {
  if (!cache) {
    const h = simulateHistory(generateWorld(7), { years: 1200 })
    const ix = buildHistoryIndex(h), sd = buildStaticDrama(ix), pd = politiesOf(h)!
    cache = { h, ix, sd, pd, plan: worldStoryPlan(ix, sd, pd) }
  }
  return cache
}
const T = EventType

describe('the world told as threads', { timeout: 600_000 }, () => {
  it('is the same every time, in year order, each entry once', () => {
    const { ix, sd, pd, plan } = seeded()
    const again = worldStoryPlan(ix, sd, pd)
    expect(Array.from(again.beatEntry)).toEqual(Array.from(plan.beatEntry))
    expect(plan.beatEntry.length).toBeGreaterThan(8)
    expect(new Set(plan.beatEntry).size).toBe(plan.beatEntry.length)
    for (let i = 1; i < plan.beatYear.length; i++) expect(plan.beatYear[i]).toBeGreaterThanOrEqual(plan.beatYear[i - 1])
  })
  it('tells the fall of every realm of the cast it told of, and of any other told of twice', () => {
    const { h, ix, sd, pd, plan } = seeded()
    const cast = castOf(h, pd, sd, ix.notableYear)
    const beats = Array.from(plan.beatEntry), ev = (n: number) => h.events[sd.rep[n]]
    let falls = 0
    for (let p = 0; p < pd.count; p++) {
      if (pd.list[p].endedYear < 0) continue
      const entry = sd.rep.findIndex((i, n) => i >= 0 && sd.score[n] > 0 && (h.events[i].type as number) === T.PolityEnded && h.events[i].value === p)
      if (entry < 0 || beats.filter((n) => sd.polA[n] === p || sd.polB[n] === p).length < (cast[p] ? 1 : 2)) continue
      falls++
      const b = beats.findIndex((n) => (ev(n).type as number) === T.PolityEnded && ev(n).value === p)
      expect(b, pd.names[p]).toBeGreaterThanOrEqual(0)
      expect(beatKept(plan, b, 1)).toBe(true)
    }
    expect(falls).toBeGreaterThan(0)
  })
  it('refers only to what was told, and ends the wars it tells', () => {
    const { h, ix, sd, pd, plan } = seeded()
    const cast = castOf(h, pd, sd, ix.notableYear), told: Told[] = []
    let again = 0
    const wars = new Map<number, string>()
    for (let b = 0; b < plan.beatEntry.length; b++) {
      if (!beatKept(plan, b, 1)) continue
      const i = sd.rep[plan.beatEntry[b]]
      const l = threadLine(h, pd, told, i, 'x', { cast, moreOf: (w) => moreOfWar(h, sd, plan, b, 1, w) })
      if (told.length === 0) expect(l?.again ?? false).toBe(false)
      if (l?.again) again++
      if (l) expect(l.text.length).toBeLessThanOrEqual(LINE_MAX)
      const w = warOf(h, h.events[i])
      const owed = warEndOwed(h, i, (q) => moreOfWar(h, sd, plan, b, 1, q))
      if (owed >= 0) expect(h.wars.endYear[owed]).toBeGreaterThanOrEqual(h.events[i].year)
      // (a war's start never says how it ends)
      if ([T.WarDeclared, T.CivilWar, T.OathBroken, T.HolyWar, T.SuccessionWar].includes(h.events[i].type as never)) expect(l?.text ?? '').not.toMatch(/ends (in|this)|comes out ahead|neither side|lasts until|bows|pays tribute/)
      if (w >= 0) wars.set(w, `${wars.get(w) ?? ''} ${l?.text ?? ''}${owed >= 0 ? ' ends (said in its year)' : ''}`)
      told.push({ event: i, year: h.events[i].year, text: `x ${l?.text ?? ''}` })
    }
    expect(again / told.length).toBeGreaterThan(0.5)
    expect(wars.size).toBeGreaterThan(0)
    const open = [...wars].filter(([w, text]) => h.wars.endYear[w] >= 0 && !/\bends\b/.test(text))
    expect(open.length / wars.size).toBeLessThan(0.35) // (a fall may close one in its own words)
    // nothing told: no "again", whatever the event
    for (let i = 0; i < h.events.length; i += 97) expect(threadLine(h, pd, [], i, '')?.again ?? false).toBe(false)
  })
  it('says of a realm only what happened to it', () => {
    const { h, pd } = seeded()
    const e = h.events.find((x) => (x.type as number) === T.WarDeclared)!
    const a = h.wars.attacker[e.value], d = h.wars.defender[e.value]
    expect(realmsOf(h, pd, e)).toEqual(expect.arrayContaining([a, d]))
    expect(deed(h, pd, a, e)).toBe(`made war on ${pd.names[d]} in ${e.year}`)
    expect(deed(h, pd, d, e)).toBe(`was attacked by ${pd.names[a]} in ${e.year}`)
  })
  it('keeps to a war followed from its caption', () => {
    const { h, ix, sd, pd, plan } = seeded()
    let n = 0
    for (const i of sd.rep) {
      const e = i >= 0 ? h.events[i] : null
      if (!e || (e.type as number) !== T.WarDeclared || h.wars.endYear[e.value] < e.year + 4 || n > 3) continue
      const rs = buildRealmStory(ix, h.wars.attacker[e.value], { drama: sd, plan })
      if (!rs || pd.list[h.wars.attacker[e.value]].endedYear >= 0) continue
      n++
      const q = withWar(h, rs.plan, rs.drama, rs.years, e.value, e.year)
      expect(q.beatEntry.length).toBe(q.beatMust!.length)
      for (let b = 1; b < q.beatYear.length; b++) expect(q.beatYear[b]).toBeGreaterThanOrEqual(q.beatYear[b - 1])
      expect(Array.from(q.beatEntry).some((x) => { const v = h.events[rs.drama.rep[x]]; return v && warOf(h, v) === e.value && ((v.type as number) === T.PeaceMade || (v.type as number) === T.WarBankrupt) })).toBe(true)
    }
    expect(n).toBeGreaterThan(0)
  })
  it('holds a chapter only at the speeds it is kept at', () => {
    const { plan } = seeded()
    expect(plan.beatHold).toBeDefined()
    for (let b = 0; b < plan.beatYear.length; b++) if (!plan.beatMust?.[b]) for (const k of [1, 4, 16]) if (beatHeld(plan, b, k)) expect(beatKept(plan, b, k)).toBe(true)
  })
})

describe('a look in a quiet stretch', { timeout: 600_000 }, () => {
  it('is within its years, is deterministic, and is of the realm asked for', () => {
    const { h, ix, pd } = seeded()
    let n = 0
    for (let y = 300; y < 1150; y += 50) {
      const g = glanceFor(h, pd, ix.trade, y, y + 30, new Set())
      expect(glanceFor(h, pd, ix.trade, y, y + 30, new Set())).toEqual(g)
      if (!g) continue
      n++
      expect(g.year).toBeGreaterThanOrEqual(y)
      expect(g.year).toBeLessThanOrEqual(y + 30)
      expect(g.text).not.toMatch(/undefined|NaN/)
      const p = 0, own = glanceFor(h, pd, ix.trade, y, y + 30, new Set(), [], new Set(), p)
      if (own) expect(pd.polity[Math.floor(own.year / pd.interval) * h.settlements.length + own.place]).toBe(p)
    }
    expect(n).toBeGreaterThan(8)
    expect(glanceFor(h, pd, ix.trade, 500, 500, new Set())).toBe(null)
    expect(GLANCE.least).toBeGreaterThan(GLANCE.lead)
  })
})
