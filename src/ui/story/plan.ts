// The story plan (experience-whatif-director-sagas §2.3): which chronicle entries the director makes beats of, and
// which become notices, fixed once per History so scrubbing stays exact and tests stay deterministic. Pure, no RNG,
// ties break by entry index. CSS-free (imports drama.ts only).
//
// Live score of entry n at time t given the beats chosen before it:
//   S(n, t) = S0(n) · N(n, t) · D(n) · F(n)
//   N = 1 / (1 + Σ_j [e^{−(t − t_j)/τ_key}·[key_j = key_n] + 0.5·e^{−(t − t_j)/τ_cat}·[cat_j = cat_n]])   novelty
//   D = 1 − 0.3·[cat = cat_prev] − 0.3·[shares a polity with prev]                                        diversity
//   F = 1.5 when the entry involves a focused polity (the selection, a seat), else 1                     focus
//   K = 1 + κ·exp(−Σ_j e^{−(t − t_j)/τ_type}·[kind_j = kind_n]), or 1 + debut for a kind not told yet     freshness
// K (surfacing lane, EVALUATION §4 Lane 1): a kind of story (the representative event's type) not told for a long while is
// fresher than one told last generation, so a great battle, an eruption or a default gets its turn among the conquests.
//
// Greedy chronological pass: from the last beat's year t_b, the entries in (t_b + G_MIN, t_b + G_MIN + W]; the argmax
// of S is a beat if S ≥ θ, else the stretch is quiet and t_b moves on by W. Each beat's prominence is the distance in
// years to the nearest beat of higher S0·N (∞ for the top one); at playback speed k a beat is kept when prominence ≥
// STORY.promPerSpeed·k (the plan's G_MIN·k, retuned: see promPerSpeed), so the beats at 16× are a subset of those at 4×, a subset of those at 1×. Entries with S ≥ θ_n that are not
// beats become notices.

import type { StaticDrama } from './drama.ts'
import { TRIVIA_WEIGHT, type GapRule } from './watchPace.ts'

export const STORY: {
  tauKey: number; tauCat: number; gMin: number; window: number; theta: number; thetaNote: number; focus: number; promPerSpeed: number
  fresh: number; tauType: number; debut: number; floor: number; like: number; likeYears: number; ahead: number
} = {
  /** Novelty decay for the same polity or people, and for the same kind of story (years). */
  tauKey: 120,
  /** (the plan's 40 y let one kind of story fill a third of the beats: 150 y, tuned with storyStats.ts) */
  tauCat: 150,
  /** Minimum years between beats, and the window searched after it. */
  gMin: 25,
  window: 50,
  /** Beat threshold θ, notice threshold θ_n. */
  theta: 6,
  /** (the plan's 3.5 gave ~1400 notices on 2000 years: 9.5 gave 60–150; 11 with the merged systems listed (surfacing lane), tuned with storyStats.ts) */
  thetaNote: 11,
  /** Focus factor F. */
  focus: 1.5,
  /** A beat is kept at speed k when its prominence ≥ promPerSpeed·k years (at most G_MIN at 1×, so 1× keeps every beat).
   * The plan's G_MIN·k (25·k) kept 1–3 beats at 16×; 18·k gives 4×: 11–14 and 16×: 3–5 on 2000 years (storyStats.ts). */
  promPerSpeed: 18,
  /** Freshness K: κ, and the decay of a told kind of story (years). Tuned with storyStats.ts on Realistic and Dramatic. */
  fresh: 0.6,
  tauType: 250,
  /** A merged system's stories (drama.ts storyKind >= 1000) never told yet in the run (their debut) get K = 1 + debut. */
  debut: 1,
  /** The beat search's floor: an entry scores at least floor·S0 whatever came before it. */
  floor: 0.6,
  /** Of two stories within likeYears, the greater (S0) is told if it scores at least like × the pick now. */
  like: 0.8,
  likeYears: 2,
  /** An entry just past the window (within gMin of the pick) that scores ahead × the pick is told instead. */
  ahead: 1.5,
}

