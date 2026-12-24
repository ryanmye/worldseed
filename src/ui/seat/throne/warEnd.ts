// lane W3 (AI play-test #4: the throne heard only "888: the war with Kiwuna ends badly for us"): how a war of the seat's realm
// ended, told whole: who won, the towns lost, won and won back by name, the bond it left, who led and who fell, the dead, and
// the player's own choice that led to it. DOM-free: the card's "Since the last card" box, the dashboard's feed, the reign's
// summary, "The seat is lost" and the bots read the same report. It is read from the History as recorded (wars, their Conquered
// events, bonds, battles, commanders, rulers, decisions); there is no card of its own, since nothing is left to decide.
import { BondKind, CommanderFate, DecisionKind, EventType, OrderKind, ReignEnd, SeatOptionKey, WarKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { steerAt, termsSentence } from './steer.ts' // lane Z1
import { choiceClause, nYears, ordersOfDecisions, rulerTitle } from './callbacks.ts'

export type WarResult = 'won' | 'lost' | 'drawn'
export interface WarReport {
  war: number
  year: number
  result: WarResult
  /** "The war with Kiwuna is lost (881–888)". */
  title: string
  /** What it cost and won, who led, the choice behind it: whole sentences. */
  text: string
  /** The short form for a reign's summary: "the war with Kiwuna (881–888), lost: Dengi went to them". */
  brief: string
  /** lane Y4: how it came out, in a few words: "won: Dengi won; Kiwuna is our vassal". */
  verdict: string
  /** The towns that changed hands for good, and those taken and won back. */
  lost: number[]; gained: number[]; back: number[]
  /** The decision of the player's that it goes back to (-1 none). */
  d: number
}

const MAX_NAMES = 5
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const andList = (xs: readonly string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const names = (h: History, ids: readonly number[], y: number) => {
  // (the largest first; past MAX_NAMES the rest are counted)
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)))
  const by = [...ids].sort((a, b) => h.population[q * N + b] - h.population[q * N + a] || a - b).map((t) => townWord(h, t, y))
  return by.length > MAX_NAMES ? `${by.slice(0, MAX_NAMES - 1).join(', ')} and ${by.length - MAX_NAMES + 1} more towns` : andList(by)
}
/** "we won 3 of 5 battles", "we lost both battles". */
const tally = (won: number, of: number) => {
  const all = of === 1 ? 'the only battle' : of === 2 ? 'both battles' : `all ${of} battles`
  return won === of ? `we won ${all}` : won === 0 ? `we lost ${all}` : `we won ${won} of ${of} battles`
}
const round = (x: number) => (x >= 1000 ? Math.round(x / 100) * 100 : Math.round(x / 10) * 10).toLocaleString('en-US')
const holderAt = (h: History, id: number, q: number) => h.polity[Math.max(0, Math.min(h.snapshotCount - 1, q)) * h.settlements.length + id]

/** The capital of polity q in the year before `year` (-1). */
export function capitalBefore(h: History, q: number, year: number): number {
  const P = h.polities?.[q]
  let c = -1
  if (P) for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] < year) c = P.capitals[i]
  return c
}

/** The towns that changed hands between p and foe in war w: lost, gained, and taken but back with their first holder at its end. */
export function warTowns(h: History, p: number, w: number): { lost: number[]; gained: number[]; back: number[] } {
  const W = h.wars, foe = W.attacker[w] === p ? W.defender[w] : W.attacker[w]
  const falls = new Map<number, number[]>()
  for (const e of h.events) if (e.type === EventType.Conquered && e.value === w && e.settlement >= 0) falls.set(e.settlement, [...(falls.get(e.settlement) ?? []), e.year])
  const lost: number[] = [], gained: number[] = [], back: number[] = []
  for (const [t, ys] of falls) {
    const odd = ys.length % 2 === 1
    // the holder before its first fall (each fall passes it to the other side); where the snapshots do not say, the holder after
    // (a civil war's rebels left the realm with their towns after the last snapshot: the holder after says it there)
    let first = W.kind[w] === WarKind.CivilWar ? -1 : holderAt(h, t, Math.floor((ys[0] - 1) / h.snapshotInterval))
    if (first !== p && first !== foe) {
      const after = holderAt(h, t, Math.ceil(W.endYear[w] / h.snapshotInterval))
      if (after !== p && after !== foe) continue
      first = odd ? (after === p ? foe : p) : after
    }
    if (!odd) { if (first === p) back.push(t) } else if (first === p) lost.push(t)
    else gained.push(t)
  }
  return { lost, gained, back }
}

