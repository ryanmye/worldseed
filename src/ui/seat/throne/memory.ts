// lane Y3: a card remembers (AI play-test #5: "Klakani was taken in 786 and broke away in 790; the card does not say it is the town I had
// just taken"). One sentence or two for the place, the realm or the captain a card is about, from the record alone: when we took it and lost
// it, the last war with them and how it ended, what they answered when we last asked, what the captain has won for us. DOM-free. The free
// towns (freeTown.ts), the stories and the rival keep their own memory.
import { CauseDeed, CommanderFate, DecisionKind as DK, EventType, OrderKind, OrderStatus, SeatOptionKey as K } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { ordersOfDecisions, reignAtTitle } from './callbacks.ts'
import { warResult } from './warEnd.ts'
import { battleName } from '../../battlesData.ts'
import { optionLabel, otherWord, townWord } from '../seatFormat.ts'

const Cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const lc = (t: string) => (t ? t[0].toLowerCase() + t.slice(1) : t)
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const num = (n: number) => NUM[n] ?? String(n)
const years = (n: number) => (n <= 0 ? 'less than a year' : n === 1 ? 'one year' : `${num(n)} years`)
const list = (xs: readonly (string | number)[]) => (xs.length < 2 ? String(xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** Who held settlement `id` at the snapshot at or before `year` (-1). */
function heldBy(h: History, id: number, year: number): number {
  if (id < 0 || id >= h.settlements.length || !h.polity) return -1
  return h.polity[Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval))) * h.settlements.length + id]
}

export interface PlaceDeed { year: number; how: 'war' | 'march' | 'charter' | 'lost' | 'rose'; from: number }
/** What has passed between realm p and town `id` up to `year`, oldest first: taken in a war or by a march, come by charter, lost to rebels or an enemy, risen and put down. */
export function placeDeeds(h: History, p: number, id: number, year: number): PlaceDeed[] {
  const out: PlaceDeed[] = []
  const O = h.orders ?? [], R = h.orderOutcomes ?? [], W = h.wars, E = h.events
  const marched = new Set<number>()
  for (let k = 0; k < O.length; k++) if (O[k].kind === OrderKind.March && O[k].actor === p && O[k].target === id && R[k]?.status === OrderStatus.Fulfilled && R[k].year <= year) { out.push({ year: R[k].year, how: 'march', from: -1 }); marched.add(R[k].year) }
  const byCharter = new Set<number>(charters(h).filter((c) => c.town === id && c.yes).map((c) => c.year))
  for (let e = 0; e < E.length; e++) {
    const x = E[e]
    if (x.year > year) break
    if (x.settlement !== id) continue
    if (x.type === EventType.Conquered && x.value >= 0 && x.value < W.count) {
      const w = x.value, enemy = W.attacker[w] === p ? W.defender[w] : W.defender[w] === p ? W.attacker[w] : -1
      if (enemy < 0) continue
      const ours = x.other >= 0 ? heldBy(h, x.other, x.year) === p : W.attacker[w] === p
      out.push(ours ? { year: x.year, how: 'war', from: enemy } : { year: x.year, how: 'lost', from: enemy })
    } else if (x.type === EventType.Joined && x.value === p && !marched.has(x.year) && byCharter.has(x.year)) out.push({ year: x.year, how: 'charter', from: -1 })
    else if (x.type === EventType.Revolt && x.other >= 0 && heldBy(h, x.other, x.year) === p) {
      let crushed = false
      for (let j = e + 1; j < E.length && E[j].year === x.year; j++) if (E[j].type === EventType.RevoltCrushed && E[j].settlement === id) { crushed = true; break }
      out.push({ year: x.year, how: crushed ? 'rose' : 'lost', from: -1 })
    }
  }
  return out.sort((a, b) => a.year - b.year)
}

/** The charters offered to free towns from a card (sim/history/seat/choices6.ts), and whether the council signed. */
export function charters(h: History): { d: number; town: number; year: number; yes: boolean }[] {
  const D = h.seat?.decisions
  const out: { d: number; town: number; year: number; yes: boolean }[] = []
  if (!D) return out
  for (let d = 0; d < D.count; d++) {
    if (D.kind[d] !== DK.FreeTown || D.chosen[d] < 0 || D.optKey[D.optStart[d] + D.chosen[d]] !== K.Grant || D.year[d] + 1 > h.years) continue
    const year = D.year[d] + 1, town = D.subject[d]
    out.push({ d, town, year, yes: h.events.some((e) => e.type === EventType.Joined && e.year === year && e.settlement === town && e.value === D.polity[d]) })
  }
  // lane v11: a town that a neighbour gave up or sold comes as one by charter does: by word, and for good
  ;(h.orders ?? []).forEach((o, k) => { const r = h.orderOutcomes?.[k], t = o.target ?? -1; if (o.kind === OrderKind.Cause && t % 16 <= CauseDeed.Buy && r && r.year <= h.years) out.push({ d: -1, town: Math.floor(t / 16), year: r.year, yes: r.status === OrderStatus.Fulfilled }) })
  return out
}

