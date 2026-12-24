// Lane Y1: which moments of the seat's wars become scenes (scenes.ts), their words, the replay's cut, and their place before the card.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BattleKind, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History, SeatOptions, World } from '../../../contract.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { battleTitle, fromOurSide } from '../../battleFormat.ts'
import { buildTimeline, decisiveCut, pivotOf, revealedAt } from '../../battleTimeline.ts'
import type { DecisionCard } from '../decisionCard.ts'
import { createSeatController } from '../seatController.ts'
import { warReport } from './warEnd.ts'
import { SCENE, moments, sceneAt, sceneWords, scenesOf, seatRealmAt } from './scenes.ts'

// (play-test #5's link: strike East Gufal in 709, King Ensar falls the year after, played on by the court)
const O = '702:choice:0:0;702:march:0:67;702:choice:0:8;702:faith:0:10;706:choice:0:16;706:designate:0:678;706:choice:0:26;706:fortify:19;710:choice:0:32;710:war:0:2'
let w: World, h: History, live: History
const run = (years: number) => simulateHistory(w, { ...resolveRun('realistic', { presetVersion: 4 }).historyOptions, years, seat: decodeSeat('polity:0:700:amb=1')!, orders: decodeOrders(O) })
beforeAll(() => { w = generateWorld(1234, { subdivisions: 48 }); live = run(710); h = run(900) }, 900000)

describe('the choice of scenes', () => {
  it('the king who falls in the war the player chose is the scene before the card of that year', () => {
    const s = sceneAt(live, 710)!
    expect(s.kind).toBe('king')
    expect(live.rulers![s.reign].name).toBe('Ensar')
    expect(s.battle).toBeGreaterThanOrEqual(0)
    const x = sceneWords(live, s, 710)
    expect(x.headline).toBe('King Ensar falls in battle')
    expect(x.rows.map((r) => r.label)).toEqual(expect.arrayContaining(['The battle', 'The cost', 'The fallen', 'The map', 'Your choice']))
    expect(x.rows.find((r) => r.label === 'Your choice')!.text).toMatch(/East Gufal.*you chose to strike.* in 709/)
  })
  it('what stands before the turning point does not tell the end', () => {
    for (const s of scenesOf(h, 900)) {
      const x = sceneWords(h, s, 900)
      expect(`${x.eyebrow} ${x.title} ${x.before}`).not.toMatch(/\b(won|lost|falls|fell|killed|taken|ours now|defeat|victor)/i)
      if (s.kind === 'battle') expect(x.headline).toMatch(/^The day is (ours|lost)$/)
      for (const t of [x.headline, ...x.rows.map((r) => r.text)]) expect(t).not.toMatch(/undefined|NaN|\bnull\b|\.\./)
    }
  })
  it('merge r6d: a war’s end reads the same on the result screen as in the card’s report', () => {
    // (every war of the world, from both sides)
    let n = 0
    for (let w0 = 0; w0 < h.wars.count; w0++) for (const p of [h.wars.attacker[w0], h.wars.defender[w0]]) {
      const rep = warReport(h, p, w0)
      if (!rep) continue
      const s = moments(h, p, rep.year - 1, rep.year).find((m) => m.kind === 'warEnd' && m.war === w0)
      if (!s) continue
      const x = sceneWords(h, s, 900)
      expect(rep.title.startsWith(x.headline)).toBe(true)
      expect(x.result).toBe(rep.result)
      n++
    }
    expect(n).toBeGreaterThan(3)
  })
  it('at most one between two cards, two in a war but for the greatest, and each worth it', () => {
    const all = scenesOf(h, 900), cards = [...new Set(Array.from(h.seat!.decisions.year))]
    for (let i = 1; i < all.length; i++) expect(cards.some((y) => y >= all[i - 1].year && y < all[i].year)).toBe(true)
    const by = new Map<number, number>()
    for (const s of all) {
      expect(s.score).toBeGreaterThanOrEqual((by.get(s.war) ?? 0) >= SCENE.perWar ? SCENE.always : SCENE.floor)
      by.set(s.war, (by.get(s.war) ?? 0) + 1)
      expect([h.wars.attacker[s.war], h.wars.defender[s.war]]).toContain(seatRealmAt(h, s.year))
    }
  })
  it('a later pause keeps the scenes already shown', () => {
    const key = (s: { kind: string; year: number; battle: number }) => `${s.year} ${s.kind} ${s.battle}`
    const all = scenesOf(h, 900).map(key)
    const cards = [...new Set(Array.from(h.seat!.decisions.year))]
    for (const y of cards.filter((_, i) => i % 4 === 0)) { const some = scenesOf(h, y).map(key); expect(all.slice(0, some.length)).toEqual(some) }
  })
  it('a skirmish and a quiet war stay text; without a seat there is none', () => {
    const ms = moments(h, 0, 700, 900)
    expect(ms.some((m) => m.score < SCENE.floor)).toBe(true)
    expect(sceneAt({ ...h, seat: undefined } as History, 800)).toBeNull()
  })
})