/** The vassal or tribute bond the war's terms made between p and foe (History.bonds row), -1. */
function termsBond(h: History, p: number, foe: number, year: number): number {
  const B = h.bonds
  if (B) for (let i = 0; i < B.count; i++) if (B.startYear[i] === year && (B.kind[i] === BondKind.Vassal || B.kind[i] === BondKind.Tribute) && ((B.a[i] === p && B.b[i] === foe) || (B.a[i] === foe && B.b[i] === p))) return i
  return -1
}

/** lane Y4: the weight a side of an exchange of towns must have over the other to be the better of it, by people. */
const BETTER = 1.25
/** The people of these towns, at the start of war w or at its end, whichever was more (a town may be founded, or be sacked, in between). */
function peopleOf(h: History, ids: readonly number[], w: number): number {
  const N = h.settlements.length, at = (y: number) => Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)))
  const a = at(h.wars.startYear[w] - 1), b = at(h.wars.endYear[w])
  return ids.reduce((x, t) => x + Math.max(h.population[a * N + t], h.population[b * N + t]), 0)
}

/**
 * Who won war w, from p's side: lane Y4 (AI play-test #5: a civil war "is won" with 9 towns lost and 5 gained: the recorded
 * outcome says whose demand the peace met, not who came out ahead), from what really changed: a realm that did not outlive
 * it lost; one that bowed lost; else the towns that changed hands for good, by number and by people: the better of both won,
 * and where they disagree, or nothing changed, nobody did. An enemy made to bow is a war won, unless it cost more towns than it took.
 */
export function warResult(h: History, p: number, w: number, towns = warTowns(h, p, w)): WarResult {
  const W = h.wars, foe = W.attacker[w] === p ? W.defender[w] : W.attacker[w], y = W.endYear[w]
  const ended = (q: number) => h.polities?.[q]?.endedYear === y
  if (ended(p)) return 'lost'
  if (ended(foe)) return 'won'
  const b = termsBond(h, p, foe, y)
  if (b >= 0 && h.bonds!.a[b] === p) return 'lost' // (the terms say it: an attacker may be the one that bows)
  const nl = towns.lost.length, ng = towns.gained.length, L = peopleOf(h, towns.lost, w), G = peopleOf(h, towns.gained, w)
  const k = nl === ng ? 2 : BETTER // (a town for a town is even, unless one is twice the other)
  const net: WarResult = nl === 0 && ng === 0 ? 'drawn' : ng >= nl && G >= k * L ? 'won' : nl >= ng && L >= k * G ? 'lost' : 'drawn'
  return b >= 0 ? (net === 'lost' ? 'drawn' : 'won') : net
}

/** The war of p's own that brought foe in: the one w joined in defence, or one p began on a realm bound to foe and still fought when foe declared (-1). */
function warThatBrought(h: History, p: number, w: number, foe: number): number {
  const W = h.wars, B = h.bonds, y = W.startYear[w]
  if (W.attacker[w] === p) return -1
  const j = W.ally?.[w] ?? -1
  if (j >= 0 && W.attacker[j] === p) return j
  for (let v = W.count - 1; v >= 0; v--) {
    if (v === w || W.attacker[v] !== p || W.startYear[v] > y || (W.endYear[v] >= 0 && W.endYear[v] < y)) continue
    const q = W.defender[v]
    if (B) for (let i = 0; i < B.count; i++) if (((B.a[i] === q && B.b[i] === foe) || (B.a[i] === foe && B.b[i] === q)) && B.startYear[i] <= y && (B.endYear[i] < 0 || B.endYear[i] >= W.startYear[v])) return v
  }
  return -1
}

