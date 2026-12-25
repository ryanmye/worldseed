// network (lane sn0): the words of a Network seat: its cards (title, situation, options), what came of the choices, the news since the last card, and the
// panel the decision screen, the dashboard and the bots read. DOM-free, from History.seat.network (NetCard: the figures the watcher recorded).
// Register (the owner's, binding; network.test.ts checks it): the houses are places to drink, play, trade talk and hear music; a ruler's removal is told
// only as a sudden death and the talk of a plot, never how.
import { DecisionKind as D, EventType, NET_OFFICE_COUNT, NetAnswer, NetDeed, NetLog, NetMood, NetPull, NetStage, NetTaleId, NetTemper, NetWordKind, OrderKind, SeatOptionKey as K, TieEnd, VenueEnd } from '../../../contract.ts'
import type { History, NetCard, NetPerson, SeatDecisions, SeatNetwork } from '../../../contract.ts'
import { DUKE, NET, NET_RISK, OPEN, isNetKind } from '../../../sim/history/network/params.ts'
import { doorOptions } from '../../../sim/history/network/answers.ts' // lane v10house
import { polityWord, townWord } from '../seatFormat.ts'
import { governmentAt } from '../../governmentsData.ts'
import { Government, ReignEnd } from '../../../contract.ts'
import { HUD, hudRowOf, oddsOfRow, oddsPct } from '../throne/hudModel.ts'
import { rulerTitle } from '../throne/callbacks.ts'
import { hash, heirName } from '../throne/heirs.ts'
import { doorDone, doorLabel, doorNote, doorTitle, doorWait, doorWords, foeWords, hoardWords, hostLabel, hostNote, originLabel, originNote, seasonLabel, seasonNote, seasonWords, taleAt } from './door.ts' // lane z3
import { CHEESE } from './openings.ts' // lane z3
import { pleaLabel, pleaNote, retiredEpilogue, retiredWords } from './house.ts' // lane v10house
import { attaintedEpilogue, attaintedWords, beliefNote, dukeHolds, dukeMoods, dukeRuled, dukeWords, isDukeHouse, nobleLogLine, nobleOf, ownLine, peersWait, peersWords } from './house.ts' // lane v10house
import { isOrderHouse, orderBroken, orderHolds, orderMoods, orderRuled } from './order.ts' // lane z3
import { OFFICE_WORD, WANTS_SHORT, WEAK_SHORT, Want, ageOf, loyalWords, moodWords, personName, personOf, portraitWords } from './people.ts'

import { holdTitle, holdWait, holdWords } from './hold.ts' // lane v8a
import { NET_OPTION_LABEL } from './optionLabels.ts'

export { OFFICE_WORD, isNetKind }

export const HOUSE_WORD: readonly string[] = ['tavern', 'gaming house', 'wine house', 'music house']
/** What each office does for the network, in a line. */
export const OFFICE_DOES: readonly string[] = [
  'raids are half as likely, and our people are easier to get out', 'we draw a third less notice', 'coin from the crown’s purse every year', 'our people keep their places longer', 'the palace guard looks away: a ruler is easier to remove',
]

const pct = (x: number): string => oddsPct(x)
const n0 = (x: number): string => { const r = Math.round(x); return (r === 0 ? 0 : r).toLocaleString('en-US') }
const marks = (x: number): string => `${n0(x)} mark${Math.round(x) === 1 ? '' : 's'}`
const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const lc = (t: string): string => (t ? t[0].toLowerCase() + t.slice(1) : t)
const bits = (m: number): number[] => Array.from({ length: NET_OFFICE_COUNT }, (_, i) => i).filter((i) => m & (1 << i))
const list = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const realm = (h: History, q: number): string => (q >= 0 ? polityWord(h, q) : 'no realm')
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const num = (n: number): string => COUNT[n] ?? String(n)
/** Exposure as shown: 0..100, never past it. */
const exp = (x: number): string => n0(Math.min(NET.known, Math.max(0, x)))
/** One of several ways to say it, the same for the same card; cards of one kind take them in turn, so none comes back before the others have been said. */
const pick = (h: History, d: number, salt: number, xs: readonly string[]): string => {
  const S = h.seat!.decisions
  let n = hash(h.seat!.seat.id + 1, salt, xs.length)
  for (let i = 0; i < d; i++) if (S.kind[i] === S.kind[d]) n++
  // lane v10house: from link version 10 each world, and each kind of house, has an order of its own (before, every world went round in the same one)
  const N = h.seat!.network!
  if (N.noble !== undefined) return xs.map((x, i) => [hash(hash(N.telling ?? 0, (N.origin ?? 0) + 3, salt), i, 17), x] as const).sort((p, q) => p[0] - q[0])[n % xs.length][1]
  return xs[n % xs.length]
}

export const networkOf = (h: History): SeatNetwork | null => h.seat?.network ?? null
/** The figures of decision d (null: not a network's card). */
export function netCardAt(h: History, d: number): NetCard | null {
  const N = networkOf(h)
  if (!N || d < 0) return null
  return N.cards[d]?.d === d ? N.cards[d] : N.cards.find((c) => c.d === d) ?? null
}

/** "House Rilko, merchants of Kubeta" (without families: "the old merchant house of Kubeta"). */
export const houseWords = (h: History): string => (isDukeHouse(h) ? dukeWords(h) : merchantWords(h)) // (lane v10house: or a ducal house)
function merchantWords(h: History): string {
  const N = networkOf(h), id = N?.town ?? h.seat?.seat.id ?? -1
  const at = id >= 0 && id < h.settlements.length ? townWord(h, id, h.seat?.seat.from ?? h.years) : 'an old town'
  const f = N && N.family >= 0 ? h.families?.name[N.family] : undefined
  return f ? `House ${f}, merchants of ${at}` : `the old merchant house of ${at}`
}

function rulerOf(h: History, reign: number): string {
  const r = reign >= 0 ? h.rulers?.[reign] : undefined
  return r ? rulerTitle(r) : 'the ruler'
}
const rulerAge = (h: History, reign: number, y: number): number => { const r = reign >= 0 ? h.rulers?.[reign] : undefined; return r ? y - r.born : 0 }
const houseName = (h: History, v: number, y: number): string => { const V = networkOf(h)?.venues[v]; return V ? `the ${HOUSE_WORD[V.kind]} at ${townWord(h, V.town, y)}` : 'a house' }
/** Those of ours in realm q as of decision d's year. */
const oursAt = (h: History, q: number, y: number): NetPerson[] => (networkOf(h)?.people ?? []).filter((x) => x.polity === q && x.from >= 0 && x.from <= y && (x.to < 0 || x.to > y))

// ---------- the card ----------

const STAGE_TITLE: readonly string[] = ['', 'Questions are asked in', 'We are watched in', 'The hunt closes in', 'The crown knows']
export function netTitle(h: History, d: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)
  const q = realm(h, S.subject[d]), info = S.info?.[d] ?? -1
  switch (S.kind[d]) {
    case D.NetVenue: return 'The back room'
    case D.NetOrigin: return 'What is this house for?'
    case D.NetDoor: { const t = taleAt(h, info); return t ? doorTitle(h, t, (info & 1) === 1, S.year[d]) : 'Someone at the door' }
    case D.NetPick: if (c?.asks) return `A season at the court of ${q}`; return `Whom shall we approach in ${q}?`
    case D.NetApproach: { const x = personOf(h, info); return x ? `${personName(h, x)}, ${OFFICE_WORD[x.role]} of ${q}` : 'An approach' }
    case D.NetSuccession: return `Word from the court of ${q}`
    case D.NetTarget: return `A ruler who hunts us: ${rulerOf(h, c?.reign ?? -1)}`
    case D.NetCrackdown: return info === NetStage.Known ? `The crown of ${q} knows` : info === NetStage.Missing ? `The hunt closes in: ${q}` : `${STAGE_TITLE[info] ?? 'The hunt in'} ${q}`
    case D.NetInformer: { const x = personOf(h, info); return x ? `${personName(h, x)} ${c && (c.options[0]?.who ?? -1) >= 0 && isAfraid(h, d) ? 'is afraid' : 'wants more'}` : 'One of ours' }
    case D.NetTaken: { const x = personOf(h, info); return `${x ? personName(h, x) : 'Someone'} is missing` }
    case D.NetAftermath: return info >= NetDeed.War ? 'What the war brought' : info === NetDeed.HoldLost ? `${q} slips from our hands` : info === NetDeed.HoldWon ? `${q} is ours` : info & 1 ? `The throne of ${q} is empty no longer` : `The attempt on ${rulerOf(h, struckAt(h, d))} failed`
    case D.NetExile: return info === 1 ? `The road home to ${q}` : `Exile from ${q}`
    case D.NetExposed: return `They came at dawn: ${q}`
    case D.NetLedger: return 'The books do not balance'
    case D.NetOffice: return `An empty chair: the ${OFFICE_WORD[info] ?? 'official'} of ${q}`
    case D.NetNudge: return holdTitle(h, d) ?? `Behind the throne of ${q}`
  }
  return 'A matter of the house'
}
/** The reign the attempt behind an aftermath card was made on (the throne may have changed hands since). */
function struckAt(h: History, d: number): number {
  const S = h.seat!.decisions, y = S.year[d], q = S.subject[d]
  const l = [...(networkOf(h)?.log ?? [])].reverse().find((x) => x.kind === NetLog.Struck && x.polity === q && x.year <= y)
  return l ? l.a : netCardAt(h, d)?.reign ?? -1
}
/** The person card is about fear (its answers are other ones than a demand's). */
function isAfraid(h: History, d: number): boolean {
  const S = h.seat!.decisions
  for (let o = S.optStart[d]; o < S.optStart[d + 1]; o++) if (S.optKey[o] === K.SendAway || S.optKey[o] === K.HoldThem) return true
  return false
}

/** What the informer knows: what the throne there would know of itself ('' without one). */
export function informerWords(h: History, d: number): string {
  const c = netCardAt(h, d), r = c?.informer ? hudRowOf(h, d) : null
  if (!c || !r) return ''
  const S = h.seat!.decisions, y = S.year[d]
  const ruler = c.reign >= 0 ? h.rulers?.[c.reign] : undefined
  const out: string[] = []
  if (ruler) {
    const a = S.heirStart?.[d] ?? 0, b = S.heirStart?.[d + 1] ?? 0
    const kids: number[] = []
    let kin = 0
    for (let i = a; i < b; i++) if ((S.heirFlags?.[i] ?? 0) & 4) kids.push(y - S.heirBorn![i]); else kin++
    const heirs = ruler.dynasty < 0 ? '' : kids.length > 0 ? `, with ${kids.length === 1 ? `one child of ${kids[0]}` : `${num(kids.length)} children, the eldest ${Math.max(...kids)}`}` : kin > 0 ? ', childless, with kin who wait' : ', with nobody to follow'
    out.push(`${rulerTitle(ruler)} is ${y - ruler.born}${heirs}`)
  }
  const odds = oddsOfRow(r)
  if (Number.isFinite(odds)) out.push(`the court gives the throne ${pct(odds)} for 50 quiet years`)
  if (r[HUD.Wars] > 0) out.push(`it is at war with a foe ${r[HUD.EnemyRatio] >= 1.15 ? 'stronger than itself' : r[HUD.EnemyRatio] <= 0.85 ? 'weaker than itself' : 'of its own strength'}`)
  if (Number.isFinite(r[HUD.Treasury])) out.push(r[HUD.Treasury] < 0.05 ? 'its treasury is empty' : `its treasury holds ${r[HUD.Treasury].toFixed(1)} years of revenue`)
  if (r[HUD.Unrest] >= 0.7) out.push('its towns are close to rising')
  const ear = networkOf(h)!.people.find((x) => x.polity === c.polity && x.role === 5 && x.from >= 0 && x.from <= y && (x.to < 0 || x.to > y))
  return out.length ? `${ear ? personName(h, ear) : 'Our informer'} says: ${list(out)}.` : ''
}

