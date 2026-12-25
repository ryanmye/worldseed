// Throne slice (lane Y2): the realm's rival in words: who, why, what they want, what they have done, and what each answer costs and could win.
// DOM-free: the decision screen, the dashboard, the chip, the chronicle, the reign's summary and the bots read the same lines, all from
// History.seat.rivals (sim/history/seat/rival.ts). A cause or a deed is told only when the record holds it.
import { DecisionKind, RivalAct as A, RivalEnd as E, RivalKind as Kd, RivalStage as St, RivalWhy as W, SeatOptionKey as K } from '../../../contract.ts'
import type { History, SeatRival } from '../../../contract.ts'
import { RIVAL } from '../../../sim/history/seat/rival.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { ORDERS } from '../../../sim/history/orders/params.ts'
import { WALLS } from '../../../sim/history/polity/params.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { warTowns } from './warEnd.ts' // merge v7
import { strangerName } from '../stories.ts'
import { hash } from './heirs.ts'
import { holdReason } from './warReasons.ts' // lane words10
import { costRisk, chanceWords, foeRows, marchRisk, warGravity, warOptionWords, marchWords } from './warWords.ts'
import { FoeRole } from '../../../sim/history/seat/foes.ts'

/** One of several wordings, the same every time for the same rival and `salt`. */
const pick = (x: SeatRival, salt: number, xs: readonly string[]): string => xs[hash(x.start, x.town, salt) % xs.length]
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
type Card = SeatRival['cards'][number]
interface Leader { ruler: number; born: number; female: boolean; heirs: number; kind: number }

/** A leader as they are called: "King Oru", "Oru of Tezu", "Lord Oru"; `full` with the realm; and the pronouns. */
export interface Who { name: string; short: string; full: string; place: string; he: string; him: string; his: string; plural: boolean }

const runs = new WeakMap<SeatRival, { start: number; house: number }>()
function nameRun(x: SeatRival): { start: number; house: number } {
  let r = runs.get(x)
  if (!r) runs.set(x, (r = { start: x.start, house: -1 }))
  return r
}