export interface StoryPlan {
  beatEntry: Int32Array
  beatYear: Float64Array
  beatScore: Float32Array
  /** lane W3: a realm's plan: per beat its importance as a turning point (realmTurns.ts TurnWeight: 0 ordinary, 2 major, 3 the realm's crown lost). */
  beatTurn?: Uint8Array
  /** Years to the nearest beat of higher S0·N; Infinity for the top one. */
  beatProminence: Float32Array
  beatCell: Int32Array
  beatScale: Uint8Array
  noteEntry: Int32Array
  noteYear: Float64Array
  noteScore: Float32Array
  /** lane N4d: a beat is kept at speed k when its prominence >= promUnit·k (absent: min(STORY.gMin, STORY.promPerSpeed)). */
  promUnit?: number
  /** lane W6: per beat, 1 when it is never passed over (the director shows it late rather than not at all). */
  beatMust?: Uint8Array
  /** lane Z4: per beat, 1 when it is a chapter of a thread (threads.ts): as beatMust, but only at the speeds it is kept at. */
  beatHold?: Uint8Array
  /** lane W6: per beat, 1 when it is there (or kept at a faster speed) only to fill a stretch. */
  beatFill?: Uint8Array
}

/** lane N4d: the plan's constants, overridden for one plan (a realm's story: shorter gaps, lower thresholds). */
export type StoryTune = Partial<typeof STORY>

export interface PlanOptions {
  /** Polities whose entries get the focus factor (the selection, a seat). */
  focus?: ReadonlySet<number>
  /** Only entries up to this year (the history's length; default: all). */
  until?: number
  /**
   * Story arcs (ui/story/arcs.ts arcEntries; lane N3, throne-stories §2.2): per entry its arc (-1) and phase, per arc its
   * payoff entry. Inside an arc whose earlier chapter is a beat, novelty ignores the arc's own beats and S grows x (1 + 0.4
   * phase); an arc whose opening is a beat has its payoff made a beat too, kept at every speed its opening is.
   */
  arcs?: { arcOf: Int32Array; phase: Uint8Array; payoffOf: Int32Array }
  /** lane N4d: constants for this plan only (ui/story/realmFollow.ts REALM_STORY); the plan records its promUnit. */
  tune?: StoryTune
  /** lane W6 (watchPace.ts): per entry, 1 a beat at every speed whatever its neighbours; 1 small news, never a beat but to fill a stretch. */
  must?: Uint8Array
  minor?: Uint8Array
  /** lane Z4 (threads.ts): the beats, already chosen (entries in order, each with its score): no search. */
  chosen?: { beats: readonly number[]; nov: readonly number[] }
  /** lane Z4: per entry, 1 for a chapter of a thread (StoryPlan.beatHold; an arc's payoff is one too). */
  hold?: Uint8Array
  /** lane W6: the longest stretch without a beat at each speed (fastest first): a longer one gets the best entry within it. */
  gaps?: readonly GapRule[]
}

