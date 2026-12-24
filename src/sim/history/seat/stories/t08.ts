// T8, the consort.
//
// Trigger   a match has been made with another realm's house (a marriage tie of the last NEW years). The tie names no bride or groom, so the
//           story keeps its own: a consort from there, married to the young heir (or to the ruler), whose letters home nobody can read.
// 0 The letters              open and copy them / places at court for the consort's people / send them on unopened
// 1 The other country        war with the consort's realm: ask the consort to go for peace / a guard on the door / leave the door as it is.
//                            At peace, AFTER years on: let the consort write a treaty / a post for a brother / keep to the terms
// Payoff    whether the peace or the treaty came, the spouse's crowning or death, the end of the tie: and what was in the letters.
//
// data: 0 the other realm, 1 the tie (History.marriages), 2 the consort's salt, 3 a woman, 4 the spouse's birth year (0: the ruler),
// 5 the spouse a woman, 6 cards whose answer was read, 7 the first answer (FIRST), 8 the second (LAST), 9 at war at card 1, 10 the war or
// treaty came out as hoped
import { DecisionKind, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { RULERS } from '../../rulers/params.ts'
import { allied } from '../../polity/bonds.ts'
import { atWar } from '../../polity/formation.ts'
import { asCrowned } from './blood.ts'
import { cap1, heirsNow, nameOther } from './court.ts'
import { End, type CardWords, type StoryDef, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const NEW = 6, AFTER = 5, HOLD = 6, H = RULERS.heirs
const FIRST = { None: 0, Opened: 1, Placed: 2, Trusted: 3, Promised: 4 } as const
const LAST = { None: 0, Asked: 1, Guarded: 2, Left: 3, Treaty: 4, Brother: 5, Terms: 6 } as const
export const OUT = { Peace: 1, NoPeace: 2, Guarded: 3, Left: 4, Treaty: 5, NoTreaty: 6, Brother: 7, Terms: 8, Crowned: 9, NewReign: 10, Widowed: 11, Untied: 12 } as const

const placate = (v: StoryView): [number, number, number][] => [[OrderKind.Placate, v.p, -1]]
const levy = (v: StoryView): [number, number, number][] => [[OrderKind.Levy, v.p, -1]]

function answer(run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[6] >= n) return
  a[6] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (stage === 0) a[7] = key === K.StoryProbe ? FIRST.Opened : key === K.StoryRaise ? (failed ? FIRST.Promised : FIRST.Placed) : FIRST.Trusted
  else if (a[9]) a[8] = key === K.StoryRaise ? LAST.Asked : key === K.StoryGuard ? LAST.Guarded : LAST.Left
  else a[8] = key === K.StoryShare ? LAST.Treaty : key === K.StoryBuy && !failed ? LAST.Brother : LAST.Terms
}

/** The spouse, a member of the house, is known to have died. */
function widowed(v: StoryView, a: readonly number[]): boolean {
  if (a[4] === 0) return false
  for (let j = 0; j < v.R.hN[v.p]; j++) { const i = v.p * H + j; if (v.R.hBorn[i] === a[4] && v.R.hFemale[i] === a[5]) return v.R.hDeath[i] <= v.year }
  return false
}

/** What came with the consort (lane v8b, AI play-test #8: "forty attendants, two hounds and a cold" in two worlds): one of these a story, kept through its cards. */
const TRAIN: readonly { came: string; short: string; pets: string; one: string; the: string; mark: string }[] = [
  { came: 'forty attendants, two hounds and a cold', short: 'a cold and two hounds', pets: 'hounds', one: 'one of the hounds', the: 'the hound', mark: 'the hound’s paw' },
  { came: 'one old nurse, eleven chests and three cats', short: 'eleven chests and three cats', pets: 'cats', one: 'one of the cats', the: 'the cat', mark: 'a cat’s paw' },
  { came: 'sixty riders, a cook and a blind old mare', short: 'a cook and a blind mare', pets: 'the mare', one: 'the blind mare', the: 'the mare', mark: 'a hoofprint' },
  { came: 'a dozen singers, a great many hats and a goat', short: 'twelve singers and a goat', pets: 'the goat', one: 'the goat', the: 'the goat', mark: 'the marks of the goat’s teeth' },
]
function who(w: StoryWords, a: readonly number[]) {
  const f = a[3] === 1
  return { t: TRAIN[Number(w.pick(9, TRAIN.map((_, i) => String(i))))], c: nameOther(w, a[2], f), ...w.pronouns(f), q: w.realm(a[0]), sp: a[4] ? w.kin(a[4], a[5] === 1) : w.name, clerk: nameOther(w, a[2] + 1, false, nameOther(w, a[2], f)) }
}

export const story: StoryDef = {
  id: 8, key: 'consort', kind: DecisionKind.StoryCourt, ready: true, drama: 8, cool: 60, maxYears: 40,

  begin(v) {
    const R = v.R, age = v.year - R.rBorn[v.r]
    if (v.house < 0) return null
    let m = -1
    for (const x of R.mActive) if ((R.mA[x] === v.p || R.mB[x] === v.p) && v.year - R.mYear[x] <= NEW) m = x
    if (m < 0) return null
    const q = R.mA[m] === v.p ? R.mB[m] : R.mA[m]
    let sp = -1
    for (const i of heirsNow(v)) { const y = v.year - R.hBorn[i]; if (y >= 16 && y <= 34 && (sp < 0 || R.hBorn[i] > R.hBorn[sp])) sp = i }
    if ((sp < 0 && (age < 16 || age > 45)) || atWar(v.ps, v.p, q)) return null
    const f = sp >= 0 ? R.hFemale[sp] : R.rFemale[v.r]
    return {
      data: [q, m, m * 11 + 5, f ? 0 : 1, sp >= 0 ? R.hBorn[sp] : 0, f, 0, FIRST.None, LAST.None, 0, 0],
      card: { stage: 0, options: [
        { key: K.StoryProbe, orders: levy(v) },
        { key: K.StoryRaise, orders: placate(v), effects: [['defer', 0.4]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1], q = a[0]
    answer(run)
    const war = v.ps.pEnded[q] < 0 && atWar(v.ps, v.p, q)
    if (a[8] === LAST.Asked && !war) { a[10] = 1; return { end: OUT.Peace } }
    if (a[8] === LAST.Treaty && allied(v.ps, v.p, q)) { a[10] = 1; return { end: OUT.Treaty } }
    if (v.r !== run.reign) return { end: a[4] > 0 && v.R.rBorn[v.r] === a[4] ? OUT.Crowned : OUT.NewReign }
    if (widowed(v, a)) return { end: OUT.Widowed }
    if (last.stage === 1) {
      if (v.year < last.year + HOLD) return null
      return { end: a[8] === LAST.Asked ? OUT.NoPeace : a[8] === LAST.Guarded ? OUT.Guarded : a[8] === LAST.Left ? OUT.Left : a[8] === LAST.Treaty ? OUT.NoTreaty : a[8] === LAST.Brother ? OUT.Brother : OUT.Terms }
    }
    if (war) {
      a[9] = 1
      return { card: { stage: 1, options: [
        { key: K.StoryRaise, orders: [[OrderKind.Peace, v.p, q]] },
        { key: K.StoryGuard, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] } }
    }
    if (!v.R.mActive.includes(a[1])) return { end: OUT.Untied }
    if (v.year < last.year + AFTER) return null
    a[9] = 0
    return { card: { stage: 1, options: [
      { key: K.StoryShare, orders: [[OrderKind.Ally, v.p, q]] },
      { key: K.StoryBuy, orders: placate(v), effects: [['defer', 0.4]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const g = who(w, a), c = g.c, me = w.name, ruler = a[4] === 0
    if (stage === 0) return {
      title: `The letters: ${c} of ${g.q}`,
      situation: `${w.pick(1, [
        `${c} came from ${g.q} to marry ${ruler ? w.ruler : `${g.sp}, of ${me}’s house,`} with ${g.t.came}. ${cap1(g.he)} is polite to everyone. Once a week ${g.he} writes home, on thin paper, in very small writing.`,
        `${ruler ? w.ruler : `${g.sp}, of ${me}’s house,`} is married, to ${c} of ${g.q}, who arrived with ${g.t.came} and has learnt the names of all the cooks. Every week a letter goes home to ${g.q}, and it is never a short one.`,
        `The palace is still finding room for what ${c} of ${g.q} brought to the wedding of ${ruler ? w.ruler : g.sp}: ${g.t.came}. ${cap1(g.he)} gives no trouble. ${cap1(g.he)} asks what things are called, writes the words down, and every week sends some of them home.`,
        `It is some time since the wedding of ${ruler ? w.ruler : g.sp} and ${c} of ${g.q}, and the last of the guests have been found and sent home. ${c} has a room above the garden. The lamp in it burns late, because ${g.he} is writing a letter, as ${g.he} does every week.`,
      ])} ${w.pick(2, [
        `${g.clerk}, who sees to the palace post, has brought the latest to ${me}. It is sealed. He has not opened it, he says, and only wishes to point out that nobody in ${w.capital} knows what the ruler of ${g.q} is being told about it.`,
        `This week’s lies on ${me}’s table, where ${g.clerk}, who sees to the palace post, has put it without a word. The seal is whole. Asked what is in it, he says that this is just what he would like to be told.`,
        `${g.clerk}, who sees to the palace post, has begun to weigh them. This one, he tells ${me}, is the heaviest yet, and nobody in ${w.capital} can say what there is here to write so much about.`,
      ])} ${c} has asked for one thing since the wedding: that ${g.his} letters should go quickly.`,
      options: {
        [K.StoryProbe]: { label: 'Have the letters opened, copied and sealed again', likely: `It wants six clerks and a good forger, and the towns will pay for them. The court will know what ${g.q} knows. So will ${c}, if anyone is clumsy.`, came: () => `an office was set up behind the kitchens, and the first copy said that ${c} missed the bread` },
        [K.StoryRaise]: { label: `Give ${c}’s people places at court`, likely: `The presents and posts cost money. ${c} will have friends in the palace, and ${g.q} will have ears in it.`, came: (ok) => ok ? `a cook, a falconer and a tutor from ${g.q} were given keys, and ${c} was heard to laugh at supper` : `the places were promised and the treasury could not pay for them, and the falconer went home` },
        [K.StoryWait]: { label: `Send the letters on unopened, and let ${c} know it`, likely: `Some at court will say that the palace post is no longer the crown’s. If there is ever trouble with ${g.q}, somebody will ask why nobody looked.`, came: () => `${g.clerk} handed the letter back to ${c} in person, still sealed, and ${g.he} looked at the seal, and then at him, for some time` },
      },
    }
    const letters = a[7] === FIRST.Opened ? `There are now two boxes of copies behind the kitchens: weather, ${g.t.pets}, bread, and a joke about ${me}’s singing.` : a[7] === FIRST.Placed ? `The falconer from ${g.q} has the run of the palace, and is liked.` : a[7] === FIRST.Promised ? `The places at court are still promised, and the falconer still sends to ask.` : `The letters still go unopened. ${c} has taken to reading ${me} pieces of the answers at supper.`
    if (a[9]) return {
      title: `War with ${g.q}: ${c}`,
      situation: `${w.us} is at war with ${g.q}, and ${c}’s family is on the other side of it. ${cap1(g.he)} came down to supper as usual, and nobody knew where to look. ${letters} The lords would like to know what is to be done about ${g.him}. ${c} would like to be allowed to write one more letter.`,
      options: {
        [K.StoryRaise]: { label: `Send ${c} to ${g.q} to ask for peace`, likely: `They may listen to one of their own. They may also keep ${g.him}. Until it is settled, the captains will not know whether they are fighting.`, came: () => `${c} rode out between the two armies with ${g.t.one}, and both sides stopped to look at ${g.t.the}` },
        [K.StoryGuard]: { label: `Put a guard on ${c}’s door`, likely: `The towns pay for more soldiers, and the lords sleep better. ${c} will not come down to supper.`, came: () => `a guard was put on the door, and that evening the lamp above the garden was not lit` },
        [K.StoryWait]: { label: `Pass ${c} the bread, and change nothing`, likely: `The lords will mutter. The war will go its own way, and ${c} will still be here when it is over.`, came: () => `${me} passed the bread, and after a moment the rest of the table went on eating` },
      },
    }
    return {
      title: `${c} asks for something`,
      situation: `${c} has been here for some years, and has not asked for anything since the matter of the letters. ${letters} Now ${g.he} has asked for an hour of ${me}’s time and brought two sheets of paper. One is a treaty between ${w.us} and ${g.q}, in ${g.his} own small writing, and it is better than the last one the lawyers made. The other is about a younger brother, who is a good boy and is getting into trouble at home.`,
      options: {
        [K.StoryShare]: { label: `Send ${c}’s treaty to ${g.q}`, likely: `Courts seldom sign unless they have an enemy in common. If this one does, ${w.us} has an ally, and an ally’s wars. If not, ${c} will have been refused by both ${g.his} countries.`, came: () => `the treaty went to ${g.q} in the small handwriting, with ${g.t.mark} on one corner of it, by accident` },
        [K.StoryBuy]: { label: `Find a post here for the brother`, likely: `The post and what goes with it cost money. ${c} will be grateful, and the lords will count how many of them there are now.`, came: (ok) => ok ? `the brother came, was given a harbour to look after, and was found to be good at it` : `the post was found, but there was nothing to pay him with, and ${c} wrote to tell him so ${g.he === 'she' ? 'herself' : 'himself'}` },
        [K.StoryWait]: { label: 'Keep to the terms of the marriage', likely: `Nothing was promised beyond the wedding. ${c} will fold up both sheets, and thank ${me} for the hour.`, came: () => `${c} folded up both sheets, said thank you, and was at supper as usual` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, g = who(w, a), c = g.c, me = w.name
    const letters = a[7] === FIRST.Opened ? `The office behind the kitchens was closed. ${c} asked if ${g.he} might have the copies, since ${g.he} had never kept any.` : a[7] === FIRST.Placed ? `The falconer from ${g.q} stayed, and trained half the falconers in ${w.us}.` : a[7] === FIRST.Promised ? `The places that had been promised to ${g.his} people were never found, and ${g.he} never mentioned them.` : `What had been in the letters nobody ever knew, and after a time nobody asked.`
    switch (out) {
      case OUT.Peace: return `The war with ${g.q} is over, and ${c} is home, by which ${g.he} says ${g.he} means ${w.capital}. How much of the peace was ${g.his} doing neither court will admit. ${letters}`
      case OUT.NoPeace: return `${c} came back from ${g.q} without a peace. They had been kind to ${g.him}, ${g.he} said, and had shown ${g.him} ${g.his} old room. The war went on over ${g.his} head. ${letters}`
      case OUT.Guarded: return `The guard was taken off ${c}’s door in the end, by somebody who thought it had been done already. ${cap1(g.he)} came down to supper and asked politely after everyone’s sons. The letters to ${g.q} are a good deal shorter now.`
      case OUT.Left: return `There were people who said that ${me} had an enemy at ${w.his} own table, and ${me} went on passing ${g.him} the bread. ${letters}`
      case OUT.Treaty: return `${w.us} and ${g.q} are allies, by a treaty in very small handwriting. The lawyers have gone through it for mistakes, and found one, and it is in ${w.us}’s favour. ${letters}`
      case OUT.NoTreaty: return `No answer to the treaty ever came from ${g.q}. ${c} watched the post for a year, and then stopped. ${letters}`
      case OUT.Brother: return `${c}’s brother has married a merchant’s daughter in ${w.us}, and speaks of ${g.q} as “over there”. The lords have stopped counting. ${letters}`
      case OUT.Terms: return `${c} never asked for anything again. ${cap1(g.he)} was at supper every evening, and the terms of the marriage were kept to the letter, on both sides. ${letters}`
      case OUT.Crowned: return `${asCrowned(w, a[4], a[5] === 1)} has the throne of ${w.us}, and ${c}, who came from ${g.q} with ${g.t.short}, sits beside it. ${a[7] === FIRST.Opened ? `The first thing ${g.he} asked to see was the office behind the kitchens. ${cap1(g.he)} thanked the clerks for their trouble.` : a[7] === FIRST.Placed ? `Half the palace has been ${g.his} friend for years.` : a[7] === FIRST.Promised ? `The falconer has been sent for.` : `${g.clerk} still carries the letters to the post himself, sealed.`}`
      case OUT.NewReign: return `${w.ruler} no longer rules in ${w.us}, and the new court has its own ideas about ${c}. ${a[8] === LAST.None ? `${cap1(g.he)} wrote home about it, and the letter went out with the rest.` : `${cap1(g.he)} moved to a smaller room, which still has a view of the garden.`} ${letters}`
      case OUT.Widowed: return `${g.sp} is dead, and there is nothing now to keep ${c} in ${w.us} except that ${g.he} has lived there. ${cap1(g.q)} sent an escort to bring ${g.him} back. ${a[7] === FIRST.Opened ? `${cap1(g.he)} was packed before it arrived.` : `${cap1(g.he)} gave the escort supper, and sent it home with a letter.`}`
      case OUT.Untied: return `The house ${c} came from no longer counts for anything in ${g.q}, and the marriage ties ${w.us} to nobody. The letters come back now, unopened by anyone. ${a[7] === FIRST.Opened ? `The copies behind the kitchens are the only ones there are, and ${me} had them sent up to ${g.him}.` : `${me} was seen sitting with ${g.him} while ${g.he} read one of the old ones aloud.`}`
      case End.Swept: return `The house ${c} married into has lost the throne of ${w.us}. ${cap1(g.he)} wrote home that night, by a lamp above the garden, and for once nobody in the palace had time to wonder what ${g.he} said.`
    }
    return `${c} grew old in ${w.us}, and was asked now and then what it had been like in ${g.q}. ${cap1(g.he)} said that the bread was better. ${letters}`
  },

  epitaph(w, out, run) {
    const g = who(w, run.data)
    switch (out) {
      case OUT.Peace: return `${cap1(w.he)} sent ${g.c} between two armies to ask for peace, and there was peace.`
      case OUT.Treaty: return `${cap1(w.he)} had the sense to send ${g.c}’s treaty.`
      case OUT.Guarded: return `${cap1(w.he)} put a guard on ${g.c}’s door.`
    }
    return ''
  },

  primer: '**The consort.** After a match with another realm’s house, the bride or groom writes home every week, and nobody knows what. Reading the letters costs the towns a levy, giving the consort’s people places at court costs gold and a little Authority, trusting costs a little Authority, and more questions if something goes wrong. If war comes with the consort’s country, the consort can be sent to ask for peace; if it does not, the consort may offer a treaty, which their court may refuse.',
  persona: 'Cautious sends the letters on. Aggressive reads them and guards the door. Greedy for Union treats the treaty as a step to the claim. Always-defer trusts by neglect, which the consort takes for trust.',
}
