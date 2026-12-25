// G0, the programme's golden gate (MASTER-PLAN §2.1 R2): `hashBase(h)` is `hashValue` over the projection of a History
// onto the 8cabf09 History, so a plan that adds a field (even an empty one) keeps G0 with its feature off.
//
// - Plain objects keep only their 8cabf09 keys, recursively (nested records such as `wars` and `bonds`, and the elements
//   of object arrays such as `settlements`).
// - A typed array whose type a plan widened is copied back to its 8cabf09 type (e.g. `IdeaAdoptions.idea` Uint16 → Uint8,
//   exact while every id is < 256).
// - `events` are kept as they are: with every new option off (preset 'off', G0_OFF_GOLDENS) no new event exists; under the
//   realistic default (G0_GOLDENS) the new systems' events are hashed too.
// - Anything the 8cabf09 shape did not see (an array that was empty in every sampled run, a primitive) is kept as is.
//
// On 8cabf09 the projection is the identity, so hashBase equals hashValue there and G0 is the three perf goldens
// (seed 1 923881e7cd3fe59b, 42 3bac8db3dfd723b5, 1234 2bb9f72e9e99433d at 2000 years, every new option off): G0_OFF_GOLDENS
// since the realistic default (presets.ts), whose own goldens are G0_GOLDENS.
// The shape (`BASE_SHAPE`) was recorded once on 8cabf09 by `scripts/g0.ts --schema` and is frozen: never regenerate it on a
// later tree (that would fold new fields into the base).
import type { History } from './contract.ts'
import { hashValue } from './historyCache.ts'
import { BASE_SHAPE } from './hashBaseShape.ts'

/** A recorded shape: 0 anything (kept as is), a typed array's constructor name, an object's keys, or an array's element shape. */
export type Shape = 0 | string | { o: Record<string, Shape> } | { a: Shape }

/**
 * The goldens of G0: hashBase of simulateHistory(generateWorld(seed), { years: 2000 }) under the default preset, realistic
 * (owner decision (b), 2026-11-27: grudges, finance, beliefs + barriers, battles, society, disasters + DX.feedback on; see
 * src/sim/history/presets.ts). Its events include the new systems' events: a lane that changes one of them changes G0, and
 * re-records it here with the coordinator's sign-off. A lane whose own feature is off keeps it.
 */
// (re-recorded by lane N5 with the battle terms height, mud, frozen in Realistic; was 086a0ba67ed15ca6 / b81096d393b32e50 / 8b177fd80d554a37; approved by the coordinator at the merge)
// (re-recorded by lane R5 with LINK_VERSION 3: the battles-fiction terms relief, defect, recall in Realistic (the coordinator's
// follow-up, on main b55fce1); was 5e7f05d8ff3ef465 / 4411abcb29ca8e1e / 802f4d68ac303a22, now G0_V2_GOLDENS, which v=2 links keep)
// (re-recorded at the round-4 merge with LINK_VERSION 4: lane W5's musters, recorded army sizes only (journeys' size, the relief's men in
// BattleJoined); realism 0.340 = 0.340, noise check OK; approved by the coordinator; was the values now in G0_V3_GOLDENS, which v=3 links keep)
export const G0_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/**
 * G0-off: the same with preset 'off' (every post-8cabf09 system off; what a link without v= replays): the 8cabf09 perf goldens,
 * the stable identity for every lane.
 */
export const G0_OFF_GOLDENS: Readonly<Record<number, string>> = { 1: '923881e7cd3fe59b', 42: '3bac8db3dfd723b5', 1234: '2bb9f72e9e99433d' }
/**
 * Lane R5: the realistic goldens of link version 2 (G0_GOLDENS from the N5 merge until LINK_VERSION 3): a v=2 link sets
 * presetVersion 2 and replays version 2's expansion, so these stay its identity (`scripts/g0.ts --preset v2`).
 */
export const G0_V2_GOLDENS: Readonly<Record<number, string>> = { 1: '5e7f05d8ff3ef465', 42: '4411abcb29ca8e1e', 1234: '802f4d68ac303a22' }
/**
 * Round 4: the realistic goldens of link version 3 (G0_GOLDENS until LINK_VERSION 4): a v=3 link sets presetVersion 3 and replays
 * version 3's expansion (`scripts/g0.ts --preset v3`).
 */
