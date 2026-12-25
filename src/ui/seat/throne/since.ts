// Merge r6d: what "Since the last card" shows at once, and what waits under More (the owner's phone: a whole war report, seven news lines and a
// 60-word ambition stood before the first option). DOM-free. It only orders and leaves out: every line still comes from the card's model.
//
// - what the card's own text or the scene just watched has told is left out;
// - a watched war's report folds to its headline; one not watched keeps its text;
// - the most important first: how a story ended, what came of a gamble just taken (merge v7), wars, rulers, losses, then what came of a choice, then the rest; at most
//   MAX_ITEMS, and no more lines than the card's situation leaves room for.
import type { CardModel } from '../cardModel.ts'
import { cut, wordsOf } from './brief.ts' // lane Z2
import { cameShortly } from './short.ts' // lane words10
import type { NewsItem } from './callbacks.ts'

/** The scene the player has just watched to its result (sceneView.ts): its war, its year, the ruler who fell in it (-1). */
export interface Watched { war: number; year: number; reign: number }

export interface SinceItem { kind: 'war' | 'news' | 'callback'; /** A war report's title. */ title?: string; result?: 'won' | 'lost' | 'drawn'; text: string }
export interface Since { now: SinceItem[]; more: SinceItem[] }

const MAX_ITEMS = 4
/** lane Z2: an ordinary card (not a story, nor the reign's first) shows what SHORT_WORDS hold, two things at most and one at least, and a war's report by its headline; the rest is a tap away. */
const SHORT_ITEMS = 2, SHORT_WORDS = 18
/** lane v8c: a card told whole (a story, a reign's first, a network's) has the most words of its own: what stands beside them is as short, and an ending longer than LONG_TOLD words shows its first TOLD. */
const STORY_WORDS = 26, LONG_TOLD = 40, TOLD = 30, LONG_STORY = 60
/** Characters a line holds on a phone, and the lines the screen has for the situation and this box together. */
const COLS = 46, ROOM = 18, LEAST = 4, MOST = 10
const lines = (t: string): number => Math.ceil(t.length / COLS)
/** Merge v6: the lines a first option holds before it takes room from this box (an option of link version 5's length). */
const OPTION = 4, OPT_COLS = 44
/** Merge v7: the lines the table of a war under way takes (lane Z1: a head, a row each, and the rule over it). */
const tableLines = (m: CardModel): number => (m.war ? m.war.rows.length + 2 : 0)
/** The lines the first option takes beyond that (lanes Y2 and Y3: Gain, Price and the ambition's line). */
function optionExtra(m: CardModel): number {
  const o = m.options?.[0] // (a test's model may have none)
  if (!o) return 0
  const wrap = (t: string) => Math.ceil(t.length / OPT_COLS)
  const note = o.stakes.win ? wrap(`Gain. ${o.stakes.win}`) + wrap(`Price. ${o.stakes.price}`) : wrap(o.note)
  return Math.max(0, note + (o.goal ? wrap(o.goal) : 0) + (o.stakes.odds ? 1 : 0) - OPTION) + tableLines(m)
}
const RANK: Record<NewsItem['kind'], number> = { reign: 3, succession: 3, loss: 4, war: 5, works: 8, milestone: 7, ambition: 7, callback: 6, rival: 4, goal: 0.8, house: 0.4, debt: 0.7 }
/** "King Mechil II" in a news line ('' none). */
const rulerIn = (t: string): string => /(?:King|Queen) \S+?(?: [IVX]+)?(?=[ ,(])/.exec(t)?.[0] ?? ''

export function sinceOf(m: CardModel, watched: Watched | null): Since {
  const short = m.brief !== undefined && m.brief !== null && !m.brief.whole, told0 = m.brief?.whole === true, tight = short || told0, most = told0 && wordsOf(m.situation) > LONG_STORY ? 1 : tight ? SHORT_ITEMS : MAX_ITEMS // (a long story: one thing beside it)
  const items: { rank: number; at: number; n: number; item: SinceItem; folded?: SinceItem; names?: string[] }[] = []
  const add = (rank: number, item: SinceItem, folded?: SinceItem, names?: string[]) => items.push({ rank, at: items.length, n: lines(item.text) + (item.title ? 1 : 0), item, folded, names })
  const told = `${m.title} ${m.situation}`, late: SinceItem[] = []
  for (const w of m.warEnds) {
    const whole: SinceItem = { kind: 'war', title: w.title, result: w.result, text: w.text }, head: SinceItem = { ...whole, text: '' }
    if (watched && w.war === watched.war) add(1, head, whole)
    else if (tight) add(1, head, whole)
    else add(1, whole, head)
  }
  for (const x of m.newsItems) {
    const r = x.kind === 'reign' || x.kind === 'succession' || x.kind === 'house' ? rulerIn(x.text) : ''
    if (r && x.year === m.year && told.includes(r)) continue
    if (x.kind === 'house' && /lost the throne|new house|another house|usurper|seized/i.test(told)) continue // lane v8b: (the card is about it)
    if (x.kind === 'reign' && watched && watched.reign >= 0 && x.ruler === watched.reign) continue
    if (x.kind === 'succession' && x.ruler !== undefined && m.callbacks.some((c) => c.text.includes(`took the throne in ${x.year}`))) continue
    if (x.kind === 'war' && x.war !== undefined && m.war && /declares? war on/.test(x.text)) { late.push({ kind: 'news', text: x.text }); continue } // lane words10: the war the table tells of
    if (x.kind === 'war' && x.war !== undefined && (m.warEnds.some((w) => w.war === x.war) || (watched && watched.war === x.war) || (x.year === m.year && /declared war|declares war/i.test(told)))) continue
    add(RANK[x.kind], { kind: 'news', text: x.text }, undefined, x.names)
  }
  for (const t of m.newsRest) add(6, { kind: 'news', text: t })
  // (a story's ending comes without a "Because": the payoff, before all else)
  for (const c of m.callbacks) {
    if (m.war && /^Because [^:]+: the war with .+ came \(\d+\)\.$/.test(c.text)) { late.push({ kind: 'callback', text: c.text }); continue } // (the same war)
    const x: SinceItem = { kind: 'callback', text: m.network ? cameShortly(c.text) : c.text }, long = tight && wordsOf(c.text) > LONG_TOLD // lane v8c
    add(!/^Because /.test(c.text) ? 0 : c.gamble ? 0.5 : 6, long ? { kind: 'callback', text: cut(c.text, TOLD).now } : x, long ? x : undefined)
  }
  if (m.hud?.oddsWhy && (!m.hud.oddsNote || m.hud.oddsWhy.includes(' in spite of '))) add(9, { kind: 'news', text: m.hud.oddsWhy })
  items.sort((a, b) => a.rank - b.rank || a.at - b.at)
  const out: Since = { now: [], more: [] }
  let room = Math.max(LEAST - Math.min(2, optionExtra(m)), Math.min(MOST, ROOM - lines(m.situation)) - optionExtra(m))
  let words = 0
  for (const x of items) {
    if (x.names?.length && x.names.every((t) => out.now.some((y) => `${y.title ?? ''} ${y.text}`.includes(t)))) { out.more.push(x.item); continue } // lane v8b: (the town of the goal is named above)
    if (tight && out.now.length > 0 && !x.names && words + wordsOf(x.item.title ?? '') + wordsOf(x.item.text) > (short ? SHORT_WORDS : STORY_WORDS)) { out.more.push(x.folded && (x.item.text === '' || x.item.kind === 'callback') ? x.folded : x.item); continue }
    words += wordsOf(x.item.title ?? '') + wordsOf(x.item.text)
    const folded = x.folded !== undefined && (x.item.text === '' || x.item.kind === 'callback')
    if (out.now.length < most && (x.n <= room || x.names !== undefined || (out.now.length === 0 && !x.folded))) {
      out.now.push(x.item); room -= x.n
      if (folded && x.folded) out.more.push(x.folded)
    } else if (x.folded && !folded && out.now.length < most && room >= 1) { out.now.push(x.folded); room -= 1; out.more.push(x.item) } // (no room for the report: its headline)
    else out.more.push(x.item)
  }
  out.more.push(...late)
  return out
}
