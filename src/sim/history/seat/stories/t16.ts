// T16, the uncle (or aunt, brother, cousin) on the child's throne.
//
// Trigger   someone of the house takes the throne while the dead ruler's own lawful child is under CHILD_MAX and alive: by the
// quarrel (how Usurped), the law of the eldest, or the lords' choice (data 6).
// The other person is the child: warm or watchful (data 5), as one line of the opening card shows. It decides what they do grown.
// 0 The smaller chair        swear the crown will go back / a school far away / a guard on the door / say nothing
// 1 Sixteen                  the child is grown and asks for one thing: name them / give them work / send them over the border / not yet
// Payoff    who sits there next. Or both grow old.
//
// data: 0 the child's birth year, 1 a girl, 2 the child's kinship to the ruler (Kin, read from the ruler), 3 course (FATE), 4 cards read,
// 5 the child is watchful, 6 how it was taken (WHY), 7 the answer at sixteen (GROWN), 8 the next ruler's birth year, 9 a woman, 10 year of the accession,
// 11 contested at the next succession, 12 the child's own span (deadNow)
import { AccessionHow, DecisionKind, SeatOptionKey as K, SuccessionLaw } from '../../../../contract.ts'
import { ADULT, H, Kin, cap1, contestedNow, deadNow, designate, former, fresh, kinWord, lastCard, lawful, levy, lifeOf, members, num, own, placate, purge, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryRun, type StoryWords } from './types.ts'

const CHILD_MAX = 13, FRESH = 2, LONG = 15
const FATE = { Silent: 0, Promised: 1, Away: 2, Watched: 3 } as const
const WHY = { Eldest: 0, Quarrel: 1, Elected: 2, Named: 3 } as const
const GROWN = { None: 0, Named: 1, Work: 2, Border: 3, NotYet: 4 } as const
const OUT = { Returned: 1, Other: 2, ChildDied: 3, OldTogether: 4, TooSoon: 5, Seized: 6 } as const

function readAnswer(run: StoryRun): void {
  const a = run.data, c = fresh(run, 4)
  if (c === null) return
  if (c.stage === 0) a[3] = c.key === K.StoryNameHeir ? FATE.Promised : c.key === K.StoryExile ? FATE.Away : c.key === K.StoryGuard ? FATE.Watched : FATE.Silent
  else a[7] = c.key === K.StoryNameHeir ? GROWN.Named : c.key === K.StoryShare ? GROWN.Work : c.key === K.StoryExile ? GROWN.Border : GROWN.NotYet
}

/** What the ruler is to the child ("aunt"), and the child to the ruler ("nephew"). */
function cast(w: StoryWords, a: readonly number[]) {
  const girl = a[1] === 1, k = a[2]
  const up = k === Kin.Nibling ? Kin.ParentSib : k === Kin.ParentSib ? Kin.Nibling : k
  return { C: w.kin(a[0], girl), c: w.pronouns(girl), age: w.year - a[0], tie: kinWord(k, girl), up: kinWord(up, w.female), who: w.name, N: a[8] ? w.crowned(a[8], a[9] === 1) : '', girl }
}

