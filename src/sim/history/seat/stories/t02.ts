// T2, the kingmaker who outgrows the king.
//
// Trigger   a throne won in dispute (usurped, claimed, or a contested succession) with a famed captain serving then and now; LATER
//           years into the reign the captain, whose telling of the crowning grows at every feast, sends in the account.
// 0 The account              the right-hand chair / a betrothal and a settled heir / pay it from the towns / laugh it off
// 1 Someone at the captain's table   AFTER years on: a grown kinsman of the ruler dines there (or, with none, the captain has tried the
//           throne for size): arrest / name the kinsman heir / outbid / let them dine
// Payoff    the captain chooses again (a kinsman takes the throne), rises, is broken, dies or grows old in service, or sees the ruler buried;
//           the ending is how the story of the crowning is told at last.
//
// data: 0 the captain (History.commanders row), 1 a woman, 2 the kinsman's birth year (0 none), 3 a woman, 4 the heir betrothed
// (birth year, 0 none), 5 a woman, 6 cards whose answer was read, 7 the first answer (HOW), 8 the second (HOW), 9 battles fought at the
// arrest, 10 the new ruler is the kinsman, 11 the kinsman is the law's own heir
import { CommanderFate as Fate, AccessionHow, DecisionKind, EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { asCrowned } from './blood.ts'
import { cap1, famed, fateOf, heirsNow, lawHeir, toppled } from './court.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const FAME = 1.2, LATER = 2, LATEST = 8, AFTER = 4, HOLD = 6
const HOW = { None: 0, Chair: 1, Wed: 2, Paid: 3, Laughed: 4, Broken: 5, Named: 6, Outbid: 7, Dined: 8 } as const
export const OUT = {
  ChoseAgain: 1, Kin: 2, Rose: 3, Struck: 4, Broken: 5, Fetched: 6, Chair: 7, Named: 8, Outbid: 9, Dined: 10, Fell: 11, Old: 12, Beaten: 13, Turned: 14, Buried: 15, BrokenDied: 16,
} as const

const placate = (v: StoryView): StoryOption['orders'] => [[OrderKind.Placate, v.p, -1]]
const purge = (v: StoryView): StoryOption['orders'] => [[OrderKind.Purge, v.p, -1]]
const levy = (v: StoryView): StoryOption['orders'] => [[OrderKind.Levy, v.p, -1]]

/** The throne was won in dispute: usurped, claimed in arms, or a succession crisis the year of the accession. */
function disputed(v: StoryView): boolean {
  const how = v.R.rHow[v.r], acc = v.R.rAcc[v.r]
  if (how === AccessionHow.Usurped || how === AccessionHow.Claimed) return true
  if (how !== AccessionHow.Inherited && how !== AccessionHow.Elected) return false
  for (let e = v.s.events.length - 1; e >= 0; e--) {
    const x = v.s.events[e]
    if (x.year < acc) return false
    if (x.year === acc && x.type === EventType.SuccessionCrisis && (x.settlement === v.cap || x.value === v.p)) return true
  }
  return false
}

/** A grown kinsman of the ruler, not the law's own heir if another can be had (pool slot, -1). */
function kinsman(v: StoryView): number {
  const law = lawHeir(v)
  let best = -1
  for (const i of heirsNow(v)) if (v.year - v.R.hBorn[i] >= 17 && v.R.hLegit[i] && (best < 0 || best === law || (i !== law && v.R.hBorn[i] < v.R.hBorn[best]))) best = i
  return best
}

function answer(v: StoryView, run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[6] >= n) return
  a[6] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (stage === 0) a[7] = key === K.StoryEntrust && !failed ? HOW.Chair : key === K.StoryWed ? HOW.Wed : key === K.StoryBuy ? HOW.Paid : HOW.Laughed
  else a[8] = key === K.StoryBreak ? HOW.Broken : key === K.StoryNameHeir ? HOW.Named : key === K.StoryBuy && !failed ? HOW.Outbid : HOW.Dined
  if (key === K.StoryBreak) a[9] = v.s.bat!.cBattles[a[0]]
}

function who(w: StoryWords, a: readonly number[]) {
  const f = a[1] === 1
  return { x: w.general(a[0]), ...w.pronouns(f), self: f ? 'herself' : 'himself', y: a[2] ? w.kin(a[2], a[3] === 1) : '', yp: w.pronouns(a[3] === 1), heir: a[4] ? w.kin(a[4], a[5] === 1) : '' }
}