const WORD: Record<number, (h: History, c: NetCard, d: number) => string> = {
  [NetWordKind.NewReign]: (h, c, d) => pick(h, d, 1, [`${rulerOf(h, c.reign)} is new on the throne of ${realm(h, c.polity)}, and the court does not yet know whom to trust.`, `A new reign in ${realm(h, c.polity)}: ${rulerOf(h, c.reign)} keeps the old seals and none of the old friends.`]),
  [NetWordKind.War]: (h, c, d) => pick(h, d, 2, [`${realm(h, c.polity)} is at war, and we have seen the muster rolls.`, `${realm(h, c.polity)} has gone to war. The rolls say one thing, the paymasters another.`]),
  [NetWordKind.Crisis]: (h, c) => `The succession of ${realm(h, c.polity)} is in doubt; the lords are counting their friends.`,
  [NetWordKind.Treasury]: (h, c, d) => pick(h, d, 3, [`The crown of ${realm(h, c.polity)} cannot pay its debts, and hides it.`, `The strongroom of ${realm(h, c.polity)} is guarded by twelve men, and there is nothing in it.`]),
  [NetWordKind.OldRuler]: (h, c, d) => pick(h, d, 4, [`${rulerOf(h, c.reign)} is failing, and the court of ${realm(h, c.polity)} looks past the throne.`, `${rulerOf(h, c.reign)} slept through the council again. Nobody at the court of ${realm(h, c.polity)} woke them.`]),
}

/** What they want, when it comes to it. */
const WAY: readonly string[] = ['It will come down to the sum.', 'They would like to hear that they were made for greater things.', 'They ask, before anything else, what happens if it goes wrong.', 'They have not forgiven the throne, and would like to be asked about it.', 'They would like, above all, not to be asked again.']
const TEMPER: Record<number, readonly ((who: string, q: string) => string)[]> = {
  [NetTemper.Easy]: [(who, q) => `${who} has been told that ${q} has a second court, one that meets after dark. It is not a clever hunt, but it has soldiers.`, (who) => `${who} wants us found, and has given the work to a cousin.`, (who) => `${who} heard our name from the last reign’s clerks, and kept the clerks.`],
  [NetTemper.Wrathful]: [(who) => `${who} does not send clerks. Doors are broken in first and questions come after: raids are likelier, and our people are harder to get out.`, (who) => `${who} had a tavern pulled down last month because the beer was sour. Raids are likelier under a ruler like this, and our people are harder to get out.`],
  [NetTemper.Patient]: [(who) => `${who} is in no hurry. There is a list, and somebody adds a line to it every week.`, (who) => `${who} asked for the tax rolls of ten years, and is reading them. All of them.`, (who, q) => `${who} dines with a different guild of ${q} every week, and asks each the same small question.`],
  [NetTemper.Pious]: [(who) => `${who} prays, and pays no attention to purses: silence costs far more under a ruler like this.`, (who) => `${who} has had a sermon preached against houses with two doors. Silence costs far more now.`],
  [NetTemper.Avenger]: [(who) => `${who} knows what we tried, and has not slept well since. This is not about the law any more.`, (who) => `${who} keeps a chair empty at dinner, and says it is for whoever sent us. This one will not let go.`],
}

const LAST = ' It is the last house we have: a raid would be the end of us.'
/** The hunt, step by step, in the realm of card c. */
function huntWords(h: History, c: NetCard, d: number, stage: number, y: number): string {
  const q = realm(h, c.polity), who = rulerOf(h, c.reign), w = c.watched >= 0 ? houseName(h, c.watched, y) : 'one of our houses'
  const last = !c.others.some((o) => o.houses > 0) && c.free === 0 && c.rents === undefined // (lane v10house: a duke with land goes on without a tavern)
  switch (stage) {
    case NetStage.Questions: if (c.friend) return `${who} is our friend, and asks nothing. The clerks of ${q} do: somebody has told them to find out who owns our houses, and nobody has told them to stop. The next step is a watch on one of our doors, at exposure ${NET.steps[1]}.` // lane v10house
      return pick(h, d, 5, [`Officers of the crown have been drinking slowly in our houses in ${q} and asking who owns them.`, `A clerk with clean boots has bought three rounds in ${q} this month, and asked the same question each time.`, `Somebody in ${q} is paying for gossip about us, and paying well.`]) + ` The next step is a watch on one of our doors, at exposure ${NET.steps[1]}.`
    case NetStage.Watched: return pick(h, d, 6, [`A man has sold chestnuts across from ${w} for a month, and never lit the coals.`, `The shutters across from ${w} are never quite closed. Regulars have stopped coming.`, `Whoever leaves ${w} after dark is followed as far as the bridge.`]) + ` While it is watched it earns less, and any year it may be raided. If exposure reaches ${NET.steps[2]}, they start taking people.${last && c.houses === 1 ? LAST : ''}`
    case NetStage.Missing: return pick(h, d, 7, [`${who} has a room under the courthouse where our people are asked about each other.`, ...(c.houses === 0 && c.rents !== undefined ? [] : [`Two of our doors in ${q} have been marked with chalk. Our people cross the street when they see each other.`])]) + ` At ${NET.known} the crown has our name.${last && c.houses === 1 ? LAST : ''}`
    case NetStage.Known: if (c.peers !== undefined) return peersWords(h, c, who, q); return `${who} has our name, our doors and a date. Unless something changes, next year every house in ${q} is shut, everyone we have there is taken, and two fifths of the purse is gone. Waiting does not help: the order is signed.${last ? ' We have no house elsewhere: that would be the end of us.' : ''}`
  }
  return ''
}

/** The realm of town id by the snapshot at or after year y. */
function polityAtEnd(h: History, id: number, y: number): number {
  const S = h.settlements.length, k = Math.min(h.snapshotCount - 1, Math.ceil(y / h.snapshotInterval))
  return h.polity[k * S + id] ?? -1
}
/** The war of a card's info, told: who won, what towns changed hands. */
function warWords(h: History, w: number, q: number): string {
  const W = h.wars
  if (w < 0 || !W || w >= W.count) return ''
  const foe = W.attacker[w] === q ? W.defender[w] : W.attacker[w], l = networkOf(h)?.log.find((x) => x.kind === NetLog.WarEnded && x.a === w)
  const took = h.events.filter((e) => e.type === EventType.Conquered && e.value === w).map((e) => e.settlement)
  const towns = [...new Set(took)].filter((id) => (polityAtEnd(h, id, W.endYear[w]) === q) === (l?.b === 1)).slice(0, 3).map((id) => townWord(h, id, W.endYear[w]))
  const span = W.endYear[w] - W.startYear[w]
  return `The war we led ${realm(h, q)} into, against ${realm(h, foe)}, is over after ${span < 1 ? 'less than a year' : `${span} year${span === 1 ? '' : 's'}`}. ${l?.b === 1 ? `${realm(h, q)} won${towns.length ? `, and took ${list(towns)}` : ''}.` : l?.b === -1 ? `${realm(h, q)} lost, and people ask whose war it was.` : 'Neither side won, and people ask what it was for.'}`
}

/** What there is to win where the house stands, by who rules there. */
function placeWords(h: History, q: number, y: number): string {
  if (q < 0) return 'No crown rules here, and none protects you. Realms have five great offices: four of them, bought quietly, would rule one.'
  const four = 'Four of its five great offices, won quietly, would rule it', name = realm(h, q)
  switch (governmentAt(h, q, y)) {
    case Government.Theocracy: return `${name} is ruled by its priests: a head chosen for life, and officials who do the counting while the head does the blessing. ${four}, and the pilgrims would never know.`
    case Government.Republic: case Government.League: case Government.FreeCity: return `${name} is ruled by a council that counts its votes and its change. Heads come and go; the officials stay. ${four}, whoever is elected.`
    case Government.Signoria: return `${name} was taken by a strong family and is run like a shop. ${four}, and leave them the sign.`
    case Government.Confederation: return `${name} is a sworn band of chiefs, who agree on a leader and on little else. ${four} while they argue.`
  }
  const P = h.polities[q]
  let seat = -1
  for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] <= y) seat = P.capitals[i]
  return networkOf(h)!.town === seat ? `The throne of ${name} is a few streets away. ${four}, and leave the crown where it is.` : `The throne of ${name} is in another town, and thinks little about yours. ${four}, and leave the crown where it is.`
}

