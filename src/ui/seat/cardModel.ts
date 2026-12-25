// seat: the decision screen's content as data (DOM-free). decisionCard.ts renders exactly this, and the bot harness
// (src/bots) reads exactly this, so a bot sees what the seat UI shows at that pause and nothing more (fun-harness rule:
// the real seat interface, fog included; EVALUATION §4 Lane 2). Every field is a string or number the screen displays
// (or, for `key`, the option's glyph, which the card draws from the key; `option`, the index the click sends).
import { DEFER_OPTIONS, DecisionKind, OrderKind } from '../../contract.ts'
import type { History } from '../../contract.ts'
import { SEAT, deferCost } from '../../sim/history/seat/params.ts'
import { deciderButton, deciderName } from './decider.ts'
import { decisionSituation, decisionTitle, optionExpects, optionLabel, optionMeta } from './seatFormat.ts'
import type { OptionTint } from './seatFormat.ts'
// lane N3 (throne slice): stakes, callbacks, news and the HUD (src/ui/seat/throne/*; N1's new-system cards keep their own modules)
import { stakesOf, storyLeft, wallsNoop, type Stakes } from './throne/stakes.ts'
import { callbacksAt, realmNews, type NewsItem } from './throne/callbacks.ts'
import { warEnds } from './throne/warEnd.ts' // lane W3
import { isStoryKind } from './stories.ts' // merge v7
import { hudModel, type HudModel } from './throne/hudModel.ts'
import { networkCardModel } from './network/model.ts' // lane sn0
import { netCardAt, type NetPanel } from './network/words.ts' // lane sn0
import { smallTownWords } from './throne/freeTown.ts' // merge r5
import { ambitionLine, ambitionParts, goalMove, goalNow } from './throne/ambition.ts'
import { rivalLine, rivalShort } from './throne/rival.ts' // lane Y2
import { steerStand, type WarStand } from './throne/steer.ts' // lane Z1
import { goalTownWords } from './throne/goalTowns.ts' // lane v8b
import { revenueWords } from './throne/bargain.ts' // lane v8b
import { authorityWhy, bindAt, borrowedAt, chestShort, chestWhy, debtAt, movedWords, spentWords, sumBadge, tooDear } from './throne/bind.ts' // lane Z2
import { briefOf, type Brief } from './throne/brief.ts' // lane Z2

/** lane sn0: a person's medallion on a network's card (throne/heraldry.ts portrait; `key` a stable id). */
export interface CardFace { key: number; female: boolean; age: number; crowned: boolean; name: string }

export interface CardOptionModel {
  /** lane sn0: the person the option is about. */
  face?: CardFace
  /** The option index the card's button sends (pick(option)). */
  option: number
  /** The glyph's option key (SeatOptionKey), drawn on the card. */
  key: number
  label: string
  tag: string
  tint: OptionTint
  badge: string
  /** The line of consequence ("The court expects…"). */
  note: string
  /** The option is the court's own course (no orders: the "Wait" badge). */
  court: boolean
  aria: string
  /** lane N3: plain words of what likely follows, the risk word, and the 50-year odds move where known. */
  stakes: Stakes
  /** lane Y2: what it does for the ambition ("If the town falls, that makes 4 of 8 towns."; '' nothing). */
  goal: string
  /** lane Z2: the ambition's line or the odds say little that is new here: they wait under Details. */
  quiet?: { goal: boolean; odds: boolean }
}

