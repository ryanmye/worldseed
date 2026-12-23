import { existsSync, readFileSync } from 'node:fs'
import { HUD, warLossYearly } from '../../src/sim/history/seat/hud.ts'
import { ODDS, oddsParts } from '../../src/ui/seat/throne/odds.ts'
const FIT = [7, 11, 23, 42, 61343, 1234]
const O = ODDS as unknown as Record<string, number>
const rows: { r: number[]; ok: number; w: number }[] = []
for (const pr of ['realistic', 'dramatic']) for (const s of FIT) {
  const f = `${process.argv[2]}/${pr}-${s}.json`
  if (!existsSync(f)) continue
  const d = JSON.parse(readFileSync(f, 'utf8'))
  const by = new Map<number, [number, string, number][]>()
  for (const [p, y, k, x] of d.blows) { let a = by.get(p); if (!a) by.set(p, (a = [])); a.push([y, k, x]) }
  for (const q of d.rows) {
    if (!(q.tag & 1)) continue
    const r = q.row.map((x: number | null) => (x === null ? NaN : x)); r[HUD.WarLoss] = warLossYearly(r[HUD.EnemyRatio])
    let a = 0, b = 0, ok = 1
    for (const [y, k, x] of by.get(q.p) ?? []) if (y > q.y && y <= q.y + 50) { if (k === 'rise') { a += x; if (a >= .25) ok = 0 } else if (k === 'taken') { b += x; if (b >= .25) ok = 0 } else ok = 0 }
    const e = d.ends[q.p][1]; if (e >= 0 && e <= q.y + 50) ok = 0
    rows.push({ r, ok, w: r[HUD.Wars] > 0 ? 1 : 0 })
  }
}
const base = ['laterBase', 'overthrowBase', 'defaultBase', 'risingBase', 'warBase'], b0 = base.map((k) => O[k])
const H = (k: number) => { base.forEach((n, i) => (O[n] = b0[i] * k)); return rows.map((x) => { const p = oddsParts(x.r); return p.succession + p.overthrow + p.war + p.default + p.risings + p.subject }) }
const h0 = H(0), h1 = H(1)
for (const sg of [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4]) for (const k of [0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1]) {
  let ll = 0, br = 0, mw = 0, nw = 0, mp = 0, bw = 0
  rows.forEach((x, i) => { const p = Math.min(0.999, Math.exp(-sg * (h0[i] + k * (h1[i] - h0[i])))); ll -= x.ok ? Math.log(p) : Math.log(1 - p); br += (p - x.ok) ** 2; if (x.w) { mw += p - x.ok; nw++; bw += (p - x.ok) ** 2 } else mp += p - x.ok })
  console.log(sg, k, 'LL', (ll / rows.length).toFixed(4), 'Brier', (br / rows.length).toFixed(4), 'war', (bw / nw).toFixed(4), 'bias war', (mw / nw).toFixed(3), 'peace', (mp / (rows.length - nw)).toFixed(3))
}