export const story: StoryDef = {
  id: 2, key: 'kingmaker', kind: DecisionKind.StoryCaptain, ready: true, drama: 7, cool: 60, maxYears: 40,

  begin(v) {
    const B = v.s.bat, since = v.year - v.R.rAcc[v.r]
    if (B === null || v.house < 0 || since < LATER || since > LATEST || v.year - v.R.rBorn[v.r] < 17) return null
    const c = famed(v, FAME, 15)
    if (c < 0 || B.cFirst[c] > v.R.rAcc[v.r] || v.year - B.cBorn[c] > 55 || !disputed(v)) return null
    const y = kinsman(v), h = lawHeir(v), R = v.R
    const wed = h >= 0 && v.year - R.hBorn[h] >= 3 && v.year - R.hBorn[h] <= 30
    return {
      data: [c, B.cFemale[c], y >= 0 ? R.hBorn[y] : 0, y >= 0 ? R.hFemale[y] : 0, wed ? R.hBorn[h] : 0, wed ? R.hFemale[h] : 0, 0, HOW.None, HOW.None, 0, 0, 0],
      card: { stage: 0, options: [
        { key: K.StoryEntrust, orders: placate(v), effects: [['defer', 1.3]] },
        ...(wed ? [{ key: K.StoryWed, orders: [[OrderKind.Designate, v.p, R.hBorn[h]]], effects: [['defer', 0.5]] } as StoryOption] : []),
        { key: K.StoryBuy, orders: levy(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1], fate = fateOf(v, a[0])
    answer(v, run)
    const lost = last.key === K.StoryBreak && last.failed === true
    if (v.r !== run.reign) {
      a[10] = a[2] > 0 && v.R.rBorn[v.r] === a[2] ? 1 : 0
      if (lost) return { end: OUT.Struck }
      if (fate === Fate.Rose) return { end: OUT.Rose }
      if (toppled(v, run)) return { end: a[10] && a[8] !== HOW.Broken && fate === Fate.Serving ? OUT.ChoseAgain : OUT.Kin }
      if (a[8] === HOW.Broken) return { end: OUT.BrokenDied }
      return { end: fate === Fate.Serving ? OUT.Buried : fate === Fate.Slain || fate === Fate.Taken ? OUT.Fell : OUT.Old }
    }
    if (lost) return v.year > last.year + 2 ? { end: OUT.Struck } : null
    if (a[8] === HOW.Broken && v.s.bat!.cBattles[a[0]] > a[9]) return { end: OUT.Fetched }
    if (fate === Fate.Rose) return { end: OUT.Rose }
    if (fate === Fate.Turned) return { end: OUT.Turned }
    if (a[8] !== HOW.Broken) {
      if (fate === Fate.Slain || fate === Fate.Taken) return { end: OUT.Fell }
      if (fate === Fate.Retired) return { end: OUT.Old }
      if (fate === Fate.Dismissed || fate === Fate.Recalled) return { end: OUT.Beaten }
    }
    if (last.stage === 1) return v.year < last.year + HOLD ? null : { end: a[8] === HOW.Broken ? OUT.Broken : a[8] === HOW.Named ? OUT.Named : a[8] === HOW.Outbid ? OUT.Outbid : a[7] === HOW.Chair ? OUT.Chair : OUT.Dined }
    if (v.year < last.year + AFTER) return null
    const y = kinsman(v)
    a[2] = y >= 0 ? v.R.hBorn[y] : 0; a[3] = y >= 0 ? v.R.hFemale[y] : 0; a[11] = y >= 0 && y === lawHeir(v) ? 1 : 0
    return { card: { stage: 1, options: [
      { key: K.StoryBreak, orders: purge(v), effects: [['ease', 0.4]] },
      ...(y >= 0 ? [{ key: K.StoryNameHeir, orders: [[OrderKind.Designate, v.p, v.R.hBorn[y]]], effects: [['ease', 0.8]] } as StoryOption] : []),
      { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.8]] },
      { key: K.StoryWait, orders: [], effects: [['defer', a[7] === HOW.Chair ? 1.2 : 0.6]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const g = who(w, a), x = g.x, me = w.name
    if (stage === 0) return {
      title: `The account: ${x}`,
      situation: `${w.pick(1, [
        `${x} tells the story of the crowning at every feast. In the first telling ${g.he} had held the palace gate for ${w.ruler}. By midsummer ${g.he} had held the gate and picked the day. Last night ${g.he} had held the gate, picked the day, and picked ${me}. Then ${g.he} passed a sheet of paper across the table, still laughing.`,
        `There were others who might have had the throne of ${w.us}, and everyone at court knows it was ${x}’s soldiers who settled the matter. ${x} knows it best of all. This morning ${g.he} sent ${w.ruler} a sheet of paper with a ribbon round it, and has asked twice since whether it had come.`,
      ])} It is an account. So many horses, so many nights’ bread, so much silver to three lords who had needed help to make up their minds; and at the foot, “owed by ${me} to ${x}: one crown.” ${cap1(g.he)} says it is a joke. ${cap1(g.he)} would like to sit at ${me}’s right hand in council, and to be asked about things before they are done.`,
      options: {
        [K.StoryEntrust]: { label: `Give ${x} the chair at your right hand`, likely: `The gifts that go with it cost the treasury. While ${x} is asked first, nobody will dare to be second. People may begin to ask ${g.him} and stop there.`, came: (ok) => ok ? `${x} tried the chair, had it moved a little nearer, and began that afternoon` : `the treasury could not pay for what went with the chair, and ${x} sat in it with ${g.his} arms folded` },
        [K.StoryWed]: { label: `Betroth ${g.heir} to a child of ${x}’s, and name ${g.heir} your heir`, likely: `The succession is settled in front of the lords. ${x}’s grandchildren may sit where ${g.he} only put somebody, and ${g.he} will count on it.`, came: () => `${x} wept at the betrothal, and told the story of the crowning twice, with ${g.heir} in it` },
        [K.StoryBuy]: { label: 'Pay the account, to the last horse', likely: `The towns will have to find the money. ${x} will have been paid, which is not at all what ${g.he} asked for.`, came: () => `the money was counted out in front of ${x}, who signed for it, and did not stay to supper` },
        [K.StoryWait]: { label: 'Laugh, and pass the wine', likely: `Nobody has to pay tonight. ${x} will laugh too, and will keep the copy.`, came: () => `the whole table laughed, ${x} loudest, and the paper was gone from beside the wine when the servants came to clear` },
      },
    }
    const before = a[7] === HOW.Chair ? `The council looks at the chair on the right before it looks at the throne.` : a[7] === HOW.Wed ? `${g.heir}’s betrothal has been in the story for years now. It is no longer the end of it.` : a[7] === HOW.Paid ? `Nobody mentions the money, except that ${x} calls the new stable “the crown”.` : `The account with the ribbon has been seen again, on ${x}’s own table. There is a line added at the foot.`
    return {
      title: g.y ? `A guest at ${x}’s table: ${g.y}` : `${x} tries the throne`,
      situation: g.y
        ? `${w.pick(2, [
          `${g.y}, ${me}’s own kin, has dined with ${x} four times this month. The story of the crowning was told again. There is a new ending to it now, in which ${x} looks round the table and says that anyone can make a mistake once.`,
          `${x} has given ${g.y} a horse, a good one, of the sort ${g.he} gave ${me} the year before the crowning. ${g.y} rode it past the palace on market day, slowly, and was cheered by people who could not have said why.`,
        ])} ${before}`
        : `${w.pick(3, [
          `After the harvest feast, when most of the lights were out, ${x} sat down on the throne of ${w.us}. ${cap1(g.he)} only wanted to see what ${g.he} had bought, ${g.he} said. A servant saw it, and so by morning did everyone. It is said to have suited ${g.him}.`,
          `A child in ${w.capital} was asked in the market who rules ${w.us}, and said ${x}. The child’s father came to the palace to apologise. ${me} asked what the other children had said, and he did not answer at once.`,
        ])} ${before}`,
      options: {
        [K.StoryBreak]: { label: `Arrest ${x}`, likely: `${x} knows every guard on the palace gate, because ${g.he} put them there. If they obey, the throne is safe for years and the army poorer. If they do not, there will be another crowning.`, came: (ok) => ok ? `the guards at the gate obeyed, though one of them begged ${x}’s pardon first` : `the guards at the gate remembered who had put them there` },
        [K.StoryNameHeir]: { label: `Name ${g.y} your heir`, likely: `${g.y} need only wait for what ${x} was offering. ${g.heir && a[7] === HOW.Wed && a[2] !== a[4] ? `It breaks the word given over ${g.heir}, and ${x} will say so.` : a[11] ? `The law already leaned that way. Said aloud, before the lords, it leaves ${x} with nothing to offer.` : `Whoever stood nearer the throne will not forget it.`}`, came: () => `${g.y} was named before the lords, sent the horse back to ${x} with thanks, and dined at home` },
        [K.StoryBuy]: { label: g.y ? `Give ${g.y} and ${x} each more than the other can offer` : `Give ${x} a great estate, a long way from the throne`, likely: g.y ? `It is dear, and works for as long as each of them thinks the other got less.` : `It is dear. ${x} will have a hall of ${g.his} own to tell the story in.`, came: (ok) => ok ? (g.y ? `${g.y} got a town’s tolls and ${x} got a forest, and each asked quietly what the other had been given` : `${x} went to look at the estate, and was heard to say that the chair in the hall was very comfortable`) : `the treasury had promises in it and not much else, and ${x} was the one who said so aloud` },
        [K.StoryWait]: { label: g.y ? 'Let them dine' : 'Have the throne dusted, and say nothing', likely: `Perhaps it is only a story. It has one more listener every month.`, came: () => g.y ? `the dinners went on, and it was noticed at the palace how early the streets emptied on those nights` : `nothing was said, and ${x} was perfectly at ease, which was noticed too` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, g = who(w, a), x = g.x, me = w.name
    const account = a[7] === HOW.Paid ? `${cap1(g.he)} had been paid, and had signed for it.` : a[7] === HOW.Chair ? `The chair at the right hand was left empty for a month.` : a[7] === HOW.Wed ? `The betrothal was kept.` : `The account with the ribbon was found among ${g.his} papers, unpaid.`
    switch (out) {
      case OUT.ChoseAgain: return `${asCrowned(w, a[2], a[3] === 1)} has the throne of ${w.us}, and ${me} does not. ${x} held the palace gate and picked the day. ${a[7] === HOW.Laughed ? `At the feast ${g.he} passed ${g.y} a sheet of paper across the table, still laughing.` : `${cap1(g.he)} told the story that night with a different name in it, and hardly had to change anything else.`}`
      case OUT.Kin: return `${me} lost the throne of ${w.us} to ${w.his} own family. ${x} ${a[8] === HOW.Broken ? `had no part in it, being under guard, and is said to have asked who held the gate` : `had not chosen the new ruler, and told the story of the crowning less often after that`}.`
      case OUT.Rose: return `${x} is in arms against ${w.us}. ${a[7] === HOW.Chair ? `The chair at the right hand had not been near enough.` : a[7] === HOW.Paid ? `The first thing ${g.he} did was to send the money back.` : a[7] === HOW.Wed ? `${cap1(g.he)} says it is for ${g.heir}’s sake. ${g.heir} has not been asked.` : `The account has been copied out and nailed to the doors of three towns.`} Having made one ruler, ${g.he} sees no reason to stop.`
      case OUT.Struck: return `${me} sent the guard to arrest ${x}, and the guard brought ${x} to the palace. There was a crowning within the year, and ${x} held the gate for it.`
      case OUT.Broken: return `Nobody tells the story of the crowning in ${w.capital} now. ${x} is under guard in a quiet house, and ${me} rules ${w.us} without a chair at ${w.his} right hand. Now and then somebody at a feast begins a sentence with “That was the night when”, and stops.`
      case OUT.Fetched: return `${me} had ${x} locked up for making rulers. Then the enemy came, and it was ${x} who led the army of ${w.us} against them. It will make a good story, and there is only one person who will want to tell it.`
      case OUT.BrokenDied: return `${me} died on the throne ${x} had put ${w.him} on, and ${x} heard the bells from a house with a guard at the door. ${cap1(g.he)} asked who was holding the gate.`
      case OUT.Chair: return `${x} sits at the right hand of ${me}, and ${w.us} is governed from there. Petitions are addressed to both of them, in that order, by the older clerks. The younger ones have stopped troubling with the second name. In the story of the crowning, ${me} now comes in towards the end.`
      case OUT.Named: return `${g.y} waits to inherit ${w.us}, and has turned out to be good at waiting. ${x} found that ${g.he} had nobody left to choose. ${cap1(g.he)} still tells the story, and ${me} has taken to finishing it for ${g.him}.`
      case OUT.Outbid: return `${x} was given so much, so often, that ${g.he} grew afraid of losing it. ${cap1(g.he)} has not told the story of the crowning for a year. ${g.y ? `${g.y} says it was never a very good story.` : `When somebody else began it, ${g.he} said that it had been a long time ago.`}`
      case OUT.Dined: return `It was only a story after all. ${x} went on telling it, and ${g.y ? `${g.y} grew stout on the dinners` : `the throne was dusted once a week`}, and ${me} went on ruling ${w.us}. ${a[7] === HOW.Laughed ? `When the account was next produced, ${me} added up the figures and found a mistake in them.` : `Nobody can now remember who the others were that might have been chosen.`}`
      case OUT.Fell: return `${x} did not come back from the war. ${account} When that was certain, ${me} told the story of the crowning aloud, for the first time, and gave ${g.him} the gate, the day and the choosing.`
      case OUT.Old: return `${x} is too old to hold a gate, and lives in the country, where the story of the crowning is still new to people. ${account} ${me} was sent a basket of pears from there, and a note: “No charge.”`
      case OUT.Beaten: return `${x} lost ${g.his} command. A captain who makes rulers has to go on winning, and ${g.he} knew that better than anyone. ${a[7] === HOW.Chair ? `The chair at the right hand was moved back to the wall.` : `The feasts at ${g.his} house grew smaller, and the story shorter.`}`
      case OUT.Turned: return `${x} went over to the enemy, and took a town along. ${cap1(g.he)} is said to have told their ruler at supper about a crowning ${g.he} once arranged. Their ruler is said to have listened with care.`
      case OUT.Buried: return `${w.ruler} is dead, and ${x} held the palace gate while the next was crowned. ${a[7] === HOW.Laughed ? `${cap1(g.he)} had a sheet of paper in ${g.his} coat.` : a[7] === HOW.Chair ? `The chair at the right hand did not have to be moved.` : a[7] === HOW.Wed ? `This time the choice had been made years before, and ${g.he} had been at the betrothal.` : `Nobody had asked ${g.him} to, and nobody had liked to ask ${g.him} not to.`} That makes two.`
      case End.Swept: return `The house ${x} had put on the throne of ${w.us} is off it again. ${run.cards[run.cards.length - 1]?.failed && run.cards[run.cards.length - 1].key === K.StoryBreak ? `The guards had been told to arrest ${g.him}, and thought better of it.` : `In ${w.capital} they say that what is given can be taken back, and look to see how ${x} takes the joke.`}`
    }
    return `The account was never settled, and never quite forgotten. ${x} and ${me} grew older on either side of it, and ${w.us} was ruled well enough by the two of them.`
  },

  epitaph(w, out, run) {
    const x = w.general(run.data[0])
    switch (out) {
      case OUT.ChoseAgain: return `${cap1(w.he)} was put on the throne by ${x}, and taken off it by the same hand.`
      case OUT.Struck: return `${cap1(w.he)} tried to arrest the captain who had made ${w.him}.`
      case OUT.Rose: return `${x}, who made ${w.him}, took up arms against ${w.him}.`
      case OUT.Broken: case OUT.BrokenDied: return `${cap1(w.he)} owed ${w.his} throne to ${x}, and locked the debt away.`
      case OUT.Chair: return `${cap1(w.he)} wore the crown, and ${x} was asked first.`
      case OUT.Named: case OUT.Outbid: case OUT.Dined: case OUT.Buried: return `${cap1(w.he)} was made by ${x}, and managed to outlast the favour.`
    }
    return ''
  },

  primer: '**The kingmaker.** After a disputed accession the captain whose soldiers settled it sends in the account. The chair at your right hand buys fifteen quiet years and costs Authority; a betrothal settles the succession; paying the account squeezes the towns; laughing costs almost nothing and is remembered. A few years later a grown kinsman of yours is dining with the captain. Naming that kinsman heir takes away the captain’s candidate; arresting the captain may fail, and the guards on your gate are the captain’s own.',
  persona: 'Cautious pays or outbids. Aggressive arrests at the second card. Greedy for Union takes the betrothal, for Endure settles the heir. Always-defer laughs, lets them dine, and learns how the story ends.',
}
