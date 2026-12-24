// lane W2: the 50-year odds against what happened. Reads the samples of collect.ts and prints, for each split (fit, held-out),
// preset and at-war / at-peace, the Brier score of the odds before round 4 and of the odds now, and a reliability table.
// Run: node --experimental-strip-types --no-warnings scripts/odds/calibrate.ts <dataDir> [--json out.json]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { HUD, warLossYearly } from '../../src/sim/history/seat/hud.ts'
import { SUCCESSION } from '../../src/sim/history/rulers/params.ts'
import { ODDS, oddsOfRow, oddsParts } from '../../src/ui/seat/throne/odds.ts'

export const FIT = [7, 11, 23, 42, 61343, 1234], HELD = [1, 3, 99, 500, 2024, 31337]
const dir = process.argv[2]
interface Row { p: number; y: number; tag: number; row: (number | null)[]; how: number; reign: number; age: number }
interface File { rows: Row[]; blows: [number, number, string, number][]; ends: number[][] }

/** The odds as they were before lane W2 (main 8cd9a7f, hudModel.ts oddsOfRow). */
function before(r: number[]): number {
  const v = (i: number) => (Number.isFinite(r[i]) ? r[i] : 0)
  const contest = v(HUD.Contest) === SUCCESSION.extinctContested ? 0 : v(HUD.Contest) // (a house without an heir read as 0 then)
  const rate = v(HUD.Overthrow) + contest * v(HUD.DeathYear) + Math.min(0.05, v(HUD.Default)) + Math.min(1, 4 * v(HUD.LostShare)) + (v(HUD.EnemyRatio) > 0 ? Math.min(0.15, 0.03 * v(HUD.EnemyRatio) ** 2) : 0)
  return Math.exp(-50 * rate) * (r[HUD.Crisis] > 0 ? 0.7 : 1) * (r[HUD.Default] >= 0.5 ? 0.5 : 1)
}
interface S { seed: number; preset: string; war: boolean; grid: boolean; hot: boolean; crisis: boolean; usurped: boolean; ratio: number; was: number; now: number; ok: number; alive: number; parts: Record<string, number>; real: Record<string, number> }
const all: S[] = []
for (const preset of ['realistic', 'dramatic']) for (const seed of [...FIT, ...HELD]) {
  const f = `${dir}/${preset}-${seed}.json`
  if (!existsSync(f)) { console.error('missing', f); continue }
  const d = JSON.parse(readFileSync(f, 'utf8')) as File
  const by = new Map<number, [number, string, number][]>()
  for (const [p, y, k, x] of d.blows) { let a = by.get(p); if (!a) by.set(p, (a = [])); a.push([y, k, x]) }
  for (const q of d.rows) {
    const row = q.row.map((x) => (x === null ? NaN : x))
    row[HUD.WarLoss] = warLossYearly(row[HUD.EnemyRatio]) // (samples taken before the row held it)
    let rise = 0, taken = 0
    const real = { succession: 0, overthrow: 0, war: 0, default: 0, risings: 0 }
    for (const [y, k, x] of by.get(q.p) ?? []) {
      if (y <= q.y || y > q.y + ODDS.years) continue
      if (k === 'contest') real.succession = 1
      else if (k === 'usurp') real.overthrow = 1
      else if (k === 'default') real.default = 1
      else if (k === 'vassal' || k === 'conquered') real.war = 1
      else if (k === 'rise' && (rise += x) >= 0.25) real.risings = 1
      else if (k === 'taken' && (taken += x) >= 0.25) real.war = 1
    }
    const e = d.ends[q.p][1]
    const alive = e >= 0 && e <= q.y + ODDS.years ? 0 : 1
    if (!alive) real.war = 1
    const ok = Object.values(real).some((x) => x) ? 0 : 1
    const K = ODDS as { common: number }, c0 = K.common
    K.common = 1 // (each part alone holds its whole ordinary risk)
    const P = oddsParts(row)
    K.common = c0
    all.push({ seed, preset, war: row[HUD.Wars] > 0, grid: (q.tag & 1) > 0, hot: (q.tag & 2) > 0, crisis: row[HUD.Crisis] > 0, usurped: q.how === 3 && q.reign === 0, ratio: row[HUD.EnemyRatio], was: before(row), now: oddsOfRow(row), ok, alive, parts: { ...P, war: P.war + P.subject }, real })
  }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
const out: object[] = []
function report(name: string, s: S[], table = true) {
  if (s.length === 0) return
  const m = mean(s.map((x) => x.ok))
  const br = (f: (x: S) => number) => mean(s.map((x) => (f(x) - x.ok) ** 2))
  const line = { name, n: s.length, realised: m, meanBefore: mean(s.map((x) => x.was)), meanNow: mean(s.map((x) => x.now)), brierBefore: br((x) => x.was), brierNow: br((x) => x.now), brierConst: m * (1 - m), stillThere: mean(s.map((x) => x.alive)) }
  out.push(line)
  console.log(`\n## ${name}: n ${line.n}, realised ${m.toFixed(3)}, mean before ${line.meanBefore.toFixed(3)} now ${line.meanNow.toFixed(3)}; Brier before ${line.brierBefore.toFixed(4)} now ${line.brierNow.toFixed(4)} (constant ${line.brierConst.toFixed(4)}); realm still there ${line.stillThere.toFixed(3)}`)
  if (!table) return
  console.log('| odds | n before | predicted | realised | n now | predicted | realised |\n|---|---|---|---|---|---|---|')
  for (let b = 0; b < 10; b++) {
    const c = (f: (x: S) => number) => { const t = s.filter((x) => Math.min(9, Math.floor(f(x) * 10)) === b); return t.length ? `${t.length} | ${mean(t.map(f)).toFixed(2)} | ${mean(t.map((x) => x.ok)).toFixed(2)}` : '0 | |' }
    console.log(`| ${b * 10}-${b * 10 + 10}% | ${c((x) => x.was)} | ${c((x) => x.now)} |`)
  }
}
for (const [split, seeds] of [['fit', FIT], ['held-out', HELD]] as const) {
  const s = all.filter((x) => seeds.includes(x.seed)), g = s.filter((x) => x.grid)
  for (const w of [true, false]) {
    report(`${split}, ${w ? 'at war' : 'at peace'}, both presets`, g.filter((x) => x.war === w))
    for (const p of ['realistic', 'dramatic']) report(`${split}, ${w ? 'at war' : 'at peace'}, ${p}`, g.filter((x) => x.war === w && x.preset === p), false)
  }
  report(`${split}, crisis open`, g.filter((x) => x.crisis), false)
  report(`${split}, year of a usurpation`, s.filter((x) => x.usurped), false)
  report(`${split}, year a war, crisis or usurpation opens`, s.filter((x) => x.hot), false)
  for (const [a, b] of [[0, 0.6], [0.6, 1.3], [1.3, 2], [2, 4], [4, 1e9]]) report(`${split}, at war, foe ${a}-${b}x`, s.filter((x) => x.war && x.ratio >= a && x.ratio < b), false)
  console.log(`\nparts (${split}): chance of at least one in 50 years, predicted / realised: ` + ['succession', 'overthrow', 'war', 'default', 'risings'].map((k) => `${k} ${mean(g.map((x) => 1 - Math.exp(-x.parts[k]))).toFixed(3)} / ${mean(g.map((x) => x.real[k])).toFixed(3)}`).join('; '))
}
const j = process.argv.indexOf('--json')
if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1))
