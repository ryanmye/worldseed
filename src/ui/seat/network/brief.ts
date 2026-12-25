// lane v8c: what a network's card shows at once (throne/brief.ts does it for a throne; the whole text is under Details). DOM-free. AI play-test #8: a season
// at court was 522 words on a phone. Every price, chance and exposure stays; what goes under Details is what the panel above says already (who holds which
// office, a purse too large to hide), what the informer reports of the throne, and the lines that every card of a kind repeats.
import { DecisionKind, SeatOptionKey as K } from '../../../contract.ts'
import type { History, NetAsk, NetCard } from '../../../contract.ts'
import { sentences } from '../throne/brief.ts'
import type { Brief, Cut } from '../throne/brief.ts'
import { oddsPct } from '../throne/hudModel.ts'
import { LAMP, NET } from '../../../sim/history/network/params.ts'
import { OFFICE_WORD, ageOf, personName, personOf } from './people.ts'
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
/** lane words10: what an evening, an honest name or an informer does, in figures; on a story's answers too. */
const FIGURES: readonly (readonly [RegExp, string])[] = [
  [/([Ff]or [\w-]+ years) officials are (\d+) points likelier to say yes, and (one more|two|three) can be asked in a season/, '$1 officials are $2 points likelier, and $3 can be asked in a season'],
  [/( years our houses) in [^.]+? draw two fifths less notice/, '$1 draw two fifths less notice'],
  [/ \(we have that until (\d+); it is only renewed\)/, ' (we have that until $1)'],
]
/** Phrases said shorter. */
export const NET_PHRASES: readonly (readonly [RegExp, string])[] = [
  [/, the cost of one realm more counted\./, '.'], [/^Next year we choose whom to ask, and how: those who want coin, .*$/, 'Next year we choose whom to ask, and how.'],
  [/( of the)? five great offices of ([^:.]+) answer to us: [^.]+\./, '$1 five great offices of $2 answer to us.'], [/ and has no weakness we know of(?=[.,]|$)/g, ''],
  [/ \(we have (?:no|nobody) [^)]*\)/g, ''], [/ A realm that grows is dearer: if /, ' If '], [/( refuse: )exposure /, '$1'],
  // (lane words10: the back room's own lines, card after card)
  [/^We would know what the throne of [^,]+ knows, what its officials want, and could reach its ruler\. It costs about /, 'We learn what the throne knows and its officials want, and could reach its ruler. About '],
  [/^It brings about (\d+ marks a year\.)/, 'About $1'], [/, and a little more every year\./, ', and creeping up.'], [/^The right people are paid to forget\. /, ''], [/ of it comes back within a few years\./, ' comes back within a few years.'],
  ...FIGURES,
  [/, and the hunt steps closer(?=\. (?:Both|All|Refused).*, and the hunt steps closer)/, ''],
]
const say = (t: string): string => { let s = sentences(t).filter((x) => !WAIT.some((r) => r.test(x))).join(' '); for (const [a, b] of NET_PHRASES) s = s.replace(a, b); return s || t }
const figures = (t: string): string => { let s = t; for (const [a, b] of FIGURES) s = s.replace(a, b); return s }
/** lane words10: an answer that changes nothing, with no figure in it: its button and badge say so (a story's own last word stays). */
const idle = (t: string, court: boolean): string => (court && !/\d/.test(t) ? '' : t)
const cutOf = (t: string, now: string): Cut => ({ now, more: now === t ? '' : t, all: t })