function whoOf(h: History, x: SeatRival, l: Leader & { town?: number }, year: number): Who {
  const at = townWord(h, l.town ?? x.town, year)
  const r = l.kind === Kd.Realm && l.ruler >= 0 ? h.rulers?.[l.ruler] : undefined
  const p = l.female ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' }
  if (r) {
    const realm = otherWord(h, r.polity, x.us), t = `${r.female ? 'Queen' : 'King'} ${r.name}${r.regnal > 1 ? ` ${ROMAN[r.regnal - 1] ?? r.regnal}` : ''}`
    return { name: r.name, short: t, full: `${t} of ${realm}`, place: realm, ...(r.female ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' }), plural: false }
  }
  if (l.kind === Kd.Realm) { const realm = otherWord(h, x.polity, x.us); return { name: `the lords of ${realm}`, short: `the lords of ${realm}`, full: `the lords of ${realm}`, place: realm, he: 'they', him: 'them', his: 'their', plural: true } }
  const name = strangerName(h, nameRun(x), 31 + l.heirs * 7, l.female)
  if (l.kind === Kd.Lord) { const t = `${l.female ? 'Lady' : 'Lord'} ${name}`; return { name, short: t, full: `${t} of ${at}`, place: at, ...p, plural: false } }
  return { name, short: name, full: `${name} of ${at}`, place: at, ...p, plural: false }
}
/** The leader at `year`, by the log (each heir who took the quarrel up). */
function leaderAt(h: History, x: SeatRival, year: number): Leader {
  let kind: number = x.kind
  for (const l of x.log) if (l.year > year && (l.act === A.Crowned || l.act === A.Broke)) { kind = l.act === A.Crowned ? Kd.Town : Kd.Lord; break }
  // (counted back from the leader of now)
  const later = x.log.filter((l) => l.year > year && (l.act === A.Heir || l.act === A.Crowned)).length
  if (later === 0) return { ruler: x.ruler, born: x.born, female: x.female, heirs: x.heirs, kind }
  const c = [...x.cards].reverse().find((y) => y.year <= year)
  const heirs = x.heirs - later
  const n = x.log.filter((l) => l.year <= year && l.act === A.Heir && l.n >= 0).pop()?.n ?? c?.ruler ?? -1
  const r = n >= 0 ? h.rulers?.[n] : undefined
  // (a leader without a reign: the log's own word, else that of the leader's first card; merge v6)
  const heir = x.log.filter((l) => l.year <= year && l.act === A.Heir).pop(), female = heir && heir.n < 0 ? heir.n === -2 : c?.female ?? x.female
  return { ruler: n, born: r?.born ?? c?.born ?? x.born, female: r?.female ?? female, heirs, kind }
}
export const rivalWho = (h: History, x: SeatRival, year: number): Who => whoOf(h, x, leaderAt(h, x, year), year)

/** lane v8d (AI play-test #9: "At war with King Lumofo", whose death the scene had just shown): the rival as they stand at the end of `year`: whoever reigns after a ruler who died in it. */
function rivalLiving(h: History, x: SeatRival, year: number): Who {
  const l = leaderAt(h, x, year), r = l.kind === Kd.Realm && l.ruler >= 0 ? h.rulers?.[l.ruler] : undefined
  let n = r && r.ended >= 0 && r.ended <= year ? h.rulers!.findIndex((z) => z.polity === r.polity && z.acceded <= year && (z.ended < 0 || z.ended > year)) : -1
  if (n < 0 && r && r.ended >= 0 && r.ended <= year) for (let i = 0; i < h.rulers!.length; i++) if (h.rulers![i].polity === r.polity && h.rulers![i].acceded <= year && h.rulers![i].acceded >= r.ended && (n < 0 || h.rulers![i].acceded >= h.rulers![n].acceded)) n = i // lane words10: (the last to reign, of a realm that ended with them)
  return n >= 0 ? whoOf(h, x, { ...l, ruler: n, born: h.rulers![n].born, female: h.rulers![n].female }, year) : whoOf(h, x, l, year)
}

/** The Rival card decision d is: its run and record (null: not one). */
export function rivalAt(h: History, d: number): { x: SeatRival; c: Card; i: number } | null {
  const S = h.seat
  if (!S?.rivals || d < 0 || d >= S.decisions.count || S.decisions.kind[d] !== DecisionKind.Rival) return null
  const i = (S.decisions.info?.[d] ?? 0) >> 3, x = S.rivals[i], c = x?.cards.find((y) => y.d === d)
  return x && c ? { x, c, i } : null
}

/** The quarrel's cause as a sentence. */
function whyWords(h: History, x: SeatRival, w: Who, year: number): string {
  const at = x.whyAt >= 0 && x.why !== W.Faith ? townWord(h, x.whyAt, year) : '', y = x.whyYear, want = x.want >= 0 ? townWord(h, x.want, year) : ''
  switch (x.why) {
    case W.WeTook: return `${at} belonged to ${w.place} until we took it in ${y}.`
    case W.TheyBroke: return `${w.place} was ours until it broke away in ${y}, and ${w.he} ${w.plural ? 'mean' : 'means'} to see that we never come to take it back.`
    case W.WeBroke: return `We were a province of ${w.place} until ${y}, and ${w.he} still ${w.plural ? 'count' : 'counts'} us among ${w.his} own.`
    case W.TheyTook: return `${w.place} took ${at} from us in ${y}, and has had its eye on the next town ever since.`
    case W.OldWar: return `Our last war with ${w.place} ended in ${y} and settled nothing.`
    case W.Oath: return `In ${y} we broke our word to ${w.place}. ${cap(w.he)} ${w.plural ? 'have' : 'has'} not forgiven it.`
    case W.Kin: return `${cap(w.he)} ${w.plural ? 'are' : 'is'} of our own house, and ${w.plural ? 'think' : 'thinks'} our crown would sit better on ${w.his} head.`
    case W.Refused: return `In ${y} we would not marry into ${w.his} house, and it was taken as it was meant.`
    case W.Faith: { const f = h.faiths?.[x.whyAt]?.name; return `${w.place} follows ${f ?? 'another faith'} and we do not; ${w.his} priests call our border towns lost souls.` }
    case W.Free: return `${w.place} has never bowed to a crown, ours least of all.`
    case W.RoseFree: return `${w.place} rose against us in ${y} and has ruled itself ever since.`
    case W.Marched: return `We marched on ${w.place} in ${y}, and its people threw us back from the walls. They still tell it.`
    case W.Taken: return `We took ${w.place} by force in ${y}, and its old families have long memories.`
    case W.Foreign: return `${w.place} is not a town of our people, and ${w.he} never lets us forget it.`
    case W.Restive: return `${w.place} is sick of our taxes and our judges, and ${w.he} says aloud what the market whispers.`
  }
  return want ? `${want} stands where our border and ${w.his} meet, and both of us call it ours.` : `Our border and ${w.his} meet, and neither of us likes where.`
}

const OURS: ReadonlySet<number> = new Set([A.Paid, A.Refused, A.Reprisal, A.ReprisalFailed, A.MatchSought])
/** The year a deed is told by: our own answers by the year of their card (they are carried out the year after). */
export const deedYear = (l: SeatRival['log'][number]): number => (OURS.has(l.act) ? l.year - 1 : l.year)

/** What came of the last quarrel with the same realm or town, when that is the better reason ('' none: the cause itself is told). */
function before(h: History, x: SeatRival, w: Who, year: number): string {
  const old = (h.seat?.rivals ?? []).filter((r) => r !== x && r.us === x.us && r.end >= 0 && r.end <= x.start && (x.polity >= 0 ? r.polity === x.polity : r.town === x.town)).pop()
  if (!old) return ''
  const o = rivalWho(h, old, old.end), n = x.start - old.end, ago = n === 1 ? 'a year' : `${n} years`
  switch (old.outcome) {
    case E.Held: return `${cap(o.short)} came for ${old.want >= 0 ? townWord(h, old.want, year) : 'a town'} in ${old.log.filter((l) => l.act === A.War).pop()?.year ?? old.end} and went home without it. ${cap(w.place)} has not forgotten, and neither has ${old.want >= 0 ? townWord(h, old.want, year) : 'the town'}.`
    case E.Beaten: return `We beat ${o.short} in ${old.end}, and ${w.place} has had ${ago} to think about it.`
    case E.Given: { const t = old.cards[old.cards.length - 1]; return t && t.want >= 0 ? `We gave ${w.place} ${townWord(h, t.want, year)} in ${t.year} to be left in peace. It bought us ${ago}.` : '' }
    case E.Bought: return `${cap(o.short)} was paid to be quiet and died quiet, in ${old.end}. ${cap(w.short)} was not paid anything.`
    case E.Outlived: return `The old quarrel with ${o.short} was let drop in ${old.end}. ${cap(w.short)} has picked it up again.`
    case E.Wed: return `The wedding that ended the last quarrel, in ${old.end}, is ${ago} old, and nobody at ${w.place} remembers the bride.`
  }
  return ''
}

/** One thing that happened, as the news of its year tells it ('' nothing worth a line of its own). `soft`: without the names already said on the card. */
export function rivalDeed(h: History, x: SeatRival, l: SeatRival['log'][number], soft = false): string {
  const w = rivalWho(h, x, l.year), n = soft ? cap(w.he) : cap(w.full), at = l.town >= 0 ? townWord(h, l.town, l.year) : ''
  const his = soft ? cap(w.his) : `${cap(w.short)}’s`
  // (the same deed a second time in other words)
  const turn = (xs: readonly string[]): string => xs[(hash(x.start, x.town, 1) + x.log.filter((k) => k.act === l.act && k.year < l.year).length) % xs.length]
  switch (l.act) {
    case A.Demand: return at ? `${n} asked for ${at}` : `${n} asked for tribute`
    case A.PayAgain: return `${n} ${w.plural ? 'have' : 'has'} spent what we paid, and ${w.plural ? 'ask' : 'asks'} again`
    case A.Raid: return `${his} riders ${turn([`burned the barns of ${at} and drove off its herds`, `were through the gates of ${at} before the bell rang, and out again with the tax money`, `emptied the granaries of ${at} in a night, and burned what they could not carry`])}`
    case A.RaidFailed: return `${his} riders ${turn([`came for ${at} by night and were beaten off`, `rode for ${at}, lost their way in the dark and then lost the fight`, `rode at ${at} and found the gates shut and the townsmen awake`])}`
    case A.Stir: return `${his} men ${turn([`went from door to door in ${at}, asking what our crown had ever done for it`, `bought every drinker in ${at} a cup, and talked about our taxes until morning`, `paid a preacher in ${at} to pray for better rulers, loudly`])}`
    case A.Ally: return `${n} made a friend of ${otherWord(h, l.n, x.us)}, which likes us no better`
    case A.Muster: return x.kind === Kd.Realm ? `${n} gathered an army` : `${n} called on ${at} to rise`
    case A.War: return `${n} came over the border with an army`
    case A.BackDown: if (l.n === 1) return `${n} counted the fires at ${at || 'our border'}, counted ${w.plural ? 'their' : w.his} own, and sent the army home`
      return `${n} looked at our border, thought better of it, and sent the levies home`
    case A.RoseFailed: return `${n} called on ${at} to rise, and ${at} stayed in its beds`
    case A.Heir: return `${n} took up the old quarrel along with the ${x.kind === Kd.Realm ? 'crown' : 'keys of the town'}`
    case A.OurWar: return `we took the war to ${w.place}`
    case A.Peace: return `the war with ${w.place} ended with nothing settled`
    case A.Paid: return `we paid ${soft ? w.him : w.full} ${revenue(l.n / 100)} to keep the peace`
    case A.Refused: return `we told ${soft ? w.him : w.full} no`
    case A.Reprisal: return `our riders burned ${at}`
    case A.ReprisalFailed: return `our riders were beaten off at ${at}`
    case A.MatchSought: return `we offered ${soft ? w.him : w.full} a marriage`
    case A.Crowned: return `${n} put on a crown: ${w.place} is a realm now`
    case A.Friend: return `${otherWord(h, l.n, x.us)} gave us its word against ${soft ? w.him : w.short}`
    case A.NoFriend: return `${otherWord(h, l.n, x.us)} wished us luck, and nothing more`
    case A.Held: return `${n} went home from ${at} without it`
    case A.Broke: return `${at} shut its gates on our officers and followed ${soft ? w.him : w.short}`
  }
  return ''
}
/** The deeds that are news by themselves: not those a card or a war's own line tells. */
const NEWS: ReadonlySet<number> = new Set([A.Raid, A.RaidFailed, A.Stir, A.Ally, A.BackDown, A.RoseFailed, A.Heir, A.Crowned, A.Broke])

/** The rival's doings in (from, to] as the realm's news. */
export function rivalNews(h: History, p: number, from: number, to: number): { year: number; text: string; loss: boolean }[] {
  const out: { year: number; text: string; loss: boolean }[] = []
  for (const x of h.seat?.rivals ?? []) {
    if (x.us !== p) continue
    for (const l of x.log) if (l.year > from && l.year <= to && NEWS.has(l.act)) out.push({ year: l.year, text: `${l.year}: ${rivalDeed(h, x, l)}.`, loss: l.act === A.Raid || l.act === A.Broke })
  }
  return out
}

/** Merge v7 (AI play-test: "got what he came for" of a rival two years dead and a town that held): the war took other towns than the one asked for ('' it took that one, or none was asked for). */
function wonOther(h: History, x: SeatRival, w: Who, want: string): string {
  const x0 = x.log.filter((l) => l.act === A.War || l.act === A.OurWar).pop()
  if (!h.seat!.binds || x.want < 0 || !x0) return ''
  const t = warTowns(h, x.us, x0.n)
  if (t.lost.includes(x.want)) return ''
  const n = t.lost.length, old = rivalWho(h, x, x0.year), R = h.rulers?.[leaderAt(h, x, x0.year).ruler], dead = R !== undefined && R.ended >= 0 && R.ended <= x.end
  const lost = n === 0 ? '' : n <= 2 ? t.lost.map((i) => townWord(h, i, x.end)).join(' and ') : `${n} towns`
  return `${dead ? `The war outlived ${old.full}, who began it` : `${cap(w.full)} never had ${want}`}.${dead ? ` ${want} held` : ' It held'}${lost ? `; ${lost} did not, and we are the smaller for it` : ', but the war is lost'}.`
}

/** How the rivalry ended, whole. */
export function rivalEnding(h: History, x: SeatRival): string {
  // lane words10 (AI play-test #11: "King Pore V of Chomi is beaten", a year after the war with King Pore VI): who reigned at the end of it
  const w = (x.outcome === E.Beaten || x.outcome === E.Won || x.outcome === E.Gone) && x.kind === Kd.Realm ? rivalLiving(h, x, x.end) : rivalWho(h, x, x.end), last = x.log[x.log.length - 1], want = x.want >= 0 ? townWord(h, x.want, x.end) : ''
  const n = x.end - x.start, span = n >= 2 ? `${n} years of it` : 'It was short'
  switch (x.outcome) {
    case E.Beaten: return x.kind === Kd.Town ? `${w.place} is ours, and ${w.full} rules nothing now. That quarrel is over.` : `${cap(w.full)} is beaten. ${span}, and ${w.he} will not trouble us again.`
    case E.Held: { const f = x.log.find((l) => l.act === A.Held)?.n ?? -1; return `${want} held. ${cap(w.full)} came for it with an army and went home without it, and now ${w.his} own lords are asking what it was for.${x.ransom >= 0.125 ? ` ${cap(w.he)} paid us ${revenue(x.ransom)} for the captives.` : ''} Here the towns are quieter${x.gain >= 3 ? `, and your lords stand up when you come in (Authority +${x.gain})` : ''}.${f >= 0 ? ` ${cap(otherWord(h, f, x.us))}, which had stopped answering our letters, has sent a very civil one.` : ''} It will be years before anyone tries us again.` }
    case E.Bought: return `${cap(w.full)} took our coin and died with the peace still kept. Whoever comes after ${w.him} has no quarrel with us.`
    case E.Wed: return `Our house and ${w.full}’s are joined by marriage. The quarrel ended at the wedding table; their children will have a claim here, as ours will there.`
    case E.Outlived: return `${cap(w.full)} is gone, and the heir has let the old quarrel drop. We outlived ${w.him}.`
    case E.Won: return x.kind === Kd.Realm ? (last?.act === A.War || last?.act === A.OurWar ? wonOther(h, x, w, want) || `${cap(w.full)} got what ${w.he} came for${want ? `: the war is over, and we are the smaller for it` : ''}.` : `${cap(w.full)} has us under ${w.his} hand. ${cap(w.he)} got what ${w.he} wanted.`) : `${want || 'The town'} opened its gates to ${w.full} and shut them on us.`
    case E.Gone: return `${cap(w.full)} will not trouble us again: ${x.kind === Kd.Realm ? `${w.place} no longer stands at our border` : `${w.place} answers to someone else now`}. It was none of our doing.`
    case E.Friends: return `${cap(w.full)} and we have sworn an alliance. Stranger things have ended quarrels.`
    case E.Given: return `We gave ${w.full} the town ${w.he} asked for. ${cap(w.he)} has kept the peace, as ${w.he} promised; our lords count it a poor bargain.`
    case E.Broken: return `${cap(w.full)} has gone quiet, and ${w.place} with ${w.him}.`
  }
  return ''
}
/** The rivalries ended in (from, to], with the last card each had (-1 none). */
export function rivalEndings(h: History, from: number, to: number, p = -1): { d: number; year: number; text: string }[] {
  return (h.seat?.rivals ?? []).filter((x) => x.end > from && x.end <= to && x.outcome !== E.Swept && (p < 0 || x.us === p)).map((x) => ({ d: x.cards[x.cards.length - 1]?.d ?? -1, year: x.end, text: rivalEnding(h, x) }))
}

/** The rival at `year` (null: none). */
export const rivalNow = (h: History, year: number): SeatRival | null => (h.seat?.rivals ?? []).find((x) => x.start <= year && (x.end < 0 || x.end > year)) ?? null
/** What it wants, in a few words. */
export const wantWords = (h: History, x: SeatRival, year: number): string => (x.want < 0 ? 'wants tribute' : x.kind === Kd.Lord ? `wants ${townWord(h, x.want, year)} free of us` : `wants ${townWord(h, x.want, year)}`)
/** How it stands between us now: the last deed told, or that it is quiet. */
function lastWord(h: History, x: SeatRival, year: number): string {
  const l = x.log.filter((y) => y.year <= year && y.act !== A.Demand).pop()
  if (!l) return ''
  if (l.act === A.Muster) return `${x.kind === Kd.Realm ? 'gathering an army' : 'calling the town to rise'} since ${l.year}`
  if (l.act === A.Paid) return `paid in ${deedYear(l)}, and quiet`
  if (l.act === A.War || l.act === A.OurWar) return `at war with us since ${l.year}`
  return `${rivalDeed(h, x, l, true).replace(/^./, (c) => c.toLowerCase())} in ${deedYear(l)}`
}
/** "Your rival: King Oru of Vosk, who wants Tezu. His riders burned Rilko in 748." ('' none): on every card, the dashboard and the chip. */
export function rivalLine(h: History, year: number): string {
  const x = rivalNow(h, year)
  if (!x) return ''
  const w = rivalLiving(h, x, year), last = lastWord(h, x, year)
  return `Your rival: ${w.full}, who ${w.plural ? wantWords(h, x, year).replace(/^wants/, 'want') : wantWords(h, x, year)}${last ? `; ${last}` : ''}.`
}
/** "Rival: King Oru wants Tezu" for the chip. */
export function rivalShort(h: History, year: number): string {
  const x = rivalNow(h, year)
  if (!x) return ''
  const w = rivalLiving(h, x, year), l = x.log.filter((y) => y.year <= year).pop()
  if (l?.act === A.War || l?.act === A.OurWar) return `At war with ${w.short}`
  if (l?.act === A.Muster) return x.kind === Kd.Realm ? `${w.short} gathers an army` : `${w.short} calls ${townWord(h, x.want, year)} to rise`
  return `${w.short} ${w.plural ? wantWords(h, x, year).replace(/^wants/, 'want') : wantWords(h, x, year)}`
}

/** War is declared on us by the rival: what it came for, what we last answered, and where its war ends (seat/rival.ts RIVAL.towns, rivalSpares) ('' another's war). */
export function rivalWarWords(h: History, q: number, year: number): string {
  const x = rivalNow(h, year)
  if (!x || x.kind !== Kd.Realm || x.polity !== q || !x.log.some((l) => l.act === A.War && l.year === year) || !x.log.some((l) => l.act === A.Muster && l.year < year && l.year >= year - 3)) return '' // (one that comes as another's ally comes for no town)
  // (merge v6, AI play-test #6: a refusal is told of the ruler who was refused, not of the heir who came)
  const w = rivalWho(h, x, year), no = x.log.filter((l) => l.act === A.Refused && l.year < year).pop(), then = no ? leaderAt(h, x, no.year) : null, want = x.want >= 0 ? townWord(h, x.want, year) : ''
  return want ? `${cap(w.short)} has come for ${want}${no ? `, which you would not give ${then && then.heirs !== leaderAt(h, x, year).heirs ? rivalWho(h, x, no.year).short : w.him} in ${deedYear(no)}` : ''}. If ${w.he} ${w.plural ? 'take' : 'takes'} it, or any two towns of ours, ${w.he} will go home content; our capital is not what ${w.he} came for. If ${want} holds for two summers, ${w.he} will go home without it. ${x.hold >= 0 ? `The captains give ${want} ${chanceWords(x.hold)}.` : ''}` : `${cap(w.short)} has come for tribute, and will go home when we pay it.`
}

// --- The card ----------------------------------------------------------------------------------------------------------------

const NUM = ['', 'a', 'two', 'three', 'four', 'five', 'six']
/** "a year’s revenue", "a year and a quarter’s revenue", "two and a half years’ revenue": to the quarter, as the badge says it. */
export function revenue(y: number): string {
  const q = Math.max(1, Math.round(y * 4)), n = q >> 2, part = ['', 'a quarter', 'a half', 'three quarters'][q & 3]
  if (n === 0) return `${part === 'a half' ? 'half a' : `${part} of a`} year’s revenue`
  if (n === 1) return part ? `a year and ${part}${part.endsWith('s') ? '’' : '’s'} revenue` : 'a year’s revenue'
  return `${NUM[n] ?? n}${part ? ` and ${part}` : ''} years’ revenue`
}

export function rivalTitle(h: History, d: number): string | null {
  const at = rivalAt(h, d)
  if (!at) return null
  const { x, c } = at, w = whoOf(h, x, c, c.year), want = c.want >= 0 ? townWord(h, c.want, c.year) : ''
  switch (c.stage) {
    case St.Eve: return `${cap(w.short)} is still at the border`
    case St.Muster: return c.kind === Kd.Realm ? `${cap(w.full)} gathers an army` : c.kind === Kd.Town ? `${cap(w.full)} calls on ${want} to rise` : `Spears in ${w.place}: ${w.short}`
    case St.Heir: return c.kind === Kd.Realm ? `A new ruler in ${w.place}: ${w.short}` : `${cap(w.short)} takes over in ${w.place}`
    case St.Again: return want ? `${cap(w.full)} asks again for ${want}` : `${cap(w.full)} asks again`
  }
  return c.kind === Kd.Lord ? `${cap(w.short)} wants ${want} free of us` : want ? `${cap(w.full)} wants ${want}` : `${cap(w.full)} wants tribute`
}

/** What has passed between us, the latest first told last: at most `n` deeds before the card's year. */
function memory(h: History, x: SeatRival, year: number, n: number): string {
  const told = x.log.filter((l) => l.year < year && l.act !== A.Demand && l.act !== A.PayAgain && l.act !== A.Heir).slice(-n)
  // (an earlier ruler's deeds are told by that ruler's name)
  const now = leaderAt(h, x, year)
  // (the same thing done again is one sentence: "In 704, and again in 710, ...")
  const say = told.length === 2 && told[0].act === told[1].act && told[0].town === told[1].town && leaderAt(h, x, told[0].year).heirs === leaderAt(h, x, told[1].year).heirs ? told.slice(1) : told
  return say.map((l) => {
    const then = leaderAt(h, x, l.year), same = then.heirs === now.heirs && then.kind === now.kind
    const t = same ? rivalDeed(h, x, l, true).replace(/^(He|She|His|Her|They|Their) /, (m) => m.toLowerCase()) : rivalDeed(h, x, l).replaceAll(rivalWho(h, x, l.year).full, rivalWho(h, x, l.year).short)
    return say.length < told.length ? `In ${deedYear(told[0])}, and again in ${deedYear(l)}, ${t}.` : `In ${deedYear(l)} ${t}.`
  }).join(' ')
}

export function rivalSituation(h: History, d: number): string | null {
  const at = rivalAt(h, d)
  if (!at) return null
  const { x, c } = at, y = c.year, w = whoOf(h, x, c, y), want = c.want >= 0 ? townWord(h, c.want, y) : ''
  const age = y - c.born
  if (c.stage === St.Demand) {
    const who = c.kind === Kd.Realm ? `${cap(w.full)}${w.plural ? '' : `, ${age},`} ${w.plural ? 'rule' : 'rules'} the land next to ours, with an army ${armyWords(x.strength)}.` : c.kind === Kd.Town ? `${cap(w.full)}, ${age}, speaks for a free town on our border. Its walls and people are ${strengthOf(x.strength)}.` : `${cap(w.full)}, ${age}, holds the town for us, and would rather hold it for no one.`
    const ask = c.kind === Kd.Realm ? (want ? `${pick(x, 5, [`Now ${w.his} envoys have come, politely, to ask for ${want}.`, `Now there is a letter, with a very large seal: ${w.he} ${w.plural ? 'want' : 'wants'} ${want}.`, `${cap(w.his)} envoys brought a horse, a cheese and a map. On the map ${want} is already ${w.his}.`])}` : `Now ${w.his} envoys have come to ask what we will pay to be left alone.`) : c.kind === Kd.Town ? `Now ${w.he} ${w.plural ? 'ask' : 'asks'} us to let ${want} go and join its neighbours.` : `Now ${w.he} ${w.plural ? 'ask' : 'asks'} us to take our officers out of ${want}.`
    const ends = [`Whatever you answer, you will hear from ${w.him} again.`, `The court has stopped talking, and is looking at you.`]
    const last = pick(x, 3, ask.includes('envoys') ? [...ends, `They are lodged in the good rooms, and have been told nothing yet.`, `They would like an answer before the roads get bad.`] : ends)
    return `${who} ${before(h, x, w, y) || whyWords(h, x, w, y)} ${ask} ${last}`
  }
  const past = memory(h, x, y, 2)
  if (c.stage === St.Eve) {
    const done = lastPrep(h, x, c)
    return `${cap(w.short)}’s army is still there. ${done} There is time for one thing more before it moves. The captains now give it ${chanceWords(c.chance)} that ${w.he} ${w.plural ? 'march' : 'marches'}${c.hold.length ? `, and if ${w.he} ${w.plural ? 'do' : 'does'}, ${chanceWords(c.hold[0]).replace('about ', '')} that ${want} holds` : ''}.${holdWords(h, d, c, want)}`
  }
  if (c.stage === St.Muster) {
    const n = chanceWords(c.chance)
    const lead = c.kind === Kd.Realm ? `${pick(x, c.year, [`The roads to our border are full of ${w.place}’s spears, and they are not there to trade.`, `Merchants home from ${w.place} say there is not a cart, a mule or a cook to be hired there: the army has them all.`, `At night you can count the fires across the border from the walls of ${want || 'our last town'}. Last week there were six.`])} ${want ? `${cap(w.short)} still wants ${want}.` : ''}` : c.kind === Kd.Town ? `Riders from ${w.place} read ${w.short}’s letter aloud in the market of ${want}: throw out the tax men, and we will come.` : `${cap(w.short)} is counting spears in the yard, and no one in ${want} asks what for.`
    return `${lead} ${past} Our captains give it ${n} that ${c.kind === Kd.Realm ? `${w.he} ${w.plural ? 'march' : 'marches'} within two years` : `${want} rises within two years`}, if we do nothing.${c.hold.length ? ` If ${w.he} ${w.plural ? 'come' : 'comes'}, ${want} as it stands has ${chanceWords(c.hold[0])} of holding for two summers, and then ${w.he} must go home without it.${holdWords(h, d, c, want)}` : ''}`.replace(/\s+/g, ' ')
  }
  if (c.stage === St.Heir) return `${cap(w.short)}${w.plural ? '' : `, ${age},`} has the ${c.kind === Kd.Realm ? 'crown' : 'keys'} of ${w.place} now, and the quarrel with us came with ${c.kind === Kd.Realm ? 'it' : 'them'}. ${past} But a new ruler has other worries, and may be glad to be rid of an old one. It will never be cheaper to end this.`.replace(/\s+/g, ' ')
  const paid = x.log.some((l) => l.act === A.Paid && l.year < y)
  return `${cap(w.short)}’s envoys are back, with less courtesy${paid ? ` and a longer bill` : ''}. ${past} ${want ? `${cap(w.he)} still ${w.plural ? 'want' : 'wants'} ${want}` : `${cap(w.he)} still ${w.plural ? 'want' : 'wants'} our coin`}${x.log.some((l) => l.year < y && l.act === A.Refused && leaderAt(h, x, l.year).heirs === leaderAt(h, x, y).heirs) ? `, and our no has only made ${w.him} angrier` : ''}.`.replace(/\s+/g, ' ')
}
/** lane words10: why the town holds, or does not, in a sentence of its own (' For Lomol: ...' or ''). */
const holdWords = (h: History, d: number, c: Card, want: string): string => { const t = c.hold.length ? holdReason(h, d, c.hold[0] >= 0.5) : ''; const u = t.replace('. Against us:', '; against it:').replace('. For us:', '; for it:'); return u && ` ${u.replace('For us:', `For ${want}:`).replace('Against us:', `Against ${want}:`)}` }
/** Its army beside ours. */
const armyWords = (r: number): string => (r < 0.15 ? 'a fraction of ours' : r < 0.42 ? 'a third the size of ours' : r < 0.6 ? 'half the size of ours' : r < 0.85 ? 'smaller than ours' : r < 1.2 ? 'as strong as ours' : `${r.toFixed(1)} times the strength of ours`)
const strengthOf = (r: number): string => (r >= 5 ? 'far more than our levies could carry' : r >= 1.4 ? 'more than our levies could carry' : r >= 0.8 ? 'about a match for our levies' : 'less than our levies could carry')

/** What came of the first thing we did about its army, for the second card. */
function lastPrep(h: History, x: SeatRival, c: Card): string {
  const p = x.cards.filter((y) => y.stage === St.Muster && y.year < c.year).pop(), want = c.want >= 0 ? townWord(h, c.want, c.year) : 'the town'
  if (p?.key === K.Fortify) return `At ${want} the ditch is dug, the palisade is up and the garrison is complaining about the food.`
  if (p?.key === K.Levy) return `Our levies have come in, with their own boots and somebody else’s spears.`
  const l = x.log.find((y) => y.year > (p?.year ?? 0) && y.year <= c.year && (y.act === A.Friend || y.act === A.NoFriend))
  return l ? `${cap(rivalDeed(h, x, l, true))}.` : ''
}

/** The town has the people for walls of stone (ORDERS.fortifyPop of WALLS.pop), at the last snapshot. */
function big(h: History, id: number, year: number): boolean {
  const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval)))
  return id >= 0 && h.population[q * S + id] >= ORDERS.fortifyPop * WALLS.pop
}

