// presets: named bundles of HistoryOptions switches (EVALUATION.md §3 P1, §4 shared setup; owner decision (b), 2026-11-27).
//   realistic  THE DEFAULT (PRESET_DEFAULT): the merged systems that pass the noise-aware realism ratchet together (REJUDGE.md
//              "all-on + DX.feedback" minus cold wars: 0.371, z -0.03): grudges (oaths, balance, arms), finance, beliefs and
//              barriers, battles with their modifiers and the battle terms height, mud and frozen rivers (lane N5), society, disasters with DX.feedback. Families stay at their default (off:
//              families + FAMILY.feedback is MARGINAL); cold wars, absentee and governments stay off (realistic does not name governments: its module default, off). G0 = the new goldens.
//   dramatic   every merged system on: realistic plus families, cold wars with war restraint, absentee rulers, governments (city-states) and causes. Not realism-ratcheted:
//              guarded by the sanity bounds of presetStats.ts (EVALUATION.md §3 P1b). Known caveat: with coldWars on,
//              zipf1500.zeta fails the noise-aware ratchet on one of 4 seeds (1234; REJUDGE.md), pending a 22-seed sweep.
//   off        every post-8cabf09 system off: the history before the presets. G0-off (G0_OFF_GOLDENS) is its identity; links
//              without `v=` (made before the presets) replay with it, so old share and seat links keep their history.
// An explicit option always wins over the preset (expandPreset fills only the switches left undefined), so `preset=dramatic&battles=0`
// is the dramatic world without battles.
//
// Sub-switches that are params, not options (MASTER-PLAN §3.3), travel as PresetParams: the runner reads them at set-up in place
// of the module defaults (DX.feedback, BATTLE_MODE.neutral), so a run never mutates the shared params.
//
// Link version (URL `v=`): absent or 1, a link made before the presets (every switch off: preset 'off' unless the link names one);
// 2, the presets as first deployed (no `preset=` is realistic); 3 (lane R5), the presets with the battles-fiction mechanics
// (relief, defection, recall in victory; Dramatic also the rain cap and commanders' temperaments); 4 (round 4), the armies' sizes
// without the display clamps (battle term musters, recorded sizes only) and the throne's war-honesty rules (WAR_HONESTY_V); 5, the throne stories (STORIES_V), nothing else; 6, the throne's
// ambition and rival (RIVAL_V), its weighed choices and the shadow network's seat (NETWORK_V): only seated runs differ; 7, the seat's
// own war steered (STEER_V), the chest and Authority that bind (BIND_V) and the network's first years (OPEN_V): only seated runs differ; 8, a card in every war of the
// seat's that lasts, and what a realm ruled from behind the throne asks (QUIET_V): only seated runs differ; 9, quiet years broken by what goes on (TIDINGS_V): only
// seated runs differ; 10, one reckoning of a war's odds (RECKON_V) and the ducal house; 11, ambitions that move and a card at a war's end (AIMS_V): only seated runs
// differ. New worlds write v=11. Every older version's expansion stays reachable (MASTER-PLAN addendum "link-version policy"): a v=2 to v=10
// link sets HistoryOptions.presetVersion, and the run takes that version's switches and params, so its history (and G0 hash) is the one it was shared with.

import type { HistoryOptions, PresetName } from '../../contract.ts'
import type { BattleTerms } from './battles/params.ts'

export const PRESET_NAMES: readonly PresetName[] = ['off', 'realistic', 'dramatic']

/** The link version new worlds write (URL `v=`); a link without `v` is version 1 (preset 'off'). */
export const LINK_VERSION = 11
/**
 * lane ts0, merge r5: link version 5 is version 4 with the throne stories (sim/history/seat/stories): the same presets and params, and
 * nothing in an unseated history changes (its G0 is version 4's). Older links have no stories and replay their cards as they were.
 */
export const STORIES_V = 5
/**
 * lane Y2: link version 6 is version 5 with an ambition asked for on the first card, counted in sight, and the realm's rival (seat/goals.ts,
 * seat/rival.ts); a card's war that cannot be declared fails at once and is told. Only seated runs differ.
 */
export const RIVAL_V = 6
/**
 * lane sn0: link version 6 is version 5 with the shadow network's seat (sim/history/network; `seat=network:<town>:<year>`).
 */
export const NETWORK_V = 6
/** lane Z1: link version 7 is version 6 with the war steered in the middle of it (seat/steer.ts): only seated runs differ. */
export const STEER_V = 7
/**
 * lane v8a: link version 8 is version 7 with a card in every war of the seat's that lasts over a year (seat/steer.ts), and the realm held from behind the throne asking other things (network/hold.ts): only seated runs differ.
 */
export const QUIET_V = 8
/**
 * lane v9a: link version 9 is version 8 with the cards of quiet years (seat/quiet.ts: what goes on in the world, brought to a throne nobody has asked
 * anything for some years), and routine cards and rivals a little further apart to make room: only seated runs differ. The first try (lane v8a) was held
 * back: sensible bots lost 4 of 32 reigns with it against 2 of 32 without. What was wrong and what changed stands at the head of seat/quiet.ts.
 */
