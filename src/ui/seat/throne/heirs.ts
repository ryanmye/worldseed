// Throne slice (lane N3): named heirs. The simulation keeps heirs as birth years only (rulers/state.ts hBorn, hFemale,
// hLegit, hChild); the seat records the living heirs at each decision (History.seat.decisions.heirStart/heirBorn/heirFlags).
// The UI gives each a given name, made from the syllables of the house's own names (its rulers' and the house's), the same
// every time for the same heir (a hash of the house, the birth year and the sex), so a card, the dashboard and the reign
// summary call the same child by the same name. When the heir takes the throne, the ruler's record has its own name, the
// regnal name: the UI says "Aru, crowned as Tika" (historically common: a throne name). DOM-free.
import { SeatOptionKey } from '../../../contract.ts'
import type { History, Ruler } from '../../../contract.ts'
import { homeName } from '../stories.ts'
import { personName } from '../network/people.ts' // lane z3 (used only once both files are loaded)

export interface HeirInfo {
  born: number
  female: boolean
  legit: boolean
  child: boolean
  /** The given name (UI-made, stable). */
  name: string
  age: number
  /** "son", "daughter", "kinsman", "kinswoman" ("natural son" when not legitimate). */
  relation: string
}

export function hash(a: number, b: number, c: number): number {
  let x = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 17, 0x27d4eb2f)) >>> 0
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; x ^= x >>> 12; x = Math.imul(x, 0x297a2d39) >>> 0; x ^= x >>> 15
  return x >>> 0
}

const SYL = /[^aeiouyáéíóúàèìòùâêîôûäëïöüāēīōū]*[aeiouyáéíóúàèìòùâêîôûäëïöüāēīōū]+(?:[^aeiouyáéíóúàèìòùâêîôûäëïöüāēīōū]+$)?/gi

/** The consonants a syllable may begin with, at the end of a cluster ("lg" in Elgak: "el-gak", not "e-lgak"). */
const ONSET = /(?:[bcdfgkpstvz]h?[rl]|[bcdgkpstz]h|.)$/
/** A name's syllables. lane W4: a cluster inside a word is split, so no heir is named "Lgakmat" or "Mbakgot". */
export function syllables(w: string): string[] {
  const out = (w.toLowerCase().match(SYL) ?? [w.toLowerCase()]).slice()
  for (let i = 1; i < out.length; i++) {
    const c = /^[^aeiouyáéíóúàèìòùâêîôûäëïöüāēīōū]*/.exec(out[i])![0]
    const on = ONSET.exec(c)?.[0] ?? ''
    out[i - 1] += c.slice(0, c.length - on.length)
    out[i] = out[i].slice(c.length - on.length)
  }
  return out
}

const cache = new WeakMap<History, Map<string, string>>()

/** The house's own name stock: its rulers' names (by sex where it has both) and the house name. */
function stock(h: History, dynasty: number, female: boolean, born: number): string[] {
  // (only reigns begun by the heir's birth: a later pause, with more reigns, names the same child alike)
  const R = (h.rulers ?? []).filter((r) => r.acceded <= born)
  const same = R.filter((r) => r.dynasty === dynasty && r.female === female).map((r) => r.name)
  const all = R.filter((r) => r.dynasty === dynasty).map((r) => r.name)
  const house = h.dynasties?.[dynasty]?.name
  const out = same.length >= 2 ? same : all.length > 0 ? all : []
  if (house) out.push(house)
  return out.length > 0 ? out : ['Ara', 'Tem', 'Osu']
}

/** The given name of the house's heir born in `born` (stable for the same house, year and sex). */
export function heirName(h: History, dynasty: number, born: number, female: boolean): string {
  assignAll(h)
  let m = cache.get(h)
  if (!m) { m = new Map(); cache.set(h, m) }
  const key = `${dynasty}:${born}:${female ? 1 : 0}`
  const got = m.get(key)
  if (got) return got
  const home = homeName(h, dynasty, born, female)
  if (home !== null) { m.set(key, home); return home }
  const names = stock(h, dynasty, female, born)
  const taken = new Set((h.rulers ?? []).filter((r) => r.dynasty === dynasty && r.acceded <= born).map((r) => r.name.toLowerCase()))
  for (const [k, v] of m) if (k.startsWith(`${dynasty}:`)) taken.add(v.toLowerCase()) // (unique within the house, in order of first sight)
  for (const v of others.get(h) ?? []) taken.add(v) // lane z3
  let name = ''
  for (let t = 0; t < 24 && !name; t++) {
    const x = hash(dynasty, born, (female ? 1 : 0) + t * 2)
    const a = syllables(names[x % names.length]), b = syllables(names[(x >>> 8) % names.length])
    const head = a[0]
    const tail = b.length > 1 ? b[b.length - 1] : b[0]
    if (head === tail || (a.length > 1 && a[1] === tail)) continue // (no "Kruyarkruyar")
    let w = head + ((x >>> 16) % 3 === 0 && a.length > 1 ? a[1] : '') + tail
    if (w.length > 9) w = head + tail
    if (w.length < 3) w = head + b.join('')
    w = w.charAt(0).toUpperCase() + w.slice(1)
    if (!taken.has(w.toLowerCase())) name = w
  }
  if (!name) {
    // (a small stock used up: three syllables from the house's names, the first free one in a fixed order)
    const sy = [...new Set(names.flatMap(syllables))]
    const start = hash(dynasty, born, 99) % Math.max(1, sy.length)
    for (let i = 0; i < sy.length * sy.length && !name; i++) {
      const a = sy[(start + i) % sy.length], b = sy[(start + Math.floor(i / sy.length) + 1) % sy.length]
      const w = (a + b + (female ? 'a' : '')).replace(/^./, (c) => c.toUpperCase())
      if (a !== b && !taken.has(w.toLowerCase())) name = w
    }
    if (!name) name = farName(h, dynasty, born, female, sy, taken)
  }
  m.set(key, name)
  return name
}

