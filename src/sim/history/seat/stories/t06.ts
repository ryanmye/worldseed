// T6, the unlooked-for heir: the fool who isn't, or is.
//
// Trigger   someone takes the throne who is not the last ruler's child, after BAD short or violent reigns in SPAN years.
// The other person is the chamberlain, who chose the ruler because nobody could be afraid of them. Whether the ruler is a fool is a
// fact of the record (their ability: data 6), and one line of the opening card shows it.
// 0 Nobody's choice          sign and smile / read it aloud / sign, and buy the clerks who make the copies
// 1 the mask kept: the play  a player wears the crown and the hall laughs: stand up / show the copies / laugh
//   the mask dropped: the chamberlain asks to be forgiven: forgive / promote / dismiss
// Payoff    LONG years on the throne, or an earlier death: who had been laughing at whom.
//
// data: 0 the bad reigns, 1 the years they reigned, together, 2 kinship to the last ruler (Kin; 9 another house), 3 the chamberlain a woman,
// 4 the course (MASK), 5 cards read, 6 the ruler is able, 7 year of the accession, 8 years reigned at the end, 9 how the reign ended (1 by violence)
import { DecisionKind, AccessionHow, SeatOptionKey as K } from '../../../../contract.ts'
import { ADULT, Kin, cap1, former, fresh, keyAt, kinOf, kinWord, lastCard, num, placate, purge, violentEnd, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryRun, type StoryWords } from './types.ts'

const BAD = 2, SPAN = 40, SHORT = 9, FRESH = 2, MID = 3, LONG = 16, ABLE = 0.98, OTHER = 9
const MASK = { Kept: 0, Copies: 1, Off: 2, Late: 3, Proved: 4 } as const
const OUT = { LongKept: 1, LongAble: 2, LongFool: 3, ShortKept: 4, ShortOff: 5 } as const

function readAnswer(run: StoryRun): void {
  const a = run.data, c = fresh(run, 5)
  if (c === null) return
  if (c.stage === 0) a[4] = c.key === K.StoryTake ? MASK.Off : c.key === K.StoryProbe && !c.failed ? MASK.Copies : MASK.Kept
  else if (c.stage === 1 && c.key === K.StoryTake) a[4] = MASK.Late
  else if (c.stage === 1 && c.key === K.StoryProbe && !c.failed) a[4] = MASK.Proved
}

function cast(w: StoryWords, a: readonly number[]) {
  const f = a[3] === 1
  return { L: w.stranger(a[7] * 3 + 1, f), l: w.pronouns(f), T: w.stranger(a[7] * 3 + 2, !f), t: w.pronouns(!f), who: w.name, tie: a[2] === OTHER ? '' : kinWord(a[2], w.female) }
}

