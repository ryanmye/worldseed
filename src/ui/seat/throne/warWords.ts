// lane W1 (war honesty): what a card says about the war behind an option: who it would really be fought against (the target, its
// overlord and allies who could come) and how strong they are, and on War is declared on us the enemy's strength and the ally we
// could ask. AI play-test #4: "A neighbour is weak: East Gufal", whose unnamed ally took the realm two years after Strike; "A
// neighbour is weak: Kiwuna", 6.3 times our strength. DOM-free; the rows are what the court knew at the decision
// (History.seat.decisions foe*, sim/history/seat/foes.ts); a decision without them says what it said before.
import { BondKind, DecisionKind, OrderKind, SeatOptionKey, StructureType } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { WAR } from '../../../sim/history/polity/params.ts'
import { FoeRole } from '../../../sim/history/seat/foes.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { outlookAt, strikeOdds } from './outlook.ts' // lane v10b
import { allyToo, allyWords, marchReason, oathSince, reasonWords } from './warReasons.ts' // lane words10
import { HUD, HUD_N } from '../../../sim/history/seat/hud.ts'

export interface FoeRow { polity: number; role: number; strength: number; join: number; /** Its towns stand next to our capital. */ near: boolean; /** lane Y3: the chance a year that it takes our capital in this war (seat/foes.ts gateDanger; 0 before link version 6). */ gate: number; /** lane Z1: the chances that the war costs more towns than it wins, and the other way (NaN before link version 7). */ cost: number; win: number }
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)

/** The foes of decision d as recorded ([] none). */
export function foeRows(h: History, d: number): FoeRow[] {
  const D = h.seat?.decisions
  if (!D?.foeStart || !D.foePolity || !D.foeRole || !D.foeStrength || !D.foeJoin || d + 1 >= D.foeStart.length) return []
  const out: FoeRow[] = []
  for (let i = D.foeStart[d]; i < D.foeStart[d + 1]; i++) out.push({ polity: D.foePolity[i], role: D.foeRole[i], strength: D.foeStrength[i], join: D.foeJoin[i], near: (D.foeNear?.[i] ?? 0) > 0, gate: Math.max(0, (D.foeNear?.[i] ?? 0) - 1) / 100, cost: (D.foeCost?.[i] ?? -1) >= 0 ? D.foeCost![i] : NaN, win: (D.foeWin?.[i] ?? -1) >= 0 ? D.foeWin![i] : NaN })
  return out
}

/** "about a third of our strength", "about as strong as we are", "2.4× our strength" (the dashboard's figure in words). */
export function strengthWords(r: number): string {
  if (r < 0.15) return 'a fraction of our strength'
  if (r < 0.42) return 'about a third of our strength'
  if (r < 0.6) return 'about half our strength'
  if (r < 0.85) return 'weaker than we are'
  if (r < 1.2) return 'about as strong as we are'
  return `${r.toFixed(1)}× our strength`
}
const comes = (j: number) => (j >= 0.5 ? 'will likely come to its aid' : 'may come to its aid')

/** The target with its friends together, over our strength (NaN without rows). */
export function sideOf(rows: readonly FoeRow[]): number {
  const xs = rows.filter((f) => f.role !== FoeRole.OurAlly && f.role !== FoeRole.Town)
  return xs.length === 0 ? NaN : xs.reduce((n, f) => n + f.strength, 0)
}

/** A foe of about our own strength whose towns stand next to our capital: a realm whose capital falls may end with it (polity/war.ts capitalFalls). */
export const atOurGates = (rows: readonly FoeRow[]): FoeRow | undefined => rows.find((f) => f.near && f.strength >= 0.8 && f.role !== FoeRole.OurAlly && f.role !== FoeRole.Town)

/** How grave the war is by everyone who may come: 'even' below 1.2 of our strength, 'hard' below 2, else 'grave', and 'grave' with a peer next to our capital ('' unknown). */
export function warGravity(rows: readonly FoeRow[]): '' | 'light' | 'even' | 'hard' | 'grave' {
  const x = sideOf(rows)
  return !Number.isFinite(x) ? '' : atOurGates(rows) ? 'grave' : x < 0.75 ? 'light' : x < 1.2 ? 'even' : x < 2 ? 'hard' : 'grave'
}

