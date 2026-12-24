// Throne stories (lane ts0): the words of the story cards, their outcome lines, endings and epitaphs, from History.seat.stories and
// each story's own file (sim/history/seat/stories/tNN.ts). DOM-free: the decision screen, the dashboard's feed, the reign's
// summary and the bots read the same lines. A story's file never reads the History: it gets the names here (StoryWords).
import { OrderKind, SeatOptionKey } from '../../contract.ts'
import type { History, SeatStory } from '../../contract.ts'
import { SEAT } from '../../sim/history/seat/params.ts'
import { storyOf } from '../../sim/history/seat/stories/index.ts'
import { isStoryKind } from '../../sim/history/seat/stories/params.ts'
import type { CardWords, OptionWords, StoryDef, StoryWords } from '../../sim/history/seat/stories/types.ts'
import { HUD, hudRowOf, oddsOfRow } from './throne/hudModel.ts'
import { calledAt, hash, heirName, syllables } from './throne/heirs.ts'
import { otherWord, townWord } from './seatFormat.ts'

export { isStoryKind }

const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const numeral = (n: number) => (n > 1 ? ` ${ROMAN[n - 1] ?? n}` : '')
const HE = { he: 'he', him: 'him', his: 'his' }, SHE = { he: 'she', him: 'her', his: 'her' }

/** The words story run `run` is told with at `year`. */
export function storyWords(h: History, run: SeatStory, year: number): StoryWords {
  const R = h.rulers ?? []
  const r = R[run.reign], pred = r && r.predecessor >= 0 ? R[r.predecessor] : null
  const title = (x: (typeof R)[number]) => `${x.female ? 'Queen' : 'King'} ${x.name}${x.regnal > 1 ? ` ${ROMAN[x.regnal - 1] ?? x.regnal}` : ''}`
  const P = h.polities?.[run.polity]
  let cap = -1
  if (P) for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] <= year) cap = P.capitals[i]
  const f = r?.female ?? false
  return {
    year, us: otherWord(h, run.polity, run.polity), capital: townWord(h, cap, year),
    ruler: r ? title(r) : 'the ruler', name: r?.name ?? 'the ruler', female: f, age: r ? year - r.born : 0, before: pred ? title(pred) : '',
    ...(f ? SHE : HE), pronouns: (x) => (x ? SHE : HE),
    kin: (born, female, house = run.house) => heirName(h, house, born, female),
    // (a later ruler of the same name as the story's own, or the one before, is told apart by the numeral: "Musivum V", not "Musivum died, and Musivum was crowned")
    crowned: (born, female) => { const x = calledAt(h, run.house, born, female, year); return r && (x === r.name || x === pred?.name) && (born !== r.born || female !== r.female) ? `${x}${numeral(R.filter((q) => q.dynasty === run.house && q.born === born && q.female === female && q.acceded <= year).pop()?.regnal ?? 1)}` : x },
    stranger: (salt, female = false) => strangerName(h, run, salt, female),
    realm: (q) => otherWord(h, q, run.polity), town: (id) => townWord(h, id, year),
    general: (c) => (h.commanders && c >= 0 && c < h.commanders.count && h.commanders.name[c]) || 'the general',
    pick: (salt, xs) => xs[hash(run.start, run.reign, salt) % xs.length],
  }
}

/**
 * Merge r5: someone from outside taken into house `dynasty` by a story (T5's exile, T11's claimant: OrderKind.ExileHome) keeps, among the
 * heirs, the name the story gave them (null: not one).
 */
export function homeName(h: History, dynasty: number, born: number, female: boolean): string | null {
  for (const run of h.seat?.stories ?? []) {
    const a = run.data
    if ((run.id !== 5 && run.id !== 11) || run.house !== dynasty || a[1] !== born || (a[2] === 1) !== female || !run.cards.some((c) => c.key === SeatOptionKey.StoryWed && !c.failed)) continue
    return run.id === 5 ? heirName(h, a[14], born, female) : strangerName(h, run, born * 5 + 13, female)
  }
  return null
}

/** Whose stranger it is: a story, or anything else of the seat's that began in `start` (lane Y2: a rival). Kept by identity. */
type NameRun = { start: number; house: number }
const used = new WeakMap<History, Map<NameRun, Set<string>>>()
/**
 * Merge r5: the names (lower case) the seat's earlier stories gave to people the record does not name, on the cards shown before `run`
 * began, so that no two stories of a seat have an elector called Amo. Cards of a year already past do not change, so neither does a name.
 */
