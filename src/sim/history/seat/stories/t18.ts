// T18, the election: a crown won by one pebble, and the elector who cast it.
//
// Trigger   a grown ruler of an elective realm is chosen (RulerAcceded, Elected). The elector whose vote decided it holds that a crown should
//           be given, never owned: the blank sheet is for that. The payoff is the next election, whatever the sim makes of it.
// 0 One pebble          the year of the election: sign a blank sheet / a present for all nine / be crowned without the elector's oath
// 1 what came of that   ASK years on. Signed: the sheet comes back filled in (keep it / buy it / deny it / defy it). Paid: the others want
//                       more. Refused: the elector sits in a hall of their own, and the chairs are filling
// 2 The cups are washed the ruler old, or long on the throne: ask for the heir / pay the nine / say nothing
// Payoff    the reign's end: the named one chosen, another of the house, a throne taken without a vote, no vote at all, or another house.
//
// data: 0 the elector is a woman, 1 cards whose answer was read, 2 the option taken at 0 (its key), 3 what was done about it (DID),
// 4 an heir's birth year (0: none) and 5 a woman, 6 the birth year of the heir put forward (0), 7 the nine were paid at the last (1),
// 8 the age of the heir at the card, 9 the one put forward is a woman
import { AccessionHow, DecisionKind, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun } from './types.ts'
import { asCrowned } from './blood.ts'
import { canPay, cap1, lawHeir, num, outsider, pay, years } from './realm.ts'

const ASK = 5, OLD = 52, LONG = 22, REST = 5, ELECTIVE = 2
const DID = { Nothing: 0, Kept: 1, Denied: 2, Bought: 3, Defied: 4, PaidMore: 5, Refused: 6, Tolls: 7, Arrested: 8, Sat: 9, Chairs: 10, Broke: 11 } as const
const OUT = { Chosen: 1, House: 2, Seized: 3, NoVote: 4 } as const

/** Reads the answer to the last card into the data (once). */
function answer(run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[1] >= n) return
  a[1] = n
  const { stage, key, failed } = run.cards[n - 1]
  if (stage === 0) a[2] = key === K.StoryBuy && failed ? K.StoryGuard : key // (a present promised and not sent: no oath either)
  else if (stage === 1) {
    if (key === K.StoryNameHeir) { a[3] = DID.Defied; a[6] = a[4]; a[9] = a[5] }
    else if (failed) a[3] = DID.Broke
    else if (a[2] === K.StoryEntrust) a[3] = key === K.StoryTake ? DID.Denied : key === K.StoryBuy ? DID.Bought : DID.Kept
    else if (a[2] === K.StoryBuy) a[3] = key === K.StoryTake ? DID.Refused : key === K.StoryBuy ? DID.PaidMore : DID.Tolls
    else a[3] = key === K.StoryBreak ? DID.Arrested : key === K.StoryBuy ? DID.Chairs : DID.Sat
  } else {
    if (key === K.StoryNameHeir) { a[6] = a[4]; a[9] = a[5] }
    if (key === K.StoryBuy && !failed) a[7] = 1
  }
}

const options = (xs: (StoryOption | null)[]): StoryOption[] => xs.filter((x) => x !== null)