/** "Slozios, its ally, 1.5× our strength, may come to its aid." for each friend of the target ('' none). */
export function friendsWords(h: History, d: number): string {
  const us = h.seat!.decisions.polity[d]
  return foeRows(h, d).filter((f) => f.role === FoeRole.Overlord || f.role === FoeRole.Ally)
    .map((f) => `${cap(otherWord(h, f.polity, us))}, its ${f.role === FoeRole.Overlord ? 'overlord' : 'ally'}${allyToo(h, us, f.polity, h.seat!.decisions.year[d])}, ${strengthWords(f.strength)}, ${comes(f.join)}.`).join(' ')
}

/** lane v10b: the risk word of a chance that a war costs more towns than it wins (costRisk's steps). */
export const lossRisk = (c: number): string => (c >= 0.4 ? 'grave' : c >= 0.15 ? 'high' : 'some')
/** lane Z1: the risk word of a war of our choosing by its odds ('' before link version 7): the word is the chance that it costs more than it wins. */
export const costRisk = (rows: readonly FoeRow[]): string => { const c = rows.find((f) => f.role === FoeRole.Target)?.cost ?? NaN, g = gateOf(rows); return !Number.isFinite(c) ? '' : c >= 0.4 || g >= 0.25 ? 'grave' : c >= 0.15 || g > 0 ? 'high' : 'some' }
/** lane Y3: the greatest danger to our capital in the war of decision d, a year (0 none told). */
export const gateOf = (rows: readonly FoeRow[]): number => rows.reduce((x, f) => Math.max(x, f.gate), 0)
/** The danger to our capital in words (' ...' or ''): whose towns stand beside it, whether it has walls, and the chance. */
export function gateWords(h: History, d: number): string {
  const D = h.seat!.decisions, rows = foeRows(h, d), g = gateOf(rows), y = D.year[d], p = D.polity[d]
  if (g <= 0) return ''
  const f = rows.find((x) => x.gate === g)!, P = h.polities?.[p]
  let c = -1
  if (P) for (let i = 0; i < P.capitals.length && P.capitalYears[i] <= y; i++) c = P.capitals[i]
  const walls = c >= 0 && (h.structures ?? []).some((x) => x.type === StructureType.Walls && x.settlement === c && x.builtYear <= y && (x.lostYear < 0 || x.lostYear > y))
  return ` But ${otherWord(h, f.polity, p)} holds towns next to ${c >= 0 ? townWord(h, c, y) : 'our capital'}, our capital${walls ? '' : ', which has no walls'}: ${D.foeCost ? `${dangerWords(g)} that they take it, and the country round it, before the war is over` : `${chanceWords(g)} each year of the war that they take it, and the country round it`}.` // (lane Z1b, link version 7: seat/foes.ts gateFalls; an older link has the chance of a year)
}

/**
 * lane Z1b: what the two chances of a war leave over: neither side ends it with more towns. AI play-test #7 read "come out ahead" as a war won, and met
 * one that ended even: the words now say in what (towns, for good, when the war is over), and that a war may settle nothing.
 */
export function evenWords(win: number, cost: number): string {
  const t = (p: number) => Math.min(9, Math.max(1, Math.round(p * 10))), n = 10 - t(win) - t(cost)
  return n >= 1 ? `; in the other ${n === 1 ? 'one' : n} neither side gains` : ''
}

