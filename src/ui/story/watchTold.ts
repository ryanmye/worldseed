// lane Z4: the first minutes of watching, as told (AI play-test #6: "Quiet years" eight times in five minutes, one over a
// kingdom's fall; "unrelated headlines"). Plays the world's story as the app does (the prologue, then Follow with the real
// director at 1x) for ten minutes and lists what is told and when: captions, notices, the looks a quiet stretch is spent on.
//   node --import ./scripts/css-register.mjs --experimental-strip-types src/ui/story/watchTold.ts --cache <dir> \
//     [--seeds 509052,42,7,2718] [--years 2000] [--minutes 10] [--old] [--list] [--out told.jsonl --tag before]
// --old: the plan and the quiet notice as before this lane. One line per seed: quiet notices, great events covered by one,
// threads (a war, a realm, a house told of twice or more) opened and ended, captions that touch something already told and that
// say so, the longest gap.
import '../seat/seatFormat.ts' // (first: the modules below reach each other in a ring that must be entered here)
import { EventType, type History } from '../../contract.ts'
import { buildHistoryIndex } from '../historyIndex.ts'
import { politiesOf } from '../politiesData.ts'
import { describeEvent } from '../format.ts'
import { withEventNames } from '../renamingData.ts'
import { loadDramaRules } from '../../bots/metrics.ts'
import { arcEntries, findArcs } from './arcs.ts'
import { buildStaticDrama, createDramaCtx } from './drama.ts'
import { DIRECTOR, DirectorState } from './director.ts'
import { beatKept, buildStoryPlan } from './plan.ts'
import { buildPrologue, firstWarBeats, PROLOGUE } from './prologue.ts'
import { isTrivia, WORLD_GAPS } from './watchPace.ts'
import { playAt, READ_SECONDS } from './watchStats.ts'
import { castOf, moreOfWar, threadLine, warEndLine, warEndOwed, warOf, worldStoryPlan, realmsOf, type Told } from './threads.ts'
import { freeSeconds, GLANCE, glanceFor, type GlanceKind } from './glance.ts'

const argv = ((globalThis as { process?: { argv: string[] } }).process?.argv ?? []).slice(2)
const flag = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }
const has = (k: string) => argv.includes(`--${k}`)

