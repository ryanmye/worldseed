// network (lane v10house, link version 10): the voices of the two houses that are not merchants. A ducal house: what it is, its own four stories, its ways to an
// official (a marriage, a place in its gift, a child brought up in its hall), and what it says of the common stories. A hidden order: belief, and its two stories.
// DOM-free. Same register as words.ts; every figure is the card's own (sim/history/network/houseTales.ts).
import { NetOrigin, NetTaleId as T, NobleKind, NobleLog, SeatOptionKey as K } from '../../../contract.ts'
import type { History, NetCard, NetTale, NobleHouse, SeatNetwork } from '../../../contract.ts'
import { DUKE, LAMP, NET, OPEN } from '../../../sim/history/network/params.ts'
import { polityWord, townWord } from '../seatFormat.ts'
import { rulerTitle } from '../throne/callbacks.ts'
import { oddsPct } from '../throne/hudModel.ts'
import { hash } from '../throne/heirs.ts'
import { OFFICE_WORD, ageOf, personName, personOf } from './people.ts'

type Opt = NetCard['options'][number]
const n0 = (x: number): string => Math.round(x).toLocaleString('en-US')
const marks = (x: number): string => `${n0(x)} mark${Math.round(x) === 1 ? '' : 's'}`
const exp = (x: number): string => n0(Math.min(NET.known, Math.max(0, x)))
const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const num = (n: number): string => COUNT[n] ?? String(n)

// ---------- who they are ----------

export const isDukeHouse = (h: History): boolean => h.seat?.network?.origin === NetOrigin.Duke
export const nobleOf = (h: History): NobleHouse | null => h.seat?.network?.noble ?? null
const nameOf = (h: History, house: number): string => h.dynasties?.[house]?.name ?? ''
export const nobleName = (h: History): string => { const x = nobleOf(h), n = x?.kind === NobleKind.Captain ? h.commanders?.name[x.house] ?? '' : nameOf(h, x?.house ?? -1); return n ? `House ${n}` : 'the old house' }
/** The network is a ducal house that still had its land in year y (null else). */
export const landAt = (h: History, y: number): NobleHouse | null => { const x = nobleOf(h); return x !== null && isDukeHouse(h) && (x.lost < 0 || x.lost > y) ? x : null }
const seatTown = (h: History, y: number): string => townWord(h, nobleOf(h)!.town, y)
/** "House Rilko, dukes at Hama". */
export const dukeWords = (h: History): string => `${nobleName(h)}, dukes at ${seatTown(h, h.seat!.seat.from)}`
/** Where their greatness comes from, in a sentence or two. */
export function nobleStory(h: History): string {
  const x = nobleOf(h)!, n = nobleName(h), t = seatTown(h, h.seat!.seat.from)
  return x.kind === NobleKind.Fallen ? `${n} wore the crown of ${polityWord(h, x.realm)} until ${x.year}. They kept the land about ${t}, and the chairs.`
    : x.kind === NobleKind.Old ? `${n} sat on this very throne until ${x.year}. They kept the land about ${t}, and a key that fits nothing now.`
      : x.kind === NobleKind.Captain ? captainStory(h, x, n, t) : `${n} here is the younger line of the ruling house: the same nose, a smaller castle, at ${t}.`
}
function captainStory(h: History, x: NobleHouse, n: string, t: string): string {
  const wins = Math.max(1, h.commanders?.wins[x.house] ?? 1)
  return `The first of ${n} won ${wins === 1 ? 'a battle' : `${num(wins)} battles`} for this crown, asked for coin, and was given the land about ${t}. It has not been forgotten.`
}
export const dukeLabel = (h: History): string => `${cap(nobleName(h))}, dukes at ${seatTown(h, h.seat!.seat.from)}`
export const dukeNote = (h: History): string => `${nobleStory(h)} Rents, cousins and a chair at court: officials are won by a wedding, a place, or a child brought up in our hall. But everyone watches a duke, the crown can send for us, and a duke who is found out can lose everything in one day.`

// ---------- the stories ----------

