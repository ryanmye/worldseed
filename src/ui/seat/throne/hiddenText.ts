// lane R1 (play-test #3, THRONE): the words of the throne's hidden drama, for the cards of sim/history/seat/hiddenDrama.ts and
// the bond changes in the realm's news. DOM-free (the card model, the dashboard's feed and the bots read the same lines). Every
// line reads the History as recorded: the bond (History.bonds), the war (History.wars), the reigns (History.rulers).
import { AccessionHow, BondEnd, BondKind, DecisionKind, EventType, OrderKind, PolityOrigin, ReignEnd, RivalAct, RivalEnd, SeatOptionKey, WarOutcome } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { VASSAL } from '../../../sim/history/polity/params.ts'
import { OVERLORD_INFO, RISE_INFO, SEIZED } from '../../../sim/history/seat/hiddenDrama.ts'
import { kinToPredecessor } from '../../rulersData.ts'
import { otherWord, polityWord, townWord } from '../seatFormat.ts'

const I = OVERLORD_INFO
const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
type RulerRow = NonNullable<History['rulers']>[number]
const titleOf = (r: RulerRow) => `${r.female ? 'Queen' : 'King'} ${r.name}${r.regnal > 1 ? ` ${ROMAN[r.regnal - 1] ?? r.regnal}` : ''}`
const capFirst = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const pct = (x: number) => `${Math.round(x * 100)}%`
/** "A", "A and B", "A, B and C". */
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** The vassal or tribute bond of p to o in force at `year` (History.bonds row), -1. */
export function bondAt(h: History, p: number, o: number, year: number): number {
  const B = h.bonds
  if (!B) return -1
  let best = -1
  for (let i = 0; i < B.count; i++) {
    if (B.a[i] !== p || B.b[i] !== o || (B.kind[i] !== BondKind.Vassal && B.kind[i] !== BondKind.Tribute)) continue
    if (B.startYear[i] > year || (B.endYear[i] >= 0 && B.endYear[i] < year)) continue
    if (best < 0 || B.startYear[i] > B.startYear[best]) best = i
  }
  return best
}

/** The war that ended at `year` between p and o with o's terms (vassalage or tribute), -1. */
function termsWar(h: History, p: number, o: number, year: number): number {
  const W = h.wars
  for (let w = 0; w < W.count; w++) {
    if (W.endYear[w] !== year) continue
    if (!((W.attacker[w] === p && W.defender[w] === o) || (W.attacker[w] === o && W.defender[w] === p))) continue
    const out = W.outcome[w]
    if (out === WarOutcome.Vassalage || out === WarOutcome.Tribute) return w
  }
  return -1
}

/** The towns of polity p at the snapshot at or after `year` (a count). */
function townsAfter(h: History, p: number, year: number): number {
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.ceil(year / h.snapshotInterval)))
  let n = 0
  for (let i = 0; i < N; i++) if (h.polity[q * N + i] === p) n++
  return n
}

/** The reign of p that ended at `year`, and the one that began then (the seizure: Crisis info SEIZED + cause). */
function seizure(h: History, p: number, year: number): { old: RulerRow | null; now: RulerRow | null } {
  let old: RulerRow | null = null, now: RulerRow | null = null
  for (const r of h.rulers ?? []) {
    if (r.polity !== p) continue
    if (r.ended === year) old = r
    if (r.acceded === year && r.how === AccessionHow.Usurped) now = r
  }
  return { old, now }
}

/** lane W4: how the usurper `now` is kin to the ruler unseated: "his daughter" (play-test #4: "Queen Emuga, a kinsman of the same house" was the late king's daughter), else "a kinswoman of the same house". */
function kinWords(h: History, old: RulerRow | null, now: RulerRow): string {
  const kin = old && h.rulers && now.predecessor === old.id ? kinToPredecessor({ rulers: h.rulers }, now.id) : ''
  return kin && old && kin !== 'kinsman' && kin !== 'kinswoman' ? `${old.female ? 'her' : 'his'} ${kin}` : `a ${now.female ? 'kinswoman' : 'kinsman'} of the same house`
}

/** lane W4: whose friends a usurper's purge breaks at the seizure card d: "the old house", or "the old ruler" when the throne stayed in the house. */
export function oldCourt(h: History, d: number): string {
  const D = h.seat!.decisions
  const { old, now } = seizure(h, D.polity[d], D.year[d])
  return old && now && old.dynasty >= 0 && old.dynasty === now.dynasty ? 'the old ruler' : 'the old house'
}

