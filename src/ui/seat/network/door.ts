// network (lane z3, link version 7): the words of the first act (sim/history/network/door.ts): someone at the door, a season at court, what coin is for, what
// kind of house it is. DOM-free. Same register as words.ts: the houses are places to drink, play, eat and hear music; figures are the card's own.
import { DecisionKind, NetTaleId as T, NetWantKind as Want, NetWay, NetWeakKind as Weak, SeatOptionKey as K } from '../../../contract.ts'
import type { History, NetAsk, NetCard, NetPerson, NetTale } from '../../../contract.ts'
import { NET, OPEN } from '../../../sim/history/network/params.ts'
import { polityWord, townWord } from '../seatFormat.ts'
import { rulerTitle } from '../throne/callbacks.ts'
import { oddsPct } from '../throne/hudModel.ts'
import { hash, heirName } from '../throne/heirs.ts'
import { DETAILS, HARES, LATER, OPENINGS, RETURNS, type Cast } from './openings.ts'
import { dukeAsk, dukeHow, dukeLabel, dukeNote, dukeSeason, dukeSees, houseTaleDone, houseTaleLabel, houseTaleNote, houseTaleTitle, houseTaleWait, houseTaleWords, isHouseTale, lampSeason, landAt, orderNote } from './house.ts' // lane v10house
import { ORDER_PRESS, ORDER_PROMISE, faithOf, isOrderHouse, orderSeason, orderSees } from './order.ts'
import { OFFICE_WORD, ageOf, originWords, personName, personOf } from './people.ts'

type Opt = NetCard['options'][number]
const n0 = (x: number): string => Math.round(x).toLocaleString('en-US')
const marks = (x: number): string => `${n0(x)} mark${Math.round(x) === 1 ? '' : 's'}`
const exp = (x: number): string => n0(Math.min(NET.known, Math.max(0, x)))
const list = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const HOUSES = ['tavern', 'gaming house', 'wine house', 'music house']

export const taleAt = (h: History, info: number): NetTale | null => h.seat?.network?.tales?.[info >> 1] ?? null

interface Players extends Cast { p: NetPerson | null; /** Which of the story's openings is told. */ v: number }
/** One of three: other in another game (the town and the year it was founded), and other when the story is told again. */
function opening(h: History, t: NetTale): number {
  const all = h.seat?.network?.tales ?? [], i = all.indexOf(t)
  return (telling(h, t) + all.slice(0, Math.max(0, i)).filter((x) => x.id === t.id).length) % 3
}
/** Where a story's wording begins: from link version 8 by the world and the kind of house as well, not the town and the year alone. */
function telling(h: History, t: NetTale): number {
  const s = h.seat!.seat, N = h.seat!.network
  return N?.telling === undefined ? hash(s.id + 3, s.from, t.id + 11) : hash(hash(s.id + 3, N.telling, (N.origin ?? 0) + 5), s.from, t.id + 11)
}
/** lane v8a: the sentence that goes with the opening ('' in older links). */
function detail(h: History, t: NetTale, second: boolean, c: Players): string {
  const xs = (second ? LATER : DETAILS)[t.id]
  if (h.seat!.network?.telling === undefined || xs === undefined) return ''
  const all = h.seat!.network.tales ?? [], n = all.slice(0, Math.max(0, all.indexOf(t))).filter((x) => x.id === t.id).length
  return ` ${xs[(Math.floor(telling(h, t) / 3) + n) % xs.length](c)}`
}
function cast(h: History, t: NetTale, year: number, reign = -1): Players {
  const p = personOf(h, t.who), p2 = personOf(h, t.who2), r = reign >= 0 ? h.rulers?.[reign] : undefined
  const V = h.seat!.network!.venues.filter((v) => v.town === t.town && v.opened <= t.year && (v.closed < 0 || v.closed > t.year))
  const S = h.settlements.length, k = Math.min(h.snapshotCount - 1, Math.ceil(year / h.snapshotInterval)), holder = t.from >= 0 ? h.polity[k * S + t.from] ?? -1 : -1
  return {
    v: opening(h, t), p, x: p ? personName(h, p) : 'someone', age: p ? ageOf(p, year) : 40, o: p ? OFFICE_WORD[p.role] ?? '' : '', y: p2 ? personName(h, p2) : 'someone', yo: p2 ? OFFICE_WORD[p2.role] ?? '' : '',
    q: t.polity >= 0 ? polityWord(h, t.polity) : 'the realm', town: townWord(h, t.town, year), foe: t.foe >= 0 ? polityWord(h, t.foe) : 'the enemy',
    a: t.house >= 0 ? heirName(h, t.house, t.born, t.female) : '', b: t.house >= 0 ? heirName(h, t.house, t.born2, t.female2) : '', aa: year - t.born, ba: year - t.born2,
    from: t.from >= 0 ? townWord(h, t.from, year) : '', now: holder >= 0 ? polityWord(h, holder) : 'its new masters', ruler: r ? rulerTitle(r) : 'the crown', house: HOUSES[V[t.id === T.Singer ? 0 : V.length - 1]?.kind ?? 0], // (a singer has filled the oldest of them, not one that opened this year)
  }
}