/** Several asked at once: their chances in a row, and what the answers bring ("Efa 78%, Afun 52%, Loslufi 52% to accept. ..."). */
function askedShort(h: History, asks: readonly NetAsk[], t: string): string {
  const xs = sentences(t), rest = xs.filter((x) => !/ they take it(?: \(|\.)/.test(x))
  return say([`${asks.map((a) => { const x = personOf(h, a.who); return `${x ? personName(h, x) : 'One'} ${oddsPct(a.odds)}` }).join(', ')} to accept.`, ...rest].join(' '))
}

// lane v10house (AI play-test #10: a season was 350 to 410 words): who can be asked, and each answer's chances, price a year and exposure, in figures; why one way
// suits one of them and not another, and what an office is good for at length, under Details.
const WANTS = ['coin', 'to rise', 'safety', 'a grudge', 'quiet'], WEAK = ['gambles', 'talks', 'proud', 'a family', 'nervous', '']
const OFFICE_GOOD = ['Raids half as likely.', 'A third less notice.', 'Coin every year.', 'Our people keep their places.', 'A ruler easier to remove.']
export function seasonShort(h: History, c: NetCard, d: number, year: number): string {
  const all = sentences(netSituation(h, d)), who = [...new Set((c.asks ?? []).map((a) => a.who))].map((id) => personOf(h, id)!).filter(Boolean)
  const knows = c.informer || c.peers !== undefined
  const said = all.filter((t) => /^(?:Belief is|(?:One|Two|Three|Four|Five) of our cousins|We have no cousin| ?People still talk|The peers )/.test(t))
  const list = who.map((x) => `${personName(h, x)}, ${OFFICE_WORD[x.role]}${knows ? `: ${[WANTS[x.want], WEAK[x.weak], x.owes !== undefined ? 'owes us' : '', x.paper !== undefined ? 'we have a hold' : '', x.foe !== undefined ? 'speaks against us' : ''].filter(Boolean).join(', ')}` : `, ${ageOf(x, year)}`}`)
  const cooler = all.filter((t) => / was at [<>]?\d+% in \d+, and is at /.test(t)) // lane words10
  return [all[0], ...said, knows ? 'Wants, then weakness:' : 'We only know their names.', `${list.join('. ')}.`, ...cooler].join(' ')
}
export function seasonOptionShort(h: History, c: NetCard, o: NetCard['options'][number], key: number): string {
  const asks = o.asks!, one = asks.length === 1, x = one ? personOf(h, asks[0].who) : null, r = (v: number): string => String(Math.round(Math.min(NET.known, Math.max(0, v))))
  const flow = c.income - c.upkeep + o.yearly, y = Math.round(o.yearly), closer = (v: number): boolean => c.stage < 4 && v >= NET.steps[c.stage]
  return [
    one ? `${oddsPct(asks[0].odds)} to accept.` : `${asks.map((a) => `${personName(h, personOf(h, a.who)!)} ${oddsPct(a.odds)}`).join(', ')} to accept.`,
    x ? OFFICE_GOOD[x.role] : '',
    y === 0 ? '' : y < 0 ? `Costs ${-y} a year${flow < -0.5 ? `, and the purse then loses ${Math.round(-flow)}` : ''}.` : `Brings ${y} a year.`,
    key === K.LeanOn ? 'Colder; refused, an enemy.' : c.rents !== undefined && key === K.BuyOfficial ? 'Far more ours.' : '',
    `Exposure ${r(o.exposure)}${closer(o.exposure) ? ', the hunt closer' : ''}; ${one ? 'refused' : 'all refuse'}, ${r(o.traced)}${closer(o.traced) ? ', the hunt closer' : ''}.`,
    c.lamp !== undefined && key === K.LeanOn ? `Belief −${-LAMP.lean}.` : '',
  ].filter(Boolean).join(' ')
}

export function netBrief(h: History, d: number, notes: readonly string[]): Brief {
  const c = netCardAt(h, d)!, D = h.seat!.decisions, situation = netSituation(h, d), none: Cut = { now: '', more: '', all: '' }
  // (a story at the door is told whole; so is what a removal could bring, whose figures the informer's report bears on)
  const tale = D.kind[d] === DecisionKind.NetDoor
  const season = D.kind[d] === DecisionKind.NetPick && c.asks !== undefined // lane v10house
  const S = tale ? cutOf(situation, situation) : cutOf(situation, season ? seasonShort(h, c, d, D.year[d]) : say(situation))
  const O = notes.map((t, i) => { const a = c.options[i]?.asks, o = D.optStart[d] + i, court = D.orderStart[o] === D.orderStart[o + 1]; if (season && a) return { win: none, price: none, note: cutOf(t, seasonOptionShort(h, c, c.options[i], D.optKey[D.optStart[d] + i])) }; return { win: none, price: none, note: tale ? cutOf(t, figures(t)) : cutOf(t, a && a.length > 1 ? askedShort(h, a, t) : idle(say(t), court)) } })
  return { situation: S, options: O, whole: true, more: S.more !== '' || O.some((o) => o.note.more !== '') }
}