export const G0_V3_GOLDENS: Readonly<Record<number, string>> = { 1: 'bc1be4071318f058', 42: '80170a463cb742a0', 1234: '4630f85fd7197d60' }
/** Merge r5: the realistic goldens of link version 4 (`scripts/g0.ts --preset v4`): LINK_VERSION 5 adds only the throne stories, so they are G0_GOLDENS too. */
export const G0_V4_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Merge v6: the realistic goldens of link version 5 (`scripts/g0.ts --preset v5`): LINK_VERSION 6 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V5_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Merge v7: the realistic goldens of link version 6 (`scripts/g0.ts --preset v6`): LINK_VERSION 7 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V6_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Lane v8a: the realistic goldens of link version 7 (`scripts/g0.ts --preset v7`): LINK_VERSION 8 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V7_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Lane v9a: the realistic goldens of link version 8 (`scripts/g0.ts --preset v8`): LINK_VERSION 9 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V8_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Merge v10: the realistic goldens of link version 9 (`scripts/g0.ts --preset v9`): LINK_VERSION 10 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V9_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
/** Lane v11: the realistic goldens of link version 10 (`scripts/g0.ts --preset v10`): LINK_VERSION 11 changes only seated runs, so they are G0_GOLDENS too. */
export const G0_V10_GOLDENS: Readonly<Record<number, string>> = { 1: '8e35e7333b4f1324', 42: 'a7f6175bbf793e37', 1234: '965035c3a2465a48' }
export const G0_YEARS = 2000

type TypedCtor = new (src: ArrayLike<number>) => ArrayBufferView
const CTORS: Record<string, TypedCtor> = {
  Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array,
}

function isPlain(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v)
}

/** `v` projected onto `shape` (see the file comment). Never mutates `v`. */
export function project(v: unknown, shape: Shape): unknown {
  if (shape === 0) return v
  if (typeof shape === 'string') {
    if (ArrayBuffer.isView(v) && v.constructor.name !== shape) {
      const C = CTORS[shape]
      if (C) return new C(v as unknown as ArrayLike<number>)
    }
    return v
  }
  if ('a' in shape) return Array.isArray(v) ? v.map((x) => project(x, shape.a)) : v
  if (!isPlain(v)) return v
  const out: Record<string, unknown> = {}
  for (const k of Object.keys(v)) {
    const s = shape.o[k]
    if (s !== undefined) out[k] = project(v[k], s)
  }
  return out
}

/** The History projected onto the 8cabf09 History (events as they are). */
export function projectBase(h: History): unknown {
  return project(h, BASE_SHAPE as Shape)
}

/** G0's hash: hashValue over the 8cabf09 fields of `h`. */
export function hashBase(h: History): string {
  return hashValue(projectBase(h))
}

// ---------- recording the shape (scripts/g0.ts --schema; only ever on 8cabf09) ----------

function mergeShape(a: Shape | undefined, b: Shape | undefined): Shape | undefined {
  if (a === undefined || a === 0) return b ?? a
  if (b === undefined || b === 0) return a
  if (typeof a === 'string' || typeof b === 'string') {
    if (a !== b) throw new Error(`hashBase shape conflict: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`)
    return a
  }
  if ('o' in a && 'o' in b) {
    const o: Record<string, Shape> = { ...a.o }
    for (const k of Object.keys(b.o)) o[k] = mergeShape(o[k], b.o[k]) ?? 0
    return { o }
  }
  if ('a' in a && 'a' in b) return { a: mergeShape(a.a, b.a) ?? 0 }
  throw new Error('hashBase shape conflict: object vs array')
}

function shapeOfValue(v: unknown): Shape {
  if (v === null || typeof v !== 'object') return 0
  if (ArrayBuffer.isView(v)) return v.constructor.name
  if (Array.isArray(v)) {
    let e: Shape | undefined
    for (const x of v) e = mergeShape(e, shapeOfValue(x))
    return { a: e ?? 0 }
  }
  const o: Record<string, Shape> = {}
  for (const k of Object.keys(v)) o[k] = shapeOfValue((v as Record<string, unknown>)[k])
  return { o }
}

/** The union of the shapes of these Histories, with `events` kept as is. */
export function shapeOf(hs: History[]): Shape {
  let s: Shape | undefined
  for (const h of hs) s = mergeShape(s, shapeOfValue(h))
  if (s === undefined || typeof s !== 'object' || !('o' in s)) throw new Error('hashBase: not a History')
  return { o: { ...s.o, events: 0 } }
}