export interface CardModel {
  /** lane sn0: the person the card is about, shown in place of its scene. */
  face?: CardFace
  /** The decision row (what pick() is called for; the URL's Choice target d * 8 + option). */
  d: number
  title: string
  /** "701 · decision 1 of 2". */
  sub: string
  year: number
  situation: string
  /** The Authority meter: 0..1 now, and what leaving the matter would take away (0..1). */
  authority: { value: number; cost: number; body: string; why: string; /** lane Z2: what moved it since the last card ("a new ruler −12"). */ moved?: string }
  options: CardOptionModel[]
  /** "Do nothing — let <body> decide", the court's pick and the hint (the option sent: DEFER_OPTIONS.defer). */
  defer: { option: number; words: string; pickLabel: string; hint: string; note: string }
  /** The place "Show me" flies to (-1: no Show me button). */
  place: number
  /** lane N3: "Because you…" lines (outcomes of earlier choices resolved since the previous card), each with its decision. */
  callbacks: { d: number; text: string; /** Merge v7: what came of a gamble of your own (a high or grave risk) on the last card's year. */ gamble?: boolean }[]
  /** lane N3: the realm's news since the previous card (successions, reigns ended, wars ended). */
  news: string[]
  /** Merge r6d: the same in parts, for what the screen shows at once (throne/since.ts): the realm's news, and the wars told in a line. */
  newsItems: NewsItem[]
  newsRest: string[]
  /** lane W3: the realm's wars that ended since the previous card, told whole (throne/warEnd.ts); d: the player's decision behind it (-1). */
  warEnds: { year: number; result: 'won' | 'lost' | 'drawn'; title: string; text: string; d: number; /** Merge r6d: the war (History.wars). */ war: number }[]
  /** lane N3: the throne HUD at this decision (meters, hazards, 50-year odds). */
  hud: HudModel | null
  /** lane sn0: a Network seat's panel (purse, exposure, offices, houses), shown in place of the Authority meter. */
  network?: NetPanel
  /** lane sn0: what cannot be done now, shown greyed after the options with why (too dear, a door that is shut). */
  short?: { key: number; label: string; tag: string; tint: OptionTint; badge: string; why: string; note: string }[]
  /** lane N3: the declared ambition and how it stands ('' none). */
  ambition: string
  /** Merge r6d: its short line, and the rest of it, shown on a tap. */
  ambitionShort: string
  ambitionMore: string
  /** lane Y2: the ambition's count, always in sight ("3 of 8 towns", 0..1, how it moved since the last card), null without one; and the rival in a line ('' none). */
  goal: { name: string; short: string; share: number; moved: number } | null
  rival: string
  /** Merge v6: the rival in a few words, on the row that opens the rest of the box ('' none). */
  rivalShort: string
  /** lane Z2: what the card shows at once (the rest under Details), one entry per option in order (a network's: network/brief.ts). */
  brief: Brief | null
  /** lane Z2 (link version 7): the crown's chest beside the Authority meter: its words, its share of eight years, what it does; and what moved Authority since the last card. */
  chest: { text: string; share: number; why: string; /** Merge v7: what moved it since the last card ('' nothing). */ moved: string } | null
  /** lane Z1: how the war stands, on a card about one of our wars under way (null: another card). */
  war: WarStand | null
}

/** Decision d, taken at the last card's year, was a gamble of the player's own: an option of a high or grave risk. */
function gambled(h: History, d: number, year: number): boolean {
  const D = h.seat!.decisions, o = D.chosen[d]
  if (D.year[d] !== year || o < 0 || D.deferred?.[d] === 1) return false
  const r = stakesOf(h, d, o).risk
  return r === 'grave' || r === 'high' || isStoryKind(D.kind[d]) // (and what a story made of the answer)
}

/** The Authority meter of decision d (1 - deference / SEAT.deferFull, and the cost of a deferral, less for a divisive matter). */
export function authorityOf(h: History, d: number): CardModel['authority'] {
  const D = h.seat!.decisions
  const p = D.polity[d]
  const z = bindAt(h, d) // lane Z2 (link version 7)
  const dv = z ? ((100 - z.authority) * SEAT.deferFull) / 100 : h.deference && p >= 0 && p < h.deference.count ? h.deference.value[p] : 0
  const auth = Math.max(0, 1 - dv / SEAT.deferFull)
  const cost = (deferCost(D.divisive[d]) + storyLeft(h, d)) / SEAT.deferFull // (lane N3d: what seat/system.ts adds; merge v7: with what the court's pick on a story takes)
  const body = deciderName(h, h.seat!.seat, D.year[d])
  // (lane N3d: the cost is what the next year takes; the meter then recovers a fiftieth of what is lost each year and a tenth with
  // each decision you take, so the next card may show a little less: play-test #2 read "−8" and then saw −6)
  const why = `Authority: how far the realm still waits on you. Each matter you leave to ${body} lowers it, routine business least, a grave matter most (its blame they bear). It recovers a little each year, and each decision you take yourself restores a tenth of what is lost. Low, ${body} rule in all but name, and the throne is less safe.`
  if (z) return { value: auth, cost, body, why: authorityWhy(z, body), moved: movedWords(z) }
  return { value: auth, cost, body, why }
}

/**
 * The Do nothing button's hint: how grave the matter is and what leaving it costs. lane R4 (play-test #3: a killer flood was
 * "Routine business"): a disaster is named by its toll (the dead, the towns struck: History.disasters), while the cost words stay
 * the deferral's own (deferCost of the card's divisiveness), so the label never promises a cost the meter does not take.
 */