/** The line of a war option: the target's strength, who may come, and what that adds up to ('' without rows). */
export function warOptionWords(h: History, d: number): string {
  const rows = foeRows(h, d)
  const t = rows.find((f) => f.role === FoeRole.Target)
  if (!t || h.seat!.decisions.kind[d] === DecisionKind.WarOnUs) return ''
  const us = h.seat!.decisions.polity[d], oath = oathSince(h, us, t.polity, h.seat!.decisions.year[d]), name = cap(otherWord(h, t.polity, us)) + (oath >= 0 ? `, our sworn ally since ${oath},` : '') // lane words10: our own oath first
  const friends = friendsWords(h, d)
  const side = sideOf(rows), g = warGravity(rows)
  const all = friends ? `${friends}${outlookAt(h, d) && rows.filter((f) => f.role === FoeRole.Ally || f.role === FoeRole.Overlord).length < 2 ? '' : ` Together they would be ${strengthWords(side)}.`}` : 'We know of no friend of theirs who could reach us.'
  const gate = atOurGates(rows)
  const end = gate ? ` The towns of ${otherWord(h, gate.polity, h.seat!.decisions.polity[d])} stand next to our capital: if it falls, it could be the end of the realm.` : g === 'grave' ? ' Such a war could be the end of the realm.' : g === 'hard' ? ' Such a war could be lost, and towns with it.' : ''
  // (lane Y3: the rest of the army is elsewhere, and what stands across from our own gate: seed 2718, 1493)
  const D = h.seat!.decisions, wars = D.hud && D.hud.length >= (d + 1) * HUD_N ? D.hud[d * HUD_N + HUD.Wars] : 0
  const busy = h.seat!.goals !== undefined && wars > 0
  const all10 = outlookAt(h, d) // lane v10b
  const odds = all10 ? ` ${strikeOdds(h, all10)}` : Number.isFinite(t.cost) ? ` The captains, who have counted both borders, give it ${chanceWords(t.win)} that we win more towns than we lose, and ${chanceWords(t.cost).replace('about ', '')} that we lose more than we win${evenWords(t.win, t.cost)}.` : '' // lane Z1
  // lane words10: why (reasonWords; the strength alone is the sentence this begins with), and our ally, who does not come to a war of our making
  const chance = all10 ? all10.as : { win: t.win, cost: t.cost }, said = Number.isFinite(chance.cost) ? reasonWords(h, d, chance.win >= chance.cost, t.strength) : '', why = said === 'For us: our greater strength.' && t.strength < 0.85 && h.seat!.decisions.kind[d] !== DecisionKind.Rival ? '' : said, ours = allyWords(h, d, strengthWords)
  return `${name} is ${strengthWords(t.strength)}${busy ? `, counting only the men we can spare from the war we are in` : ''}. ${all}${odds}${why && ` ${why}`}${odds ? '' : end}${gateWords(h, d)}${ours && ` ${ours}`}`
}

/** The Opening's kind by the armies: a weak neighbour; one we overmatch at the border whose friends, or whose own army, are the stronger. */
export function openingKind(h: History, d: number): 'weak' | 'friends' | 'strong' {
  const rows = foeRows(h, d)
  const t = rows.find((f) => f.role === FoeRole.Target)
  if (!t || sideOf(rows) < 1) return 'weak'
  return t.strength >= 1 ? 'strong' : 'friends'
}

/** A weak neighbour (Opening info 1), told by what changed: how often this court has met the matter, whether of this neighbour, and what it chose then. */
export function weakWords(h: History, d: number, name: string): string {
  const D = h.seat!.decisions
  const Name = cap(name)
  let n = 0, last = -1
  for (let e = 0; e < d; e++) if (D.kind[e] === DecisionKind.Opening && D.polity[e] === D.polity[d]) { n++; if (D.subject[e] === D.subject[d]) last = e }
  const o = last >= 0 ? D.chosen?.[last] ?? -1 : -1
  const key = o >= 0 ? D.optKey[D.optStart[last] + o] : -1
  if (key === SeatOptionKey.Strike) return `${Name}, which we chose to strike in ${D.year[last]}, is at peace with us and once more the weaker along the border. The old captains ask to finish it.`
  if (key === SeatOptionKey.StayOut) return `We let ${name} be in ${D.year[last]}, and its border is still held by fewer men than ours. The war party asks how long we mean to wait.`
  return [
    `${Name} is weaker than we are along the border, and at peace with us. The war party says it will never be weaker.`,
    `The captains on the march of ${name} report thin garrisons: our levies there are the stronger. They ask for leave to cross.`,
    `${Name} keeps the peace with us, but could not hold its border if we came. Some at court call that an invitation.`,
    `Scouts have counted the watchfires of ${name}: fewer than ours. The lords of the border talk of land for their younger sons.`,
  ][n % 4]
}