describe('the replay in a scene', () => {
  it('plays the decisive minutes in 7 to 13 seconds, the turning point among them', () => {
    let n = 0
    for (let b = 0; b < h.battles.count; b++) {
      const tl = buildTimeline(h, w, b), c = decisiveCut(tl), p = pivotOf(tl).t
      expect(c.from).toBeLessThan(p - 0.2)
      expect(c.to).toBeGreaterThan(p + 0.8)
      let t = c.from, s = 0
      while (t < c.to && s < 60) { t += c.rate(t) / 50; s += 0.02 }
      expect(Math.abs(s - c.seconds)).toBeLessThan(0.3)
      expect(c.seconds).toBeGreaterThan(6)
      expect(c.seconds).toBeLessThan(13)
      expect(revealedAt(tl, c.from)).toBe(false)
      expect(revealedAt(tl, p)).toBe(true)
      n++
    }
    expect(n).toBeGreaterThan(10)
    expect(h.battles.kind.some((k) => k === BattleKind.Siege)).toBe(true)
    expect(battleTitle(h, 0).length).toBeGreaterThan(5)
  })
  it('is told from our side', () => {
    expect(fromOurSide('The attackers turn the flank', true, 'the men of Gufal')).toBe('our men turn the flank')
    expect(fromOurSide('The attackers turn the flank', false, 'the men of Gufal')).toBe('the men of Gufal turn the flank')
    expect(fromOurSide('A wing of the attackers goes over to the enemy', false, 'the men of Gufal')).toBe('A wing of the men of Gufal goes over to us')
    expect(fromOurSide('A wing of the attackers goes over to the enemy', true, 'the men of Gufal')).toBe('A wing of our men goes over to the enemy')
    expect(fromOurSide("the attackers' numbers told", true, 'the men of Gufal')).toBe('our men’s numbers told')
    expect(fromOurSide("the attackers' numbers told", false, 'the men of Gufal')).toBe('Gufal’s numbers told')
  })
})

describe('the scene comes before the summary and the card', () => {
  it('waits for the player, then the reign told, then the card; with none shown the card comes as before', () => {
    vi.useFakeTimers()
    for (const shown of [true, false]) {
      const log: string[] = []
      let go: (() => void) | null = null
      const card = {
        open: false, hide() {},
        show(_h: History, d: number) { log.push(`card ${live.seat!.decisions.year[d]}`) },
        message(title: string, _t: string, buttons: { run: () => void }[] | null) { log.push(title); buttons?.[0].run() },
      } as unknown as DecisionCard
      const ctl = createSeatController({
        card, post: () => {}, replaceHistory: () => {}, year: () => 1e9, getOrders: () => [], setOrders: () => {}, setUrlParam: () => {}, flyTo: () => {}, watchYears: (y) => y, progress: () => {},
        playScene: (_x, s, done) => { log.push(`scene ${s.kind}`); if (shown) go = done; return shown },
      })
      ctl.start(live.seat!.seat as SeatOptions)
      log.length = 0
      const D = live.seat!.decisions
      ctl.onPause(live, 0, [...Array(D.count).keys()].filter((d) => D.year[d] === 710), false)
      vi.advanceTimersByTime(1000)
      if (shown) { expect(log).toEqual(['scene king']); go!(); vi.advanceTimersByTime(1000) }
      expect(log[0]).toBe('scene king')
      expect(log.some((x) => x.startsWith('The reign of King Ensar'))).toBe(true)
      expect(log[log.length - 1]).toBe('card 710')
    }
    vi.useRealTimers()
  })
})
