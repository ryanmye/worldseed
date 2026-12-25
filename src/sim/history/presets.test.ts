import { afterEach, describe, expect, it } from 'vitest'
import { generateWorld } from '../index.ts'
import { simulateHistory } from './index.ts'
import { hashValue } from '../../historyCache.ts'
import { G0_GOLDENS, G0_OFF_GOLDENS, G0_V2_GOLDENS, G0_V3_GOLDENS, G0_V4_GOLDENS, G0_V5_GOLDENS, G0_V6_GOLDENS, G0_V7_GOLDENS, G0_V8_GOLDENS, G0_V9_GOLDENS, G0_V10_GOLDENS, G0_YEARS, hashBase } from '../../hashBase.ts'
import {
  expandPreset, LINK_VERSION, PRESET_DEFAULT, presetOptionsFromParams, presetParams, PRESETS, PRESET_SWITCHES, PRESET_URL_KEYS, seatRulesOf, STORIES_V, RIVAL_V, NETWORK_V, STEER_V, QUIET_V, TIDINGS_V, AIMS_V,
} from './presets.ts'
import type { HistoryOptions, PresetName } from '../../contract.ts'
import { BIND_V } from './seat/bindParams.ts'
import { OPEN_V } from './network/params.ts'

// (the suite's default preset is 'off', src/test/setup.ts; tests of the shipped default set PRESET_DEFAULT and restore it)
const suiteDefault = PRESET_DEFAULT.name
afterEach(() => { PRESET_DEFAULT.name = suiteDefault })
const REALISTIC_ON = ['oaths', 'balance', 'arms', 'finance', 'society', 'beliefs', 'barriers', 'disasters', 'battles'] as const

