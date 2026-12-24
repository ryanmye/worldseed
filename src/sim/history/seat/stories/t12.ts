// T12, the loyal general's dilemma.
//
// Trigger   the greatest name in the army (fame FAME, fought within RECENT years), not of the house, beside a grown ruler who is
//           growing old (OLD) or weak. The officers have offered the general the crown; the general brings the ruler their names.
// 0 The list                 thank and grant what the general asks / keep a guard of our own / arrest them all / burn it
// 1 A letter in that hand    WAIT1 years on: read it out before them both / a far town's walls / arrest / lock it away
// 2 The army without them    after an arrest or the walls, at the next war or after WAIT2 years: the sword back / hired captains / leave it
// Payoff    what the record makes of the general (killed, taken, beaten, retired, risen, gone over), the ruler's death, or years
//           of a loyalty at which nothing happened; the ending remembers the list, the letter and what was asked.
//
// data: 0 the general (History.commanders row), 1 a woman, 2 what the general asks (ASK), 3 the general's home town, 4 why the
// officers wrote (0 the ruler is old, 1 weak), 5 TRUST earned (starts at 10), 6 cards whose answer was read, 7 put away (0 no,
// 1 the walls, 2 arrested), 8 the battles fought when put away, 9 the town whose walls, 10 granted what was asked, 11 at war at card 2,
// 12 the ruler's cause of leaving (ReignEnd), 13 the year of the list
import { CommanderFate as Fate, DecisionKind, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { cap1, famed, fateOf, nameOther, num, toppled, unwalled } from './court.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const FAME = 2.4, RECENT = 6, OLD = 46, TOO_OLD = 62, WEAK = 0.95, WAIT1 = 3, WAIT2 = 6, QUIET = 9, BACK = 6
const ASK = { Land: 0, Home: 1, Names: 2 } as const
const PUT = { No: 0, Walls: 1, Held: 2 } as const
export const OUT = {
  Loyal: 1, Fell: 2, Retired: 3, Beaten: 4, Taken: 5, Rose: 6, Turned: 7, Fetched: 8, Restored: 9, Forgotten: 10, Struck: 11, Mourned: 12, Outlived: 13, Toppled: 14, Called: 15,
} as const

const placate = (v: StoryView): StoryOption['orders'] => [[OrderKind.Placate, v.p, -1]]
const levy = (v: StoryView): StoryOption['orders'] => [[OrderKind.Levy, v.p, -1]]
const purge = (v: StoryView): StoryOption['orders'] => [[OrderKind.Purge, v.p, -1]]

/** Reads the answer to the last card into the data (once). */
function answer(v: StoryView, run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[6] >= n) return
  a[6] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (key === K.StoryBreak) { if (!failed) { a[7] = PUT.Held; a[5] -= 3 } }
  else if (key === K.StoryExile) { a[7] = PUT.Walls; a[5] -= 1 }
  else if (key === K.StoryRaise || key === K.StoryProbe) { if (!failed) { a[5] += stage === 0 ? 1 : 2; if (stage === 0) a[10] = 1 } }
  else if (key === K.StorySpare) { if (!failed) { a[7] = PUT.No; a[10] = 1 } }
  else if (key === K.StoryGuard && stage === 0) a[5] -= 1
  if (a[7] !== PUT.No && stage < 2) a[8] = v.s.bat!.cBattles[a[0]]
}

/** How the general's own road ended, if it did. */
function roadEnd(v: StoryView, a: readonly number[]): number {
  switch (fateOf(v, a[0])) {
    case Fate.Slain: return OUT.Fell
    case Fate.Taken: return OUT.Taken
    case Fate.Dismissed: return OUT.Beaten
    case Fate.Retired: return OUT.Retired
    case Fate.Rose: return OUT.Rose
    case Fate.Turned: return OUT.Turned
    case Fate.Recalled: return OUT.Called
  }
  return 0
}