export const WAR_KEYS: ReadonlySet<number> = new Set([SeatOptionKey.Strike, SeatOptionKey.JoinWar, SeatOptionKey.Avenge, SeatOptionKey.CallBluff])
/** The player's choice behind war w: the war ordered, the overlord defied, the chance or the ally's call passed over, else the answer to its declaration. */
export function choiceBehind(h: History, p: number, w: number, foe: number): { d: number; text: string } | null {
  const D = h.seat?.decisions
  if (!D) return null
  // (the protector of a realm the player struck: the strike is the choice behind this war too)
  const own = warThatBrought(h, p, w, foe)
  if (own >= 0) {
    const q = h.wars.defender[own], c = choiceBehind(h, p, own, q)
    if (c !== null && WAR_KEYS.has(D.optKey[D.optStart[c.d] + D.chosen[c.d]])) return { d: c.d, text: `${cap(otherWord(h, foe, p))} came in for ${otherWord(h, q, p)}, after ${choiceClause(h, c.d)}.` }
  }
  const y0 = h.wars.startYear[w], y1 = h.wars.endYear[w] < 0 ? Infinity : h.wars.endYear[w] // (lane Y1: a scene asks while the war is still fought)
  const byD = ordersOfDecisions(h)
  const said = (d: number) => choiceClause(h, d).replace(` (${otherWord(h, foe, p)})`, '') // (the report has named the enemy)
  let answer = -1, passed = -1, defied = -1
  for (let d = D.count - 1; d >= 0; d--) {
    if (D.polity[d] !== p || D.chosen[d] < 0 || D.year[d] > y1) continue
    if (D.year[d] < y0 - 15) break
    const key = D.optKey[D.optStart[d] + D.chosen[d]]
    const orders = (byD.get(d) ?? []).map((k) => h.orders![k])
    // (lane Y1: the war that order began, not a later one with the same realm: a war of 950 said to begin with a strike of 935)
    if (h.wars.attacker[w] === p && WAR_KEYS.has(key) && D.year[d] <= y0 && (byD.get(d) ?? []).some((k) => h.orders![k].kind === OrderKind.War && h.orders![k].target === foe && ((h.orderOutcomes?.[k]?.product ?? -1) < 0 || h.orderOutcomes![k].product === w))) return { d, text: `It began when ${said(d)}.` }
    if (defied < 0 && D.year[d] <= y0 && orders.some((o) => o.kind === OrderKind.Defy && o.target === foe)) defied = d
    if (D.year[d] >= y0 && D.subject[d] === foe && (key === SeatOptionKey.FightOn || key === SeatOptionKey.SuePeace || key === SeatOptionKey.OfferTribute || key === SeatOptionKey.SeekAlly || key === SeatOptionKey.OfferTerms)) answer = d
    if (passed < 0 && D.year[d] <= y0 && D.subject[d] === foe && key === SeatOptionKey.StayOut) passed = d
  }
  if (defied >= 0) return { d: defied, text: `It came after ${said(defied)}.` }
  if (answer >= 0) return { d: answer, text: `When it was fought, ${said(answer)}.` }
  if (passed >= 0) return { d: passed, text: `Before it, ${said(passed)}.` }
  return null
}