/**
 * lane v8b (AI play-test #8: "the wall I built twice is gone"): the years this court had a ditch dug round the town against a rival before decision d.
 * The ditch and its garrison last as long as the quarrel they were made for (seat/rival.ts `works`); only walls of stone stay, and then none are offered.
 */
export function worksBefore(h: History, d: number, town: number): number[] {
  const D = h.seat!.decisions, out: number[] = []
  if (town < 0) return out
  for (let e = 0; e < d; e++) {
    if (D.kind[e] !== DecisionKind.Rival || D.polity[e] !== D.polity[d] || D.chosen[e] < 0) continue
    const o = D.optStart[e] + D.chosen[e]
    if (D.optKey[o] === K.Fortify && rivalAt(h, e)?.c.want === town) out.push(D.year[e] + 1)
  }
  return out
}

export interface RivalOption { label: string; note: string; risk: string; badge: string; tag: string; tint: 'war' | 'diplomacy' | 'court' | 'coin' | 'works' }

/** Option `option` of Rival card d: its button, what it costs and could win, its risk (null: not a Rival card). */
export function rivalOption(h: History, d: number, option: number): RivalOption | null {
  const at = rivalAt(h, d)
  if (!at) return null
  const D = h.seat!.decisions, { x, c } = at, y = c.year, w = whoOf(h, x, c, y), want = c.want >= 0 ? townWord(h, c.want, y) : ''
  const o = D.optStart[d] + option, key = D.optKey[o], muster = c.stage === St.Muster || c.stage === St.Eve, heir = c.stage === St.Heir, realm = c.kind === Kd.Realm
  const cut = (f: number) => chanceWords(c.chance * f)
  // (what a thing made ready does: the town's odds if the army comes, and how likely it still is to come)
  const odds = (i: number, f: number) => (c.hold.length > i && c.hold[i] >= 0 ? ` If ${w.he} ${w.plural ? 'come' : 'comes'}, ${want} holds with ${chanceWords(c.hold[i])}${chanceWords(c.hold[i]) === chanceWords(c.hold[0]) ? ', as it does today' : `, not ${chanceWords(c.hold[0]).replace('about ', '')}`}${muster ? `; and ${w.he} ${w.plural ? 'are' : 'is'} less likely to come (${cut(f)})` : ''}.` : '')
  const act = realm ? `${w.he} ${w.plural ? 'march' : 'marches'}` : `${want} rises`
  switch (key) {
    case K.YieldTown: return { label: realm ? `Give up ${want}` : `Let ${want} go`, note: `The quarrel ends today. ${want} is lost to us${realm ? `, and ${w.place} is the stronger for it` : ''}; our own lords will call it weakness (Authority −${Math.round((RIVAL.yieldDefer / SEAT.deferFull) * 100)}).`, risk: 'some', badge: '−1 town', tag: 'Diplomacy', tint: 'court' }
    case K.PayRival: return { label: heir ? `Send ${w.short} a crowning gift` : `Buy ${w.short} off`, note: `${cap(revenue(c.price))}, and ${w.he} ${w.plural ? 'let' : 'lets'} us be for some ${RIVAL.quiet} years. If ${w.he} ${w.plural ? 'die' : 'dies'} content the quarrel may die too; if not, ${w.he} will ask for more. The coin makes ${w.him} richer.`, risk: 'low', badge: `−${+c.price.toFixed(2)} yr revenue`, tag: 'Coin', tint: 'coin' }
    case K.OfferMatch: return { label: `Offer ${w.short} a marriage`, note: `A dowry of ${revenue(c.price * (heir ? 1 : RIVAL.dowry))}, paid whether or not ${w.he} ${w.plural ? 'agree' : 'agrees'}: ${chanceWords(c.match)}. If the houses marry, the quarrel is over; and one day their heirs may claim our throne, or ours theirs.`, risk: 'some', badge: 'Dowry', tag: 'Diplomacy', tint: 'diplomacy' }
    case K.Refuse: return { label: `Refuse ${w.him}`, note: `It costs nothing today. ${cap(w.he)} will remember it: expect raids${realm ? ', and one day an army' : `, and trouble in ${want}`}.`, risk: 'some', badge: 'Free today', tag: 'Court', tint: 'court' }
    case K.Reprisal: { const t = D.orderTarget[D.orderStart[o]]; return { label: `Burn ${townWord(h, t, y)}`, note: `Our riders cross by night and take what they can carry: a fifth of the town’s wealth, if they get in. The captains give it ${chanceWords(c.chance)}. It shows ${w.him} we can bite, and ${w.he} will be the angrier for it.`, risk: 'high', badge: 'Raid', tag: 'War', tint: 'war' } }
    case K.Fortify: { const old = worksBefore(h, d, c.want); return { label: `${muster ? 'W' : `Refuse ${w.him}, and w`}all ${want}${old.length ? ' again' : ''}`, note: `Half a year’s revenue: ${old.length ? `the ditch of ${old.length > 2 ? old[old.length - 1] : old.join(' and ')} has fallen in, and its garrison went home when that quarrel ended. A new one` : 'a ditch, a palisade and a garrison'} by autumn${big(h, c.want, y) ? ', and stone in two years, which stays' : ''}.${odds(1, RIVAL.walls)}`, risk: 'low', badge: '−½ yr revenue', tag: 'Works', tint: 'works' } }
    case K.Crush: return { label: `Send a garrison to ${want}`, note: `Soldiers in the market, and walls to follow. ${muster ? `${want} rises with ${cut(RIVAL.garrison)}, not ${chanceWords(c.chance).replace('about ', '')}.` : `${cap(w.he)} will find it harder to raise the town.`} No one there will thank us.`, risk: 'low', badge: 'Garrison', tag: 'Works', tint: 'works' }
    case K.Levy: return { label: 'Call up the levies', note: `Every town sends men and money, and complains of both.${odds(2, RIVAL.levies)}`, risk: 'some', badge: 'Unrest', tag: 'War', tint: 'war' }
    case K.SeekAlly: { const q = D.orderTarget[D.orderStart[o]], f = otherWord(h, q, x.us); return { label: `Seek an ally: ${f}`, note: `${cap(f)} has its own reasons to fear ${w.place}, and will say yes with ${chanceWords(c.hold[4] ?? 0)}. An army on two fronts is half an army.${odds(3, RIVAL.ally).replace(' If ', ' With its word, if ')}`, risk: 'some', badge: 'Ally', tag: 'Diplomacy', tint: 'diplomacy' } }
    case K.Strike: { const g = warGravity(foeRows(h, d)); return { label: heir ? `Strike while the throne is new` : `Strike first`, note: `War today, on our terms. Win, and ${w.short} is finished as a rival, with towns to show for it. ${warOptionWords(h, d)}`, risk: costRisk(foeRows(h, d)) ? costRisk(foeRows(h, d)) : g === 'grave' ? 'grave' : g === 'light' ? 'some' : 'high', badge: 'War', tag: 'War', tint: 'war' } }
    case K.MarchOn: { const t = foeRows(h, d).find((f) => f.role === FoeRole.Town); return { label: `March on ${w.place}`, note: marchWords(h, d).replace('if the town falls it is ours, and no realm stands behind it', `if ${w.place} falls it is ours and ${w.short} is finished`), risk: t ? marchRisk(t.join) : 'high', badge: 'March', tag: 'War', tint: 'war' } }
    case K.Placate: return { label: `Send gold to ${want}`, note: `Half a year’s revenue for the lords and the towns that grumble. ${want} is calmer for a while (${cut(RIVAL.garrison)} that it rises), and it learns that grumbling pays.`, risk: 'low', badge: '−½ yr revenue', tag: 'Coin', tint: 'coin' }
    case K.Endure: return muster ? { label: c.stage === St.Eve ? 'Trust to what is done' : 'Stand and wait', note: c.stage === St.Eve ? `What is done is done. ${cap(chanceWords(c.chance))} that ${act}; ${chanceWords(c.hold[0] ?? 0)} that ${want} holds if ${w.he} ${w.plural ? 'do' : 'does'}.` : `We do nothing, and find out. ${cap(chanceWords(c.chance))} that ${act}.`, risk: c.chance * (1 - (c.hold[0] ?? 0)) >= 0.45 ? 'high' : 'some', badge: 'Wait', tag: 'Court', tint: 'court' }
      : { label: 'Leave it as it is', note: `Nothing is spent and nothing is mended: the quarrel goes on under a new ${realm ? 'crown' : 'hand'}.`, risk: 'some', badge: 'Wait', tag: 'Court', tint: 'court' }
  }
  return null
}