async function main() {
  await loadDramaRules()
  const fs = (await import('node:' + 'fs')) as { appendFileSync(p: string, d: string): void; readFileSync(p: string): Uint8Array }
  const v8 = (await import('node:' + 'v8')) as { deserialize(b: Uint8Array): unknown }
  const old = has('old'), end = 60 * (Number(flag('minutes')) || 10)
  for (const seed of (flag('seeds') ?? '509052,42,7,2718').split(',')) {
    const h = v8.deserialize(fs.readFileSync(`${flag('cache')}/h-${seed}-realistic-${flag('years') ?? 2000}.bin`)) as History
    const ix = buildHistoryIndex(h), pd = politiesOf(h)!, sd = buildStaticDrama(ix, createDramaCtx(h)), NY = ix.notableYear
    const minor = Uint8Array.from(sd.rep, (i) => (i >= 0 && isTrivia(h, h.events[i]) ? 1 : 0))
    const plan = !old ? worldStoryPlan(ix, sd, pd) : buildStoryPlan(sd, NY, { until: h.years, arcs: arcEntries(findArcs(h), sd.rep), minor, gaps: WORLD_GAPS, must: firstWarBeats(ix, sd) })
    const line = (n: number) => { const e = h.events[sd.rep[n]]; return withEventNames(e.year, () => describeEvent(h, e)) }
    const out: { t: number; y: number; k: string; s: string }[] = []
    const pro = buildPrologue(h, pd)
    let t0 = 0
    pro?.lines.forEach((l, i) => { out.push({ t: t0, y: l.from, k: 'PROLOGUE', s: `${l.title}. ${l.body}` }); t0 += PROLOGUE.seconds[i < pro.lines.length - 1 ? Math.min(i, 1) : 2] })
    const from = pro?.to ?? 0
    // the notices and the quiet notice, by storyView.ts's rules
    let cur = 0, clock = 2, quiet = -2
    const quiets: { t: number; from: number; to: number }[] = [], noted: { t: number; n: number }[] = []
    while (cur < plan.noteYear.length && plan.noteYear[cur] <= from) cur++
    const next = (y: number) => { for (let b = 0; b < plan.beatYear.length; b++) if (plan.beatYear[b] >= y && beatKept(plan, b, 1)) return b; return -1 }
    // the looks (storyView.ts syncGlance)
    const looks: { t: number; y: number; s: string }[] = [], kinds: GlanceKind[] = [], places = new Set<number>(), met = new Set<number>()
    const clockAt: { t: number; y: number }[] = []
    let lookAt = -Infinity, idleAt = 0, lastState: DirectorState = DirectorState.Idle, planned: ReturnType<typeof glanceFor> = null, tried = -1
    const play = playAt(plan, from, h.years, 1, undefined, 60, (t, dt, y, state) => {
      if (t + t0 > end) return true
      clockAt.push({ t, y })
      const b = state === DirectorState.Idle ? next(y) : -2
      if (b !== quiet) {
        quiet = -2
        if (b >= 0) {
          const gap = plan.beatYear[b] - y
          if (gap >= 30 && gap >= 2 * DIRECTOR.yps1x) { quiet = b; if (old) quiets.push({ t: t + t0, from: y, to: plan.beatYear[b] }) }
        }
      }
      if (!old) {
        if (state !== DirectorState.Idle) { if (lastState === DirectorState.Idle) { const e = h.events[sd.rep[plan.beatEntry[Math.max(0, next(y))]]]; if (e) realmsOf(h, pd, e).forEach((p) => met.add(p)) } planned = null; tried = -1; idleAt = t }
        else {
          const nb = next(y), until = nb >= 0 ? plan.beatYear[nb] : h.years, yps = DIRECTOR.yps1x
          if (!planned && tried !== nb && t - idleAt >= GLANCE.delay && t - lookAt >= GLANCE.every && freeSeconds(y, until, yps, DIRECTOR.leadSeconds) >= GLANCE.least - GLANCE.delay) {
            planned = glanceFor(h, pd, ix.trade, y, until - (DIRECTOR.leadSeconds + GLANCE.lead) * yps, met, kinds, places)
            tried = nb
          }
          if (planned && y >= planned.year) { looks.push({ t: t + t0, y, s: planned.text }); kinds.push(planned.kind); places.add(planned.place); lookAt = t; planned = null; tried = -1 }
        }
        lastState = state
      }
      clock += dt
      while (cur < plan.noteYear.length && plan.noteYear[cur] <= y) {
        if (y - plan.noteYear[cur] > 30) { cur++; continue }
        if (clock < 2) break
        clock = 0
        noted.push({ t: t + t0, n: plan.noteEntry[cur++] })
        break
      }
    })
    const read = play.shown.filter((c) => c.up >= READ_SECONDS)
    const seen: Told[] = (pro?.lines ?? []).filter((l) => l.event !== undefined).map((l) => ({ event: l.event!, year: l.from, text: l.body }))
    const cast = castOf(h, pd, sd, NY)
    let says = 0, longest = 0
    const wordEnd = new Set<number>(), wordFall = new Set<number>()
    for (const c of read) {
      const i = sd.rep[c.entry], th = old ? null : threadLine(h, pd, seen, i, line(c.entry), { cast, moreOf: (w) => moreOfWar(h, sd, plan, plan.beatEntry.indexOf(c.entry), 1, w) })
      if (th?.again) says++
      if (th && /has taken all of/.test(th.text)) wordFall.add(h.wars.defender[warOf(h, h.events[i])])
      if (th && / (ends this year|ends in |lasts until|over within)/.test(th.text)) wordEnd.add(warOf(h, h.events[i]))
      const moreOf = (w: number) => moreOfWar(h, sd, plan, plan.beatEntry.indexOf(c.entry), 1, w), owed = old ? -1 : warEndOwed(h, i, moreOf)
      if (owed >= 0) { // (storyView.ts syncOwed)
        const at = clockAt.find((x) => x.t > c.t + c.up && x.y >= h.wars.endYear[owed])
        if (at) { const s = warEndLine(h, pd, owed); out.push({ t: at.t + t0, y: at.y, k: '  ending', s }); wordEnd.add(owed); if (/has taken all of/.test(s)) wordFall.add(h.wars.defender[owed]) }
      }
      longest = Math.max(longest, th?.text.length ?? 0)
      seen.push({ event: i, year: h.events[i].year, text: `${line(c.entry)} ${th?.text ?? ''}` })
      out.push({ t: c.t + t0, y: c.beatYear, k: 'CAPTION', s: `[${sd.score[c.entry].toFixed(0)}] ${line(c.entry)}${th ? `\n                      > ${th.text}` : ''}` })
    }
    for (const g of looks) out.push({ t: g.t, y: g.y, k: '  look', s: g.s })
    for (const x of noted) out.push({ t: x.t, y: NY[x.n], k: '  notice', s: `[${sd.score[x.n].toFixed(0)}] ${line(x.n)}` })
    for (const q of quiets) out.push({ t: q.t, y: q.from, k: '  QUIET', s: `nothing great until ${q.to}` })
    out.sort((a, b) => a.t - b.t)
    // ---- the measures
    const T = EventType
    const great = (n: number) => { if (sd.rep[n] < 0) return false; const e = h.events[sd.rep[n]]; return sd.score[n] >= 11 || (e.type as number) === T.PolityEnded }
    let covered = 0, coveredBy = 0
    for (const q of quiets) { let c = 0; for (let n = 0; n < NY.length; n++) if (NY[n] > q.from && NY[n] < q.to && great(n)) c++; covered += c; if (c) coveredBy++ }
    const told = read.map((c) => ({ n: c.entry, e: h.events[sd.rep[c.entry]], y: c.beatYear, pols: [sd.polA[c.entry], sd.polB[c.entry]].filter((p) => p >= 0), war: warOf(h, h.events[sd.rep[c.entry]]) }))
    let touch = 0
    const seenP = new Set<number>(), seenW = new Set<number>()
    for (const c of told) { if (c.pols.some((p) => seenP.has(p)) || (c.war >= 0 && seenW.has(c.war))) touch++; c.pols.forEach((p) => seenP.add(p)); if (c.war >= 0) seenW.add(c.war) }
    const last = told.at(-1)?.y ?? 0
    const wars = [...seenW].filter((w) => h.wars.endYear[w] >= 0 && h.wars.endYear[w] <= last)
    const ended = (w: number) => wordEnd.has(w) || told.some((c) => c.war === w && ((c.e.type as number) === T.PeaceMade || (c.e.type as number) === T.WarBankrupt) || ((c.e.type as number) === T.PolityEnded && c.e.year === h.wars.endYear[w] && (c.e.value === h.wars.attacker[w] || c.e.value === h.wars.defender[w])))
    const realms = [...seenP].filter((p) => told.filter((c) => c.pols.includes(p)).length >= 2 && pd.list[p].endedYear >= 0 && pd.list[p].endedYear <= last)
    const fell = (p: number) => wordFall.has(p) || told.some((c) => (c.e.type as number) === T.PolityEnded && c.e.value === p)
    if (has('list')) for (const p of realms.filter((p) => !fell(p))) console.log(`   (fall not told: ${pd.names[p]} ${pd.list[p].endedYear}, ${told.filter((c) => c.pols.includes(p)).map((c) => Math.floor(c.y)).join(' ')}; beat ${Array.from(plan.beatEntry).some((n) => { const e = h.events[sd.rep[n]]; return e && (e.type as number) === T.PolityEnded && e.value === p })}; entry ${sd.rep.findIndex((i) => i >= 0 && (h.events[i].type as number) === T.PolityEnded && h.events[i].value === p)})`)
    const row = {
      seed: +seed, tag: flag('tag') ?? (old ? 'old' : 'new'), captions: read.length, toYear: Math.round(last), notices: noted.length, quiet: quiets.length, quietOverEvents: coveredBy, eventsCovered: covered,
      wars: wars.length, warsEnded: wars.filter(ended).length, realmsFallen: realms.length, realmsFallTold: realms.filter(fell).length, realmsMet: seenP.size, metOnce: [...seenP].filter((p) => told.filter((c) => c.pols.includes(p)).length === 1).length,
      touch: +(touch / Math.max(1, told.length)).toFixed(2), saysSo: +(says / Math.max(1, told.length)).toFixed(2), looks: looks.length, longestLine: longest, maxGapS: +Math.max(0, ...play.gaps.map((g) => g.s)).toFixed(1),
    }
    if (has('list')) { console.log(`== ${seed}`); for (const x of out) console.log(`${String(Math.floor(x.t / 60)).padStart(2)}:${String(Math.floor(x.t % 60)).padStart(2, '0')} ${String(Math.floor(x.y)).padStart(5)} ${x.k} ${x.s.slice(0, 460)}`) }
    console.log(JSON.stringify(row))
    if (flag('out')) fs.appendFileSync(flag('out')!, JSON.stringify(row) + '\n')
  }
}
if ((globalThis as { process?: { argv: string[] } }).process?.argv[1]?.endsWith('watchTold.ts')) await main()