interface Cast { n: string; t: string; q: string; x: string; age: number; o: string; r: string; ruler: string; coin: string; lamp: number }
function cast(h: History, t: NetTale, year: number, c?: NetCard): Cast {
  const p = personOf(h, t.who), r = c && c.reign >= 0 ? h.rulers?.[c.reign] : undefined, rival = nameOf(h, nobleOf(h)?.rival ?? -1)
  return { n: nobleOf(h) ? nobleName(h) : '', t: townWord(h, t.town, year), q: polityWord(h, t.polity), x: p ? personName(h, p) : 'someone', age: p ? ageOf(p, year) : 40, o: p ? OFFICE_WORD[p.role] ?? '' : '', r: rival ? `House ${rival}` : 'the next great house', ruler: r ? rulerTitle(r) : 'the crown', coin: marks(c?.coin ?? 0), lamp: Math.round(c?.lamp ?? 0) }
}
export const isHouseTale = (id: number): boolean => id >= T.Table

export function houseTaleTitle(h: History, t: NetTale, year: number): string {
  const c = cast(h, t, year)
  switch (t.id) {
    case T.Table: return `The long table at ${c.t}`
    case T.Summons: return 'The crown would like to see us'
    case T.Ward: return 'A child for our hall'
    case T.Rival: return `${cap(c.r)} dines with the crown`
    case T.Doubt: return 'The lamp burns low'
  }
  return 'The novice has counted the chest'
}
const OPENINGS: Record<number, readonly ((c: Cast) => string)[]> = {
  [T.Table]: [
    (c) => `Every year the crown sends ${c.n} a ham, and every year it is a smaller ham. This year’s is on the table at ${c.t}, and eleven cousins are looking at it. “Well,” says the oldest aunt, “I think that is enough.”`,
    (c) => `They came to ${c.t} for the old duke’s funeral, and stayed for the will. It is one line long: “We used to matter.” The whole of ${c.n} has read it twice. The only question is what to begin with.`,
    (c) => `Eleven cousins, two aunts and a portrait sit at one table at ${c.t}. The soup is cold, because everyone was waiting for you to say it. So you say it: ${c.n} has been loyal for long enough. Nobody drops a spoon. Somebody shuts the window.`,
  ],
  [T.Summons]: [
    (c) => `“Come and hunt with us,” writes ${c.ruler}. It is February. There is nothing to hunt in February. By noon all of ${c.t} has read the letter, and is being very kind to us.`,
    (c) => `A rider from ${c.ruler}, with a letter on very good paper: what keeps ${c.n} so busy at ${c.t}? We are expected by the new moon. The rider has been told to wait for an answer, and to look around.`,
    (c) => `${cap(c.ruler)} has dreamt of us, says the letter. It does not say what. ${c.n} is asked to court, with good news, and with no more horses than it needs. The word “asked” is written over another word.`,
  ],
  [T.Ward]: [
    (c) => `${c.x}, the ${c.o} of ${c.q}, has a child of nine, and would like it brought up in a great house. It stands in our hall at ${c.t} with one box and a frog, and has asked who the people in the paintings are, and what they died of.`,
    (c) => `It is an honour, says the letter from ${c.x}, the ${c.o} of ${c.q}. The honour is nine years old, and has already fallen into the moat at ${c.t}. Children learn manners in a house like ours. Their parents learn other things.`,
    (c) => `Great houses bring up other people’s children: it is how one hears about other people. The child of ${c.x}, the ${c.o} of ${c.q}, came to ${c.t} this morning with a nurse, a cold, and a list of what it does not eat.`,
  ],
  [T.Rival]: [
    (c) => `${c.x}, ${c.age}, is head of ${c.r}, and sits next to ${c.ruler} at dinner. Over the fish, ${c.x} wondered aloud what ${c.n} wants with so many cousins. Over the cheese, the crown wondered too. We have it from the cheese.`,
    (c) => `There are two great houses in ${c.q}, which is one too many for both. ${c.x}, ${c.age}, of ${c.r}, has begun to praise us at court: our loyalty, our riders, and how very many of them there are.`,
    (c) => `${c.x}, ${c.age}, of ${c.r}, rode past ${c.t} and sent in a basket of pears. By evening the whole court knew how many chimneys we have, and which of them smoke at night.`,
  ],
  [T.Doubt]: [
    (c) => `Nineteen came down on the feast day. Last year it was sixty, and some had to pray on the stairs. ${c.x}, ${c.age}, who trims the lamp, says that people will believe on a hard bench, and that we have bought cushions.`,
    (c) => `Somebody has put a note in the alms box instead of a coin. It says: “Is this still about the lamp?” ${c.x}, ${c.age}, found it, and has shown it to nobody but us and the cook.`,
    (c) => `${c.x}, ${c.age}, has stopped coming to the evening prayer, and says that it is the stairs. There are fourteen steps. There were fourteen last year.`,
  ],
  [T.Gold]: [
    (c) => `${c.x}, ${c.age}, a novice with a gift for sums, was sent to dust the chest, and has counted it: ${c.coin}. The rule of the house says that we own one lamp. ${c.x} has told nobody yet, and looks unwell.`,
    (c) => `“Is it a sin,” asks ${c.x}, ${c.age}, a novice, “to know a number?” The number is ${c.coin}, and it is the number in our chest. The soup for the poor was thin on Tuesday. ${c.x} served it.`,
    (c) => `The floor under the chest has given way. ${c.x}, ${c.age}, a novice, was in the room below, saying a prayer about poverty, and is unhurt. ${cap(c.coin)} are not easy to explain to somebody with plaster in their hair.`,
  ],
}
export function houseTaleWords(h: History, t: NetTale, year: number, card?: NetCard): string {
  const c = cast(h, t, year, card), xs = OPENINGS[t.id], N = h.seat!.network!, all = N.tales ?? []
  const n = hash(hash(h.seat!.seat.id + 3, N.telling ?? 0, t.id + 5), h.seat!.seat.from, 7) + all.slice(0, Math.max(0, all.indexOf(t))).filter((x) => x.id === t.id).length
  return xs[n % xs.length](c) + (t.id === T.Doubt ? ` Belief is ${c.lamp} of 100: under ${LAMP.low} people talk about us, under ${LAMP.leaveUnder} our own begin to leave, under ${LAMP.out} nobody can be asked.` : '')
}