/** The story plan of the static scores `sd` over entries dated `years` (HistoryIndex.notableYear). */
export function buildStoryPlan(sd: StaticDrama, years: Float64Array, opts: PlanOptions = {}): StoryPlan {
  const P = opts.tune ? { ...STORY, ...opts.tune } : STORY
  const E = sd.score.length
  const until = opts.until ?? Infinity
  const focus = opts.focus
  const beats: number[] = []
  const beatNov: number[] = []
  const notes: number[] = []
  const noteScore: number[] = []
  const isBeat = new Uint8Array(E)

  /** S0·N of entry n at its year, given the beats so far. */
  const arcs = opts.arcs
  const arcBeat = new Uint8Array(arcs ? arcs.payoffOf.length : 0) // (an arc with a beat so far)
  const novel = (n: number) => {
    const t = years[n]
    let sum = 0
    const an = arcs && arcs.arcOf[n] >= 0 && arcBeat[arcs.arcOf[n]] ? arcs.arcOf[n] : -1
    for (let j = beats.length - 1; j >= 0; j--) {
      const b = beats[j]
      if (an >= 0 && arcs!.arcOf[b] === an) continue // (continuity: the arc's own chapters do not count against it)
      const dt = t - years[b]
      if (dt > 6 * P.tauKey) break // e^-6: negligible (beats are in year order)
      if (sd.key[b] === sd.key[n]) sum += Math.exp(-dt / P.tauKey)
      if (sd.cat[b] === sd.cat[n]) sum += 0.5 * Math.exp(-dt / P.tauCat)
    }
    return sd.score[n] / (1 + sum)
  }
  /** K: 1 + κ·exp(−Σ same-type beats, decayed). */
  const fresh = (n: number) => {
    if (P.fresh <= 0 || !sd.type) return 1
    const t = years[n], ty = sd.type[n]
    let sum = 0
    for (let j = beats.length - 1; j >= 0; j--) {
      const b = beats[j]
      const dt = t - years[b]
      if (dt > 6 * P.tauType) break
      if (sd.type[b] === ty) sum += Math.exp(-dt / P.tauType)
    }
    return told.has(ty) || ty < 1000 ? 1 + P.fresh * Math.exp(-sum) : 1 + P.debut // (debut: a merged system's kinds only, drama.ts storyKind)
  }
  /** Story kinds told so far (a kind's first beat is its debut: K = 1 + debut). */
  const told = new Set<number>()
  const shares = (a: number, b: number) => (sd.polA[a] >= 0 && (sd.polA[a] === sd.polA[b] || sd.polA[a] === sd.polB[b])) || (sd.polB[a] >= 0 && (sd.polB[a] === sd.polA[b] || sd.polB[a] === sd.polB[b]))
  const live = (n: number, nov: number) => {
    let s = nov
    const prev = beats.length > 0 ? beats[beats.length - 1] : -1
    if (prev >= 0) s *= 1 - (sd.cat[n] === sd.cat[prev] ? 0.3 : 0) - (shares(n, prev) ? 0.3 : 0)
    if (focus && focus.size > 0 && ((sd.polA[n] >= 0 && focus.has(sd.polA[n])) || (sd.polB[n] >= 0 && focus.has(sd.polB[n])))) s *= P.focus
    if (arcs && arcs.arcOf[n] >= 0 && arcBeat[arcs.arcOf[n]]) s *= 1 + 0.4 * arcs.phase[n]
    return s
  }

  // entries are in year order (notableYear ascending); a cursor over them
  let lo = 0
  let tb = -P.gMin - 1 // so the first window starts at year 0
  const last = E > 0 ? Math.min(until, years[E - 1]) : -1
  if (opts.chosen) for (let i = 0; i < opts.chosen.beats.length; i++) { const n = opts.chosen.beats[i]; beats.push(n); beatNov.push(opts.chosen.nov[i]); isBeat[n] = 1; if (arcs && arcs.arcOf[n] >= 0) arcBeat[arcs.arcOf[n]] = 1 }
  while (!opts.chosen && tb + P.gMin < last) {
    const from = tb + P.gMin, to = tb + P.gMin + P.window
    while (lo < E && years[lo] <= from) lo++
    let best = -1, bestS = 0, bestNov = 0
    const at = (n: number): [number, number] => {
      const nov = novel(n) * fresh(n)
      // (a floor: an event far above its neighbours is told even right after one like it; surfacing lane, so a run's
      // greatest battle is not lost to the battle a generation before)
      return [Math.max(live(n, nov), P.floor * sd.score[n]), nov]
    }
    let hi = lo
    for (let n = lo; n < E && years[n] <= to && years[n] <= until; n++, hi = n) {
      if (sd.score[n] <= 0 || opts.minor?.[n]) continue
      const [s, nov] = at(n)
      if (s > bestS) {
        bestS = s
        best = n
        bestNov = nov
      }
    }
    if (best >= 0 && sd.type) {
      // of two stories told at once (within likeYears), tell the greater if it scores nearly as well now
      let alt = -1
      for (let n = lo; n < hi; n++) {
        if (n === best || opts.minor?.[n] || Math.abs(years[n] - years[best]) > P.likeYears || sd.score[n] <= sd.score[alt < 0 ? best : alt]) continue
        if (at(n)[0] >= P.like * bestS) alt = n
      }
      // and a lesser beat does not block a far greater one just past the window (within gMin of it)
      for (let n = hi; n < E && years[n] <= years[best] + P.gMin && years[n] <= until; n++) {
        if (sd.score[n] <= 0 || opts.minor?.[n]) continue
        const s = at(n)[0]
        if (s >= P.ahead * bestS && (alt < 0 || years[alt] <= to || s > at(alt)[0])) alt = n
      }
      if (alt >= 0) {
        const [s, nov] = at(alt)
        best = alt
        bestS = s
        bestNov = nov
      }
    }
    if (best >= 0 && bestS >= P.theta) {
      beats.push(best)
      if (sd.type) told.add(sd.type[best])
      beatNov.push(bestNov)
      isBeat[best] = 1
      if (arcs && arcs.arcOf[best] >= 0) arcBeat[arcs.arcOf[best]] = 1
      tb = years[best]
    } else tb += P.window
  }
  // debuts (surfacing lane): a merged system with stories above θ but no beat swaps its best one for the nearest beat
  // within 1.5 gMin whose kind is told at least twice, when its debut score beats that beat's (the spacing stays about gMin)
  if (sd.type && P.debut > 0 && !opts.chosen) {
    const kindBeats = new Map<number, number>()
    for (const b of beats) kindBeats.set(sd.type[b], (kindBeats.get(sd.type[b]) ?? 0) + 1)
    const bestOf = new Map<number, number>()
    for (let n = 0; n < E && years[n] <= until; n++) {
      const k = sd.type[n]
      if (k < 1000 || kindBeats.has(k) || sd.score[n] < P.theta) continue
      const o = bestOf.get(k)
      if (o === undefined || sd.score[n] > sd.score[o]) bestOf.set(k, n)
    }
    for (const [k, n] of [...bestOf].sort((x, y) => sd.score[y[1]] - sd.score[x[1]] || x[1] - y[1])) {
      const yn = years[n], s = sd.score[n] * (1 + P.debut)
      let j = -1
      for (let i = 0; i < beats.length; i++) {
        const b = beats[i], d = Math.abs(years[b] - yn)
        if (d >= 1.5 * P.gMin || (kindBeats.get(sd.type[b]) ?? 0) < 2 || beatNov[i] >= s) continue
        // (no other beat closer than gMin / 2 to the debut)
        if (beats.some((c, ci) => ci !== i && Math.abs(years[c] - yn) < P.gMin / 2)) continue
        if (j < 0 || d < Math.abs(years[beats[j]] - yn)) j = i
      }
      if (j < 0) continue
      kindBeats.set(sd.type[beats[j]], kindBeats.get(sd.type[beats[j]])! - 1)
      kindBeats.set(k, 1)
      isBeat[beats[j]] = 0
      isBeat[n] = 1
      beats[j] = n
      beatNov[j] = s
      // (keep year order)
      const order = beats.map((_, i) => i).sort((x, y) => years[beats[x]] - years[beats[y]] || beats[x] - beats[y])
      const b2 = order.map((i) => beats[i]), v2 = order.map((i) => beatNov[i])
      beats.length = 0; beats.push(...b2)
      beatNov.length = 0; beatNov.push(...v2)
    }
  }
  // notices: the rest scoring at least θ_n, at their own year, given the beats before them
  {
    const allBeats = beats.slice()
    beats.length = 0
    let bi = 0
    for (let n = 0; n < E && years[n] <= until; n++) {
      while (bi < allBeats.length && allBeats[bi] < n) beats.push(allBeats[bi++])
      if (isBeat[n] || sd.score[n] <= 0) continue
      const s = live(n, novel(n))
      if (s >= P.thetaNote) {
        notes.push(n)
        noteScore.push(s)
      }
    }
    beats.length = 0
    beats.push(...allBeats)
  }
  // arcs: the payoff guarantee (an arc whose opening chapter is a beat gets its payoff as a beat, within `until`)
  const payoffBeats = new Map<number, number>() // payoff entry -> the arc's first beat entry
  if (arcs) {
    const firstBeat = new Int32Array(arcs.payoffOf.length).fill(-1)
    for (const b of beats) { const a = arcs.arcOf[b]; if (a >= 0 && firstBeat[a] < 0 && arcs.phase[b] < 3) firstBeat[a] = b }
    for (let a = 0; a < arcs.payoffOf.length; a++) {
      const n = arcs.payoffOf[a]
      if (firstBeat[a] < 0 || n < 0 || years[n] > until || sd.score[n] <= 0) continue
      payoffBeats.set(n, firstBeat[a])
      if (isBeat[n]) continue
      isBeat[n] = 1
      let k = beats.length
      while (k > 0 && beats[k - 1] > n) k--
      beats.splice(k, 0, n)
      beatNov.splice(k, 0, sd.score[n])
    }
  }
  // prominence (isolation): distance to the nearest beat of higher S0·N, ties broken by entry index (the earlier is higher)
  const B = beats.length
  const prom = new Float32Array(B)
  const higher = (a: number, b: number) => beatNov[a] > beatNov[b] || (beatNov[a] === beatNov[b] && beats[a] < beats[b])
  for (let i = 0; i < B; i++) {
    let d = Infinity
    for (let j = i - 1; j >= 0; j--) if (higher(j, i)) { d = years[beats[i]] - years[beats[j]]; break }
    for (let j = i + 1; j < B; j++) if (higher(j, i)) { d = Math.min(d, years[beats[j]] - years[beats[i]]); break }
    prom[i] = d
  }
  // (lane Z4: beats chosen as threads are all told at 1x)
  if (opts.chosen) for (let i = 0; i < B; i++) prom[i] = Math.max(prom[i], Math.min(STORY.gMin, STORY.promPerSpeed))
  // (a payoff is kept at every speed its arc's opening is: computed after prominence, so 16x ⊂ 4x ⊂ 1x still holds)
  if (payoffBeats.size > 0) for (let i = 0; i < B; i++) {
    const open = payoffBeats.get(beats[i])
    if (open === undefined) continue
    const oi = beats.indexOf(open)
    if (oi >= 0 && prom[oi] > prom[i]) prom[i] = prom[oi]
  }
  const beatProm: number[] = Array.from(prom)
  const unit = opts.tune ? Math.min(P.gMin, P.promPerSpeed) : Math.min(STORY.gMin, STORY.promPerSpeed)
  if (opts.must) mustBeats(sd, opts.must, years, until, beats, beatNov, beatProm)
  const filled = new Set<number>()
  if (opts.gaps) fillGaps(sd, years, last, opts, unit, beats, beatNov, beatProm, filled)
  return {
    beatEntry: Int32Array.from(beats),
    beatYear: Float64Array.from(beats, (n) => years[n]),
    beatScore: Float32Array.from(beats, (_, i) => beatNov[i]),
    beatProminence: Float32Array.from(beatProm),
    ...(opts.must ? { beatMust: Uint8Array.from(beats, (n) => opts.must![n]) } : {}),
    ...(opts.hold ? { beatHold: Uint8Array.from(beats, (n) => (opts.hold![n] || payoffBeats.has(n) ? 1 : 0)) } : {}),
    ...(opts.gaps ? { beatFill: Uint8Array.from(beats, (n) => (filled.has(n) ? 1 : 0)) } : {}),
    beatCell: Int32Array.from(beats, (n) => sd.cell[n]),
    beatScale: Uint8Array.from(beats, (n) => sd.scale[n]),
    noteEntry: Int32Array.from(notes),
    noteYear: Float64Array.from(notes, (n) => years[n]),
    noteScore: Float32Array.from(noteScore),
    ...(opts.tune ? { promUnit: Math.min(P.gMin, P.promPerSpeed) } : {}),
  }
}