/** lane z3: what lies on the table of a realm we rule: the thing that goes on there. */
function rulingWords(h: History, c: NetCard, d: number, y: number): string {
  const S = h.seat!.decisions, q = realm(h, c.polity), keys = Array.from(S.optKey.subarray(S.optStart[d], S.optStart[d + 1])), r = hudRowOf(h, d), age = rulerAge(h, c.reign, y), at = (k: number): number => c.options[keys.indexOf(k)]?.at ?? -1
  const held = networkOf(h)!.held.find((x) => x.polity === c.polity && x.from <= y && (x.to < 0 || x.to > y))
  const war = [...networkOf(h)!.log].reverse().find((l) => l.kind === NetLog.Pulled && l.a === NetPull.War && l.polity === c.polity && l.year <= y)
  const xs: string[] = []
  if (keys.includes(K.PullPeace)) xs.push(`${war && y - war.year <= 12 ? 'The war we wanted' : 'The war'} with ${realm(h, at(K.PullPeace))} goes on, and the bills for it come to our ${OFFICE_WORD[bits(c.offices)[0] ?? 0]} first.`)
  else if (keys.includes(K.PullCalm)) xs.push(`The towns of ${q} are restless: there have been stones through the windows of the tax house, and one of the stones had a poem on it.`)
  else if (age >= NET.oldAge && c.reign >= 0) xs.push(`${rulerOf(h, c.reign)} is ${age}, and signs what is put on the table without asking for the light.`)
  else if (age > 0 && age < 18) xs.push(`${rulerOf(h, c.reign)} is ${age}, and has asked our ${OFFICE_WORD[bits(c.offices)[0] ?? 0]} whether ruling is always this long.`)
  else if (keys.includes(K.PullBuild)) xs.push(`The strongroom of ${q} is so full that they have begun to stack it in the chapel, and everyone at court has a plan for it.`)
  else if (r && r[HUD.Treasury] < 0.3) xs.push(`The treasury of ${q} is all echo this year. The council looks at our ${OFFICE_WORD[bits(c.offices)[0] ?? 0]}, and waits.`)
  else xs.push(pick(h, d, 14, [`${q} does what we wish, and the throne believes that it chose.`, `The council of ${q} met today. It voted as we had it written.`, `They have started to ask our ${OFFICE_WORD[bits(c.offices)[0] ?? 0]} what the weather will be.`, `An ambassador came to ${q} with gifts for the crown, and one, wrapped more carefully, for nobody in particular.`]))
  if (held && held.ruled < 0) { const left = NET.ruleYears - (y - held.from); if (left > 0 && left <= 4) xs.push(`${cap(num(left))} more year${left === 1 ? '' : 's'}, and it will have been ours long enough to call it ruling.`) }
  return xs.join(' ')
}
const raidAt = (h: History, q: number, y: number): number => [...networkOf(h)!.log].reverse().find((l) => l.kind === NetLog.Raid && l.polity === q && l.year <= y)?.year ?? y
export function netSituation(h: History, d: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)
  if (!c) return ''
  const y = S.year[d], q = realm(h, c.polity), info = S.info?.[d] ?? -1
  const spy = informerWords(h, d)
  const add = (t: string): string => [t, spy].filter(Boolean).join(' ')
  const x = S.kind[d] === D.NetInformer || S.kind[d] === D.NetTaken ? personOf(h, info) : null
  switch (S.kind[d]) {
    case D.NetOrigin: return `You are the head of ${merchantWords(h)}: a respected name, honest shops, and a door behind them that is never on the bill. ${placeWords(h, c.polity, y)} Be seen too often and you are hunted: when your last house is shut, it is over. Before the door opens tonight, one thing has to be settled: what holds us together?`
    case D.NetDoor: { const t = taleAt(h, info); return t ? doorWords(h, t, (info & 1) === 1, y, c.reign, c) : '' }
    case D.NetVenue: {
      if (d === 0) return `You are the head of ${houseWords(h)}: a respected name, honest shops, and a door behind them that is never on the bill. ${placeWords(h, c.polity, y)} Officials are paid every year, so the houses come first. Be seen too often and you are hunted: when your last house is shut, it is over.`
      const n = bits(c.offices).length
      const mood = c.stage >= NetStage.Watched ? `Nobody talks loudly in the back rooms of ${q} these days.` : c.stage === NetStage.Questions && c.houses > 0 ? pick(h, d, 8, [`There are strangers at the bar in ${q}, and they listen.`, `Someone in ${q} has offered our cook twice the wage, and asked about the cellar.`, `A new tax clerk in ${q} takes a long time over our books.`, `Business goes on in ${q}, a little more quietly.`])
        : c.exile >= 0 ? `We are strangers in ${q}.` : pick(h, d, 9, isOrderHouse(h) ? orderMoods(h) : isDukeHouse(h) ? dukeMoods : ['A quiet season.', 'The barges are late, the cellars are full, and nobody has asked for you by name.', 'Rain, good takings, and a song about a miller that will not go away.', 'The books are closed for the year, and for once they agree.', 'A slow month. Everyone who matters is in the country.', 'The new cook is better than the old one, and the magistrate has noticed.', 'Two weddings and a wake this week, all in our houses, all paid for.', 'The fiddler wants more, the roof wants more, and the neighbours want less.', 'Somebody has carved a rude verse into the best table. It scans.', 'The harvest is in, the roads are dry, and strangers have money.', 'The cat has had kittens in the counting room. Nothing else to report.', 'A frost on the shutters, a full house behind them.'])
      const held = c.polity < 0 ? 'We answer to no crown here.' : n >= NET.control ? `${q} is ours from behind the throne.` : n > 0 ? `In ${q} we have ${list(oursAt(h, c.polity, y).filter((p) => p.role < 5).map((p) => `${personName(h, p)} the ${OFFICE_WORD[p.role]}`)) || num(n)}.` : `No office of ${q} is ours yet.`
      const save = c.strike > c.coin ? ` To have ${rulerOf(h, c.reign)} removed would take ${marks(c.strike)}, more than we have.` : ''
      return add(`${mood} ${held}${save}${hoardWords(c)}${foeWords(c, q)}`)
    }
    case D.NetPick: if (c.asks) return seasonWords(h, c, y, q); return `Our people have looked over the court of ${q}. We can get to know one of them at a time: it takes a year or two, and one who refuses us will not be asked again for a long while. ${c.informer ? 'We know what each of them wants.' : 'Without an informer at court we go by gossip, and are refused more often.'} ${bits(c.offices).length === 0 ? 'None is ours yet.' : `${cap(num(bits(c.offices).length))} ${bits(c.offices).length === 1 ? 'is' : 'are'} ours: each one more costs more, and is easier to notice.`}`
    case D.NetApproach: {
      const x = personOf(h, info)
      if (!x) return ''
      const met = pick(h, d, 16, ['has eaten at our table four times now, and has stopped asking who pays.', 'sent the first present back, and kept the second.', 'plays cards with a cousin of ours on Thursdays, and talks.', 'has been lent a book, a horse and a good coat by people who know us.', 'knows quite well why everyone is suddenly so friendly.'])
      return c.informer ? `${portraitWords(h, x, y)}. Our ${OFFICE_WORD[x.role]}-to-be ${met} ${WAY[x.want]} We can ask only once: refused, that door is shut for years.`
        : `${personName(h, x)}, ${ageOf(x, y)}, ${met} Without an informer at court we do not know what they want, or where they are weak: we can only name a sum. Refused, that door is shut for years.`
    }
    case D.NetSuccession: return add(WORD[info]?.(h, c, d) ?? 'There is news.')
    case D.NetTarget: return (`${TEMPER[c.temper][Math.max(0, c.reign) % TEMPER[c.temper].length](rulerOf(h, c.reign), q)} While they reign, every errand of ours there draws two fifths more notice.`)
    case D.NetCrackdown: return (huntWords(h, c, d, info, y))
    case D.NetInformer: {
      if (!x) return ''
      const who = `${portraitWords(h, x, y)}. ${x.saved >= 0 ? `We got them out in ${x.saved}, and they have not forgotten. ` : ''}`
      return isAfraid(h, d)
        ? `${who}Our ${OFFICE_WORD[x.role]} in ${q} ${pick(h, d, 10, ['came in by the kitchen door, twice, to ask whether anyone had followed.', 'has started to burn letters, including ones that were not ours.', 'cannot eat, and says it is the fish.'])} Left alone, they may go to the crown first.`
        : `${who}Our ${OFFICE_WORD[x.role]} in ${q} ${[pick(h, d, 11, ['has worked out what they are worth, to the mark.', 'says that everything costs more this year.']), 'has seen who was raised last spring, and that it was not them.', 'wants something put aside, in case.', 'says that waiting is not what we promised.', 'has asked, politely, to be asked for less, or paid for more.'][x.want]} Left unanswered, they may talk.`
    }
    case D.NetTaken: {
      if (!x) return ''
      const talk = x.weak === 5 ? 'They will not say much.' : x.weak === 4 ? 'They will not last long in there.' : x.weak === 3 ? 'They have a family, and the family has been visited.' : x.weak === 1 ? 'They were never good at being quiet.' : `They are ${loyalWords(x)}.`
      return `${personName(h, x)}, our ${OFFICE_WORD[x.role]} in ${q}, did not come home on ${pick(h, d, 12, ['Tuesday', 'market day', 'the night of the first frost'])}. The room was searched, and searched well. ${talk} The others are waiting to see what we do.`
    }
    case D.NetAftermath: {
      if (info >= NetDeed.War) return add(warWords(h, info - NetDeed.War, c.polity))
      if (info === NetDeed.HoldLost) return `We no longer hold ${q}. ${lostLately(h, c.polity, y)} The realm goes its own way again, and does not know that anything has changed.`
      if (info === NetDeed.HoldWon) return add(`${bits(c.offices).length === NET_OFFICE_COUNT ? 'All' : 'Four of the'} five great offices of ${q} answer to us: ${list(oursAt(h, c.polity, y).filter((p) => p.role < 5).map((p) => `${personName(h, p)} the ${OFFICE_WORD[p.role]}`))}. The crown is where it was, and so is the head under it. Nothing has changed, except who decides.${isOrderHouse(h) ? orderHolds(q) : isDukeHouse(h) ? dukeHolds(h) : ''} It took ${y - h.seat!.seat.from} years; now it has to be kept for ${NET.ruleYears}, and an empty chair filled within ${num(NET.slipYears)}.`)
      const target = struckAt(h, d), r0 = h.rulers?.[target]
      const age = rulerAge(h, c.reign, y), r = c.reign >= 0 ? h.rulers?.[c.reign] : undefined, old = r0 ? rulerOf(h, target) : r && r.predecessor >= 0 ? rulerOf(h, r.predecessor) : 'The ruler'
      if (info & 1) return add(`${old} of ${q} died suddenly, and the bells rang for three days. ${rulerOf(h, c.reign)}, ${age}, ${age < 16 ? 'a child, was carried to the throne with a council behind it' : age < 25 ? 'too young for the robe, has taken the oath' : 'has taken the oath'}. ${info & 2 ? 'And they know. Somebody said our name at the graveside, quite calmly.' : 'Some at court speak of a plot. Nobody speaks of us.'}`)
      return add(`It did not come off. ${target === c.reign || !r0 ? `${rulerOf(h, target)} is alive, and the guard at the palace of ${q} has been doubled.` : `${rulerOf(h, target)} came through it, and then ${reignEndWords(h, target)} within the year. ${rulerOf(h, c.reign)} reigns now, behind a doubled guard.`} ${info & 2 ? 'Worse, it was traced: they have a name, and it is ours.' : 'The palace does not know whose hand it was, and is asking itself.'}`)
    }
    case D.NetExile: return info === 1
      ? `${c.reign < 0 ? 'Nobody' : (h.rulers?.[c.reign]?.acceded ?? 0) > c.exile ? `${rulerOf(h, c.reign)} reigns in ${q} now, and nobody` : `${rulerOf(h, c.reign)} still reigns in ${q}, but it is ${y - c.exile} years ago, the clerks have changed, and nobody`} at court remembers why our doors there were nailed shut in ${c.exile}. The shop is still in the family’s name. The roof has gone.`
      : `There is not a house of ours open in ${q}. ${c.coin >= 1 ? `We have ${marks(c.coin)} in a flour sack,` : 'We have the clothes we travelled in,'} ${c.others.some((o) => o.houses > 0) ? `and a door that still opens in ${list(c.others.filter((o) => o.houses > 0).slice(0, 3).map((o) => realm(h, o.polity)))}` : 'and a tavern under no crown at all'}. ${goneWords(h, c.polity, y)} We cannot open a house there again until the road home is safe.`
    case D.NetExposed: return (`${raidAt(h, c.polity, y) < y ? `It is a year since they came, in ${raidAt(h, c.polity, y)}, and nobody has forgotten the noise.` : pick(h, d, 13, [`They came at dawn, with a ladder for the back window.`, `They came at dawn and were very polite, and took the door off its hinges.`, 'They came at dawn, and one of them had been a regular for a year.', 'They came at dawn, counted the spoons twice, and gave us a receipt.', 'They came at dawn, and the whole street happened to be awake.', 'They came at dawn, in the rain, and wiped their boots first.'])} The house is shut, and what coin was there is the crown’s. ${c.houses > 0 ? `${cap(num(c.houses))} ${c.houses === 1 ? 'is' : 'are'} still open in ${q}.` : `None is left in ${q}.`} The hunt has not ended; it has learned where to look.`)
    case D.NetLedger: return `The network costs ${marks(c.upkeep)} a year and brings in ${marks(c.income)}. ${info < 1 ? 'The purse is empty within the year' : `At this pace the purse is empty in about ${num(info)} year${info === 1 ? '' : 's'}`}; then the last one we hired goes unpaid, and talks.`
    case D.NetOffice: { const fell = info === 2 ? networkOf(h)?.tales?.find((w) => w.id === 6 && w.chose === 1 && w.polity === c.polity && y - w.year <= 4) : undefined, by = fell ? personOf(h, fell.who) : null, gone = by ? `${personName(h, by)} has left the treasury between two guards.` : lastHolder(h, c.polity, info, y); return `${gone ? `${gone} The chair` : `Our ${OFFICE_WORD[info]} in ${q} is gone. The chair`} will be filled within the season, by somebody of ours or by somebody else’s.${bits(c.offices).length === NET.control - 1 ? ' Leave it three years and our hold on the realm is lost.' : ''}` }
    case D.NetNudge: { const own = holdWords(h, d); if (own !== null) return add(own); } return add(`${networkOf(h)?.tales ? rulingWords(h, c, d, y) : pick(h, d, 14, [`${q} does what we wish, and the throne believes that it chose.`, `The council of ${q} met today. It voted as we had it written.`, `They have started to ask our ${OFFICE_WORD[bits(c.offices)[0] ?? 0]} what the weather will be.`])} What shall it do?`)
  }
  return ''
}
/** How a reign ended ("died", "was overthrown"). */
function reignEndWords(h: History, reign: number): string {
  switch (h.rulers?.[reign]?.end) {
    case ReignEnd.Battle: return 'fell in battle'
    case ReignEnd.Sack: return 'died when the capital fell'
    case ReignEnd.Overthrown: return 'was overthrown'
    case ReignEnd.Deposed: return 'was driven out'
    case ReignEnd.Plague: return 'died of the sickness'
    case ReignEnd.TermEnded: return 'came to the end of the term'
    case ReignEnd.RealmEnded: return 'fell with the realm'
    case ReignEnd.Murdered: return 'died suddenly'
  }
  return 'died in the course of nature'
}
/** Who left the office last, and how. */
function lastHolder(h: History, q: number, office: number, y: number): string {
  const N = networkOf(h)!, t = [...N.ties].reverse().find((v) => v.polity === q && v.office === office && v.to >= 0 && v.to <= y)
  const x = t ? personOf(h, t.who) : null
  return t && x ? `${cap(endWords(h, x, t.end))}, after ${t.to - t.from < 1 ? 'less than a year' : `${t.to - t.from} year${t.to - t.from === 1 ? '' : 's'}`} with us.` : ''
}
function lostLately(h: History, q: number, y: number): string {
  const N = networkOf(h)!, xs = N.ties.filter((t) => t.polity === q && t.to >= y - 4 && t.to <= y).map((t) => { const x = personOf(h, t.who); return x ? endWords(h, x, t.end) : '' }).filter(Boolean)
  return xs.length ? `${cap(list(xs.slice(-3)))}.` : ''
}
function goneWords(h: History, q: number, y: number): string {
  const xs = (networkOf(h)?.people ?? []).filter((x) => x.polity === q && x.end === TieEnd.Purged && x.to >= y - 2 && x.to <= y)
  return xs.length ? `${cap(list(xs.slice(0, 4).map((x) => personName(h, x))))} ${xs.length === 1 ? 'was' : 'were'} there when it happened.` : ''
}
function endWords(h: History, x: NetPerson, end: number): string {
  const n = `${personName(h, x)}, our ${OFFICE_WORD[x.role]},`
  switch (end) {
    case TieEnd.Died: return `${n} ${x.end === TieEnd.Died && x.to - x.born >= 60 ? 'has died in bed' : 'has left the office'}`
    case TieEnd.Slain: { const f = networkOf(h)?.tales ? h.commanders?.fate[x.ref] : undefined; return `${n} ${f === 1 ? 'has fallen in battle' : f === 2 ? 'was taken in battle' : f === 3 ? 'was dismissed after a defeat' : f === 4 ? 'has left the army, too old for it' : f === undefined ? 'has fallen, or left the army' : 'has left the army'}` }
    case TieEnd.NewCourt: return `${n} was dismissed by the new court`
    case TieEnd.Purged: return `${n} was taken in the crackdown`
    case TieEnd.Unpaid: return `${n} went unpaid, and talked`
    case TieEnd.LetGo: return `${n} was let go`
    case TieEnd.Taken: return `${n} was not seen again`
    case TieEnd.CutLoose: return `${n} was cut loose`
    case TieEnd.Given: return `${n} was given up as the master of it all`
    case TieEnd.Betrayed: return `${n} went to the crown`
    case TieEnd.Left: return `${n} has walked out`
    case TieEnd.Crowned: return `${n} has the crown`
  }
  return `${n} fell with the realm`
}

