// Merge v6 (AI play-test #6: "won the ambition after 40 years: told as the third line on a routine card"): an ambition fulfilled has a
// screen of its own at the next pause, before its cards: what was done, and what it took. DOM-free; link version 6 and later (the
// ambitions counted by sim/history/seat/goals.ts). Every figure is the record's.
import { AIMS_V } from '../../../sim/history/presets.ts' // lane v11
import { AmbitionKind, DecisionKind, EventType, OrderKind, OrderStatus, WarKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { landmarkNameSaid } from '../../languageData.ts'
import { townWord } from '../seatFormat.ts'
import { goalName } from './ambition.ts'
import { rulerTitle, townPolity } from './callbacks.ts'
import { counted, heldBefore } from './goalTowns.ts' // merge v8
import { charters } from './memory.ts' // merge v8
import { reignSummary } from './summary.ts'
import { warReport } from './warEnd.ts'

const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const num = (n: number): string => NUM[n] ?? String(n)
const many = (n: number, one: string, more = `${one}s`): string => `${num(n)} ${n === 1 ? one : more}`
const list = (xs: readonly string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** The year ambition `i` (seat.ambitions, newest first) was taken up: its card's, else the seat's first. */
function takenUp(h: History, i: number): number {
  const D = h.seat!.decisions, asked: number[] = []
  for (let d = D.count - 1; d >= 0; d--) if (D.kind[d] === DecisionKind.Ambition && D.chosen[d] !== -1) asked.push(D.year[d])
  return asked[i] ?? h.seat!.seat.from
}

/** Town t was realm p's at the end of `year`: the last snapshot and the wars since; one that came by march or charter since then, by the next (merge v8: that alone left out the towns lost again a year later). */
function heldAt(h: History, p: number, t: number, year: number): boolean {
  if (heldBefore(h, p, t, year) === p) return true
  const snap = Math.floor(year / h.snapshotInterval) * h.snapshotInterval, now = (y: number) => y > snap && y <= year
  return townPolity(h, t, year) === p && ((h.orders ?? []).some((o, k) => o.kind === OrderKind.March && o.target === t && h.orderOutcomes?.[k]?.status === OrderStatus.Fulfilled && now(h.orderOutcomes[k].year)) || charters(h).some((c) => c.yes && c.town === t && now(c.year)))
}

/** The towns won since `from` in wars of ours or by our levies, and ours at `year`. */
function townsWon(h: History, p: number, from: number, year: number): number[] {
  const W = h.wars, out = new Set<number>()
  for (const e of h.events) if (e.type === EventType.Conquered && e.year > from && e.year <= year && (W.attacker[e.value] === p || W.defender[e.value] === p)) out.add(e.settlement)
  ;(h.orders ?? []).forEach((o, k) => { const r = h.orderOutcomes?.[k]; if (o.kind === OrderKind.March && o.actor === p && r?.status === OrderStatus.Fulfilled && r.year > from && r.year <= year) out.add(o.target ?? -1) })
  // (merge v8: from link version 7 a town that came by charter counts too, seat/choices6.ts: "No town is new to it", with five of them)
  if (h.seat?.binds) for (const c of charters(h)) if (c.yes && c.year > from && c.year <= year) out.add(c.town)
  return [...out].filter((t) => t >= 0 && heldAt(h, p, t, year))
}

/** Merge v8: the same as the rule of link version 8 counts them (goalTowns.ts `counted`), in the order they came. */
function wonLater(h: History, p: number, from: number, year: number): number[] {
  const W = h.wars, came: { year: number; t: number; charter?: boolean }[] = []
  for (const e of h.events) if (e.type === EventType.Conquered && e.year > from && e.year <= year && (W.attacker[e.value] === p || W.defender[e.value] === p)) came.push({ year: e.year, t: e.settlement })
  ;(h.orders ?? []).forEach((o, k) => { const r = h.orderOutcomes?.[k]; if (o.kind === OrderKind.March && o.actor === p && r?.status === OrderStatus.Fulfilled && r.year > from && r.year <= year && (o.target ?? -1) >= 0) came.push({ year: r.year, t: o.target! }) })
  for (const c of charters(h)) if (c.yes && c.year > from && c.year <= year) came.push({ year: c.year, t: c.town, charter: true })
  return [...new Set(counted(h, p, from, came).map((c) => c.t))].filter((t) => heldAt(h, p, t, year))
}

/** Town t was ours when the ambition was taken up, or until the rebels of a civil war had it: won back, not won. */
function ownFirst(h: History, p: number, t: number, from: number): boolean {
  const W = h.wars
  if (heldBefore(h, p, t, from) === p) return true // (merge v8: the snapshot after `from` may hold a town won since)
  return h.events.some((e) => e.type === EventType.Conquered && e.settlement === t && e.year > from && W.kind[e.value] === WarKind.CivilWar && h.polity[Math.floor((W.startYear[e.value] - 1) / h.snapshotInterval) * h.settlements.length + t] === p)
}
function ownWords(h: History, home: number[], won: number[], need: number, at: number): string {
  const other = won.filter((t) => !home.includes(t))
  return `${cap(many(home.length, 'town'))} of our own came back to the crown${home.length <= 4 ? `: ${list(home.map((t) => townWord(h, t, at)))}` : ''}, and the count of ${num(need)} takes them for won. ${other.length ? `New to the crown ${other.length === 1 ? 'is' : 'are'} ${list(other.slice(0, 6).map((t) => townWord(h, t, at)))}${other.length > 6 ? ', and more' : ''}.` : 'No town is new to it.'}`
}

/** The ambition fulfilled in (since, year], told as a screen (null: none, or an older link). */
export function ambitionWon(h: History, since: number, year: number): { title: string; lines: string[]; text: string; year: number } | null {
  const S = h.seat, A = S?.seat.ambitions ?? []
  if (!S?.goals || S.network) return null
  const i = A.findIndex((_, k) => { const y = S.ambitionYear?.[k] ?? -1; return y > since && y <= year })
  if (i < 0) return null
  const kind = A[i], at = S.ambitionYear![i], from = takenUp(h, i), g = S.goals[kind], p = S.polityAt[at - S.seat.from] ?? S.seat.id
  const L = h.landmarks, R = (h.rulers ?? []).filter((r) => r.polity === p && r.acceded <= at && (r.ended < 0 || r.ended > from))
  const now = R.find((r) => r.ended < 0 || r.ended > at) ?? R[R.length - 1]
  // (merge v8: from link version 8 the realm's own towns, taken back, are not in the count, nor in its words; a town by charter is)
  const v8 = (S.rules ?? 0) >= 8
  const won = kind !== AmbitionKind.Unify ? [] : v8 ? wonLater(h, p, from, at) : townsWon(h, p, from, at)
  // lane v8b (AI play-test #8: "Eight towns won, and held", when they were our own, taken back from rebels in a war nobody had ordered): the count is the rule's, the words are the record's
  const home = v8 ? [] : won.filter((t) => ownFirst(h, p, t, from))
  const work = kind === AmbitionKind.Monument ? Array.from({ length: L?.count ?? 0 }, (_, k) => k).find((k) => L.completedYear[k] === at && townPolity(h, L.settlement[k], at) === p) ?? -1 : -1
  const v11 = (S.rules ?? 0) >= AIMS_V // lane v11: what the ambitions ask from link version 11 on
  const done = v11 && kind === AmbitionKind.Riches ? `For ${g.need} years, all told, no crown has been richer.`
    : v11 && kind === AmbitionKind.Faith ? `The holy city of ${h.faiths?.[g.who]?.name ?? 'the faith'} is ours, the crown kneels to its faith, and a great temple stands to it.`
    : v11 && kind === AmbitionKind.Union ? `${cap(num(g.need))} of the houses next door are joined to ours, and every wedding there has a cousin of ours at the table.`
    : v11 && kind === AmbitionKind.Monument && g.n > 1 ? `${work >= 0 ? `${cap(landmarkNameSaid(h, work, at))} is finished: ` : ''}${num(g.n)} great works stand, and all of them are yours.`
    : kind === AmbitionKind.Unify && home.length > 0 && won.length - home.length < g.need ? ownWords(h, home, won, g.need, at)
    : kind === AmbitionKind.Unify ? `${cap(many(g.need, 'town'))} won, and held${won.length > 0 ? `${won.length >= g.need ? ': ' : ', among them '}${list(won.slice(0, 9).map((t) => townWord(h, t, at)))}${won.length > 9 ? ', and more' : ''}` : ''}.`
    : kind === AmbitionKind.Endure ? `One house has kept the throne for ${g.need} years.`
    : kind === AmbitionKind.Riches ? `For ${g.need} years running, no crown has been richer.`
    : kind === AmbitionKind.Faith ? `The holy city of ${h.faiths?.[g.who]?.name ?? 'the faith'} is ours, and the crown kneels to its faith.`
    : kind === AmbitionKind.Union ? 'Two thrones, and one house on both of them.'
    : work >= 0 ? `${cap(landmarkNameSaid(h, work, at))} is finished.` : 'The great work is finished.'
  // what it took: the years, the rulers, the wars and how they came out
  const W = h.wars, wars: number[] = []
  for (let w = 0; w < W.count; w++) if ((W.attacker[w] === p || W.defender[w] === p) && W.startYear[w] > from && W.startYear[w] <= at) wars.push(w)
  const good = wars.filter((w) => W.endYear[w] >= 0 && W.endYear[w] <= at && warReport(h, p, w)?.result === 'won').length
  const fell = R.filter((r) => r.ended > from && r.ended <= at && (r.end === 2 || r.end === 3)).map(rulerTitle)
  const years = at - from
  const took = `It took ${years < 1 ? 'less than a year' : `${years} year${years === 1 ? '' : 's'}`}, ${many(R.length, 'ruler')} and ${wars.length === 0 ? 'not one war' : `${many(wars.length, 'war')}${wars.length > 0 && good > 0 ? `, ${good === wars.length ? (good === 1 ? 'which we won' : 'every one of them won') : `${num(good)} of them won`}` : ''}`}.`
  // the best moment of the reigns it took: the ruler's who saw it done, else the last one's that had one (summary.ts)
  let best = ''
  // (a war that cost more than it won is no one's best moment)
  for (let k = R.length - 1; k >= 0 && !best; k--) {
    const m = reignSummary(h, R[k].ended > at ? { ...R[k], ended: -1 } : R[k], at).best
    if (!/\), (lost|more lost|even|mixed|neither|nothing won|drawn)/.test(m)) best = m
  }
  const lines = [
    done,
    `In ${from} your house set itself this, and in ${at}${now ? `, under ${rulerTitle(now)},` : ''} it is so.`,
    best ? `The best moment. ${best}` : '',
    `${took}${fell.length > 0 ? ` ${list(fell)} did not live to see it.` : ''} Whatever is asked of you next, this stands in the chronicle.`,
  ].filter(Boolean)
  return { year: at, title: `${goalName(kind, h)}: done`, lines, text: lines.join(' ') }
}
