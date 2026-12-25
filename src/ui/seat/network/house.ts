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
export const dukeNote = (h: History): string => `${nobleStory(h)} Rents, cousins and a chair at court: officials are won by a wedding, a place, or a child brought up in our hall. But everyone watches a duke, the crown can send for us, and one who is found out can lose everything in a day.`

// ---------- the stories ----------

interface Cast { years: number; n: string; t: string; q: string; x: string; age: number; o: string; r: string; ruler: string; coin: string; lamp: number; /** lane v11: the other one, and what they are. */ z: string; zo: string }
function cast(h: History, t: NetTale, year: number, c?: NetCard): Cast {
  const p = personOf(h, t.who), r = c && c.reign >= 0 ? h.rulers?.[c.reign] : undefined, rival = nameOf(h, nobleOf(h)?.rival ?? -1)
  const other = t.id === T.Rival && p ? `the house of ${personName(h, p)}` : 'another great house'
  const p2 = t.who2 >= 0 ? personOf(h, t.who2) : null
  return { z: p2 ? personName(h, p2) : 'someone', zo: p2 ? OFFICE_WORD[p2.role] ?? '' : '', n: nobleOf(h) ? nobleName(h) : '', t: townWord(h, t.town, year), q: polityWord(h, t.polity), x: p ? personName(h, p) : 'someone', age: p ? ageOf(p, year) : 40, o: p ? OFFICE_WORD[p.role] ?? '' : '', r: rival && !onThrone(h, nobleOf(h)!.rival, year) ? `House ${rival}` : other, years: 0, ruler: r ? rulerTitle(r) : 'the crown', coin: marks(c?.coin ?? 0), lamp: Math.round(c?.lamp ?? 0) }
}
/** The house reigns somewhere in year y (it is no rival at court then: it is a court). */
const onThrone = (h: History, house: number, y: number): boolean => (h.rulers ?? []).some((r) => r.dynasty === house && r.acceded <= y && (r.ended < 0 || r.ended > y))
export const isHouseTale = (id: number): boolean => id >= T.Table

