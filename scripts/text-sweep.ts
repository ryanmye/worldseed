// Text sweep (lane W4): every line the chronicle, the inspector and the throne's cards would show for some worlds, scanned for
// bad grammar, unfilled placeholders, towns spelled two ways in one line, and the most repeated lines.
//
//   node --import ./scripts/css-register.mjs --experimental-strip-types --no-warnings scripts/text-sweep.ts gen  <dir> [seeds] [presets]
//   node ... scripts/text-sweep.ts scan <dir> [seeds] [presets]
//
// gen simulates (2000 years unseated, and two personas on the throne for 300) and keeps each History under <dir>, skipping what
// is there; scan only words them, so a text change is checked in seconds. Lines go to <dir>/<name>.txt, findings to stdout.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { deserialize, serialize } from 'node:v8'
import type { History } from '../src/contract.ts'
import { spokenNameAt } from '../src/sim/names/spoken.ts'
import { changeYears, spokenName } from '../src/ui/languageData.ts'

const [mode, dir, seedArg, presetArg] = process.argv.slice(2)
if (!dir || (mode !== 'gen' && mode !== 'scan')) { console.error('text-sweep.ts gen|scan <dir> [seeds] [presets]'); process.exit(2) }
const seeds = (seedArg ?? '1,42,1234,61343').split(',').map(Number)
const presets = (presetArg ?? 'realistic,dramatic').split(',')
const PERSONAS = ['aggressive', 'greedy:1', 'cautious']
const file = (seed: number, preset: string, what: string) => `${dir}/${preset}-${seed}-${what.replace(':', '')}.v8`

async function gen() {
  const { generateWorld, simulateHistory } = await import('../src/sim/index.ts')
  const { resolveRun } = await import('../src/bots/presets.ts')
  const { pickSeat, runBot } = await import('../src/bots/headless.ts')
  const { personaOf } = await import('../src/bots/personas.ts')
  const keep = (f: string, h: History) => { writeFileSync(f + '.tmp', serialize(h)); renameSync(f + '.tmp', f) }
  for (const seed of seeds) for (const preset of presets) {
    const opts = resolveRun(preset).historyOptions
    const w = file(seed, preset, 'world')
    if (!existsSync(w)) { keep(w, simulateHistory(generateWorld(seed, { subdivisions: 48 }), { ...opts, years: 2000 })); console.error('done', w) }
    for (const p of PERSONAS) {
      const f = file(seed, preset, p)
      if (existsSync(f)) continue
      const { persona, ambition } = personaOf(p)
      const seat = { ...pickSeat(seed, 700, opts), ...(ambition !== null ? { ambitions: [ambition] } : {}) }
      keep(f, (await runBot({ seed, seat, persona, span: 300, historyOptions: opts })).history)
      console.error('done', f)
    }
  }
}

// ---------- a DOM that only keeps text (createChronicle's rows are read, never drawn)
function fakeDom() {
  const el = (): unknown => {
    const o: Record<string, unknown> = { textContent: '', className: '', style: { setProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false } }
    return new Proxy(o, { get: (t, k) => (k in t ? t[k as string] : k === 'parentElement' ? null : () => undefined), set: (t, k, v) => { t[k as string] = v; return true } })
  }
  const g = globalThis as unknown as Record<string, unknown>
  g.document = { createElement: el, body: el(), addEventListener() {}, documentElement: el() }
  g.window = { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }
  g.location = { search: '' }
  g.localStorage = { getItem: () => null, setItem() {} }
  return el() as HTMLElement
}

/** Lines that give two names on purpose. */
const RENAMED = /renamed|rededicated|refounded|known as|Known as|call(?:ing|ed)? it|its name|old name|old town's name|royal name|becomes| is \S+ again/

interface Line { src: string; year: number; text: string }