export const story: StoryDef = {
  id: 16, key: 'nephew', kind: DecisionKind.StoryKin, ready: true, drama: 9, cool: 60, maxYears: 45,

  begin(v) {
    const R = v.R, r = v.r, pred = R.rPred[r], acc = R.rAcc[r]
    if (v.house < 0 || pred < 0 || R.rDyn[pred] !== v.house || v.year - acc > FRESH || acc - R.rBorn[r] < ADULT) return null
    const how = R.rHow[r]
    if (R.rParent[r] === pred || (how !== AccessionHow.Usurped && how !== AccessionHow.Inherited && how !== AccessionHow.Elected)) return null // (an elder brother inherits before a younger: no story)
    const why = how === AccessionHow.Usurped ? WHY.Quarrel : how === AccessionHow.Elected ? WHY.Elected : R.rLaw[r] === SuccessionLaw.Seniority ? WHY.Eldest : WHY.Named
    // the dead ruler's own lawful child, not the new ruler's: the eldest who is still a child, when no grown one was passed over too
    const kids = members(v).filter((m) => R.hParent[v.p * H + m.slot] === pred)
    if (kids.length === 0 || kids.some((m) => acc - m.born >= ADULT)) return null
    const c = kids.find((m) => lawful(v, m.slot) && acc - m.born <= CHILD_MAX)
    if (!c || c.kin === Kin.Child) return null
    return {
      data: [c.born, c.female, c.kin, FATE.Silent, 0, (c.born * 5 + r) % 2, why, GROWN.None, 0, 0, acc, 0, lifeOf(v, c.slot)],
      card: { stage: 0, replaces: [DecisionKind.Crisis], options: [
        { key: K.StoryNameHeir, orders: designate(v, c.born), effects: [['defer', 0.5]] },
        { key: K.StoryExile, orders: placate(v) },
        { key: K.StoryGuard, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, R = v.R
    readAnswer(run)
    if (v.r !== run.reign) {
      a[8] = R.rBorn[v.r]; a[9] = R.rFemale[v.r]; a[11] = contestedNow(v) ? 1 : 0
      const back = a[8] === a[0] && a[9] === a[1]
      return { end: back ? (v.year - a[0] < ADULT ? OUT.TooSoon : R.rHow[v.r] === AccessionHow.Usurped ? OUT.Seized : OUT.Returned) : deadNow(v, a[0], a[1], a[12]) ? OUT.ChildDied : OUT.Other }
    }
    if (deadNow(v, a[0], a[1], a[12])) return { end: OUT.ChildDied }
    if (lastCard(run).stage > 0) return v.year >= lastCard(run).year + LONG ? { end: OUT.OldTogether } : null
    if (v.year - a[0] < ADULT) return null
    return { card: { stage: 1, options: [
      { key: K.StoryNameHeir, orders: designate(v, a[0]), effects: [['defer', 0.4]] },
      { key: K.StoryShare, orders: placate(v), effects: [['defer', 0.7]] },
      { key: K.StoryExile, orders: purge(v) },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.5]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const { C, c, age, tie, up, who, girl } = cast(w, a), watch = a[5] === 1, dead = former(w), Dead = cap1(dead)
    if (stage === 0) {
      const how = a[6] === WHY.Elected ? `The great lords of ${w.us} choose their rulers, and they had looked at the child kindly and chosen somebody else.`
        : a[6] === WHY.Named ? `${Dead} had settled it while there was time, in front of witnesses: not the child, but somebody grown.`
        : a[6] === WHY.Quarrel
        ? `The council said that ${w.us} needed a grown ${w.female ? 'woman' : 'man'}, and said it with the doors shut and the guard outside.`
        : `By custom the crown of ${w.us} goes to the eldest of the house, not to the child of the last to wear it. Nobody broke the law. Somebody had to explain it to ${C}.`
      const sign = watch
        ? w.pick(7, [`${cap1(c.he)} asked only one thing: who had the key to the room now.`, `${cap1(c.he)} thanked everyone, by name, and got every name right.`])
        : w.pick(7, [`${cap1(c.he)} asked if the dog could stay.`, `${cap1(c.he)} asked if ${who} would still come to say good night.`])
      return {
        title: `The smaller chair: ${C}, aged ${age}`,
        situation: w.pick(1, [
          `${Dead} left one chair and ${age === 1 ? 'a child of one' : `a child of ${num(age)}`}. ${how} ${who}, the child’s ${up}, sits there now. ${C} was brought in to kneel with the others, and nobody had thought where to put ${c.him} afterwards. ${sign}`,
          `There were two crowns in the chest at ${w.capital}: the great one, and a small one that ${dead} had ordered for ${C}, aged ${num(age)}. ${how} The great one is on the head of ${who}, the child’s ${up}. ${C} knows about the small one, because it had been tried on. ${sign}`,
        ]),
        options: {
          [K.StoryNameHeir]: { label: `Swear that ${C} will have it after you`, likely: `The lords who muttered can stop. ${who} is only keeping the chair warm: ${w.he} will have said so, and will be treated so.`, came: () => `${who} swore it with a hand on the small crown, and ${C}’s lips moved along with the words` },
          [K.StoryExile]: { label: `Send ${C} to be schooled a long way off, and pay for the best`, likely: `Out of sight, and out of the lords’ talk. ${cap1(c.he)} will grow up among strangers who tell ${c.him} who ${c.he} is.`, came: (ok) => ok ? `${C} left with four mules and a tutor, and looked back once, at the bridge` : `${C} left with one mule and no tutor, because there was no money for more, and people in the street took their hats off` },
          [K.StoryGuard]: { label: `Keep ${C} in the palace, with a guard on the door`, likely: 'Nobody will get to the child, or to the party that would like to have one. The towns pay for the men, and people count them.', came: () => `there were six men on ${C}’s door, day and night; it was for ${c.his} safety, and ${c.he} was told so` },
          [K.StoryWait]: { label: 'Say nothing and change nothing', likely: `${C} keeps ${c.his} room and ${c.his} place at supper. Everyone at that table can count to sixteen.`, came: () => `${C} went on coming down to supper, and sat where ${c.he} had always sat, two places from the chair` },
        },
      }
    }
    const now = a[3] === FATE.Promised
      ? (watch ? `${cap1(c.he)} brought the oath with ${c.him}, copied out fair, and the names of the nineteen people who had heard it.` : `“You need not hurry,” ${c.he} said. “I only wanted to know if you still meant it.”`)
      : a[3] === FATE.Away
        ? (watch ? `${cap1(c.he)} had walked the last day so as to come in by the market, and by evening the whole city had seen whose face ${c.he} has.` : `Nobody had sent for ${c.him}. ${cap1(c.he)} had been homesick for ${years(Math.max(1, w.year - a[10]))}, ${c.he} said, and did not think ${c.he} was going to get over it.`)
        : a[3] === FATE.Watched
          ? (watch ? `The six men on the door came with ${c.him}. It took ${who} a moment to notice that they stood behind ${C}, and not around ${c.him}.` : `${cap1(c.he)} asked if the men on ${c.his} door might go home now. The oldest had grandchildren.`)
          : (watch ? `${cap1(c.he)} moved two places up the table at supper, to the seat beside the chair, and no servant stopped ${c.him}.` : `${cap1(c.he)} asked what ${c.he} was for. Nobody, ${c.he} said, had ever told ${c.him}.`)
    return {
      title: `${C} is ${age <= 17 ? num(age) : age}`,
      situation: w.pick(3, [
        `${C}, ${dead}’s ${girl ? 'daughter' : 'son'}, came of age this month, and came to see ${who}. ${now} There were lords in the room. All of them studied the floor.`,
        `${who} has ruled ${w.us} for ${years(Math.max(1, w.year - a[10]))}. This morning ${w.his} ${tie} ${C} stood in the door, ${num(age)} years old, and for a moment the older servants thought that ${dead} had come back. ${now}`,
      ]),
      options: {
        [K.StoryNameHeir]: a[3] === FATE.Promised
          ? { label: `Say the oath again, louder`, likely: `It was a promise about a child. Now it is a promise to a grown ${girl ? 'woman' : 'man'}, who can hold you to it.`, came: () => `${who} said the oath again before the whole court, and this time ${C} answered it` }
          : { label: `Name ${C} to follow you`, likely: `What was taken goes back, when ${who} has finished with it. ${watch ? `${cap1(c.he)} may not want to wait.` : `It is more than ${c.he} asked for.`}`, came: () => `${C} was named, and the oldest of the lords was seen to sit down suddenly and put a hand over his eyes` },
        [K.StoryShare]: { label: `Give ${C} work: the courts, and half the letters`, likely: `${cap1(c.he)} learns the trade, and the lords learn to go to ${c.him} with things. There will be two doors to knock at.`, came: (ok) => ok ? `${C} took the harder half of the letters without being asked, and there was a queue at each door by the summer` : `${C} was given the letters and no money to answer them with, and answered them by hand, at night` },
        [K.StoryExile]: { label: `Have ${C} over the border by tonight`, likely: `One throne, one ruler. It has to be done quickly, and by people who all remember ${dead}.`, came: (ok) => ok ? `${C} was put across the river before light with a good horse and a letter of credit; at the far bank ${c.he} sat for some time without moving` : `the captain sent to fetch ${C} had served ${dead}; he knelt, and then they came back together` },
        [K.StoryWait]: { label: `Say: “Not yet”`, likely: `It is a true answer and a short one. ${watch ? `${C} will write down the date.` : `${C} will believe you, for a while.`}`, came: () => `${who} said “Not yet”, and ${C} nodded as if that were a date` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { C, c, who, up, tie, N, girl } = cast(w, a), watch = a[5] === 1
    const said = a[7] === GROWN.Named || (a[3] === FATE.Promised && a[7] !== GROWN.Border)
    switch (out) {
      case OUT.Returned: return said
        ? `${who} kept ${w.his} word, though ${w.he} had to die to do it. ${C} was crowned with the great crown${w.crowned(a[0], girl) === C ? '' : ` as ${w.crowned(a[0], girl)}`}, and had the small one put in ${who}’s grave. ${watch ? `The list of the nineteen who had heard the oath was found later among ${c.his} papers, each name ticked.` : `People said it was a strange thing to weep so long for an ${up === 'aunt' || up === 'uncle' ? up : 'old thief'}.`}`
        : a[7] === GROWN.Border
          ? `They had put ${C} over the river, and when ${who} died they had to send someone after ${c.him}. ${cap1(c.he)} came back on the same horse. ${cap1(c.he)} had never sold it, ${c.he} said, because ${c.he} had always meant to return it.`
          : `Nobody had ever promised ${C} anything. ${who} died, and the lords looked round the table, and there ${c.he} was, two places from the chair. ${cap1(c.he)} had been ${num(Math.max(1, a[10] - a[0]))} when it was taken, ${a[7] === GROWN.NotYet ? `had asked for it once, and been told not yet.` : `and had never once said that it was ${own(c)}.`}`
      case OUT.Seized: return `${who} was hardly buried when ${C} sat down in the chair, before anyone had been asked. ${a[7] === GROWN.NotYet ? `“You said not yet,” ${c.he} told the portrait. “I waited until you had quite finished.”` : `There was another who might have had it. ${C} had once been told all about that, at the age of ${num(Math.max(1, a[10] - a[0]))}.`}`
      case OUT.TooSoon: return `${who} did not live to see ${C} grown. The small crown was fetched out of the chest after all. It still fitted, nearly, and a council of the same lords who had once found ${c.him} too young knelt down and swore that ${c.he} was not.`
      case OUT.Other: return said
        ? `${who} had sworn that ${C} would follow. It was ${N} who did. ${a[11] ? `${C}’s friends had the oath read aloud in the square, and for a while it looked like war.` : `${C} asked for the page with the oath on it, as a keepsake, and was given it.`} The chair at ${w.capital} has now been taken from the same ${girl ? 'woman' : 'man'} twice.`
        : `${who} died, and ${N} was crowned. ${C}, the ${tie} from whom it had first been taken, stood with the family, ${a[3] === FATE.Watched ? 'without a guard for the first time' : a[7] === GROWN.Work ? 'with ink on both hands' : 'a little to one side'}. ${watch ? `${cap1(c.he)} was counting who knelt last.` : `${cap1(c.he)} wept, and was the only one there who did.`}`
      case OUT.ChildDied: return w.year - a[0] < ADULT
        ? `${C} died at ${num(Math.max(1, w.year - a[0]))}, of a fever, the doctors wrote, and four of them signed it. ${who} had them all read it out in public. ${cap1(w.he)} had done nothing, and knew that ${w.he} would never be able to prove it.`
        : `${C} died before ${who} did, and never sat in the chair. ${a[7] === GROWN.Border ? 'The horse was sent home.' : a[7] === GROWN.NotYet ? `“Not yet” had been the last word between them about it, and ${who} would have liked another.` : a[7] === GROWN.Work ? `Half the letters of ${w.us} went unanswered for a month, and then ${who} answered them.` : `${who} had the small crown buried with ${c.him}. It was the only thing in the matter that had ever clearly been ${own(c)}.`}`
      case OUT.OldTogether: return a[7] === GROWN.Border
        ? `${C} is past thirty, and keeps bees on the wrong side of the river. ${who} still rules. Every spring a jar comes to ${w.capital} with no letter. For the first few years ${w.he} had it tasted.`
        : `${C} is past thirty now, and ${who} is still in the chair. They dine together on feast days. ${said ? `The oath is as good as it ever was; it is only that nobody had expected it to take so long.` : `${C} no longer asks. ${who} has begun to wish that ${c.he} would.`}`
      case End.Swept: {
        const l = lastCard(run)
        if (l.failed && l.key === K.StoryExile) return `The guard would not lay hands on ${C}, and having gone so far they went further. ${who} lost the throne of ${w.us} that night, and the house lost it with ${w.him}: the men who had knelt to ${C} did not, in the end, give it to ${c.him} either.`
        return `While ${who} and ${C} watched each other, somebody else took the chair. It was the one thing the ${up} and the ${tie} had never quarrelled about: that it belonged in the house.`
      }
    }
    return `It was never settled between ${who} and ${C}. The small crown is still in the chest at ${w.capital}, and the key is with neither of them.`
  },

  epitaph(w, out, run) {
    const a = run.data, { C, c } = cast(w, a)
    switch (out) {
      case OUT.Returned: case OUT.TooSoon: return `${cap1(w.he)} sat in a child’s chair, and ${C} had it after ${w.him}.`
      case OUT.Seized: return `${cap1(w.he)} took the crown past ${C}, and ${C} did not wait to be offered it again.`
      case OUT.Other: return `${cap1(w.he)} took the crown past a child, and it never went back to ${c.him}.`
      case OUT.ChildDied: return `${cap1(w.he)} outlived the child ${w.he} had been crowned instead of, and was never quite believed about it.`
    }
    return ''
  },

  primer: '**The child who was passed over.** Someone of the house, an uncle, an aunt, an elder cousin, has taken the throne although the last ruler left a small child. Swear that the child will follow, pay for a school far away, set a guard, or say nothing. At sixteen the child comes to see you, and what they ask for depends on how they were treated and on who they are: a line of the first card shows it. Naming them is an oath the succession then honours if it can; sending them over the border may fail, and cost the throne.',
  persona: 'Cautious says nothing, or sends the child to school, and gives them work at sixteen. Aggressive sets a guard and later sends them over the border. Greedy for Endure names the child: a named heir makes the next succession calmer. A guard on the door is remembered.',
}