export const TIDINGS_V = 9

/**
 * lane v10b: link version 10 counts the odds of a war over all the realm's wars together, on every card of a war (seat/reckon.ts): what the cards say
 * differs, and nothing in the wars themselves does.
 */
export const RECKON_V = 10

/**
 * lane v11: link version 11 is version 10 with a reign's ambition that can always be moved (seat/goals.ts, seat/aims.ts: measured against the realm and its neighbours,
 * and asked about in quiet years), and a card at the end of every war of the seat's (seat/peace.ts): only seated runs differ.
 */
export const AIMS_V = 11

/** The boolean HistoryOptions switches a preset sets, in URL order (each is also a URL key: `<key>=1` / `<key>=0`). */
export const PRESET_SWITCHES = [
  'oaths', 'balance', 'arms', 'families', 'finance', 'society', 'beliefs', 'barriers', 'disasters', 'battles', 'coldWars',
  'warRestraint', 'absentee', 'causes', 'governments',
] as const satisfies readonly (keyof HistoryOptions)[]
export type PresetSwitch = (typeof PRESET_SWITCHES)[number]

const REALISTIC: Partial<Record<PresetSwitch, boolean>> = {
  oaths: true, balance: true, arms: true, // grudges-and-oaths
  finance: true, // state-finances
  society: true, // society & secular cycles
  beliefs: true, barriers: true, // beliefs-and-deception, barriers (communication)
  disasters: true, // disasters (with DX.feedback: without it, disasters fail the ratchet; REJUDGE.md)
  battles: true, // battles, with the modifiers (BATTLE_MODE.neutral false)
}

/** The switches each preset sets (a switch not named keeps its module default: off for every post-8cabf09 system). */
export const PRESETS: Record<PresetName, Partial<Record<PresetSwitch, boolean>>> = {
  off: Object.fromEntries(PRESET_SWITCHES.map((k) => [k, false])),
  realistic: REALISTIC,
  dramatic: {
    ...REALISTIC,
    families: true, // merchant-families
    coldWars: true, warRestraint: true, // cold wars and great-power war restraint (barriers-coldwar §3, D-CW1)
    absentee: true, // absentee and do-nothing AI rulers (absentee-rulers; merged 17ae06d)
    governments: true, // forms of government and city-states (lane/citystates; merged df6a137)
    causes: true, // the Why panel's records (recording only)
  },
}

/** Params a preset sets for the run (read at set-up instead of the module defaults). */
export interface PresetParams {
  /** DX.feedback (disasters Phase 2: storage exhaustion, malnutrition, relief). */
  dxFeedback?: boolean
  /** BATTLE_MODE.neutral (false: terrain, weather, supply, toll, tempo, naval and pretenders change outcomes). */
  battleNeutral?: boolean
  /** Battle terms (battles/params.ts BATTLE_TERMS, lane N5): campaigning season, height, mud, frozen rivers; unset ones stay off. */
  battleTerms?: Partial<BattleTerms>
}
/** The params of link version 2 (as deployed; frozen: old links replay with them). */
const PRESET_PARAMS_V2: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  // battle terms (lane N5): height, mud and frozen rivers pass the noise-aware realism check together (score 0.371 -> 0.325);
  // season alone passes too, but season with height fails it (faith2000.top1), so it is Dramatic-only for now
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true } },
}
/**
 * Lane R5 (battles-fiction): relief, defection and recall in victory in Realistic. Measured on the merged tree (b55fce1;
 * /home/claude/runs/r5b): 4-seed score 0.340 (baseline 0.325), noise check OK; 22-seed sweep 0.358 against 0.355. Every
 * subset with the rain cap scored 0.369-0.400 on the 4 seeds, and commanders' temperaments alone failed the noise check
 * (gibrat1000.beta), so both are Dramatic-only; the Mohu fixes that are UI only ("Decided by: fortune", proportional blocks)
 * apply everywhere.
 */