export function deferHint(h: History, d: number): string {
  const D = h.seat!.decisions
  const grave = D.divisive[d] >= 0.5
  const cost = D.kind[d] === DecisionKind.Tidings ? 'nothing is lost by leaving it.' : grave ? 'the blame will fall on them, but the realm sees you stand aside.' : 'little authority is lost by leaving it.'
  if (D.kind[d] === DecisionKind.Ambition) return 'Your court would have you simply hold on to what you have; you can still be remembered for that.' // lane Y2
  if (D.kind[d] === DecisionKind.Disaster) {
    const X = h.disasters, row = D.subject[d]
    const dead = X && row >= 0 && row < X.count ? X.deaths[row] : 0, struck = X && row >= 0 && row < X.count ? X.struck[row] : 0
    const toll = [dead >= 10 ? `some ${roundDead(dead)} dead` : '', struck >= 2 ? `${struck} towns struck` : ''].filter(Boolean).join(', ')
    const label = dead >= 5000 || struck >= 5 ? 'A great calamity' : dead >= 500 || struck >= 2 ? 'A calamity' : dead >= 10 ? 'A disaster' : 'A local disaster'
    // (lane W4, play-test #4: "A great calamity (some 460 dead, 5 towns struck): little authority is lost by leaving it")
    return `${label}${toll ? ` (${toll})` : ''}: ${dead >= 500 || struck >= 2 ? 'leave it, and the survivors will thank those who acted, not you.' : cost}`
  }
  // (merge r5: "A grave matter" of a rising in a place of 76 people: a town's rising is as grave as its share of the realm)
  if (grave && (D.kind[d] === DecisionKind.Revolt || D.kind[d] === DecisionKind.Commune)) {
    const small = smallTownWords(h, D.subject[d], D.polity[d], D.year[d])
    if (small) return `${small}: ${cost}`
  }
  return grave ? `A grave matter: ${cost}` : `Routine business: ${cost}`
}
const roundDead = (x: number) => (x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : Math.round(x)).toLocaleString('en-US')

