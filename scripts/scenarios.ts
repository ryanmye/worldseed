// Scenarios, by script (src/scenario). Each step appends to a file as it goes, and skips what is there, so a stopped run goes on.
//   run:  node --import ./scripts/css-register.mjs --experimental-strip-types --no-warnings scripts/scenarios.ts <step> ...
//   find --seeds 1,42 [--out cand.jsonl]                starts in the histories of these seeds (one simulation a seed, about 15-30 s)
//   candidates [--per 8]                                the ones worth trying, one a line
//   try <seed:polity:from:theme>... [--out tries.jsonl] [--bots cautious,...]   the bots play a start
//   write [--per 4] [--from <date>] [--keep-six]         src/scenario/picks.ts from the tries (favourites.txt first), with a new edition of the daily
//   check                                                every pick still offers what its words say
// For a new link version: find, candidates, try, write, then npx vitest run src/scenario.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { generateWorld, simulateHistory } from '../src/sim/index.ts'
import { resolveRun } from '../src/bots/presets.ts'
import { NET_PLAYERS, playNetwork } from './netPlayers.ts'
import { runBot } from '../src/bots/headless.ts'
import { personaOf } from '../src/bots/personas.ts'
import { LINK_VERSION } from '../src/sim/history/presets.ts'
import { findStarts, goalOf, promise, SPAN, THEMES, type Found, type Theme } from '../src/scenario/finder.ts'
import { judge, type Start } from '../src/scenario/goals.ts'
import { seatOf, type Pick } from '../src/scenario/scenarios.ts'
import { dailyPick, dayKey, nextDay, round, type Edition } from '../src/scenario/daily.ts'
import { polityWord } from '../src/ui/seat/seatFormat.ts'
import { rulerTitle } from '../src/ui/seat/throne/callbacks.ts'
import { reignAt } from '../src/ui/seat/throne/heirs.ts'
import type { History } from '../src/contract.ts'

const argv = process.argv.slice(3)
const arg = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d }
const RUNS = '/home/claude/runs/sv'
const lines = (f: string): Record<string, unknown>[] => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
const opts = resolveRun('dramatic').historyOptions
export const BOTS = ['cautious', 'aggressive', 'greedy:0', 'greedy:1', 'greedy:3', 'always-defer', 'random', 'random#2']

function namesAt(h: History, p: number, y: number, f: Record<string, number>): Pick['names'] {
  if (f.age === undefined) return { realm: polityWord(h, f.foe), ruler: '' } // (strings: the realm to rule)
  const r = reignAt(h, p, y)
  return { realm: polityWord(h, p), ruler: r ? rulerTitle(r) : 'The ruler', ...(f.foe !== undefined ? { foe: polityWord(h, f.foe) } : {}) }
}
/** strings: any capital will do, so the finder offers none: the capital of the realm with the most towns, every 75 years. */
function crowns(h: History, seed: number): Found[] {
  const out: Found[] = [], seen = new Set<number>()
  for (let y = 600; y <= 900; y += 75) {
    let best: Found | null = null
    for (const P of h.polities ?? []) {
      const c = P.capitals.filter((_, i) => P.capitalYears[i] <= y).at(-1) ?? -1, facts = c >= 0 && !seen.has(c) ? promise(h, 'strings', c, y) : null
      if (facts && facts.foe === P.id && facts.towns > (best?.facts.towns ?? 0)) best = { seed, polity: c, from: y, span: SPAN.strings, goal: goalOf('strings', facts), theme: 'strings', facts, fate: 'open' }
    }
    if (best) { seen.add(best.polity); out.push(best) }
  }
  return out
}
interface Try { start: string; bot: string; score: number; state: string; cards: number; facts: Record<string, number>; names: Pick['names'] }
/** Written by hand, best first: taken for the six while they still offer their theme and can be won and lost. */
const FAVOURITES: string[] = (existsSync(new URL('../src/scenario/favourites.txt', import.meta.url)) ? readFileSync(new URL('../src/scenario/favourites.txt', import.meta.url), 'utf8') : '').split('\n').map((x) => x.split('#')[0].trim()).filter(Boolean)

