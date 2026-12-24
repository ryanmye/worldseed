// The blood's story tests (lane tsB): names for a card's words outside a history, a run by hand, and a sweep of every wording.
import type { SeatStory } from '../../../../contract.ts'
import type { Exile } from '../../rulers/claimants.ts'
import type { StoryDef, StoryStep, StoryView, StoryWords } from './types.ts'

const HE = { he: 'he', him: 'him', his: 'his' }, SHE = { he: 'she', him: 'her', his: 'her' }
const NAMES = ['Tarn', 'Ilse', 'Hesk', 'Moru', 'Dalit', 'Ono', 'Perrin', 'Sava', 'Ruk', 'Bree']

/** Words for a card at `year` of a ruler born in `born`; `choice` picks the wording. */
export function wordsAt(year: number, born: number, female = false, choice = 0): StoryWords {
  return {
    year, us: 'Tarsa', capital: 'Oru', ruler: female ? 'Queen Asha' : 'King Belo', name: female ? 'Asha' : 'Belo', female, age: year - born, before: choice === 1 ? (female ? 'Queen Asha II' : 'King Belo') : 'King Vask', ...(female ? SHE : HE),
    pronouns: (f) => (f ? SHE : HE), kin: (b, f) => NAMES[(b * 3 + (f ? 1 : 0)) % 5], stranger: (s, f) => NAMES[5 + ((s * 3 + (f ? 1 : 0)) % 5)],
    crowned: (b, f) => (choice === 1 ? 'Orsolo' : NAMES[(b * 3 + (f ? 1 : 0)) % 5]), realm: (q) => `Realm${q}`, town: (t) => `Town${t}`, general: () => 'Hesk', pick: (_s, xs) => xs[choice % xs.length],
  }
}

/** A run of `def` by hand: its data, and its cards as [stage, key, year, failed]. */
export function runOf(id: number, start: number, data: number[], cards: [number, number, number, boolean?][] = [], reign = 1): SeatStory {
  return { id, polity: 0, house: 0, reign, start, end: -1, outcome: 0, data, cards: cards.map(([stage, key, year, failed], d) => ({ d, stage, key, year, data: data.slice(), effects: [], ...(failed ? { failed: true as const } : {}) })) }
}

/** What is wrong with a text ('' nothing): holes, doubled or stray marks, a sentence that starts small. */
export function flaw(t: string): string {
  if (t.length < 4) return 'empty'
  for (const [re, what] of [[/undefined|NaN|null|\[object/, 'a hole'], [/ {2}| [.,;:!?]|\.\.|,,|“”/, 'marks'], [/(^|[.!?] )[a-z]/, 'a small letter'], [/\b(a|an|the) (a|an|the)\b/i, 'two articles']] as [RegExp, string][]) if (re.test(t)) return `${what}: ${t}`
  return ''
}

/** Every wording of the cards of `stages` for these words and data; returns the flaws. */
export function cardFlaws(def: StoryDef, w: StoryWords, stage: number, data: readonly number[], keys: readonly number[]): string[] {
  const c = def.card(w, stage, data), out = [flaw(c.title), flaw(c.situation)]
  for (const k of keys) {
    const o = c.options[k]
    if (!o) { out.push(`no words for option ${k} at stage ${stage}`); continue }
    out.push(flaw(o.label), flaw(o.likely))
    for (const ok of [true, false]) { const t = o.came(ok); out.push(flaw(`Because: ${t}.`)); if (/\.$/.test(t)) out.push(`full stop: ${t}`) }
  }
  return out.filter(Boolean)
}

/** A small stand-in realm 0 for begin and step: reigns as rows, the pool of heirs, events. */
export interface Fake {
  year: number
  /** The reigns: born, acceded, ended (-1), how, cause, house, parent, predecessor, ability, woman. */
  reigns: { born: number; acc: number; end?: number; how?: number; cause?: number; house?: number; parent?: number; pred?: number; ability?: number; female?: number }[]
  heirs?: { born: number; death?: number; female?: number; parent?: number }[]
  events?: { year: number; type: number; settlement: number; value: number }[]
  members?: number
  exiles?: Partial<Exile>[]
}
export function viewOf(f: Fake): StoryView {
  const g = f.reigns, r = g.length - 1, hs = f.heirs ?? []
  const col = (fn: (x: (typeof g)[number], i: number) => number) => g.map(fn)
  const R = {
    cur: [r], pcap: 1, union: [-1], rng: null,
    rPolity: col(() => 0), rDyn: col((x) => x.house ?? 0), rBorn: col((x) => x.born), rAcc: col((x) => x.acc), rEnd: col((x) => x.end ?? -1), rHow: col((x) => x.how ?? 1), rCause: col((x) => x.cause ?? 0),
    rParent: col((x) => x.parent ?? -1), rPred: col((x, i) => x.pred ?? i - 1), rPerson: col((_x, i) => i), rAbility: col((x) => x.ability ?? 1), rFemale: col((x) => x.female ?? 0),
    hN: [hs.length], hBorn: hs.map((x) => x.born), hDeath: hs.map((x) => x.death ?? 9999), hFemale: hs.map((x) => x.female ?? 0), hLegit: hs.map(() => 1), hParent: hs.map((x) => x.parent ?? -1), hChild: hs.map(() => 0),
    cognatic: [1], rLaw: col(() => 3), dFounder: [0, 0, 0],
    claims: { rng: null, won: new Map(), rows: (f.exiles ?? []).map((x) => ({ polity: 0, house: 0, reign: 0, year: 0, born: 0, female: 0, parent: -1, death: 9999, spent: 0, ...x })) },
  }
  const ps = {
    pPeople: [0, 0], pMembers: [f.members ?? 10, 5], pEnded: [-1, -1], pCapital: [0, 1], pPop: [100, 100], pSub: [-1, -1], polity: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0], pCrisisUntil: [0, 0],
    relA: [0], relB: [1], relR: [0.5], relEdges: [[0, 1, 1]],
  }
  const s = { year: f.year, events: f.events ?? [], people: [0, 0], know: { P: 1, contact: [0] } }
  return { s, st: {}, ps, R, year: f.year, p: 0, k: 0, cap: 0, r, house: R.rDyn[r], from: 0 } as unknown as StoryView
}
/** The stage of the card a step asks for (-1 none), or its ending as 'end n'. */
export const said = (x: StoryStep): number | string => (x === null ? -1 : 'card' in x ? x.card.stage : `end ${x.end}`)

/** Every ending of `def` over the data variants: its flaws, and how many differ. */
export function endingFlaws(def: StoryDef, run: (outcome: number) => SeatStory[], outcomes: readonly number[]): { flaws: string[]; different: number } {
  const seen = new Set<string>(), flaws: string[] = []
  for (const o of outcomes) for (const x of run(o)) for (const c of [0, 1]) {
    const w = wordsAt(800, 740, c === 1, c), t = def.ending(w, o, { ...x, end: 800 }), e = def.epitaph(w, o, { ...x, end: 800 })
    seen.add(t); flaws.push(flaw(t), e ? flaw(e) : '')
  }
  return { flaws: flaws.filter(Boolean), different: seen.size }
}

/** What a step says after the run's cards were answered one by one (each read at the view of the year after it). */
export function after(def: StoryDef, run: SeatStory, view: (year: number) => StoryView, year: number): number | string {
  const cards = run.cards.splice(0)
  for (const c of cards) { run.cards.push(c); def.step(view(c.year + 1), run) }
  return said(def.step(view(year), run))
}
