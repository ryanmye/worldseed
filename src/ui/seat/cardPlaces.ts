// lane split: where a decision card happens, and what each answer means on the map (DOM-free; cardMap.ts draws it). Only what the card says is
// marked: the card's own place and realm, the towns and realms its orders name, and from a war's record what the option's words already tell.
// A foreign town that an order names and the card's words do not is not marked (a network's secrets, a raid's target): its realm is.
import { DecisionKind as K, EventType, OrderKind as O, TermsKind, WarKind } from '../../contract.ts'
import type { History } from '../../contract.ts'
import type { CardModel } from './cardModel.ts'
import { townWord } from './seatFormat.ts'
import { steerAt } from './throne/steer.ts'

/** How a town is marked: the place a card or an answer is about, struck at, given up, walled, bound to us, gained, in danger. */
export type MarkKind = 'place' | 'strike' | 'lost' | 'hold' | 'tie' | 'gain' | 'risk'
export interface PlaceMark { town: number; kind: MarkKind; /** A word beside it ('' none). */ tag: string }
export interface OptionMarks { marks: PlaceMark[]; /** A line between two towns: war, or a tie. */ line: { from: number; to: number; war: boolean } | null; /** The other realm's towns, ringed small. */ towns: number[] }
export interface CardView { label: string; /** The towns the view holds; `centre` in the middle of it (-1: all of them). */ towns: number[]; centre: number }
export interface CardPlaces {
  /** The realm the card is about, and the other one (-1 none). */
  us: number; them: number
  /** What the card itself marks. */
  marks: PlaceMark[]
  /** Towns named and dotted beside the marked ones. */
  names: number[]
  /** The first is where the card opens. */
  views: CardView[]
  /** By option index. */
  options: Record<number, OptionMarks>
}

/** So many towns of a realm are named or ringed at most, the largest. */
const MOST = 12

/** Who holds each town at the end of year y, as far as realm p's court has seen (goalTowns.ts heldBefore, for all towns at once); -1 nobody, -2 no town. */
export function holders(h: History, p: number, y: number): Int32Array {
  const N = h.settlements.length, every = h.snapshotInterval, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / every))), W = h.wars, out = new Int32Array(N)
  for (let t = 0; t < N; t++) out[t] = h.population[q * N + t] > 0 ? h.polity[q * N + t] : -2
  for (const e of h.events) {
    if (e.type !== EventType.Conquered || e.year <= q * every || e.year > y || !(e.value >= 0 && e.value < W.count) || (W.attacker[e.value] !== p && W.defender[e.value] !== p)) continue
    const foe = W.attacker[e.value] === p ? W.defender[e.value] : W.attacker[e.value]
    out[e.settlement] = out[e.settlement] === p && W.kind[e.value] !== WarKind.CivilWar ? foe : p
  }
  return out
}
export function seatOf(h: History, p: number, y: number): number {
  const P = h.polities?.[p]
  let c = -1
  if (P) for (let i = 0; i < P.capitals.length && P.capitalYears[i] <= y; i++) c = P.capitals[i]
  return c
}

/** The cards of a war, or of one that could begin: their first view is the front. */
const FRONT: ReadonlySet<number> = new Set([K.WarOnUs, K.Opening, K.WarTurn, K.WarChest, K.Battle, K.FreeTown, K.Betrayal, K.ColdWar])
/** The cards whose subject is another realm. */
const REALM: ReadonlySet<number> = new Set([K.WarOnUs, K.Opening, K.WarTurn, K.AllianceMade, K.AllianceSought, K.Overlord, K.Match, K.Bluff, K.Betrayed, K.ColdWar, K.Betrayal, K.AllyCalls, K.WarChest, K.Intelligence])
/** Orders whose target is another realm, and that bind or part us. */
const TIES: ReadonlySet<number> = new Set([O.Peace, O.Repudiate, O.Defy, O.Submit, O.Ally, O.Marry, O.Betray, O.Terms])