export function doorTitle(h: History, t: NetTale, second: boolean, year: number): string {
  if (isHouseTale(t.id)) return houseTaleTitle(h, t, year) // lane v10house
  const c = cast(h, t, year)
  switch (t.id) {
    case T.General: return second ? (t.chose === 0 ? `${c.x} pays for the wine` : `The tablecloth of ${c.x}`) : t.foe >= 0 ? `${c.x} drinks before the campaign` : `${c.x} fights the old battles`
    case T.Letter: return 'A pilgrim with a letter'
    case T.Heirs: return 'Two heirs at one table'
    case T.Name: return second ? `${c.x} comes back rich` : 'A debt that buys a name'
    case T.Singer: return 'The crown would like our singer'
    case T.Street: return 'The house across the street'
    case T.Book: return 'The clerk with the second book'
    case T.Strangers: return second ? `${c.x} has a letter from home` : `A family from ${c.from}`
    case T.Watcher: return 'The clerk who watches us'
    case T.Creditor: return 'The one who bought our bills'
    case T.Favour: return 'A parcel for one week'
    case T.Wedding: return 'A wedding with no roof'
  }
  return 'Someone at the door'
}

export const doorWords = (h: History, t: NetTale, second: boolean, year: number, reign: number, card?: NetCard): string => (isHouseTale(t.id) ? houseTaleWords(h, t, year, card)
  : storyWords(h, t, second, year, reign) + detail(h, t, second, cast(h, t, year, reign)) + orderSees(h, t.id, second) + dukeSees(h, t.id, second)) // (lane v10house: its own stories, and what a duke makes of the others)
function storyWords(h: History, t: NetTale, second: boolean, year: number, reign: number): string {
  const c = cast(h, t, year, reign), who = c.p ? originWords(h, c.p) : ''
  const other = (second ? RETURNS : OPENINGS)[t.id] ?? [], n = c.v % (other.length + 1)
  if (n > 0) return other[n - 1](c, t, who)
  if (second) switch (t.id) {
    case T.General: return t.chose === 0
      ? `${c.x} comes in by the front door, sober, and sits down at the same table. “I am told that I said nothing here, that night in ${t.year}. I would like to know what that costs.”`
      : `The tablecloth has lain in our chest since ${t.year}. ${c.x} is still ${c.o} of ${c.q}, and has begun to ask the laundry about it.`
    case T.Name: return `${c.x}, whose debt we tore up in ${t.year}, has come home from ${year - t.year} years at sea with a cargo of pepper and one creditor left. The first visit was to us. There is a purse on the table, and the hand on it is not in a hurry to let go.`
    case T.Strangers: return `${c.from} is quiet now, under ${c.now}. The inn still stands, with nobody in it, and ${c.x}, ${c.age}, still has the key. The cart is packed. “You hid us in ${t.year},” says ${c.x}. “What shall I do for you there?”`
  }
  switch (t.id) {
    case T.General: return t.foe >= 0
      ? `${c.x}, ${c.age}, ${who || `${c.o} of ${c.q}`}, has had our corner table for six nights. The army marches against ${c.foe} on Thursday. Tonight the whole campaign was drawn on our tablecloth: the hills in gravy, the river in red wine.`
      : `There is no war, and that is the trouble. ${c.x}, ${c.age}, ${who || `${c.o} of ${c.q}`}, has won every old battle again on our tablecloth, in gravy, and then written underneath what the crown owes the army.`
    case T.Letter: return `A pilgrim took a fever in our back room, and died on Sunday, very politely. Sewn into the coat was a sealed letter for ${c.x}, ${c.o} of ${c.q}. The seal is a private one. Whoever wrote the name was in a hurry, or in tears.`
    case T.Heirs: return `${c.a}, ${c.aa}, whom the law would crown next in ${c.q}, sat down by our window at eight. ${c.b}, ${c.ba}, whom it would not, came at nine and was shown to the only free chair. They have not spoken for two years. The whole room is watching the soup.`
    case T.Name: return `${c.x}, ${c.age}, comes of a family that was great when the walls of ${c.town} were new, and has lost more at our tables than the roof is worth. There is not much coin. There is the name, still cut in stone over the market gate, and ${c.x} has begun to wonder what it would fetch.`
    case T.Singer: return `${c.x}, ${c.age}, came to us out of the rain with one coat and forty songs, and since then the ${c.house} at ${c.town} is full by seven. Now the steward of ${c.ruler} is here, with a purse and very good manners: the court would like to hear those songs all year.`
    case T.Street: return `${c.x}, ${c.age}, has opened a door opposite ours in ${c.town}: the same hours, cheaper wine, a better sign. Half our regulars are over there, and too polite to tell us.`
    case T.Book: return `A young clerk of the treasury of ${c.q} stands in our kitchen with two ledgers under one coat. ${cap(c.ruler)} is shown the first. The second is in the hand of ${c.x}, the treasurer, and adds up differently. The clerk has not slept, and would like somebody else to have it.`
    case T.Strangers: return `${c.from} has fallen to ${c.now}. A family of five came through the gate of ${c.town} tonight with one cart and a clock. ${c.x}, ${c.age}, kept the inn there. The officer at our gate has been told to write down such people, and pays for names.`
    case T.Creditor: return `${c.x}, ${c.age}, has been to our baker, our brewer and the man who mends the roof, and bought what we owe them. Now ${c.x} sits in the warm corner at ${c.town}, orders the small beer, and looks at the ceiling as one looks at a horse.`
    case T.Favour: return `${c.x}, ${c.age}, would like to leave a parcel in our cellar for one week. It is not heavy, it does not smell, and it is nobody’s business. It is also paid for in advance, which is more than can be said of the candles.${t.who2 >= 0 ? ` The string is tied the way they tie it at the office of ${c.y}, the ${c.yo}.` : ''}`
    case T.Wedding: return `The roof of the guild hall has come down, and ${c.x}, ${c.age}, has two hundred guests, a bride and a roast ox standing in the rain at ${c.town}. Our tables, tonight, are empty.`
    case T.Watcher: return `${c.x}, ${c.age}, is paid by the crown to sit in our ${c.house} at ${c.town} and write down who comes. The pay is late, the wine is good, and tonight the notebook lies on the counter, open, and turned toward us.`
  }
  return ''
}

