// T13, the house's curse.
//
// Trigger   a ruler newly crowned in a house of which BAD reigns or more were cut short or ended by violence within SPAN years.
// The other person is the sexton who dug every one of the graves and has stopped putting the spade away. The story never says
// that there is a curse. In half the runs there is a hand in it (data 5), and one line of the opening card points that way.
// 0 The spade                pay the old debt / find out who ordered the candles / a guard / pension the sexton
// 1 The day                  the reign grows as long as the longest of the short ones: walk through the market / stay in / as any day /
//                            the chandler again (when there is a hand in it that nobody looked for)
// Payoff    the ruler outlasts the count, or joins it.
//
// data: 0 the short or bloody reigns, 1 the years they reigned, together, 2 the longest of them, 3 the founder took the throne by force, 4 the sexton a
// woman, 5 there is a hand in it, 6 course (WAY), 7 cards read, 8 year of the accession, 9 years reigned at the end, 10 ended by violence, 11 the day (DAY)
import { AccessionHow, DecisionKind, SeatOptionKey as K } from '../../../../contract.ts'
import { cap1, fresh, lastCard, levy, num, placate, purge, violentEnd, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryWords } from './types.ts'

const BAD = 2, SPAN = 50, SHORT = 10, FRESH = 3, BEYOND = 6, LEAST = 12, LONGEST = 16
const WAY = { None: 0, Paid: 1, Found: 2, WrongMan: 3, Guard: 4 } as const
const DAY = { None: 0, Market: 1, Bed: 2, Plain: 3, Caught: 4 } as const
const OUT = { Broken: 1, InBed: 2, Counted: 3 } as const

function readAnswer(run: StoryRun): void {
  const a = run.data, c = fresh(run, 7)
  if (c === null) return
  if (c.stage === 0) a[6] = c.key === K.StoryBuy ? (c.failed ? WAY.None : WAY.Paid) : c.key === K.StoryProbe ? (a[5] ? WAY.Found : WAY.WrongMan) : c.key === K.StoryGuard ? WAY.Guard : WAY.None
  else a[11] = c.key === K.StoryTake ? DAY.Market : c.key === K.StoryGuard ? DAY.Bed : c.key === K.StoryBreak ? DAY.Caught : DAY.Plain
}

function cast(w: StoryWords, a: readonly number[]) {
  const f = a[4] === 1
  return { S: w.stranger(a[8] * 5 + 1, f), s: w.pronouns(f), B: w.stranger(a[8] * 5 + 2, !f), b: w.pronouns(!f), who: w.name }
}

