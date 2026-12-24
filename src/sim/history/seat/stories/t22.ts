// T22, the conqueror without a grown heir.
//
// Trigger   a ruler of AGE or more who took TOWNS towns or more, still held, and has no lawful child older than SMALL.
// The other person is the quartermaster who fed the wars, and who holds the granaries: loyal or not (data 2), as one line of the
// opening card shows to a reader who looks. Nobody says it aloud until the conqueror is dead.
// 0 After you, whose?        name the child / name the grown kin / share out the commands / "to the strongest"
// 1 what came of it (optional): by the course taken: the child's oath, the child passed over, two captains and a toll, the fever
// 2 The empty chair          the year after the conqueror's death: keep the quartermaster / pay the captains / take the keys
// Payoff    HOLD years after the death: the towns still held are counted. Or the child grows up first.
//
// data: 0 the child's birth year (0 none), 1 a girl, 2 the quartermaster is loyal, 3 towns won, 4 the kin's birth year (0 none),
// 5 the kin a woman, 6 the kin's kinship, 7 course (PATH), 8 cards read, 9 year of the death, 10 towns the realm held then,
// 11 the new ruler's birth year, 12 a woman, 13 the succession was contested, 14 towns held at the end, 15 the quartermaster a woman
import { DecisionKind, SeatOptionKey as K } from '../../../../contract.ts'
import { ADULT, Kin, asCrowned, cap1, contestedNow, designate, fresh, keyAt, kinWord, lastCard, lawful, levy, living, members, num, placate, purge, townsWon, years } from './blood.ts'
import { End, type CardWords, type OptionWords, type StoryDef, type StoryOption, type StoryRun, type StoryWords } from './types.ts'

const TOWNS = 3, AGE = 36, MID = 4, HOLD = 5, SMALL = 10
const PATH = { Silent: 0, Child: 1, Kin: 2, Shared: 3 } as const
const OUT = { Held: 1, Frayed: 2, Broken: 3, Grown: 4, GrownPassed: 5 } as const

function readAnswer(run: StoryRun): void {
  const a = run.data, c = fresh(run, 8)
  if (c === null || c.stage === 2) return
  if (c.key === K.StoryNameHeir) a[7] = PATH.Child
  else if (c.key === K.StoryEntrust) a[7] = PATH.Kin
  else if (c.key === K.StoryShare) a[7] = PATH.Shared
  else if (c.stage === 1 && c.key === K.StoryTake) a[7] = PATH.Silent
}

/** The people of the story, by name. */
function cast(w: StoryWords, a: readonly number[]) {
  const q = w.pronouns(a[15] === 1), Q = w.stranger(a[3] * 31 + 5, a[15] === 1)
  const c = w.pronouns(a[1] === 1), n = w.pronouns(a[12] === 1)
  return {
    Q, q, c, n,
    C: a[0] ? w.kin(a[0], a[1] === 1) : '', cAge: w.year - a[0],
    G: a[4] ? w.kin(a[4], a[5] === 1) : '', gWord: kinWord(a[6], a[5] === 1), g: w.pronouns(a[5] === 1),
    N: a[11] ? w.crowned(a[11], a[12] === 1) : '', nAge: w.year - a[11],
  }
}