/** `at`: a town's direction on the globe (unit vector), for what lies near what. */
export function cardPlaces(h: History, d: number, model: CardModel, at: (town: number) => readonly [number, number, number]): CardPlaces {
  const D = h.seat!.decisions, y = D.year[d], kind = D.kind[d], N = h.settlements.length, net = h.seat!.network
  const ok = (t: number) => t >= 0 && t < N
  const us = net ? D.subject[d] : D.polity[d], who = holders(h, us, y), q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)))
  const pop = (t: number) => h.population[q * N + t]
  const apart = (a: number, b: number) => { const x = at(a), z = at(b); return Math.acos(Math.max(-1, Math.min(1, x[0] * z[0] + x[1] * z[1] + x[2] * z[2]))) }
  const townsOf = (p: number): number[] => { const out: number[] = []; if (p >= 0) for (let t = 0; t < N; t++) if (who[t] === p) out.push(t); return out.sort((a, b) => pop(b) - pop(a) || a - b) }
  const near = (from: readonly number[], to: number) => { let best = -1, x = Infinity; for (const t of from) if (t !== to) { const z = apart(t, to); if (z < x) { x = z; best = t } } return best }
  const cap = seatOf(h, us, y), place = ok(D.place[d]) ? D.place[d] : cap, name = (t: number) => townWord(h, t, y)

  if (net) {
    const houses = [...new Set(net.venues.filter((v) => v.opened <= y && (v.closed < 0 || v.closed > y)).map((v) => v.town))].filter(ok)
    const marks: PlaceMark[] = ok(place) ? [{ town: place, kind: 'place', tag: '' }] : []
    const home = ok(net.town) ? net.town : houses[0] ?? -1
    const views: CardView[] = []
    if (ok(place)) views.push({ label: name(place), towns: [place, ...houses.filter((t) => t !== place && apart(t, place) < 0.3)], centre: place })
    if (ok(home) && home !== place) views.push({ label: name(home), towns: [home], centre: home })
    return { us, them: -1, marks: [...marks, ...houses.filter((t) => t !== place).map((town) => ({ town, kind: 'tie' as const, tag: '' }))], names: [], views, options: Object.fromEntries(model.options.map((o) => [o.option, netMarks(o)])) }
  }
  /** A network's answer: a town only where its words name it. */
  function netMarks(m: CardModel['options'][number]): OptionMarks {
    const o = D.optStart[d] + m.option, marks: PlaceMark[] = [], said = `${m.label} ${m.note}`
    for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) {
      if (D.orderKind[j] !== O.NetVenue) continue
      const t = D.orderTarget[j] >> 3
      if (ok(t) && said.includes(name(t))) marks.push({ town: t, kind: (D.orderTarget[j] & 7) === 7 ? 'lost' : 'gain', tag: '' })
    }
    return { marks, line: null, towns: [] }
  }

  const x = steerAt(h, d), mine = townsOf(us)
  // the other realm: the card's subject, else whoever holds the place
  let them = x ? x.foe : REALM.has(kind) ? D.subject[d] : ok(place) && who[place] >= 0 && who[place] !== us ? who[place] : -1
  if (!(them >= 0 && h.polities && them < h.polities.length) || them === us) them = -1
  const theirs = townsOf(them), theirCap = seatOf(h, them, y)
  const free = ok(place) && who[place] === -1 && kind === K.FreeTown
  const front = (FRONT.has(kind) || (kind === K.Rival && them >= 0)) && (them >= 0 || free)

  const views: CardView[] = [], home: CardView = { label: 'Capital', towns: mine.slice(0, MOST), centre: cap }
  if (front) {
    // the town at stake, and the nearest of the other side to it
    const town = kind === K.WarOnUs || kind === K.WarChest ? theirCap : place, other = ok(town) ? near(who[town] === us ? theirs : mine, town) : -1
    const hold = [town, other].filter(ok)
    if (hold.length) views.push({ label: 'Front', towns: hold, centre: -1 })
    if (ok(cap)) views.push(home)
  } else if (ok(place) && place !== cap) {
    const by = ok(them) && place === theirCap ? theirs.slice(0, MOST) : mine.filter((t) => t !== place && apart(t, place) < 0.25).slice(0, 4)
    views.push({ label: name(place), towns: [...new Set([place, ...by])], centre: place })
    if (ok(cap)) views.push({ ...home, label: name(cap) })
  } else if (ok(cap)) {
    views.push({ ...home, label: name(cap) })
    if (ok(theirCap)) views.push({ label: name(theirCap), towns: [theirCap, ...theirs.slice(0, MOST)], centre: theirCap })
  }

  const marks: PlaceMark[] = []
  if (ok(place)) marks.push({ town: place, kind: 'place', tag: '' })
  if (ok(cap) && cap !== place) marks.push({ town: cap, kind: 'place', tag: '' })
  if (front && ok(theirCap) && theirCap !== place) marks.push({ town: theirCap, kind: 'place', tag: '' })

  const options: Record<number, OptionMarks> = {}
  for (const m of model.options) options[m.option] = marksOf(m)
  // the towns an answer would give up, or that may fall, are at stake from the start: in the first view, and named
  const stake = [...new Set(Object.values(options).flatMap((o) => o.marks.filter((z) => z.kind === 'lost' || z.kind === 'risk' || z.kind === 'gain').map((z) => z.town)))]
  if (views[0]) views[0].towns = [...new Set([...views[0].towns, ...stake])]
  return { us, them, marks, names: front ? views[0]?.towns ?? [] : stake, views, options }

  function marksOf(m: CardModel['options'][number]): OptionMarks {
    const o = D.optStart[d] + m.option, out: OptionMarks = { marks: [], line: null, towns: [] }
    const said = `${m.label} ${m.note} ${m.stakes.win} ${m.stakes.price} ${m.stakes.likely} ${model.title} ${model.situation}`
    const mark = (town: number, k: MarkKind, tag = '') => { if (ok(town) && !out.marks.some((z) => z.town === town)) out.marks.push({ town, kind: k, tag }) }
    // (an attack comes from our town nearest to it; a tie runs from court to court)
    const line = (to: number, war: boolean) => { const from = war ? near(mine, to) : cap; if (ok(from) && ok(to) && to !== from && !out.line) out.line = { from, to, war } }
    /** War with realm p: a line to its seat, its towns ringed. */
    const war = (p: number) => { const c = seatOf(h, p, y); if (!ok(c) || p === us) return; mark(c, 'strike'); line(c, true); out.towns = townsOf(p).filter((t) => t !== c).slice(0, MOST) }
    const tie = (p: number) => { const c = seatOf(h, p, y); if (p !== us && ok(c)) { mark(c, 'tie'); line(c, false) } }
    /** A town of another's that an order names: marked where the card's words name it too. */
    const theirTown = (t: number, k: MarkKind, tag = '') => { if (!ok(t)) return; if (who[t] === us || t === place || said.includes(name(t))) mark(t, k, tag) }
    for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) {
      const k = D.orderKind[j], t = D.orderTarget[j], a = D.orderActor[j]
      if (k === O.War) war(t)
      else if (k === O.March || k === O.Reprisal) { theirTown(t, 'strike'); if (out.marks.some((z) => z.town === t)) line(t, true); else if (ok(t) && who[t] >= 0) war(who[t]) }
      else if (k === O.Fortify || k === O.Quarantine) mark(a, who[a] === us ? 'hold' : 'tie')
      else if (k === O.Commission || k === O.Seat) theirTown(t, who[t] === us ? 'hold' : 'tie')
      else if (k === O.CedeTown) mark(t, 'lost', 'given up')
      else if (k === O.BuyPeace || k === O.Dowry) { theirTown(t, 'tie'); if (out.marks.some((z) => z.town === t)) line(t, false); else if (ok(t) && who[t] >= 0) tie(who[t]) }
      else if (k === O.HoldLine && x) for (const v of x.beyond) mark(v, 'lost', 'given up')
      else if (k === O.HireMen) war(t)
      else if (TIES.has(k)) {
        if (k === O.Terms && x?.terms && x.terms.town >= 0) mark(x.terms.town, x.terms.kind === TermsKind.WeCede ? 'lost' : 'gain', x.terms.kind === TermsKind.WeCede ? 'given up' : 'asked for')
        tie(t)
      }
    }
    // a war fought on: the enemy, and the town the words say may fall
    if (x && D.orderStart[o] === D.orderStart[o + 1]) {
      if (!x.line) war(x.foe)
      if (x.next >= 0 && m.stakes.price.includes(`${name(x.next)} falls`)) mark(x.next, 'risk', 'in danger')
    }
    return out
  }
}