/** An option's key and figures; from SHORT on, one the card shows greyed (NetCard.short). */
export const SHORT = 100
function optOf(h: History, c: NetCard, d: number, option: number): { key: number; o: NetCard['options'][number] | undefined } {
  const S = h.seat!.decisions
  return option >= SHORT ? { key: c.short[option - SHORT].key, o: c.short[option - SHORT] } : { key: S.optKey[S.optStart[d] + option], o: c.options[option] }
}
/** lane z3: the number of a story's answer (its order's own). */
const doorNumber = (h: History, S: SeatDecisions, d: number, option: number): number => {
  // (lane v10house: one that is greyed has no order: its key names it; it was told in the words of another answer)
  if (option >= SHORT) { const info = S.info?.[d] ?? -1, t = taleAt(h, info), key = netCardAt(h, d)!.short[option - SHORT].key; return t ? doorOptions(t, (info & 1) === 1).find(([k]) => k === key)?.[1] ?? -1 : -1 }
  const o = S.optStart[d] + option, k = S.orderStart[o]; return k < S.orderStart[o + 1] ? S.orderTarget[k] & 7 : -1 }
/** Why an option is greyed. */
export const shortWords = (c: NetCard, i: number): string => (c.short[i].why === 0 && Math.round(c.short[i].cost) <= Math.round(c.coin) ? 'A few coppers more than we have' : c.short[i].why === 1 ? `Refused us; the door is shut until ${c.short[i].detail}` : 'More than we have')

/** The option's object: the person, the realm, the house. */
export function netOptionLabel(h: History, d: number, option: number): string | null {
  const S = h.seat?.decisions, c = S ? netCardAt(h, d) : null
  if (!S || !c || !isNetKind(S.kind[d])) return null
  const { key, o } = optOf(h, c, d, option), y = S.year[d]
  if (!o) return NET_OPTION_LABEL[key] ?? null
  const office = OFFICE_WORD[o.at] ?? 'official', q = realm(h, c.polity), x = o.who >= 0 ? personOf(h, o.who) : null, n = x ? personName(h, x) : 'them'
  if (o.asks) return seasonLabel(h, key, o.asks, y) // lane z3
  if (S.kind[d] === D.NetDoor && key !== K.Bide) { const t = taleAt(h, S.info?.[d] ?? -1), n = doorNumber(h, S, d, option); if (t && n >= 0) return doorLabel(h, t, n, y, o) }
  if (S.kind[d] === D.NetCrackdown && (key === K.DoorDeal || key === K.DoorBack)) return pleaLabel(key) // lane v10house
  switch (key) {
    case K.GreatEvening: case K.GoodName: return hostLabel(h, d, key, o, y)
    case K.OriginHouse: case K.OriginOrder: case K.OriginDuke: return originLabel(h, key, S.info?.[d] ?? -1)
    case K.OpenHouse: return `Open a ${HOUSE_WORD[o.detail]} at ${townWord(h, o.at, y)}`
    case K.OpenAbroad: return `Open a ${HOUSE_WORD[o.detail]} abroad, at ${townWord(h, o.at, y)}`
    case K.Approach: return `${n}, ${office}`
    case K.BuyOfficial: return `Offer ${n} a purse`
    case K.OfferWant: return x ? [`Offer ${n} a share`, `Promise ${n} a higher place`, `Offer ${n} a way out, ready and paid for`, `Tell ${n} whom we mean to humble`, `Promise ${n} to ask for little`][x.want] : 'Offer them what they want'
    case K.LeanOn: return x ? [`Buy up what ${n} owes`, `Let ${n} talk, and remind them of it`, `Flatter ${n}, and remember the slights`, `Ask after ${n}’s family`, `Frighten ${n} a little`, `Lean on ${n}`][x.weak] : 'Lean on their weakness'
    case K.NoOne: return S.kind[d] === D.NetApproach ? `Leave ${personOf(h, S.info?.[d] ?? -1) ? personName(h, personOf(h, S.info![d])!) : 'them'} be` : NET_OPTION_LABEL[key]
    case K.LookOver: return `Look over the officials of ${realm(h, o.at)}`
    case K.UseWord: return `Use it: look over the court of ${realm(h, o.at)}`
    case K.TurnTo: return `Turn to ${realm(h, o.at)}`
    case K.PutForward: return `Put our own forward as ${office}`
    case K.RemoveRuler: return `Have ${rulerOf(h, c.reign)} removed`
    case K.LieLow: return `Lie low in ${q}`
    case K.CloseHouse: return `Close the ${HOUSE_WORD[o.detail]} at ${townWord(h, o.at, y)}`
    case K.EmptyRooms: return `Empty the back rooms of the ${HOUSE_WORD[o.detail]} at ${townWord(h, o.at, y)}`
    case K.DropOfficial: return `Stop paying ${n}, ${office}`
    case K.PayInformer: return c.lamp !== undefined ? (isAfraid(h, d) ? `Hide ${n} for a season` : `See to the kin of ${n}`) : isAfraid(h, d) ? `Calm ${n} with coin` : `Pay ${n} more` // (lane v10house: an order pays nobody)
    case K.PromiseThem: return `Promise ${n} what they want`
    case K.RefuseThem: return `Refuse ${n}`
    case K.SendAway: return `Send ${n} away for a while`
    case K.HoldThem: return `Hold ${n} to it`
    case K.DropInformer: return `Let ${n} go`
    case K.SaveThem: return `Get ${n} out`
    case K.MindFamily: return x && x.weak === 3 ? `Look after ${n}’s family` : `Send word to ${n}: say nothing, and wait`
    case K.CutLoose: return `Cut ${n} loose`
    case K.Flee: return `Leave ${q} tonight`
    case K.GiveMaster: return 'Give the crown a master'
    case K.StandBehind: return `Stand behind ${rulerOf(h, c.reign)}`
    case K.GoHome: return `Go home to ${realm(h, o.at)}`
    case K.MakeLife: return o.at >= 0 ? `Make a life in ${realm(h, o.at)}` : 'Make a life here'
    case K.PullWar: return `Lead ${q} to war on ${realm(h, o.at)}`
    case K.PullAlly: return `Call ${realm(h, o.at)} into the war of ${q}`
    case K.PullBuild: return `Have the crown build at ${townWord(h, o.at, y)}`
    case K.PullPeace: return `Have ${q} make peace with ${realm(h, o.at)}`
    case K.PullHeir: { const r = c.reign >= 0 ? h.rulers?.[c.reign] : undefined; return r ? `Name ${heirName(h, r.dynasty, o.at, o.detail === 1)} heir to ${q}` : 'Name the heir' }
  }
  return NET_OPTION_LABEL[key] ?? null
}