/** lane N3d's coup card (Crisis info 1000 + Deposed or Overthrown) when the usurper is of the old ruler's own house (its text said "a new house"). */
function kinsmanCoup(h: History, d: number): boolean {
  const D = h.seat!.decisions
  const info = D.info?.[d] ?? -1
  if (info !== 1000 + ReignEnd.Deposed && info !== 1000 + ReignEnd.Overthrown) return false
  const { old, now } = seizure(h, D.polity[d], D.year[d])
  return old !== null && now !== null && old.dynasty >= 0 && old.dynasty === now.dynasty
}

/** Provinces rise (Revolt info 3): the year's seceded realms ([realm, its capital]) and the towns broken away (not seceding). */
function risings(h: History, p: number, year: number): { realms: [number, number][]; towns: number[] } {
  const realms: [number, number][] = [], towns: number[] = []
  const E = h.events
  const P = h.polities?.[p]
  let cap = -1
  if (P) for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] <= year) cap = P.capitals[i]
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.ceil((year + 1) / h.snapshotInterval)))
  for (let e = 0; e < E.length; e++) {
    const x = E[e]
    if (x.year !== year) continue
    if (x.type === EventType.PolityFounded) {
      const r = h.polities?.[x.value]
      if (r && r.parent === p && (r.origin === PolityOrigin.Revolt || r.origin === PolityOrigin.Colonial)) realms.push([x.value, x.settlement])
    } else if (x.type === EventType.Revolt && x.other === cap && x.settlement >= 0 && x.settlement < N) {
      let crushed = false
      for (let j = e + 1; j < E.length && E[j].year === year; j++) if (E[j].type === EventType.RevoltCrushed && E[j].settlement === x.settlement) { crushed = true; break }
      if (!crushed && h.polity[q * N + x.settlement] !== p) towns.push(x.settlement)
    }
  }
  const caps = new Set(realms.map((r) => r[1]))
  return { realms, towns: towns.filter((t) => !caps.has(t)) }
}

/** The polity a card's option orders: the target of its first order of `kind` (-1). */
function optTarget(h: History, d: number, option: number, kind: number): number {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === kind) return D.orderTarget[j]
  return -1
}

/** The other side of war w from polity a. */
const otherSide = (h: History, w: number, a: number) => (h.wars.attacker[w] === a ? h.wars.defender[w] : h.wars.attacker[w])

/** Card title of a lane R1 variant (null: not one). */
export function hiddenTitle(h: History, d: number): string | null {
  const D = h.seat!.decisions
  const k = D.kind[d], info = D.info?.[d] ?? -1, y = D.year[d], us = D.polity[d]
  if (k === DecisionKind.Overlord) {
    const o = otherWord(h, D.subject[d], us)
    if (info === I.BowedVassal) return `We bow to an overlord: ${o}`
    if (info === I.BowedTribute) return `Tribute to a stronger realm: ${o}`
    if (info === I.Tributary) return `Tribute: ${o}`
    if (info === I.Absorb) return `To be taken whole: ${o}`
    return null
  }
  if (k === DecisionKind.Crisis && kinsmanCoup(h, d)) { const { now } = seizure(h, us, y); return `The throne is seized${now ? `: ${titleOf(now)}` : ''}` } // (lane N3d's coup card, by one of the house)
  if (k === DecisionKind.Crisis && info >= SEIZED) {
    const { old, now } = seizure(h, us, y)
    const same = old && now && old.dynasty === now.dynasty
    return same || !now ? `The throne is seized${now ? `: ${titleOf(now)}` : ''}` : `A new house seizes the throne: ${now.name}`
  }
  if (k === DecisionKind.Revolt && info === RISE_INFO) return `Provinces rise: ${townWord(h, D.subject[d], y)}`
  if (k === DecisionKind.AllianceSought) return info >= 0 ? `A common enemy: ${otherWord(h, info, us)}` : 'A common enemy' // (lane W3: the rival, not the friend; unnamed when our court does not know it)
  return null
}