export const story: StoryDef = {
  id: 13, key: 'curse', kind: DecisionKind.StoryClaim, ready: true, drama: 8, cool: 100, maxYears: 40,

  begin(v) {
    const R = v.R, r = v.r, acc = R.rAcc[r]
    if (v.house < 0 || v.year - acc > FRESH || v.year - R.rBorn[r] < 12) return null
    let bad = 0, sum = 0, longest = 0, n = 0
    for (let q = R.rPred[r]; q >= 0 && R.rPolity[q] === v.p && R.rDyn[q] === v.house && R.rEnd[q] >= 0 && acc - R.rEnd[q] <= SPAN; q = R.rPred[q]) {
      const len = R.rEnd[q] - R.rAcc[q]
      n++
      if (len < SHORT || violentEnd(R.rCause[q])) { bad++; sum += len; if (len > longest) longest = len }
    }
    if (bad < BAD || bad * 2 < n || longest > LONGEST) return null // (a good reign or two among them, and nobody counts)
    const f = R.dFounder[v.house]
    return {
      data: [bad, sum, longest, f >= 0 && R.rHow[f] === AccessionHow.Usurped ? 1 : 0, (R.rBorn[r] + bad) % 3 === 0 ? 1 : 0, (r + R.rBorn[r]) % 2, WAY.None, 0, acc, 0, 0, DAY.None],
      card: { stage: 0, options: [
        { key: K.StoryBuy, orders: placate(v) },
        { key: K.StoryProbe, orders: purge(v) },
        { key: K.StoryGuard, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, R = v.R
    readAnswer(run)
    if (v.r !== run.reign) {
      a[9] = R.rEnd[run.reign] - a[8]; a[10] = violentEnd(R.rCause[run.reign]) ? 1 : 0
      return { end: a[10] || a[9] < Math.min(SHORT, a[2] + 1) ? OUT.Counted : OUT.InBed }
    }
    const len = v.year - a[8]
    if (len >= Math.max(LEAST, a[2] + BEYOND)) { a[9] = len; return { end: OUT.Broken } }
    if (lastCard(run).stage > 0 || v.year < run.start + 3 || len < Math.max(4, a[2])) return null
    const options: StoryOption[] = [
      { key: K.StoryTake, orders: [], effects: [['reclaim']] },
      { key: K.StoryGuard, orders: levy(v), effects: [['defer', 0.4]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
    ]
    if (a[5] && a[6] !== WAY.Found) options.unshift({ key: K.StoryBreak, orders: purge(v) })
    return { card: { stage: 1, options } }
  },

  card(w, stage, a): CardWords {
    const { S, s, B, b, who } = cast(w, a), n = num(a[0]), hand = a[5] === 1
    if (stage === 0) {
      const debt = a[3]
        ? `There is a family in the salt marsh that held this throne before ${who}’s did, and lost it by force; it is they, people say, who are being paid.`
        : `There is an old story of a well that the first of the house stopped up, and of what the people who drank from it said.`
      const sign = hand
        ? w.pick(5, [`One thing ${s.he} did think odd: each time, ${B}, the chandler, had delivered the black candles a day early.`, `${cap1(s.he)} did mention, folding the rule, that ${B}, the chandler, never seemed surprised.`])
        : w.pick(5, [`When asked what ${s.he} made of it, ${s.he} said that rulers do not get enough sleep. ${B}, the chandler, thinks it is the damp.`, `${cap1(s.he)} did not hold with curses. ${cap1(s.he)} blamed the stairs. ${B}, the chandler, blamed the cook.`])
      return {
        title: `The spade: ${w.ruler} and the sexton`,
        situation: w.pick(1, [
          `${S}, sexton of the royal vault at ${w.capital}, has buried ${n} rulers of one house, who had ${years(Math.max(2, a[1]))} between them, and has stopped putting the spade away. ${who}, newly crowned, came down to look at the graves and found ${s.him} there with a measuring rule. ${S} was not at all embarrassed. ${debt} ${sign}`,
          `The children of ${w.capital} skip to a rhyme with one verse for every ruler the house has lost: there are ${n}, and they are short verses. This week ${who} heard them trying out names for the next. ${debt} ${cap1(w.he)} sent for ${S}, the sexton, who had dug every one of the graves. ${sign}`,
        ]),
        options: {
          [K.StoryBuy]: { label: a[3] ? 'Give the marsh family their land back' : 'Open the well again, with a feast', likely: `It costs gold, and an admission. If there is no curse, you have still been fair to someone.`, came: (ok) => ok ? (a[3] ? `the land went back to the family in the marsh, and their grandmother came to ${w.capital} to say thank you, and looked at ${who} for a long time` : `the old well was opened, the water was brown and then clear, and people came from three valleys to drink it`) : `it was announced, and then there was not the gold to do it with; the sexton heard both pieces of news on the same day` },
          [K.StoryProbe]: { label: `Have ${B} the chandler followed`, likely: `A curse with a hand is only a crime. If somebody at court has been hastening things along, they will not like being looked for.`, came: (ok) => !ok ? `whoever it was knew that they were being looked for a day before the looking began` : hand ? `${B} was found to have been paid in advance, by one of the lords who had read out the will each time; the lord left ${w.us} in a great hurry, and the candles after that came late` : `${B} was followed for a year, and turned out to be kind to ${b.his} mother; the lords who had been questioned too did not laugh about it` },
          [K.StoryGuard]: { label: 'Double the guard, and have every door watched', likely: `Nothing gets in. ${who} will hear boots all night, for as long as ${w.he} reigns. The towns pay for the boots.`, came: () => `there were guards on the stairs, in the kitchens and in the garden, and ${who} asked them their names so as to have someone to talk to` },
          [K.StoryWait]: { label: `Pension the sexton and hang up the spade`, likely: `It is a rhyme and a run of bad luck. ${S} says that ${s.he} will leave the shed unlocked, all the same.`, came: () => `${S} took the pension and planted beans; the spade hung in the shed, and ${s.he} oiled it every week` },
        },
      }
    }
    const len = w.year - a[8]
    return {
      title: `The day: ${who} has reigned ${years(len)}`,
      situation: w.pick(2, [
        `${a[0] === 2 ? 'Neither of the two' : `None of the ${n}`} got further than this. By ${S}’s reckoning ${who} passes the longest of them this week, and all ${w.capital} seems to be reckoning with ${s.him}. The baker asked to be paid today and not at the week’s end. ${hand && a[6] !== WAY.Found ? `The black candles were delivered this morning. Nobody had ordered them.` : `${S} was seen on the vault steps, sitting down, with ${s.his} hat beside ${s.him}.`}`,
        `${who} woke before light and lay counting. ${cap1(years(len))}: as long as the ${a[0] === 2 ? 'longer of the two' : `longest of the ${n}`}. When ${w.he} came down, the whole household was already up, and stopped talking. ${hand && a[6] !== WAY.Found ? `${B} the chandler was in the hall with a box, a day early.` : `Somebody had left flowers on the stairs. It was not clear whether they were for ${w.him} or for afterwards.`}`,
      ]),
      options: {
        [K.StoryBreak]: { label: `Ask ${B} who paid for the candles`, likely: `In front of everyone, now, while the box is still in ${b.his} arms. Whoever paid is probably in the room.`, came: (ok) => ok ? `${B} said a name, very quietly, and the lord it belonged to was already at the door, where the guard was` : `${B} looked round before answering, and the one ${b.he} looked at was quicker than the guard` },
        [K.StoryTake]: { label: 'Walk through the market alone, and buy an apple', likely: `If ${who} comes home, the rhyme is finished, and everyone will have seen who finished it. Anyone who wants to can come very close.`, came: () => `${who} walked the length of the market with nobody beside ${w.him}, and paid for an apple, and ate it; by evening the children had gone back to an older rhyme` },
        [K.StoryGuard]: { label: 'Stay indoors with the shutters closed', likely: 'It is only a week. The council will manage without you, and will notice that it can.', came: () => `${who} spent the week playing draughts with the guard, and the council found that it could manage` },
        [K.StoryWait]: { label: 'Do what you did yesterday', likely: `There were letters yesterday, and a quarrel about a mill. People will take the calm for not knowing, and make their own arrangements.`, came: () => `${who} answered letters until dusk, and settled the matter of the mill; ${S}, on the steps, was sent some soup` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { S, s, B, who } = cast(w, a), hand = a[5] === 1, y = num(a[9]), n = num(a[0])
    switch (out) {
      case OUT.Broken: {
        const why = a[6] === WAY.Found || a[11] === DAY.Caught ? `There had been no curse, only a lord with a long list of names. ${B} still delivers the candles, and is still teased about it.`
          : a[6] === WAY.Paid ? (a[3] ? `The grandmother in the marsh takes the credit. Nobody at court has contradicted her.` : `There is a queue at the well, and nobody can say that it has done any harm.`)
          : a[11] === DAY.Market ? `They sell an apple at ${w.capital} now that is named after ${w.him}.`
          : a[11] === DAY.Bed || a[6] === WAY.Guard ? `The guard on the stairs has been halved, and halved again. ${who} still knows all their names.`
          : hand ? `Who paid ${B}, all those times, was never asked. Somebody must have given it up as a bad job.` : `It had been a run of bad luck, and it stopped, as they do.`
        return `${who} has reigned ${y} years, and the skipping rhyme ends one verse short. ${S} brought the spade up into the light and dug a bean row with it. ${why}`
      }
      case OUT.InBed: return `${who} died after ${y} years, in ${w.his} own bed, of nothing that anyone could make a verse of. ${S} dug the grave without help. It was the first one, ${s.he} said, that had been any pleasure. ${a[6] === WAY.Paid ? (a[3] ? 'A cart of samphire came for the funeral from the marsh.' : 'They washed the body with water from the old well.') : a[11] === DAY.Market ? 'Somebody had put an apple on the lid.' : a[6] === WAY.Guard || a[11] === DAY.Bed ? 'The guards carried the coffin, and knew the way in the dark.' : a[6] === WAY.Found || a[11] === DAY.Caught ? 'The candles came on the day itself.' : `The household had gone to bed that night as on any other.`}`
      case OUT.Counted: return a[10]
        ? `The rhyme has another verse. ${who} had ${y} years, and then it went as it had gone for the ${n} before. ${a[6] === WAY.Paid ? 'The debt had been paid; it had perhaps been the wrong debt.' : a[6] === WAY.Guard ? 'All the doors had been watched.' : a[6] === WAY.WrongMan ? `${B} the chandler, who had been followed for nothing, sent the candles without a bill.` : hand && a[6] !== WAY.Found ? `The candles had come a day early.` : `${S} came back from ${s.his} beans without being sent for.`} The measuring rule was not needed. ${S} had known since the first day.`
        : `It was only an illness, and everyone said so. ${who} had reigned ${y} years. ${S} dug the grave beside the other ${n}, and left the spade standing in the earth of the next plot, where it would be handy.`
      case End.Swept: {
        const l = lastCard(run)
        if (l.failed) return `Whoever had been paying for the candles was better served than the crown. ${who} was the last of the house to be counted. The next ruler of ${w.us} is of another family, and has had the vault bricked up.`
        return `The count is closed. ${who} was the last of the house to sit on the throne of ${w.us}, and a family with no rhyme has it now. ${S} asked them if they would want the spade kept sharp.`
      }
    }
    return `Nobody decided that it was over. The children of ${w.capital} grew up and forgot the rhyme, and their own children skipped to something else.`
  },

  epitaph(w, out, run) {
    const n = num(run.data[0])
    switch (out) {
      case OUT.Broken: return `The ${n} before ${w.him} had been cut short. ${cap1(w.he)} was not.`
      case OUT.InBed: return `${cap1(w.he)} got past the verse that was waiting for ${w.him}, and died in bed.`
      case OUT.Counted: return `${cap1(w.he)} knew the rhyme, and had a verse in it.`
    }
    return ''
  },

  primer: '**The house’s curse.** Two or more of the house’s last rulers were cut short, and the sexton no longer puts the spade away. Pay the old debt people whisper about, look for a hand behind the deaths, set guards, or shrug. In some reigns there is a hand in it, and one line of the first card points to it; in others there is only bad luck, and looking for a culprit makes enemies. When the reign grows as long as the longest of the short ones, the whole city watches how you spend the day. Outlast it by some years and the count is over.',
  persona: 'Cautious pays the debt and does the letters on the day. Aggressive looks for the hand, and walks through the market. Greedy for Endure pays the debt (the throne is safer for years). Look for a culprit only when the chandler’s line points there.',
}