export function doorLabel(h: History, t: NetTale, n: number, year: number, o?: Opt): string {
  if (isHouseTale(t.id)) return houseTaleLabel(h, t, n, year, o) // lane v10house
  const c = cast(h, t, year)
  switch (t.id * 8 + n) {
    case T.General * 8: return `Take ${c.x} home, and say nothing`
    case T.General * 8 + 1: return 'Fold the tablecloth, and keep it'
    case T.General * 8 + 2: return `Sell the drawing to ${c.foe}`
    case T.General * 8 + 4: return t.chose === 0 ? `Ask ${c.x} to be ours` : `Show ${c.x} the tablecloth`
    case T.General * 8 + 5: return t.chose === 0 ? 'Ask only that the soldiers drink elsewhere' : `Burn it, with ${c.x} watching`
    case T.Letter * 8: return `Bring it to ${c.x}, unopened`
    case T.Letter * 8 + 1: return 'Read it, and seal it again'
    case T.Letter * 8 + 2: return `Sell it to ${c.y}, the ${c.yo}`
    case T.Heirs * 8: return `Pour for ${c.a}`
    case T.Heirs * 8 + 1: return `Pour for ${c.b}`
    case T.Heirs * 8 + 2: return 'Make them drink to each other'
    case T.Name * 8: return 'Take what coin there is'
    case T.Name * 8 + 1: return 'Take the name'
    case T.Name * 8 + 2: return `Take ${c.x} into our service`
    case T.Name * 8 + 3: return 'Tear up the debt'
    case T.Name * 8 + 4: return 'Take the purse'
    case T.Name * 8 + 5: return 'Ask for a word in the right ear'
    case T.Singer * 8: return `Let ${c.x} go, and write home often`
    case T.Singer * 8 + 1: return 'Name a price'
    case T.Singer * 8 + 2: return `Keep ${c.x} with us`
    case T.Street * 8: return `Buy ${c.x} out`
    case T.Street * 8 + 1: return 'Share the street'
    case T.Street * 8 + 2: return `Tell the tax clerk about ${c.x}`
    case T.Book * 8: return 'Buy the second book'
    case T.Book * 8 + 1: return 'Let the crown find it'
    case T.Book * 8 + 2: return `Give it back to ${c.x}`
    case T.Strangers * 8: return 'Hide them'
    case T.Strangers * 8 + 1: return 'Give them work'
    case T.Strangers * 8 + 2: return 'Give the officer the names'
    case T.Strangers * 8 + 4: return `Open the inn with ${c.x}`
    case T.Strangers * 8 + 5: return `Ask ${c.x} to listen there`
    case T.Watcher * 8: return `Pay ${c.x} better, and on time`
    case T.Watcher * 8 + 1: return `Help ${c.x} fill the notebook`
    case T.Watcher * 8 + 2: return `Offer ${c.x} a place with us`
    case T.Creditor * 8: return `Borrow from ${c.x}`
    case T.Creditor * 8 + 1: return `Sell ${c.x} a house`
    case T.Creditor * 8 + 2: return `Ask ${c.x} where the coin came from`
    case T.Favour * 8: return 'Take the parcel, and ask nothing'
    case T.Favour * 8 + 1: return 'Take it, and untie the string'
    case T.Wedding * 8: return 'Let them the house for three days'
    case T.Wedding * 8 + 1: return 'Open the doors, and send no bill'
  }
  return 'Answer'
}