export function houseTaleLabel(h: History, t: NetTale, n: number, year: number, o?: Opt): string {
  const c = cast(h, t, year)
  switch (t.id * 8 + n) {
    case T.Table * 8: return 'Bring the cousins to court'
    case T.Table * 8 + 1: return 'Raise the rents'
    case T.Table * 8 + 2: return nobleOf(h)?.kind === NobleKind.Cadet ? 'Count again who should have been crowned' : nobleOf(h)?.kind === NobleKind.Captain ? 'Write down what the crown still owes us' : 'Take the old crown out of the chest'
    case T.Summons * 8: return 'Go, with twelve riders'
    case T.Summons * 8 + 1: return 'Send the heir to live at court'
    case T.Summons * 8 + 2: return 'Go, with three hundred'
    case T.Ward * 8: return 'Bring the child up as ours'
    case T.Ward * 8 + 1: return 'Send it home with a pony'
    case T.Ward * 8 + 2: return `Sell the place to ${c.r}`
    case T.Rival * 8: return 'Marry them into the family'
    case T.Rival * 8 + 1: return 'Let them have the mill'
    case T.Rival * 8 + 2: return 'Show the crown their books'
    case T.Doubt * 8: return 'Bake for the whole quarter'
    case T.Doubt * 8 + 1: return 'Preach in the market'
    case T.Doubt * 8 + 2: { const x = o && o.who >= 0 ? personOf(h, o.who) : null; return x ? `Send ${personName(h, x)} home` : 'Send the doubters home' }
    case T.Gold * 8: return 'Give half of it away'
    case T.Gold * 8 + 1: return 'Give some of it, loudly'
  }
  return 'Answer'
}
const belief = (x: number): string => `Belief ${x > 0 ? '+' : '−'}${Math.abs(x)}.`
export function houseTaleNote(h: History, t: NetTale, n: number, o: Opt, c0: NetCard, year: number): string {
  const c = cast(h, t, year), p = oddsPct
  const move = Math.abs(o.exposure - c0.exposure) >= 0.5 ? `Exposure ${exp(c0.exposure)} → ${exp(o.exposure)}.` : ''
  const j = (...xs: string[]): string => xs.filter(Boolean).join(' ')
  switch (t.id * 8 + n) {
    case T.Table * 8: return j(`Two more to marry off, ${num((c0.kin ?? 0) + 2)} in all. A wedding wins those who want to rise.`, move)
    case T.Table * 8 + 1: return `About ${marks(o.yearly)} more a year, for ${num(DUKE.raiseYears)} years. The tenants have another word for it.`
    case T.Table * 8 + 2: return j(`Those at court who hate the throne say yes more often (${n0(100 * DUKE.claimGrudge)} points).`, move, 'And from now on the crown watches us a third harder, for good.')
    case T.Summons * 8: return `${p(o.odds)} that we are home by harvest. If not, we are the crown’s guests for ${num(DUKE.heldYears)} years, and so are our rents: about ${marks(-o.yearly)} less a year. Either way: exposure ${exp(c0.exposure)} → ${exp(o.exposure)}.`
    case T.Summons * 8 + 1: return j(move, `For ${num(DUKE.heirYears)} years the crown has one of ours at its table, and watches us a third as hard. If it takes our people, or traces a deed to us, the heir answers for it, and nobody will marry us.`)
    case T.Summons * 8 + 2: return j('Nobody asks a question in front of three hundred horses.', `For ${num(OPEN.favourYears)} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes, and three can be asked in a season.`, move)
    case T.Ward * 8: return `Children write home. Reminded of it one day, ${c.x} says yes far more often (${n0(100 * OPEN.paper)} points), for a third of the price, and likes us a little less.`
    case T.Ward * 8 + 1: return `The frog travels separately. Asked for something one day, ${c.x} says yes more often (${n0(100 * OPEN.owes)} points) and for about half the price.`
    case T.Ward * 8 + 2: return j(`Coin today. But ${c.x} had meant it for us, and will speak against us as long as they serve.`, move)
    case T.Rival * 8: return j(`One cousin, one dowry, and it is a family matter.`, move, `For ${OPEN.frontYears} years our houses in ${c.q} draw two fifths less notice.`)
    case T.Rival * 8 + 1: return j(`They have wanted it since their grandfather. It costs about ${marks(-o.yearly)} a year for ${num(DUKE.millYears)} years.`, move)
    case T.Rival * 8 + 2: return `${p(o.odds)} that the crown has something better to read: exposure ${exp(o.exposure)}. If not, it asks how we came by them: exposure ${exp(o.traced)}.`
    case T.Doubt * 8: return `${belief(LAMP.xBread)} Nobody doubts with their mouth full.`
    case T.Doubt * 8 + 1: return j(belief(LAMP.preach), 'The market has ears, and some of them are paid.', move)
    case T.Doubt * 8 + 2: { const x = o.who >= 0 ? personOf(h, o.who) : null; return `${belief(LAMP.sendHome)} ${x ? `Our ${OFFICE_WORD[x.role]} believes least, and goes first.` : 'Whoever believes least goes first.'} A small house prays better.` }
    case T.Gold * 8: return `${belief(LAMP.xGive)} Those who serve us see it, and are more ours for it.`
    case T.Gold * 8 + 1: return `${p(o.odds)} that a bell and a loaf each are enough: belief +${LAMP.xTenth}. If not, they ask about the rest: belief −${-LAMP.xGoldBad}.`
  }
  return ''
}
export function houseTaleDone(h: History, t: NetTale, code: number, year: number): string {
  const c = cast(h, t, year), well = (code & 1) === 1
  if (code === 17) return 'nobody answered the novice, and by Sunday the stairs knew the number'
  switch (t.id * 8 + (code >> 1)) {
    case T.Table * 8: return 'the cousins were given new boots, and told to dance with everybody'
    case T.Table * 8 + 1: return `the rents about ${c.t} went up, and the tenants came to thank us, all at once, with torches; we gave them beer`
    case T.Table * 8 + 2: return 'the old papers are on the table, and the dust has been wiped off with some care'
    case T.Summons * 8: return well ? 'we rode home from court with a cold and a compliment' : `we were asked to stay, and stayed; the crown’s clerks collect at ${c.t}`
    case T.Summons * 8 + 1: return 'the heir has a room at court, with a view of the guard'
    case T.Summons * 8 + 2: return 'three hundred horses ate the crown’s hay for a week, and nobody asked us anything'
    case T.Ward * 8: return `there is a child in our hall, and ${c.x} writes to it, and to us, every week`
    case T.Ward * 8 + 1: return `${c.x} has a pony now, and has asked what we wanted for it`
    case T.Ward * 8 + 2: return `the child went to ${c.r}, and ${c.x} has not greeted us since`
    case T.Rival * 8: return `there was a wedding at ${c.t}, and ${c.r} cried, or had a cold`
    case T.Rival * 8 + 1: return `${c.r} has the mill, and talks of nothing else`
    case T.Rival * 8 + 2: return well ? `the crown is reading the books of ${c.r}, with a ruler` : `the crown read the books of ${c.r}, and then asked about ours`
    case T.Doubt * 8: return 'the whole quarter smelled of bread, and forty came down on the feast day'
    case T.Doubt * 8 + 1: return 'somebody spoke in the market about a lamp, and was listened to, by all sorts'
    case T.Doubt * 8 + 2: return 'there is an empty place on the bench, and the prayer is louder'
    case T.Gold * 8: return 'half the chest went out by the kitchen door, in soup bowls'
    case T.Gold * 8 + 1: return well ? 'the new bell is very loud, and nobody has asked about the rest' : 'the new bell is very loud, and so was the question'
  }
  return ''
}
export const houseTaleWait = (t: NetTale): string => t.id === T.Table ? 'We pass the soup.' : t.id === T.Summons ? `We write that it is the chest. The crown sends a doctor, and draws its own conclusions: exposure +${DUKE.xIll}.` : t.id === T.Ward ? 'We regret that the roof is being mended.' : t.id === T.Rival ? 'We send back a basket of our own. It is a better basket.'
  : t.id === T.Doubt ? 'We trim the wick, and count the oil.' : `We say that it is the money for the oil. ${belief(LAMP.xGoldBad)}`