/** What the option does, costs and risks: every figure is the act's own quote (sim/history/network/reads.ts). */
export function netOptionNote(h: History, d: number, option: number): string {
  const c = netCardAt(h, d)!, more = beliefNote(c, optOf(h, c, d, option).key) // lane v10house: what it does to an order's belief
  return more === '' ? optionNote(h, d, option) : `${optionNote(h, d, option)} ${more}`
}
function optionNote(h: History, d: number, option: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)!
  const { key, o: found } = optOf(h, c, d, option), o = found!, y = S.year[d]
  const q = realm(h, c.polity), x = o.who >= 0 ? personOf(h, o.who) : null
  const known = (v: number): string => (v >= NET.steps[3] ? ': the crown would know' : v >= NET.steps[2] && c.stage < 3 ? ': people would be taken' : v >= NET.steps[1] && c.stage < 2 ? ': a house would be watched' : '')
  const move = c.polity >= 0 && Math.abs(o.exposure - c.exposure) >= 0.5 ? `Exposure ${exp(c.exposure)} → ${exp(o.exposure)}${o.exposure > c.exposure ? known(o.exposure) : ''}.` : ''
  const fail = (what: string): string => (o.traced >= 0 ? `${what}: exposure ${exp(o.traced)}${known(o.traced)}.` : '')
  const t = (...xs: string[]): string => xs.filter(Boolean).join(' ')
  if (o.asks) return seasonNote(h, key, o, c, y) // lane z3
  if (S.kind[d] === D.NetDoor) { const w = taleAt(h, S.info?.[d] ?? -1), n = doorNumber(h, S, d, option); return w && n >= 0 && key !== K.Bide ? doorNote(h, w, n, o, c, y) : doorWait(w, ((S.info?.[d] ?? 0) & 1) === 1) }
  if (S.kind[d] === D.NetCrackdown && (key === K.DoorDeal || key === K.DoorBack)) return pleaNote(key, o, c) // lane v10house
  switch (key) {
    case K.GreatEvening: case K.GoodName: return hostNote(c, key, o, q, networkOf(h)?.origin === 1)
    case K.OriginHouse: case K.OriginOrder: case K.OriginDuke: return originNote(h, key, networkOf(h)?.noble !== undefined)
    case K.OpenHouse: return t(`${yearWords(o.yearly)}.`, `${move.replace(/\.$/, '')}, and a little more every year.`)
    case K.OpenAbroad: return `${yearWords(o.yearly)}, the cost of one realm more counted. Somewhere to live if ${q === 'no realm' ? 'this' : q} closes on us.`
    case K.PlaceInformer: return t(`We would know what the throne of ${q} knows, what its officials want, and could reach its ruler. ${yearWords(o.yearly)}.`, move)
    case K.LookOver: if (c.asks !== undefined || networkOf(h)?.tales) return 'Next year we choose whom to ask, and how: those who want coin, those who want something else, and those we know something about.'; return `Next year we choose one of them to get to know: each has a name, a price and a use.`
    case K.UseWord: return `The court is unsettled: officials cost two fifths less for some years. Next year we choose ${networkOf(h)?.tales ? 'whom to ask' : 'one to get to know'}.`
    case K.BuyOfficial: return t('A fair price, and no questions.', `${pct(o.odds)} they take it. ${yearWords(o.yearly)}.`, fail('Refused'))
    case K.OfferWant: return t('Dearer, but it is what they lie awake for: likelier, and they are more ours for it.', `${pct(o.odds)} they take it. ${yearWords(o.yearly)}.`, fail('Refused'))
    case K.LeanOn: return t('Cheap, and they will not like us for it: colder from the start, and louder if it goes wrong.', `${pct(o.odds)} they take it. ${yearWords(o.yearly)}.`, fail('Refused'))
    case K.Approach: return t(x ? `${ageOf(x, y)}; ${c.informer ? `${WANTS_SHORT[x.want]}, ${WEAK_SHORT[x.weak]}` : 'we know only the name'}${x.source === 1 ? '; a general' : x.source === 2 ? '; of the ruling house' : ''}.` : '', `${cap(OFFICE_DOES[o.at])}.`, option >= SHORT ? '' : `When we ask, about ${marks(o.detail)}, and ${pct(o.odds)} they take it. ${yearWords(o.yearly)}.`)
    case K.NoOne: return S.kind[d] === D.NetApproach ? 'They keep the presents. We may think of them again another year.' : c.asks ? `Nobody is asked. The court comes to town again in about ${num(c.rents !== undefined ? DUKE.seasonYears : OPEN.seasonYears)} years.` : 'The list goes back in the drawer.'
    case K.TurnTo: { const r = c.others.find((v) => v.polity === o.at); return `The next quiet season is about ${realm(h, o.at)}${r ? `: ${num(r.houses)} house${r.houses === 1 ? '' : 's'}, ${bits(r.offices).length === 0 ? 'none' : num(bits(r.offices).length)} of its offices, exposure ${exp(r.exposure)}` : ''}.` }
    case K.PutForward: return t(`${pct(o.odds)} that ours is chosen; ${yearWords(o.yearly).replace(/^It/, 'it')}.`, `${cap(OFFICE_DOES[o.at])}.`)
    case K.LetOfficeGo: return 'The crown names whom it likes.'
    case K.RemoveRuler: return t(`It comes off: ${pct(o.odds)}; traced even so, ${pct(o.trace)}. It fails: ${pct(1 - o.odds)}; traced then, ${pct(o.missed)}.`, `Unseen, exposure ${exp(o.exposure)}; traced, ${exp(o.traced)}${known(o.traced)}.`, c.attempts > 0 ? `The guard remembers ${c.attempts === 1 ? `our attempt of ${c.lastAttempt}` : `our ${num(c.attempts)} attempts, the last in ${c.lastAttempt}`}: ${10 * c.attempts} points worse for it.` : '', c.stage > 0 ? 'A new ruler may drop the hunt, or not.' : 'A new court is easier to buy.')
    case K.LieLow: return `For ${NET.lowYears} years we draw a third of the notice there, and ${networkOf(h)?.tales ? 'our houses take two fifths less' : 'take less at the tables'}.`
    case K.Bide: switch (S.kind[d]) {
      case D.NetNudge: return holdWait(h, d) || 'The realm keeps its own course, and no one wonders who chose it.'
      case D.NetCrackdown: return c.stage >= NetStage.Known && c.peers !== undefined ? peersWait(c) : c.stage >= NetStage.Known ? `The order is carried out next year: every house in ${q} is shut.` : `We change nothing: ${aheadWords(c)}.`
      case D.NetInformer: return 'They wait for an answer, and may not wait long.'
      case D.NetTaken: return x || personOf(h, S.info?.[d] ?? -1) ? 'Nobody answers for them. They are lost to us either way, and will probably talk first.' : ''
      case D.NetAftermath: if ((S.info?.[d] ?? -1) === NetDeed.HoldWon) return 'Let it run a while as it would have run anyway.'; return pick(h, d, 15, ['We wait. It is most of the work.', 'Nothing is said, and nothing is written down.'])
      case D.NetTarget: return 'The hunt goes on, and so do we.'
      case D.NetExposed: return c.houses > 0 ? 'We sweep up the glass and open the others at the usual hour.' : 'We sweep up the glass, for the look of it.'
      default: if (c.houses === 0 && c.rents !== undefined) return 'We wait. It is most of the work.'; return pick(h, d, 15, ['The houses pour, the purse fills or empties, and no one looks up.', 'We wait. It is most of the work.'])
    }
    case K.BuySilence: return t(`${c.stage >= NetStage.Known ? 'The order is lost in a drawer, for a price that hurts.' : 'The right people are paid to forget.'} Exposure ${exp(c.exposure)} → ${exp(o.exposure)}; some ${n0(o.back)} of it comes back within a few years.`, c.bribes >= 0.6 ? `They remember the last time: ${n0(70 * c.bribes)}% dearer for it.` : 'The next time will cost more.')
    case K.CloseHouse: return t('Half of what it cost comes back.', `${o.yearly < -0.5 ? `We lose about ${marks(-o.yearly)} a year.` : ''}`, move)
    case K.EmptyRooms: return t(`For ${NET.emptyYears} years it is an honest house: they find nothing, it earns less, and ${!networkOf(h)?.tales ? 'the watch goes home' : c.houses > 1 ? 'the watch crosses the street to another of ours' : 'the watch has no door of ours to stand at'}.`, move)
    case K.GiveMaster: { const g = scapegoat(h, c.polity, y); return t(`${g ? personName(h, g) : 'One of ours'} is given up as the head of it all, and one house with them, with papers to prove it. The order is torn up; the watch on our doors stays.`, move, 'Everyone else we have will remember it.') }
    case K.Flee: return t(`Every house there closes tonight${o.gain > 0 ? `, for ${marks(o.gain)}` : ''}; everyone we have there is left behind. ${c.peers !== undefined ? 'The land stays behind too, and its rents. ' : ''}The purse and the name are saved${c.others.some((v) => v.houses > 0) ? '' : ', and one new door is opened abroad'}.`)
    case K.SellWord: return t('Coin at once, from a court that would like to know.', move)
    case K.KeepWord: return 'What we know stays with us.'
    case K.PayInformer: if (c.lamp !== undefined && !isAfraid(h, d)) return 'A roof, bread, and a doctor for those at home. They stay, and are more ours for it.'; return isAfraid(h, d) ? 'Coin, a locked door and a friendly face. They stay, a little steadier.' : t('They stay, and are more ours for it.', x?.want === Want.Coin ? 'It is the one thing they asked for.' : '')
    case K.PromiseThem: return `It costs nothing today. ${pct(o.odds)} that they believe us; if not, they are colder than before.`
    case K.RefuseThem: return x?.weak === 2 ? 'They will not forget it. They forget nothing.' : 'They stay, for now, and think less of us.'
    case K.SendAway: return `${cap(num(NET.awayYears))} years in the country. We lose what they do for us, and nobody can ask them anything.`
    case K.HoldThem: return t(`${pct(o.odds)} that they hold.`, fail('If not, they go to the crown'))
    case K.DropInformer: return t(x && x.role < 5 ? 'What becomes of them in office is their own affair again, and they forget us, mostly.' : 'We would hear nothing more from that court.', move)
    case K.DropOfficial: return t(`What becomes of them in office is their own affair again, and they forget us, mostly. It saves about ${marks(o.yearly)} a year.`, move)
    case K.SaveThem: return t(`${pct(o.odds)} that they are home by morning, and ours for life; the others hear of it.`, fail('If it fails they are lost'))
    case K.MindFamily: return t(`${pct(o.odds)} that they say nothing and come back to us in time.`, fail('If they talk'))
    case K.CutLoose: return t('We never knew them.', move, 'The others will remember, and new ones will ask about it.')
    case K.CoverTraces: return t('Those who knew are paid to live far away.', move)
    case K.StandBehind: return S.kind[d] === D.NetNudge && y - (h.rulers?.[c.reign]?.acceded ?? y) > 1 ? 'Gold, quietly, for whatever the crown is short of: this ruler will not hunt us, and keeps our people in their places.' : 'Gold for the coronation, and friends when friends are scarce: this ruler will not hunt us, and keeps our people in their places.'
    case K.FillCourt: return 'Officials cost two fifths less while the court mourns. Next year we choose among them.'
    case K.KeepAway: return t('No one of ours is seen near the palace for a season.', move)
    case K.TakeSpoils: return t('Carts come home at night, and some come to us.', move)
    case K.LeaveSpoils: return 'Those who serve us see where the money went, and are more ours for it.'
    case K.SendForThem: return `Somebody got out of ${q} by the river. They would hear things for us there, and hold nothing back. ${yearWords(o.yearly)}.`
    case K.GoHome: return `The hunt there is forgotten. We may open houses in ${realm(h, o.at)} again, and start from nothing.`
    case K.MakeLife: return 'There are worse towns. The river smells the same.'
    case K.PullWar: return t(`${o.detail >= 125 ? `${q} is the stronger at the border` : o.detail >= 95 ? 'The two are about even at the border' : `${q} is the weaker at the border`}. Won, a share of the spoils is ours; lost, people ask whose war it was.${c.size !== undefined && c.size < 2 ? ` A realm that grows is dearer: if ${q} comes out of it ${c.size === 1 ? 'an empire' : 'a kingdom'}, our people there cost about ${marks((c.pay ?? 0) * (NET.tier[c.size + 1] / NET.tier[c.size] - 1))} a year more.` : ''}`, move)
    case K.PullAlly: return t(`Envoys leave tonight, with a letter that the crown will be shown afterwards. If ${realm(h, o.at)} comes, ${realm(h, o.detail)} has two borders to watch.`, move)
    case K.PullBuild: return t('A great work, from a full treasury, for the glory of the crown. The stone, the carts and the masons are ours.', move)
    case K.PullPeace: return t('Envoys seek terms.', move)
    case K.PullHeir: return t(`${y - o.at}, and passed over by the law. Crowned, they would owe it to us: a friend on the throne, who hunts nobody.`, move)
    case K.PullCalm: return t('Gold for the restive: the throne is safer for some years, and the towns calmer.', move)
    case K.PullLevy: return t('Its towns are squeezed and grumble, and part of it never reaches the treasury.', move)
  }
  return ''
}
/** Whom we would give up: the least ours. */
function scapegoat(h: History, q: number, y: number): NetPerson | null {
  let best: NetPerson | null = null
  for (const x of oursAt(h, q, y)) if (best === null || x.loyal < best.loyal) best = x
  return best
}
const yearWords = (x: number): string => (x >= 0.5 ? `It brings about ${marks(x)} a year` : x <= -0.5 ? `It costs about ${marks(-x)} a year` : 'It pays for itself, no more')