const DEBT = (x: string): string => `Asked for something one day, ${x} says yes more often (${n0(100 * OPEN.owes)} points) and for about half the price.`
const PAPER = (x: string): string => `Shown it one day, ${x} says yes far more often (${n0(100 * OPEN.paper)} points), for a third of the price, and hates us a little.`
const FRONT: ReadonlySet<number> = new Set([T.Name * 8 + 1, T.Street * 8 + 1]), FAVOUR: ReadonlySet<number> = new Set([T.Heirs * 8 + 2, T.Wedding * 8 + 1])
export function doorNote(h: History, t: NetTale, n: number, o: Opt, c0: NetCard, year: number): string {
  // (lane v10house, AI play-test #10: what a second one of the same adds)
  const k = t.id * 8 + n, had = FRONT.has(k) && (c0.front ?? -1) >= year ? ` We draw less notice until ${c0.front} already: this makes it last longer, not count for more.` : FAVOUR.has(k) && (c0.favour ?? -1) >= year ? ` We have that until ${c0.favour} already: it is only renewed.` : ''
  return noteOf(h, t, n, o, c0, year) + had
}
function noteOf(h: History, t: NetTale, n: number, o: Opt, c0: NetCard, year: number): string {
  if (isHouseTale(t.id)) return houseTaleNote(h, t, n, o, c0, year) // lane v10house
  const c = cast(h, t, year, c0.reign), p = oddsPct
  const move = Math.abs(o.exposure - c0.exposure) >= 0.5 ? `Exposure ${exp(c0.exposure)} → ${exp(o.exposure)}.` : '', bad = o.traced >= 0 ? `exposure ${exp(o.traced)}` : ''
  const j = (...xs: string[]): string => xs.filter(Boolean).join(' '), year0 = o.yearly <= -0.5 ? `It costs about ${marks(-o.yearly)} a year.` : o.yearly >= 0.5 ? `It brings about ${marks(o.yearly)} a year.` : ''
  switch (t.id * 8 + n) {
    case T.General * 8: return j(`A cloak, a cart, and a friend who owes us a night.`, DEBT(c.x), 'In four years we may call it in.')
    case T.General * 8 + 1: return j('Gravy keeps.', PAPER(c.x), 'In four years we may use it.', move)
    case T.General * 8 + 2: return j(`${p(o.odds)} that nobody asks where it came from. If they do, ${c.x} is our enemy: ${bad}.`)
    case T.General * 8 + 4: return j(`${p(o.odds)} that the ${c.o} is ours from today, for nothing down.`, year0, t.chose === 0 ? `If not, we part as friends: ${bad}.` : `They will be colder for it. If not, they hate us: ${bad}.`)
    case T.General * 8 + 5: return j(move, c0.stage > 0 ? 'The hunt falls back a step.' : '', `${c.x} still owes us something.`)
    case T.Letter * 8: return j(DEBT(c.x))
    case T.Letter * 8 + 1: return j(`${p(o.odds)} that the seal looks whole. Then we know what ${c.x} would rather we did not.`, PAPER(c.x), `If it does not, ${c.x} is our enemy: ${bad}.`)
    case T.Letter * 8 + 2: return j(`${c.y} pays, and is in our debt. ${c.x} will hear of it, and be an enemy at court for as long as they serve.`, move)
    case T.Heirs * 8: return j(`Crowned one day, ${c.a} is a friend, and will not hunt us. If it is ${c.b}, they remember whose glass we filled.`)
    case T.Heirs * 8 + 1: return j(`Crowned one day, against the odds, ${c.b} is a friend, and will not hunt us. ${c.b} has cousins in the watch already.`, move, `If it is ${c.a}, they remember.`)
    case T.Heirs * 8 + 2: return j(`${p(o.odds)} that it ends in singing: for ${OPEN.favourYears} years the court thinks well of us (officials ${n0(100 * OPEN.favour)} points likelier, one more asked in a season). If not, it ends in the windows: ${bad}.`)
    case T.Name * 8: return 'They sell the horses. It is what debts are for.'
    case T.Name * 8 + 1: return `${landAt(h, year) !== null ? 'An old and honest name over the tavern doors, and it is not ours.' : 'Our doors are licensed under an old and honest name.'} For ${OPEN.frontYears} years our houses in ${c.q} draw two fifths less notice.`
    case T.Name * 8 + 2: return j(`They still dine at court twice a week, and are never asked why: an informer there, for no price.`, year0, move)
    case T.Name * 8 + 3: return j('Nothing for us today. Those who serve us see it, and are more ours for it.', `And ${c.x} is not the kind who forgets.`)
    case T.Name * 8 + 4: return 'It is three times what was owed.'
    case T.Name * 8 + 5: return j(`${c.x} dines with everyone now, and can make a question sound foolish.`, move)
    case T.Singer * 8: return j(`Nobody lowers their voice for a singer: an informer at court, for no price.`, year0, move)
    case T.Singer * 8 + 1: return 'Coin today, and a quieter house.'
    case T.Singer * 8 + 2: return j(`Full tables: about ${marks(o.yearly)} more a year, for ${OPEN.tradeYears} years.`, 'A crown that is told no looks twice.', move)
    case T.Street * 8: return j(`The ${HOUSES[o.detail] ?? 'house'} across the street is ours, cheaper than a new one.`, year0, move)
    case T.Street * 8 + 1: return `Two doors, the same faces, one cellar: whoever counts our guests must start again. For six years our houses in ${c.q} draw two fifths less notice.`
    case T.Street * 8 + 2: return j(`${p(o.odds)} that they are shut by spring, and their guests come home: about ${marks(o.yearly)} more a year, for ${OPEN.tradeYears} years. If not, ${c.x} tells the clerk about us: ${bad}.`)
    case T.Book * 8: return j('The clerk sleeps, and we have reading for the winter.', PAPER(c.x))
    case T.Book * 8 + 1: return j(`${c.x} falls, and the chair is empty: next year we may put our own forward.`, 'Whoever helps the crown is not looked at twice.', move)
    case T.Book * 8 + 2: return j(`${c.x} turns quite white, and then quite friendly.`, DEBT(c.x))
    case T.Strangers * 8: return `The attic is dry, and nobody asks a clock its name. ${c.from} will not burn for ever: in some years they may go home, and be ours there.`
    case T.Strangers * 8 + 1: return j(`They cook as they do in ${c.from}, and people queue for it: about ${marks(o.yearly)} more a year, for ${OPEN.tradeYears} years.`, move)
    case T.Strangers * 8 + 2: return j('He counts them twice, and stops looking at our door.', move, 'Those who serve us see that too, and are colder.')
    case T.Strangers * 8 + 4: return j(`A ${HOUSES[o.detail] ?? 'house'} at ${c.from}, for half the price: a door in ${c.now}.`, year0)
    case T.Strangers * 8 + 5: return j(`An informer at the court of ${c.now}, for no price.`, year0)
    case T.Watcher * 8: return j('From now on we read the reports first.', move)
    case T.Watcher * 8 + 1: return j(`${p(o.odds)} that the crown spends a year looking for ${HARES[c.v]}: exposure ${exp(o.exposure)}. If not, they look harder: ${bad}.`)
    case T.Watcher * 8 + 2: return j('They know every clerk at court, and what each is paid: an informer, for no price.', year0, move)
    case T.Creditor * 8: return j('Coin on the table, and a paper to sign.', `It costs about ${marks(-o.yearly)} a year for ${OPEN.loanYears} years.`)
    case T.Creditor * 8 + 1: return j(`The ${HOUSES[o.detail] ?? 'house'} that earns us least goes, at nearly what it cost.`, o.yearly <= -0.5 ? `We lose about ${marks(-o.yearly)} a year with it.` : 'It never paid for itself.')
    case T.Creditor * 8 + 2: return j(`${p(o.odds)} that the question is unwelcome, the bills are torn up, and our suppliers are kinder for some years. If not, ${c.x} asks where ours comes from: ${bad}.`)
    case T.Favour * 8: return j(`${p(o.odds)} that a week is a week. If not, two officers come for it first: ${bad}. The coin is ours either way.`)
    case T.Favour * 8 + 1: return j(`No fee for a parcel that was opened. But we would know what ${c.y} keeps in other people’s cellars.`, PAPER(c.y))
    case T.Wedding * 8: return j('Three days of fiddles, and every table paid for.', move)
    case T.Wedding * 8 + 1: return `Half the court has a cousin at this wedding. For ${OPEN.favourYears} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes, and one more can be asked in a season.`
  }
  return ''
}