/** What a duke adds to a common story: the houses are the steward's, as far as anybody knows ('' else). */
export function dukeSees(h: History, id: number, second: boolean): string {
  if (!isDukeHouse(h) || second) return ''
  return [' The steward fetched us by the back stairs. A duke does not use the front ones in a tavern.', ' The steward has not opened it, and would like us to notice that.', ' Both are cousins of ours, if one goes back far enough. We go back exactly that far.', ' We know the family. We have their good chairs.', ' The crown’s steward bowed to ours, who bowed lower. It is a kind of contest.', ' They do not know whose door they have opened opposite. Nobody does.',
    ' The clerk has no idea whose kitchen this is, and would faint.', ' They wished to thank the owner. We said that it was the cook.', ' It says there that the house belongs to “some widow”. We have sent her our regards.', ' It is the tavern’s debt, and not the duke’s. That is what the tavern is for.', ' It has not occurred to anybody that a duke might have a cellar with a tavern on it.', ' We sent a silver spoon from the castle, as one does, and nobody wondered how we had heard.'][id] ?? ''
}
export const dukeMoods: readonly string[] = ['The rents are in. The roof of the east tower is not.', 'Two cousins have quarrelled about a horse. The horse has taken no side.', 'An aunt has written to the crown about the state of the roads, and signed it with all nine of her names.', 'The steward’s taverns have done well. We congratulated him on his taverns.', 'Somebody has turned the portrait in the hall to the wall again. It is always the same portrait.', 'The huntsmen found nothing, and enjoyed it.']
export const dukeHolds = (h: History): string => ` ${nobleName(h)} still bows to the crown on Mondays. On Tuesdays the crown signs what we wrote on Sunday.`
export const dukeRuled = (h: History): string => ` There is talk at court of giving ${nobleName(h)} a higher chair. We have said that we can see quite well from here.`
/** The end of a duke who was found out. */
export const attaintedWords = (h: History): string => `the crown struck ${nobleName(h)} from the roll of its peers`
export function attaintedEpilogue(h: History): string {
  const x = nobleOf(h)!, r = nameOf(h, x.rival)
  return `A herald read it out in the rain: no land, no name, no chair. ${r ? `House ${r} has the land about ${seatTown(h, h.years)} now, and has asked for the good chairs as well.` : `The land about ${seatTown(h, h.years)} is the crown’s now. The tenants have been told, and have asked about the rent.`}`
}
export function nobleLogLine(h: History, l: SeatNetwork['log'][number]): string {
  const n = nobleName(h), t = seatTown(h, l.year)
  switch (l.a) {
    case NobleLog.TownGone: return `the land about ${t} is lost to ${n}, and the rents with it`
    case NobleLog.LeftBehind: return `the crown has given away the land about ${t}: ${n} has a name now, and a trunk`
    case NobleLog.Across: return `a border runs across our fields now: the land about ${t} lies ${l.polity >= 0 ? `in ${polityWord(h, l.polity)}` : 'under no crown'}, and half the rents stay there`
    case NobleLog.Back: return `the land about ${t} lies in our own realm again, and pays in full`
    case NobleLog.Spared: return `the peers of ${polityWord(h, l.polity)} sat for three days over ${n}, and found it possible that we had known nothing; it cost two fifths of the purse`
    case NobleLog.HeirHeld: return 'the heir at court was taken from the dinner table to answer for us; no house will marry into ours now'
    case NobleLog.HeirHome: return 'the heir came home from court, taller, and bows to everybody'
    case NobleLog.StayedAway: return `the crown’s doctor came to ${t}, found us in good health, and wrote it down`
    case NobleLog.Cousin: return `another cousin of ${n} is old enough to marry, and has been told to stand up straight`
  }
  return ''
}