const R5_REALISTIC = { relief: true, defect: true, recall: true } as const
const R5_DRAMATIC = { ...R5_REALISTIC, rainCap: true, traits: true } as const
/** The params of link version 3 (as deployed 2026-12-07; frozen: old links replay with them). */
const PRESET_PARAMS_V3: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC } },
}
/** The params of link version 4 (round 4: version 3's with lane W5's musters; frozen: v=4 links replay with them). */
const PRESET_PARAMS_V4: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 5 (as deployed 2026-12-24: version 4's, with the throne stories; frozen: v=5 links replay with them). */
const PRESET_PARAMS_V5: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 6 (as deployed 2026-12-24: version 4's, with the ambition, the rival and the shadow network; frozen: v=6 links replay with them). */
const PRESET_PARAMS_V6: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 7 (as deployed 2026-12-25: version 4's; frozen: v=7 links replay with them). */
const PRESET_PARAMS_V7: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 8 (as deployed 2026-12-25: version 4's; frozen: v=8 links replay with them). */
const PRESET_PARAMS_V8: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 9 (as deployed 2026-12-25: version 4's; frozen: v=9 links replay with them). */
const PRESET_PARAMS_V9: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of link version 10 (as deployed 2026-12-25: version 4's; frozen: v=10 links replay with them). */
const PRESET_PARAMS_V10: Readonly<Record<PresetName, PresetParams>> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** The params of the current link version (LINK_VERSION 11: version 4's, unchanged). Mutable for harnesses (battleStats, the R5 probes). */
export const PRESET_PARAMS: Record<PresetName, PresetParams> = {
  off: {},
  realistic: { dxFeedback: true, battleNeutral: false, battleTerms: { height: true, mud: true, frozen: true, ...R5_REALISTIC, musters: true } },
  dramatic: { dxFeedback: true, battleNeutral: false, battleTerms: { season: true, height: true, mud: true, frozen: true, ...R5_DRAMATIC, musters: true } },
}
/** Older link versions' params (the switches, PRESETS, have not changed since version 2). */
const PARAMS_BY_VERSION: Readonly<Record<number, Readonly<Record<PresetName, PresetParams>>>> = { 2: PRESET_PARAMS_V2, 3: PRESET_PARAMS_V3, 4: PRESET_PARAMS_V4, 5: PRESET_PARAMS_V5, 6: PRESET_PARAMS_V6, 7: PRESET_PARAMS_V7, 8: PRESET_PARAMS_V8, 9: PRESET_PARAMS_V9, 10: PRESET_PARAMS_V10 }

/**
 * The preset of a run whose options name none. Mutable for harnesses and the test setup (src/test/setup.ts pins the unit
 * suite to 'off', the identity its goldens were recorded against); the app and the CLI scripts run 'realistic'.
 */
export const PRESET_DEFAULT: { name: PresetName } = { name: 'realistic' }

export function isPresetName(x: unknown): x is PresetName {
  return x === 'off' || x === 'realistic' || x === 'dramatic'
}

/** The preset a run with these options uses. */
export function presetOf(o: HistoryOptions | undefined): PresetName {
  return o?.preset ?? PRESET_DEFAULT.name
}

/** The options with the preset's switches filled in where the options leave them undefined (explicit values win). Idempotent. */
export function expandPreset(o: HistoryOptions | undefined): HistoryOptions {
  const out: HistoryOptions = { ...(o ?? {}) }
  for (const [k, v] of Object.entries(PRESETS[presetOf(o)]) as [PresetSwitch, boolean][]) if (out[k] === undefined) out[k] = v
  return out
}

/** The preset's params for a run with these options (an older link's, HistoryOptions.presetVersion, from its version's table). */
export function presetParams(o: HistoryOptions | undefined): PresetParams {
  const v = o?.presetVersion
  const t = v !== undefined && v < LINK_VERSION ? PARAMS_BY_VERSION[v] : undefined
  return (t ?? PRESET_PARAMS)[presetOf(o)]
}

/**
 * The preset and per-switch overrides a URL asks for: `v=` (link version), `preset=off|realistic|dramatic` and `<switch>=1|0`
 * for each PRESET_SWITCHES key (`causes=1` is the old causal-explorer flag, unchanged). A link without `v` (version 1, made before
 * the presets) and without `preset` is preset 'off'; with v>=2 no preset is realistic, written as none (the default), so a
 * current link's options are `{}`; an older version's (v=2 to v=10) carry `presetVersion`. Unknown values are ignored.
 */
export function presetOptionsFromParams(params: URLSearchParams): Pick<HistoryOptions, 'preset' | 'presetVersion' | PresetSwitch> {
  const o: Pick<HistoryOptions, 'preset' | 'presetVersion' | PresetSwitch> = {}
  const p = params.get('preset')
  const v = Number.parseInt(params.get('v') ?? '1', 10)
  if (p === 'dramatic' || p === 'off') o.preset = p
  else if (p !== 'realistic' && !(v >= 2)) o.preset = 'off'
  if (v >= 2 && v < LINK_VERSION && o.preset !== 'off') o.presetVersion = v // (lane R5: an older link replays its own version's expansion)
  for (const k of PRESET_SWITCHES) {
    const x = params.get(k)
    if (x === '1') o[k] = true
    else if (x === '0') o[k] = false
  }
  return o
}

/**
 * lane W1: the link version whose throne rules a run uses (HistoryState.seatRules): an older link's own (presetVersion), else the
 * current one. A rule that changes which cards come or what an order does asks for its version here, so a throne link shared
 * before it replays its cards and choices as they were (a Choice order names a card by its number). Preset 'off' keeps the
 * oldest rules (a link without `v`).
 */
export function seatRulesOf(o: HistoryOptions | undefined): number {
  return presetOf(o) === 'off' ? 1 : o?.presetVersion ?? LINK_VERSION
}
/** lane W1 (war honesty): the first link version with the vetted Openings and an ally that answers a call (levers.ts, orders/strike.ts). */
export const WAR_HONESTY_V = 4

/** The URL keys presetOptionsFromParams reads. */
export const PRESET_URL_KEYS: readonly string[] = ['v', 'preset', ...PRESET_SWITCHES]