/** The corner badge: the price or the gain. */
export const netBadge = (c: NetCard, option: number): string => {
  const o = c.options[option]
  return o.cost > 0.5 ? `−${marks(o.cost)}` : o.gain > 0.5 ? `+${marks(o.gain)}` : 'Free'
}
const RISK = ['low', 'some', 'high', 'grave']
/** The risk of an option where things stand: what may follow it, not only what it is. */
export function netRiskWord(h: History, d: number, option: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)!, { key, o: found } = optOf(h, c, d, option), o = found!, kind = S.kind[d], info = S.info?.[d] ?? -1
  if (o.traced >= NET.known || o.exposure >= NET.known) return 'grave'
  if (kind === D.NetDoor && key === K.DoorKind && taleAt(h, info)?.id === NetTaleId.Ruin) return 'grave' // lane v10house: it ends the game
  const r = NET_RISK[key] ?? 0.5
  let g = r < 0.25 ? 0 : r < 0.55 ? 1 : r < 0.85 ? 2 : 3
  const up = (x: number): void => { if (x > g) g = x }
  if (o.exposure > c.exposure && o.exposure >= NET.steps[2]) up(2)
  if (o.asks && c.stage < NetStage.Known && o.traced >= NET.steps[c.stage] && o.odds < 0.75) up(2) // lane z3
  const last = c.rents === undefined && c.houses === 1 && c.free === 0 && !c.others.some((v) => v.houses > 0)
  if (key === K.GiveMaster) up(1)
  if (key === K.LetOfficeGo && bits(c.offices).length === NET.control - 1) up(2)
  if (key === K.Bide) {
    if (c.stage >= NetStage.Known) up(3)
    else if (c.raid > 0) up(last ? 3 : c.stage >= NetStage.Missing ? 2 : 1)
    else if (c.stage >= NetStage.Missing) up(2)
    if (c.exposure >= NET.steps[2] && c.stage < NetStage.Known) up(2)
    else if (c.stage < NetStage.Known && c.exposure >= NET.steps[c.stage]) up(1)
    if (kind === D.NetTaken) up(c.exposure + NET.xTalk >= NET.known ? 3 : 2)
    if (kind === D.NetInformer) up(c.exposure + NET.xBetray >= NET.known ? 2 : 1)
    if (kind === D.NetTarget) up(1)
    if (kind === D.NetLedger) up(info < 1 ? 2 : 1)
  }
  return RISK[g]
}

/** Where exposure is heading, in words. */
export function aheadWords(c: Pick<NetCard, 'exposure' | 'ahead' | 'raid' | 'stage'>): string {
  if (c.stage >= NetStage.Known) return 'the order is signed'
  const next = NET.steps[c.stage], names = ['questions begin', 'a house is watched', 'people are taken', 'the crown knows']
  const to = `heading for ${exp(c.ahead)} in 5 years`
  return `${to}; ${names[c.stage]} at ${next}${c.raid > 0 ? `; a raid next year: ${pct(c.raid)}` : ''}`
}
const STAGE_WORD: readonly string[] = ['nobody is looking for us', 'questions are asked', 'a house is watched', 'people are taken', 'the crown knows']

export interface NetPanel {
  coin: string
  /** "+6 a year" and, when losing, the years left. */
  flow: string
  /** A year's gain or loss, in marks (as the flow says). */
  net: number
  losing: boolean
  /** The covert arm waits only for coin (the back room's text names the price). */
  saving: boolean
  /** The realm the card is about ('' none), exposure 0..100 (the bar), and the words. */
  realm: string
  exposure: number
  exposureText: string
  /** The hunt there: 0 none .. 4 the crown knows (NetStage), and its word. */
  stage: number
  stageText: string
  /** The offices of the realm: each named, who holds it for us and how they are; the count, and what rules. */
  offices: { name: string; ours: boolean; who: string; mood: string }[]
  officesText: string
  houses: string
  /** lane v10house: the house's own line: an order's belief, a duke's land (null: none). */
  own?: { label: string; value: string; text: string; bad: boolean }
  others: string[]
  low: string
}

/** The network's panel at decision d (-1: the last one): what the decision screen shows in place of the Authority meter. */
export function netPanel(h: History, d = -1): NetPanel | null {
  const N = networkOf(h)
  const c = N ? (d >= 0 ? netCardAt(h, d) : N.cards[N.cards.length - 1]) : null
  if (!c || !N) return null
  const y = h.seat!.decisions.year[c.d], net = Math.round(c.income - c.upkeep) || 0, n = bits(c.offices).length, left = net < 0 ? c.coin / -net : Infinity
  const held = N.held.find((x) => x.polity === c.polity && x.from <= y && (x.to < 0 || x.to > y))
  const mine = oursAt(h, c.polity, y), ear = mine.find((x) => x.role === 5), own = ownLine(h, c, y)
  return {
    ...(own ? { own } : {}), // lane v10house
    coin: marks(c.coin),
    flow: (c.hoard ?? 0) >= 0.3 ? `${net >= 0 ? '+' : '−'}${n0(Math.abs(net))} a year, too much to hide` : net === 0 ? 'breaking even' : `${net > 0 ? '+' : '−'}${n0(Math.abs(net))} a year${left < 30 ? `, ${left < 1 ? 'under a year' : `${Math.floor(left)} year${Math.floor(left) === 1 ? '' : 's'}`} left` : ''}`,
    net, saving: c.strike > c.coin, losing: net < 0,
    realm: c.polity >= 0 ? realm(h, c.polity) : '',
    exposure: Math.min(NET.known, c.exposure),
    exposureText: c.polity >= 0 ? `${exp(c.exposure)} of ${NET.known}, ${aheadWords(c)}` : 'no crown rules here to ask questions',
    stage: c.stage, stageText: c.friend ? 'the throne is a friend' : c.stage === NetStage.Watched ? (c.watched >= 0 ? `they watch ${houseName(h, c.watched, y)}` : 'they are looking for our next door') : STAGE_WORD[c.stage],
    offices: OFFICE_WORD.slice(0, 5).map((name, i) => { const x = mine.find((v) => v.role === i); return { name, ours: (c.offices & (1 << i)) !== 0, who: x ? personName(h, x) : '', mood: x ? moodWords(x) : '' } }),
    officesText: `${n} of 5${n >= NET.control ? `: we rule the realm${held && held.ruled < 0 ? `, year ${Math.min(NET.ruleYears, y - held.from)} of ${NET.ruleYears}` : ''}` : ` (${NET.control} rule the realm)`}`,
    houses: `${num(c.houses)} house${c.houses === 1 ? '' : 's'}${c.houses === 0 && (c.free > 0 || c.others.some((o) => o.houses > 0)) ? ' here' : ''}${(c.pay ?? 0) >= 0.5 ? `; our people cost ${n0(c.pay!)} a year` : ''}${ear ? `; ${personName(h, ear)}${ear.mood === NetMood.Taken ? ' is taken' : ` listens at court${moodWords(ear) ? ` (${moodWords(ear)})` : ''}`}` : ''}${c.exile >= 0 ? `; shut out since ${c.exile}` : ''}`,
    others: [...c.others.map((o) => `${realm(h, o.polity)}: exposure ${exp(o.exposure)}${o.stage > 0 ? `, ${STAGE_WORD[o.stage]}` : ''}; ${num(o.houses)} house${o.houses === 1 ? '' : 's'}, ${bits(o.offices).length} of 5 offices`), ...(c.free > 0 ? [`Under no crown: ${num(c.free)} house${c.free === 1 ? '' : 's'}`] : [])],
    low: c.low >= 0 ? `Lying low until ${c.low}.` : '',
  }
}

// ---------- what came of it ----------