/** The crown knows: what waits for a duke. */
export const peersWords = (h: History, c: NetCard, who: string, q: string): string => `${who} has our name, and it is a very old one, so it goes before the peers of ${q}: next year they judge ${nobleName(h)}. ${oddsPct(c.peers!)} that they spare us, more for every great office that is ours; then it costs two fifths of the purse. If not, we are struck from the roll: no land, no name, no network, and it is over.`
export const peersWait = (c: NetCard): string => `We put on the good coat. ${oddsPct(c.peers!)} that our peers spare us.`

// ---------- a season at court ----------

export function dukeSeason(c: NetCard, q: string): string {
  const kin = c.kin ?? 0
  return `The court of ${q} has come to town for the season, and we dine with all of it. A wedding, a place in our gift, or a child brought up in our hall: each suits some of them and offends others. ${kin > 0 ? `${cap(num(kin))} of our cousins could marry.` : 'We have no cousin left to marry off this year.'}`
}
/** How many an order can ask this season, and why. */
export function lampSeason(c: NetCard, year: number): string {
  const more = (c.lamp ?? 0) >= LAMP.many, n = 1 + (more ? 1 : 0) + ((c.favour ?? -1) >= year ? 1 : 0)
  return `Belief is ${Math.round(c.lamp ?? 0)}: ${n === 1 ? `we can ask one; from ${LAMP.many} on, two` : `${num(n)} can be asked`}.`
}
export const dukeAsk = (key: number, who: string, many: boolean, paper: boolean): string => (many
  ? key === K.BuyOfficial ? `Weddings for ${who}` : key === K.OfferWant ? `Places for ${who}` : `Bring up the children of ${who}`
  : `Only ${who}: ${key === K.BuyOfficial ? 'one of our cousins to marry' : key === K.OfferWant ? 'a place in our gift' : paper ? 'what we hold over them' : 'a child in our hall'}`)