function who(w: StoryWords, a: readonly number[]) {
  const f = a[1] === 1
  return { x: w.general(a[0]), ...w.pronouns(f), self: f ? 'herself' : 'himself', odo: nameOther(w, a[0] * 3 + 1, false, w.general(a[0])), home: w.town(a[3]) }
}
/** What the general asks for: "asked for ...", and that it was done. */
function asked(w: StoryWords, a: readonly number[]): { want: string; short: string; done: string } {
  const g = who(w, a)
  if (a[2] === ASK.Home) return { want: `leave, one day, to go home to ${g.home}, where there is an orchard ${g.he} has not seen since ${g.he} was a recruit`, short: 'the orchard', done: `the orchard at ${g.home} was bought and put in ${g.x}’s name` }
  if (a[2] === ASK.Names) return { want: `a wall in ${w.capital} with the names of the dead cut into it, all of them, the cooks too`, short: 'the wall', done: `the masons began on the names of the dead, cooks included` }
  return { want: 'fields for the men who had grown too old to march, before they took to begging in their old coats', short: 'the fields', done: 'four hundred old soldiers were given fields, and wrote to say that they were stony' }
}

export const story: StoryDef = {
  id: 12, key: 'loyalgeneral', kind: DecisionKind.StoryCaptain, ready: true, drama: 6, cool: 70, maxYears: 40,

  begin(v) {
    const B = v.s.bat, age = v.year - v.R.rBorn[v.r]
    if (B === null || v.house < 0 || age < 18 || age > TOO_OLD || v.year - v.R.rAcc[v.r] < 2) return null
    const weak = v.R.rAbility[v.r] < WEAK
    if (age < OLD && !weak) return null
    const c = famed(v, FAME, RECENT)
    if (c < 0 || v.year - B.cBorn[c] > 54) return null
    const home = B.cHome[c]
    const ask = c % 3 === ASK.Home && (home < 0 || home === v.cap || v.s.abandoned[home] >= 0) ? ASK.Land : c % 3
    return {
      data: [c, B.cFemale[c], ask, home, age >= OLD ? 0 : 1, 10, 0, PUT.No, 0, -1, 0, 0, 0, v.year],
      card: { stage: 0, options: [
        { key: K.StoryRaise, orders: placate(v), effects: [['defer', 0.4]] },
        { key: K.StoryGuard, orders: levy(v), effects: [['ease', 0.8]] },
        { key: K.StoryBreak, orders: purge(v), effects: [['ease', 0.7]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1]
    answer(v, run)
    const lost = last.key === K.StoryBreak && last.failed === true
    if (v.r !== run.reign) {
      a[12] = v.R.rCause[run.reign]
      if (lost) return { end: OUT.Struck }
      if (fateOf(v, a[0]) === Fate.Rose) return { end: OUT.Rose }
      return { end: toppled(v, run) ? OUT.Toppled : a[7] !== PUT.No ? OUT.Outlived : fateOf(v, a[0]) === Fate.Serving ? OUT.Mourned : roadEnd(v, a) }
    }
    if (lost) return v.year > last.year + 2 ? { end: OUT.Struck } : null
    // put away: did the next war fetch the general out all the same?
    const fought = a[7] !== PUT.No && v.s.bat!.cBattles[a[0]] > a[8]
    if (fought) return { end: OUT.Fetched }
    const road = roadEnd(v, a)
    if (road > 0) return { end: a[7] === PUT.Held ? OUT.Forgotten : road }
    if (last.stage === 2) {
      if (last.key === K.StorySpare && !last.failed) return v.s.bat!.cBattles[a[0]] > a[8] || v.year >= last.year + BACK ? { end: OUT.Restored } : null
      return v.year >= last.year + BACK ? { end: OUT.Forgotten } : null
    }
    if (a[7] !== PUT.No) {
      const war = v.ps.pWars[v.p] > 0
      if (v.year < last.year + (war ? 2 : WAIT2)) return null
      a[11] = war ? 1 : 0
      return { card: { stage: 2, options: [
        { key: K.StorySpare, orders: placate(v), effects: [['defer', 0.5]] },
        { key: K.StoryGuard, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] } }
    }
    if (last.stage === 1) return v.year >= last.year + QUIET ? { end: OUT.Loyal } : null
    if (v.year < last.year + WAIT1) return null
    const t = a[9] = unwalled(v)
    return { card: { stage: 1, options: [
      { key: K.StoryProbe, orders: placate(v), effects: [['ease', 0.7]] },
      ...(t >= 0 ? [{ key: K.StoryExile, orders: [[OrderKind.Fortify, t, -1]], effects: [['ease', 0.8]] } as StoryOption] : []),
      { key: K.StoryBreak, orders: purge(v), effects: [['ease', 0.7]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.5]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const g = who(w, a), q = asked(w, a), x = g.x, me = w.name
    if (stage === 0) {
      const why = a[4] === 0 ? `${me} is ${w.age}, they wrote, and ${w.age < 54 ? 'has begun to be careful on the stairs' : 'will not see many more winters'}` : `${me} means well, they wrote, and that is the whole trouble`
      return {
        title: `The list: ${x}`,
        situation: `${w.pick(1, [
          `${x} came to the palace of ${w.capital} after dark, on foot, with ${g.his} collar up. ${cap1(g.he)} laid a folded paper in front of ${w.ruler}. Nine officers had been to ${g.his} tent and offered ${g.him} the crown of ${w.us}, and these were their names. ${cap1(why)}. ${cap1(g.he)} had told them to go to bed.`,
          `The soldiers of ${w.us} have a marching song about ${x}. It has eleven verses, and ${w.ruler} is in none of them. This spring there is a twelfth, in which ${x} is crowned. ${x} brought it to the palace ${g.self}, with the names of the nine officers who had sung it outside ${g.his} tent. ${cap1(why)}.`,
          `“They have written me a letter,” said ${x}, and read it out to ${w.ruler} from the first line to the last, in the voice ${g.he} uses for lists of stores. ${cap1(why)}. The army would sooner have ${x}. Nine officers had signed. ${x} put the page down on the table with the names showing.`,
        ])} The third name is the brother of ${g.odo}, who keeps the palace letters. At the door ${x} turned round and asked for one thing: ${q.want}.`,
        options: {
          [K.StoryRaise]: { label: `Thank ${x} before the whole army, and grant ${q.short}`, likely: `The treasury pays. Every soldier sees that ${x} asked and was given, and ${g.he} stands a little higher than before.`, came: (ok) => ok ? `the army was drawn up to hear it, ${x} studied the ground until it was over, and ${q.done}` : `${x} was thanked before the whole army, but the treasury could not pay for ${q.short}, and the army had heard it promised` },
          [K.StoryGuard]: { label: 'Keep the list, and hire a guard of your own', likely: `The towns pay for the men. ${x} will see new faces on the palace stairs, and will know what they are for.`, came: () => `new men stood on the palace stairs, and ${x} wished each of them good morning and asked their names` },
          [K.StoryBreak]: { label: `Arrest the nine, and ${x} with them`, likely: `No captain will rise for some years, and the army will be the weaker. If word gets out first, it is ${me} who will wake to soldiers at the door.`, came: (ok) => ok ? `${x} was taken at breakfast, and held out ${g.his} sword, hilt first, before anyone had asked for it` : `somebody warned the nine, and they did not wait to hear what ${x} thought of it` },
          [K.StoryWait]: { label: 'Burn the list and say nothing', likely: `Nine officers will sleep better. ${g.odo} will wonder what became of the paper, and ${x} will wonder what became of ${q.short}.`, came: () => `the paper went into the stove, and ${x} watched it burn, said good night, and did not mention ${q.short} again` },
        },
      }
    }
    if (stage === 1) return {
      title: `A letter in ${x}’s hand`,
      situation: `${w.pick(2, [
        `${g.odo} has brought ${me} a letter that never reached the border. It offers a foreign court the gates of ${w.capital}, and names a price. The hand is ${x}’s and so is the seal. It is dated from the month when ${x} had a broken wrist.`,
        `A letter has been found, ${g.odo} says, and is sorry to be the one to bring it. In it ${x} promises to stand aside when a foreign army comes. ${me} has read ${x}’s letters for years. They are four lines long, and misspelt. This one runs to three pages, and is beautifully put.`,
        `${g.odo} laid it on the table and stepped back. ${x} to a foreign prince: so much money, on such a night, for an open gate. The ink is very black. The letter is supposed to be a year old.`,
      ])} ${a[10] ? `It is ${num(w.year - a[13])} years since ${x} was thanked in front of the army, and there are people who have not forgiven ${g.him} for it.` : a[5] < 10 ? `${me} still has the list of nine. ${g.odo} has asked twice where it is kept.` : `${g.odo} did not mention that the third name on a certain list had been a brother’s. ${me} remembered it unprompted.`}`,
      options: {
        [K.StoryProbe]: { label: `Read it aloud with ${x} and ${g.odo} both in the room`, likely: `One of the two is lying, and the whole court will see which. ${g.odo} has friends who will want paying to forget it.`, came: (ok) => ok ? `${x} heard it to the end and asked ${g.odo} to write out the first line again, there, at the table, and ${g.odo} asked for a chair` : `${g.odo}’s friends wanted paying first, the treasury had nothing for them, and the letter was never read out` },
        [K.StoryExile]: { label: `Send ${x} to build the walls of ${w.town(a[9])}`, likely: `${w.town(a[9])} may get its walls. ${x} will be a long way from ${w.capital}, and from the men who sing about ${g.him}.`, came: () => `${x} asked only at which end of ${w.town(a[9])} to begin` },
        [K.StoryBreak]: { label: `Arrest ${x}`, likely: `No captain will rise for some years, and the army will be the weaker. If ${x}’s men hear of it first, they will not stop to read the letter.`, came: (ok) => ok ? `${x} read the letter through, said that ${g.he} wished ${g.he} could write like that, and went with the guard` : `${x}’s men heard of it first, and they did not stop to read the letter` },
        [K.StoryWait]: { label: 'Lock the letter in a drawer', likely: `Nothing is proved and nothing is settled. ${g.odo} knows that it was read, and that nothing was said.`, came: () => `the drawer was locked, and ${g.odo} fell into the habit of looking at it` },
      },
    }
    const held = a[7] === PUT.Held
    return {
      title: `The army without ${x}`,
      situation: held
        ? w.pick(3, [
          `${x} has a room with a window, two books, and a guard who once carried ${g.him} off a field. ${a[11] ? `${w.us} is at war again. Three captains came to ${me} on the same morning, separately, to ask for the same thing, and it was not more men.` : `Nothing has ever been proved. The guard has started asking how long it is to be, and not only on his own account.`}`,
          `${a[11] ? `The first report from the war is that the men are marching well and have stopped singing.` : `The army of ${w.us} drilled before ${me} this spring, and did everything correctly. Nobody sang.`} Under the window where ${x} is kept, somebody leaves bread every morning, and nobody at the gate has seen who.`,
        ])
        : w.pick(4, [
          `${x} has learned about mortar. The people of ${w.town(a[9])} say that ${g.he} is up before the masons. ${a[11] ? `Now ${w.us} is at war, and the captains sent to fight it write to ${x} for advice, and send ${me} the copies late.` : `Old soldiers have begun to move there, a few every year. They say it is for the air.`}`,
          `A mason came from ${w.town(a[9])} to be paid, and told the clerk that ${x} carries stones with everybody else. ${a[11] ? `The clerk told ${me} on the same day that the war needs a captain the men will follow, and then wished he had told ${w.him} the two things in the other order.` : `The clerk wrote it down. It has been read aloud in more than one barracks since.`}`,
        ]),
      options: {
        [K.StorySpare]: { label: `Give ${x} back the army`, likely: `It will take an apology and ${a[10] ? 'money' : q.short}, and neither comes cheap. The men will remember both halves of the story.`, came: (ok) => ok ? `${x} took back the sword, asked whether ${q.short} ${a[10] ? 'had been looked after' : 'could be seen to now'}, and was gone by noon` : `the pardon was written, but the treasury could not cover what went with it, and ${x} sent word that ${g.he} would wait` },
        [K.StoryGuard]: { label: 'Hire captains from abroad', likely: 'The towns pay for strangers who owe nothing to anybody’s song, and nothing to the realm either.', came: () => `the hired captains came with their own cooks and their own songs, and asked to be paid by the month` },
        [K.StoryWait]: { label: `Leave ${x} where ${g.he} is`, likely: `The captains will go back to their tents. ${x} will not ask again, having never asked.`, came: () => `no answer was sent, and in the camps they understood it` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, g = who(w, a), q = asked(w, a), x = g.x, me = w.name
    const probed = run.cards.some((c) => c.key === K.StoryProbe && !c.failed), drawer = run.cards.some((c) => c.stage === 1 && c.key === K.StoryWait)
    // what the ruler did, in one sentence
    const kept = a[10] ? `${cap1(q.short)} had been paid for by then.` : `Nobody had ever answered ${g.him} about ${q.short}.`
    const letter = probed ? `${g.odo} had left the court long before.` : drawer ? `The letter was still in its drawer.` : ''
    switch (out) {
      case OUT.Loyal: return `${x} never took the crown of ${w.us}, and after a while people stopped expecting it. ${probed ? `${g.odo} had left the court soon after the reading, and nobody else brought ${me} any letters.` : `${drawer ? `The letter stayed in its drawer, and ${x} never learned how near it had come.` : ''}`} ${kept} There is no song about it, because nothing happened.`.replace('  ', ' ')
      case OUT.Fell: return `${x} was killed in the field in the service of ${w.us}. The nine officers carried ${g.him} back. ${kept} ${probed || a[5] > 10 ? `${me} had believed ${g.him}, and could say so at the grave.` : `${me} had a speech written for the grave, and cut most of it.`}`
      case OUT.Retired: return `${x} grew too old for the saddle and gave the army back to ${w.us} in good order. ${a[2] === ASK.Home && a[10] ? `The trees at ${g.home} were taller than ${g.he} remembered.` : kept} ${letter} Of the nine who had offered ${g.him} the crown, four came to see ${g.him} off.`.replace('  ', ' ')
      case OUT.Beaten: return `${x} lost a battle at last, and the army of ${w.us} was given to somebody younger. ${a[5] > 10 ? `${me} received ${g.him} standing up.` : `At court they said it only showed what the song had been worth.`} ${kept}`
      case OUT.Taken: return `${x} was taken in battle, and no ransom brought ${g.him} home. The enemy is said to have offered ${g.him} a command, and to have been told about the nine officers.${letter ? ` ${letter}` : ''} ${kept}`
      case OUT.Rose: return `${x} is in arms against the throne of ${w.us}. ${a[5] > 10 ? `Those who had stood in the square when ${g.he} was thanked could not make sense of it.` : a[10] ? '' : `“I brought them a list once,” ${g.he} is supposed to have said, “and I asked for one thing.”`}`.trim()
      case OUT.Turned: return `${x} went over to the enemy, with the town ${g.he} held. ${g.odo} was heard to say that there had once been a letter. ${probed ? 'Nobody could now remember which of the two had been believed.' : `${me} had read it, and had done as ${w.he} thought best.`}`
      case OUT.Fetched: return `${run.cards[run.cards.length - 1].stage < 2 ? `The enemy did not wait for ${me} to make up ${w.his} mind about ${x}.` : run.cards[run.cards.length - 1].key === K.StoryGuard ? `The hired captains did not stay for the second battle.` : `${me} had given an answer about ${x}. The army of ${w.us} seems to have been told a different one.`} When the armies met, it was ${x} who led for ${w.us}, ${a[7] === PUT.Held ? 'let out by somebody who has never been named' : `with mortar still on ${g.his} boots`}. No pardon was written, before or after. ${x} did not bring it up.`
      case OUT.Restored: return `${x} had the army of ${w.us} again, and kept it. ${run.cards.some((c) => c.key === K.StoryBreak) ? `The room with the window was given to a clerk.` : `The masons of ${w.town(a[9])} sent ${g.him} a trowel.`} ${cap1(g.he)} never spoke of the years between, and ${me} noticed every time that ${g.he} did not.`
      case OUT.Forgotten: return `${x} was not sent for again. ${a[7] === PUT.Held ? `The bread under the window stopped one winter, or somebody stopped it.` : `The masons of ${w.town(a[9])} took their orders from ${g.him} and never heard ${g.him} give one twice.`} ${me} had wanted to be safe from a captain who had offered ${w.him} nothing but the names of ${w.his} enemies.`
      case OUT.Struck: return `The order to arrest ${x} got out before the guard did. The nine officers, who had once been told to go to bed, came to the palace instead, and ${me} was put off the throne of ${w.us} by the army ${w.he} had been warned about.`
      case OUT.Mourned: {
        const at = w.pick(5, [
          `${x} walked behind the coffin of ${w.ruler}. The whole army was drawn up outside ${w.capital}, and between the gate and the grave ${g.he} could have had the crown for the asking.`,
          `${w.ruler} is dead. That night the nine officers came to ${x}’s tent again, all together this time, and found ${g.him} polishing ${g.his} boots for the burial. ${cap1(g.he)} told them to go to bed.`,
          `When ${w.ruler} died there were some hours in which ${w.us} had no ruler, and had an army. ${x} spent them standing at the door of the room where the heir was, with ${g.his} back to it.`,
        ])
        const last = probed ? `${cap1(g.he)} was seen to weep, which surprised ${g.his} officers.` : drawer ? `The letter was still in its drawer, and the next ruler would find it there.` : a[10] ? `${cap1(q.short)} had been paid for, and people said that explained it. It did not.` : a[5] < 10 ? `The hired guard watched ${g.him} all day, and ${g.he} wished them good morning.` : `The list had been ashes for years, and only ${g.he} knew whose names were on it.`
        return `${at} ${last} ${a[10] ? '' : `Nobody had ever answered ${g.him} about ${q.short}.`}`.trim()
      }
      case OUT.Outlived: return `${w.ruler} died with ${x} still ${a[7] === PUT.Held ? 'under guard' : `carrying stones at ${w.town(a[9])}`}. ${x} asked whether ${g.he} might come to the burial. The question went from office to office, and the answer came after it was over.`
      case OUT.Toppled: return `When ${me} was put off the throne of ${w.us}, it was by ${w.his} own kin and not by ${x}. ${a[7] !== PUT.No ? `${cap1(w.he)} had been watching the wrong door.` : `${cap1(g.he)} had once walked across ${w.capital} at night to warn ${w.him} about the army. Nobody had come to warn ${w.him} about the family.`}`
      case OUT.Called: return `${x} was winning a war for ${w.us} when the order came to go home. ${cap1(g.he)} read it twice, handed over the maps, and went. The nine officers waited for ${g.him} to look back. ${kept}`
      case End.Swept: return run.cards[run.cards.length - 1]?.failed && run.cards[run.cards.length - 1].key === K.StoryBreak
        ? `The arrest of ${x} was the last order the house gave in ${w.us}. It reached the army before it reached the guard.`
        : `The house of ${me} lost the throne of ${w.us}. The first thing everyone in ${w.capital} asked was where ${x} had been standing.`
    }
    return `The list of nine was never spoken of again. ${x} and ${me} went on serving ${w.us}, each a little careful of the other, until it no longer mattered who had been offered what.`
  },

  epitaph(w, out, run) {
    const a = run.data, x = w.general(a[0])
    switch (out) {
      case OUT.Loyal: case OUT.Mourned: case OUT.Fell: case OUT.Retired: return a[10] ? `${cap1(w.he)} was served by ${x}, who could have had the crown, and ${w.he} knew what that was worth.` : run.cards.some((c) => c.key === K.StoryProbe && !c.failed) ? `${cap1(w.he)} was shown a letter that called ${x} a traitor, and had it read aloud.` : `${cap1(w.he)} was served by ${x}, who could have had the crown, and ${w.he} never thanked ${w.pronouns(a[1] === 1).him} for it.`
      case OUT.Restored: return `${cap1(w.he)} put ${x} away for a loyalty ${w.he} could not believe in, and had the grace to undo it.`
      case OUT.Outlived: case OUT.Forgotten: case OUT.Fetched: return `${cap1(w.he)} put ${x} away for bringing ${w.him} the truth.`
      case OUT.Struck: return `${cap1(w.he)} moved against ${x}, and the army moved first.`
      case OUT.Rose: return `In ${w.his} time ${x}, who had once brought ${w.him} the names of traitors, became one.`
    }
    return ''
  },

  primer: '**The loyal general.** The best captain in the army brings an old or weak ruler the names of the officers who offered the captain the crown, and asks for one thing. Granting it costs gold; arresting the captain keeps every general quiet for twelve years but weakens the army, and may fail and cost the crown. Some years later a letter turns up that says the captain is a traitor. Read the first card again before you answer it: who has a reason to write such a letter? A captain put away can be given back the army when the next war comes, for a price.',
  persona: 'Cautious burns the list and locks the letter away. Aggressive arrests. Greedy for Endure pays: the grant and the reading both make the throne safer for fifteen years, and the arrest is the one option that can lose it at once. Always-defer never thanks the captain, and the ending says so.',
}
