// lane W5 (AI play-test 4): temperaments told, one name and a distinct colour for the relief, a defection that names the sides,
// the losers' numbers, the replay's turning point; the `musters` term (both presets from link version 4).
import { beforeAll, describe, expect, it } from 'vitest'
import { generateWorld, simulateHistory } from '../sim/index.ts'
import { BattleCourse, BattleFactor, BattleKind, CommanderTrait, EventType } from '../contract.ts'
import type { History, World } from '../contract.ts'
import { PRESET_PARAMS, presetParams } from '../sim/history/presets.ts'
import { BATTLE, BATTLE_TERMS } from '../sim/history/battles/params.ts'
import { musterOf } from '../sim/history/battles/system.ts'
import { NUMBERS, RELIEF_MIN_DELTA_E, battleSummary, battleTurn, captainWords, chanceWords, decidingRows, describeBattle, describeBattleEvent, factorClause, factorNoun, reliefColour, reliefLeft, reliefName, sideColours, temperClauses, turnClause, worstDeltaE } from './battleFormat.ts'
import { politiesOf } from './politiesData.ts'
import { blockAt, buildTimeline, momentAt, pivotOf, rateAt, reliefAt } from './battleTimeline.ts'
import type { BlockPose } from './battleTimeline.ts'
import { explain } from './why/explain.ts'
import { plainText, whyProse } from './why/prose.ts'

const rgb = (s: string): [number, number, number] => {
  const m = /^#(..)(..)(..)$/.exec(s)
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)]
  const r = /(\d+)\D+(\d+)\D+(\d+)/.exec(s)!
  return [Number(r[1]), Number(r[2]), Number(r[3])]
}

describe('lane W5: pure pieces', () => {
  it('chances in words', () => {
    expect(chanceWords(0.012)).toBe('perhaps 1 chance in 100')
    expect(chanceWords(0.08)).toBe('perhaps 8 chances in 100')
    expect(chanceWords(0.002)).toBe('less than 1 chance in 100')
  })
  it('the relief tells apart from both sides in every kind of sight; its own colour is kept when it does', () => {
    // (play-test 4: a dark blue relief beside cyan attackers)
    const hues = [0, 45, 90, 135, 180, 225, 270, 315]
    const css = (h: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - 0.7 * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) }; return `rgb(${f(0)}, ${f(8)}, ${f(4)})` }
    const all = hues.flatMap((h) => [css(h, 0.35), css(h, 0.6)])
    for (const a0 of all) for (const d0 of all) {
      const [a, d] = sideColours(a0, d0)
      const j = reliefColour('rgb(30, 60, 140)', a, d)
      expect(Math.min(worstDeltaE(rgb(j), rgb(a)), worstDeltaE(rgb(j), rgb(d))), `${a} ${d} -> ${j}`).toBeGreaterThanOrEqual(RELIEF_MIN_DELTA_E)
    }
    const [r, g] = sideColours('rgb(214, 70, 70)', 'rgb(70, 214, 70)'), k = sideColours('rgb(150, 110, 40)', 'rgb(90, 130, 40)')
    for (const [x, y] of [[r, g], k]) expect(worstDeltaE(rgb(x), rgb(y))).toBeGreaterThanOrEqual(25)
    expect(reliefColour('#ffd21f', '#4a7fd6', '#1f1f1f')).toBe('#ffd21f')
  })
  it('musters: set by both presets from link version 4, not by older links; without it the display clamps, with it a share of the people and no 5,000', () => {
    expect(BATTLE_TERMS.musters).toBe(false)
    for (const p of ['realistic', 'dramatic'] as const) {
      expect(PRESET_PARAMS[p].battleTerms?.musters, p).toBe(true)
      for (const v of [2, 3]) expect(presetParams({ preset: p, presetVersion: v }).battleTerms?.musters, `${p} v${v}`).toBeUndefined()
    }
    expect(PRESET_PARAMS.off.battleTerms).toBeUndefined()
    const ps = { pMass: [700, 200000], pPop: [7500, 90000] } as unknown as Parameters<typeof musterOf>[0]
    expect([musterOf(ps, 0, 1, false), musterOf(ps, 1, 1, false)]).toEqual([50, 5000])
    expect(musterOf(ps, 0, 1, true)).toBeCloseTo(BATTLE.musterFloor * 7500, 9)
    expect(musterOf(ps, 1, 1, true)).toBeCloseTo(10000, 9)
  })
  it('musters changes the recorded sizes and nothing else', () => {
    const run = (musters: boolean) => { const saved = BATTLE_TERMS.musters; BATTLE_TERMS.musters = musters; try { return simulateHistory(generateWorld(1), { years: 1400, preset: 'dramatic', presetVersion: 3 }) } finally { BATTLE_TERMS.musters = saved } }
    const a = run(false), b = run(true)
    expect(b.population).toEqual(a.population)
    expect(b.wars).toEqual(a.wars)
    expect(b.commanders).toEqual(a.commanders)
    expect(b.events.length).toBe(a.events.length)
    for (const k of ['winner', 'dead', 'flags', 'hours', 'pWin', 'site', 'course'] as const) expect(b.battles[k]).toEqual(a.battles[k])
    expect(b.battles.menA).not.toEqual(a.battles.menA)
  }, 900000)
})

