// Bots' reigns, one JSON line each: the years, whether the realm was lost, the cards (year, kind, subject, info, words shown), the wars and which had a
// steering card. The texts of the cards go to <out>.cards, seeds with no realm at the start year to <out>.skipped. Resumable: a reign already in <out> is not played again.
//   node --import ./scripts/css-register.mjs --experimental-strip-types --no-warnings scripts/sims/run.ts <root> <version> <presets> <first seed> <seeds> <out> [players] [years]
// <root> is the tree whose code plays (this one: "$PWD"). A row depends on the code, version, preset, seed, player and years alone, `ms` apart.
declare const process: any
const FS = 'node:fs', CRYPTO = 'node:crypto', FROM = 700
export const PLAYERS = 'cautious,greedy:0,greedy:1,greedy:5,aggressive,random,always-defer'

const w = (t: any): number => String(t ?? '').split(/\s+/).filter(Boolean).length
/** The words a card shows before anything is tapped. */
function shown(m: any, sinceOf: any): number {
  const B = m.brief, s = sinceOf(m, null).now
  let n = w(m.title) + w(m.sub) + w(B?.situation ? B.situation.now : m.situation) + w(m.rivalShort) + w(m.defer.words) + w(m.defer.note)
  for (const y of s) n += w(y.title) + w(y.text)
  if (m.war) for (const r of m.war.rows) n += w(r.label) + w(r.us) + w(r.them)
  m.options.forEach((x: any, i: number) => {
    const b = B?.options?.[i]
    n += w(x.label) + w(x.badge) + 2 + (x.stakes.win ? 2 + w(b ? b.win.now : x.stakes.win) + w(b ? b.price.now : x.stakes.price) : w(b ? b.note.now : x.note)) + (x.quiet?.goal ? 0 : w(x.goal)) + (x.quiet?.odds ? 0 : w(x.stakes.odds))
  })
  return n
}

export interface Batch { root: string; version: number; preset: string; seed: number; players?: string; years?: number; done?: Set<string> }
/** The reigns of one seed and preset, as rows; `done` holds the keys (seed, preset, player) to leave out. */
export async function reigns({ root, version, preset, seed, players = PLAYERS, years = 300, done = new Set() }: Batch, each: (row: any, cards: string) => void): Promise<void> {
  const load = (f: string): Promise<any> => import(/* @vite-ignore */ `${root}/src/${f}`)
  const { runBot, pickSeat } = await load('bots/headless.ts'), { personaOf } = await load('bots/personas.ts'), { resolveRun } = await load('bots/presets.ts')
  const { sinceOf } = await load('ui/seat/throne/since.ts'), { LINK_VERSION } = await load('sim/history/presets.ts')
  if (!(version >= 1 && version <= LINK_VERSION)) throw new Error(`link version ${version}: this code knows 1 to ${LINK_VERSION}`)
  const o = resolveRun(preset, { presetVersion: version }).historyOptions
  let seat: any = null
  for (const who of players.split(',')) {
    if (done.has(seed + preset + who)) continue
    seat ??= pickSeat(seed, FROM, o)
    const t0 = Date.now(), x = await runBot({ seed, seat: { ...seat }, persona: personaOf(who).persona, span: years, historyOptions: o })
    const h = x.history, S = h.seat, D = S.decisions, W = h.wars, last = S.lostYear >= 0 ? S.lostYear : h.years
    const C = x.cards.map((c: any) => [D.year[c.model.d], D.kind[c.model.d], D.subject[c.model.d], D.info[c.model.d], shown(c.model, sinceOf)]), wars: any[] = []
    for (let q = 0; q < W.count; q++) {
      const y = W.startYear[q]
      if (y <= FROM || y > last) continue
      const p = S.polityAt[Math.max(0, y - FROM)], us = W.attacker[q] === p ? 0 : W.defender[q] === p ? 1 : -1
      if (us < 0 || p < 0) continue
      const e = W.endYear[q] >= 0 ? W.endYear[q] : last, foe = us ? W.attacker[q] : W.defender[q]
      const st = (S.steers ?? []).filter((r: any) => r.war === q && r.d >= 0).map((r: any) => [r.year, r.why])
      const near = C.filter((c: any) => c[0] > y && c[0] <= e).map((c: any) => [c[0], c[1], c[2] === foe ? 1 : 0, c[3]])
      wars.push({ q, y, e, open: W.endYear[q] < 0, us, foe, kind: W.kind?.[q], ally: W.ally?.[q] ?? -1, st, near })
    }
    const steers = (S.steers ?? []).map((r: any) => [r.year, r.war, r.why, r.d, r.foe])
    const row = { seed, preset, persona: who, v: version, years: last - FROM, lost: x.lost, cards: C, wars, steers, seat: x.seatParam, o: x.o, ms: Date.now() - t0 }
    const texts = x.cards.map((c: any) => {
      const m = c.model
      return `== ${m.year} k${D.kind[m.d]} i${D.info[m.d]} | ${m.title}\n${m.brief?.situation?.now ?? m.situation}\n` + m.options.map((z: any, i: number) =>
        `  ${z.option === c.decision.option ? '>' : '-'} ${z.label} [${z.badge}] ${z.stakes.win ? m.brief.options[i].win.now + ' / ' + m.brief.options[i].price.now : m.brief.options[i].note.now}`).join('\n')
    })
    each(row, `\n#### ${seed} ${preset} ${who}\n${texts.join('\n')}\n`)
  }
}

async function main([root, version, presets, first, count, out, players, years]: string[]): Promise<void> {
  if (!out) throw new Error('run.ts <root> <version> <presets> <first seed> <seeds> <out> [players] [years]')
  const fs: any = await import(/* @vite-ignore */ FS), { createHash }: any = await import(/* @vite-ignore */ CRYPTO)
  // the row without its time: the same digest here and on GitHub means the same row
  const digest = (row: any): string => createHash('sha256').update(JSON.stringify({ ...row, ms: undefined })).digest('hex').slice(0, 16)
  const done = new Set<string>(!fs.existsSync(out) ? [] : String(fs.readFileSync(out)).split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return x.seed + x.preset + x.persona }))
  for (let seed = Number(first); seed < Number(first) + Number(count); seed++) for (const preset of presets.split(',')) {
    try {
      await reigns({ root, version: Number(version), preset, seed, players: players || undefined, years: years ? Number(years) : undefined, done }, (row, cards) => {
        fs.appendFileSync(out, JSON.stringify(row) + '\n')
        fs.appendFileSync(out + '.cards', cards)
        console.log(seed, preset, row.persona, row.cards.length, 'cards', row.lost ? `lost after ${row.years}` : '', row.ms, 'ms', 'row', digest(row))
      })
    } catch (e) {
      if (!/no realm alive/.test(String(e))) throw e
      fs.appendFileSync(out + '.skipped', `${seed} ${preset}: no realm alive at ${FROM}\n`)
      console.log(seed, preset, 'skipped: no realm alive at', FROM)
    }
  }
}
if (typeof process !== 'undefined' && /[\\/]scripts[\\/]sims[\\/]run\.ts$/.test(process.argv[1] ?? '')) main(process.argv.slice(2)).then(() => process.exit(0), (e) => { console.error(e); process.exit(1) })