/** Card situation of a lane R1 variant (null: not one). */
export function hiddenSituation(h: History, d: number): string | null {
  const D = h.seat!.decisions
  const k = D.kind[d], info = D.info?.[d] ?? -1, y = D.year[d], p = D.polity[d], subj = D.subject[d]
  const us = p >= 0 ? polityWord(h, p) : 'our realm'
  if (k === DecisionKind.Overlord) {
    const o = otherWord(h, subj, p)
    const b = bondAt(h, p, subj, y)
    const since = b >= 0 ? h.bonds!.startYear[b] : -1
    if (info === I.BowedVassal || info === I.BowedTribute) {
      const w = termsWar(h, p, subj, y)
      const how = w >= 0 ? `The war with ${o} ended in ${y} on its terms` : `Without a war, overawed by its might, ${us} bowed to ${o} in ${y}`
      if (info === I.BowedTribute) return `${how}: ${us} pays tribute to ${o} now, ${pct(VASSAL.tribute)} of its capital’s revenue each year, for ${VASSAL.tributeYears} years (to ${y + VASSAL.tributeYears}), unless it stops paying.`
      return `${how}: ${us} is the vassal of ${o} now. ${pct(VASSAL.share)} of its grain and of its capital’s revenue go to ${o} each year, and ${o} protects it. A vassal that shrinks may be swallowed whole.`
    }
    if (info === I.VassalNear) return `${us} has been the vassal of ${o} since ${since >= 0 ? since : 'long ago'} and pays it a share of its grain and revenue each year. ${capFirst(o)} stands far the stronger at our very gates: to defy it is to invite its armies home.`
    if (info === I.VassalFar) return `${us} has been the vassal of ${o} since ${since >= 0 ? since : 'long ago'} and pays it a share of its grain and revenue each year. The overlord is far, and its hold on us is loose.`
    if (info === I.Tributary) return `${us} pays tribute to ${o} by the terms of ${since >= 0 ? since : 'old'}: ${pct(VASSAL.tribute)} of its capital’s revenue each year${since >= 0 ? `, until ${since + VASSAL.tributeYears}` : ''}, unless it stops paying.`
    if (info === I.Absorb) {
      const n = townsAfter(h, p, y)
      const small = `${us} is small now${n > 0 ? `, ${n === 1 ? 'one town' : `${n} towns`}` : ''}`
      if (b >= 0) return `${small}, and ${o}, our overlord, is far the stronger at our capital: its envoys speak of one realm. If nothing changes, ${o} will take us whole within a few years. No realm is taken whole while it is at war.`
      return `${small}, and ${o}, with three times our people or more, presses on our borders: our capital would bow to its might. If nothing changes, ${us} will submit to ${o} whole within a few years. No realm is taken whole while it is at war.`
    }
    return null
  }
  if (k === DecisionKind.Crisis && kinsmanCoup(h, d)) {
    const { old, now } = seizure(h, p, y)
    const how = info === 1000 + ReignEnd.Overthrown ? 'was overthrown and killed' : 'was driven from the throne'
    return `${old ? titleOf(old) : `The ruler of ${us}`} ${how}: ${now ? `${titleOf(now)}, ${kinWords(h, old, now)},` : 'a kinsman'} has seized the throne of ${us}. Many doubt the new ruler’s right; the lords wait to see whether it holds.`
  }
  if (k === DecisionKind.Crisis && info >= SEIZED) {
    const cause = info - SEIZED
    const { old, now } = seizure(h, p, y)
    const end = cause === ReignEnd.Plague ? 'died of the plague' : cause === ReignEnd.Sack ? 'was killed when the capital fell' : 'died'
    const lead = old ? `${titleOf(old)} ${end}, aged ${y - old.born}, after ${y - old.acceded} year${y - old.acceded === 1 ? '' : 's'}` : `The ruler of ${us} ${end}`
    const who = now ? `${titleOf(now)}${old && old.dynasty === now.dynasty ? `, ${kinWords(h, old, now)},` : ', of a new house,'}` : 'a usurper'
    return `${lead}, and ${who} seized the throne over the lawful heir. Many doubt the new ruler’s right: the throne is weaker for it, and the lords wait to see whether it holds.`
  }
  if (k === DecisionKind.Revolt && info === RISE_INFO) {
    const { realms, towns } = risings(h, p, y)
    const parts: string[] = []
    for (const [q, c] of realms) parts.push(`${capFirst(townWord(h, c, y))} rose and broke from the crown: it is the realm of ${polityWord(h, q)} now.`)
    if (towns.length > 0) parts.push(`${andList(towns.map((t) => townWord(h, t, y)))} ${realms.length > 0 ? `broke away too` : 'rose and broke away'}.`)
    const n = townsAfter(h, p, y)
    if (parts.length === 0) parts.push(`${capFirst(townWord(h, subj, y))} rose and broke from the crown.`)
    return `${parts.join(' ')}${n > 0 ? ` ${us} holds ${n === 1 ? 'one town' : `${n} towns`} now.` : ''} The other towns are watching.`
  }
  if (k === DecisionKind.AllianceSought && info >= 0) { // lane W3 (play-test #4: the rival was never named)
    const foe = otherWord(h, info, p), friend = otherWord(h, subj, p)
    const lord = bondAt(h, p, info, y)
    const what = lord < 0 ? 'a rival at least our size' : h.bonds!.kind[lord] === BondKind.Tribute ? 'whose tribute we pay' : 'our own overlord'
    // lane v8b (AI play-test #8: it "threatens" us, and three lines on it "has sent a very civil letter"): both are so, and are told as one
    const calm = (h.seat?.rivals ?? []).find((x) => x.us === p && x.outcome === RivalEnd.Held && x.end > y - 10 && x.end <= y && x.log.some((l) => l.act === RivalAct.Held && l.n === info))
    if (calm) return `${capFirst(foe)} writes civilly since ${calm.want >= 0 ? townWord(h, calm.want, y) : 'our town'} held, but it is ${lord < 0 ? 'at least our size' : what}, and its old quarrels with ${us} and with ${friend} are not settled. ${capFirst(friend)} has none with us, and might stand with us.`
    return `${capFirst(foe)}, ${what}, threatens ${us}, and ${friend} too. ${capFirst(friend)} has no quarrel with us, and might stand with us against it.`
  }
  if (k === DecisionKind.AllyCalls && info >= 0 && info < h.wars.count) {
    const a = subj, q = otherSide(h, info, a)
    const an = otherWord(h, a, p), qn = otherWord(h, q, p)
    const B = h.bonds
    let since = -1
    if (B) for (let i = 0; i < B.count; i++) if (B.kind[i] === BondKind.Alliance && ((B.a[i] === a && B.b[i] === p) || (B.a[i] === p && B.b[i] === a)) && B.startYear[i] <= y && (B.endYear[i] < 0 || B.endYear[i] >= y)) since = B.startYear[i]
    const started = h.wars.attacker[info] === q ? `${capFirst(qn)} declared war on ${an} in ${h.wars.startYear[info]}` : `${capFirst(an)} declared war on ${qn} in ${h.wars.startYear[info]}`
    return `${started}. ${capFirst(an)}${since >= 0 ? `, our ally since ${since},` : ', our ally,'} calls on the treaty: its envoys ask whether ${us} will march against ${qn}.`
  }
  return null
}