/** The Opening's title when the neighbour is not weak (null: the usual). */
export function openingTitle(h: History, d: number): string | null {
  const D = h.seat!.decisions
  const k = openingKind(h, d)
  if (k === 'weak') return null
  const name = otherWord(h, D.subject[d], D.polity[d])
  return k === 'friends' ? `A neighbour with strong friends: ${name}` : `A border left thin: ${name}`
}

/** The Opening's situation when the neighbour is not weak (null: the usual); the state lever's or a neighbour's crisis's. */
export function openingWords(h: History, d: number, turmoil: boolean): string | null {
  const D = h.seat!.decisions
  const k = openingKind(h, d)
  if (k === 'weak') return null
  const name = cap(otherWord(h, D.subject[d], D.polity[d]))
  const t = foeRows(h, d).find((f) => f.role === FoeRole.Target)!
  const why = turmoil ? `${name} is in turmoil, and our forces at the border are the stronger` : `Along the border our levies outmatch those of ${name}`
  if (k === 'strong') return `${why}. But its whole army is ${strengthWords(t.strength)}: it holds little here, and could bring the rest.${friendsWords(h, d) ? ` ${friendsWords(h, d)}` : ''}`
  return `${why}. But it does not stand alone. ${friendsWords(h, d)}`
}

/** An Opening of a claim (levers.ts claimInfo) whose border we match or better: the border alone would mislead, so the armies are told (null: the claim's own words fit). */
export function matchedClaimWords(h: History, d: number, adv: number): string | null {
  if (adv < 0.985 || foeRows(h, d).length === 0) return null
  const D = h.seat!.decisions
  return openingWords(h, d, false) ?? `The border of ${otherWord(h, D.subject[d], D.polity[d])} is held no more strongly than ours is near it: a war could be won, but not quickly. The war party says the claim will never be cheaper to press.`
}

/** Merge v7: the danger to our own capital in words: too few such wars were counted for a number (lane Z1b's fresh seeds: 3 or 4). */
export const dangerWords = (p: number): string => (p < 0.2 ? 'some danger' : p < 0.45 ? 'a real danger' : p < 0.7 ? 'a great danger' : 'every danger')
/** "about 4 chances in 10" (never 0 or 10 of 10). */
export const chanceWords = (p: number): string => { const n = Math.min(9, Math.max(1, Math.round(p * 10))); return `about ${n} chance${n === 1 ? '' : 's'} in 10` }

/** The risk word of a march with chance `p` of taking the town, by the same tenths the card says (chanceWords). */
export const marchRisk = (p: number): string => { const n = Math.min(9, Math.max(1, Math.round(p * 10))); return n >= 9 ? 'low' : n >= 6 ? 'some' : n >= 4 ? 'high' : 'grave' }
/** The risk word of fighting on against a side `x` times our strength (strengthWords: "weaker than we are" is below 0.85), `gates` its towns next to our capital. */
export const fightRisk = (x: number, gates: boolean): string => (gates || x >= 2 ? 'grave' : x < 0.42 ? 'low' : x < 0.85 ? 'some' : 'high')

/** The march on a free town (OrderKind.March) on decision d: the captains' reckoning ('' without the row). */
export function marchWords(h: History, d: number): string {
  const t = foeRows(h, d).find((f) => f.role === FoeRole.Town)
  return t ? `The levies march at once. The captains give it ${chanceWords(t.join)}: if the town falls it is ours, and no realm stands behind it; if not, the levies come home beaten and the realm is worn by it.${marchReason(h, d) && ` ${marchReason(h, d)}`}` : ''
}

