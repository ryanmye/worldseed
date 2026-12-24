// T15, the captive ruler.
//
// Trigger   a child on the throne (TALKS to CHILD years old) and a captain of some name in service, who moves into the palace to keep the
//           child safe. It takes T4's accessions when it can (the greater drama) and may also begin later in a childhood.
// 0 The gate key             give the captain the seal too / pay the old guard to stay / thank the captain and leave it
// 1 Bread                    from TWELVE: a kitchen maid offers to carry a letter out: write it / tell the captain, and ask for a day at
//           the market / say nothing. Somebody pays for each of them.
// 2 The paper                at sixteen: walk out of the front gate / arrest the captain / lands for the keys / sign
// Payoff    HOLD years after the gate opened, or did not; the child's death or the captain's; the ending is about the market.
//
// data: 0 the captain (History.commanders row), 1 a woman, 2 the year the ruler is sixteen, 3 the town the cart goes to (-1),
// 4 cards whose answer was read, 5 the old guard stayed, 6 the letter (NOTE), 7 the way out (WAY), 8 begun at the accession,
// 9 battles fought at the arrest, 10 the maid's name (salt), 11 the captain's fate at the end (CommanderFate)
import { CommanderFate as Fate, DecisionKind, EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { cap1, famed, fateOf, num, secondTown, toppled } from './court.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const FAME = 0.3, LATELY = 25, TALKS = 3, CHILD = 13, TWELVE = 12, HOLD = 4, KEPT = 7
const NOTE = { None: 0, Sent: 1, Told: 2, Silent: 3 } as const
const WAY = { None: 0, Walked: 1, Arrested: 2, Bought: 3, Signed: 4, Unpaid: 5 } as const
export const OUT = {
  Walked: 1, Arrested: 2, Bought: 3, Signed: 4, Unpaid: 5, ChildDied: 6, KeysFound: 7, Struck: 8, Toppled: 9, Rose: 10, DiedKept: 11, Fetched: 12,
} as const

const placate = (v: StoryView): StoryOption['orders'] => [[OrderKind.Placate, v.p, -1]]
const levy = (v: StoryView): StoryOption['orders'] => [[OrderKind.Levy, v.p, -1]]

function answer(v: StoryView, run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[4] >= n) return
  a[4] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (stage === 0) a[5] = key === K.StoryGuard ? 1 : 0
  else if (stage === 1) a[6] = key === K.StoryProbe ? NOTE.Sent : key === K.StoryBuy ? NOTE.Told : NOTE.Silent
  else { a[7] = key === K.StoryTake ? WAY.Walked : key === K.StoryBreak ? WAY.Arrested : key === K.StoryBuy ? (failed ? WAY.Unpaid : WAY.Bought) : WAY.Signed; a[9] = v.s.bat!.cBattles[a[0]] }
}

function who(w: StoryWords, a: readonly number[]) {
  const f = a[1] === 1
  return { x: w.general(a[0]), ...w.pronouns(f), nela: w.stranger(a[10], true), town: a[3] >= 0 ? w.town(a[3]) : 'the next town' }
}