export function houseTaleTitle(h: History, t: NetTale, year: number): string {
  const c = cast(h, t, year)
  switch (t.id) {
    case T.Table: return `The long table at ${c.t}`
    case T.Summons: return 'The crown would like to see us'
    case T.Ward: return 'A child for our hall'
    case T.Rival: return `${cap(c.r)} dines with the crown`
    case T.Doubt: return 'The lamp burns low'
    case T.Kin: return `A letter from the house of ${c.x}`
    case T.Debts: return `What ${c.x} owes` // lane v11
    case T.Guest: return `A guest at our cousin’s table`
    case T.Grown: return 'The child is grown'
    case T.Heir: return 'The heir likes it at court'
    case T.Ruin: return 'The steward hands in his keys'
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
    (c) => `${c.x}, ${c.age}, head of ${c.r.startsWith('House') ? c.r : 'the other great family'}, sits next to ${c.ruler} at dinner. Over the fish, ${c.x} wondered aloud what ${c.n} wants with so many cousins. Over the cheese, the crown wondered too. We have it from the cheese.`,
    (c) => `There are two great houses in ${c.q}, which is one too many for both. ${c.x}, ${c.age}, ${c.r.startsWith('House') ? `of ${c.r}` : 'head of the other one'}, has begun to praise us at court: our loyalty, our riders, and how very many of them there are.`,
    (c) => `${c.x}, ${c.age}, ${c.r.startsWith('House') ? `of ${c.r}` : 'head of the other great family'}, rode past ${c.t} and sent in a basket of pears. By evening the whole court knew how many chimneys we have, and which of them smoke at night.`,
  ],
  [T.Kin]: [
    (c) => `Our cousin, whom we married to ${c.x}, the ${c.o} of ${c.q}, writes that all is well. The letter is nine pages long. People to whom all is well do not write nine pages. On the seventh is a list of who comes to dinner, and what is said when the plates are gone.`,
    (c) => `The cousin we gave to ${c.x}, the ${c.o} of ${c.q}, has come home for a week, with two trunks. One is for a week. It seems that the ${c.o} snores, talks, and keeps the letters in the piano. The coachman would like to know how long to wait.`,
    (c) => `There is a child in the house of ${c.x}, the ${c.o} of ${c.q}, and it has our nose. Our cousin writes to ask who will hold it at the font, what is to be done about the ${c.o}’s temper, and whether we know how much is said in that house at breakfast.`,
  ],
  [T.Debts]: [ // lane v11
    (c) => `Our cousin, whom we married to ${c.x}, the ${c.o} of ${c.q}, writes that the silver has gone to be cleaned. All of it. It has been gone since spring. ${c.x} plays cards, and is not good at it, and the man who holds the paper has begun to call before breakfast.`,
    (c) => `It is a short letter this time. ${c.x}, the ${c.o} of ${c.q} and our cousin’s other half, owes money, and has told our cousin how much. Then ${c.x} remembered the rest. There is a lender in the hall, sitting on the good chair.`,
  ],
  [T.Guest]: [
    (c) => `Our cousin in the house of ${c.x} gives dinners now, and people come. Last week it was ${c.z}, the ${c.zo} of ${c.q}, who stayed until two, praised the goose, and asked what sort of people we are. “I said the best,” writes our cousin. “Was that right?”`,
    (c) => `“You will never guess who was here,” writes our cousin from the house of ${c.x}, and then tells us at once: ${c.z}, the ${c.zo} of ${c.q}, who has a bad knee, a good laugh, and nobody to talk to at court. There is a second page. It is about the knee.`,
  ],
  [T.Grown]: [
    (c) => `The child of ${c.x}, the ${c.o} of ${c.q}, who came to us with one box, is taller than the door now, rides our horses, and says “we” and means us. ${c.x} has written to ask when it is coming home. It has read the letter, and has gone out to the horses.`,
    (c) => `Somebody at ${c.t} knows every stair that creaks, and every cousin who does. It is the child of ${c.x}, the ${c.o} of ${c.q}, and it is a child no longer: it beat the steward at chess last night. What shall it be? It has asked, very politely, and is waiting.`,
    (c) => `We promised ${c.x}, the ${c.o} of ${c.q}, to send back the child with good manners. The manners have been ready for a year. Nobody at ${c.t} has liked to mention it, and the cook has begun to cry in advance.`,
  ],
  [T.Heir]: [
    (c) => `Our heir writes from court. The food is good, the guard is friendly, and ${c.ruler} loses at cards with grace. There are eleven lines about somebody’s eyes. At the end is one about a door that is never quite closed when the council sits.`,
    (c) => `We sent the heir to court to be looked at. It appears that the heir has been looking back. ${cap(c.ruler)} has given our heir a horse, a chair near the fire, and the run of the palace. At ${c.t} an aunt has asked whose heir it is, exactly.`,
    (c) => `Three years at court, and our heir bows like them, laughs like them, and has sent home for the good boots. ${cap(c.ruler)} says there has never been a better guest. A guest is what one calls it. The word is not used at ${c.t}.`,
  ],
  [T.Ruin]: [
    (c) => `The last tavern is shut. The steward has walked to ${c.t} with the keys of doors that are not there any more, and lays them on the table in a row. “I never asked whose they were,” he says. “I should like to say so now, in case anybody else does.”`,
    (c) => `There is nobody left at the back doors, because there are no back doors. The steward has brought the keys up to ${c.t}, and a cat. An aunt remarks that a duke with a castle, a name and a cat has been known to live quite well.`,
    (c) => `${c.n} owns no house in any town tonight. The steward gives back his keys, and stays for soup. It is quiet at ${c.t}. The portrait in the hall looks as if it had always said so.`,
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
    case T.Kin * 8: return 'Have our cousin write more often'
    case T.Kin * 8 + 1: return 'Stand godparent to their first child'
    case T.Kin * 8 + 2: return 'Call our cousin home'
    case T.Debts * 8: return `Pay it all, and say nothing` // lane v11
    case T.Debts * 8 + 1: return 'Buy the paper, and keep it'
    case T.Debts * 8 + 2: return 'Let the lender have the chairs'
    case T.Guest * 8: return `Send ${c.z} something for the knee`
    case T.Guest * 8 + 1: return 'Pay for a whole winter of dinners'
    case T.Grown * 8: return 'Keep it: it is one of us now'
    case T.Grown * 8 + 1: return `Send it back to ${c.x}, with a good post`
    case T.Grown * 8 + 2: return `Marry it well, and take the dowry`
    case T.Heir * 8: return 'Ask the heir to listen for us'
    case T.Heir * 8 + 1: return 'Bring the heir home'
    case T.Heir * 8 + 2: return 'Let the heir marry there'
    case T.Ruin * 8: return `Open one small house at ${c.t}`
    case T.Ruin * 8 + 1: return 'Go home, and be a duke'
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
    case T.Summons * 8 + 2: return j('Nobody asks a question in front of three hundred horses.', `For ${num(OPEN.favourYears)} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes, and three can be asked in a season${(c0.favour ?? -1) >= year ? ` (we have that until ${c0.favour}; it is only renewed)` : ''}.`, move)
    case T.Ward * 8: return `Children write home. Reminded of it one day, ${c.x} says yes far more often (${n0(100 * OPEN.paper)} points), for about a third of what a wedding costs, and likes us a little less.`
    case T.Ward * 8 + 1: return `It cries at the gate, and then names the pony after us. Asked for something one day, ${c.x} says yes more often (${n0(100 * OPEN.owes)} points) and for about half the price.`
    case T.Ward * 8 + 2: return j(`Coin today. But ${c.x} had meant it for us, and will speak against us as long as they serve.`, move)
    case T.Rival * 8: return j(`One cousin, one dowry, and it is a family matter.`, move, `For ${OPEN.frontYears} years our houses in ${c.q} draw two fifths less notice${(c0.front ?? -1) >= year ? ` (longer, not less: it holds until ${c0.front} already)` : ''}.`)
    case T.Rival * 8 + 1: return j(`They have wanted it since their grandfather. It costs about ${marks(-o.yearly)} a year for ${num(DUKE.millYears)} years.`, move)
    case T.Rival * 8 + 2: return `${p(o.odds)} that the crown has something better to read: exposure ${exp(o.exposure)}. If not, it asks how we came by them: exposure ${exp(o.traced)}.`
    case T.Doubt * 8: return `${belief(LAMP.xBread)} Nobody doubts with their mouth full.`
    case T.Doubt * 8 + 1: return j(belief(LAMP.preach), 'The market has ears, and some of them are paid.', move)
    case T.Doubt * 8 + 2: { const x = o.who >= 0 ? personOf(h, o.who) : null; return `${belief(LAMP.sendHome)} ${x ? `Our ${OFFICE_WORD[x.role]} believes least, and goes first.` : 'Whoever believes least goes first.'} A small house prays better.` }
    case T.Kin * 8: return `Our cousin tells us what ${c.x} hears about us. ${p(o.odds)} that nobody notices: exposure ${exp(c0.exposure)} → ${exp(o.exposure)}. If ${c.x} finds the letters, they are much colder to us.`
    case T.Kin * 8 + 1: return `A silver cup, and a speech. ${c.x} is far more ours for it, and asks for nothing more for ${num(DUKE.godYears)} years.`
    case T.Kin * 8 + 2: return `Most of the dowry comes back, and the cousin may marry again. ${c.x} is much colder, and a new reign may dismiss them like anybody else.`
    case T.Debts * 8: return `Nobody hears of it. ${c.x} is far more ours, and cannot say so without blushing.` // lane v11
    case T.Debts * 8 + 1: return `For about half of the sum. From now on ${c.x} serves for half the pay, and knows why. They are a little colder, and would not dare to leave.`
    case T.Debts * 8 + 2: return j(`It costs nothing, and the town laughs at ${c.x} instead of wondering about us. ${c.x} is much colder.`, move)
    case T.Guest * 8: return `A small present, and a friend in the making: asked for something one day, ${c.z} says yes more often (${n0(100 * OPEN.owes)} points) and for about half the price.`
    case T.Guest * 8 + 1: return j(`Everybody who matters eats at our cousin’s: for ${num(OPEN.favourYears)} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes, and three can be asked in a season.`, move)
    case T.Grown * 8: return `One more of our name who can marry. ${c.x} is a little colder, and does not say why.`
    case T.Grown * 8 + 1: return `${c.x} has somebody at home who says “we” and means us: more ours if they serve us; if not, they owe us, and say yes more often, for half the price.`
    case T.Grown * 8 + 2: return `Coin today. ${c.x} had other plans for their child, and is much colder.`
    case T.Heir * 8: return `${p(o.odds)} that the heir hears the council through the door: ${c0.informer ? `for ${num(OPEN.favourYears)} years officials are ${n0(100 * OPEN.favour)} points likelier to say yes` : 'an informer at court, who costs us what informers cost'}. If not, the heir answers for it, nobody will marry us, and exposure is ${exp(o.traced)}.`
    case T.Heir * 8 + 1: return j(`One more of our name who can marry. The crown says it is sorry, and watches us as hard as before.`, move)
    case T.Heir * 8 + 2: return `The dearest wedding we ever paid for: ${c0.reign >= 0 ? rulerTitle(h.rulers![c0.reign]) : 'this ruler'} is family, and will not hunt us. The crown watches us as before, and the heir does not come home.`
    case T.Ruin * 8: return `A ${['tavern', 'gaming house', 'wine house', 'music house'][o.detail] ?? 'house'} on our own land, on credit: about ${marks(-o.yearly)} a year for ${num(DUKE.creditYears)} years. We begin again.`
    case T.Ruin * 8 + 1: return 'We give it up, while it is ours to give up. Nobody is taken, nothing is found, and the story of this network ends here.'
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
    case T.Kin * 8: return well ? `our cousin writes every week now, and ${c.x} is pleased that somebody in the house does` : `${c.x} found one of the letters, read it twice, and has moved to the other end of the table`
    case T.Kin * 8 + 1: return `the child of ${c.x} was held at the font by a duke, and bit the duke`
    case T.Kin * 8 + 2: return `our cousin is home, and ${c.x} has sent the trunks after, unpacked`
    case T.Debts * 8: return `what ${c.x} owed is paid, and nobody has said a word about it, several times` // lane v11
    case T.Debts * 8 + 1: return `the paper with the name of ${c.x} on it lies in our second drawer`
    case T.Debts * 8 + 2: return `the lender drove away with the chairs of ${c.x}, and sat on one`
    case T.Guest * 8: return `${c.z} has the ointment, and walks past our cousin’s window every day to show it`
    case T.Guest * 8 + 1: return 'our cousin’s cook has asked for a second cook'
    case T.Grown * 8: return `the child of ${c.x} has a chair at our table, and has quarrelled with an aunt, so it is official`
    case T.Grown * 8 + 1: return `the child of ${c.x} went home with a post, two horses and our way of holding a fork`
    case T.Grown * 8 + 2: return `there was a fine wedding, and ${c.x} sat through it with their hat on`
    case T.Heir * 8: return well ? 'the heir has taken a chair near the council’s door, for the warmth' : 'the heir was found at the council’s door, on one knee, and said that it was a shoe'
    case T.Heir * 8 + 1: return 'the heir is home, and says “at court we” at every meal'
    case T.Heir * 8 + 2: return 'there was a wedding at court, and we cried, and counted the guard'
    case T.Ruin * 8: return `there is a lamp over a small door at ${c.t}, and the steward has his keys back`
    case T.Ruin * 8 + 1: return 'we went home'
    case T.Gold * 8: return 'half the chest went out by the kitchen door, in soup bowls'
    case T.Gold * 8 + 1: return well ? 'the new bell is very loud, and nobody has asked about the rest' : 'the new bell is very loud, and so was the question'
  }
  return ''
}
export const houseTaleWait = (t: NetTale): string => t.id === T.Table ? 'We pass the soup.' : t.id === T.Summons ? `We write that it is the chest. The crown sends a doctor, and draws its own conclusions: exposure +${DUKE.xIll}.` : t.id === T.Ward ? 'We regret that the roof is being mended.' : t.id === T.Rival ? 'We send back a basket of our own. It is a better basket.'
  : t.id === T.Debts ? 'We write back about the weather.' : t.id === T.Guest ? 'We are glad that everybody is eating.' : t.id === T.Kin ? 'We send a blanket, and love to everybody.' : t.id === T.Grown ? 'It stays where it is, and grows. Nobody decides anything.' : t.id === T.Heir ? 'We send the good boots.' : t.id === T.Ruin ? 'We put the keys in a drawer, and say nothing for a while.'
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
/** The end of a duke who gave it up. */
export const retiredWords = (h: History): string => `${nobleName(h)} went home`
export const retiredEpilogue = (h: History): string => `Nobody was taken, and nothing was found. At ${seatTown(h, h.years)} they grow pears now, and are thought rather dull. Every year the crown sends a ham. It is a perfectly good ham.`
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
    case NobleLog.Dined: return 'the peers dined with us, all of them, twice, and left with full pockets'
    case NobleLog.GaveLand: return `half of the land about ${t} went back to the crown, with a bow`
    case NobleLog.HeirHeld: return 'the heir at court was taken from the dinner table to answer for us; no house will marry into ours now'
    case NobleLog.HeirHome: return 'the heir came home from court, taller, and bows to everybody'
    case NobleLog.StayedAway: return `the crown’s doctor came to ${t}, found us in good health, and wrote it down`
    case NobleLog.Cousin: return `another cousin of ${n} is old enough to marry, and has been told to stand up straight`
  }
  return ''
}