/** War is declared on us: the enemy's strength, and the ally we could ask ('' without rows). */
export function warOnUsWords(h: History, d: number): string {
  const D = h.seat!.decisions
  const rows = foeRows(h, d)
  const t = rows.find((f) => f.role === FoeRole.Target)
  if (!t) return ''
  const a = rows.find((f) => f.role === FoeRole.OurAlly)
  const ask = a ? ` ${cap(otherWord(h, a.polity, D.polity[d]))}, ${strengthWords(a.strength)}, has its own quarrel with them and could be asked for help.` : ''
  // lane words10: the attacker's overlord, if he is our own ally; and where our strongest ally is
  const p = D.polity[d], y = D.year[d], B = h.bonds
  let lord = ''
  if (B) for (let i = 0; i < B.count; i++) if (B.kind[i] === BondKind.Vassal && B.a[i] === t.polity && B.startYear[i] <= y && (B.endYear[i] < 0 || B.endYear[i] > y) && oathSince(h, p, B.b[i], y) >= 0) lord = ` ${cap(otherWord(h, B.b[i], p))}, its overlord, is our sworn ally since ${oathSince(h, p, B.b[i], y)}.`
  const ours = lord ? '' : allyWords(h, d, strengthWords)
  return `They are ${strengthWords(t.strength)}.${lord}${ours && ` ${ours}`}${D.foeCost ? gateWords(h, d).replace(/^ But /, ' ').replace(/^ (.)/, (m) => m.toUpperCase()).replace(', and the country round it,', '') : ''}${ask}` // (lane Z1: and what they could do to our capital)
}

/** Merge v7: ", eight years into a truce of thirty": the enemy of War is declared on us breaks the peace it swore ('' none; before link version 7 the card said nothing of it). */
export function truceBroken(h: History, d: number): string {
  const D = h.seat!.decisions, p = D.polity[d], q = D.subject[d], y = D.year[d], W = h.wars
  if (!h.seat!.binds) return ''
  let e = -1
  for (let w = 0; w < W.count; w++) if (W.endYear[w] >= 0 && W.endYear[w] < y && ((W.attacker[w] === p && W.defender[w] === q) || (W.attacker[w] === q && W.defender[w] === p))) e = Math.max(e, W.endYear[w])
  return e >= 0 && e + WAR.truce > y ? `, and broke the truce it had sworn until ${e + WAR.truce}` : ''
}

/** lane v8d (AI play-test #9: an ally of four years attacks, and the card says nothing of the oath): the year of the alliance the enemy of War is declared on us breaks by it (-1: none stood). */
export function allySince(h: History, d: number): number {
  const D = h.seat!.decisions
  return oathSince(h, D.polity[d], D.subject[d], D.year[d])
}

/** The ally an option asks for by name: "Seek an ally: Rise" (null: not one). */
export function seekAllyLabel(h: History, d: number, option: number): string | null {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  if (D.optKey[o] !== SeatOptionKey.SeekAlly) return null
  for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === OrderKind.Ally) return `Seek an ally: ${otherWord(h, D.orderTarget[j], D.polity[d])}`
  return null
}

/** What Seek an ally likely brings on War is declared on us (null: the usual words): an answer now (link version 4), or a treaty that may come too late. */
export function seekAllyLikely(h: History, d: number, option: number): string | null {
  const D = h.seat!.decisions
  if (D.kind[d] !== DecisionKind.WarOnUs || D.optKey[D.optStart[d] + option] !== SeatOptionKey.SeekAlly) return null
  const a = foeRows(h, d).find((f) => f.role === FoeRole.OurAlly)
  if (!a) return null
  const name = cap(otherWord(h, a.polity, D.polity[d]))
  if (a.join < 0) return `${name} may bind itself to us, but treaties are slow: it may come too late for this war.`
  return `Our envoys ride at once: ${name} takes the field beside us, or refuses. ${a.join >= 0.5 ? 'They will likely come.' : a.join >= 0.3 ? 'They may well come.' : 'It is a long shot.'}`
}