/** What came of Rival card d's answer, for the "Because you…" line ('' unanswered or not told here: a war, a march, walls and an ally have their own lines). */
export function rivalCame(h: History, d: number): string {
  const at = rivalAt(h, d)
  if (!at || at.c.key < 0) return ''
  const { x, c } = at, w = whoOf(h, x, c, c.year), want = c.want >= 0 ? townWord(h, c.want, c.year) : '', no = c.failed === true
  switch (c.key) {
    case K.YieldTown: return no ? `${want} was no longer ours to give` : `${want} is ${c.kind === Kd.Realm ? `${w.place}’s` : 'its own master'} now`
    case K.PayRival: return no ? 'the treasury could not find the coin, and the envoys went home insulted' : `${w.short} took the coin and called ${w.his} men home`
    case K.Reprisal: return no ? 'our riders were beaten off, and left men behind' : 'our riders came home with full saddlebags, and there was smoke behind them'
    case K.Refuse: return x.log.some((l) => l.year > c.year && l.year <= c.year + 12 && l.act === A.Raid) ? `${w.short} sent riders instead of envoys` : `${w.short}’s envoys went home and said nothing at the border`
    case K.Endure: case K.Fortify: case K.Crush: case K.Levy: case K.SeekAlly: {
      if (c.key === K.SeekAlly) { const l = x.log.find((y) => y.year === c.year + 1 && (y.act === A.Friend || y.act === A.NoFriend)); if (l) return rivalDeed(h, x, l) }
      if (c.key === K.Fortify && c.kind === Kd.Realm) return `there was a ditch round ${want} by autumn, and a garrison behind it`
      if (c.key === K.Levy) return 'the levies came in, grumbling'
      if (c.stage !== St.Muster && c.stage !== St.Eve) return c.key === K.Endure ? `the quarrel with ${w.short} went on` : ''
      const l = x.log.find((y) => y.year > c.year && y.year <= c.year + 4 && (y.act === A.War || y.act === A.BackDown || y.act === A.RoseFailed || y.act === A.Broke))
      return !l ? (c.key === K.Endure ? `nothing came of it` : '') : l.act === A.War ? `${w.short} came all the same` : l.act === A.Broke ? `${want} rose all the same` : l.act === A.BackDown ? `${w.short} sent ${w.his} army home` : `${want} did not rise`
    }
  }
  return ''
}

/** The epitaph lines of a reign for the rivalries that ended in it. */
export const rivalEpitaphs = (h: History, p: number, from: number, to: number, told: string): string[] => rivalEndings(h, from, to, p).map((e) => e.text).filter((x) => !told.includes(x))