const step = process.argv[2]
if (step === 'find') {
  const out = arg('out', `${RUNS}/cand-v${LINK_VERSION}.jsonl`), done = new Set(lines(out).map((x) => x.seed))
  for (const seed of arg('seeds', '1').split(',').map(Number)) {
    if (done.has(seed)) continue
    const t = performance.now()
    const h = simulateHistory(generateWorld(seed, { subdivisions: 48 }), { ...opts, years: 1500 })
    const f = [...findStarts(h, seed), ...crowns(h, seed)]
    appendFileSync(out, JSON.stringify({ seed, ms: Math.round(performance.now() - t), found: f }) + '\n')
    console.log(seed, `${((performance.now() - t) / 1000).toFixed(0)} s`, Object.entries(f.reduce<Record<string, number>>((a, x) => ({ ...a, [x.theme]: (a[x.theme] ?? 0) + 1 }), {})).map(([k, v]) => `${k} ${v}`).join(', '))
  }
} else if (step === 'try') {
  const out = arg('out', `${RUNS}/tries-v${LINK_VERSION}.jsonl`)
  const done = new Set(lines(out).map((x) => `${x.start}|${x.bot}`))
  for (const spec of argv.filter((x) => /^\d+:\d+:\d+:/.test(x))) {
    const [seed, polity, from, theme] = spec.split(':')
    const net = theme === 'strings', bots = net ? NET_PLAYERS : arg('bots', BOTS.join(',')).split(',')
    let start: Start | null = null
    for (const bot of bots) {
      if (done.has(`${spec}|${bot}`)) continue
      const [id, k] = bot.split('#')
      const span = SPAN[theme as Theme]
      const t0 = performance.now(), seat = seatOf(theme as Theme, +polity, +from), nr = net ? playNetwork(+seed, seat, bot, span, opts) : null
      const r = nr ? { history: nr.history, o: nr.o, cards: { length: nr.cards }, wallMs: performance.now() - t0 } : await runBot({ seed: +seed, seat, persona: personaOf(id).persona, span, historyOptions: opts, rngSeed: k ? +k * 7919 + +seed : undefined })
      const facts = promise(r.history, theme as Theme, +polity, +from)
      if (!facts) { console.log(spec, 'does not offer', theme); break }
      start ??= { seed: +seed, polity: +polity, from: +from, span, goal: goalOf(theme as Theme, facts) }
      const v = judge(r.history, start)
      appendFileSync(out, JSON.stringify({ start: spec, bot, ...v, cards: r.cards.length, facts, names: namesAt(r.history, +polity, +from, facts), o: r.o, s: Math.round(r.wallMs / 1000) }) + '\n')
      console.log(spec, bot, v.state, v.why ?? '', v.year, `${v.value}/${v.need}`, `score ${v.score}`, `${r.cards.length} cards`, `${Math.round(r.wallMs / 1000)} s`)
    }
  }
} else if (step === 'candidates') {
  // the starts worth the bots' time: early ones (a phone waits for the years before them), a theme spread over many worlds
  const per = Number(arg('per', '8')), before = Number(arg('before', '1150')), out: string[] = []
  const all = lines(arg('in', `${RUNS}/cand-v${LINK_VERSION}.jsonl`)).flatMap((x) => (x.found ?? []) as { theme: Theme; seed: number; polity: number; from: number; facts: Record<string, number>; fate: string }[])
  for (const t of THEMES) {
    const seen = new Map<number, number>()
    // (first the starts that go wrong with nobody on the throne, but not at once: there is something to do, and time to do it)
    const worth = (x: { fate: string; from: number }) => (!x.fate.startsWith('lost') ? 1 : Number(x.fate.split('@')[1]) - x.from >= 8 ? 0 : 2)
    const c = all.filter((x) => x.theme === t && x.from <= before && x.facts.towns >= (t === 'last' ? 1 : 5)).sort((a, b) => worth(a) - worth(b) || a.from - b.from)
    let k = 0
    for (const x of c) { if ((seen.get(x.seed) ?? 0) >= 2 || k >= per) continue; seen.set(x.seed, (seen.get(x.seed) ?? 0) + 1); k++; out.push([x.seed, x.polity, x.from, t].join(':')) }
  }
  console.log(out.join('\n'))
} else if (step === 'write') {
  // the picks: a start is fit when some test reigns win it and some lose it, and leaving everything to the court does not win it
  const by = new Map<string, Try[]>()
  for (const x of lines(arg('in', `${RUNS}/tries-v${LINK_VERSION}.jsonl`)) as unknown as Try[]) if (x.names) by.set(x.start, [...(by.get(x.start) ?? []), x])
  const fit: { spec: string; p: Pick; off: number;  }[] = []
  for (const [spec, ts] of by) {
    const [seed, polity, from, theme] = spec.split(':'), t = theme as Theme, won = ts.filter((x) => x.state === 'won').length, idle = ts.find((x) => x.bot === 'always-defer')
    const cards = ts.reduce((a, x) => a + x.cards, 0) / ts.length
    if (ts.length < 4 || won === 0 || won === ts.length || idle?.state === 'won' || cards < 4) continue
    fit.push({ spec, off: Math.abs(won / ts.length - 0.35), p: { theme: t, v: LINK_VERSION, seed: +seed, polity: +polity, from: +from, span: SPAN[t], goal: goalOf(t, ts[0].facts), facts: ts[0].facts, names: ts[0].names, tests: ts.map((x) => x.score) } })
  }
  // (six on the page: the young lion's towns are what a version 6 throne offers anyway, so it is the daily's only)
  const PAGE = THEMES.filter((t) => t !== 'lion')
  const six = PAGE.map((t) => { const c = fit.filter((x) => x.p.theme === t ).sort((a, b) => a.off - b.off); return FAVOURITES.map((f) => c.find((x) => x.spec === f)).find(Boolean) ?? c[0] })
  for (const [i, t] of PAGE.entries()) console.log(t, six[i] ? `${six[i]!.spec} ${six[i]!.p.tests.filter((x) => x >= 100).length} of ${six[i]!.p.tests.length}` : 'NONE FIT', `pool ${fit.filter((x) => x.p.theme === t && x !== six[i]).length}`)
  const FILE = new URL('../src/scenario/picks.ts', import.meta.url)
  const was = existsSync(FILE) ? (await import('../src/scenario/picks.ts')) as { SIX?: readonly Pick[]; EDITIONS?: readonly Edition[] } : {}
  const old: Edition[] = [...was.EDITIONS ?? []]
  if (argv.includes('--replace')) old.pop()
  // at most --per of a theme and two of a world, none that an edition before had. Each time the start least like the theme's others: another
  // number of test reigns won it, a realm of another size, another world; then the best balanced
  const per = Number(arg('per', '4')), had = new Set(old.flatMap((e) => e.pool).map((p) => `${p.seed}:${p.polity}:${p.from}`)), worlds = new Map<number, number>(), pool: Pick[] = []
  const won = (p: Pick) => p.tests.filter((x) => x >= 100).length, size = (p: Pick) => (p.facts.towns < 10 ? 0 : p.facts.towns < 25 ? 1 : 2)
  for (let k = 0; k < per; k++) for (const t of THEMES) {
    const mine = pool.filter((p) => p.theme === t), like = (p: Pick) => 2 * mine.filter((q) => won(q) === won(p)).length + mine.filter((q) => size(q) === size(p)).length + 2 * (worlds.get(p.seed) ?? 0)
    const c = fit.filter((x) => x.p.theme === t && !pool.includes(x.p) && !had.has(`${x.p.seed}:${x.p.polity}:${x.p.from}`) && (worlds.get(x.p.seed) ?? 0) < 2).sort((a, b) => like(a.p) - like(b.p) || a.off - b.off || (a.spec < b.spec ? -1 : 1))[0]
    if (c) { pool.push(c.p); worlds.set(c.p.seed, (worlds.get(c.p.seed) ?? 0) + 1) }
  }
  // a new edition of the daily begins three days on, when phones have fetched the release; the editions before it stay as they are
  // (--from <date>: another day; --replace: the last edition is rewritten, for one never released)
  const today = dayKey(new Date()), from = arg('from', nextDay(today, 3))
  if (old.length && (from <= today || from <= old.at(-1)!.from)) throw new Error(`an edition must begin after today and after the last one (${old.at(-1)!.from}): days already played keep their throne`)
  // (the day after the last edition's last day must be another kind of throne too)
  const order = round(pool), eve = old.length ? dailyPick(nextDay(from, -1), old).theme : null
  while (eve && order[0]?.theme === eve && order.some((p) => p.theme !== eve)) order.push(order.shift()!)
  // (--keep-six: the start page keeps its six)
  const page = argv.includes('--keep-six') && was.SIX ? was.SIX : six.filter((x) => !!x).map((x) => x!.p)
  const row = (p: Pick) => `  ${JSON.stringify(p)},`
  writeFileSync(FILE, `// Written by scripts/scenarios.ts write: do not edit. The starts on the start page, and the daily's editions (daily.ts Edition).\nimport type { Edition } from './daily.ts'\nimport type { Pick } from './scenarios.ts'\n\nexport const SIX: readonly Pick[] = [\n${page.map(row).join('\n')}\n]\nexport const EDITIONS: readonly Edition[] = [\n${[...old, { from, pool: order }].map((e) => `{ from: '${e.from}', pool: [\n${e.pool.map(row).join('\n')}\n] },`).join('\n')}\n]\n`)
} else if (step === 'check') {
  const { SIX, EDITIONS } = await import('../src/scenario/picks.ts'), { broken } = await import('../src/scenario/check.ts')
  let bad = 0
  for (const p of [...SIX, ...EDITIONS.flatMap((e) => e.pool)]) { const x = broken(p); if (x) bad++; console.log(x ? 'BROKEN' : 'ok    ', p.theme, `${p.seed}:${p.polity}:${p.from}`, x) }
  process.exit(bad ? 1 : 0)
}
process.exit(0)