function logLine(h: History, l: SeatNetwork['log'][number]): string {
  const N = networkOf(h)!, q = realm(h, l.polity)
  const house = l.a >= 0 ? houseName(h, l.a, l.year) : 'a house'
  const t = l.a >= 0 ? N.ties[l.a] : undefined, x = l.a >= 0 ? personOf(h, l.a) : null, n = x ? personName(h, x) : 'one of ours', role = x ? OFFICE_WORD[x.role] : ''
  const tx = t ? personOf(h, t.who) : null
  switch (l.kind) {
    case NetLog.Opened: return `${house} opened its doors`
    case NetLog.Closed: return l.b === VenueEnd.Raided ? `${house} was shut by the authorities` : l.b === VenueEnd.TownGone ? `${house} went with its town` : l.b === VenueEnd.Starved ? `${house} was closed for want of coin` : `${house} was closed`
    case NetLog.Informer: return l.b === 1 ? `${n} at the court of ${q} began to talk to us` : l.b === 2 ? `${n}, our ${role} in ${q}, told the crown what they knew` : l.b === 6 ? `${n} got back into ${q}, and listens there for us` : ''
    case NetLog.Left: return x ? endWords(h, x, l.b) : ''
    case NetLog.Tied: return tx ? `${personName(h, tx)}, ${OFFICE_WORD[tx.role]} of ${q}, is ours` : `an official of ${q} is ours`
    case NetLog.Refused: return l.b === 1 ? `somebody else was named ${OFFICE_WORD[l.a]} of ${q}` : `${n}, the ${role} of ${q}, ${N.origin === 0 || N.origin === undefined ? 'would not be bought' : 'said no'}, and spoke of it: that door is shut until ${l.year + NET.doorYears}`
    case NetLog.TieLost: return tx ? endWords(h, tx, l.b) : ''
    case NetLog.Struck: return `${l.b & 1 ? `${rulerOf(h, l.a)} of ${q} died suddenly` : `${rulerOf(h, l.a)} of ${q} lives; the attempt failed`}, ${l.b & 2 ? 'and it was traced to us' : 'and no one could say who was behind it'}`
    case NetLog.Silence: return `the questions in ${q} grew fewer (exposure −${l.a}, some of it only for a while)`
    case NetLog.LowBegan: return `our people in ${q} kept their heads down`
    case NetLog.Sold: return `what we knew of ${q} brought ${marks(l.a)}`
    case NetLog.Raid: return `the authorities of ${q} raided ${raided(h, l)}, and took ${marks(l.b)}`
    case NetLog.Crackdown: return `the crown of ${q} shut every house we had there and took ${marks(l.b)}`
    case NetLog.Hunter: return `${rulerOf(h, l.a)} of ${q} began to hunt us`
    case NetLog.Control: return `${q} is ruled from our back room`
    case NetLog.ControlLost: return `our hold on ${q} was lost`
    case NetLog.Ruled: return `${NET.ruleYears} years behind the throne of ${q}`
    case NetLog.Pulled: return [`${q} was led toward war`, `${q} sent envoys for peace`, `the lords and towns of ${q} were given gold`, `${q} raised its levy, and our share came quietly`, `${q} has an heir of our choosing`, `${q} sent for its friends`, `the masons went to work in ${q}, and sent us the first cart of coin`][l.a] ?? ''
    case NetLog.Stage: return l.a > l.b ? [`questions were asked about us in ${q}`, `questions were asked about us in ${q}`, `one of our houses in ${q} was watched`, `the hunt in ${q} came close enough to take people`, `the crown of ${q} came to know of us`][l.a] : l.a === 0 ? `nobody in ${q} asked about us any more` : `the hunt in ${q} fell back a step`
    case NetLog.Known: return ''
    case NetLog.Taken: return `${n}, our ${role} in ${q}, was taken`
    case NetLog.Saved: return l.b === 1 ? `${n} was home by morning, and is ours for life` : l.b === 2 ? `${n} said nothing, and is resting in the country` : `it went wrong, and ${n} was not seen again`
    case NetLog.CutLoose: return `${n} was left to it, and the others noticed`
    case NetLog.Mood: return l.b === NetMood.Calm ? `${n}, our ${role} in ${q}, got no answer, and has stopped asking` : l.b === NetMood.Afraid ? `${n}, our ${role} in ${q}, was afraid` : `${n}, our ${role} in ${q}, wanted more`
    case NetLog.Answered: { const how = l.b >> 1, well = (l.b & 1) === 1; return [`${n} was paid, and stayed`, well ? `${n} believed us` : `${n} did not believe us`, `${n} took it badly`, `${n} slept better`, `${n} went to the country`, well ? `${n} held` : `${n} did not hold, and went to the crown`, `${n} was let go`][how === NetAnswer.LetGo ? 6 : how] ?? '' }
    case NetLog.Emptied: return `they searched ${house}, and found ${N.tales ? CHEESE[N.log.filter((x) => x.kind === NetLog.Emptied && x.year < l.year).length % CHEESE.length] : 'cheese'}`
    case NetLog.Given: return `${n} was called the master of it all, and the hunt fell back`
    case NetLog.Fled: return `we left ${q} in one night, by the river`
    case NetLog.Returned: return `the family’s name was painted over the door in ${q} again`
    case NetLog.Friend: return l.b === 2 ? `one of ours has the crown of ${q}` : l.b === 1 ? `the heir we named, ${rulerOf(h, l.a)}, has the crown of ${q}` : `${rulerOf(h, l.a)} of ${q} knows who came to the coronation`
    case NetLog.WarEnded: return l.b === -2 ? `the war we had wanted of ${q} never came` : l.b === 1 ? `${q} won the war we led it to` : l.b === -1 ? `${q} lost the war we led it to` : `the war we led ${q} to ended with nothing won`
    case NetLog.After: return ['those who knew too much live by the sea now', 'the court was looked over while it wept', '', 'nobody of ours was seen near the palace', `${marks(l.a)} of the spoils came to us`, 'the spoils went where they should, and it was noticed'][l.b] ?? ''
    case NetLog.Turned: return `we turned to ${q}`
    case NetLog.Approach: if (l.b === 2) return `${n}, the ${role} of ${q}, ${x?.owes !== undefined ? 'who owed us a kindness' : 'on whom we had a paper'}, is gone from the office`; return l.b === 1 ? `a friend of a friend has asked ${n}, the ${role} of ${q}, to supper` : `${n}, the ${role} of ${q} we were getting to know, is gone from the office`
    case NetLog.RulerDied: return `${rulerOf(h, l.a)} of ${q} ${reignEndWords(h, l.a)}`
    case NetLog.Noble: return nobleLogLine(h, l) // lane v10house
    case NetLog.Lamp: return `${n}, our ${role} in ${q}, has stopped believing`
    case NetLog.Grown: return `${q} is ${['a small realm', 'a kingdom', 'an empire'][l.a]} now: its officials, its silence and its rulers cost us ${l.b >= 0 ? 'more' : 'less'} (about ${marks(Math.abs(l.b))} a year ${l.b >= 0 ? 'more' : 'less'} for our people there)`
    case NetLog.Tale: { const w = N.tales?.[l.a]; return w ? doorDone(h, w, l.b, l.year) : '' }
    case NetLog.Hosted: return l.a === 0 ? `${q} talked about our great evening for a month` : 'the town has something new, with our name on it in small letters'
    case NetLog.BackedCrown: return `${rulerOf(h, l.a)}, for whom we once poured first, has the crown of ${q}`
    case NetLog.BackedLost: return `${rulerOf(h, l.a)} has the crown of ${q}, and remembers for whom we poured first`
    case NetLog.HeirPassed: return l.b === 1 ? `${namedHeir(h, l.polity, l.year)}, whom we had named heir to ${q}, is dead` : `${namedHeir(h, l.polity, l.year)}, whom we had named heir to ${q}, was passed over`
  }
  return ''
}

/** The house a raid shut. */
function raided(h: History, l: SeatNetwork['log'][number]): string {
  const x = networkOf(h)!.log.find((y) => y.kind === NetLog.Closed && y.year === l.year && y.polity === l.polity && y.b === VenueEnd.Raided)
  return x ? houseName(h, x.a, l.year) : 'the house they had watched'
}

/** What came of the player's choices after `since` and up to `year`: "You chose ...: ...". */
export function netCallbacks(h: History, since: number, year: number): { d: number; text: string }[] {
  const N = networkOf(h), S = h.seat?.decisions
  if (!N || !S) return []
  const by = new Map<number, string[]>()
  for (const l of N.log) {
    if (l.d < 0 || l.year <= since || l.year > year || S.chosen[l.d] < 0 || l.kind === NetLog.Turned) continue
    const line = logLine(h, l)
    if (line) by.set(l.d, [...(by.get(l.d) ?? []), line])
  }
  return [...by].map(([d, xs]) => { const label = netOptionLabel(h, d, S.chosen[d]) ?? 'act'; return { d, text: `${S.deferred[d] ? 'The elders chose' : 'You chose'} “${label}”: ${xs.join('; ')}.` } })
}
/** The heir we last had named in q by year y. */
function namedHeir(h: History, q: number, y: number): string {
  const l = [...networkOf(h)!.log].reverse().find((x) => x.kind === NetLog.Pulled && x.a === NetPull.Heir && x.polity === q && x.year <= y && x.d >= 0)
  const c = l ? netCardAt(h, l.d) : null, o = l && c ? c.options[h.seat!.decisions.chosen[l.d]] : undefined, r = c && c.reign >= 0 ? h.rulers?.[c.reign] : undefined
  return o && r ? heirName(h, r.dynasty, o.at, o.detail === 1) : 'the heir'
}
/** The heir we named, crowned: under the name they were named by, and the one they reign by. */
function crownedAs(h: History, q: number, reign: number, y: number): string {
  const was = namedHeir(h, q, y), r = h.rulers?.[reign]
  return was === 'the heir' || !r || was === r.name ? 'The heir we named was crowned' : `${was}, whom we named heir, was crowned as ${rulerTitle(r)}`
}
/** News told in its own right: a realm lost, the end of a ruler who mattered to us, what became of the heir we named. */
const isBig = (l: SeatNetwork['log'][number]): boolean => l.kind === NetLog.ControlLost || l.kind === NetLog.Control || (l.kind === NetLog.RulerDied && l.b > 0) || l.kind === NetLog.HeirPassed || (l.kind === NetLog.Friend && l.b !== 3) || l.kind === NetLog.BackedCrown || l.kind === NetLog.BackedLost
/** Those of `since`..`year` (what the card itself is about is left to it). */
export function netBig(h: History, d: number, since: number, year: number): { year: number; result: 'won' | 'lost' | 'drawn'; title: string; text: string; d: number }[] {
  const N = networkOf(h), S = h.seat!.decisions
  if (!N) return []
  const own = S.kind[d] === D.NetAftermath ? S.info?.[d] ?? -1 : -1
  const crowned = (l: SeatNetwork['log'][number]): boolean => N.log.some((x) => ((x.kind === NetLog.Friend) || x.kind === NetLog.BackedCrown || x.kind === NetLog.BackedLost) && x.b !== 3 && x.polity === l.polity && x.year === l.year)
  return N.log.filter((l) => isBig(l) && l.year > since && l.year <= year && !(l.polity === S.subject[d] && ((l.kind === NetLog.Control && own === NetDeed.HoldWon) || (l.kind === NetLog.ControlLost && own === NetDeed.HoldLost) || (l.kind === NetLog.RulerDied && own >= 0 && own < NetDeed.HoldLost && l.a === struckAt(h, d))))).map((l) => {
    const q = realm(h, l.polity), base = { year: l.year, d: -1 }, now = h.rulers?.find((r) => r.predecessor === l.a && r.polity === l.polity), next = now && !crowned(l) ? ` ${rulerTitle(now)} follows.` : ''
    if (l.kind === NetLog.Control) return { ...base, result: 'won' as const, title: `${q} is ours`, text: `In ${l.year} the fourth of its great offices came to us. The crown is where it was; the decisions are not.` }
    if (l.kind === NetLog.ControlLost) return { ...base, result: 'lost' as const, title: `${q} is ours no longer`, text: `The empty chair stood too long, and in ${l.year} our hold on the realm was lost. ${lostLately(h, l.polity, l.year)}`.trim() }
    if (l.kind === NetLog.HeirPassed) { const who = namedHeir(h, l.polity, l.year); return { ...base, result: 'lost' as const, title: `${who} will not reign`, text: l.b === 1 ? `${who}, whom we had named heir to ${q}, died in ${l.year}, before the throne came. We may name another.` : `${who}, whom we had named heir to ${q}, was passed over in ${l.year}. Another has the crown, and owes us nothing.` } }
    if (l.kind === NetLog.BackedCrown) return { ...base, result: 'won' as const, title: `${rulerOf(h, l.a)} has the crown of ${q}`, text: `In ${l.year} the throne went to someone who once sat at our table, and whose glass we filled first. This ruler will not hunt us.` }
    if (l.kind === NetLog.BackedLost) return { ...base, result: 'lost' as const, title: `${rulerOf(h, l.a)} has the crown of ${q}`, text: `In ${l.year} the throne went to the other one at that table, who had to wait for the wine, and remembers it. People at court have begun to say our name.` }
    if (l.kind === NetLog.Friend) return { ...base, result: 'won' as const, title: `${rulerOf(h, l.a)} has the crown of ${q}`, text: l.b === 1 ? `${crownedAs(h, l.polity, l.a, l.year)} in ${l.year}, and knows whose word it was. This ruler will not hunt us.` : `One of ours was crowned in ${l.year}. It is a strange thing to have paid for a crown’s first pair of boots. This ruler will not hunt us.` }
    const who = rulerOf(h, l.a), was = l.b & 1 ? 'We had a friend on that throne, and have one no longer.' : l.b & 4 ? 'We had tried it ourselves once. In the end nobody needed us.' : l.b & 2 ? 'The hunt was theirs, and may go with them.' : 'It was they who nailed our doors shut.'
    return { ...base, result: l.b & 1 ? 'lost' as const : 'drawn' as const, title: `${who} is gone`, text: `${who} of ${q} ${reignEndWords(h, l.a)} in ${l.year}. ${was}${next}` }
  }).slice(-2)
}
/** What befell the network after `since` and up to `year`, not of a choice (what a card tells anyway is left to it). */
export function netNews(h: History, since: number, year: number): string[] {
  const N = networkOf(h)
  // (told once: the raid tells the house it shut, and what happened to a person tells that they are gone)
  const left = (l: SeatNetwork['log'][number]): boolean => N!.log.some((x) => (x.kind === NetLog.Fled || x.kind === NetLog.Crackdown) && x.year === l.year && x.polity === l.polity)
  const twice = (l: SeatNetwork['log'][number]): boolean => (l.kind === NetLog.Closed && (l.b === VenueEnd.Raided || (l.b === VenueEnd.Closed && left(l)))) || (l.kind === NetLog.Stage && l.a === 0 && left(l)) || (l.kind === NetLog.Stage && l.a > l.b) || ((l.kind === NetLog.TieLost || l.kind === NetLog.Left) && (l.b === TieEnd.Betrayed || l.b === TieEnd.CutLoose || l.b === TieEnd.Given || (l.b === TieEnd.Purged)))
  return N ? N.log.filter((l) => l.d < 0 && !twice(l) && l.year > since && l.year <= year && l.kind !== NetLog.Opened && l.kind !== NetLog.Known && !(l.kind === NetLog.Mood && l.b !== NetMood.Calm) && !isBig(l)).map((l) => [l.year, logLine(h, l)] as const).filter(([, t]) => t !== '').map(([y, t]) => `${y}: ${t}.`) : []
}