describe('lane W5: a Dramatic history', () => {
  let h: History, w: World
  beforeAll(() => { w = generateWorld(1); h = simulateHistory(w, { years: 2000, preset: 'dramatic', language: true }) }, 900000)
  const land = () => Array.from({ length: h.battles.count }, (_, b) => b).filter((b) => h.battles.kind[b] !== BattleKind.Naval)
  const eventOf = (b: number) => h.events.findIndex((e) => e.type === EventType.BattleFought && e.value === b)
  const why = (b: number) => plainText(whyProse(h, explain(h, `event:${eventOf(b)}`)))

  it('temperaments stand in the summary, the chronicle and the Why', () => {
    let told = 0, bore = 0
    for (const b of land()) {
      const cs = [h.battles.cmdA[b], h.battles.cmdD[b]].filter((c) => c >= 0 && h.commanders.trait![c] !== CommanderTrait.Steady)
      const rows = battleSummary(h, b), sum = rows.map((r) => r[1]).join('\n'), txt = describeBattle(h, b)
      for (const c of cs) { expect(sum).toContain(captainWords(h, c)); expect(txt).toContain(captainWords(h, c)); told++ }
      if (temperClauses(h, b).length) { bore++; expect(rows.some((r) => r[0] === 'Captains')).toBe(true) }
      if (cs.length && told < 60 && eventOf(b) >= 0) expect(why(b)).toContain(captainWords(h, cs[0]))
      expect(txt + sum).not.toMatch(/undefined|NaN|\b1 chances/)
    }
    expect(told).toBeGreaterThan(50)
    expect(bore).toBeGreaterThan(20)
  })

  it('the relief: one name, counted, and in the Why whether or not it decided', () => {
    let n = 0, late = 0
    for (const b of land()) {
      const t = battleTurn(h, b)
      if (!t || t.kind !== 'joined') continue
      n++
      const name = reliefName(h, b)
      expect(name).toBe(`the relief from ${politiesOf(h)!.names[h.battles.third![b]]}`)
      const e = h.events.find((x) => x.type === EventType.BattleJoined && x.value === b)!
      expect(describeBattleEvent(h, e)).toContain(name)
      expect(describeBattle(h, b)).toContain(name)
      if (eventOf(b) >= 0) expect(why(b).toLowerCase()).toContain(name.toLowerCase())
      if (!t.forWinner) { late++; expect(turnClause(h, b)).toMatch(/(attackers|defenders) lost the day all the same$/) }
      const tl = buildTimeline(h, w, b)
      expect(reliefAt(tl, 0)).toBeNull()
      expect(reliefAt(tl, tl.seconds)).toBeCloseTo(reliefLeft(h, b), 9)
      expect(tl.moments.some((m) => m.text.toLowerCase().startsWith(name.toLowerCase()))).toBe(true)
    }
    expect(n).toBeGreaterThan(0)
    expect(late).toBeGreaterThan(0)
  })

  it('a defection names the two sides of the battle and who lost the day', () => {
    let n = 0
    for (const e of h.events) {
      if (e.type !== EventType.WingDefected) continue
      n++
      const b = e.value, B = h.battles, names = politiesOf(h)!.names
      const loser = names[B.winner[b] === 0 ? B.defender[b] : B.attacker[b]]
      const s = describeBattleEvent(h, e)!
      expect(s).toContain(`the host of ${names[B.third![b]]}`)
      expect(s).toContain(`${loser} lost the day`)
      expect(turnClause(h, b)).toMatch(/turned the day|already winning|won the day all the same/)
    }
    expect(n).toBeGreaterThan(0)
  })

  it('numbers that lost did not tell', () => {
    let n = 0
    for (const b of land()) {
      for (const [k, v] of decidingRows(h, b)) if (k === 'Though' || k === 'Won though') { expect(v).not.toMatch(/numbers told/); if (/had the numbers/.test(v)) n++ }
    }
    expect(n).toBeGreaterThan(0)
    const b = land().find((x) => (h.battles.course[x] & BattleCourse.Factor) !== BattleFactor.None)!
    expect(factorClause(h, b, { id: NUMBERS, def: true, forWinner: false })).toMatch(/^the defenders had the numbers/)
  })

  it('"Decided by" is followed by what decided it, not by a sentence', () => {
    let n = 0
    for (const b of land()) for (const [k, v] of decidingRows(h, b)) {
      if (k !== 'Decided by') continue
      n++
      expect(v).not.toBe('')
      expect(v).not.toMatch(/numbers told|undefined|NaN/)
      if (!v.startsWith('fortune')) expect(v).not.toMatch(/^(the defenders|the attackers|fog|hunger thinned|sickness ran|a wing of .*, went) (stood|caught|held|won|forced|were|came|gave)/)
    }
    expect(n).toBeGreaterThan(0)
    const b = land().find((x) => (h.battles.course[x] & BattleCourse.Factor) !== BattleFactor.None)!
    expect(factorNoun(h, b, { id: NUMBERS, def: false, forWinner: true })).toMatch(/^the attackers' numbers, some [\d,]+ against [\d,]+/)
    for (const id of Object.values(BattleFactor)) if (typeof id === 'number' && id !== BattleFactor.None) for (const def of [true, false]) expect(factorNoun(h, b, { id, def, forWinner: true }), `factor ${id}`).not.toBe('')
  })

  it('every replay has one turning point, played slowly; the lines meet without passing', () => {
    const pose: BlockPose = { x: 0, y: 0, depth: 0, facing: 1, alive: 1 }
    for (const b of land()) {
      const tl = buildTimeline(h, w, b)
      expect(tl.moments.filter((m) => m.pivot).length).toBe(1)
      const p = pivotOf(tl)
      expect(p.t).toBeGreaterThan(tl.phases[1].t1 - 1e-9)
      expect(p.t).toBeLessThan(tl.seconds)
      expect(momentAt(tl, p.t + 0.1)).toBe(p)
      expect(rateAt(tl, p.t)).toBeLessThan(1)
      expect(rateAt(tl, 0)).toBe(1)
      const t = tl.phases[2].t0
      const xs = [-9, 9]
      tl.blocks.forEach((q, i) => { blockAt(h, tl, i, t, pose); if (pose.hidden) return; if (q.side === 0) xs[0] = Math.max(xs[0], pose.x); else xs[1] = Math.min(xs[1], pose.x) })
      expect(xs[0]).toBeLessThan(xs[1])
    }
  })
})