function usedBefore(h: History, run: NameRun): Set<string> {
  let m = used.get(h)
  if (!m) used.set(h, (m = new Map()))
  const got = m.get(run)
  if (got) return got
  const out = new Set<string>()
  m.set(run, out)
  for (const x of h.seat?.stories ?? []) {
    if (x === run) break
    const def = storyOf(x.id)
    for (const c of def ? x.cards : []) if (c.year < run.start) {
      // (only the strangers are wanted: no heir is named on the way, as heirs are named in order of first sight)
      const w: StoryWords = { ...storyWords(h, x, c.year), kin: () => 'Kin', crowned: () => 'Kin', stranger: (salt, f = false) => { const n = strangerName(h, x, salt, f); out.add(n.toLowerCase()); return n } }
      def!.card(w, c.stage, c.data)
    }
  }
  return out
}

/** A name for someone the record does not name, made from the names of the realm's rulers up to the story's start: the same at every pause. */
export function strangerName(h: History, run: { start: number; house: number }, salt: number, female: boolean): string {
  const all = (h.rulers ?? []).filter((r) => r.acceded <= run.start && r.dynasty !== run.house)
  const own = (h.rulers ?? []).filter((r) => r.acceded <= run.start)
  const pool = (all.length >= 4 ? all : own).filter((r) => r.female === female || all.length < 20).map((r) => r.name)
  const taken = new Set([...own.map((r) => r.name.toLowerCase()), ...usedBefore(h, run)])
  if (pool.length === 0) return female ? 'Ara' : 'Osu'
  for (let t = 0; t < 40; t++) {
    const x = hash(run.start, salt, (female ? 1 : 0) + t * 2)
    const a = syllables(pool[x % pool.length]), b = syllables(pool[(x >>> 8) % pool.length])
    const w = a[0] + b[b.length - 1]
    if (a[0] !== b[b.length - 1] && w.length >= 3 && w.length <= 10 && !taken.has(w)) return w.charAt(0).toUpperCase() + w.slice(1)
  }
  return pool[hash(run.start, salt, 1) % pool.length]
}

interface At { def: StoryDef; run: SeatStory; c: SeatStory['cards'][number]; w: StoryWords; words: CardWords }
const cache = new WeakMap<History, Map<number, At | null>>()

/** The story card decision d is, with its words (null: not one). */
export function storyAt(h: History, d: number): At | null {
  const S = h.seat
  if (!S || d < 0 || d >= S.decisions.count || !isStoryKind(S.decisions.kind[d])) return null
  let m = cache.get(h)
  if (!m) cache.set(h, (m = new Map()))
  const got = m.get(d)
  if (got !== undefined) return got
  const run = S.stories?.[(S.decisions.info?.[d] ?? 0) >> 3], c = run?.cards.find((x) => x.d === d), def = run ? storyOf(run.id) : undefined
  let at: At | null = null
  if (run && c && def) { const w = storyWords(h, run, c.year); at = { def, run, c, w, words: def.card(w, c.stage, c.data) } }
  m.set(d, at)
  return at
}

export const storyTitle = (h: History, d: number): string | null => storyAt(h, d)?.words.title ?? null
export const storySituation = (h: History, d: number): string | null => storyAt(h, d)?.words.situation ?? null
/** The words of option `option` of story card d. */
export function storyOption(h: History, d: number, option: number): OptionWords | null {
  const D = h.seat!.decisions
  return storyAt(h, d)?.words.options[D.optKey[D.optStart[d] + option]] ?? null
}
/** The option takes the power back at once (it has no order, and is still a deed: not the court's own course). */
export const storyDeed = (h: History, d: number, option: number): boolean => storyAt(h, d)?.c.effects.some(([o, e]) => o === option && e[0] === 'reclaim') ?? false

/** The realm's deference after option `option` of story card d, from its HUD row (NaN unknown), and whether it is a reclaim. */
function deferenceAfter(h: History, d: number, option: number): { was: number; now: number; reclaim: boolean } {
  const r = hudRowOf(h, d), was = r && Number.isFinite(r[HUD.Deference]) ? r[HUD.Deference] : 0
  let now = was, reclaim = false
  for (const [o, e] of storyAt(h, d)?.c.effects ?? []) if (o === option) { if (e[0] === 'defer') now += e[1]; else if (e[0] === 'ease') now *= e[1]; else { now = 0; reclaim = true } }
  return { was, now, reclaim }
}

/** The deference story card d's option adds beside its orders (what leaving the card costs over the deferral itself: the court's own pick is carried out too). */
export function storyDefers(h: History, d: number, option: number): number {
  let n = 0
  for (const [o, e] of storyAt(h, d)?.c.effects ?? []) if (o === option && e[0] === 'defer') n += e[1]
  return n
}