/** The cards about a war with their enemy as the subject. */
const WAR_CARDS: ReadonlySet<number> = new Set([DecisionKind.WarOnUs, DecisionKind.Battle, DecisionKind.WarChest, DecisionKind.General])
/** Merge v7 (link version 7): a card about war w was put to the player while it lasted (true before, and in a civil war, whose cards name no war). */
function asked(h: History, p: number, w: number, foe: number): boolean {
  const D = h.seat?.decisions, W = h.wars
  if (!D || !h.seat!.binds || W.kind[w] === WarKind.CivilWar) return true
  for (let d = 0; d < D.count; d++) {
    if (D.polity[d] !== p || D.year[d] < W.startYear[w] || D.year[d] > W.endYear[w]) continue
    const x = steerAt(h, d)
    if (x ? x.war === w : D.subject[d] === foe && WAR_CARDS.has(D.kind[d]) && !(D.kind[d] === DecisionKind.WarChest && W.attacker[w] === p)) return true
  }
  return false
}
/** How war w of realm p ended (null: still fought, or not p's). */
export function warReport(h: History, p: number, w: number): WarReport | null {
  const W = h.wars
  if (w < 0 || w >= W.count || W.endYear[w] < 0 || (W.attacker[w] !== p && W.defender[w] !== p)) return null
  const y0 = W.startYear[w], y = W.endYear[w]
  const foe = W.attacker[w] === p ? W.defender[w] : W.attacker[w]
  const them = otherWord(h, foe, p)
  const towns = warTowns(h, p, w), { lost, gained, back } = towns
  const result = warResult(h, p, w, towns)
  const civil = W.kind[w] === WarKind.CivilWar
  const span = y0 === y ? `${y}` : `${y0}–${y}`
  const what = civil ? `The civil war with ${them}` : `The war with ${them}`
  const foeEnd = h.polities?.[foe]?.endedYear ?? -1, ourEnd = h.polities?.[p]?.endedYear ?? -1
  const s: string[] = []
  // what changed hands
  if (lost.length) s.push(`${cap(names(h, lost, y))} ${lost.length > 1 ? 'are' : 'is'} lost to them.`)
  // lane v8b (AI play-test #8: "Weldiya is ours now" beside "0 of 8 towns"): a town that left again in the year of the peace is told so
  const slipped = y % h.snapshotInterval === 0 && ourEnd !== y ? gained.filter((t) => holderAt(h, t, y / h.snapshotInterval) !== p) : [], kept = gained.filter((t) => !slipped.includes(t))
  if (kept.length) s.push(`${cap(names(h, kept, y))} ${kept.length > 1 ? 'are' : 'is'} ours now.`)
  if (slipped.length) s.push(`We won ${names(h, slipped, y)}, and lost ${slipped.length > 1 ? 'them' : 'it'} again before the year was out.`)
  if (lost.length && gained.length) { // (lane Y4: the grounds of the verdict)
    const L = peopleOf(h, lost, w), G = peopleOf(h, gained, w)
    s.push(`${round(L)} people went with the ${lost.length > 1 ? `${lost.length} towns` : 'town'} lost, ${round(G)} came with the ${gained.length > 1 ? `${gained.length} towns` : 'town'} gained.`)
  }
  const falls = (id: number) => { let f = -1; for (const e of h.events) if (e.type === EventType.Conquered && e.value === w && e.settlement === id) f = e.year; return f }
  const ourCap = lost.find((t) => capitalBefore(h, p, falls(t)) === t), theirCap = gained.find((t) => capitalBefore(h, foe, falls(t)) === t)
  if (ourCap !== undefined) s.push(`${townWord(h, ourCap, falls(ourCap))}, our capital, fell in ${falls(ourCap)}.`)
  if (theirCap !== undefined) s.push(`${townWord(h, theirCap, falls(theirCap))}, their capital, fell to us in ${falls(theirCap)}.`)
  if (back.length) s.push(`${cap(names(h, back, y))} fell and ${back.length > 1 ? 'were' : 'was'} won back.`)
  const b = termsBond(h, p, foe, y)
  const bondText = b < 0 ? '' : h.bonds!.kind[b] === BondKind.Tribute ? (h.bonds!.a[b] === p ? `we pay ${them} tribute` : `${them} pays us tribute`) : h.bonds!.a[b] === p ? `we are ${them}’s vassal` : `${them} is our vassal`
  if (bondText) s.push(`By its terms ${bondText}.`)
  if (ourEnd === y) s.push('The realm did not outlive it.')
  else if (foeEnd === y) s.push(`${cap(them)} is no more.`)
  if (!lost.length && !gained.length && !bondText && foeEnd !== y && ourEnd !== y) s.push('No town changed hands for good.')
  // who led, who fell
  const B = h.battles, C = h.commanders
  const led = new Map<number, [number, number]>()
  let fought = 0, wins = 0, last = -1, lastWon = false
  if (B) for (let i = 0; i < B.count; i++) {
    if (B.war[i] !== w || (B.attacker[i] !== p && B.defender[i] !== p)) continue
    const a = B.attacker[i] === p, won = B.winner[i] === (a ? 0 : 1), c = a ? B.cmdA[i] : B.cmdD[i]
    fought++
    if (won) wins++
    if (last < 0 || B.year[i] >= B.year[last]) { last = i; lastWon = won }
    if (c >= 0) { const x = led.get(c) ?? [0, 0]; led.set(c, [x[0] + 1, x[1] + (won ? 1 : 0)]) }
  }
  const cname = (c: number) => { const r = C && C.reign[c] >= 0 ? h.rulers?.[C.reign[c]] : undefined; return r ? rulerTitle(r) : C?.name[c] || '' }
  const lead = [...led].filter(([c]) => cname(c)).sort((m, n) => n[1][0] - m[1][0] || m[0] - n[0])[0]
  if (lead) s.push(`${cname(lead[0])} led our army: ${tally(wins, fought)}.`)
  else if (fought) s.push(`${cap(tally(wins, fought))}.`)
  const dead = new Set<string>()
  for (const r of h.rulers ?? []) if (r.polity === p && (r.end === ReignEnd.Battle || r.end === ReignEnd.Sack) && r.ended >= y0 && r.ended <= y) {
    dead.add(rulerTitle(r)); s.push(r.end === ReignEnd.Sack ? `${rulerTitle(r)} was killed when the capital fell (${r.ended}).` : `${rulerTitle(r)} fell in battle (${r.ended}).`)
  }
  let told = 0 // (the two most renowned of those who fell or were taken)
  if (C) for (const c of [...led.keys()].sort((m, n) => C.fame[n] - C.fame[m] || m - n)) {
    if (told >= 2) break
    const f = C.fateBattle[c], nm = cname(c)
    if (f < 0 || !B || f >= B.count || B.war[f] !== w || !nm || dead.has(nm)) continue
    if (C.fate[c] !== CommanderFate.Slain && C.fate[c] !== CommanderFate.Taken) continue
    told++
    if (C.fate[c] === CommanderFate.Slain) s.push(`${nm} was killed at ${townWord(h, B.target[f], C.fateYear[c])} (${C.fateYear[c]}).`)
    else s.push(`${nm} was taken prisoner at ${townWord(h, B.target[f], C.fateYear[c])} (${C.fateYear[c]}).`)
  }
  const signed = termsSentence(h, w) // lane Z1
  if (signed) s.push(signed)
  else if (foeEnd !== y && ourEnd !== y && !asked(h, p, w, foe)) s.push(W.attacker[w] === p ? 'Your captains fought it and your court made the peace: it was over before it came before you again.' : 'It was over before it came before you: the captains fought it, and the court made the peace.')
  if (W.dead[w] >= 10) s.push(`Some ${round(W.dead[w])} died, both sides counted.`)
  const ch = choiceBehind(h, p, w, foe)
  if (ch) s.push(ch.text)
  // lane Y4: an exchange of towns says its count, whoever had the better of it
  const swap = lost.length > 0 && gained.length > 0
  const nTowns = (n: number) => `${n} town${n === 1 ? '' : 's'}`
  const trade = `${nTowns(lost.length)} lost, ${gained.length} gained`
  const bowed = b >= 0 && h.bonds!.a[b] !== p
  const over = ourEnd === y || foeEnd === y
  const word = over || !(swap || (bowed && lost.length)) ? (result === 'drawn' ? 'nothing won' : result)
    : result === 'won' ? 'won at a price' : result === 'lost' ? 'more lost than won' : bowed ? 'won dearly' : lost.length === gained.length ? 'even' : 'mixed'
  const head = over || !(swap || (bowed && lost.length)) ? (result === 'lost' ? 'is lost' : result === 'won' ? 'is won' : 'ends with nothing won')
    : `${result === 'won' ? 'is won at a price' : result === 'lost' ? 'costs us more than it won' : bowed ? 'makes them bow, but costs us dearly' : lost.length === gained.length ? 'ends even' : 'ends neither won nor lost'}: ${trade}`
  // (few names here: the text has them)
  const few = (ids: readonly number[]) => (ids.length <= 2 ? names(h, ids, y) : nTowns(ids.length))
  const bits = [lost.length ? `${few(lost)} lost` : '', gained.length ? `${few(gained)} won` : '', bondText].filter(Boolean)
  // lane v8b (AI play-test #8: "the war is won", and under it "the Seventh Battle of Mera Strand is lost"): a war won on lost fields says by what, and the other way round
  let by = ''
  if (!over && fought > 0 && ((head === 'is won' && (!lastWon || 2 * wins < fought)) || (head === 'is lost' && (lastWon || 2 * wins > fought)))) {
    const ids = head === 'is won' ? gained : lost, ys = [...new Set(ids.map(falls))]
    by = ids.length ? `: ${few(ids)}${ys.length === 1 && ys[0] < y ? `, taken in ${ys[0]},` : ''} ${ids.length > 1 ? 'stay' : 'stays'} ${head === 'is won' ? 'ours' : 'theirs'}` : bondText ? `: ${bondText}` : ''
  }
  const verdict = `${word}${bits.length ? `: ${bits.join('; ')}` : ''}`
  return {
    war: w, year: y, result, verdict, title: `${what} ${head}${by} (${span}${y - y0 >= 2 ? `, ${nYears(y - y0)}` : ''})`, text: s.join(' '),
    brief: `${what.replace(/^The/, 'the')} (${span}), ${verdict}`,
    lost, gained, back, d: ch ? ch.d : -1,
  }
}