describe('presets', () => {
  it('the shipped default is realistic (the suite runs on off)', async () => {
    // a fresh module instance has the shipped value; this one was set by the test setup
    expect(suiteDefault).toBe('off')
    const src = await import('./presets.ts?raw')
    expect((src as unknown as { default: string }).default).toMatch(/PRESET_DEFAULT: \{ name: PresetName \} = \{ name: 'realistic' \}/)
  })

  it('realistic: the switches that pass the ratchet (REJUDGE.md), DX.feedback on, battles non-neutral; families, cold wars, causes left to their defaults', () => {
    const e = expandPreset({ preset: 'realistic' })
    for (const k of REALISTIC_ON) expect(e[k], k).toBe(true)
    for (const k of ['families', 'coldWars', 'warRestraint', 'absentee', 'causes'] as const) expect(e[k], k).toBeUndefined()
    expect(presetParams({ preset: 'realistic' })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, relief: true, defect: true, recall: true, musters: true } })
    // round 4: link version 3's expansion stays reachable for old links
    expect(presetParams({ preset: 'realistic', presetVersion: 3 })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, relief: true, defect: true, recall: true } })
    // lane R5: link version 2's expansion stays reachable for old links
    expect(presetParams({ preset: 'realistic', presetVersion: 2 })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true } })
  })

  it('dramatic: every switch on; off: every switch off, no params', () => {
    const d = expandPreset({ preset: 'dramatic' })
    for (const k of PRESET_SWITCHES) expect(d[k], k).toBe(true)
    expect(presetParams({ preset: 'dramatic' })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, relief: true, defect: true, recall: true, rainCap: true, traits: true, musters: true } })
    expect(presetParams({ preset: 'dramatic', presetVersion: 3 })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, relief: true, defect: true, recall: true, rainCap: true, traits: true } })
    expect(presetParams({ preset: 'dramatic', presetVersion: 2 })).toEqual({ dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true } })
    const o = expandPreset({ preset: 'off' })
    for (const k of PRESET_SWITCHES) expect(o[k], k).toBe(false)
    expect(presetParams({ preset: 'off' })).toEqual({})
    expect(Object.keys(PRESETS).sort()).toEqual(['dramatic', 'off', 'realistic'])
  })

  it('no preset in the options is PRESET_DEFAULT', () => {
    PRESET_DEFAULT.name = 'realistic'
    expect({ ...expandPreset({}), preset: 'realistic' }).toEqual(expandPreset({ preset: 'realistic' }))
    PRESET_DEFAULT.name = 'off'
    expect({ ...expandPreset(undefined), preset: 'off' }).toEqual(expandPreset({ preset: 'off' }))
  })

  it('an explicit switch wins over the preset; expansion is idempotent', () => {
    const e = expandPreset({ preset: 'dramatic', battles: false, disasters: false })
    expect(e.battles).toBe(false)
    expect(e.disasters).toBe(false)
    expect(e.finance).toBe(true)
    expect(expandPreset(e)).toEqual(e)
  })

  it('URL: a link without v is version 1 (preset off); v=11 without preset is the default (written as none); v=2 to v=10 keep their version', () => {
    const P = (q: string) => presetOptionsFromParams(new URLSearchParams(q))
    expect(LINK_VERSION).toBe(11)
    expect(P('seed=7')).toEqual({ preset: 'off' })
    expect(P('seed=7&seat=polity:0:700&o=1000:explore:5:12345')).toEqual({ preset: 'off' })
    expect(P('seed=7&v=11')).toEqual({})
    expect(P('seed=7&v=11&preset=realistic')).toEqual({})
    expect(P('seed=7&preset=realistic')).toEqual({})
    expect(P('seed=7&v=11&preset=dramatic&battles=0&causes=1')).toEqual({ preset: 'dramatic', battles: false, causes: true })
    expect(P('seed=7&v=11&preset=off')).toEqual({ preset: 'off' })
    // lane R5: a v=2 link (deployed) replays link version 2's expansion
    expect(P('seed=7&v=2')).toEqual({ presetVersion: 2 })
    expect(P('seed=7&v=2&preset=dramatic&battles=0')).toEqual({ preset: 'dramatic', battles: false, presetVersion: 2 })
    expect(P('seed=7&v=2&preset=off')).toEqual({ preset: 'off' })
    // round 4: a v=3 link replays link version 3's
    expect(P('seed=7&v=3')).toEqual({ presetVersion: 3 })
    expect(P('seed=7&v=3&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 3 })
    expect(P('seed=7&v=3&preset=off')).toEqual({ preset: 'off' })
    // lane ts0: v=5 is version 4 with the throne stories: the same params
    expect(P('seed=7&v=4')).toEqual({ presetVersion: 4 })
    expect(P('seed=7&v=5')).toEqual({ presetVersion: 5 })
    expect(P('seed=7&v=5&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 5 })
    expect(P('seed=7&v=5&preset=off')).toEqual({ preset: 'off' })
    // merge v6: v=6 is version 5 with the ambition, the rival and the shadow network's seat
    expect(P('seed=7&v=6')).toEqual({ presetVersion: 6 })
    expect(P('seed=7&v=6&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 6 })
    expect(P('seed=7&v=6&preset=off')).toEqual({ preset: 'off' })
    // merge v7: v=7 is version 6 with the war steered, the chest and Authority binding, and the network's first years
    expect(P('seed=7&v=7')).toEqual({ presetVersion: 7 })
    expect(P('seed=7&v=7&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 7 })
    expect(P('seed=7&v=7&preset=off')).toEqual({ preset: 'off' })
    // lane v8a: v=8 is version 7 with a card in every long war
    expect(P('seed=7&v=8')).toEqual({ presetVersion: 8 })
    expect(P('seed=7&v=8&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 8 })
    // lane v9a: v=9 is version 8 without the long silences
    expect(P('seed=7&v=9')).toEqual({ presetVersion: 9 })
    expect(P('seed=7&v=9&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 9 })
    // v=10: a network's great noble house, and its order's belief
    expect(P('seed=7&v=10')).toEqual({ presetVersion: 10 })
    expect(P('seed=7&v=10&preset=dramatic')).toEqual({ preset: 'dramatic', presetVersion: 10 })
    // lane v11: v=11 is version 10 with ambitions that move and a card at a war's end; later versions are unknown
    expect(P('seed=7&v=12')).toEqual({})
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 10 })).toEqual(presetParams({ preset }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 9 })).toEqual(presetParams({ preset }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 8 })).toEqual(presetParams({ preset }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 7 })).toEqual(presetParams({ preset }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 6 })).toEqual(presetParams({ preset }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 5 })).toEqual(presetParams({ preset, presetVersion: 4 }))
    for (const preset of ['realistic', 'dramatic'] as const) expect(presetParams({ preset, presetVersion: 6 })).toEqual(presetParams({ preset, presetVersion: 4 }))
    expect(P('seed=7&causes=1')).toEqual({ preset: 'off', causes: true }) // (an old causal-explorer link)
    expect(P('v=11&preset=chaos&finance=yes')).toEqual({})
    expect(P('v=2&preset=chaos&finance=yes')).toEqual({ presetVersion: 2 })
    expect(PRESET_URL_KEYS).toContain('v')
  })

  it('URL round trip: a share or seat link built from the page address keeps v and the preset keys', () => {
    for (const q of ['seed=61343&v=2&preset=dramatic&disasters=0&lang=1', 'seed=61343', 'seed=61343&v=2', 'seed=61343&v=3', 'seed=61343&v=4', 'seed=61343&v=5', 'seed=61343&v=6', 'seed=61343&v=7', 'seed=61343&v=8', 'seed=61343&v=9', 'seed=61343&v=10', 'seed=61343&v=11']) {
      const page = new URL('https://x.test/?' + q)
      const seatLink = new URL(page.href)
      seatLink.searchParams.set('seat', 'polity:0:700') // (what the seat controller and the share buttons do)
      expect(presetOptionsFromParams(new URL(seatLink.href).searchParams)).toEqual(presetOptionsFromParams(page.searchParams))
    }
  })

  it('realistic and dramatic change the history; off is the history before the presets (300 y, seed 7)', () => {
    const w = generateWorld(7)
    const run = (p: PresetName) => hashValue(simulateHistory(w, { years: 300, preset: p }))
    const off = run('off'), real = run('realistic'), dram = run('dramatic')
    expect(new Set([off, real, dram]).size).toBe(3)
    // explicit per-switch options equal the preset (with the preset's params, which only a preset sets)
    expect(hashValue(simulateHistory(w, { years: 300, ...expandPreset({ preset: 'dramatic' }) }))).toBe(dram)
  })

  it('an old link (no v) replays its old history under the shipped default: seed 1 at 2000 y is the pre-preset G0 hash', () => {
    PRESET_DEFAULT.name = 'realistic'
    const opts: HistoryOptions = { years: G0_YEARS, ...presetOptionsFromParams(new URLSearchParams('seed=1')) }
    expect(hashBase(simulateHistory(generateWorld(1), opts))).toBe(G0_OFF_GOLDENS[1]) // 923881e7cd3fe59b, recorded on 8cabf09
  }, 600_000)

  it('lane R5: a v=2 link replays its old history under the current LINK_VERSION: seed 1 at 2000 y is the v=2 realistic G0 hash', () => {
    PRESET_DEFAULT.name = 'realistic'
    const opts: HistoryOptions = { years: G0_YEARS, ...presetOptionsFromParams(new URLSearchParams('seed=1&v=2&lang=1')) }
    expect(opts.presetVersion).toBe(2)
    expect(hashBase(simulateHistory(generateWorld(1), opts))).toBe(G0_V2_GOLDENS[1]) // 5e7f05d8ff3ef465, the realistic golden before lane R5
  }, 900_000)

  it('round 4: a v=3 link replays its old history under LINK_VERSION 4: seed 1 at 2000 y is the v=3 realistic G0 hash', () => {
    PRESET_DEFAULT.name = 'realistic'
    const opts: HistoryOptions = { years: G0_YEARS, ...presetOptionsFromParams(new URLSearchParams('seed=1&v=3&lang=1')) }
    expect(opts.presetVersion).toBe(3)
    expect(hashBase(simulateHistory(generateWorld(1), opts))).toBe(G0_V3_GOLDENS[1]) // bc1be4071318f058, the realistic golden before round 4
  }, 900_000)

  it('merge r5: a v=4 link has no throne stories, v=5 has them, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('4'))).toBeLessThan(STORIES_V)
    expect(seatRulesOf(at('5'))).toBe(STORIES_V)
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('5')).toBe(run('4'))
    expect(G0_V4_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)

  it('merge v6: a v=5 link has neither the ambition, the rival nor the network, v=6 has them, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('5'))).toBeLessThan(RIVAL_V)
    expect([seatRulesOf(at('6')), RIVAL_V, NETWORK_V]).toEqual([6, 6, 6])
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('6')).toBe(run('5'))
    expect(G0_V5_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)

  it('merge v7: a v=6 link has none of the rules of version 7, v=7 has them all, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('6'))).toBeLessThan(STEER_V)
    expect([seatRulesOf(at('7')), STEER_V, BIND_V, OPEN_V]).toEqual([7, 7, 7, 7])
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('7')).toBe(run('6'))
    expect(G0_V6_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)

  it('lane v8a: a v=7 link has none of the rules of version 8, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('7'))).toBeLessThan(QUIET_V)
    expect([seatRulesOf(at('8')), QUIET_V]).toEqual([8, 8])
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('8')).toBe(run('7'))
    expect(G0_V7_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)

  it('lane v9a: a v=8 link has no cards of quiet years, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('8'))).toBeLessThan(TIDINGS_V)
    expect([seatRulesOf(at('9')), TIDINGS_V]).toEqual([9, 9])
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('9')).toBe(run('8'))
    expect(G0_V8_GOLDENS).toEqual(G0_GOLDENS)
    expect(G0_V9_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)

  it('lane v11: a v=10 link has none of version 11\'s throne rules, and an unseated history is the same in both', () => {
    PRESET_DEFAULT.name = 'realistic'
    const at = (v: string) => presetOptionsFromParams(new URLSearchParams(`seed=1&v=${v}`))
    expect(seatRulesOf(at('10'))).toBeLessThan(AIMS_V)
    expect([seatRulesOf(at('11')), AIMS_V]).toEqual([11, 11])
    const run = (v: string) => hashBase(simulateHistory(generateWorld(42), { years: 900, ...at(v) }))
    expect(run('11')).toBe(run('10'))
    expect(G0_V10_GOLDENS).toEqual(G0_GOLDENS)
  }, 900_000)
})