const RULES: [string, RegExp][] = [
  ['placeholder', /\{[a-zA-Z]*\}|undefined|\bNaN\b|\bnull\b|\[object|Infinity/],
  ['empty bits', / {2,}|\( ?\)| ,| \.(?!\d)|,,|\.\.(?!\.)|: ?$|^[ ,.]|\bof (?=[,.;:]|$)|\bthe (?=[,.;:]|$)/],
  ['a/an', /(?<![\w’'])a (?!one|eu)[aeio]\w+|(?<![\w’'])an (?!hour|heir|hon)[b-df-hj-np-tv-z]\w+/],
  ['one + plural', /(?<![\d,.–-])\b1 (?:years|towns|men|people|chances|provinces|wars|realms|ports|deaths|settlements|ships|islands|houses|cities|asks|months|days|raids|expeditions|routes|events)\b/],
  ['doubled word', /(?<![\w’'])([A-Za-z]+) \1(?![\w’'])/],
  ['doubled article', /\b(?:the|a|an) (?:the|a|an)\b/i],
  ['mixed apostrophes', /’.*'|'.*’/],
  ['title twice', /\b(?:King|Queen|House) (?:King|Queen|House)\b|\bHouse of House\b/],
  ['zero', /(?<![\d.,])0 (?:years|towns|men|people|dead)\b|\(0/],
  ['agreement', /\b(?:peoples|towns|realms|lords|provinces|craftsmen|merchants) (?:is|has|was)\b|\bone town (?:are|have|rise)\b/i],
  ['tense', /\bdid not \w+ed\b/],
]

async function scan() {
  const container = fakeDom()
  const { createChronicle } = await import('../src/ui/chronicle.ts')
  const { buildHistoryIndex } = await import('../src/ui/historyIndex.ts')
  const { describeEventFor } = await import('../src/ui/format.ts')
  const { withEventNames } = await import('../src/ui/renamingData.ts')
  const { decisionCardModel } = await import('../src/ui/seat/cardModel.ts')
  const { reignSummary } = await import('../src/ui/seat/throne/summary.ts')
  const total = new Map<string, number>()
  const repeats = new Map<string, number>()
  let lines = 0
  for (const seed of seeds) for (const preset of presets) for (const what of ['world', ...PERSONAS]) {
    const f = file(seed, preset, what)
    if (!existsSync(f)) continue
    const h = deserialize(readFileSync(f)) as History
    const out: Line[] = []
    if (what === 'world') {
      const ix = buildHistoryIndex(h)
      const chr = createChronicle(container, { onSelect() {} })
      chr.setIndex(ix)
      for (let k = 0; k < ix.notableKind.length; k++) { const d = chr.describe(k, h.years); if (d) out.push({ src: 'chronicle', year: ix.notableYear[k], text: d.text }) }
      for (const e of h.events) {
        for (const id of new Set([e.settlement, e.other])) if (id >= 0 && id < h.settlements.length && (id === e.settlement)) out.push({ src: 'inspector', year: e.year, text: withEventNames(e.year, () => describeEventFor(h, e, id)) })
      }
    } else if (h.seat) {
      const D = h.seat.decisions
      for (let d = 0; d < D.count; d++) {
        let n = 1, t = 1
        for (let e = d - 1; e >= 0 && D.year[e] === D.year[d]; e--) { n++; t++ }
        for (let e = d + 1; e < D.count && D.year[e] === D.year[d]; e++) t++
        const m = decisionCardModel(h, d, n, t), y = m.year
        const add = (src: string, text: string) => { if (text) out.push({ src, year: y, text }) }
        add('card title', m.title); add('card', m.situation); add('defer', m.defer.note); add('ambition', m.ambition)
        for (const o of m.options) { add('option', `[${o.label}] (${o.badge}) ${o.note}`); add('odds', o.stakes.odds) }
        for (const c of m.callbacks) add('callback', c.text)
        for (const x of m.news) add('news', x)
      }
      const own = new Set(D.polity.slice ? [...D.polity] : [])
      for (const r of h.rulers ?? []) if (own.has(r.polity) && r.ended > h.seat.seat.from) out.push({ src: 'reign', year: r.ended, text: Object.values(reignSummary(h, r, r.ended) as unknown as Record<string, unknown>).flat().map((x) => (typeof x === 'object' && x ? Object.values(x).filter((v) => typeof v === 'string').join(' / ') : typeof x === 'string' ? x : '')).filter(Boolean).join(' | ') })
    }
    writeFileSync(f.replace('.v8', '.txt'), out.map((l) => `${l.year}\t${l.src}\t${l.text}`).join('\n'))
    lines += out.length
    const found = new Map<string, string[]>()
    const hit = (rule: string, l: Line, extra = '') => { const a = found.get(rule) ?? found.set(rule, []).get(rule)!; a.push(`${l.year} ${l.src}: ${l.text}${extra}`) }
    // towns spelled two ways: a written (founding or renamed) name beside the spoken one, or two years' spoken forms
    const written = new Map<string, number[]>()
    h.settlements.forEach((s, i) => { const a = written.get(s.name); if (a) a.push(i); else written.set(s.name, [i]) })
    // every form a town was ever said by (two years' spoken forms in one line: "Benowi ... beyond Benewi")
    const forms = new Map<string, Set<number>>()
    const years = [...changeYears(h)]
    if (what === 'world') h.settlements.forEach((s, id) => {
      for (const y of [s.foundedYear, ...years.filter((y) => y > s.foundedYear)]) { const f = spokenName(h, id, y) ?? s.name; const a = forms.get(f); if (a) a.add(id); else forms.set(f, new Set([id])) }
    })
    for (const l of out) {
      if (l.src === 'chronicle' && !RENAMED.test(l.text)) {
        const ws = [...new Set(l.text.match(/[A-ZÀ-Þ][\p{L}’'ʻ-]{2,}/gu) ?? [])]
        for (let a = 0; a < ws.length; a++) for (let b = a + 1; b < ws.length; b++) for (const id of forms.get(ws[a]) ?? []) {
          if (!forms.get(ws[b])?.has(id)) continue
          // (two towns may share a form: only when one of the two is no town's name that year)
          const odd = [ws[a], ws[b]].filter((w) => ![...forms.get(w)!].some((i) => spokenName(h, i, l.year) === w))
          if (odd.length) hit('two years\' spellings', l, `   <<${ws[a]} / ${ws[b]}>>`)
        }
      }
      for (const [rule, re] of RULES) if (re.test(l.text)) hit(rule, l)
      const words = new Set(l.text.match(/[A-ZÀ-Þ][\p{L}’'ʻ-]{2,}/gu) ?? [])
      if (/^Rose |^The /.test(l.text) && l.src === 'inspector') words.delete('Rose') // (a verb, and a town of that name)
      for (const w of words) for (const id of written.get(w) ?? []) {
        const said = spokenNameAt(h, id, l.year)
        if (said !== w && words.has(said) && !RENAMED.test(l.text)) hit('two spellings', l, `   <<${w} / ${said}>>`)
      }
      if (l.src !== 'inspector') { const k = `${l.src}\t${l.text}`; repeats.set(k, (repeats.get(k) ?? 0) + 1) }
    }
    for (const [rule, xs] of found) {
      total.set(rule, (total.get(rule) ?? 0) + xs.length)
      console.log(`\n## ${preset} ${seed} ${what}: ${rule} ${xs.length}`)
      for (const x of [...new Set(xs)].slice(0, 12)) console.log('  ' + x)
    }
  }
  console.log(`\n# most repeated lines (cards and chronicle, all runs)`)
  for (const [k, n] of [...repeats].filter((x) => x[1] > 2 && !/^(option|odds|defer|ambition)/.test(x[0])).sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(`${n}\t${k}`)
  console.log(`\n# totals: ${lines} lines\n` + [...total].map(([r, n]) => `${r}: ${n}`).join('\n'))
}

await (mode === 'gen' ? gen() : scan())
