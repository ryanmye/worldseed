// T9, the usurper's child: the crown was taken, and is now merely inherited.
//
// Trigger   the child of someone who took the throne by force, claim or conquest inherits it, grown.
// The other person is the old steward, who served the house before, and has never yet called the new one by its title: loyal to the
// work or to the past (data 3), as one line of the opening card shows.
// 0 The word left out        seat the steward at your right hand / give the old house its graves back / dismiss the old servants / let it pass
// 1 The letters              the steward has been writing to someone: read them / burn them unread / arrest
// Payoff    LONG years, or the reign's end: whether the word was said.
//
// data: 0 how the parent took it (AccessionHow), 1 years the parent reigned, 2 the steward a woman, 3 the steward's letters are a plot,
// 4 course (FIRST), 5 cards read, 6 the letters (LET), 7 year of the accession, 8 years reigned at the end, 9 ended by violence, 10 the parent a woman
import { AccessionHow, DecisionKind, SeatOptionKey as K } from '../../../../contract.ts'
import { ADULT, cap1, former, fresh, lastCard, levy, num, placate, purge, violentEnd, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryRun, type StoryWords } from './types.ts'

const FRESH = 2, MID = 4, LONG = 14
const FIRST = { Passed: 0, Seated: 1, Graves: 2, Dismissed: 3 } as const
const LET = { None: 0, Read: 1, Burned: 2, Arrested: 3 } as const
const OUT = { Said: 1, NeverSaid: 2, Died: 3, Killed: 4 } as const

function readAnswer(run: StoryRun): void {
  const a = run.data, c = fresh(run, 5)
  if (c === null) return
  if (c.stage === 0) a[4] = c.key === K.StoryRaise ? FIRST.Seated : c.key === K.StoryBuy ? (c.failed ? FIRST.Passed : FIRST.Graves) : c.key === K.StoryExile ? FIRST.Dismissed : FIRST.Passed
  else a[6] = c.key === K.StoryProbe ? LET.Read : c.key === K.StoryBreak ? LET.Arrested : LET.Burned
}

function cast(w: StoryWords, a: readonly number[]) {
  const f = a[2] === 1
  return { O: w.stranger(a[7] * 7 + 3, f), o: w.pronouns(f), who: w.name, par: a[10] ? 'mother' : 'father', title: w.female ? 'my queen' : 'my king', king: w.female ? 'queen' : 'king', was: former(w) }
}