/** An option's button word for a lane R1 variant (null: the usual). */
export function hiddenLabel(h: History, d: number, option: number): string | null {
  const D = h.seat!.decisions
  const key = D.optKey[D.optStart[d] + option], k = D.kind[d], info = D.info?.[d] ?? -1, p = D.polity[d]
  if (key === SeatOptionKey.DefyWithAlly) {
    const r = optTarget(h, d, option, OrderKind.Ally)
    if (r >= 0) return `Defy, with ${otherWord(h, r, p)} as an ally`
  }
  if (k === DecisionKind.AllianceSought && info >= 0 && key === SeatOptionKey.SeekAlly) return `Seek an alliance with ${otherWord(h, D.subject[d], p)}`
  if (k === DecisionKind.AllyCalls && key === SeatOptionKey.JoinWar && info >= 0 && info < h.wars.count) return `Join the war on ${otherWord(h, otherSide(h, info, D.subject[d]), p)}`
  if (k === DecisionKind.Overlord && info === I.Absorb && key === SeatOptionKey.Strike) return `Strike at ${otherWord(h, D.subject[d], p)} first`
  if (k === DecisionKind.Revolt && info === RISE_INFO && key === SeatOptionKey.Strike) {
    const q = optTarget(h, d, option, OrderKind.War)
    if (q >= 0) return `Strike at ${otherWord(h, q, p)}`
  }
  return null
}

