// lane W2: samples for the calibration of the 50-year odds. Runs a seed's unseated history and, at every 5th year and in any
// year a war, a disputed succession or a usurpation opens (tag 2: the years a card shows), writes the HUD row (seat/hud.ts
// hudRow, what the throne would show) of the 15 largest realms, and every blow that befell each realm, year by year. One JSON
// file per (seed, preset); a file already there is skipped, so a rerun resumes.
// Run: node --experimental-strip-types --no-warnings scripts/odds/collect.ts <outDir> <preset> <seed...>
// With PERSONA=<id> (needs --import ./scripts/css-register.mjs) a bot first plays the largest realm of 800 for 500 years, and
// the samples are the rows of its own cards only, in the history its orders made: the odds as a player meets them.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { AccessionHow, EventType } from '../../src/contract.ts'
import type { PresetName } from '../../src/contract.ts'
import { generateWorld } from '../../src/sim/index.ts'
import { runHistory } from '../../src/sim/history/index.ts'
import type { HistoryOptions } from '../../src/contract.ts'
import { HUD_N, hudRow } from '../../src/sim/history/seat/hud.ts'

const [outDir, preset, ...seeds] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const YEARS = 2000, FROM = 400, SPAN = 50, TOP = 15

for (const seedS of seeds) {
  const seed = Number(seedS)
  const file = `${outDir}/${preset}-${seed}.json`
  if (existsSync(file)) { console.log('have', file); continue }
  const t0 = performance.now()
  let options: HistoryOptions = { preset: preset as PresetName }
  if (process.env.PERSONA) {
    const { runBot, pickSeat } = await import('../../src/bots/headless.ts')
    const { personaOf } = await import('../../src/bots/personas.ts')
    const { resolveRun } = await import('../../src/bots/presets.ts')
    const { decodeOrders } = await import('../../src/contract.ts')
    options = resolveRun(preset).historyOptions
    const seat = pickSeat(seed, 800, options)
    const b = await runBot({ seed, seat, persona: personaOf(process.env.PERSONA).persona, span: 500, historyOptions: options })
    options = { ...options, seat, orders: decodeOrders(b.o) }
  }
  /** [polity, year, kind, value]: what befell a realm. */
  const blows: [number, number, string, number][] = []
  const rows: object[] = []
  let prevPol = new Int32Array(0), prevPop = new Float64Array(0), prevPP = new Float64Array(0)
  let evSeen = 0, rSeen = 0
  const run = runHistory(generateWorld(seed, options.seat ? { subdivisions: 48 } : undefined), { ...options, years: options.seat ? 1360 : YEARS }, (s) => {
    const ps = s.pol!, R = s.rul!, y = s.year, ev = s.events
    const hot = new Set<number>()
    for (let e = evSeen; e < ev.length; e++) {
      const x = ev[e]
      if (x.type === EventType.SuccessionCrisis) { blows.push([x.value, y, 'contest', 0]); hot.add(x.value) }
      else if (x.type === EventType.CrownDefault) blows.push([x.value, y, 'default', x.extra ?? 0])
      else if (x.type === EventType.WarDeclared && x.value >= 0) { hot.add(ps.wAtt[x.value]); hot.add(ps.wDef[x.value]) }
      else if (x.type === EventType.BecameVassal && (x.extra ?? 0) === 0 && x.value < 1000 && x.settlement >= 0) blows.push([ps.polity[x.settlement], y, 'vassal', x.value])
    }
    evSeen = ev.length
    for (let r = rSeen; r < R.rHow.length; r++) {
      if (R.rHow[r] === AccessionHow.Usurped) { blows.push([R.rPolity[r], y, 'usurp', 0]); hot.add(R.rPolity[r]) }
      else if (R.rHow[r] === AccessionHow.Conquered) blows.push([R.rPolity[r], y, 'conquered', 0])
    }
    rSeen = R.rHow.length
    // people lost to risings and to others this year, by the towns that changed hands
    const rise = new Map<number, number>(), taken = new Map<number, number>()
    for (let i = 0; i < prevPol.length; i++) {
      const p = prevPol[i], q = ps.polity[i]
      if (p < 0 || p === q || q < 0 || s.outpost[i] || prevPP[p] <= 0) continue
      const m = ps.pParent[q] === p && ps.pFounded[q] >= y - 1 ? rise : taken
      m.set(p, (m.get(p) ?? 0) + prevPop[i] / prevPP[p])
    }
    for (const [p, v] of rise) blows.push([p, y, 'rise', Number(v.toFixed(4))])
    for (const [p, v] of taken) blows.push([p, y, 'taken', Number(v.toFixed(4))])
    const N = s.pop.length
    prevPol = Int32Array.from({ length: N }, (_, i) => (i < ps.polity.length ? ps.polity[i] : -1))
    prevPop = Float64Array.from({ length: N }, (_, i) => s.pop[i]); prevPP = new Float64Array(ps.pcap)
    for (let i = 0; i < N; i++) if (prevPol[i] >= 0 && !s.outpost[i]) prevPP[prevPol[i]] += prevPop[i]
    if (y < FROM || y > YEARS - SPAN) return
    if (options.seat) return
    const grid = y % 5 === 0
    if (!grid && hot.size === 0) return
    const top = [...ps.alive].sort((a, b) => ps.pPop[b] - ps.pPop[a] || a - b).slice(0, TOP)
    for (const p of top) {
      if (!grid && !hot.has(p)) continue
      const row: number[] = []
      hudRow(s, p, row, 0)
      const wars: number[] = []
      for (const w of ps.activeWars) if (ps.wAtt[w] === p || ps.wDef[w] === p) wars.push(w)
      const r = R.cur[p]
      rows.push({ p, y, tag: (grid ? 1 : 0) + (hot.has(p) ? 2 : 0), row: Array.from({ length: HUD_N }, (_, i) => (Number.isFinite(row[i]) ? Number(row[i].toPrecision(5)) : null)), wars, lost: y - R.lost[p], reign: r >= 0 ? y - R.rAcc[r] : -1, how: r >= 0 ? R.rHow[r] : -1, age: r >= 0 ? y - R.rBorn[r] : -1, sub: ps.pSub[p] >= 0 ? 1 : 0 })
    }
  })
  const h = run.history, W = h.wars
  const D = h.seat?.decisions
  if (D) for (let d = 0; d < D.count; d++) if (D.year[d] <= 1310 && (d === 0 || D.year[d] !== D.year[d - 1]))
    rows.push({ p: D.polity[d], y: D.year[d], tag: 1, row: Array.from(D.hud!.subarray(d * HUD_N, (d + 1) * HUD_N), (x) => (Number.isFinite(x) ? Number(x.toPrecision(5)) : null)), wars: [], how: -1, reign: -1, age: -1 })
  const wars = Array.from({ length: W.count }, (_, w) => [W.kind[w], W.attacker[w], W.defender[w], W.startYear[w], W.endYear[w], W.outcome[w]])
  const ends = h.polities.map((p) => [p.foundedYear, p.endedYear, p.endCause])
  writeFileSync(file + '.tmp', JSON.stringify({ seed, preset, hudN: HUD_N, rows, blows, wars, ends })); renameSync(file + '.tmp', file)
  console.log(file, rows.length, Math.round((performance.now() - t0) / 1000), 's')
}