/** Endings any of the realm's tongues can carry, for a house whose own syllables are used up. */
const TAILS = { f: ['a', 'ela', 'ina', 'ira', 'una', 'esa', 'ami', 'ora', 'ilu', 'eda', 'ani', 'osa'], m: ['an', 'or', 'en', 'im', 'ul', 'as', 'eron', 'ir', 'om', 'adu', 'esh', 'uk'] } as const
/**
 * Merge r5: a house with every name of its own syllables used (a long line with a small stock) names a child in the manner of the realm's
 * other rulers: a syllable of the house, then one of theirs, then a plain ending. Never a number ("Pilas9": seed 1234, seat 0, 705), and
 * always the same for the same child.
 */
function farName(h: History, dynasty: number, born: number, female: boolean, own: readonly string[], taken: ReadonlySet<string>): string {
  const R = (h.rulers ?? []).filter((r) => r.acceded <= born)
  const realms = new Set(R.filter((r) => r.dynasty === dynasty).map((r) => r.polity))
  const near = [...new Set(R.filter((r) => r.dynasty !== dynasty && realms.has(r.polity)).flatMap((r) => syllables(r.name)))]
  const ends: readonly string[] = female ? TAILS.f : TAILS.m
  const x = hash(dynasty, born, female ? 199 : 198)
  const say = (w: string) => w.replace(/(.)\1\1+/g, '$1$1').replace(/^./, (c) => c.toUpperCase())
  const free = (w: string) => w.length >= 3 && w.length <= 12 && !taken.has(w.toLowerCase())
  const VOWEL = /[aeiouyáéíóúàèìòùâêîôûäëïöüāēīōū]$/i
  for (const mid of [near, ends]) for (let i = 0; i < own.length * mid.length; i++) {
    const a = own[(x + i) % own.length], b = mid[((x >>> 8) + Math.floor(i / own.length)) % mid.length]
    const w = say(mid === ends && VOWEL.test(a) ? a.slice(0, -1) + b : a + b)
    if (a !== b && free(w)) return w
  }
  // (two of the house's syllables and an ending: more names than any house has children)
  for (let i = 0; i < own.length * own.length * ends.length; i++) {
    const a = own[(x + i) % own.length], b = own[((x >>> 8) + Math.floor(i / own.length)) % own.length], c = ends[((x >>> 16) + Math.floor(i / (own.length * own.length))) % ends.length]
    const w = say(a + (VOWEL.test(b) ? b.slice(0, -1) : b) + c)
    if (free(w)) return w
  }
  for (const m of near) for (const m2 of near) for (const c of ends) { const w = say(m + (VOWEL.test(m2) ? m2.slice(0, -1) : m2) + c); if (m !== m2 && free(w)) return w }
  for (const m of near) for (const c of ends) { const w = say((own[x % own.length] ?? '') + (VOWEL.test(m) ? m.slice(0, -1) : m) + c); if (free(w)) return w }
  for (const a of ends) for (const b of ends) { const w = say(`${own[x % own.length] ?? 'Ar'}${a}${b}`); if (!taken.has(w.toLowerCase())) return w }
  return say(own[x % own.length] ?? 'Ara') // (two of one name, as houses do)
}