/** Put entry n among the beats (entry order), with its score and prominence; returns its place. */
function insertBeat(n: number, nov: number, prom: number, beats: number[], beatNov: number[], beatProm: number[]): number {
  let k = beats.length
  while (k > 0 && beats[k - 1] > n) k--
  beats.splice(k, 0, n)
  beatNov.splice(k, 0, nov)
  beatProm.splice(k, 0, prom)
  return k
}

/** lane W6: the entries that are always told: beats at every speed. A beat of the same category within a year of one gives way
 * to it (a king's overthrow and the seizure that overthrew him are one caption). */
function mustBeats(sd: StaticDrama, must: Uint8Array, years: Float64Array, until: number, beats: number[], beatNov: number[], beatProm: number[]) {
  const at = new Map(beats.map((n, i) => [n, i]))
  for (let n = 0; n < must.length && years[n] <= until; n++) if (must[n] && !at.has(n)) insertBeat(n, sd.score[n], Infinity, beats, beatNov, beatProm)
  for (let i = beats.length - 1; i >= 0; i--) {
    const n = beats[i]
    if (must[n]) { beatProm[i] = Infinity; continue }
    const gives = [i - 2, i - 1, i + 1, i + 2].some((j) => j >= 0 && j < beats.length && must[beats[j]] && sd.cat[beats[j]] === sd.cat[n] && Math.abs(years[beats[j]] - years[n]) <= 1)
    if (gives) { beats.splice(i, 1); beatNov.splice(i, 1); beatProm.splice(i, 1) }
  }
}