/** lane Z2: an option's odds move by three points or more. */
const oddsMove = (t: string): boolean => { const m = /: [<>]?(\d+)% → [<>]?(\d+)%/.exec(t); return m !== null && Math.abs(Number(m[1]) - Number(m[2])) >= 3 }
/** The decision screen for decision d (`n` of `total` this year). */
export function decisionCardModel(h: History, d: number, n: number, total: number): CardModel {
  if (netCardAt(h, d) !== null) return networkCardModel(h, d, n, total) // lane sn0
  const D = h.seat!.decisions
  const count = D.optStart[d + 1] - D.optStart[d]
  const options: CardOptionModel[] = []
  for (let i = 0; i < count; i++) {
    if (wallsNoop(h, d, i)) continue // (lane R4: walls the town cannot raise, or has: not offered; the keys number what is shown)
    const m = optionMeta(h, d, i)
    const label = optionLabel(h, d, i)
    const stakes = stakesOf(h, d, i)
    // (lane N3: an option without orders says what happens, not "the court keeps its own counsel"; one with orders adds the likely outcome)
    const note = stakes.win ? stakes.likely : m.court ? // (lane Y3: what it can win and what it costs, throne/bargain.ts)
      stakes.likely : [optionExpects(h, d, i), stakes.likely].filter(Boolean).join(' ')
    options.push({ option: i, key: m.key, label, tag: m.tag, tint: m.tint, badge: m.badge, note, court: m.court, stakes, goal: goalMove(h, d, i), quiet: { goal: !/\d+ of \d+ (?!years)/.test(goalMove(h, d, i)), odds: !oddsMove(stakes.odds) }, aria: `${options.length + 1}. ${label}. ${m.tag}. ${note} Risk: ${stakes.risk}.${stakes.odds ? ` ${stakes.odds}.` : ''}${goalMove(h, d, i) ? ` Your ambition: ${goalMove(h, d, i)}` : ''}${m.badge ? ` (${m.badge})` : ''}` })
  }
  const words = deciderButton(h, h.seat!.seat, D.year[d])
  const pickLabel = optionLabel(h, d, D.courtPick[d])
  const hint = deferHint(h, d)
  // lane N3: what came of earlier choices, and the realm's news, since the previous card
  let prev = -1
  for (let x = d - 1; x >= 0; x--) if (D.year[x] < D.year[d]) { prev = D.year[x]; break }
  const since = prev >= 0 ? prev : h.seat!.seat.from
  // (lane N3d: decision 2 of 2 does not tell the same news again: the first card of the year has it)
  const first = n <= 1
  const callbacks = first ? callbacksAt(h, D.year[d], since).map((c) => ({ d: c.d, text: c.text, ...(gambled(h, c.d, since) ? { gamble: true } : {}) })) : []
  const newsItems = first && D.polity[d] >= 0 ? realmNews(h, D.polity[d], since, D.year[d], false) : []
  const news = newsItems.map((x) => x.text)
  const ends = first && D.polity[d] >= 0 ? warEnds(h, D.polity[d], since, D.year[d]) : { full: [], rest: [] }
  { const P = h.seat!.tidings?.[D.kind[d] === DecisionKind.Tidings ? D.info?.[d] ?? -1 : -1]?.peace; if (P) ends.full = ends.full.filter((r) => r.war !== P.war && !P.also.includes(r.war)) } // lane v11: the card itself tells them
  news.push(...ends.rest)
  // lane Y2
  // (merge v6, AI play-test #6: beside a card that has just asked for the ambition nothing is counted yet, and a new one's count has not fallen from the old one's)
  let chosen = -1
  for (let e = d - 1; e >= 0 && chosen < 0; e--) if (D.kind[e] === DecisionKind.Ambition) chosen = D.year[e]
  const g = D.kind[d] === DecisionKind.Ambition || chosen === D.year[d] ? null : goalNow(h, D.year[d]), g0 = g && prev >= 0 && chosen < prev ? goalNow(h, prev) : null
  const z = bindAt(h, d), situation = decisionSituation(h, d) // lane Z2
  // lane v8b (AI play-test #8): a war paid with borrowed money says so when it has happened
  const lent = first ? borrowedAt(z) : 0
  if (lent) newsItems.push({ year: D.year[d], kind: 'debt', text: `The court borrowed ${revenueWords(lent)} for the war, without asking.` })
  // lane v8b (AI play-test #8): the town that joined or left the count under the title is named
  if (first && g && g.met < 0) newsItems.push(...goalTownWords(h, D.polity[d], Math.max(since, chosen), D.year[d], decisionTitle(h, d)).map((x) => ({ year: x.year, kind: 'goal' as const, text: x.text, names: x.names })))
  const short = tooDear(h, d)
  // (merge v7, AI play-test: a story's gold was offered by a crown with an empty chest: shown greyed, as every price that cannot be paid)
  if (z && isStoryKind(D.kind[d])) for (let i = options.length - 1; i >= 0 && options.length > 1; i--) {
    const x = options[i], o = D.optStart[d] + x.option
    let gold = false
    for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === OrderKind.Placate) gold = true
    if (!gold || z.chest >= SEAT.placateR) continue
    options.splice(i, 1)
    short.unshift({ key: x.key, label: x.label, tag: x.tag, tint: x.tint, badge: sumBadge(SEAT.placateR), why: 'Too dear', note: `The chest holds ${z.chest < 0.05 ? 'nothing' : `${z.chest.toFixed(1)} of a year’s revenue`}.` })
  }
  return {
    brief: briefOf(D.kind[d], situation, options.map((o) => ({ win: o.stakes.win, price: o.stakes.price, note: o.note, badge: o.badge, court: o.court }))),
    chest: z ? { text: chestShort(z, debtAt(h, d)), share: Math.max(0, Math.min(1, z.chest / 8)), why: chestWhy(z, debtAt(h, d), D.year[d]), moved: spentWords(z, since, D.year[d]) } : null,
    ...(short.length ? { short } : {}),
    callbacks, news, warEnds: ends.full.map((r) => ({ year: r.year, result: r.result, title: r.title, text: r.text, d: r.d, war: r.war })), hud: hudModel(h, d, D.year[d]), ambition: g === null && (D.kind[d] === DecisionKind.Ambition || chosen === D.year[d]) ? '' : ambitionLine(h, D.year[d]), newsItems, newsRest: ends.rest, ambitionShort: chosen === D.year[d] ? '' : ambitionParts(h, D.year[d]).line, ambitionMore: chosen === D.year[d] ? '' : ambitionParts(h, D.year[d]).more,
    goal: g ? { name: g.name, short: g.met >= 0 ? `done in ${g.met}` : g.short, share: Math.min(1, g.n / g.need), moved: g0 && g0.kind === g.kind ? g.n - g0.n : 0 } : null,
    rival: D.kind[d] === DecisionKind.Rival || D.kind[d] === DecisionKind.Ambition ? '' : rivalLine(h, D.year[d]),
    rivalShort: D.kind[d] === DecisionKind.Rival || D.kind[d] === DecisionKind.Ambition ? '' : rivalShort(h, D.year[d]),
    d,
    title: decisionTitle(h, d),
    sub: `${D.year[d]}${total > 1 ? ` · decision ${n} of ${total}` : ''}`,
    year: D.year[d],
    situation,
    war: steerStand(h, d),
    authority: authorityOf(h, d),
    options,
    defer: { option: DEFER_OPTIONS.defer, words, pickLabel, hint, note: `They would choose: ${pickLabel}. ${authorityOf(h, d).cost <= 0 ? 'It costs nothing.' : `Authority −${Math.round(100 * Math.min(authorityOf(h, d).value, authorityOf(h, d).cost))}.`}` }, // (lane Z2: short; the button's own hint says how grave it is)
    place: D.place[d],
  }
}
