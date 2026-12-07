// Lane R5 (battles-fiction A5, A7, A9, A20; the Mohu fix): the two-phase day, the switches' records and streams, determinism.
import { describe, expect, it } from 'vitest'
import { BattleCourse, BattleKind, CommanderFate, CommanderTrait, EventType } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { generateWorld, simulateHistory } from '../../index.ts'
import { logStreams } from '../../rng.ts'
import { hashBase } from '../../../hashBase.ts'
import { BATTLE, BATTLE_MODE, BATTLE_TERMS } from './params.ts'
import type { BattleTerms } from './params.ts'
import { twoPhase } from './lanchester.ts'

describe('lanchester twoPhase', () => {
  it('phase 1 ends on the square-law invariant, with the would-be loser at (1 + b) / 2', () => {
    for (const [x, bA, bD] of [[3, 0.8, 0.8], [0.4, 0.75, 0.85], [1.2, 0.7, 0.8]] as const) {
      const t = twoPhase(x, bA, bD, -1, 0, -1, 0, BATTLE.phaseBreakMin, BATTLE.phaseBreakMax)
      expect(x * (1 - t.a1 * t.a1)).toBeCloseTo(1 - t.d1 * t.d1, 9)
      const xs = (1 - bD * bD) / (1 - bA * bA)
      if (x >= xs) expect(t.d1).toBeCloseTo((1 + bD) / 2, 12)
      else expect(t.a1).toBeCloseTo((1 + bA) / 2, 12)
      expect(t.tau1).toBeGreaterThan(0)
    }
  })
  it('a relief raises the side it joins; a wing that turns lowers the side it leaves', () => {
    const x = 4, b = 0.8
    const p0 = x / (x + 1)
    const j = { ...twoPhase(x, b, b, 1, 0.8, -1, 0, BATTLE.phaseBreakMin, BATTLE.phaseBreakMax) } // (the result object is reused: copy)
    expect(j.x2 / (j.x2 + j.xs2)).toBeLessThan(p0)
    expect(j.gainD).toBeCloseTo(0.8, 12)
    const small = twoPhase(x, b, b, 1, 0.1, -1, 0, BATTLE.phaseBreakMin, BATTLE.phaseBreakMax)
    expect(small.x2 / (small.x2 + small.xs2)).toBeGreaterThan(j.x2 / (j.x2 + j.xs2)) // (the larger relief turns more)
    const d = { ...twoPhase(x, b, b, -1, 0, 0, 0.2, BATTLE.phaseBreakMin, BATTLE.phaseBreakMax) }
    expect(d.x2 / (d.x2 + d.xs2)).toBeLessThan(p0)
    expect(d.a2).toBeCloseTo(0.8 * d.a1, 12)
    expect(d.gainD).toBeCloseTo(0.2 * d.a1 * Math.sqrt(x), 12) // (each unit keeps its square-law worth)
  })
})

const YEARS = 1500
function run(terms: Partial<BattleTerms>, seed = 1): { h: History; streams: string[] } {
  const savedT = { ...BATTLE_TERMS }, savedN = BATTLE_MODE.neutral
  Object.assign(BATTLE_TERMS, terms)
  BATTLE_MODE.neutral = false
  const streams: string[] = []
  logStreams(streams)
  // (the realistic world: allies, grudges, battles not neutral; the switches merge over its terms)
  try { return { h: simulateHistory(generateWorld(seed), { years: YEARS, preset: 'realistic', presetVersion: 2 }), streams } } finally { logStreams(null); Object.assign(BATTLE_TERMS, savedT); BATTLE_MODE.neutral = savedN }
}

describe('battles: lane R5 switches', () => {
  it('off: no course stream, no turn, no trait, no recall; the records exist and agree', () => {
    const { h, streams } = run({})
    expect(streams).not.toContain('history-battles-course')
    const B = h.battles
    expect(B.pWin!.length).toBe(B.count)
    for (let b = 0; b < B.count; b++) {
      expect(B.course[b] & (BattleCourse.Joined | BattleCourse.Defected)).toBe(0)
      expect(B.third![b]).toBe(-1)
      if (B.kind[b] !== BattleKind.Naval) { expect(B.pWin![b]).toBeGreaterThan(0); expect(B.pWin![b]).toBeLessThan(1) }
    }
    expect(h.commanders.trait!.every((t) => t === CommanderTrait.Steady)).toBe(true)
    expect(h.commanders.fate.some((f) => f === CommanderFate.Recalled)).toBe(false)
    expect(h.events.some((e) => e.type >= EventType.BattleJoined && e.type <= EventType.GeneralRecalled)).toBe(false)
  }, 900000)

  it('on: traits drawn, turns recorded with their events; deterministic', () => {
    const all = { rainCap: true, traits: true, relief: true, defect: true, recall: true }
    const a = run(all), b = run(all)
    expect(hashBase(a.h)).toBe(hashBase(b.h))
    expect(a.streams.filter((x) => x === 'history-battles-course').length).toBe(1)
    const h = a.h, B = h.battles
    expect(h.commanders.trait!.some((t) => t !== CommanderTrait.Steady)).toBe(true)
    let turns = 0
    for (let i = 0; i < B.count; i++) {
      const c = B.course[i]
      if (!(c & (BattleCourse.Joined | BattleCourse.Defected))) continue
      turns++
      expect(B.third![i]).toBeGreaterThanOrEqual(0)
      expect(B.menJ![i]).toBeGreaterThan(0)
      expect(B.turnAt![i]).toBeGreaterThan(0)
      expect(B.turnAt![i]).toBeLessThan(1)
      expect(B.ratio1![i]).toBeGreaterThan(0)
      const t = c & BattleCourse.Joined ? EventType.BattleJoined : EventType.WingDefected
      expect(h.events.some((e) => e.type === t && e.value === i)).toBe(true)
    }
    expect(turns).toBeGreaterThan(0)
    for (const e of h.events) if (e.type === EventType.GeneralRecalled) expect(h.commanders.fate[e.value]).toBe(CommanderFate.Recalled)
  }, 900000)
})