/** "We took Klakani in 786, and held it four years." ('' nothing to remember). `gone`: the card is of its loss this year. */
export function placeMemory(h: History, d: number, id: number, gone: boolean): string {
  const D = h.seat!.decisions, p = D.polity[d], y = D.year[d]
  const all = placeDeeds(h, p, id, y).filter((x) => x.year < y)
  const won = all.filter((x) => x.how === 'war' || x.how === 'march' || x.how === 'charter'), last = won[won.length - 1]
  const n = townWord(h, id, y)
  const rose = all.filter((x) => x.how === 'rose' && (!last || x.year >= last.year)).map((x) => x.year)
  const again = rose.length === 0 ? '' : rose.length === 1 ? ` It rose once before, in ${rose[0]}, and was put down.` : ` It has risen ${num(rose.length)} times before, last in ${rose[rose.length - 1]}.`
  if (last && y - last.year <= 80) {
    const k = y - last.year
    if (won.length >= 2 && gone) return `This is the town we have taken ${won.length === 2 ? 'twice' : `${num(won.length)} times`}: in ${list(won.slice(-3).map((x) => x.year))}. It stayed ${years(k)} this time.${again}`
    const how = last.how === 'war' ? `We took ${n} from ${otherWord(h, last.from, p)} in ${last.year}` : last.how === 'march' ? `Our levies took ${n} in ${last.year}` : `${Cap(n)} swore to us in ${last.year}, under a charter`
    return gone ? `${how}, and held it ${years(k)}.${again}` : `${how}${k <= 12 ? `, only ${years(k)} ago` : ''}.${again}`
  }
  const lost = all.filter((x) => x.how === 'lost').pop()
  if (!gone && lost) return `${Cap(n)} slipped from us once, in ${lost.year}.${again}`
  return again.trim()
}

/** What stands between us and realm q before decision d: the last war and its end, or what came of the last thing we asked of them ('' nothing). */
export function realmMemory(h: History, d: number, q: number): string {
  if (!h.wars || !h.wars.count) return ''
  const D = h.seat!.decisions, p = D.polity[d], y = D.year[d], W = h.wars
  const them = otherWord(h, q, p)
  let w = -1, wars = 0
  for (let i = 0; i < W.count; i++) if (((W.attacker[i] === p && W.defender[i] === q) || (W.attacker[i] === q && W.defender[i] === p)) && W.endYear[i] >= 0 && W.endYear[i] <= y && W.startYear[i] < y) { wars++; if (w < 0 || W.endYear[i] >= W.endYear[w]) w = i }
  // what we last asked of them, and their answer
  let asked = ''
  let ay = -1
  for (const [e, ks] of ordersOfDecisions(h)) {
    if (e >= d || D.polity[e] !== p) continue
    for (const k of ks) {
      const o = h.orders![k], r = h.orderOutcomes?.[k]
      if (o.target !== q || !r || r.year < 0 || r.year > y || r.year < ay) continue
      const yes = r.status === OrderStatus.Fulfilled
      const t = o.kind === OrderKind.Ally ? (yes ? `They swore an alliance with us in ${r.year}.` : `We asked for their alliance in ${o.year}, and they refused.`)
        : o.kind === OrderKind.Marry ? (yes ? `Our houses were joined by a marriage in ${r.year}.` : `We offered them a match in ${o.year}, and they would not have it.`)
        : o.kind === OrderKind.Repudiate ? `We broke our oath to them in ${r.year}.` : o.kind === OrderKind.Betray && yes ? `We left them alone in the field in ${r.year}.` : ''
      if (t) { asked = t; ay = r.year }
    }
  }
  if (w >= 0 && y - W.endYear[w] <= 90) {
    const res = warResult(h, p, w), a = W.startYear[w], b = W.endYear[w], span = a === b ? `in ${a}` : `from ${a} to ${b}`
    const end = res === 'won' ? 'and won' : res === 'lost' ? 'and lost' : 'and neither side won'
    const t = `${wars >= 3 ? `This would be war number ${wars + 1} between us. ` : ''}We last fought ${them} ${span}, ${end}.`
    return ay > b ? `${t} ${asked}` : t
  }
  return ay >= 0 && y - ay <= 60 ? asked : ''
}