/**
 * The wars that ended in (from, to] for a card's "Since the last card" box: at most `max` told whole (the ones that moved most
 * towns, then the deadliest), the rest as one line each.
 */
export function warEnds(h: History, p: number, from: number, to: number, max = 2): { full: WarReport[]; rest: string[] } {
  const all = warsEnded(h, p, from, to)
  const size = (r: WarReport) => (r.lost.length + r.gained.length) * 1e7 + h.wars.dead[r.war]
  const keep = new Set([...all].sort((a, b) => size(b) - size(a) || a.war - b.war).slice(0, max).map((r) => r.war))
  return { full: all.filter((r) => keep.has(r.war)), rest: all.filter((r) => !keep.has(r.war)).map((r) => `${r.year}: ${r.brief}.`) }
}

/** The reports of realm p's wars that ended in (from, to], in order of year. */
export function warsEnded(h: History, p: number, from: number, to: number): WarReport[] {
  const W = h.wars, out: WarReport[] = []
  for (let w = 0; w < W.count; w++) if (W.endYear[w] > from && W.endYear[w] <= to) { const r = warReport(h, p, w); if (r) out.push(r) }
  return out.sort((a, b) => a.year - b.year || a.war - b.war)
}

/** lane W3: the war that took the realm, told on "The seat is lost" ('' when no war ended it). */
export function lastWar(h: History): string {
  const S = h.seat
  if (!S || S.lostYear < 0) return ''
  let p = -1
  for (let i = 0; i < S.polityAt.length; i++) if (S.polityAt[i] >= 0) p = S.polityAt[i]
  const r = p >= 0 ? warsEnded(h, p, S.lostYear - 1, S.lostYear).filter((x) => x.result === 'lost').pop() : undefined
  return r ? ` ${r.title}. ${r.text.replace(' The realm did not outlive it.', '')}` : ''
}