/** What came of an answer. */
export function doorDone(h: History, t: NetTale, code: number, year: number): string {
  if (isHouseTale(t.id)) return houseTaleDone(h, t, code, year) // lane v10house
  const c = cast(h, t, year), n = code >> 1, well = (code & 1) === 1
  if (code === 16) return t.id === T.General ? `${c.x}, who drank at our table in ${t.year}, is marshal no more` : t.id === T.Strangers ? `there is no way home to ${c.from} for the family we hid` : ''
  switch (t.id * 8 + n) {
    case T.General * 8: return `${c.x} woke at home, and has asked who paid`
    case T.General * 8 + 1: return 'the tablecloth is in the chest, under the good candles'
    case T.General * 8 + 2: return well ? `${c.foe} paid for a tablecloth, and asked for no receipt` : `${c.x} knows who sold the drawing, and says so in council`
    case T.General * 8 + 4: return well ? `${c.x} did not argue` : t.chose === 0 ? `${c.x} would pay in anything but that` : `${c.x} threw the tablecloth in the fire, and us out of the house`
    case T.General * 8 + 5: return t.chose === 0 ? 'the soldiers drink on the other side of the river now' : `${c.x} watched it burn, and shook hands with the cook`
    case T.Letter * 8: return `${c.x} read the letter standing, and asked what we wanted; we said nothing`
    case T.Letter * 8 + 1: return well ? `${c.x} has the letter, and we have a copy` : `${c.x} looked at the seal for a long time, and then at our messenger`
    case T.Letter * 8 + 2: return `${c.y} is delighted with the letter, and ${c.x} knows where it came from`
    case T.Heirs * 8: return `${c.a} remembers the wine, and ${c.b} remembers the wait`
    case T.Heirs * 8 + 1: return `${c.b} was not used to being served first, and liked it`
    case T.Heirs * 8 + 2: return well ? `${c.a} and ${c.b} left arm in arm, and the court heard of it by morning` : `${c.a} and ${c.b} broke four windows and a lute`
    case T.Name * 8: return `${c.x} walks now, and says that it is healthy`
    case T.Name * 8 + 1: return 'there is an old name over our doors, and the clerks take off their hats to it'
    case T.Name * 8 + 2: return `${c.x} dines at court on Mondays, and with us on Tuesdays`
    case T.Name * 8 + 3: return `${c.x} went to sea without a debt in the world`
    case T.Name * 8 + 4: return `${c.x} paid three times over, and left lighter`
    case T.Name * 8 + 5: return `${c.x} told a story at court, and nobody could ask about us for laughing`
    case T.Singer * 8: return `${c.x} sings at court, and writes home every week`
    case T.Singer * 8 + 1: return `${c.x} went to court for a good price, and does not write`
    case T.Singer * 8 + 2: return `${c.x} stayed, and the tables are full`
    case T.Street * 8: return `${c.x} took the coin and moved to the sea`
    case T.Street * 8 + 1: return `${c.x} and we share a cellar, a cook and a story`
    case T.Street * 8 + 2: return well ? `the door across the street is nailed shut` : `${c.x} showed the clerk a fine set of books, and told him to ask for ours`
    case T.Book * 8: return `the second book of ${c.x} is in our chest`
    case T.Book * 8 + 1: return `${c.x} left the treasury between two guards`
    case T.Book * 8 + 2: return `${c.x} burned a ledger, and sent us a ham`
    case T.Strangers * 8: return `there is a family from ${c.from} in the attic, and a clock that strikes at the wrong hours`
    case T.Strangers * 8 + 1: return `the kitchen smells of ${c.from}, and there is a queue`
    case T.Strangers * 8 + 2: return 'the cart stood at the gate until somebody took it'
    case T.Strangers * 8 + 4: return `${c.x} lit the lamp over the inn at ${c.from} again, and it is ours`
    case T.Strangers * 8 + 5: return `${c.x} went home to ${c.from} with a clock and an ear for news`
    case T.Watcher * 8: return `${c.x} writes that we are the dullest house in ${c.town}`
    case T.Watcher * 8 + 1: return well ? `the crown is looking for ${HARES[c.v]}` : `${c.x} was asked, twice, where exactly this had been seen`
    case T.Watcher * 8 + 2: return `${c.x} has two masters now, and one of them pays`
    case T.Creditor * 8: return `${c.x} lent us the coin, and comes on the first of the month to admire the ceiling`
    case T.Creditor * 8 + 1: return `${c.x} has a house now, and has already moved the clock`
    case T.Creditor * 8 + 2: return well ? `${c.x} left the bills on the table, and the town` : `${c.x} has begun to ask the whole street about our coin`
    case T.Favour * 8: return well ? 'the parcel was fetched after a week, by somebody else' : 'two officers came for the parcel, and stayed for the cellar'
    case T.Favour * 8 + 1: return `there were letters in the parcel, in the hand of ${c.y}, and now there are copies`
    case T.Wedding * 8: return 'the house smelled of roast ox until spring, and the baker was paid'
    case T.Wedding * 8 + 1: return 'they danced until the candles gave out, and named the first child after the house'
  }
  return ''
}