/** Names every heir the seat has recorded, in order of first sight (decision rows, then birth): a later pause names alike. */
function assignAll(h: History): void {
  if (assigning.has(h) || done.has(h)) return
  assigning.add(h)
  const D = h.seat?.decisions
  if (D && D.heirStart && D.heirBorn && D.heirFlags) for (let d = 0; d < D.count; d++) {
    const r = reignAt(h, D.polity[d], D.year[d])
    if (!r || r.dynasty < 0) continue
    const xs: number[] = []
    for (let i = D.heirStart[d]; i < D.heirStart[d + 1]; i++) xs.push(i)
    xs.sort((a, b) => D.heirBorn![a] - D.heirBorn![b])
    for (const i of xs) heirName(h, r.dynasty, D.heirBorn[i], (D.heirFlags[i] & 1) !== 0)
  }
  // lane z3: a network's kinsmen, exiles and heirs at the table, in the order they were met (link version 7: a Network seat's rows name no realm of its own)
  const N = h.seat?.network
  if (N?.tales) {
    const all: [number, number, number, number, number, boolean][] = []
    N.people.forEach((x) => all.push([x.known, 0, x.id, x.source === 2 || x.source === 3 ? x.ref : -1, x.born, x.female]))
    N.tales.forEach((t, i) => { if (t.house >= 0) all.push([t.year, 1, i * 2, t.house, t.born, t.female], [t.year, 1, i * 2 + 1, t.house, t.born2, t.female2]) })
    N.cards.forEach((c, i) => c.options.forEach((o, j) => { const r = c.reign >= 0 ? h.rulers?.[c.reign] : undefined; if (r && D!.optKey[D!.optStart[c.d] + j] === SeatOptionKey.PullHeir) all.push([D!.year[c.d], 2, i, r.dynasty, o.at, o.detail === 1]) }))
    all.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
    // (nobody met later is called like someone we know)
    const known = new Set<string>()
    others.set(h, known)
    for (const [, kind, id, house, born, female] of all) if (house >= 0) heirName(h, house, born, female); else if (kind === 0) known.add(personName(h, N.people[id]).toLowerCase())
  }
  // (rulers who were heirs before the seat: their given names come after)
  assigning.delete(h)
  done.add(h)
}
const assigning = new WeakSet<History>()
/** lane z3: the made-up people of a network, by name (link version 7). */
const others = new WeakMap<History, Set<string>>()
const done = new WeakSet<History>()

/** The reign of polity p at `year` (History.rulers), or null. */
export function reignAt(h: History, p: number, year: number): Ruler | null {
  let cur: Ruler | null = null
  for (const r of h.rulers ?? []) if (r.polity === p && r.acceded <= year && (r.ended < 0 || r.ended > year)) cur = r
  return cur
}

/** The heirs recorded at decision d (alive then), oldest first. */
export function heirsAt(h: History, d: number): HeirInfo[] {
  const D = h.seat?.decisions
  if (!D || !D.heirStart || !D.heirBorn || !D.heirFlags || d < 0 || d >= D.count) return []
  const y = D.year[d]
  const r = reignAt(h, D.polity[d], y)
  const dyn = r?.dynasty ?? -1
  const out: HeirInfo[] = []
  for (let i = D.heirStart[d]; i < D.heirStart[d + 1]; i++) {
    const born = D.heirBorn[i], f = D.heirFlags[i]
    const female = (f & 1) !== 0, legit = (f & 2) !== 0, child = (f & 4) !== 0
    const rel = child ? (female ? 'daughter' : 'son') : female ? 'kinswoman' : 'kinsman'
    out.push({ born, female, legit, child, name: heirName(h, dyn, born, female), age: y - born, relation: legit || !child ? rel : `natural ${rel}` })
  }
  return out.sort((a, b) => a.born - b.born)
}

/** The heir of decision d born in `born` (the Designate option's target), or null. */
export function heirOf(h: History, d: number, born: number): HeirInfo | null {
  return heirsAt(h, d).find((x) => x.born === born) ?? null
}

/** "Aru (son, 23)". */
export function heirPhrase(x: HeirInfo): string {
  return `${x.name} (${x.relation}, ${x.age === 0 ? 'a newborn' : x.age === 1 ? '1 year old' : x.age})`
}

/**
 * Merge r5: what the realm calls the person of house `dynasty` born in `born` at `year`: the crowned name once on the throne ("Tika", as the
 * dashboard and the news have it), the given name before.
 */
export function calledAt(h: History, dynasty: number, born: number, female: boolean, year: number): string {
  let on: Ruler | null = null
  for (const r of h.rulers ?? []) if (r.dynasty === dynasty && r.born === born && r.female === female && r.acceded <= year) on = r
  return on ? on.name : heirName(h, dynasty, born, female)
}

/** "Aru, crowned as Tika", or the name of any ruler who had no other. */
export function crownedAs(h: History, r: Ruler): string {
  const given = r.dynasty >= 0 ? heirName(h, r.dynasty, r.born, r.female) : r.name
  return given !== r.name && r.how === 1 ? `${given}, crowned as ${r.name}` : r.name
}