/** What the option does to the Authority meter, in words ('' nothing). */
export function storyAuthority(h: History, d: number, option: number): string {
  const { was, now, reclaim } = deferenceAfter(h, d, option)
  const k = (x: number) => Math.min(1, x / SEAT.deferFull), n = Math.round((k(now) - k(was)) * 100)
  // (merge r5: what taking the power back costs is said whatever it brings)
  if (reclaim) return `${n < 0 ? `Authority +${-n}${now === 0 ? ', to the full' : ''}. ` : n > 0 ? `Authority −${n}. ` : ''}The throne is less safe for ${SEAT.reclaimYears === 10 ? 'ten' : SEAT.reclaimYears} years.`
  return n > 0 ? `Authority −${n}.` : n < 0 ? `Authority +${-n}.` : ''
}

/** The 50-year odds after a story's option (NaN when nothing known moves them): its orders' factors (as stakes.ts oddsAfter) and the deference it gives or takes. */
export function storyOdds(h: History, d: number, option: number): number {
  const r0 = hudRowOf(h, d)
  if (!r0) return NaN
  const r = Array.from(r0), D = h.seat!.decisions, o = D.optStart[d] + option
  let moved = false
  for (let k = D.orderStart[o]; k < D.orderStart[o + 1]; k++) {
    if (D.orderKind[k] === OrderKind.Placate) { r[HUD.Crisis] = 0; r[HUD.Overthrow] *= SEAT.placateMul; for (const u of [HUD.Unrest, HUD.Breakaway, HUD.LostShare]) r[u] *= SEAT.placateUnrest; moved = true }
    else if (D.orderKind[k] === OrderKind.Purge) { r[HUD.Overthrow] = 0; moved = true }
  }
  const { was, now, reclaim } = deferenceAfter(h, d, option)
  if (now !== was || reclaim) {
    const k = (x: number) => Math.min(1, x / SEAT.deferFull)
    r[HUD.Overthrow] *= ((1 + SEAT.deferOverthrow * k(now)) / (1 + SEAT.deferOverthrow * k(was))) * (reclaim ? SEAT.reclaimRisk : 1)
    r[HUD.Contest] *= (1 + SEAT.deferContest * k(now)) / (1 + SEAT.deferContest * k(was))
    moved = true
  }
  return moved ? oddsOfRow(r) : NaN
}

/** What came of story card d's answer, for the "Because you…" line ('' unanswered). */
export function storyCame(h: History, d: number): string {
  const at = storyAt(h, d)
  return at && at.c.key >= 0 ? at.words.options[at.c.key]?.came(at.c.failed !== true) ?? '' : ''
}

/** The endings that say who has the throne now. */
const THRONED = /(?:has|have) the throne|is on the throne|has it now|new court|sits beside it/
/**
 * The stories that ended in (from, to]: how each came out, with its last card. `since` (merge v6, AI play-test #6: "Luma has the throne", told
 * the year his son was crowned): what to add when an ending tells who reigns and another does by `to` ('' nothing).
 */
export function storyEndings(h: History, from: number, to: number, p = -1): { d: number; year: number; text: string; since: string }[] {
  const out: { d: number; year: number; text: string; since: string }[] = []
  for (const run of h.seat?.stories ?? []) {
    if (run.end < 0 || run.end <= from || run.end > to || (p >= 0 && run.polity !== p) || run.cards.length === 0) continue
    const text = storyOf(run.id)!.ending(storyWords(h, run, run.end), run.outcome, run)
    const later = THRONED.test(text) ? (h.rulers ?? []).filter((r) => r.polity === run.polity && r.acceded > run.end && r.acceded <= to).pop() : undefined
    const name = later ? `${later.female ? 'Queen' : 'King'} ${later.name}${numeral(later.regnal)}` : ''
    out.push({ d: run.cards[run.cards.length - 1].d, year: run.end, text, since: later ? ` That was in ${run.end}: ${later.ended >= 0 && later.ended <= to ? 'others have come to the throne since' : `${name} has the throne now`}.` : '' })
  }
  return out
}

/** The epitaph lines the reign's stories earned (ended by `year`). */
export function storyEpitaphs(h: History, reign: number, year: number): string[] {
  const r = reign >= 0 ? h.rulers?.[reign] : undefined
  return (h.seat?.stories ?? []).filter((x) => x.reign === reign && r !== undefined && x.end >= 0 && x.end <= year && x.cards.length > 0)
    .map((x) => storyOf(x.id)!.epitaph(storyWords(h, x, x.end), x.outcome, x)).filter(Boolean)
}

/** The stories running at `year` (the dashboard, metrics). */
export const storiesAt = (h: History, year: number): SeatStory[] => (h.seat?.stories ?? []).filter((x) => x.start <= year && (x.end < 0 || x.end > year))

