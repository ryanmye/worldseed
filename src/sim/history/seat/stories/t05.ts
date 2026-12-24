// T5, the exile: an heir of the house that was driven out, at a neighbour's court.
//
// Trigger   a new house took the throne (usurper or conqueror) FROM..TO years ago, and an heir of the old one got away (rulers/claimants.ts).
// The other person is the exile, by the name the old house gave them (data 14 is that house), who wants either the throne or only to come home (data 5): what they
// took with them, in the opening card, shows which.
// 0 The empty bed            write that they may come home / watch the roads / announce that they are dead
// 1 A letter                 the exile is grown: bring them home (a marriage) / meet them in arms / send gold / no answer
// 2 The ferry                unanswered: with the neighbour's soldiers (who wants the throne), or alone and on foot (who wants to come home)
// Payoff    beaten, or crowned by force (the order's own draw: the only way an exile can win), or home, and perhaps an heir.
//
// data: 0 the row of the claimants, 1 birth year, 2 a woman, 3 kinship to the last ruler of the old house, 4 the neighbour, 5 wants the throne, 6 course (SAID),
// 7 cards read, 8 the year the house was driven out, 9 what became of them (FATE), 10 the year of it, 11-12 the ruler now (noteRuler), 13 our gold taken, 14 the old house
import { DecisionKind, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { claimOpen } from '../../rulers/claimants.ts'
import { ADULT, Kin, cap1, former, fresh, kinOf, kinWord, lastCard, levy, noteRuler, num, own, placate, purge, rulerNow, shelter, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const FROM = 1, TO = 4, GROWN = ADULT + 1, LATER = 5, NEXT = 4, HOLD = 10
const SAID = { Welcome: 1, Watched: 2, Dead: 3 } as const
const FATE = { None: 0, Beaten: 1, Home: 2, Paid: 3, Winter: 4, Shut: 5, Taken: 6 } as const
const OUT = { Beaten: 1, Home: 2, Paid: 3, Winter: 4, Shut: 5, Taken: 6, Crowned: 7, DiedAway: 8, Forgotten: 9 } as const

function readAnswer(v: StoryView, run: StoryRun): void {
  const a = run.data, c = fresh(run, 7)
  if (c === null) return
  if (c.stage === 0) { a[6] = c.key === K.StorySpare ? SAID.Welcome : c.key === K.StoryGuard ? SAID.Watched : SAID.Dead; return }
  if (c.failed && c.key !== K.StoryBuy) return
  const f = c.key === K.StoryMarch ? FATE.Beaten : c.key === K.StoryWed ? FATE.Home : c.key === K.StoryBuy && !c.failed ? FATE.Paid : c.key === K.StoryBreak ? FATE.Taken
    : c.stage === 2 && c.key === K.StoryWait ? (a[5] ? FATE.Winter : FATE.Shut) : FATE.None
  if (c.key === K.StoryBuy && !c.failed && a[5]) { a[13] = 1; return } // (gold buys soldiers: the ferry still comes)
  if (f !== FATE.None) { a[9] = f; a[10] = v.year }
}

function cast(w: StoryWords, a: readonly number[]) {
  const f = a[2] === 1
  return { E: w.kin(a[1], f, a[14]), e: w.pronouns(f), age: w.year - a[1], tie: kinWord(a[3], f), Q: w.realm(a[4]), now: rulerNow(w, a, 11), old: former(w), f }
}

const home = (v: StoryView, row: number): StoryOption => ({ key: K.StoryWed, orders: [[OrderKind.ExileHome, v.p, row]], effects: [['defer', 0.8]] })
const march = (v: StoryView, row: number): StoryOption => ({ key: K.StoryMarch, orders: [[OrderKind.ExileRises, v.p, row]] })

export const story: StoryDef = {
  id: 5, key: 'exile', kind: DecisionKind.StoryClaim, ready: true, drama: 9, cool: 60, maxYears: 50,

  begin(v) {
    const R = v.R, X = R.claims.rows
    let best = -1, bk = 0
    for (let i = X.length - 1; i >= 0 && X[i].year >= v.year - TO; i--) {
      const x = X[i], age = v.year - x.born
      if (x.year > v.year - FROM || x.death <= v.year || age < 5 || age > 36 || !claimOpen(R, v.p, i) || R.rPred[v.r] !== x.reign) continue
      const kk = (kinOf(v, x.reign, x.parent) === Kin.Child ? 100 : 0) + (age < ADULT ? 20 : 0) + 40 - age
      if (kk > bk) { bk = kk; best = i }
    }
    if (best < 0) return null
    const q = shelter(v)
    if (q < 0) return null
    const x = X[best]
    return {
      data: [best, x.born, x.female, kinOf(v, x.reign, x.parent), q, (x.born + x.reign) % 2, 0, 0, x.year, 0, 0, 0, 0, 0, x.house],
      card: { stage: 0, options: [
        { key: K.StorySpare, orders: placate(v) },
        { key: K.StoryGuard, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, x = v.R.claims.rows[a[0]]
    readAnswer(v, run)
    noteRuler(v, run, 11)
    if (a[9] === FATE.Home) {
      if (v.R.rBorn[v.r] === a[1] && v.R.rFemale[v.r] === a[2]) return { end: OUT.Crowned }
      return x.death <= v.year || v.year >= a[10] + HOLD ? { end: OUT.Home } : null
    }
    if (a[9] !== FATE.None) return v.year >= a[10] + (a[9] === FATE.Beaten || a[9] === FATE.Taken ? 1 : 3) ? { end: a[9] === FATE.Beaten ? OUT.Beaten : a[9] === FATE.Paid ? OUT.Paid : a[9] === FATE.Winter ? OUT.Winter : a[9] === FATE.Shut ? OUT.Shut : OUT.Taken } : null
    if (lastCard(run).failed && lastCard(run).key === K.StoryWed) return { end: End.Faded } // (the way home was closed in the meantime)
    if (x.death <= v.year) return { end: OUT.DiedAway }
    if (v.ps.pEnded[a[4]] >= 0) { const q = shelter(v); if (q < 0) return { end: OUT.Forgotten }; a[4] = q }
    const last = lastCard(run)
    if (last.stage === 0) {
      if (v.year - a[1] < GROWN || v.year < run.start + LATER) return null
      return { card: { stage: 1, options: [home(v, a[0]), march(v, a[0]), { key: K.StoryBuy, orders: placate(v) }, { key: K.StoryWait, orders: [] }] } }
    }
    if (last.stage > 1 || v.year < last.year + NEXT) return null
    return { card: { stage: 2, options: a[5]
      ? [march(v, a[0]), home(v, a[0]), { key: K.StoryWait, orders: [], effects: [['defer', 1.2]] }]
      : [home(v, a[0]), { key: K.StoryBreak, orders: purge(v) }, { key: K.StoryWait, orders: [], effects: [['defer', 0.4]] }] } }
  },

  card(w, stage, a): CardWords {
    const { E, e, age, tie, Q, now, old, f } = cast(w, a), crown = a[5] === 1, me = now.name
    if (stage === 0) {
      const took = crown
        ? w.pick(5, [`The small seal of the old house is missing too.`, `${age < 11 ? `Whoever carried ${e.him} off` : cap1(e.he)} had taken no clothes, only the roll that lists the towns and what they owe.`])
        : w.pick(5, [`${cap1(e.he)} had taken no money and no papers, only the little bell from the garden door.`, `Nothing was missing but a key: not to the treasury, to the orchard.`])
      return {
        title: `The empty bed: ${old}’s ${tie}`,
        situation: w.pick(1, [
          `When the palace at ${w.capital} changed hands, one bed was found empty and still warm. It took the new household a year to learn whose guest its owner is now: ${E}, ${old}’s ${tie}, aged ${num(age)}, lives at the court of ${Q}. ${took}`,
          `An envoy of ${Q} mentioned it over the fruit, as if it were nothing. A ${age < ADULT ? 'child' : f ? 'young woman' : 'young man'} called ${E}, ${num(age)} years old, eats at his ruler’s table, and is teaching the pages to dance as they danced at ${w.capital} under ${old}. ${w.name} asked whose ${age < ADULT ? 'child' : 'kin'} that might be. “${old}’s ${tie},” said the envoy. ${took}`,
        ]),
        options: {
          [K.StorySpare]: { label: `Write that ${E} may come home`, likely: `The old house still has friends at ${w.capital}; gifts and a kind letter will quiet them. ${E} may keep the letter.`, came: (ok) => ok ? `the letter went to ${Q} with a present, and nobody answered; but the friends of the old house were seen to laugh again` : `the letter went to ${Q} without the present it mentioned, because there was no money for one` },
          [K.StoryGuard]: { label: 'Watch every road and ferry', likely: `Nobody comes in from ${Q} without being looked at twice. The towns on the border pay for the looking.`, came: () => `there were men at every ferry with a drawing of a ${age < ADULT ? 'child' : 'face'}, and the drawing was not very good` },
          [K.StoryWait]: { label: `Announce that ${old}’s ${tie} is dead`, likely: 'A short mourning, a small stone, and no more questions. The lords know better, and that you say such things. It is cheap, and it is true for as long as nobody comes home.', came: () => `a stone was put up at ${w.capital} with a name and two dates on it, and people brought flowers, which had not been foreseen` },
        },
      }
    }
    const said = a[6] === SAID.Welcome ? `Folded into it was the old letter from ${w.capital}, worn through at the creases: you may come home.`
      : a[6] === SAID.Watched ? `It named every ferry on the border, and the men who watch each one, and which of them can be paid.`
        : `It was dated from ${Q}, and signed with the name that is cut on a gravestone at ${w.capital}.`
    if (stage === 1) return {
      title: `A letter from ${E}`,
      situation: w.pick(2, [
        `${E} is ${num(age)} now. The letter came to ${me} by a pedlar who did not know what he carried. ${said} ${crown ? `The rest was three lines. ${cap1(e.he)} had been keeping an account of what is ${own(e)}, ${e.he} wrote, and it was nearly complete.` : `The rest was mostly about pears. ${cap1(e.he)} wanted to know if the tree against the south wall still bore.`}`,
        `${me} found it on the desk, among the others, with nobody able to say how it got there. ${E}, ${num(age)} years old, sends greetings from ${Q}. ${said} ${crown ? `“I dream of the great stair,” it ended. “I am always going up.”` : `“I dream of the back stair,” it ended, “the one by the kitchen that creaks. Has it been mended?”`}`,
      ]),
      options: {
        [K.StoryWed]: { label: `Bring ${E} home, and marry ${e.him} into the family`, likely: `Two houses in one, and no more letters. The old house’s friends come in by the same door, and will want their places back. ${cap1(e.he)} would stand among the heirs: what was taken from ${e.him} could come back to ${e.him}, or to nobody.`, came: () => `${E} came in by the front gate and was married within the month, under both houses’ colours, and that night somebody heard the back stair creak` },
        [K.StoryMarch]: { label: `Cross the border and settle it, before ${e.he} is ready`, likely: `${Q} has lent ${e.him} soldiers, though perhaps not many yet. If they lose, it is over. If they win, they will not stop at the border.`, came: (ok) => ok ? `they met at a ford in the rain, and ${E}’s side broke before noon` : `they met at a ford in the rain, and by evening the road to ${w.capital} was open` },
        [K.StoryBuy]: { label: `Send gold, every year, for as long as ${e.he} stays there`, likely: `A pension for being nobody. What ${e.he} does with it depends on what ${e.he} wants.`, came: (ok) => !ok ? `the first year’s gold could not be found, and an apology was sent instead` : crown ? `the gold was received with thanks, and there were new saddles in ${Q} that spring` : `the gold came back untouched, with a basket of pears from ${Q}, and a note that they were not as good` },
        [K.StoryWait]: { label: 'Leave it on the desk', likely: `No answer is also an answer. ${cap1(e.he)} has waited ${years(Math.max(1, w.year - a[8]))}, and has learned how.`, came: () => `the letter stayed on the desk until the next spring cleaning, and ${me} could have said every word of it by heart` },
      },
    }
    if (crown) return {
      title: `The ferry: ${E} is back`,
      situation: w.pick(3, [
        `${E} crossed the river at dawn with ${a[13] ? 'your gold on the saddles of ' : ''}${num(6 + (a[1] % 5))} hundred men of ${Q}. ${cap1(e.he)} is ${num(age)}. ${a[6] === SAID.Dead ? `In the first village they had been told that ${e.he} was dead, and an old woman there touched ${e.his} sleeve to be sure.` : a[6] === SAID.Watched ? 'The ferry was watched, and the men who watched it are marching with them.' : `${cap1(e.he)} has had your letter of welcome read out at every crossroads.`} ${cap1(e.he)} is not hurrying. There are people along the road.`,
        `They rang the bells in the border towns before anyone at ${w.capital} knew why. ${E}, ${num(age)} years old, has come over with soldiers from ${Q}${a[13] ? ', very well equipped; the paymaster thought he recognised the coin' : ''}. ${cap1(e.he)} has the old house’s seal, and presses it on every loaf the villages bring. The lords have not declared for ${e.him}. They have not come to council either.`,
      ]),
      options: {
        [K.StoryMarch]: { label: `Meet ${e.him} on the road`, likely: `One day, one field. ${me} may lose the throne there, and ${E} cannot lose anything ${e.he} still has.`, came: (ok) => ok ? `the two armies met where the road leaves the river, and it was ${E}’s that ran` : `the two armies met where the road leaves the river; ${me}’s lords arrived late, and stood on the hill, and watched` },
        [K.StoryWed]: { label: `Ride out with an empty hand, and offer ${e.him} a marriage and a place among the heirs`, likely: `It is what ${e.he} should have been offered years ago. ${cap1(e.he)} would wait inside the house instead of outside it.`, came: () => `${me} rode out with six people and no helmet, and they talked in a barn for a day; ${E} came to ${w.capital} as a bride${f ? '' : 'groom'}` },
        [K.StoryWait]: { label: 'Hold the bridges and wait for winter', likely: `${Q}’s soldiers are hired by the season. The lords will treat with ${e.him} on their own account while they wait, and remember that they could.`, came: () => `the bridges were held until the snow, and ${Q} called its men home; three of the lords had dined with ${E} in the meantime` },
      },
    }
    return {
      title: `The gate: ${E} is back`,
      situation: w.pick(3, [
        `The guard at the orchard gate has sent to ask what to do. There is a ${f ? 'woman' : 'man'} of ${num(age)} there, alone, with bad shoes, who says ${e.he} is ${E}. ${cap1(e.he)} has walked from ${Q}. ${cap1(e.he)} asked for nothing, but ${e.he} has a key, and it fits. ${a[6] === SAID.Dead ? `The guard would not have troubled ${me}, only that the ${f ? 'woman' : 'man'} has stopped at the gravestone and is reading it.` : a[6] === SAID.Welcome ? `${cap1(e.he)} has a letter, too, in ${w.name}’s hand.` : `${cap1(e.he)} walked past eleven watched ferries, and nobody knew ${e.him} from the drawing.`}`,
        `${me} was told at breakfast that there was somebody in the orchard. It was ${E}, ${old}’s ${tie}, whom nobody there had seen since the night the palace changed hands. ${cap1(e.he)} is ${num(age)}, and had come over the wall from ${Q} with no sword and no friends. ${cap1(e.he)} was picking up the windfalls and putting them in a row, as they used to do it here. The cook, who is old, had already gone out to ${e.him}.`,
      ]),
      options: {
        [K.StoryWed]: { label: `Let ${e.him} in, and into the family`, likely: `${cap1(e.he)} would be one of the house, and one of its heirs. The lords will think it a mad thing to do, and tell their children about it.`, came: () => `${me} went down to the orchard; they came back together, with the pears, and there was a wedding before the next ones ripened` },
        [K.StoryBreak]: { label: `Have ${e.him} taken, quietly`, likely: `A person who asks for nothing is what every rebel in ${w.us} has been looking for. The guard will have to do it, and some of them brought ${e.him} bread.`, came: (ok) => ok ? `${E} was taken in the orchard and did not say anything, and has a room at ${w.capital} again, with a lock` : `the guard was told to take ${E}, and stood looking at one another; and then somebody rang the bell in the tower` },
        [K.StoryWait]: { label: 'Change the lock', likely: `Nobody need be hurt. The guard will talk about it. ${cap1(e.he)} will understand it, having had to understand worse.`, came: () => `the lock was changed that afternoon, and ${E} stood a while on the far side of the wall, and then the road was empty` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { E, e, tie, Q, now, old } = cast(w, a), crown = a[5] === 1, me = now.name, dead = a[6] === SAID.Dead
    switch (out) {
      case OUT.Beaten: return `${E} was seen once more, on the far bank, looking back. Then ${Q} stopped answering questions about ${e.him}. ${crown ? `The small seal turned up in a pawnshop years later, and ${me} bought it, and never used it.` : `They found a key in the baggage that fitted no door they could find; the orchard gate had been bricked up.`} The claim of the old house to ${w.us} is over.`
      case OUT.Home: return crown
        ? `${E} has lived at ${w.capital} ${years(Math.max(1, run.end - a[10]))} now, one of the family. ${cap1(e.he)} never speaks of the throne. ${cap1(e.he)} knows, to the penny, what every town in ${w.us} pays, and ${me} has found that it is a useful thing to have at one’s elbow, and slept no better for it.`
        : `${E} has been home ${years(Math.max(1, run.end - a[10]))}. ${dead ? `The gravestone was taken up and used for the orchard step. ` : ''}The pear tree against the south wall is ${e.his} business now and nobody else’s. In ${Q} they still keep a room for ${e.him}, in case; ${e.he} has never asked if it is aired.`
      case OUT.Crowned: return `${cap1(old)}’s ${tie} is on the throne of ${w.us}${w.crowned(a[1], a[2] === 1) === E ? '' : `, as ${w.crowned(a[1], a[2] === 1)}`}. Nobody fought for it. ${E}, who had been driven out of this house, was married back into it, and waited${crown ? ' with an account book' : ''}, and has now simply inherited what was taken. The old servants cried at the crowning, and the new ones did not know why.`
      case OUT.Paid: return `The pension to ${Q} is entered every year under “pears”. ${E} has never touched it. ${cap1(e.he)} sends the basket back each autumn with a better sort in it, and ${me} has begun to plant the pips.`
      case OUT.Winter: return `${E} went back to ${Q} with the snow, and the soldiers were lent to somebody else the next year. There will not be another army. But three lords of ${w.us} know now how it feels to be asked, and ${me} knows which three.`
      case OUT.Shut: return `Nobody saw ${E} again. ${cap1(e.he)} did not go back to ${Q}. In the autumn a row of windfalls was found along the outside of the orchard wall, laid out in order of size, and ${me} gave instructions that they should be left there.`
      case OUT.Taken: return `${E} lives at ${w.capital}, on the second floor, and may have books. ${crown ? `${cap1(e.he)} asked for the tax rolls.` : `${cap1(e.he)} asked for the room that looks on the orchard, and was given one that does not.`} Nobody rises in ${e.his} name. People do take their hats off, passing under the window.`
      case OUT.DiedAway: return `Word came from ${Q} that ${E} was dead, of nothing in particular, among people who were kind to ${e.him}. ${dead ? `At ${w.capital} they had only to correct the date on the stone.` : a[6] === SAID.Welcome ? `The letter that said ${e.he} might come home was returned with ${e.his} things.` : `The men at the ferries were told that they could stop looking.`} ${cap1(old)}’s ${tie} had been ${num(Math.max(1, run.end - a[1]))}.`
      case OUT.Forgotten: return `The court that had sheltered ${E} is gone, and ${e.he} with it, on some road or other, under some other name. ${me} went on having the ferries watched for a time. It is hard to know when to stop.`
      case End.Swept: {
        const l = lastCard(run)
        if (l.failed && l.key === K.StoryMarch) return `${E} came up the great stair at ${w.capital} in wet boots, ${years(Math.max(1, run.end - a[8]))} after leaving by it in the dark. ${dead ? `The first thing ${e.he} asked to see was the gravestone. ` : ''}The old house has its throne again. ${me} was allowed to leave by the same door, at the same hour of the night, with one bag.`
        if (l.failed && l.key === K.StoryBreak) return `The guard would not take ${E}, and having disobeyed once had to go on with it. ${me} lost the throne that night to people who said that they did it for ${e.him}. When they went to the orchard to tell ${e.him} so, ${e.he} had gone.`
        return `The house that drove out ${old}’s has been driven out in its turn. ${E} heard of it in ${Q}. They say that ${e.he} asked at once whether anyone had got away.`
      }
    }
    return `${E} is still at the court of ${Q}, and is asked to all the dinners. Each year fewer people there remember why. ${me} remembers, about once a week.`
  },

  epitaph(w, out, run) {
    const { E, e, old, tie } = cast(w, run.data)
    if (run.data[11]) return out === OUT.Crowned ? `${cap1(w.he)} drove a house out, and its heir came after all.` : ''
    switch (out) {
      case OUT.Beaten: return `${cap1(w.he)} took ${old}’s throne, and kept it from ${old}’s ${tie}.`
      case OUT.Home: case OUT.Crowned: return `${cap1(w.he)} took ${old}’s throne, and gave ${old}’s ${tie} a home in the same house.`
      case OUT.Shut: return `${cap1(w.he)} had a lock changed once, and did not like to pass that wall afterwards.`
      case OUT.DiedAway: return `${E} had waited abroad for ${w.him} to fall, and died first, or ${e.he} had only been waiting to be asked.`
    }
    return ''
  },

  primer: '**The exile.** The house that lost the throne had an heir who got away, and lives at a hostile neighbour’s court. Write that they may come home, watch the roads, or give out that they are dead: each is remembered. When they are grown a letter comes. Bring them home by a marriage and they join the heirs, and may one day inherit; meet them in arms, and one battle settles it for good, either way: lose, and the old house has the throne again. What the exile took with them on the first card shows whether they want the crown or only to come home. Gold sent to the first kind buys saddles.',
  persona: 'Cautious writes a welcome, sends gold, and holds the bridges. Aggressive watches the roads and marches, at the risk of the throne. Greedy for Endure brings the exile home: no battle, and another heir. Greedy for Union takes the marriage. Never march when the realm is in crisis or the neighbour is much the larger.',
}