export const story: StoryDef = {
  id: 6, key: 'unlooked', kind: DecisionKind.StoryKin, ready: true, drama: 8, cool: 80, maxYears: 30,

  begin(v) {
    const R = v.R, r = v.r, acc = R.rAcc[r], pred = R.rPred[r]
    if (v.house < 0 || pred < 0 || v.year - acc > FRESH || acc - R.rBorn[r] < ADULT) return null
    if (R.rHow[r] !== AccessionHow.Inherited && R.rHow[r] !== AccessionHow.Elected) return null
    const same = R.rDyn[pred] === v.house, kin = same ? kinOf(v, pred, R.rParent[r]) : OTHER
    if (kin === Kin.Child) return null
    let bad = 0, sum = 0
    for (let q = pred; q >= 0 && R.rPolity[q] === v.p && R.rEnd[q] >= 0 && acc - R.rEnd[q] <= SPAN; q = R.rPred[q]) {
      if (R.rDyn[q] < 0) return null // (elected heads with terms: short reigns are the custom there)
      if (violentEnd(R.rCause[q]) || R.rEnd[q] - R.rAcc[q] <= SHORT) { bad++; sum += R.rEnd[q] - R.rAcc[q] }
    }
    if (bad < BAD) return null
    return {
      data: [bad, sum, kin, (R.rBorn[r] + r) % 3 === 0 ? 1 : 0, MASK.Kept, 0, R.rAbility[r] >= ABLE ? 1 : 0, acc, 0, 0],
      card: { stage: 0, replaces: [DecisionKind.Crisis], options: [
        { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
        { key: K.StoryTake, orders: [], effects: [['reclaim']] },
        { key: K.StoryProbe, orders: placate(v), effects: [['defer', 0.4]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, R = v.R
    readAnswer(run)
    const off = a[4] >= MASK.Off
    if (v.r !== run.reign) {
      a[8] = R.rEnd[run.reign] - a[7]; a[9] = violentEnd(R.rCause[run.reign]) ? 1 : 0
      return { end: off ? OUT.ShortOff : OUT.ShortKept }
    }
    if (v.year - a[7] >= LONG) { a[8] = v.year - a[7]; return { end: !off ? OUT.LongKept : a[6] ? OUT.LongAble : OUT.LongFool } }
    if (lastCard(run).stage > 0 || v.year < run.start + MID) return null
    if (a[4] === MASK.Off) return { card: { stage: 2, options: [
      { key: K.StorySpare, orders: [] },
      { key: K.StoryRaise, orders: placate(v), effects: [['defer', 0.5]] },
      { key: K.StoryExile, orders: purge(v), effects: [['ease', 0.6]] },
    ] } }
    return { card: { stage: 1, options: [
      ...(a[4] === MASK.Copies ? [{ key: K.StoryProbe, orders: placate(v), effects: [['ease', 0.1] as ['ease', number]] }] : []),
      { key: K.StoryTake, orders: [], effects: [['reclaim']] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const { L, l, T, who, tie } = cast(w, a), able = a[6] === 1
    if (stage === 0) {
      const whom = tie ? `${former(w)}’s ${tie}` : `of another family than ${former(w)}`
      const sign = able
        ? w.pick(5, [`On the way out ${who} straightened a pile of tax rolls, and ${T}, the old tutor, saw that ${w.he} had put them in order of year.`, `${T}, who once taught ${w.him}, noticed that ${w.he} read the last page first, where the sums are, and then smiled like the rest.`])
        : w.pick(5, [`${T}, who once taught ${w.him}, has asked, as a kindness, that nobody hand ${w.him} anything with fractions in it.`, `${who} asked ${T}, the old tutor, which of the seals was the pretty one.`])
      return {
        title: `Nobody’s choice: ${w.ruler}`,
        situation: w.pick(1, [
          `The last ${num(a[0])} rulers of ${w.us} made ${years(Math.max(2, a[1]))} between them, and it has run out of likely ones. ${who}, ${whom}, was found at the far end of a list. At the crowning ${w.he} waved to the cooks. ${L}, the chamberlain, who had put the name forward, laid a paper before ${w.him} the same evening and pointed to where one signs. ${sign}`,
          `When they came to tell ${who} that ${w.he} was to rule ${w.us}, ${w.he} was feeding geese, and finished feeding them. ${cap1(w.he)} is ${whom}. After ${num(a[0])} short or bloody reigns the lords wanted someone nobody could be afraid of, and ${L}, the chamberlain, knew just the person. The first decree is already written. It gives ${L} the treasury. ${sign}`,
        ]),
        options: {
          [K.StoryWait]: { label: 'Sign where the finger points, and smile', likely: `Nobody strikes at a joke. ${L} rules, and ${who} is alive to watch how it is done.`, came: () => `${who} signed with a flourish, and asked if there would be pudding; ${L} told the story for a week` },
          [K.StoryTake]: { label: 'Read it aloud, slowly, to the whole court', likely: `${able ? 'The laughing would stop.' : 'It will be a long evening.'} ${cap1(num(a[0]))} rulers were taken seriously in this hall before, and it did not make them safe.`, came: () => able ? `${who} read it to the end, corrected two of the figures, and handed it back to ${L} unsigned` : `${who} read it aloud as far as the third line, stopped at a word, and handed it back unsigned; nobody laughed until ${w.he} had gone` },
          [K.StoryProbe]: { label: 'Sign, and pay the clerks for a second copy of everything', likely: `${L} goes on smiling at you. One day you may need to know what you signed.`, came: (ok) => ok ? `every paper ${L} brought was copied that night by a clerk who was never thanked in public` : `the clerks were promised a year’s wages, and the purse held a month’s; they copied nothing and said nothing` },
        },
      }
    }
    if (stage === 1) {
      const y = num(w.year - a[7])
      return {
        title: `The play: ${w.ruler}, as seen from the hall`,
        situation: w.pick(2, [
          `At the harvest feast ${L} had a comedy put on for the envoys. A clown came out in a paper crown, signed a loaf of bread, and ate it. The hall roared. ${who} has sat on that throne ${y} years, and laughed as loudly as anyone. Then ${w.he} saw that ${T}, the old tutor, at the end of the last table, was not laughing at all.`,
          `Someone has taught the parrot in the long gallery to say “Where do I sign?” in ${who}’s voice. ${L} apologised for it, wiping ${l.his} eyes. In ${y} years ${l.he} has filled the offices with cousins and pawned the river tolls. ${T}, the old tutor, asks ${who} tonight, very politely, how much longer the lesson is going to last.`,
        ]),
        options: {
          [K.StoryProbe]: { label: `Have the clerks bring in the copies, and read them to the envoys`, likely: `${cap1(y)} years of ${L}’s papers, with the dates. The lords who took a share will want to be somewhere else, and gold will help them go.`, came: (ok) => ok ? `the clerks came in two by two with the boxes, and by the fourth box there was nobody left at ${L}’s table` : `the clerks came in with the boxes, and asked first for what they were still owed; ${L} paid them` },
          [K.StoryTake]: { label: 'Stand up, now, and stop laughing', likely: `${able ? `Half the hall has always wondered. ${L} never has.` : `It would be a fine thing to do. ${who} would then have to do the next thing.`} For ten years the throne is less safe.`, came: () => able ? `${who} stood until it was quiet, and asked ${L} three questions about the river tolls, and waited for the answers` : `${who} stood until it was quiet, and said that ${w.he} was the ruler; it was so plainly true that nobody knew what to answer` },
          [K.StoryWait]: { label: 'Laugh with the rest, and pay for the joke', likely: `You have outlived ${num(a[0])} cleverer people. ${L} will want a little more next year.`, came: () => `the joke was paid for, and ${L} got the salt tax; ${T} asked leave to go home to the country` },
        },
      }
    }
    return {
      title: `${L} asks to be forgiven`,
      situation: able
        ? `Since the evening of the decree ${who} has read everything, and ${L} has grown thin. ${cap1(l.he)} came this morning without ${l.his} chain. ${cap1(l.he)} had chosen ${who}, ${l.he} said, because ${l.he} took ${w.him} for a fool. ${cap1(l.he)} was sorry. ${cap1(l.he)} was also the only person who knew where the last ${num(a[0])} rulers had left the money.`
        : `Since the evening of the decree ${who} has insisted on reading everything, and it is the thaw before the autumn’s letters are answered. ${L} came this morning without ${l.his} chain. ${cap1(l.he)} had meant only to be of use, ${l.he} said. ${cap1(l.he)} could still be of use. ${T}, the old tutor, asleep in the corner under a heap of petitions, did not wake up to give an opinion.`,
      options: {
        [K.StorySpare]: { label: `Forgive ${L} and give back the chain`, likely: `${cap1(l.he)} knows the work and has had a fright. It may last.`, came: () => `${L} put the chain on again, and from then on came in by the side door and waited to be spoken to` },
        [K.StoryRaise]: { label: `Make ${L} treasurer, and count the money together`, likely: `It is what ${l.he} wanted in the first place, only now you hold the other end of the account book.`, came: (ok) => ok ? `the two of them counted the treasury together, once a month, moving their lips` : `there was so little left to count that ${L} laughed, for the first time that year, and ${who} after ${l.him}` },
        [K.StoryExile]: { label: `Dismiss ${L} and all the cousins`, likely: `A clean house. Every one of them has a sword at home, and ${num(a[0])} rulers in this palace went before their time.`, came: (ok) => ok ? `${L} left by the front gate in the rain, with eleven cousins, and the offices stood open for a week` : `${L} had expected it, and the cousins did not go home; they went to the guardroom` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { L, T, t, who } = cast(w, a), y = num(a[8]), able = a[6] === 1
    switch (out) {
      case OUT.LongKept: return able
        ? `${who} has now reigned ${years(a[8])} and never once stopped smiling. It was ${T}, going through the old rolls, who saw it: the salt tax given to ${L} in the year the salt failed, the tolls pawned the summer the river shifted. ${cap1(t.he)} put the rolls back in order and said nothing to anyone.`
        : `${who} has now reigned ${years(a[8])}, ${a[8] > a[1] ? `longer than the ${num(a[0])} before ${w.him} together` : 'longer than anybody had given it'}. ${L} rules, and the geese are fat. ${T} searched for years for the deep plan behind it, and has come to think that ${who} simply likes people, and that they stopped wanting to hurt ${w.him}.`
      case OUT.LongAble: return `${cap1(y)} years, and nobody in ${w.us} says “the fool” any more except old people, by mistake. ${a[4] === MASK.Proved ? `${L}’s copies are bound in leather and shown to new clerks as an example.` : a[4] === MASK.Late ? `${L} still looks round when people laugh.` : keyAt(run, 2) === K.StoryExile ? `${L}, who had picked ${w.him} for a joke, is said to tell it still, but no longer to laugh.` : `${L}, who had picked ${w.him} for a joke, never made another.`} ${T} was asked how long ${t.he} had known. “Since ${w.he} was seven,” ${t.he} said.`
      case OUT.LongFool: return `There had been no trick. ${who} was exactly what ${w.he} seemed, and has reigned ${years(a[8])} by reading slowly, asking what words meant, and not signing until somebody could tell ${w.him}. Cleverer courts than ${w.us} have been cheated more.`
      case OUT.ShortKept: return a[9]
        ? `They came for ${who} in the end as they had for the others, after ${years(a[8])}. ${cap1(w.he)} had smiled at every one of them. ${able ? `Under ${w.his} mattress ${T} found the accounts of the realm, in ${w.his} own hand, complete to the last evening.` : `${T} saw to it that somebody fed the geese.`}`
        : `${who} died in ${w.his} bed after ${years(a[8])}${a[8] > a[1] ? `, more than the last ${num(a[0])} had managed between them` : ''}, and ${L} wept real tears. ${able ? `Then the will was read. It was nine pages long, in a beautiful clear hand, and it began with the river tolls.` : `The will was one line: the geese were to go to ${T}.`}`
      case OUT.ShortOff: return a[9]
        ? `${who} had stopped pretending, and it cost what ${T} had always said it would: ${years(a[8])}, and then the knock at the door. ${L} was among those who did not hear it.`
        : `${who} had ${years(a[8])}, and used ${a[8] === 1 ? 'it' : 'them'}. ${able ? `${T} says that it would have been the best reign in the book, had it been longer.` : `It was slow, honest and rather short, and ${L} spoke well of ${w.him} at the grave.`}`
      case End.Swept: {
        const c = lastCard(run)
        if (c.failed && c.key === K.StoryExile) return `The cousins were quicker than the letter of dismissal. ${who}, whom ${L} had put on the throne for a joke, was taken off it in earnest, and the house with ${w.him}.`
        return `Nobody had looked for ${who} to reign, and few had looked for how it would finish: another house has the throne of ${w.us}. ${L} was at the crowning, holding the new ruler’s pen.`
      }
    }
    return `${who} went on reigning over ${w.us}, and the court went on wondering. ${L} died first, and never did find out.`
  },

  epitaph(w, out, run) {
    const a = run.data, able = a[6] === 1
    switch (out) {
      case OUT.LongKept: case OUT.ShortKept: return able ? `The court took ${w.him} for a fool, and ${w.he} let it.` : `Nobody was ever afraid of ${w.him}, and it may have saved ${w.his} life.`
      case OUT.LongAble: return `${cap1(w.he)} was put on the throne as a joke, and outlasted the laughter.`
      case OUT.LongFool: return `${cap1(w.he)} was no cleverer than people said, and ruled better than they had expected.`
      case OUT.ShortOff: return `${cap1(w.he)} was chosen because nobody feared ${w.him}, and did not leave it at that.`
    }
    return ''
  },

  primer: '**The unlooked-for heir.** After a run of short or bloody reigns the lords crown somebody nobody had thought of, because nobody could be afraid of them. The chamberlain has a decree ready. Sign and play the fool (Authority falls, the throne is left alone), read it aloud before the court, or sign and quietly buy copies. A line of the first card shows whether the ruler is a fool or only looks like one; it decides what happens when the mask comes off. With the copies in hand it comes off safely; without them, taking the power back leaves the throne less safe for ten years.',
  persona: 'Cautious buys the copies and reads them out later. Aggressive reads the decree aloud at once. Always-defer plays the fool to the end. Greedy for Endure buys the copies, or keeps smiling while the throne is shaky.',
}