/** Doing nothing about it. */
export const doorWait = (t: NetTale | null, second: boolean): string => {
  if (t === null) return 'We let it be.'
  if (isHouseTale(t.id)) return houseTaleWait(t) // lane v10house
  if (second) return t.id === T.General && t.chose === 1 ? 'We say that things do get lost in the laundry, and pour another.' : 'We say that there is nothing to thank us for, and change the subject.'
  return ['The bill is written up, and nobody mentions gravy.', 'It goes back into the coat, and the coat to the priest.', 'We stay in the kitchen. Someone else can carry the soup.', 'We let it stand in the book. Books are patient.', 'We say that the singer has a cold. The steward will find another.', 'We let them pour. There is thirst enough for two.', 'We send the clerk home with a bowl of soup and both books.', 'The gate is none of our business.', 'We turn a page for them, and say good night.', 'We bring the small beer, and talk about the weather.', 'We say that the cellar is damp.', 'We lend them a tarpaulin.'][t.id] ?? 'We let it be.'
}

// ---------- a season at court ----------

const alsoOf = (x: NetPerson): string => (x.owes !== undefined ? ', and owes us a kindness' : x.paper !== undefined ? ', and we have a paper on them' : x.foe !== undefined ? ', and speaks against us' : '')
const WANT_IS = ['wants coin', 'wants to rise', 'wants safety', 'hates the throne', 'wants peace and quiet'], WEAK_IS = ['gambles', 'talks', 'is proud', 'has a family', 'has poor nerves', 'has no weakness we know of']
/**
 * lane words10 (AI play-test #11: the spymaster at 95% one season and 60% the next, and no word why): whoever of those asked here is far less likely to say yes than
 * the last time they could be asked, and what has changed: the way of asking, our offices, the questions people ask ('' nobody).
 */