export const story: StoryDef = {
  id: 22, key: 'conqueror', kind: DecisionKind.StoryKin, ready: true, drama: 6, cool: 70, maxYears: 45,

  begin(v) {
    const R = v.R, age = v.year - R.rBorn[v.r]
    if (v.house < 0 || age < AGE || age > 66 || v.year - R.rAcc[v.r] < 3) return null
    const all = members(v)
    if (all.some((m) => m.kin === Kin.Child && v.year - m.born > SMALL)) return null
    const won = townsWon(v, R.rAcc[v.r])
    if (won < TOWNS) return null
    const child = all.find((m) => m.kin === Kin.Child && lawful(v, m.slot))
    const kin = all.find((m) => m.kin !== Kin.Child && v.year - m.born >= ADULT + 2 && v.year - m.born <= 60 && lawful(v, m.slot))
    const h = (R.rBorn[v.r] * 7 + v.r * 13 + won) >>> 0
    const options: StoryOption[] = []
    if (child) options.push({ key: K.StoryNameHeir, orders: designate(v, child.born), effects: [['defer', 0.5]] })
    if (kin) options.push({ key: K.StoryEntrust, orders: designate(v, kin.born), effects: [['defer', 0.3]] })
    options.push({ key: K.StoryShare, orders: placate(v), effects: [['defer', 0.9]] }, { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] })
    return {
      data: [child?.born ?? 0, child?.female ?? 0, h % 5 < 3 ? 1 : 0, won, kin?.born ?? 0, kin?.female ?? 0, kin?.kin ?? 0, PATH.Silent, 0, 0, 0, 0, 0, 0, 0, h % 4 === 1 ? 1 : 0],
      card: { stage: 0, options },
    }
  },

  step(v, run) {
    const a = run.data, R = v.R
    readAnswer(run)
    if (v.r !== run.reign && a[9] === 0) {
      a[9] = v.year; a[10] = v.ps.pMembers[v.p]; a[11] = R.rBorn[v.r]; a[12] = R.rFemale[v.r]; a[13] = contestedNow(v) ? 1 : 0
    }
    if (a[9] > 0) {
      if (lastCard(run).stage < 2) return { card: { stage: 2, options: [
        { key: K.StoryWait, orders: [], effects: [['defer', a[2] ? 0.5 : 1.3]] },
        { key: K.StoryBuy, orders: placate(v) },
        { key: K.StoryBreak, orders: purge(v) },
      ] } }
      if (v.year < a[9] + HOLD) return null
      a[14] = v.ps.pMembers[v.p]
      const left = a[14] / Math.max(1, a[10])
      return { end: left >= 0.95 ? OUT.Held : left >= 0.7 ? OUT.Frayed : OUT.Broken }
    }
    const child = a[0] ? living(v, a[0], a[1]) : -1
    if (child >= 0 && v.year - a[0] >= ADULT) return { end: a[7] === PATH.Kin && living(v, a[4], a[5]) >= 0 ? OUT.GrownPassed : OUT.Grown }
    if (lastCard(run).stage > 0 || v.year < run.start + MID) return null
    // what came of it (once, if there is room)
    if (a[7] === PATH.Child && child >= 0) return { card: { stage: 1, optional: true, options: [
      { key: K.StoryRaise, orders: placate(v), effects: [['defer', a[2] ? 0.3 : 1]] },
      { key: K.StoryGuard, orders: levy(v) },
      { key: K.StoryWait, orders: [] },
    ] } }
    if (a[7] === PATH.Kin && child >= 0 && v.year - a[0] >= 6 && living(v, a[4], a[5]) >= 0) return { card: { stage: 1, optional: true, options: [
      { key: K.StoryNameHeir, orders: designate(v, a[0]) },
      { key: K.StoryBuy, orders: placate(v) },
      { key: K.StoryWait, orders: [] },
    ] } }
    if (a[7] === PATH.Shared) return { card: { stage: 1, optional: true, options: [
      { key: K.StoryTake, orders: [], effects: [['reclaim']] },
      { key: K.StoryBuy, orders: placate(v) },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
    ] } }
    if (a[7] === PATH.Silent) {
      const o: StoryOption[] = []
      if (child >= 0) o.push({ key: K.StoryNameHeir, orders: designate(v, a[0]) })
      if (a[4] && living(v, a[4], a[5]) >= 0 && lawful(v, living(v, a[4], a[5]))) o.push({ key: K.StoryEntrust, orders: designate(v, a[4]) })
      if (o.length === 0) return null
      return { card: { stage: 1, optional: true, options: [...o, { key: K.StoryWait, orders: [], effects: [['defer', 0.6]] }] } }
    }
    return null
  },

  card(w, stage, a): CardWords {
    const { Q, q, c, C, cAge, G, gWord, g, N, n, nAge } = cast(w, a), who = w.name, girl = a[1] === 1
    if (stage === 0) {
      const child = !C ? `${who} has no child to answer with.` : cAge < 1 ? `${C}, ${who}’s only answer, was born this year and was asleep.` : cAge < 5 ? `${C}, ${who}’s ${girl ? 'daughter' : 'son'}, is ${num(cAge)}, and was under the table with a wooden horse.` : `${C}, ${who}’s ${girl ? 'daughter' : 'son'}, is ${num(cAge)}, and stopped eating to hear the answer.`
      const sign = a[2]
        ? w.pick(7, [`${Q} looked sorry to have asked.`, `${Q} has asked for nothing in all that time but dry barns.`, `${cap1(q.he)} asked it quietly, so that the captains should not hear.`])
        : w.pick(7, [`${Q} already seemed to have an answer written down.`, `${Q} has two sets of books these days, and says that one is for the damp.`, `${cap1(q.he)} asked it loudly, so that the captains should hear.`])
      return {
        title: `After you, whose? ${w.ruler}, aged ${w.age}`,
        situation: w.pick(1, [
          `The map on the wall at ${w.capital} has had to be painted again: ${num(a[3])} towns more than when ${w.ruler} was crowned. ${Q}, who has fed the army through every one of those sieges, stood before it at supper and asked what nobody asks: “And after you, whose is it?” ${child} ${sign}`,
          `${w.ruler}, ${num(w.age)}, has taken ${num(a[3])} towns and can name the order they fell in. The captains drank to all ${num(a[3])}. Then ${Q}, the quartermaster, whose carts fed them there, asked who would be holding the cup in ten years. ${child} ${sign}`,
          `The list of the army’s granaries takes a clerk a whole morning to read aloud now: ${num(a[3])} of them stand in towns that were somebody else’s when ${w.ruler} was crowned. ${Q}, the quartermaster, sat it out to the end. “I can keep them full,” ${q.he} said. “For whom?” ${child} ${sign}`,
        ]),
        options: {
          [K.StoryNameHeir]: { label: `Have the captains swear to ${C}`, likely: `They will kneel to a child because you are standing behind ${c.him}, and each will want something for his knee. ${cAge < 8 ? 'It will be years before they need not.' : `In ${years(Math.max(1, ADULT - cAge))} ${c.he} could stand there alone.`}`, came: () => `the captains knelt to ${C} one after another, and ${cAge < 3 ? `${c.he} slept through it` : `${c.he} learned their names by the marks on their belts`}` },
          [K.StoryEntrust]: { label: `Name ${G}, a grown ${g.he === 'she' ? 'woman' : 'man'}`, likely: `Your ${gWord} can sit a horse and a council. ${C ? `${C} will be told when ${c.he} is older, by somebody.` : 'The captains know the face, and will begin to look at it instead of yours.'}`, came: () => `${G} was named before the army, which cheered${C ? `, and ${C} was taken to bed early` : ''}` },
          [K.StoryShare]: { label: 'Give each captain a province to hold', likely: `Every new town gets a master who knows how to keep it. ${cap1(num(Math.min(4, a[3])))} small kings are quiet as long as there is a large one.`, came: (ok) => ok ? `each captain rode off to a province with a sealed letter, and ${Q} drew up what each would need in grain` : `there was not the gold to set the captains up in their provinces, but they went, and sent the bill` },
          [K.StoryWait]: { label: 'Say: “The strongest”, and call for more wine', likely: 'Everyone laughs. It costs no gold. Each of the captains goes home thinking of himself.', came: () => `the table laughed, and ${Q} wrote the answer down` },
        },
      }
    }
    if (stage === 1) return this1(w, a)
    const course = a[7] === PATH.Child ? (a[11] === a[0] && a[12] === a[1] ? `${asCrowned(w, a[0], a[1] === 1).replace(/,$/, '')}, to whom the captains once swore,` : `The captains swore to ${C}, but it is ${N} who`) : a[7] === PATH.Kin ? (a[11] === a[4] && a[12] === a[5] ? `${asCrowned(w, a[4], a[5] === 1)} was named for this, and` : `${G} was named for this, but it is ${N} who`) : a[7] === PATH.Shared ? `The captains came in from their provinces with their own guards. ${N}` : `Nobody was ever named. ${N}`
    return {
      title: `The empty chair: ${who} is dead`,
      situation: w.pick(3, [
        `${course} sits in ${who}’s chair now, aged ${num(nAge)}, and the map is behind ${n.him}. ${a[13] ? `Not everyone in ${w.us} agrees that ${n.he} should.` : 'So far nobody has said that it is too big for one person.'} ${a[2]
          ? `${Q} came to the first council with every key of every granary on one ring, and put it on the table. “They were ${who}’s,” ${q.he} said. “I suppose they are yours.”`
          : `${Q} did not come to the first council. ${cap1(q.he)} wrote that the granary keys were safe, that the captains had all been fed, and that ${q.he} would be glad to hear what the new ruler had in mind.`}`,
        `${who} was buried in the first town ${w.he} ever took. ${course} walked behind, ${num(nAge)} years old. ${a[13] ? 'Some of the captains walked a good way off.' : 'The captains kept step.'} ${a[2]
          ? `${Q} had kept the march in bread and did not sit down until the last cart was in. Then ${q.he} asked ${N} for orders, and there were none.`
          : `At the graveside ${Q} spoke to each of the captains, a few words each, and to ${N} last.`}`,
      ]),
      options: {
        [K.StoryWait]: { label: `Leave the granaries to ${Q}`, likely: `${cap1(q.he)} knows what every town eats. Whoever holds the bread holds the captains, for you or not.`, came: () => a[2] ? `${Q} kept the granaries full and ${N}’s name on every sack` : `${Q} kept the granaries, and before long the captains wrote to ${q.him} first` },
        [K.StoryBuy]: { label: `Pay every captain what ${who} promised`, likely: 'It empties a purse that conquest was going to fill. A captain who has been paid has one reason fewer to come and ask.', came: (ok) => ok ? `the captains were paid in ${who}’s own coin, and went back to their towns to spend it` : 'the captains lined up to be paid, and the chest was empty before the third of them' },
        [K.StoryBreak]: { label: `Take the keys from ${Q}`, likely: `No servant should be able to starve an army. If ${q.he} means well, you lose the one who does; if not, ${q.he} has had time to think about this.`, came: (ok) => !ok ? `${Q} had fed the palace guard for years, and the guard remembered it` : a[2] ? `${Q} gave up the keys and went home on foot; the second ledger they had whispered of turned out to be a list of widows, with a loaf against each name` : `the keys were taken from ${Q} by night, and with them a ledger that set down, in neat columns, what each captain had been promised, and for when` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { Q, q, C, G, gWord, N, c } = cast(w, a), who = w.name
    const first = a[7] === PATH.Child ? `the oath to ${C}` : a[7] === PATH.Kin ? `the naming of ${G}` : a[7] === PATH.Shared ? 'the sharing-out of the provinces' : `the laugh at the question`
    if (out === OUT.Grown) return a[7] === PATH.Child
      ? `${C} turned sixteen with ${who} still alive to see it, and the captains swore a second time, without being asked. ${Q} said that ${q.he} could stop counting.`
      : `${C} came of age while ${who} still lived, and the question ${Q} had asked at supper answered itself: ${c.he} stood up when the captains came in, and they stopped talking.`
    if (out === OUT.GrownPassed) return `${C} came of age. ${G}, ${who}’s ${gWord}, was still the one named, and at the feast ${C} rose and drank to it. ${Q}, who had known ${c.him} from the cradle, thought ${c.he} did it very well.`
    if (out === End.Swept) {
      const l = lastCard(run)
      if (l.key === K.StoryBreak && l.failed) return `${Q} did not give up the keys. The gates of ${w.capital} were opened from the inside, and what ${who} had taken in a lifetime changed hands in a night, granaries first.`
      return a[9] > 0
        ? `${who} took ${num(a[3])} towns and left them to ${N}, who could not keep the chair they were ruled from. Another house has the map now, and is having it repainted.`
        : `${who} never had to say who came after. Another house took the throne of ${w.us}, the towns and the question with it.`
    }
    if (out === End.Faded) return `${Q} never asked again whose it would be after ${who}. The towns paid, the carts ran, and the question grew old with the people who had heard it.`
    const lost = a[10] - a[14], key = keyAt(run, 2), broke = key === K.StoryBreak
    const ledger = broke
      ? (a[2] ? `${Q}, who had only ever wanted dry barns, was not there to see it.` : `${Q}’s ledger was read once by ${N} and then burned, with the promises in it.`)
      : a[2] ? `${Q} died in harness soon after, and left ${N} the ring of keys and a note on mice.` : `${Q} is a rich ${a[15] ? 'woman' : 'man'}, and dines with captains.`
    if (out === OUT.Held) return `${years(HOLD).replace(/^./, (x) => x.toUpperCase())} after ${who}’s death ${lost > 0 ? `${w.us} still holds all but ${num(lost)} of the towns that ${who} left it` : `${w.us} still holds every town that ${who} left it`}. People date it from ${first}. ${ledger}`
    if (out === OUT.Frayed) return `The edges went first: ${num(lost)} of ${who}’s towns ${lost === 1 ? 'was' : 'were'} lost in the ${num(HOLD)} years after the burial, and the painter was sent for again. ${N} kept the rest. ${ledger}`
    return `${who} took a reign to build it, and it came apart in ${num(HOLD)} years: of ${num(a[10])} towns ${N} has ${num(a[14])}. The captains, asked later, all remembered ${first}, and each of them had understood it differently. ${ledger}`
  },

  epitaph(w, out, run) {
    const a = run.data, { C, G } = cast(w, a)
    switch (out) {
      case OUT.Grown: return `${cap1(w.he)} took ${num(a[3])} towns, and lived to see ${C} old enough to hold them.`
      case OUT.GrownPassed: return `${cap1(w.he)} left ${num(a[3])} conquered towns to ${G}, and an explanation to ${C}.`
      case OUT.Held: return `What ${w.he} conquered outlived ${w.him}.`
      case OUT.Frayed: case OUT.Broken: return `${cap1(w.he)} took ${num(a[3])} towns, and was asked in good time who should have them.`
    }
    return ''
  },

  primer: '**The conqueror without a grown heir.** A ruler of middle age has won town after town and has only a small child, or none. The quartermaster who fed the wars asks who comes after. Have the captains swear to the child, name a grown relative, share out the provinces, or laugh it off: each comes back once while the ruler lives, and again when they die. Watch the quartermaster: a line of the first card shows whether they can be trusted with the granaries, and after the death you must decide. Five years on, the towns still held are counted. If the child grows up first, the danger is past.',
  persona: 'Cautious shares out the provinces, or waits, and pays the captains after the death. Aggressive names nobody and later takes the keys. Greedy for Endure has the captains swear to the child and pays them. Read the quartermaster’s line: taking the keys from a loyal one gains nothing.',
}

/** The second act, by the course taken. */
function this1(w: StoryWords, a: readonly number[]): CardWords {
  const { Q, q, c, C, cAge, G, g, gWord } = cast(w, a), who = w.name
  const wait = (label: string, likely: string, came: string): OptionWords => ({ label, likely, came: () => came })
  if (a[7] === PATH.Child) return {
    title: `The oath to ${C}`,
    situation: w.pick(2, [
      `${C} is ${num(cAge)} now. ${Q} has written to say that the captains swore to a face, and should be shown it: the child ought to spend a winter in camp with the carts, where the bread is. ${who} has read the letter twice. ${a[2] ? `Pinned to it is a small pair of boots, already broken in.` : `It does not say when ${C} would be sent back.`}`,
      `One of the captains sent ${C}, aged ${num(cAge)}, a real sword for a present. Another sent a letter addressed to ${who} and forgot to mention the child at all. ${Q} offers to bring ${c.him} up among the soldiers, so that nobody forgets. ${a[2] ? `“${cap1(c.he)} can count sacks with me,” ${q.he} says. “It is how I learned who was hungry.”` : `“${cap1(c.he)} would be quite safe,” ${q.he} says, which nobody had asked.`}`,
    ]),
    options: {
      [K.StoryRaise]: { label: `Let ${Q} bring ${C} up with the army`, likely: `The soldiers will know ${c.him}. So will ${Q}, better than you do.`, came: (ok) => ok ? `${C} went off on the front seat of a bread cart, waving` : `there was no money for the household ${C} would need in camp, so ${c.he} went with one trunk` },
      [K.StoryGuard]: { label: `Keep ${C} at ${w.capital}, behind a guard of ${c.his} own`, likely: 'Nobody can lay hands on a child who never leaves the palace. Nobody will have met one, either. The towns pay for the guard.', came: () => `${C} got a guard of forty and a high window, and learned the names of the captains from a list` },
      [K.StoryWait]: wait('Thank them, and change nothing', 'An oath is an oath. It is as good as the memory of those who swore it.', `the captains were thanked, and fewer of them wrote the next year`),
    },
  }
  if (a[7] === PATH.Kin) return {
    title: `The child who was passed over: ${C}`,
    situation: w.pick(2, [
      `${C} is ${num(cAge)}, and has found the page of the chronicle where ${G} is named. ${cap1(c.he)} brought the book to ${who} at breakfast, with a finger in the place, and asked if it was because ${c.he} was small. ${G} was at the table. ${cap1(g.he)} went on buttering ${g.his} bread.`,
      `${G} has begun to sit in ${who}’s chair when ${who} is late. ${C}, aged ${num(cAge)}, told a tutor so, and the tutor told ${Q}, who told ${who}, adding that ${c.he} had not cried about it, only wanted it known.`,
    ]),
    options: {
      [K.StoryNameHeir]: { label: `Strike out ${G} and name ${C}`, likely: `${C} is ${num(cAge)}: it buys ${years(Math.max(1, ADULT - cAge))} of worry. ${G} has done nothing wrong, and will not forget it.`, came: () => `the page was cut out and another sewn in, and ${G}, ${who}’s ${gWord}, congratulated the child in front of everyone` },
      [K.StoryBuy]: { label: `Have ${G} swear to be followed by ${C}`, likely: `Lands for ${G}, a promise for ${C}. It is an honest bargain, and only one side of it can be paid now.`, came: (ok) => ok ? `${G} took the lands and gave the oath with a hand on ${C}’s head` : `${G} gave the oath and was told that the lands would have to wait; ${g.he} said that ${g.he} was used to waiting` },
      [K.StoryWait]: wait(`Tell ${C} the truth: yes, because ${c.he} was small`, `${cap1(c.he)} asked a question and deserves an answer. ${cap1(c.he)} will be small for only a few years more.`, `${C} thanked ${who} for telling ${c.him}, and put the book back on its shelf`),
    },
  }
  if (a[7] === PATH.Shared) return {
    title: 'Two captains and one bridge',
    situation: w.pick(2, [
      `The toll of the great bridge came to ${w.capital} twice this year: once from the captain who holds the north bank, once from the one who holds the south. Each sent the whole of it, and a note saying that the other had no business there. ${Q} weighed both and reports that they are honest. ${cap1(q.he)} also reports that both captains have sent for more grain than their men can eat.`,
      `${Q} came back from the provinces with ${q.his} boots worn through. In one, the captain’s face is on the inn signs. In the next, they ring a bell when the captain rides out. “They keep good order,” ${q.he} says. “I would only ask whose.”`,
    ]),
    options: {
      [K.StoryTake]: { label: 'Take the provinces back, all of them', likely: `One realm again, and everyone who has had a province will remember having it. For ten years the throne is less safe.`, came: () => `the captains were called in and left their provinces at the door with their swords; not one of them stayed to supper` },
      [K.StoryBuy]: { label: 'Pay both, and build a second bridge', likely: 'It costs more than the toll will ever bring in. They have no quarrel left, for now.', came: (ok) => ok ? 'the second bridge was finished, and each captain put his own name on one' : 'the second bridge got as far as its first pier before the money gave out, and the captains pulled the stones for their own walls' },
      [K.StoryWait]: wait('Take both tolls', 'You have been paid twice. It is only a bridge.', `both tolls were banked, and the next year’s notes were ruder`),
    },
  }
  return {
    title: `A fever at ${w.capital}`,
    situation: w.pick(2, [
      `${w.ruler} was in bed nine days this spring, and on the eighth the captains came and stood round it. One of them asked again, more gently than ${Q} had, whose it would all be. The fever broke that night. ${who} is up, thinner, and remembers exactly who stood nearest the door.`,
      `${who}’s horse came home without ${w.him} in the autumn. ${cap1(w.he)} walked in at dusk with a bad ankle, and found the captains in the hall in their boots, each with his own men, and ${Q} going from one to the next with a lantern. Nobody had an explanation. ${who} did not ask for one.`,
    ]),
    options: {
      [K.StoryNameHeir]: { label: `Name ${C} now, while they are all here`, likely: `${cap1(c.he)} is ${num(cAge)}. The captains saw this week what happens when nobody is named, and so did you.`, came: () => `${C} was fetched, and named, and allowed to hold the lantern` },
      [K.StoryEntrust]: { label: `Name ${G}, who sat by the door and kept it`, likely: `Your ${gWord} is grown, and here.${C ? ` ${C} loses a crown ${c.he} did not know ${c.he} had.` : ''}`, came: () => `${G} was named, and the captains went home, each by a different road` },
      [K.StoryWait]: wait('Say that you feel perfectly well', 'It is true. They have now all counted how many men the others brought.', `nothing more was said of it, but ${who} had the locks on the hall changed, and the captains noticed`),
    },
  }
}
