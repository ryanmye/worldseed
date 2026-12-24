// lane v8c: what a network's card shows at once (throne/brief.ts does it for a throne; the whole text is under Details). DOM-free. AI play-test #8: a season
// at court was 522 words on a phone. Every price, chance and exposure stays; what goes under Details is what the panel above says already (who holds which
// office, a purse too large to hide), what the informer reports of the throne, and the lines that every card of a kind repeats.
import { DecisionKind } from '../../../contract.ts'
import type { History, NetAsk } from '../../../contract.ts'
import { sentences } from '../throne/brief.ts'
import type { Brief, Cut } from '../throne/brief.ts'
import { oddsPct } from '../throne/hudModel.ts'
import { personName, personOf } from './people.ts'
import { netCardAt, netSituation } from './words.ts'

/** Sentences that can wait, as words.ts and door.ts write them (brief.test.ts holds each to its file). */
export const WAIT: readonly RegExp[] = [
  / says: (?:King|Queen|the court|it is at war|its t)/, /^A purse of .* is hard to hide: the talk of it adds about /,
  /^Before the door opens tonight, one thing has to be settled: what holds us together\?/, /^Those asked together are asked in one way; /,
  /^Music, a whole ox, and everyone who matters seated beside someone who knows us\./, /^With our honest name on it, in small letters\./, /^A new court is easier to buy\./,
  /^A fair price, and no questions\./, /: each suits some of them and offends others\./, /^We can promise what they pray for, or /, /^An order grows one at a time/, /^A share is cheap today, and nearly double pay every year\./,
  /^One of the faithful, and not for coin\./, /^A great work, from a full treasury, for the glory of the crown\./,
  /^More ours for it\./, /^The court comes to town again in about /,
]
/** Phrases said shorter. */
export const NET_PHRASES: readonly (readonly [RegExp, string])[] = [
  [/, the cost of one realm more counted\./, '.'], [/^Next year we choose whom to ask, and how: those who want coin, .*$/, 'Next year we choose whom to ask, and how.'],
  [/( of the)? five great offices of ([^:.]+) answer to us: [^.]+\./, '$1 five great offices of $2 answer to us.'], [/ and has no weakness we know of(?=[.,]|$)/g, ''],
  [/ \(we have (?:no|nobody) [^)]*\)/g, ''], [/ A realm that grows is dearer: if /, ' If '], [/( refuse: )exposure /, '$1'],
  [/, and the hunt steps closer(?=\. (?:Both|All|Refused).*, and the hunt steps closer)/, ''],
]
const say = (t: string): string => { let s = sentences(t).filter((x) => !WAIT.some((r) => r.test(x))).join(' '); for (const [a, b] of NET_PHRASES) s = s.replace(a, b); return s || t }
const cutOf = (t: string, now: string): Cut => ({ now, more: now === t ? '' : t, all: t })

/** Several asked at once: their chances in a row, and what the answers bring ("Efa 78%, Afun 52%, Loslufi 52% to accept. ..."). */
function askedShort(h: History, asks: readonly NetAsk[], t: string): string {
  const xs = sentences(t), rest = xs.filter((x) => !/ they take it(?: \(|\.)/.test(x))
  return say([`${asks.map((a) => { const x = personOf(h, a.who); return `${x ? personName(h, x) : 'One'} ${oddsPct(a.odds)}` }).join(', ')} to accept.`, ...rest].join(' '))
}

export function netBrief(h: History, d: number, notes: readonly string[]): Brief {
  const c = netCardAt(h, d)!, D = h.seat!.decisions, situation = netSituation(h, d), none: Cut = { now: '', more: '', all: '' }
  // (a story at the door is told whole; so is what a removal could bring, whose figures the informer's report bears on)
  const tale = D.kind[d] === DecisionKind.NetDoor
  const S = tale ? cutOf(situation, situation) : cutOf(situation, say(situation))
  const O = notes.map((t, i) => { const a = c.options[i]?.asks; return { win: none, price: none, note: tale ? cutOf(t, t) : cutOf(t, a && a.length > 1 ? askedShort(h, a, t) : say(t)) } })
  return { situation: S, options: O, whole: true, more: S.more !== '' || O.some((o) => o.note.more !== '') }
}