export function coolerWords(h: History, c: NetCard, year: number): string {
  const best = (x: NetCard): Map<number, NetAsk> => { const m = new Map<number, NetAsk>(); for (const o of x.options) for (const a of o.asks ?? []) if (!(m.get(a.who)!?.odds >= a.odds)) m.set(a.who, a); return m }
  const D = h.seat!.decisions, was = h.seat!.network!.cards.filter((x) => x.d < c.d && x.asks !== undefined && x.polity === c.polity).pop()
  if (!was) return ''
  const now = best(c), then = best(was)
  let who = -1, drop = COOLER
  for (const [id, a] of now) { const b = then.get(id), z = b ? b.odds - a.odds : 0; if (z >= drop) { drop = z; who = id } }
  const x = personOf(h, who), a = now.get(who), b = then.get(who)
  if (!x || !a || !b) return ''
  const n = (z: number) => [0, 1, 2, 3, 4].filter((i) => z & (1 << i)).length, why = [
    b.paper && !a.paper ? 'that was by our hold on them, and no other way is as sure' : b.way !== a.way ? 'that was another way of asking' : '',
    n(c.offices) > n(was.offices) ? `${n(c.offices)} offices are ours now, and the rest are warier` : '', c.stage > was.stage ? 'people ask questions about us' : '', (was.favour ?? -1) >= D.year[was.d] && (c.favour ?? -1) < year ? 'our great evening is forgotten' : '',
  ].filter(Boolean).slice(0, 2)
  return why.length ? `${personName(h, x)} was at ${oddsPct(b.odds)} in ${D.year[was.d]}, and is at ${oddsPct(a.odds)}: ${why.join('; ')}.` : ''
}
/** A fall of the chance worth a word. */
const COOLER = 0.2
export const seasonWords = (h: History, c: NetCard, year: number, q: string): string => [seasonNow(h, c, year, q), coolerWords(h, c, year)].filter(Boolean).join(' ')
function seasonNow(h: History, c: NetCard, year: number, q: string): string {
  const S = h.seat!.decisions, again = Array.from(S.kind).some((k, i) => i < c.d && k === DecisionKind.NetPick)
  const duke = landAt(h, year) !== null // lane v10house
  const who = [...new Set((c.asks ?? []).map((a) => a.who))].map((id) => personOf(h, id)!).filter(Boolean)
  const all = who.map((x) => `${personName(h, x)} the ${OFFICE_WORD[x.role]}, ${ageOf(x, year)}${c.informer || duke ? `, ${WANT_IS[x.want]} and ${WEAK_IS[x.weak]}` : ''}${alsoOf(x)}`)
  const how = c.informer ? 'We can carry purses, promise what is wanted, or let them know what we know' : 'Without an informer at court we can only carry purses, and guess'
  if (c.lamp !== undefined) return `${again ? `The court of ${q} is in town again.` : orderSeason(h, q)} ${lampSeason(c, year)} ${all.join('. ')}.` // lane v10house
  if (again) return `The court of ${q} is in town again.${isOrderHouse(h) && (c.favour ?? -1) >= year ? ' People still talk of our evening: two can be asked.' : (c.favour ?? -1) >= year ? ' People still talk of our evening: three can be asked.' : ''} ${all.join('. ')}.`
  if (duke) return `${dukeSeason(c, q)} ${all.join('. ')}.`
  if (isOrderHouse(h)) return `${orderSeason(h, q)} An order grows one at a time${(c.favour ?? -1) >= year ? ', or two while people still talk of our evening' : ''}. ${all.join('. ')}.`
  return `The court of ${q} has come to town for the season. ${how}: each suits some of them and offends others. Those asked together are asked in one way; one asked alone is likelier; three at once compare notes. ${all.join('. ')}.`
}
const WAY_NOT = (x: NetPerson, a: NetAsk): string => (a.means ? '' : a.way === NetWay.Want ? (x.want === Want.Rank ? ' (we have nobody who could raise them)' : ' (we have no house abroad to send them to)') : x.weak === Weak.Debts ? ' (we have no gaming house here, and hold none of the debts)' : ' (we have no wine or music house here to hear them in)')
export function seasonLabel(h: History, key: number, asks: readonly NetAsk[], year: number): string {
  const xs = asks.map((a) => personOf(h, a.who)).filter((x) => x !== null), who = list(xs.map((x) => personName(h, x)))
  if (landAt(h, year) !== null) return dukeAsk(key, who, xs.length !== 1, asks[0]?.paper === true) // lane v10house
  if (xs.length === 1) {
    const x = xs[0]
    if (isOrderHouse(h) && (key === K.OfferWant || x.paper === undefined)) return `Only ${who}: ${key === K.OfferWant ? ORDER_PROMISE[x.want] : ORDER_PRESS[x.weak] ?? 'what we know'}`
    return key === K.BuyOfficial ? `Only ${who}: a purse` : key === K.OfferWant ? `Only ${who}: ${['a share', 'a higher place', 'a way out, paid for', 'the name of whom we mean to humble', 'a promise to ask for little'][x.want]}`
      : `Only ${who}: ${x.paper !== undefined ? 'what we have on paper' : ['buy up the debts', 'what was said after the second cup', 'let them hear the court laugh', 'a word about the family', 'a fright'][x.weak] ?? 'what we know'}`
  }
  return key === K.BuyOfficial ? `Purses for ${who}` : key === K.OfferWant ? `Promise ${who} what they want` : `Lean on ${who}`
}
export function seasonNote(h: History, key: number, o: Opt, c: NetCard, year: number): string {
  const asks = o.asks ?? [], x0 = asks.length === 1 ? personOf(h, asks[0].who) : null
  const each = asks.map((a) => { const x = personOf(h, a.who)!; return `${asks.length > 1 ? `${personName(h, x)} the ${OFFICE_WORD[x.role]}, ${marks(a.cost)}: ` : ''}${oddsPct(a.odds)} they take it${WAY_NOT(x, a)}.` })
  const wants = asks.map((a) => personOf(h, a.who)!.want)
  const order = isOrderHouse(h), how = landAt(h, year) !== null ? dukeHow(key) : key === K.BuyOfficial ? 'A fair price, and no questions.'
    : key === K.OfferWant ? `${order ? 'One of the faithful, and not for coin.' : 'More ours for it.'}${wants.includes(Want.Coin) && !isOrderHouse(h) ? ' A share is cheap today, and nearly double pay every year.' : ''}${wants.includes(Want.Grudge) ? ' A grudge costs little, and is talked of.' : ''}`
      : 'Cheap and cold: the first to be afraid, and an enemy if refused.'
  const y = o.yearly <= -0.5 ? `About ${marks(-o.yearly)} a year.` : o.yearly >= 0.5 ? `It brings about ${marks(o.yearly)} a year.` : ''
  const flow = c.income - c.upkeep + o.yearly, thin = flow < -0.5 ? `The purse would then lose ${marks(-flow)} a year.` : ''
  return [...each, how, x0 ? DOES[x0.role] : '', y, thin, `${asks.length > 1 ? 'Both or all agree' : 'Taken'}: exposure ${exp(o.exposure)}${o.exposure >= NET.steps[c.stage] && c.stage < 4 ? ', and the hunt steps closer' : ''}. ${asks.length > 1 ? 'Both or all refuse' : 'Refused'}: exposure ${exp(o.traced)}${o.traced >= NET.steps[c.stage] && c.stage < 4 ? ', and the hunt steps closer' : ''}.`].filter(Boolean).join(' ').replace('Both or all refuse', asks.length === 2 ? 'Both refuse' : 'All refuse').replace('Both or all agree', asks.length === 2 ? 'Both agree' : 'All agree')
}
const DOES = ['Raids would be half as likely.', 'We would draw a third less notice.', 'Coin from the crown’s purse every year.', 'Our people would keep their places longer.', 'A ruler would be easier to remove.']