export const dukeHow = (key: number): string => (key === K.BuyOfficial ? 'Family, and more ours than coin could make them; but a wedding is seen by everyone.' : key === K.OfferWant ? 'Cheap today, and paid out of our rents every year.' : 'An honour, and a hint: they are colder for it, and an enemy if refused.')

// ---------- the panel, and belief ----------

/** The house's own line on the panel (null: a merchant house, or an older link). */
export function ownLine(h: History, c: NetCard, y: number): { label: string; value: string; text: string; bad: boolean } | null {
  if (c.lamp !== undefined) {
    const now = Math.round(c.lamp), to = Math.round(c.lampTo ?? c.lamp)
    return { label: 'Belief', value: `${now} of 100`, text: `${to < now - 1 ? `falling to ${to}` : to > now + 1 ? `rising to ${to}` : 'steady'}${now < LAMP.low ? '; people talk' : ''}`, bad: now < LAMP.low }
  }
  const x = landAt(h, y)
  if (x === null) return isDukeHouse(h) && nobleOf(h)!.lost >= 0 ? { label: nobleName(h), value: 'no land', text: `since ${nobleOf(h)!.lost}`, bad: true } : null
  return c.rents === undefined ? null : { label: nobleName(h), value: `rents ${n0(c.rents)} a year`, text: `from ${seatTown(h, y)}; ${c.kin === 0 ? 'no cousin' : `${num(c.kin ?? 0)} cousin${c.kin === 1 ? '' : 's'}`} to marry${(c.hostage ?? -1) >= y ? `; the heir at court until ${c.hostage}` : ''}`, bad: false }
}
/** What an act does to an order's belief ('' where belief does not count). */
export function beliefNote(c: NetCard, key: number): string {
  if (c.lamp === undefined) return ''
  const x = key === K.RemoveRuler ? LAMP.strike : key === K.LeanOn ? LAMP.lean : key === K.CutLoose ? LAMP.cut : key === K.GiveMaster ? LAMP.given : key === K.GoodName ? LAMP.alms : key === K.GreatEvening ? LAMP.evening : key === K.SaveThem ? LAMP.saved : 0
  return x === 0 ? '' : key === K.SaveThem ? `Done, belief +${x}.` : belief(x)
}
export const orderNote = 'Nobody is paid, and nobody can be bought. They come for what they want most, or for what we know, and cost us bread and candles. A tenth of the chest goes to the poor every year. But an order lives on belief, and belief grows thin with every office, every house, and every mark in that chest.'