/**
 * lane W6: no stretch longer than a speed's limit without a beat, when there is anything to tell in it. Fastest speed first: a
 * stretch between two beats kept at speed k (or before the first, after the last) longer than its limit gets the best entry
 * inside it, kept from speed k down, and the two halves are looked at again. So the beats at 16x stay a subset of those at 4x,
 * and so on. Best: its score, less for a kind or category just told on either side, less near the stretch's ends, small news
 * (opts.minor) last.
 */
function fillGaps(sd: StaticDrama, years: Float64Array, last: number, opts: PlanOptions, unit: number, beats: number[], beatNov: number[], beatProm: number[], filled: Set<number>) {
  const E = sd.score.length
  const first = E > 0 ? years[0] : 0
  const lower = (y: number) => { // the first entry after year y
    let a = 0, b = E
    while (a < b) { const m = (a + b) >>> 1; if (years[m] <= y) a = m + 1; else b = m }
    return a
  }
  for (const { speed, years: limit } of opts.gaps!) {
    const need = unit * speed
    // (no closer to a neighbour than a quarter of the limit: two captions in a row are no better than none)
    const edge = limit / 4
    /** Fill (a, b): beat indices of its ends (-1: the story's start; beats.length: its end). Returns beats added. */
    const fill = (a: number, b: number): number => {
      const ya = a < 0 ? first : years[beats[a]], yb = b >= beats.length ? last : years[beats[b]]
      if (yb - ya <= limit) return 0
      const lo = a < 0 ? ya - 1 : ya + edge, hi = b >= beats.length ? yb : yb - edge
      let best = -1, bestS = 0
      const near = [a, b].filter((i) => i >= 0 && i < beats.length).map((i) => beats[i])
      for (let n = lower(lo); n < E && years[n] <= hi && years[n] <= last; n++) {
        if (sd.score[n] <= 0) continue
        let s = sd.score[n] * (opts.minor?.[n] ? TRIVIA_WEIGHT : 1)
        for (const m of near) s *= sd.type && sd.type[m] === sd.type[n] ? 0.5 : sd.cat[m] === sd.cat[n] ? 0.8 : 1
        // (a beat of the slower speeds is the better told: it was chosen for its score and its freshness)
        s *= 0.7 + 0.3 * Math.min(1, (2 * Math.min(years[n] - ya, yb - years[n])) / Math.min(limit, yb - ya))
        if (s > bestS) { bestS = s; best = n }
      }
      if (best < 0) return 0
      let k = a + 1
      while (k < beats.length && beats[k] < best) k++
      let added = 0
      filled.add(best)
      if (beats[k] === best) beatProm[k] = Math.max(beatProm[k], need)
      else { k = insertBeat(best, sd.score[best], need, beats, beatNov, beatProm); added = 1 }
      added += fill(a, k)
      // (the left half's insertions moved this beat and the right end)
      return added + fill(beats.indexOf(best), b + added)
    }
    let a = -1
    for (;;) {
      let b = a + 1
      while (b < beats.length && beatProm[b] < need) b++
      const added = fill(a, b)
      if (b + added >= beats.length) break
      a = b + added
    }
  }
}