// ---------- what coin is for; what kind of house ----------

const GIFTS = ['the new bridge', 'a well in the market', 'a roof for the school', 'the great bell', 'lamps for the main street', 'a clock for the gate']
export const hostLabel = (h: History, d: number, key: number, o: Opt, year: number): string => (key === K.GoodName ? `Pay for ${GIFTS[(h.seat!.seat.id + d) % GIFTS.length]} at ${townWord(h, o.at, year)}` : `Give a great evening at ${townWord(h, o.at, year)}`)
export const hostNote = (c: NetCard, key: number, o: Opt, q: string, order: boolean): string => (key === K.GoodName
  ? `With our honest name on it, in small letters. For ${OPEN.frontYears} years our houses in ${q} draw two fifths less notice.`
  : `Music, a whole ox, and everyone who matters seated beside someone who knows us. For ${OPEN.favourYears} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes, and ${c.lamp !== undefined ? 'one more' : order ? 'two' : 'three'} can be asked in a season. Exposure ${exp(c.exposure)} → ${exp(o.exposure)}.`)
/** The purse draws eyes. */
export const hoardWords = (c: NetCard): string => ((c.hoard ?? 0) >= 0.3 ? ` A purse of ${marks(c.coin)} is hard to hide: the talk of it adds about ${(c.hoard ?? 0).toFixed(1)} to exposure every year.` : '')
export const foeWords = (c: NetCard, q: string): string => ((c.foes ?? 0) > 0 ? ` ${c.foes === 1 ? 'Someone' : 'More than one'} in office in ${q} speaks against us at every council.` : '')
export const originLabel = (h: History, key: number, info: number): string => (key === K.OriginDuke ? dukeLabel(h) : key === K.OriginOrder ? `A hidden order of ${faithOf(h, info)}` : 'A merchant house, and nothing holier')
export const originNote = (h: History, key: number, deep: boolean): string => (key === K.OriginDuke ? dukeNote(h) : key === K.OriginOrder && deep ? orderNote : key === K.OriginOrder
  ? 'Nobody is paid, and nobody can be bought. Those who join us cost nothing a year, but no purse will move them: only what they want most, or what we know. We grow by one a season, and a quarter of what our houses take goes to the poor.'
  : 'Coin opens doors. Officials can be bought with a purse, promised what they want, or leaned on; all of them are paid every year, so the houses come first.')