export const story: StoryDef = {
  id: 15, key: 'captive', kind: DecisionKind.StoryCourt, ready: true, drama: 9, cool: 60, maxYears: 40,

  begin(v) {
    const B = v.s.bat, age = v.year - v.R.rBorn[v.r]
    if (B === null || v.house < 0 || age < TALKS || age > CHILD) return null
    if (v.st.stories?.runs.some((x) => x.id === 4 && x.end < 0 && x.reign === v.r)) return null // (a regent already holds this seal)
    const c = famed(v, FAME, LATELY)
    if (c < 0 || v.year - B.cBorn[c] > 57) return null
    let crowned = 0
    for (let e = v.from; e < v.s.events.length; e++) { const x = v.s.events[e]; if (x.type === EventType.Regency && x.value === v.r) crowned = 1 }
    return {
      data: [c, B.cFemale[c], v.R.rBorn[v.r] + 16, secondTown(v), 0, 0, NOTE.None, WAY.None, crowned, 0, c * 5 + 2, 0],
      card: { stage: 0, ...(crowned ? { replaces: [DecisionKind.Crisis] } : {}), options: [
        { key: K.StoryEntrust, orders: placate(v), effects: [['defer', 1.5]] },
        { key: K.StoryGuard, orders: levy(v), effects: [['defer', 0.4]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1], fate = fateOf(v, a[0]), age = v.year - v.R.rBorn[run.reign]
    answer(v, run)
    const lost = last.key === K.StoryBreak && last.failed === true
    a[11] = fate
    if (v.r !== run.reign) {
      if (lost) return { end: OUT.Struck }
      if (fate === Fate.Rose && a[7] !== WAY.Arrested) return { end: OUT.Rose }
      if (toppled(v, run)) return { end: OUT.Toppled }
      return { end: a[7] === WAY.None ? OUT.ChildDied : a[7] === WAY.Signed || a[7] === WAY.Unpaid ? OUT.DiedKept : a[7] }
    }
    if (lost) return v.year > last.year + 2 ? { end: OUT.Struck } : null
    if (a[7] === WAY.Arrested && v.s.bat!.cBattles[a[0]] > a[9]) return { end: OUT.Fetched }
    if (a[7] >= WAY.Walked && a[7] <= WAY.Bought) return fate === Fate.Rose ? { end: OUT.Rose } : v.year >= last.year + HOLD ? { end: a[7] } : null
    if (fate === Fate.Rose || fate === Fate.Turned) return { end: OUT.Rose }
    if (fate !== Fate.Serving) return { end: OUT.KeysFound }
    if (a[7] !== WAY.None) return v.year >= last.year + KEPT ? { end: a[7] } : null
    if (last.stage === 0 && age >= TWELVE && age <= 14 && v.year >= last.year + 3) return { card: { stage: 1, options: [
      { key: K.StoryProbe, orders: levy(v) },
      { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.5]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
    ] } }
    if (v.year < a[2]) return null
    return { card: { stage: 2, options: [
      { key: K.StoryTake, orders: [], effects: [['reclaim']] },
      { key: K.StoryBreak, orders: [[OrderKind.Purge, v.p, -1]], effects: [['ease', 0]] },
      { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.3]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 1.6]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const g = who(w, a), x = g.x, me = w.name, years = 16 - w.age
    if (stage === 0) return {
      title: `The gate key: ${w.ruler}, aged ${w.age}`,
      situation: `${a[8] ? w.pick(1, [
        `${x} rode into ${w.capital} on the morning of the crowning with four hundred soldiers, to keep ${w.ruler} safe. ${me}, who is ${num(w.age)}, asked when the soldiers were going home. ${x} got down on one knee to answer, which none of the lords had thought of. “When it is safe,” ${g.he} said.`,
        `At the crowning of ${w.ruler} half the hall looked at the ruler, who is ${num(w.age)}, and the other half looked at ${x}, who stood behind the throne in ${g.his} travelling coat. There are ${g.his} soldiers in the courtyard now, and in the kitchens, and one on the roof whom ${me} waves to.`,
      ]) : `${x} has brought ${g.his} soldiers home from the border and into the palace of ${w.capital}, to keep ${w.ruler} safe. ${me} is ${num(w.age)}, and went down to the courtyard to count them. ${x} lifted ${w.him} up so that ${w.he} could see the back rows.`} That evening a new lock was put on the palace gate. The key turns from the outside. ${x} buried two brothers after a quarrel over a throne, and has told the council that there will not be another while ${g.he} is alive. ${me} wants to know whether ${w.he} can still go to the market on feast days.`,
      options: {
        [K.StoryEntrust]: { label: `Give ${x} the seal along with the key`, likely: `The lords are paid to agree. Nobody will fight over the throne while ${x} is standing in front of it, and in ${years > 5 ? `${num(years)} years` : 'a few years'} nobody will remember what is behind ${g.him}.`, came: (ok) => ok ? `${x} sealed the first letter with great care, blew on the wax, and let ${me} feel that it was warm` : `the presents promised to the lords never came, and ${x} wrote down the names of those who complained` },
        [K.StoryGuard]: { label: `Pay the old palace guard to stay at ${me}’s door`, likely: `The towns pay for it, and two sets of orders will be given in one palace. ${x} keeps the gate, but the last door will be opened from ${me}’s side.`, came: () => `there were two sorts of soldier in the corridor after that, and ${me} learned the names of both` },
        [K.StoryWait]: { label: `Thank ${x}, and leave the soldiers where they are`, likely: `It is quiet, and it is safe. ${x} means every word of it.`, came: () => `the soldiers stayed, and by winter nobody thought of them as ${x}’s` },
      },
    }
    if (stage === 1) return {
      title: `Bread: ${me} and ${g.nela}`,
      situation: w.pick(2, [
        `${g.nela}, who brings the bread, took a long time this morning to set it down. She said, to the loaf, that her brother drives a cart to ${g.town}, that they had been fond of the old ruler there, and that a letter does not weigh much. ${me} is ${num(w.age)}. ${cap1(w.he)} has not been to the market since the soldiers came. ${x} has eaten supper with ${w.him} every evening, and has never once been unkind.`,
        `There was a note in the bread. ${g.nela} from the kitchen cannot write, so somebody else must know of it too. It says that there are people in ${g.town} who ask after ${me}, and would like to have it in ${w.his} own hand that ${w.he} is well. ${me} is ${num(w.age)}, and is well. ${x} is teaching ${w.him} to ride, round and round the courtyard.`,
      ]),
      options: {
        [K.StoryProbe]: { label: 'Write the letter', likely: `If it arrives, there will be people in ${g.town} who are ready, and money gathered for them. If it is found, it is ${g.nela} who will be asked about it.`, came: () => `the letter went out under the loaves, and a month later there was an answer in the bread, one word long: “When?”` },
        [K.StoryBuy]: { label: `Tell ${x}, and ask for a day at the market in return`, likely: `${x} will know that ${me} can be trusted, and will loosen ${g.his} hand a little. ${g.nela} will not bring the bread again.`, came: (ok) => ok ? `${me} went to the market with twelve soldiers and saw the puppets, and next morning somebody else brought the bread` : `${x} thanked ${me} gravely, and said that there was no money for the market this year, and next morning somebody else brought the bread` },
        [K.StoryWait]: { label: 'Say nothing, and eat the bread', likely: `Nobody is hurt by it. ${g.nela} will not ask twice, and ${x} will never know that ${g.he} was asked about.`, came: () => `${g.nela} picked up the tray, and did not mention her brother again` },
      },
    }
    const note = a[6] === NOTE.Sent ? `There are carts from ${g.town} in the market today, more of them than there is any trade for.` : a[6] === NOTE.Told ? `Nobody has brought ${me} a message of any kind since ${g.nela} went.` : a[6] === NOTE.Silent ? `${g.nela} is by the door with the tray, and has not put it down.` : `Outside it is a feast day, and the market can be heard from here.`
    return {
      title: `The paper: ${w.ruler}, aged ${w.age}`,
      situation: `${me} is sixteen, and ${x} has put a paper in front of ${w.him}. It says that ${w.ruler}, being of age, asks ${x} of ${w.his} own free will to go on keeping the palace, the army and the seal, for as long as there is danger. It does not say who decides that. ${w.pick(3, [
        `“I have kept you alive since you were small,” said ${x}, who looks tired. “Do you know how few people can say that of a ruler?”`,
        `${x} has mended the pen with ${g.his} own knife, and turned the inkwell so that it is easier to reach.`,
      ])} ${note}`,
      options: {
        [K.StoryTake]: { label: 'Get up, and walk out of the front gate', likely: `${a[6] === NOTE.Sent ? `The people with the carts will see ${w.him} come.` : `Four hundred soldiers will have to decide, all at once, which of the two they are guarding.`} ${me} rules from that minute. For ten years the throne will be less safe than ${x} kept it.`, came: () => `${me} walked down the stairs and across the courtyard with the pen still in ${w.his} hand, and the man at the gate looked at ${x}, and looked at ${me}, and turned the key` },
        [K.StoryBreak]: { label: `Have ${x} arrested at the table`, likely: `${a[5] ? `There are two sorts of soldier in the corridor, and one of them has been ${me}’s since the beginning.` : `The soldiers in the corridor are all ${x}’s.`} If they will not do it, ${me} will not be asked to sign anything again.`, came: (ok) => ok ? `the door opened, and ${x} looked at who had come in, and put the cap back on the inkwell` : `the door opened, and the soldiers waited for ${x} to tell them what ${me} had meant` },
        [K.StoryBuy]: { label: `Write a different paper: lands and thanks for ${x}, and the key for ${me}`, likely: `It is dear, but ${x} may take it for what it is. Some of ${g.his} people will stay on in the palace.`, came: (ok) => ok ? `${x} read the new paper twice, said that the spelling was good, and took the key from round ${g.his} neck` : `${x} read the new paper, and asked kindly what the lands were to be bought with` },
        [K.StoryWait]: { label: 'Sign it', likely: `Everything will stay as it is. ${me} has never been in any danger, after all.`, came: () => `${me} signed, and ${x} sanded the page, and they had supper` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, g = who(w, a), x = g.x, me = w.name
    const maid = a[6] === NOTE.Told ? `${cap1(w.he)} had people look for ${g.nela}, and they came back without her.` : a[6] === NOTE.None ? '' : `${g.nela} was with ${w.him}, and carried nothing.`
    switch (out) {
      case OUT.Walked: return `The first thing ${me} did as ruler of ${w.us} was to go to the market. ${a[6] === NOTE.Sent ? `The carts from ${g.town} went home empty, having sold nothing and got what they came for.` : `The stallholders did not know who ${w.he} was until somebody told them.`} ${maid} ${x} had the lock on the palace gate turned round before ${g.he} left, and handed in the key. It has held.`.replace('  ', ' ')
      case OUT.Arrested: return `${x} is kept in the room ${me} used to have, because it was the only one in the palace with a lock on the outside. ${me} ${a[5] ? 'was let out by the old guard, whose names ' + w.he + ' had learned as a child' : 'had not expected the soldiers to obey, and has wondered since why they did'}. On feast days the market can be heard from there.`
      case OUT.Bought: return `${x} lives on ${g.his} own land now, and sends ${me} advice, which is good. The gate of the palace at ${w.capital} opens from the inside. ${maid || `${me} has been to the market so often that nobody there looks up.`}`
      case OUT.Signed: return `${w.us} is safe, and ${x} rules it. ${me} rides round the courtyard every morning. ${a[6] === NOTE.Sent ? `In ${g.town} they waited for some time for an answer to “When?”` : a[6] === NOTE.Told ? `${cap1(w.he)} is allowed to the market once a year, for having once been honest.` : `The gate is not even locked any longer. Nobody has told ${w.him}.`}`
      case OUT.Unpaid: return `The paper was never signed, and it made no difference. ${me} could not pay for the key, and ${x} would not take less, and ${w.us} went on being ruled from the captain’s end of the supper table.`
      case OUT.ChildDied: return `${me} died at ${num(w.age)}, in the best-guarded palace there was. ${x} had had every dish tasted and every stair watched, and there was nobody to be angry with. ${a[6] === NOTE.Sent ? `A cart from ${g.town} had come as far as the gate.` : `${cap1(g.he)} had the gate opened, so that the people from the market could come in and see.`}`
      case OUT.KeysFound: return `${a[11] === Fate.Slain ? `${x} was killed in battle` : a[11] === Fate.Taken ? `${x} was taken in battle` : a[11] === Fate.Retired ? `${x} grew too old to stand in front of a throne` : `${x} lost a battle, and the army with it`}, and the soldiers in the palace of ${w.capital} waited for orders. None came. ${w.age < 16 ? `It was ${me}, aged ${num(w.age)}, who asked who had the key now. They looked at one another, and gave it to ${w.him}.` : `${me} found the key on its nail, where it must have hung for some time, and went out.`} ${maid}`.trim()
      case OUT.Struck: return `${x} had not wanted the throne of ${w.us}. ${cap1(g.he)} said so when the soldiers put ${me} off it, and may have meant it. ${me} had tried to arrest the only person who had sworn to keep ${w.him} safe, and there were four hundred witnesses.`
      case OUT.Toppled: return `Every door in the palace was guarded against strangers, and it was ${me}’s own kin who took the throne of ${w.us}. ${x} had asked the wrong people for their names at the gate.`
      case OUT.Rose: return a[11] === Fate.Turned ? `${x} went over to the enemy with a town of ${w.us} for a present. The palace gate stood open for a day before anyone noticed that nobody was guarding it.` : `${x} has taken up arms, for the good of ${w.us}, as ${g.he} says and probably believes. The soldiers left the palace in the night to join ${g.him}, and the key was still in the gate, on the outside.`
      case OUT.DiedKept: return `${me} died in the palace, having been safe there almost all ${w.his} life. ${x} carried ${w.him} out through the front gate, and there were people in the market who had never seen ${w.him} before.`
      case OUT.Fetched: return `${me} had not had the key a year or two before ${w.us} had need of a captain. ${x} was let out to lead the army. ${cap1(g.he)} sent ${me} a note from the camp to say that the gate should be kept locked, and which way.`
      case End.Swept: return run.cards[run.cards.length - 1]?.failed && run.cards[run.cards.length - 1].key === K.StoryBreak ? `The soldiers in the corridor put ${me} off the throne of ${w.us}, and the house with ${w.him}. ${x} had only to nod. The paper lay on the table, unsigned, for some days.` : `The house of ${me} has lost the throne of ${w.us}. ${x} had held the gate against everybody ${g.he} could think of.`
    }
    return `${me} grew up, and ${x} grew old, and one day the gate of the palace was simply left open. Neither of them ever said when it had stopped being a prison.`
  },

  epitaph(w, out, run) {
    const x = w.general(run.data[0])
    switch (out) {
      case OUT.Walked: return `Kept in ${w.his} own palace as a child, ${w.he} walked out of it at sixteen.`
      case OUT.Arrested: case OUT.Fetched: return `Kept in ${w.his} own palace as a child, ${w.he} locked up ${x}, who had kept ${w.him} there.`
      case OUT.Bought: return `Kept in ${w.his} own palace as a child, ${w.he} bought the key.`
      case OUT.Signed: case OUT.Unpaid: case OUT.DiedKept: return `${cap1(w.he)} was kept safe by ${x} all ${w.his} life.`
      case OUT.KeysFound: return `Kept in ${w.his} own palace as a child, ${w.he} was handed the key when nobody else came for it.`
      case OUT.ChildDied: return `${cap1(w.he)} was a child in a locked palace, and died in it.`
      case OUT.Struck: return `${cap1(w.he)} tried to arrest ${x}, who kept ${w.him} safe, and was safe no longer.`
    }
    return ''
  },

  primer: '**The captive ruler.** A child is on the throne and a famed captain moves soldiers into the palace, for the child’s safety. How much you hand over at the start decides how much Authority there is to win back at sixteen, and keeping the old guard at the door costs the towns a levy. In between, somebody from the kitchen offers to carry a letter: writing it raises friends and money outside, telling the captain earns trust at that person’s cost, and silence costs a little Authority. At sixteen you can walk out (all Authority back, the throne less safe for ten years), arrest the captain (which may fail and cost the crown), buy the key, or sign.',
  persona: 'Cautious buys the key. Aggressive keeps the old guard and walks out or arrests. Greedy for Endure keeps the guard and buys. Always-defer signs, and rides round the courtyard for life.',
}
