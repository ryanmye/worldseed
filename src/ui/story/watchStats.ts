// lane W6: watch-mode density harness. Plays Follow the story with the real director on a 60 fps clock at every speed, on
// the whole world and on one realm (and on through its successors, as the app passes the story on), and reports: the gaps
// between captions in real seconds and in years, how many captions are trivia, and the great events that got no caption.
//   node --import ./scripts/css-register.mjs --experimental-strip-types src/ui/story/watchStats.ts \
//     --out runs/w6/watch.jsonl --tag before [--seeds 42,1234,1,61343] [--years 2500] [--preset realistic] [--cache dir] [--realm id] [--list 4]
// One JSON line per (seed, preset, years, tag, story, speed). The histories are cached in --cache (v8.serialize), so a rerun
// after a change to the scheduler takes seconds. --list <speed> prints every caption of the realm's story at that speed.

import '../seat/seatFormat.ts' // (first: the modules below reach each other in a ring that must be entered here)
import { EventType, type History, type PresetName } from '../../contract.ts'
import { generateWorld, simulateHistory } from '../../sim/index.ts'
import { buildHistoryIndex } from '../historyIndex.ts'
import { politiesOf } from '../politiesData.ts'
import { describeEvent } from '../format.ts'
import { withEventNames } from '../renamingData.ts'
import { arcEntries, findArcs } from './arcs.ts'
import { buildStaticDrama, createDramaCtx, type StaticDrama } from './drama.ts'
import { buildStoryPlan, type StoryPlan } from './plan.ts'
import { createDirector, DIRECTOR, DirectorState, type PacingTune } from './director.ts'
import { buildRealmStory, defaultRealm, REALM_PACE, type RealmStory } from './realmFollow.ts'
import { loadDramaRules } from '../../bots/metrics.ts'
import { greatKind, GREAT_AGAIN, isTrivia, WORLD_GAPS } from './watchPace.ts'

export interface Shown {
  /** Real seconds from the start, the year shown then, the beat's own year, its entry. */
  t: number
  year: number
  beatYear: number
  entry: number
  /** Real seconds it stayed up (storyView.ts drops it when the year runs captionLagYears past its own). */
  up: number
}
export interface Play {
  shown: Shown[]
  /** Stretches with no caption: from one caption's end (or the start) to the next one's start (or the end). */
  gaps: { s: number; years: number; from: number }[]
  seconds: number
}

/** A caption up for less than this many seconds cannot be read: it does not end a gap, or tell its event. */
export const READ_SECONDS = 2

/** lane Z4 (watchTold.ts): called every frame after the director; true stops the play. */
export type PlayFrame = (t: number, dt: number, year: number, state: DirectorState) => boolean | void

/** Play `plan` from year `from` to `to` at `speed` (the timeline's eased slow factor, storyView.ts's caption-lag rule); at `to`
 * a realm's story passes on, after its last caption. */
export function playAt(plan: StoryPlan, from: number, to: number, speed: number, tune?: PacingTune, fps = 60, frame?: PlayFrame): Play {
  const YPS = DIRECTOR.yps1x
  const tl = {
    year: from, playing: true, speed, intro: false, slow: 1, target: 1, rate: 0,
    get yearsPerSecond() { return this.speed * this.slow * YPS },
    setSlow(k: number, ease: number) {
      this.target = Math.max(OLD ? 0.01 : 0.001, k) // (timeline.ts setSlow)
      this.rate = ease > 0 ? Math.abs(this.target - this.slow) / ease : 0
      if (this.rate === 0) this.slow = this.target
    },
  }
  const shown: Shown[] = []
  const gaps: Play['gaps'] = []
  let t = 0, freeT = 0, freeY = from, up = false
  const down = () => {
    if (!up) return
    up = false
    const c = shown[shown.length - 1]
    c.up = t - c.t
    if (c.up < READ_SECONDS) return
    gaps.push({ s: c.t - freeT, years: c.year - freeY, from: Math.round(freeY) })
    freeT = t
    freeY = tl.year
  }
  const d = createDirector({
    timeline: tl, flyTo() {}, inView: () => false, pulse() {}, reducedMotion: () => false, cityEngaged: () => false,
    showCaption(b) {
      up = true
      shown.push({ t, year: tl.year, beatYear: plan.beatYear[b], entry: plan.beatEntry[b], up: 0 })
    },
    hideCaption() { down() },
  })
  d.setPlan(plan)
  d.setPacing(true, tune)
  d.setOn(true)
  const dt = 1 / fps
  while ((tl.year < to || (!OLD && (d.state === DirectorState.Dwell || d.state === DirectorState.Lead))) && t < 7200) {
    if (tl.slow !== tl.target) tl.slow = tl.slow < tl.target ? Math.min(tl.target, tl.slow + tl.rate * dt) : Math.max(tl.target, tl.slow - tl.rate * dt)
    tl.year += dt * tl.speed * tl.slow * YPS
    d.tick(dt)
    t += dt
    if (up && tl.year - shown[shown.length - 1].beatYear > (DIRECTOR.captionLagYears ?? 5)) d.next()
    if (frame?.(t, dt, tl.year, d.state)) break
  }
  down()
  if (t > freeT) gaps.push({ s: t - freeT, years: tl.year - freeY, from: Math.round(freeY) })
  return { shown, gaps, seconds: t }
}