/** The ending of the hand behind the throne, for a hold that reached NET.ruleYears after `since` and up to `year` (null: none). */
export function netRuled(h: History, since: number, year: number): { title: string; text: string } | null {
  const N = networkOf(h)
  const x = N?.held.find((y) => y.ruled > since && y.ruled <= year && !N.held.some((z) => z !== y && z.polity === y.polity && z.ruled >= 0 && z.ruled < y.ruled)) // (once a realm)
  if (!N || !x) return null
  const q = realm(h, x.polity), strikes = N.log.filter((l) => l.kind === NetLog.Struck && l.b & 1 && l.year <= year).length
  const mine = oursAt(h, x.polity, x.ruled).filter((p) => p.role < 5).map((p) => `${personName(h, p)} the ${OFFICE_WORD[p.role]}`)
  const lost = N.people.filter((p) => p.end === TieEnd.CutLoose || p.end === TieEnd.Given).map((p) => personName(h, p))
  const pulled = N.log.filter((l) => l.kind === NetLog.Pulled && l.polity === x.polity && l.year <= year)
  const wars = pulled.filter((l) => l.a === NetPull.War).length
  return {
    title: isOrderHouse(h) ? `The lamp behind the throne of ${q}` : `The hand behind the throne of ${q}`,
    text: `For ${NET.ruleYears} years no one has sat in judgement, struck a coin or raised an army in ${q} without a word from the back room of ${houseWords(h)}. It took ${x.ruled - h.seat!.seat.from} years.${mine.length && !isOrderHouse(h) ? ` ${cap(list(mine))} took the bows.` : ''}${wars > 0 ? ` ${cap(num(wars))} war${wars === 1 ? ' was' : 's were'} fought because you nodded.` : ''} ${strikes > 0 ? `${cap(strikes === 1 ? 'one ruler' : `${num(strikes)} rulers`)} died suddenly on the way.` : 'No ruler died for it.'}${lost.length ? ` Nobody mentions ${list(lost.slice(0, 3))}.` : ''}${isOrderHouse(h) ? orderRuled(h, q, mine.length ? cap(list(mine)) : '') : isDukeHouse(h) ? dukeRuled(h) : ''} The chronicles name only the crown.`,
  }
}
/** The end of a broken network. */
export function netBrokenWords(h: History): string {
  const N = networkOf(h)
  if (!N) return 'no network could be founded there'
  if ((nobleOf(h)?.retired ?? -1) >= 0) return `${retiredWords(h)}, ${h.seat!.lostYear - h.seat!.seat.from} years after the first of our houses opened`
  if ((nobleOf(h)?.attainted ?? -1) >= 0) return `${attaintedWords(h)}, ${h.seat!.lostYear - h.seat!.seat.from} years after the first of our houses opened` // lane v10house
  const last = [...N.log].reverse().find((l) => l.kind === NetLog.Closed)
  const why = last && last.b === VenueEnd.Raided ? 'the authorities shut the last house' : last && last.b === VenueEnd.Starved ? 'the last house closed for want of coin' : last && last.b === VenueEnd.TownGone ? 'the last house went with its town' : 'the last house was closed'
  return `${why}, ${h.seat!.lostYear - h.seat!.seat.from} years after the first opened`
}
/** The loss, told: how it ended, what undid it, what it had been. */
export function netEpilogue(h: History): string {
  const N = networkOf(h), S = h.seat!
  if (!N) return ''
  const y = S.lostYear, out: string[] = [`In ${y} ${netBrokenWords(h)}.`]
  const struck = N.log.filter((l) => l.kind === NetLog.Struck), known = [...N.log].reverse().find((l) => l.kind === NetLog.Stage && l.a === NetStage.Known)
  const crack = [...N.log].reverse().find((l) => l.kind === NetLog.Crackdown)
  if (crack && known) {
    const traced = struck.filter((l) => l.polity === crack.polity && l.b & 2 && known.year - l.year <= 6).pop()
    const talked = N.log.filter((l) => l.kind === NetLog.Informer && l.b === 2 && l.polity === crack.polity && known.year - l.year <= 6).pop()
    const who = talked ? personOf(h, talked.a) : null
    out.push(traced ? `What undid us was ${traced.b & 1 ? `the death of ${rulerOf(h, traced.a)}` : `the attempt on ${rulerOf(h, traced.a)}`} in ${traced.year}: it was traced.` : who ? `What undid us was ${personName(h, who)}, who talked in ${talked!.year}.` : `Nobody betrayed us. We were simply seen too often in ${realm(h, crack.polity)}.`)
    out.push(`The crown knew for a year before it came.`)
  }
  else {
    const raid = [...N.log].reverse().find((l) => l.kind === NetLog.Raid)
    let since = -1
    if (raid) for (const l of N.log) if (l.kind === NetLog.Stage && l.polity === raid.polity) since = l.a === 0 ? -1 : since < 0 ? l.year : since
    if (raid && since >= 0) out.push(`They had been asking about us in ${realm(h, raid.polity)} since ${since}, and took the doors one at a time.`)
  }
  const best = N.held.reduce((m, x) => Math.max(m, (x.to < 0 ? y : x.to) - x.from), 0), top = N.held.find((x) => (x.to < 0 ? y : x.to) - x.from === best)
  out.push(`We had opened ${num(N.venues.length)} house${N.venues.length === 1 ? '' : 's'} and bought ${num(N.ties.length)} official${N.ties.length === 1 ? '' : 's'}${top ? `, and ruled ${realm(h, top.polity)} for ${best} year${best === 1 ? '' : 's'}${N.log.some((l) => l.kind === NetLog.ControlLost && l.polity === top.polity && l.year > top.to && l.year <= top.to + NET.slipYears) ? `, until a chair fell empty in ${top.to}` : ''}` : ''}.`)
  const caught = N.people.filter((x) => x.to >= y - 1 && (x.end === TieEnd.Purged || x.end === TieEnd.Taken)).map((x) => personName(h, x))
  if (caught.length) out.push(`${cap(list(caught.slice(0, 4)))} did not get out.`)
  if (isOrderHouse(h)) out.push(orderBroken(h).trim())
  if ((nobleOf(h)?.retired ?? -1) >= 0) out.push(retiredEpilogue(h))
  if ((nobleOf(h)?.attainted ?? -1) >= 0) out.push(attaintedEpilogue(h)) // lane v10house
  return out.join(' ')
}

// ---------- the chronicle ----------

export const isNetOrderKind = (k: number): boolean => (k >= OrderKind.NetVenue && k <= OrderKind.NetHost) || k === OrderKind.NetBribe || k === OrderKind.NetSellIntel || (k >= OrderKind.NetCutLoose && k <= OrderKind.NetAfter)
/** The chronicle's line for a network order (k: its row in History.orders): what came of it, hedged; the choice's own line says the rest. */
export function netOrderStory(h: History, k: number): string {
  const o = h.orders?.[k]
  if (!o) return 'A matter of the house'
  let d = -1
  for (let j = k - 1; j >= 0 && h.orders![j].year === o.year; j--) if (h.orders![j].kind === OrderKind.Choice) { d = (h.orders![j].target ?? -8) >> 3; break }
  const l = networkOf(h)?.log.find((x) => x.d === d && x.year === o.year)
  return (l && cap(logLine(h, l))) || 'A matter of the house'
}
/** A network choice in the chronicle's register. */
export function netChoiceWords(h: History, d: number, option: number, deferred: boolean): string | null {
  const label = netOptionLabel(h, d, option)
  if (label === null) return null
  const key = h.seat!.decisions.optKey[h.seat!.decisions.optStart[d] + option]
  const t = key === K.Approach ? `get to know ${label}` : lc(label)
  return deferred ? `In the back room, the elders of the house settled it: ${t}` : `In the back room it was decided: ${t}`
}