/** The crown knows: what waits for a duke. */
export const peersWords = (h: History, c: NetCard, who: string, q: string): string => `${who} has our name, and it is a very old one, so it goes before the peers of ${q}: next year they judge ${nobleName(h)}. ${oddsPct(c.peers!)} that they spare us, more for every great office that is ours; then it costs two fifths of the purse. If not, we are struck from the roll: no land, no name, no network, and it is over. Peers can be spoken to before they sit.`
export const peersWait = (c: NetCard): string => `We put on the good coat. ${oddsPct(c.peers!)} that our peers spare us.`

// ---------- a season at court ----------

/** The peers count a great house's offices ('' while there is nothing to count). */
export function talkWords(c: NetCard): string {
  const n = [0, 1, 2, 3, 4].filter((i) => c.offices & (1 << i)).length
  return c.peers === undefined || n < 2 ? '' : n === 2 ? ' The peers have begun to count our offices: the fourth will be the hard one.' : ' The peers count our offices aloud: people hesitate to be the fourth, and everybody hears who it is.'
}
export function dukeSeason(c: NetCard, q: string): string {
  const kin = c.kin ?? 0
  return `The court of ${q} has come to town for the season, and we dine with all of it. A wedding, a place in our gift, or a child brought up in our hall: each suits some of them and offends others. ${kin > 0 ? `${cap(num(kin))} of our cousins could marry.` : 'We have no cousin left to marry off this year.'}${talkWords(c)}`
}
/** How many an order can ask this season, and why. */
export function lampSeason(c: NetCard, year: number): string {
  const more = (c.lamp ?? 0) >= LAMP.many, n = 1 + (more ? 1 : 0) + ((c.favour ?? -1) >= year ? 1 : 0)
  return `Belief is ${Math.round(c.lamp ?? 0)}: ${n === 1 ? `we can ask one; from ${LAMP.many} on, two` : `${num(n)} can be asked`}.`
}
/** What a duke can do before the peers sit (the hunt's card when the crown knows). */
export const pleaLabel = (key: number): string => (key === K.DoorDeal ? 'Dine the peers, all of them' : 'Give half the land back')
export const pleaNote = (key: number, o: Opt, c: NetCard): string => (key === K.DoorDeal ? `Eleven courses, and nobody mentions it. ${oddsPct(c.peers ?? 0)} → ${oddsPct(o.odds)} that they spare us.`
  : `A loyal house asks for so little. ${oddsPct(c.peers ?? 0)} → ${oddsPct(o.odds)} that they spare us. The rents are half of what they were, for good: about ${marks(-o.yearly)} less a year.`)
export const dukeAsk = (key: number, who: string, many: boolean, paper: boolean): string => (many
  ? key === K.BuyOfficial ? `Weddings for ${who}` : key === K.OfferWant ? `Places for ${who}` : `Bring up the children of ${who}`
  : `Only ${who}: ${key === K.BuyOfficial ? 'one of our cousins to marry' : key === K.OfferWant ? 'a place in our gift' : paper ? 'what we hold over them' : 'a child in our hall'}`)
export const dukeHow = (key: number): string => (key === K.BuyOfficial ? 'Family: far more ours, and a new reign seldom dismisses them. But everyone sees a wedding.' : key === K.OfferWant ? 'Paid out of our rents, every year.' : 'An honour, and a hint: they are colder for it, and an enemy if refused.')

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
export const orderNote = 'Nobody is paid, and nobody can be bought: they come for what they want most, or for what we know, and cost us only bread, candles and a back stair. A tenth of the chest goes to the poor every year. An order lives on belief, and belief grows thin with every office, every house, and every mark in that chest.'