/** --old: as before lane W6 (the realm's end hands the story on at once). */
const OLD = (((globalThis as { process?: { argv: string[] } }).process?.argv ?? []) as string[]).includes('--old')
const SPEEDS = [0.25, 1, 4, 16]
const raw = ((globalThis as { process?: { argv: string[] } }).process?.argv ?? []).slice(2)
const flag = (k: string) => { const i = raw.indexOf(`--${k}`); return i >= 0 ? raw[i + 1] : undefined }

async function main() {
  await loadDramaRules()
  const fs = (await import('node:' + 'fs')) as { appendFileSync(p: string, d: string): void; existsSync(p: string): boolean; readFileSync(p: string): Uint8Array; writeFileSync(p: string, d: Uint8Array): void }
  const v8 = (await import('node:' + 'v8')) as { serialize(v: unknown): Uint8Array; deserialize(b: Uint8Array): unknown }
  const out = flag('out') ?? '/tmp/watch.jsonl', tag = flag('tag') ?? 'default', years = Number(flag('years')) || 2500
  const preset = flag('preset') ?? 'realistic', cache = flag('cache'), list = Number(flag('list')) || 0, fps = Number(flag('fps')) || 60
  for (const seed of (flag('seeds') ?? '42,1234,1,61343').split(',').map(Number)) {
    const file = `${cache}/h-${seed}-${preset}-${years}.bin`
    let h: History
    if (cache && fs.existsSync(file)) h = v8.deserialize(fs.readFileSync(file)) as History
    else {
      h = simulateHistory(generateWorld(seed), { years, language: true, preset: preset as PresetName })
      if (cache) fs.writeFileSync(file, v8.serialize(h))
    }
    const ix = buildHistoryIndex(h), ctx = createDramaCtx(h), pd = politiesOf(h)!
    const sd = buildStaticDrama(ix, ctx)
    const plan = buildStoryPlan(sd, ix.notableYear, { until: h.years, arcs: arcEntries(findArcs(h), sd.rep), ...(OLD ? {} : { minor: Uint8Array.from(sd.rep, (i) => (i >= 0 && isTrivia(h, h.events[i]) ? 1 : 0)), gaps: WORLD_GAPS }) })
    // the realm the start page picks (from the first 2000 years, as the app does) and its successors
    const chain: RealmStory[] = []
    for (let p = flag('realm') ? Number(flag('realm')) : defaultRealm(pd, 0, Math.min(2000, h.years)), from = -1; p >= 0 && chain.length < 12;) {
      const rs = buildRealmStory(ix, p, { drama: sd, plan }, ctx)
      if (!rs) break
      chain.push(rs)
      if (rs.endYear >= h.years || !rs.successor || rs.endYear <= from) break
      from = rs.endYear
      p = rs.successor.polity
    }
    const report = (story: string, speed: number, parts: { play: Play; drama: StaticDrama; plan: StoryPlan; years: Float64Array; from: number; to: number; polity: number }[]) => {
      let shown = 0, flashed = 0, trivia = 0, late = 0, seconds = 0
      const gs: number[] = [], gy: number[] = [], missed: string[] = []
      let worst = { s: 0, years: 0, from: 0 }
      for (const x of parts) {
        seconds += x.play.seconds
        const read = x.play.shown.filter((c) => c.up >= READ_SECONDS)
        flashed += x.play.shown.length - read.length
        shown += read.length
        // (a great event is told when a caption tells one of its kind within the same story: watchPace.ts GREAT_AGAIN)
        const great = (n: number) => (x.drama.rep[n] >= 0 && x.drama.polA[n] === x.polity ? greatKind(h, pd, x.polity, h.events[x.drama.rep[n]]) : 0)
        const told = read.map((c) => ({ y: c.beatYear, k: great(c.entry) })).filter((g) => g.k)
        for (const c of read) {
          const i = x.drama.rep[c.entry]
          if (i >= 0 && isTrivia(h, h.events[i])) trivia++
          late = Math.max(late, c.year - c.beatYear)
        }
        for (const g of x.play.gaps) { gs.push(g.s); gy.push(g.years); if (g.s > worst.s) worst = g }
        if (x.polity >= 0) for (let n = 0; n < x.drama.score.length; n++) {
          const k = great(n), y = x.years[n], i = x.drama.rep[n]
          if (!k || y < x.from || y > x.to) continue
          if (told.some((g) => (g.k === k || g.k === 1) && Math.abs(g.y - y) <= Math.max(1, g.k === k ? GREAT_AGAIN[k] : 1))) continue
          missed.push(`${y} ${Object.keys(EventType).find((q) => (EventType as Record<string, number>)[q] === (h.events[i].type as number))}`)
        }
        if (list === speed && story === 'realm') for (const c of x.play.shown) {
          const i = x.drama.rep[c.entry]
          console.log(`   ${c.t.toFixed(0).padStart(4)}s (${c.up.toFixed(1)}) ${Math.floor(c.beatYear)} s${x.drama.score[c.entry].toFixed(1)} ${i >= 0 ? withEventNames(h.events[i].year, () => describeEvent(h, h.events[i])).slice(0, 110) : '?'}`)
        }
      }
      gs.sort((a, b) => a - b); gy.sort((a, b) => a - b)
      const row = { seed, preset, years, tag, story, speed, captions: shown, flashed, trivia, minutes: +(seconds / 60).toFixed(1), maxGapS: +(gs.at(-1) ?? 0).toFixed(1), medGapS: +(gs[gs.length >> 1] ?? 0).toFixed(1), over15: gs.filter((g) => g > 15).length, maxGapY: Math.round(gy.at(-1) ?? 0), medGapY: Math.round(gy[gy.length >> 1] ?? 0), worstFrom: worst.from, lateY: +late.toFixed(1), missed: missed.length, missedList: missed.slice(0, 12) }
      console.log(`${seed} ${story.padEnd(5)} ${speed}x: ${shown} captions (${trivia} trivia; ${flashed} up < ${READ_SECONDS} s), ${row.minutes} min; gap s max ${row.maxGapS} med ${row.medGapS} (>15 s: ${row.over15}); gap y max ${row.maxGapY} med ${row.medGapY} (worst at ${row.worstFrom}); late ${row.lateY} y; great untold ${row.missed} ${missed.slice(0, 6).join(', ')}`)
      fs.appendFileSync(out, JSON.stringify(row) + '\n')
    }
    console.log(`${seed}: realms ${chain.map((c) => `${pd.names[c.polity]} ${pd.list[c.polity].foundedYear}-${Math.min(c.endYear, h.years)} (${c.years.length})`).join(' > ')}`)
    for (const speed of SPEEDS) {
      report('world', speed, [{ play: playAt(plan, 0, h.years, speed, undefined, fps), drama: sd, plan, years: ix.notableYear, from: 0, to: h.years, polity: -1 }])
      let at = pd.list[chain[0].polity].foundedYear - 2
      report('realm', speed, chain.map((c) => {
        const from = Math.max(0, at), to = Math.min(c.endYear, h.years)
        at = to
        return { play: playAt(c.plan, from, to + 1e-3, speed, REALM_PACE, fps), drama: c.drama, plan: c.plan, years: c.years, from, to, polity: c.polity }
      }))
    }
  }
}
if ((globalThis as { process?: { argv: string[] } }).process?.argv[1]?.endsWith('watchStats.ts')) await main()