export const story: StoryDef = {
  id: 18, key: 'election', kind: DecisionKind.StoryCrown, ready: true, drama: 4, cool: 200, maxYears: 55,

  begin(v) {
    const { R, r, year, p } = v
    if (R.rAcc[r] !== year || v.house < 0 || R.rHow[r] !== AccessionHow.Elected || R.law[v.ps.pPeople[p]] !== ELECTIVE || year - R.rBorn[r] < 16) return null
    return {
      data: [((r * 13 + year) >> 1) & 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      card: { stage: 0, options: options([
        { key: K.StoryEntrust, orders: [], effects: [['defer', 0.7]] },
        canPay(v) ? pay(v) : null,
        { key: K.StoryGuard, orders: [[OrderKind.Levy, p, -1]] },
      ]) },
    }
  },

  step(v, run) {
    const a = run.data, { R, year, p } = v, last = run.cards[run.cards.length - 1]
    answer(run)
    if (v.r !== run.reign) {
      const how = R.rHow[v.r]
      return { end: how === AccessionHow.Usurped ? OUT.Seized : how !== AccessionHow.Elected ? OUT.NoVote : a[6] > 0 && R.rBorn[v.r] === a[6] ? OUT.Chosen : OUT.House }
    }
    if (last.stage === 2 || (last.failed && last.key === K.StoryBreak)) return null // (the next election, or the elector struck first)
    const old = year - R.rBorn[run.reign] >= OLD || year >= run.start + LONG
    if (last.stage === 0 ? year < run.start + ASK : !old || year < last.year + REST) return null
    const h = lawHeir(v, 6)
    a[4] = h ? h[0] : 0; a[5] = h ? h[1] : 0; a[8] = h ? year - h[0] : 0
    const name: StoryOption | null = h ? { key: K.StoryNameHeir, orders: [[OrderKind.Designate, p, h[0]]], effects: [['ease', 0.85]] } : null
    // (whoever is paid for a vote keeps a hold on the crown: it costs Authority as well as coin)
    const gift = (n: number): StoryOption | null => canPay(v) ? { ...pay(v), effects: [['defer', n]] } : null
    if (last.stage === 1) return { card: { stage: 2, options: options([name, gift(0.8), { key: K.StoryWait, orders: [], effects: [['defer', 0.4]] }]) } }
    return { card: { stage: 1, options: options(
      a[2] === K.StoryEntrust ? [{ key: K.StoryWait, orders: [], effects: [['defer', 0.6]] }, name, gift(0.3), { key: K.StoryTake, orders: [], effects: [['reclaim']] }]
        : a[2] === K.StoryBuy ? [gift(0.8), { key: K.StoryTake, orders: [], effects: [['reclaim']] }, { key: K.StoryWait, orders: [], effects: [['defer', 1.2]] }]
          : [{ key: K.StoryBreak, orders: [[OrderKind.Purge, p, -1]] }, gift(0.6), { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] }],
    ) } }
  },

  card(w, stage, a): CardWords {
    const x = outsider(w, 18, a[0] === 1), X = x.name, me = w.name, heir = a[4] > 0 ? w.kin(a[4], a[5] === 1) : ''
    if (stage === 0) return {
      title: `One pebble: ${w.ruler}`,
      situation: w.pick(1, [
        `Nine electors, nine pebbles, two cups. ${me} has the crown of ${w.us} by one, and the one was ${X}’s. ${cap1(x.he)} came to the robing room afterwards with a sheet of paper and a pen. The sheet was blank. “Sign at the bottom,” ${x.he} said. “I will fill in the rest when I have thought about it.” ${cap1(x.he)} has not yet sworn the oath.`,
        `The electors of ${w.us} stood four and four, and ${X} went home and slept on it. In the morning ${x.he} dropped the ninth pebble in ${me}’s cup. Now everyone is waiting in the hall for ${X} to swear, and ${x.he} is waiting in the corridor for ${me} to sign a sheet with nothing on it.`,
        `${me} was chosen this morning, five pebbles to four. Eight of the electors of ${w.us} have sworn and gone in to eat. The ninth, ${X}, would like a signature first. ${cap1(x.he)} is quite open about it. There is nothing on the paper because ${x.he} does not want to be hurried.`,
      ]),
      options: {
        [K.StoryEntrust]: { label: 'Sign the blank sheet', likely: `${X} swears, and the nine stand together behind the throne. Some day ${me} will find out what was promised.`, came: () => `${me} signed at the bottom, ${X} blew on the ink, folded the sheet very small, and went in to swear` },
        [K.StoryBuy]: { label: 'Send all nine the same rich present instead', likely: 'Nobody can say that one vote was worth more than another. All nine learn that a vote is worth something.', came: (ok) => ok ? `nine carts went out, all alike; eight electors sent thanks, and ${X} sent the cart back` : 'nine presents were promised, the treasury could not find them, and nine electors were insulted together' },
        [K.StoryGuard]: { label: `Be crowned without ${X}’s oath`, likely: `${me} owes nobody anything. The crown pays for a guard at the door, the towns pay for the guard, and one chair in the hall stays empty.`, came: () => w.pick(7, [`${me} was crowned before eight electors and a great many guards, and ${X} watched it from a window across the square`, `the feast was laid for nine, ${me} sat down with eight, and the dogs had the ninth dinner`]) },
      },
    }
    if (stage === 1 && a[2] === K.StoryEntrust) return {
      title: `The sheet comes back: ${X}`,
      situation: `${w.pick(2, [
        `${X} has thought of something. ${cap1(x.he)} brought the sheet in ${x.his} own hand, and it is one line long, above ${me}’s signature:`,
        `The sheet arrived with the ordinary letters. ${X} has filled it in at last, in small neat writing, and it says only this:`,
      ])} “At the next election I will ask for the crown for nobody of my own blood.” ${heir ? `${heir}, who is ${num(a[8])}, has been taking lessons in how to sit still.` : `${me} had not thought yet about the next election.`} “It is given,” ${X} said, when ${me} asked ${x.him} why. “If your family has it twice you will all begin to think it is yours.”`,
      options: {
        [K.StoryWait]: { label: 'Keep the promise', likely: `${me}’s word is good, and people hear that it is. ${heir ? `${heir} will have to be told.` : 'The house may not have the crown again.'}`, came: () => heir ? `${me} told ${heir} that evening, and the lessons stopped` : `${me} read the line aloud to the council, so that nobody could help ${w.him} to forget it` },
        [K.StoryNameHeir]: { label: `Put ${heir} forward all the same`, likely: `The nine will know who is wanted. They will also have seen the sheet: ${X} has had copies made.`, came: () => `${heir} was presented to the electors, who were charming, and who had all read the sheet` },
        [K.StoryBuy]: { label: 'Buy the sheet back', likely: `${X} is not rich, and the roof of ${x.his} hall leaks. ${cap1(x.he)} may take the money and think less of ${me}.`, came: (ok) => ok ? `${X} took the money, mended ${x.his} roof, and told anyone who admired it what it had cost` : `there was not enough in the treasury to buy one sheet of paper, and ${X} kept it` },
        [K.StoryTake]: { label: 'Swear that the writing is forged', likely: `Half of it is ${X}’s writing, so it is half true. ${me} is rid of the promise and rules as ${w.he} likes, and nine electors remember how.`, came: () => `${me} swore that ${w.he} had never seen the line before, which was so, and the clerk wrote it down without looking up` },
      },
    }
    if (stage === 1 && a[2] === K.StoryBuy) return {
      title: 'The price of a pebble',
      situation: w.pick(3, [
        `Eight of the nine electors of ${w.us} have written. They were very pleased with the present, the first time. They wonder whether it was meant to be yearly. ${X}, who sent ${x.his} present back, came in person, and wants no money: only that ${me} should tell the other eight no, aloud, while ${x.he} is in the room.`,
        `An elector’s son was married last month, and there was a gap left in the row of gifts, with a card in it that said “The Crown”. Eight of them are at it now. The ninth, ${X}, has never kept a present. “You taught them that,” ${x.he} told ${me}. “You could still teach them something else.”`,
      ]),
      options: {
        [K.StoryBuy]: { label: 'Pay the eight again', likely: `They are friends for as long as the money lasts, and they know who needs whom. ${X} will not come again.`, came: (ok) => ok ? `eight carts went out, and the eight compared them` : 'the treasury came up short, and the eight compared notes on that instead' },
        [K.StoryTake]: { label: `Tell the eight no, with ${X} in the room`, likely: `The crown of ${w.us} stops being for sale, and ${me} rules without asking leave. Eight people who have votes, and friends, go home with empty carts.`, came: () => `${me} said no eight times, by name, and ${X} counted them off on ${x.his} fingers` },
        [K.StoryWait]: { label: 'Let them collect the river tolls themselves', likely: 'It costs the treasury nothing this year. Nobody has ever given a toll back.', came: () => `the eight put their own men on the bridges of ${w.us}, and the bridges became very well kept, and very dear` },
      },
    }
    if (stage === 1) return {
      title: `The empty chair: ${X}`,
      situation: w.pick(4, [
        `${X} has still not sworn. Twice a year ${x.he} sits in ${x.his} own hall, at a table with nine chairs, and waits to see who comes. At first nobody did. This spring three of the chairs were taken, and one of the three had brought a pebble.`,
        `The oath is five words long, and ${X} has still not said them. Children in ${w.capital} dare each other to ask ${x.him} why. Lately ${x.he} has been giving the reason to anyone who asks, at supper, and there are more suppers than there were. Three of the electors have been to several.`,
      ]),
      options: {
        [K.StoryBreak]: { label: `Arrest ${X} for keeping a second court`, likely: `An elector in chains frightens the other eight, which has its uses. If ${x.he} is warned, they may all come to ${x.his} table at once.`, came: (ok) => ok ? `${X} was taken from the head of ${x.his} own table, and the guests were asked to finish their supper` : `somebody warned ${X}, and when the guard came all nine chairs were full` },
        [K.StoryBuy]: { label: 'Keep a better table', likely: `The three can be fed at court, with something under the plate. Then it is they who decide how much. ${X} cannot be fed.`, came: (ok) => ok ? `the three found that they preferred the cooking at court, and ${X} sat with nine empty chairs again` : 'the better table was laid, the treasury could not fill it, and the three went back to the other one' },
        [K.StoryWait]: { label: `Go to ${X}’s hall, alone, and take a chair`, likely: `It is a long ride for a ruler, and a low chair. ${X} may say what ${x.he} wanted all along. Everyone will hear who went to whom.`, came: () => `${me} sat down in the fourth chair, and ${X} passed the bread, and said that all ${x.he} had ever wanted was for the crown to ask` },
      },
    }
    const past: Record<number, string> = {
      [DID.Nothing]: `${X} has been seen polishing something small.`,
      [DID.Kept]: `The sheet with ${me}’s promise on it still hangs in ${X}’s hall, in a frame.`,
      [DID.Denied]: `${X} still has the sheet that ${me} called a forgery, and brings it out for visitors.`,
      [DID.Bought]: `${X}’s roof does not leak, and ${x.he} has not forgotten why.`,
      [DID.Defied]: `They have all read the sheet by now, and they have all met ${heir || 'the family'}.`,
      [DID.PaidMore]: 'Eight of them have had two presents, and are wondering about a third.',
      [DID.Refused]: `Eight of them were once told no to their faces. ${X} has reminded them that it did them no harm.`,
      [DID.Tolls]: 'Eight of them have had the bridges for years, and would like to go on having them.',
      [DID.Arrested]: `There are eight of them, and an empty chair that nobody likes to sit next to.`,
      [DID.Sat]: `${X} swore in the end, and has told the story of the fourth chair so often that ${me} comes out of it rather well.`,
      [DID.Chairs]: `Three of them have eaten at court for years. ${X} has not.`,
      [DID.Broke]: `They remember an offer from the crown that turned out to have nothing in it.`,
    }
    return {
      title: `The cups are washed: ${w.ruler}, aged ${w.age}`,
      situation: `${w.pick(5, [
        `${me} coughed at the harvest feast, and by evening somebody had taken the two cups down from their shelf and washed them. Nobody means any harm by it. The electors of ${w.us} are only being ready.`,
        `The electors of ${w.us} have started asking after ${me}’s health, and then writing down the answer. ${me} is ${w.age}. The youngest of the electors has been sent to the river to choose pebbles.`,
      ])} ${past[a[3]]}`,
      options: {
        [K.StoryNameHeir]: { label: `Ask them for ${heir}, aloud`, likely: `${a[3] === DID.Kept ? `It breaks the promise, and ${X} will read it out. But the` : 'The'} electors know what they would be getting. They may still prefer something else, and now they can be blamed for it.`, came: () => a[3] === DID.Kept ? `${me} asked for ${heir}, and ${X} took the frame down from the wall and carried it into the hall` : `${heir} stood up when the name was said, and the electors looked at ${w.pronouns(a[5] === 1).him} for a long time, as people look at a horse` },
        [K.StoryBuy]: { label: `Send each of the electors a keepsake from ${me}`, likely: 'It buys quiet for the years that are left, and perhaps a vote. The electors will expect to be asked about other things too.', came: (ok) => ok ? `the electors were remembered, generously, and began to speak well of ${me}’s family` : 'the treasury had nothing in it to be remembered by' },
        [K.StoryWait]: { label: 'Leave them to choose', likely: `A crown that is given has to be given freely. While they wait to choose the next one, they will listen less to this one.`, came: () => `${me} asked only that the cups should be put back on the shelf until they were wanted` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, first = run.cards[0]?.key ?? a[2], x = outsider(w, 18, a[0] === 1), X = x.name, me = w.name, n = years(run.end - run.start), heir = a[6] > 0 ? w.kin(a[6], a[9] === 1) : ''
    const free = a[3] !== DID.Arrested, asked = heir !== ''
    const kept = a[3] === DID.Kept && !asked, broke = asked && first === K.StoryEntrust && a[3] !== DID.Bought
    switch (out) {
      case OUT.Chosen: return broke
        ? `They chose ${asCrowned(w, a[6], a[9] === 1, '')}. ${X} read the sheet out first, every word, with ${me}’s name at the bottom, and then the pebbles were counted. ${heir} has the crown of ${w.us}, and also a copy.`
        : a[7] || a[3] === DID.PaidMore ? `They chose ${asCrowned(w, a[6], a[9] === 1, '')}, as they had been asked to, and as they had been paid to. ${X} said that ${x.he} hoped it was the first reason.` : !free ? `They chose ${asCrowned(w, a[6], a[9] === 1, '')}, eight pebbles to none. The ninth chair was empty, and each of the eight had looked at it before voting.`
            : `They chose ${asCrowned(w, a[6], a[9] === 1, '')}. Nobody had been paid for it lately. ${X} was heard to say that asking was all right, so long as somebody was allowed to say no.`
      case OUT.House: return kept
        ? `${me} had promised to ask for nobody, and asked for nobody, and the electors of ${w.us} chose the same house again of their own accord. ${X} took the sheet out of its frame. It had been kept, ${x.he} said, and that was all ${x.he} had ever wanted to see.`
        : asked ? `The electors kept the house and not the choice: ${me} had asked for ${heir}, and somebody else of the family was crowned. They wished it to be clear who had chosen.`
          : a[3] === DID.Arrested ? `Eight electors chose the next ruler of ${w.us} from the same house, quickly, with the empty chair in the middle of them. It was unanimous. People noticed that.`
            : a[7] || a[3] === DID.PaidMore || a[3] === DID.Tolls ? w.pick(6, [`The electors chose the same house again. It had always looked after them. ${X} asked how much, and was told that the question was in poor taste.`, `The next ruler of ${w.us} came from the same house, by eight pebbles to one. The eight had been fed by ${me} for years, and voted like people who hoped to be asked again. The one was ${X}’s.`, `The electors had one question for the house of ${me}, which was whether the arrangements would go on. They would, and it was crowned. ${X} dropped ${x.his} pebble into neither cup.`])
              : `The electors argued for two days and then chose the same house again. ${X} dropped ${x.his} pebble last, as before, and this time asked for nothing.`
      case OUT.Seized: return `There was no counting of pebbles after ${me}. One of the family took the crown of ${w.us} without waiting to be asked, and the cups stayed on their shelf.${free ? ` “I always said that it was given,” said ${X}. “I did not say that everybody knew.”` : ` ${me} had shown them that an elector could be done without.`}`
      case OUT.NoVote: return `The next crown of ${w.us} was handed down without a vote. The law had changed while ${me} was looking the other way, or perhaps while ${w.he} was not. ${free ? `${X} keeps the ninth pebble in ${x.his} pocket, and turns it over when ${x.he} talks.` : 'It was easier than anybody had expected. There had only been eight of them left to ask.'}`
      case End.Swept: if (run.cards.some((c) => c.failed && c.key === K.StoryBreak)) return `The guard that ${me} sent for ${X} had found nine full chairs and turned round. ${me} had been given the crown of ${w.us} by one pebble, and had it for ${n}. When it went to another house ${X} had no oath to break, having never sworn one.`
        return kept
        ? `The crown of ${w.us} went to another house after ${n}, and nobody of ${me}’s blood had asked for it. ${me} had signed that before ${w.he} knew what it said, and had kept it afterwards, when ${w.he} did.`
        : first === K.StoryEntrust ? a[3] === DID.Nothing ? `The crown of ${w.us} went to another house after ${n}. ${X} still had the sheet with ${me}’s name at the bottom, and nothing on it. ${cap1(x.he)} never did say what ${x.he} would have written.` : `The crown of ${w.us} went to another house after ${n}. The sheet with ${me}’s name on it was found to have been right about that, whoever had written it.`
          : first === K.StoryBuy ? `The crown of ${w.us} went to another house after ${n}. ${me} had taught the electors that it could be bought, and somebody else had been listening.`
            : `The crown of ${w.us} went to another house after ${n}. ${X}, who had never sworn to ${me}, did not have to break an oath over it.`
    }
    return `${me} reigned so long that five of the nine electors died of it. By the end nobody in ${w.us} could say for certain where the cups were kept, or what it was that ${X} had wanted.`
  },

  epitaph(w, out, run) {
    const a = run.data, He = cap1(w.he), kept = a[3] === DID.Kept && a[6] === 0
    if (out === OUT.Chosen) return `${He} was given the crown by one pebble, and got it for ${w.kin(a[6], a[9] === 1)} as well.`
    if (kept && (out === OUT.House || out === End.Swept)) return `${He} was given the crown by one pebble, and kept the promise that came with it.`
    if (out === OUT.House) return `${He} was given the crown by one pebble, and left it to the electors to give again.`
    return ''
  },

  primer: '**The election.** In an elective realm a new ruler wins by one vote, and the elector who cast it wants something: a signature on a blank sheet. Sign, pay all the electors alike, or be crowned without that oath: each comes back five years later in its own way. When the ruler is old (or long on the throne) you may ask the electors for your heir, pay them, or leave them to choose. The story ends with the next election, and what the electors do then is the realm’s own history: naming an heir makes a contested vote less likely, never certain.',
  persona: 'Cautious sends the presents, then names the heir. Aggressive refuses the oath and arrests the elector, which can cost the throne. Always-defer signs, keeps the promise and lets the electors choose. Greedy for Endure looks at the heir: put a grown one forward; if there is none, pay.',
}