export const story: StoryDef = {
  id: 9, key: 'usurpersheir', kind: DecisionKind.StoryKin, ready: true, drama: 7, cool: 80, maxYears: 30,

  begin(v) {
    const R = v.R, r = v.r, pred = R.rPred[r], acc = R.rAcc[r]
    if (v.house < 0 || pred < 0 || v.year - acc > FRESH || acc - R.rBorn[r] < ADULT) return null
    if (R.rHow[r] !== AccessionHow.Inherited && R.rHow[r] !== AccessionHow.Elected) return null
    const how = R.rHow[pred]
    if (R.rParent[r] !== pred || R.rDyn[pred] !== v.house || R.rPred[pred] < 0 || R.rDyn[R.rPred[pred]] === v.house) return null
    if (how !== AccessionHow.Usurped && how !== AccessionHow.Claimed && how !== AccessionHow.Conquered) return null
    return {
      data: [how, R.rEnd[pred] - R.rAcc[pred], r % 3 === 0 ? 1 : 0, (R.rBorn[r] + pred) % 2, FIRST.Passed, 0, LET.None, acc, 0, 0, R.rFemale[pred]],
      card: { stage: 0, options: [
        { key: K.StoryRaise, orders: levy(v), effects: [['defer', 0.4]] },
        { key: K.StoryBuy, orders: placate(v) },
        { key: K.StoryExile, orders: purge(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, R = v.R
    readAnswer(run)
    if (v.r !== run.reign) {
      a[8] = R.rEnd[run.reign] - a[7]; a[9] = violentEnd(R.rCause[run.reign]) ? 1 : 0
      return { end: a[9] ? OUT.Killed : OUT.Died }
    }
    a[8] = v.year - a[7]
    if (a[8] >= LONG) return { end: a[6] === LET.Arrested || a[4] === FIRST.Dismissed || (a[3] && a[6] === LET.None) ? OUT.NeverSaid : OUT.Said }
    if (lastCard(run).stage > 0 || v.year < run.start + MID) return null
    return { card: { stage: 1, options: [
      { key: K.StoryProbe, orders: placate(v) },
      { key: K.StoryWait, orders: [], effects: [['defer', a[3] ? 0.8 : 0.5]] },
      { key: K.StoryBreak, orders: purge(v) },
    ] } }
  },

  card(w, stage, a): CardWords {
    const { O, o, who, par, title, was } = cast(w, a), plot = a[3] === 1
    const took = a[0] === AccessionHow.Conquered ? 'was set on the throne by a victorious army' : a[0] === AccessionHow.Claimed ? 'won the throne with a sword and an argument' : 'took the throne from the house that had it'
    if (stage === 0) {
      const sign = plot
        ? w.pick(4, [`${cap1(o.he)} was wearing the old house’s ring, turned inwards.`, `${cap1(o.he)} set a place for nobody at the foot of the table, and saw ${who} notice.`])
        : w.pick(4, [`${cap1(o.he)} had been up since four about the candles.`, `${cap1(o.he)} had already moved ${who}’s chair out of the draught.`])
      return {
        title: `The word left out: ${w.ruler}`,
        situation: w.pick(1, [
          `${who}’s ${par}, ${was}, ${took}, and kept it ${years(Math.max(1, a[1]))}. ${who} has only inherited it, which is a different thing, and ${w.he} thought that everyone would see that. ${O} was steward here before any of them. At the crowning supper ${o.he} bent to ${who}’s ear and said, “The fish is served.” Not: “The fish is served, ${title}.” In all these years nobody of the family has ever had the word from ${o.him}. ${sign}`,
          `Everyone at ${w.capital} calls ${who} “${title}”, as they called ${was} before ${w.him}: promptly, and a little too loud. ${cap1(was)} ${took}. The lords remember, and so does ${O}, the steward, who has kept the keys since the old house’s day. ${cap1(o.he)} says “yes” and “no” and “it is raining”. ${cap1(o.he)} leaves a small space at the end, where the word would go. ${sign}`,
        ]),
        options: {
          [K.StoryRaise]: { label: `Seat ${O} at your right hand, above the lords`, likely: `The one honest face in the hall, where all can see it. The lords who helped your ${par} will ask what that was for, and the feast is paid for by the towns.`, came: () => `${O} sat at the right hand and ate very little, and the lords who had held that seat for ${years(Math.max(1, a[1]))} counted the places between` },
          [K.StoryBuy]: { label: 'Give the old house its graves back', likely: `Stone, masons and a procession, for the people your ${par} put out. It says aloud that something was taken.`, came: (ok) => ok ? `the old rulers were laid side by side again under their own names, and ${O} walked behind them in ${o.his} best coat` : `the stones were ordered and could not be paid for, and stood in the mason’s yard with half the names on them` },
          [K.StoryExile]: { label: 'Dismiss everyone who served before', likely: `A household that has only ever known your family. Forty people who know every door of this palace will be standing outside it.`, came: (ok) => ok ? `forty old servants left in a line, ${O} last, who locked up behind ${o.him} and handed in the keys with the right labels on` : `forty old servants were told to go in the morning, and somebody let their friends in during the night` },
          [K.StoryWait]: { label: 'Say that the fish is very good', likely: `It is only a word. The lords heard it left out too, and saw you let it go.`, came: () => `${who} praised the fish, and ${O} said that ${o.he} would tell the kitchen` },
        },
      }
    }
    const where = a[4] === FIRST.Dismissed ? `${O} has been gone from the palace since the dismissals, but not from the city.` : a[4] === FIRST.Seated ? `${O} still sits at the right hand, and still leaves the word out.` : a[4] === FIRST.Graves ? `${O} tends the old graves on feast days. ${cap1(o.he)} thanked ${who} for them once, in four words, none of which was the one.` : `${O} still brings the news of the weather and leaves the word out.`
    return {
      title: `The letters: ${O}`,
      situation: w.pick(2, [
        `${where} Now a groom has brought ${who} a packet tied with kitchen string: ${num(12 + (a[7] % 9))} letters in ${O}’s hand, stopped on the road to the border. There are cousins of the old house over that border. The seals are whole. ${O} knows that the packet was taken, and has come and stood in the doorway. ${cap1(o.he)} is not going to say anything unless asked.`,
        `${where} It turns out that ${o.he} writes a letter every month, and has done for years, to an address across the border where the old house has friends. A captain, meaning well, has seized the last ${num(12 + (a[7] % 9))} of them. They are on the table, unopened. ${plot ? `${O} looks at them the way one looks at a dog that might bite.` : `${O} looks at them as if they had been read already, and is blushing.`}`,
      ]),
      options: {
        [K.StoryProbe]: { label: 'Break the seals and read them aloud', likely: `Then you will know. So will the room. Whatever is in them, there will be lords to be kept quiet about it, and that costs gold.`, came: () => plot ? `the letters listed the watches, the keys and which of the lords might be asked; ${O} heard ${o.his} own words out, standing up, and then named the lords as well` : `they were about ${who}: how ${w.he} slept, what ${w.he} had said to the envoys, that ${w.he} was kinder than ${w.his} ${par} had been; ${O} had been writing to an old friend, for years, to say that it was turning out all right` },
        [K.StoryWait]: { label: 'Burn them unread, with the steward watching', likely: `You will never know. ${cap1(o.he)} will know that. The captain who brought them will tell the lords what becomes of evidence here.`, came: () => `the packet burned slowly, because of the string, and ${O} watched all of it, and then asked if there would be anything else` },
        [K.StoryBreak]: { label: `Arrest ${O}, and ask afterwards`, likely: `Letters over the border are letters over the border. ${cap1(o.he)} has more friends below stairs than you have above.`, came: (ok) => !ok ? `${O} was not in ${o.his} room when the guard came, and the back gate, of which ${o.he} had once had the key, was open` : plot ? `${O} was taken, and three lords left the city before the seals were even broken` : `${O} was taken; then somebody read the letters, and nobody at court would meet ${who}’s eye for a week` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { O, o, who, par, title, king, was } = cast(w, a), plot = a[3] === 1, y = num(a[8])
    const burned = a[6] === LET.Burned
    switch (out) {
      case OUT.Said: return plot
        ? `${who} had reigned ${y} years when ${O}, very old, asked to see ${w.him}. ${burned ? `There had been things in those letters, ${o.he} said, that ${o.he} would not have survived. ${cap1(o.he)} had never sent another.` : `${cap1(o.he)} had been forgiven once in front of the whole room, ${o.he} said, and had been thinking about it since.`} ${cap1(o.he)} had only come to say good night. “Good night, ${title},” ${o.he} said.`
        : `In the autumn of a dull, good year, ${O} bent to ${who}’s ear at supper and said, “The fish is served, ${title}.” ${cap1(o.he)} went straight on to the next guest. ${who} had to look at ${w.his} plate for some time. After ${y} years nobody in ${w.us} still remembered that anything had been stolen.`
      case OUT.NeverSaid: return a[6] === LET.Arrested
        ? `${who} has reigned ${y} years, and is called “${title}” by everyone who is left. ${O} never came back to the palace. ${plot ? 'It had been a plot; there had been proof.' : 'It had been a friendly letter.'} ${cap1(w.he)} finds that it is the small silence at the end of “it is raining” that ${w.he} listens for.`
        : `${who} has reigned ${y} years. ${a[4] === FIRST.Dismissed ? `${O} died in a rented room by the river gate, and the landlady says that ${o.he} spoke of the family often: of “the young one”, never of “the ${king}”.` : `${O} died in the spring with the keys under ${o.his} pillow, and the word unsaid.`} The crown is as lawful now as any other, and nobody disputes it except in what they leave out.`
      case OUT.Died: return `${who} died after ${y} years, still the ${w.female ? 'daughter' : 'son'} of ${was} to the lords who had known ${was}. ${a[6] === LET.Arrested || a[4] === FIRST.Dismissed ? `There was nobody left in the house who knew how the old rulers used to be laid out, and it was done from a book.` : `${O} washed the body, as ${o.he} had for the old house. The chaplain heard ${o.him} say something at the end of it. “Good night,” it was, and one word more.`}`
      case OUT.Killed: return `What ${who}’s ${par} took by force was, after ${y} years, taken from ${who} in the same way. ${plot && a[6] !== LET.Read && a[6] !== LET.Arrested ? `The gate had been opened from inside, by somebody with the old keys.` : `${O} was the only one who did not run. ${cap1(o.he)} is said to have stood in the door and told them that they might not go in to the ${king} in those boots.`}`
      case End.Swept: {
        const l = lastCard(run)
        if (l.failed) return `${who} moved against the old servants, and found out whose palace it was. By morning the house of ${was} had gone the way it came, and ${O} was laying the table for somebody else.`
        return `${cap1(was)} took the throne of ${w.us} from one house, and ${who} has lost it to another. ${O} has served three families now. ${cap1(o.he)} told the new ${w.pick(6, ['ruler', 'master'])} that the fish was served, and left a small space at the end.`
      }
    }
    return `${O} never did say the word, and after a time ${who} stopped waiting for it. The rain came and went, and was announced.`
  },

  epitaph(w, out, run) {
    const { O, par } = cast(w, run.data)
    switch (out) {
      case OUT.Said: return `${cap1(w.his)} ${par} took the crown; ${w.he} was given it, one evening, by ${O}.`
      case OUT.NeverSaid: return `${cap1(w.he)} inherited a stolen crown, and could never quite get a receipt.`
      case OUT.Killed: return `${cap1(w.he)} lost the crown as ${w.his} ${par} had got it.`
    }
    return ''
  },

  primer: '**The usurper’s child.** The last ruler took the throne; this one has only inherited it. The old steward, who served the house before, has never once used the title. Honour the steward, give the old house its graves back, dismiss everyone who served before, or let it pass. Years later a packet of the steward’s letters is stopped at the border. Read them, burn them unread, or arrest the writer: whether they are a plot depends on the steward, and one line of the first card hints at it. What the steward says at the end depends on both answers.',
  persona: 'Cautious gives the graves back and burns or reads the letters. Aggressive dismisses the old servants and arrests the steward. Greedy for Endure gives the graves back (the throne is safer for years) and reads the letters.',
}