/** The likely outcome of a lane R1 variant's option (null: the usual words). */
export function hiddenLikely(h: History, d: number, option: number): string | null {
  const D = h.seat!.decisions
  const key = D.optKey[D.optStart[d] + option], k = D.kind[d], info = D.info?.[d] ?? -1
  if (k === DecisionKind.Overlord && info === I.Absorb) {
    const o = otherWord(h, D.subject[d], D.polity[d])
    if (key === SeatOptionKey.Endure || key === SeatOptionKey.KeepPaying) return `Things stay as they are: ${o} takes the realm whole at its next reckoning, and the throne is lost.`
    if (key === SeatOptionKey.Strike) return `War with ${o}: no realm is taken whole while it is at war, but our levies may break and our towns fall by force.`
    if (key === SeatOptionKey.Fortify) return 'Walls at the capital: it stands stronger against the pull of the great neighbour, if they rise in time.'
    if (key === SeatOptionKey.Defy || key === SeatOptionKey.DefyWithAlly) return `The bond is thrown off, but not the pull of ${o}’s might: only a war stops it taking us whole, and ${o} may well bring one.`
  }
  if (k === DecisionKind.Overlord && (info === I.BowedVassal || info === I.BowedTribute) && key === SeatOptionKey.Pay) {
    return info === I.BowedTribute ? 'Things stay as they are: the tribute is paid, and the term runs out.' : 'Things stay as they are: the share is paid, the overlord protects us; a vassal that shrinks may be swallowed whole.'
  }
  if (k === DecisionKind.Crisis && info >= SEIZED && key === SeatOptionKey.Purge) return 'The new throne is safer while it holds: those who would set up the lawful heir are broken; they will remember.'
  if (k === DecisionKind.Crisis && info >= SEIZED && key === SeatOptionKey.Endure) return 'Nothing is done: the lords decide whether the new ruler holds.'
  return null
}

/**
 * lane R1: "Defy, with an ally": whether the ally named stood with us by `year` (an alliance of p and r begun after the decision's
 * year), told on the Defy line (the play-test learned 21 years later that the ally had refused).
 */
export function allyStatus(h: History, d: number, year: number): string {
  const D = h.seat!.decisions
  const o = D.chosen[d]
  if (o < 0 || D.optKey[D.optStart[d] + o] !== SeatOptionKey.DefyWithAlly) return ''
  const r = optTarget(h, d, o, OrderKind.Ally), p = D.polity[d]
  if (r < 0) return ''
  const B = h.bonds
  let at = -1
  if (B) for (let i = 0; i < B.count; i++) if (B.kind[i] === BondKind.Alliance && ((B.a[i] === r && B.b[i] === p) || (B.a[i] === p && B.b[i] === r)) && B.startYear[i] > D.year[d] && B.startYear[i] <= year && (at < 0 || B.startYear[i] < at)) at = B.startYear[i]
  const n = otherWord(h, r, p)
  return at >= 0 ? `; ${n} stood with us as an ally (${at})` : `; ${n} has not joined us (to ${year})`
}

/** lane R1: the realm's bonds as an overlord's subject that began or ended in (from, to]: the news lines (the play-test's silent bow, and the tribute that stopped with no word). */
export function bondNews(h: History, p: number, from: number, to: number): { year: number; text: string; loss: boolean }[] {
  const B = h.bonds
  const out: { year: number; text: string; loss: boolean }[] = []
  if (!B || p < 0) return out
  const us = polityWord(h, p)
  for (let i = 0; i < B.count; i++) {
    if (B.a[i] !== p || (B.kind[i] !== BondKind.Vassal && B.kind[i] !== BondKind.Tribute)) continue
    const o = otherWord(h, B.b[i], p), tribute = B.kind[i] === BondKind.Tribute
    const y0 = B.startYear[i], y1 = B.endYear[i]
    if (y0 > from && y0 <= to) out.push({ year: y0, loss: true, text: tribute ? `${y0}: ${us} pays tribute to ${o}, for ${VASSAL.tributeYears} years.` : `${y0}: ${us} bows to ${o}: its vassal now.` })
    if (y1 > from && y1 <= to) {
      const end = B.end[i]
      const text = end === BondEnd.Freed ? `${y1}: ${us} is free of ${o}: the ${tribute ? 'tribute' : 'vassal’s share'} is paid no more.`
        : end === BondEnd.Lapsed ? `${y1}: the tribute to ${o} ends: its term is served.`
        : end === BondEnd.Ended ? `${y1}: the bond to ${o} ends${(h.polities?.[B.b[i]]?.endedYear ?? -1) === y1 ? `: ${o} is no more` : ''}.`
        : ''
      if (text) out.push({ year: y1, loss: false, text })
    }
  }
  return out
}