/** lane Z4: whether beat b must not be passed over at `speed`: shown late rather than not at all. */
export const beatHeld = (plan: StoryPlan, b: number, speed: number) => !!plan.beatMust?.[b] || (!!plan.beatHold?.[b] && beatKept(plan, b, speed))
/** Whether beat b is kept at playback speed `speed` (lane W6: ¼× keeps the smaller ones that fill its longer waits). */
export const beatKept = (plan: StoryPlan, b: number, speed: number) => plan.beatProminence[b] >= promUnitOf(plan) * speed
/** The prominence a beat needs per unit of speed (lane N4d: a realm's plan has its own). */
export const promUnitOf = (plan: StoryPlan | null) => plan?.promUnit ?? Math.min(STORY.gMin, STORY.promPerSpeed)

/** The first beat kept at `speed` with year ≥ `year` (from index `from`), or -1. */
export function nextBeat(plan: StoryPlan, year: number, speed: number, from = 0): number {
  const Y = plan.beatYear
  let a = from, b = Y.length
  while (a < b) {
    const m = (a + b) >>> 1
    if (Y[m] < year) a = m + 1
    else b = m
  }
  for (let i = a; i < Y.length; i++) if (beatKept(plan, i, speed)) return i
  return -1
}

/** Beats kept at `speed`, counted. */
export function keptCount(plan: StoryPlan, speed: number): number {
  let n = 0
  for (let i = 0; i < plan.beatYear.length; i++) if (beatKept(plan, i, speed)) n++
  return n
}