/** The realm's captain the men talk about at decision d: the most famous in service, with what he has won for us ('' none). */
export function captainMemory(h: History, d: number, c = famousCaptain(h, d)): string {
  const D = h.seat!.decisions, p = D.polity[d], y = D.year[d], B = h.battles, C = h.commanders
  if (!B || !C || c < 0) return ''
  const wins: number[] = [], saved: number[] = [], lost: number[] = []
  for (let b = 0; b < B.count; b++) {
    if (B.year[b] > y) continue
    const side = B.cmdA[b] === c && B.attacker[b] === p ? 0 : B.cmdD[b] === c && B.defender[b] === p ? 1 : -1
    if (side < 0) continue
    if (B.winner[b] === side) { wins.push(b); if (side === 1 && B.menA[b] >= 1.3 * B.menD[b]) saved.push(b) } else lost.push(b)
  }
  const n = C.name[c] || 'the general'
  if (saved.length > 0) { const b = saved[saved.length - 1]; return `This is the ${n} who held ${battleName(h, b).replace(/^the /i, 'the ')} for us in ${B.year[b]}, ${(B.menA[b] / Math.max(1, B.menD[b])).toFixed(1).replace(/\.0$/, '')} to one against.${wins.length > 1 ? ` ${Cap(num(wins.length))} fields won in all.` : ''}` }
  if (wins.length > 0) { const b = wins[wins.length - 1]; return `${Cap(n)} won ${battleName(h, b).replace(/^The /, 'the ')} for us in ${B.year[b]}${wins.length > 1 ? `, one of ${num(wins.length)} victories` : ''}${lost.length ? ` against ${lost.length === 1 ? 'one defeat' : `${num(lost.length)} defeats`}` : ''}.` }
  return ''
}
/** The most famous captain in the realm's service at decision d, not a ruler, who has won for it (-1). */
export function famousCaptain(h: History, d: number): number {
  const D = h.seat!.decisions, p = D.polity[d], y = D.year[d], B = h.battles, C = h.commanders
  if (!B || !C) return -1
  const score = new Map<number, number>()
  for (let b = 0; b < B.count; b++) {
    if (B.year[b] > y || B.year[b] < y - 25) continue
    const c = B.winner[b] === 0 ? (B.attacker[b] === p ? B.cmdA[b] : -1) : B.defender[b] === p ? B.cmdD[b] : -1
    if (c < 0 || c >= C.count || C.reign[c] >= 0 || C.polity[c] !== p || (C.fate[c] !== CommanderFate.Serving && C.fateYear[c] <= y)) continue
    score.set(c, (score.get(c) ?? 0) + 1)
  }
  let best = -1
  for (const [c, n] of score) if (best < 0 || n > score.get(best)! || (n === score.get(best)! && c < best)) best = c
  return best
}

/** The last time this very matter was before the throne, and what was chosen: "It came before you in 740, and you chose to keep the old ways." */
function beforeUs(h: History, d: number): string {
  const D = h.seat!.decisions, y = D.year[d]
  for (let e = d - 1; e >= 0; e--) {
    if (D.kind[e] !== D.kind[d] || D.subject[e] !== D.subject[d] || D.polity[e] !== D.polity[d] || D.chosen[e] < 0) continue
    const mine = reignAtTitle(h, D.polity[d], D.year[e]), now = reignAtTitle(h, D.polity[d], y)
    return `The same question came in ${D.year[e]}, and ${mine && mine !== now ? `${mine} chose` : 'you chose'} to ${lc(optionLabel(h, e, D.chosen[e]))}.`
  }
  return ''
}

/** What decision d's card remembers, a sentence or two ('' nothing). */
export function memoryWords(h: History, d: number): string {
  const D = h.seat!.decisions, kind = D.kind[d], info = D.info?.[d] ?? -1, s = D.subject[d]
  switch (kind) {
    case DK.Revolt: return placeMemory(h, d, s, info === 2 || info === 3)
    case DK.Commune: return placeMemory(h, d, s, true)
    case DK.Plague: return placeMemory(h, d, D.place[d], false)
    case DK.Opening: case DK.WarOnUs: case DK.AllianceSought: case DK.AllianceMade: case DK.Match: case DK.AllyCalls: case DK.Betrayed: case DK.Betrayal:
    case DK.Intelligence: case DK.Bluff: case DK.ColdWar: return realmMemory(h, d, s)
    case DK.General: return captainMemory(h, d)
    case DK.Recall: return captainMemory(h, d, s)
    case DK.Faith: return beforeUs(h, d)
  }
  return ''
}
