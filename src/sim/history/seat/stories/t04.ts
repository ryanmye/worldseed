// T4, the regent who won't let go (the stories' reference: read this one before writing another).
//
// Trigger   a child takes the throne with REGENCY years or more of regency to run (Regency event). Measured 1.9 a 300-year seat
//           in Realistic, 1.2 in Dramatic (runs/ts0); four in five of the children live to rule.
// 0 Who holds the seal?      the year of the accession, in place of the Crisis card: give it / share it / keep our own guard
// 1 The regent's people      half-way, if the regent holds any of the power (optional): let it be / outbid / name another heir
// 2 Of age                   the year the ruler turns sixteen: take the seal / buy it back / leave it a while
// 3 Still no seal            LATER years on, if it was left: arrest / buy it back / let it be
// 4 The regent's grievance   SULK years after the guard was kept from the regent (a mother forgives it): pay the lords first / name
//                            the regent heir / arrest / let it be. Only the first keeps the regent weak, and it costs the treasury.
// Payoff    HOLD years after the seal changes hands: did the throne survive it? Or the regent keeps it for good.
//
// data: 0 who (WHO), 1 the regent's birth year (a kinsman's; 0), 2 a woman, 3 the year the ruler comes of age, 4 how much of
// the power the regent holds (0-3), 5 the year the seal came back (0), 6 how (BACK), 7 cards whose answer was read
import { DecisionKind, EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { RULERS } from '../../rulers/params.ts'
import { eligibleHeirs } from '../../rulers/hazards.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const H = RULERS.heirs
const REGENCY = 4, LATER = 5, HOLD = 4, SULK = 2
const WHO = { Uncle: 0, Sibling: 1, Kin: 2, Mother: 3, Steward: 4 } as const
const BACK = { Handed: 1, Taken: 2, Bought: 3, Arrested: 4 } as const
const OUT = { Kept: 1, Bought: 2, Never: 3, ChildDied: 4, DiedUnsealed: 5, RegentDied: 6, Handed: 7, Broken: 8 } as const

/** The grown kinsman likeliest to hold a child's seal: the eldest of the house from 22 to 60 (its pool slot, -1). */
function guardian(v: StoryView): number {
  let best = -1
  for (let j = 0; j < v.R.hN[v.p]; j++) {
    const i = v.p * H + j, age = v.year - v.R.hBorn[i]
    if (v.R.hDeath[i] > v.year && v.R.hLegit[i] && age >= 22 && age <= 60 && (best < 0 || v.R.hBorn[i] < v.R.hBorn[best])) best = i
  }
  return best
}

/** The regent, a kinsman, is known to have died. */
function regentDead(v: StoryView, run: StoryRun): boolean {
  if (run.data[0] > WHO.Kin) return false
  for (let j = 0; j < v.R.hN[v.p]; j++) { const i = v.p * H + j; if (v.R.hBorn[i] === run.data[1] && v.R.hFemale[i] === run.data[2]) return v.R.hDeath[i] <= v.year }
  return false
}

/** An heir to name who is not the regent (birth year, -1). */
function otherHeir(v: StoryView, born: number): number {
  const out: number[] = []
  const n = eligibleHeirs(v.R, v.p, v.year, out, v.R.cognatic[v.ps.pPeople[v.p]] === 1)
  for (let j = 0; j < n; j++) { const b = v.R.hBorn[v.p * H + out[j]]; if (b !== born && v.year - b >= 3) return b }
  return -1
}

/** The house's member born in `born` may be named heir. */
function canInherit(v: StoryView, born: number): boolean {
  const out: number[] = []
  const n = eligibleHeirs(v.R, v.p, v.year, out, v.R.cognatic[v.ps.pPeople[v.p]] === 1)
  for (let j = 0; j < n; j++) if (v.R.hBorn[v.p * H + out[j]] === born) return true
  return false
}

const placate = (v: StoryView): StoryOption['orders'] => [[OrderKind.Placate, v.p, -1]]

/** Reads the answer to the last card into the data (once). */
function answer(v: StoryView, run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[7] >= n) return
  a[7] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (stage === 0) a[4] = key === K.StoryEntrust ? 2 : key === K.StoryGuard ? 0 : 1
  else if (stage === 4) {
    if (key === K.StoryBreak) { if (!failed) { a[5] = v.year; a[6] = BACK.Arrested } }
    else if (key !== K.StoryBuy || failed) a[4] = 1 // (slighted and not answered, or named heir: the lords gather round the regent)
  } else if (stage === 1) a[4] += key === K.StoryWait ? 1 : key === K.StoryNameHeir ? -1 : 0
  else if (key !== K.StoryWait && !failed) { a[5] = v.year; a[6] = key === K.StoryTake ? BACK.Taken : key === K.StoryBreak ? BACK.Arrested : BACK.Bought }
}

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen']
const num = (n: number) => NUM[n] ?? String(n)
const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** The regent: name, what they are to the child, pronouns. */
function regent(w: StoryWords, a: readonly number[]) {
  const f = a[2] === 1
  const name = a[0] <= WHO.Kin ? w.kin(a[1], f) : w.stranger(a[3], f)
  const role = a[0] === WHO.Uncle ? (f ? 'aunt' : 'uncle') : a[0] === WHO.Sibling ? (f ? 'elder sister' : 'elder brother') : a[0] === WHO.Kin ? (f ? 'kinswoman' : 'kinsman') : a[0] === WHO.Mother ? 'mother' : 'late father’s steward'
  return { name, role, ...w.pronouns(f) }
}

export const story: StoryDef = {
  id: 4, key: 'regent', kind: DecisionKind.StoryCourt, ready: true, drama: 7, cool: 40, maxYears: 32,

  begin(v) {
    let left = 0
    for (let e = v.from; e < v.s.events.length; e++) { const x = v.s.events[e]; if (x.type === EventType.Regency && x.value === v.r) left = x.extra ?? 0 }
    if (left < REGENCY || v.house < 0) return null
    const g = guardian(v), R = v.R
    const pred = R.rPred[v.r], parent = R.rParent[v.r]
    const who = g >= 0
      ? (parent >= 0 && R.hParent[g] === parent ? WHO.Sibling : pred >= 0 && parent === pred && R.hParent[g] >= 0 && R.hParent[g] === R.rParent[pred] ? WHO.Uncle : WHO.Kin)
      : pred >= 0 && parent === pred && !R.rFemale[pred] ? WHO.Mother : WHO.Steward
    return {
      data: [who, g >= 0 ? R.hBorn[g] : 0, g >= 0 ? R.hFemale[g] : who === WHO.Mother ? 1 : 0, v.year + left, 1, 0, 0, 0],
      card: { stage: 0, replaces: [DecisionKind.Crisis], options: [
        { key: K.StoryEntrust, orders: placate(v), effects: [['defer', 1.6]] },
        { key: K.StoryShare, orders: [], effects: [['defer', 0.6]] },
        { key: K.StoryGuard, orders: [[OrderKind.Levy, v.p, -1]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data
    answer(v, run)
    const early = a[5] > 0 && a[5] < a[3] // (the regent arrested before the ruler was of age)
    if (v.r !== run.reign) return { end: early ? OUT.Broken : v.year < a[3] ? OUT.ChildDied : a[5] === 0 ? OUT.DiedUnsealed : a[6] === BACK.Bought ? OUT.Bought : OUT.Kept }
    if (a[5] > 0) return v.year >= a[5] + HOLD ? { end: early ? OUT.Broken : a[6] === BACK.Bought ? OUT.Bought : OUT.Kept } : null
    if (regentDead(v, run)) return { end: OUT.RegentDied }
    const last = run.cards[run.cards.length - 1]
    if (last.key === K.StoryBreak && last.failed) return null // (the regent struck first: the throne falls within the year)
    if (v.year < a[3]) {
      if (last.stage === 0 && last.key === K.StoryGuard && a[0] !== WHO.Mother && v.year >= run.start + SULK) return { card: { stage: 4, options: [
        { key: K.StoryBuy, orders: placate(v) },
        ...(a[0] <= WHO.Kin && canInherit(v, a[1]) ? [{ key: K.StoryNameHeir, orders: [[OrderKind.Designate, v.p, a[1]]], effects: [['defer', 0.5]] } as StoryOption] : []),
        { key: K.StoryBreak, orders: [[OrderKind.Purge, v.p, -1]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 1]] },
      ] } }
      if (last.stage > 0 || a[4] < 1 || v.year < run.start + Math.max(3, (a[3] - run.start) >> 1) || v.year > a[3] - 2) return null
      const other = a[0] <= WHO.Kin ? otherHeir(v, a[1]) : -1
      return { card: { stage: 1, optional: true, options: [
        { key: K.StoryWait, orders: [], effects: [['defer', 1.2]] },
        { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.8]] },
        ...(other >= 0 ? [{ key: K.StoryNameHeir, orders: [[OrderKind.Designate, v.p, other]], effects: [['ease', 0.7]] } as StoryOption] : []),
      ] } }
    }
    if (last.stage < 2 || last.stage === 4) {
      if (a[4] < 1) { a[5] = v.year; a[6] = BACK.Handed; return { end: OUT.Handed } } // (no power to give up: the seal is handed over, with no card)
      return { card: { stage: 2, options: [
        { key: K.StoryTake, orders: [], effects: [['reclaim']] },
        { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.3]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 1]] },
      ] } }
    }
    if (last.stage === 2) return v.year < last.year + LATER ? null : { card: { stage: 3, options: [
      { key: K.StoryBreak, orders: [[OrderKind.Purge, v.p, -1]], effects: [['ease', 0]] },
      { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.4]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 1.5]] },
    ] } }
    return { end: OUT.Never }
  },

  card(w, stage, a): CardWords {
    const g = regent(w, a), child = w.name
    if (stage === 0) {
      const left = a[3] - w.year
      return {
        title: `Who holds the seal? ${w.ruler}, aged ${w.age}`,
        situation: w.pick(1, [
          `${w.ruler} is ${num(w.age)}. The crown has been padded with wool so that it sits straight. ${g.name}, the child’s ${g.role}, has moved into the rooms beside the throne, and the great seal of ${w.us} has moved with ${g.him}. Someone must hold it for ${num(left)} years.`,
          `${w.ruler}, aged ${num(w.age)}, did not last to the end of the crowning. ${g.name}, the child’s ${g.role}, took ${w.him} out by a side door, and came back alone to sit with the council. No order in ${w.us} is good without the seal, and for ${num(left)} years the ruler will be too young to press it.`,
          `The first letter of the new reign went out with a thumbprint in the wax: ${w.ruler} is ${num(w.age)} and wanted to help. The lords laughed, and then looked at ${g.name}, the child’s ${g.role}, who was not laughing. For ${num(left)} years somebody else must seal for ${w.us}.`,
        ]),
        options: {
          [K.StoryEntrust]: { label: `Give ${g.name} the seal`, likely: `One hand on the realm, and the lords fall quiet. ${left >= 8 ? `${cap1(num(left))} years is long enough to grow used to it.` : 'A hand that has held a seal does not open easily.'}`, came: () => `${g.name} sealed in the ruler’s name, and the lords stopped quarrelling and began to call on ${g.him}` },
          [K.StoryShare]: { label: `Make ${g.name} share it with a council`, likely: 'Nothing is sealed unless the council agrees. It will be slow, and the quarrel at court runs its course.', came: () => `the seal was kept in a box with three locks, and ${g.name} held one of the keys` },
          [K.StoryGuard]: { label: 'Keep the palace guard in the crown’s own pay', likely: `Whoever seals the letters, the men at the door will answer to ${child}. The towns pay for it, and grumble. ${a[0] === WHO.Mother ? `${g.name} will be hurt, and a mother gets over it.` : `${g.name} will take it for the insult it is, and ${g.he} has friends among the lords: expect to hear of it again.`}`, came: () => `the guard drew its pay from the crown, and ${g.name} knocked before going in` },
        },
      }
    }
    if (stage === 4) return {
      title: `The regent’s grievance: ${g.name}`,
      situation: w.pick(5, [
        `${g.name} has not raised ${g.his} voice about the guard, not once. ${cap1(g.he)} mentions it to every lord who comes to dinner, and lately they all come. The guard, meanwhile, would like to be paid.`,
        `Three lords of ${w.us} have written to say how sorry they are that ${g.name} must knock at a door in ${g.his} own family’s house. The letters are very alike. The third has kept ${g.name}’s spelling.`,
        `At the feast ${g.name} stood up, laid ${g.his} sword across ${child}’s empty plate, and asked the captain of the guard whether that was close enough. Half the hall laughed. The other half looked to see who was laughing.`,
      ].map((t) => (a[0] === WHO.Steward ? t.replace(`${g.his} own family’s house`, 'a house he has run for twenty years') : t))),
      options: {
        [K.StoryBuy]: { label: 'Pay the guard and the lords, before the regent does', likely: `It comes out of the treasury, and it must be there. The lords stay at home, and ${g.name} is left with a grievance and nobody to tell it to.`, came: (ok) => ok ? `the guard was paid to the day, the lords found they had been misinformed, and ${g.name} dined alone` : `the treasury could not find the money, and the guard learned it from ${g.name}, who could` },
        [K.StoryNameHeir]: { label: `Name ${g.name} heir until ${child} has children`, likely: `The insult is mended, and ${g.name} sits at the head of the council after all. Only ${child} stands between ${g.him} and the crown.`, came: () => `${g.name} was named heir, kissed ${child} on both cheeks, and took the keys of the council chamber home` },
        [K.StoryBreak]: { label: `Arrest ${g.name}, while the guard is still ours`, likely: `No regent and no grievance, if it is done quickly. If ${g.name} has already spoken to the captain, it is ${child}’s reign that ends.`, came: (ok) => ok ? `${g.name} was taken between the soup and the meat, and the lords finished their dinner` : `the captain had dined with ${g.name} too, and the guard went to the wrong door` },
        [K.StoryWait]: { label: `Let ${g.name} sulk`, likely: `It costs nothing today. The lords who come to hear the complaint will stay to give orders, and the seal will go where they are.`, came: () => `by winter the council would seal nothing that ${g.name} had not seen, and the seal itself had moved to ${g.his} rooms` },
      },
    }
    if (stage === 1) return {
      title: `The regent’s people: ${g.name}`,
      situation: w.pick(2, [
        `The new steward of the granaries is a cousin of ${g.name}’s old nurse. The new captain of the harbour used to train ${g.his} horses. ${child}, ${num(w.age)} now, asked at supper why everyone looks at ${g.name} before they answer.`,
        `Petitions to the throne of ${w.us} are now read in ${g.name}’s rooms first. Some are not read anywhere after that. ${child} is ${num(w.age)} and has started counting them.`,
        `${g.name} has had a second chair made for the council hall. It is a little lower than the throne. The carpenter says ${g.he} came back twice to ask how much lower.`,
      ]),
      options: {
        [K.StoryWait]: { label: 'Say nothing', likely: `The realm is quiet and the work gets done. Each year there are more people who owe their place to ${g.name}.`, came: () => `${g.name}’s friends went on filling the offices, and the clerks stopped asking whose orders they were` },
        [K.StoryBuy]: { label: `Outbid ${g.name} for the lords`, likely: `Gifts and offices from the crown’s own purse: some of ${g.his} friends remember who wears it.`, came: (ok) => ok ? `the crown’s gifts went out, and there were empty places at ${g.name}’s table` : `the treasury had nothing to give, and ${g.name} sent the lords something of ${g.his} own` },
        [K.StoryNameHeir]: { label: `Name an heir who is not ${g.name}`, likely: `If ${child} dies, ${g.name} gains nothing by it. ${cap1(g.he)} will not forgive the thought.`, came: () => `an heir was named before the whole court, and ${g.name} was the first to applaud and the first to leave` },
      },
    }
    if (stage === 2) return {
      title: `Of age: ${w.ruler}`,
      situation: w.pick(3, [
        `${child} is ${num(w.age)}, and by the law of ${w.us} rules alone. ${g.name} gave a feast for it, made a fine speech about duty, and went back to ${g.his} rooms. The seal went with ${g.him}.`,
        `The regency of ${w.us} ended at noon. In the afternoon a clerk brought ${child} three letters, already sealed. “${g.name} thought you would be tired,” he said.`,
        `${child} asked for the seal on the morning ${w.he} came of age. ${g.name} said yes, of course, and that there were only a few matters to finish first. That was at the thaw. It is harvest now.`,
      ]),
      options: {
        [K.StoryTake]: { label: 'Take the seal, today, before the whole court', likely: `${child} rules, at once and in person. Everyone who rose with ${g.name} has a reason to wish otherwise, and for ten years the throne is less safe.`, came: () => `${child} held out a hand in front of the full court, and ${g.name}, after a long moment, put the seal in it` },
        [K.StoryBuy]: { label: `Buy it back with lands and a title for ${g.name}`, likely: `${cap1(g.he)} leaves rich and bowing. Not all of ${g.his} people leave with ${g.him}.`, came: (ok) => ok ? `${g.name} rode out to ${g.his} new estates with forty carts, and left the seal on the table` : `the treasury could not cover the price, and ${g.name} kept the seal until it could` },
        [K.StoryWait]: { label: `Leave it with ${g.name} a while longer`, likely: `Nothing breaks. ${g.name} knows the work, and ${child} learns to wait.`, came: () => `the letters went on being sealed in ${g.name}’s rooms, and ${child} went hunting a good deal` },
      },
    }
    return {
      title: `Still no seal: ${w.ruler}, aged ${w.age}`,
      situation: w.pick(4, [
        `${child} is ${w.age}. Envoys to ${w.us} bow to the throne and then walk down the corridor to ${g.name}, to talk. Last week one of them forgot to bow. The captain of the guard has asked, carefully, whether the ruler would like it to be otherwise.`,
        `A new coin has been struck in ${w.capital}. ${child}’s face is on one side. On the other, small, below the sheaf of wheat, is the mark of ${g.name}. ${child} is ${w.age}, and has carried one of them about all day.`,
      ]),
      options: {
        [K.StoryBreak]: { label: `Have ${g.name} arrested`, likely: `By morning there is one ruler in ${w.us}: ${child}, if the guard obeys. If ${g.name} hears of it first, it is the other way about.`, came: (ok) => ok ? `the guard went down the corridor at night, and in the morning ${child} sealed ${w.his} first letter; it was about ${g.name}` : `${g.name} had heard of it before the guard did, and it was ${child}’s door they opened` },
        [K.StoryBuy]: { label: `Offer ${g.name} anything but the seal`, likely: `It costs more than it would have at sixteen. ${cap1(g.his)} friends stay in their offices.`, came: (ok) => ok ? `${g.name} named a price, and then a higher one, and ${child} paid both` : `${g.name} named a price the treasury could not meet, and was kind about it` },
        [K.StoryWait]: { label: 'Go hunting', likely: `${g.name} rules ${w.us} until one of the two dies. The realm may not notice.`, came: () => `${w.us} had a well-run treasury that year, and ${child} had the best hounds in it` },
      },
    }
  },

  ending(w, out, run) {
    const g = regent(w, run.data), child = w.name
    switch (out) {
      case OUT.Handed: if (run.cards.some((c) => c.stage === 4)) return `On the day ${child} came of age, ${g.name} brought the seal, with the accounts, and did not stay for the feast. The insult of the guard was never forgiven, and never answered either: by then there was nobody left in ${w.us} who wanted to hear it.`
        return `On the day ${child} came of age, ${g.name} brought the seal on a cushion, with the accounts. ${cap1(g.he)} had never had the means to keep it, and perhaps never the wish. The regency of ${w.us} ended the way regencies are supposed to.`
      case OUT.Kept: return run.data[6] === BACK.Arrested
        ? `${child} took the seal of ${w.us} by night and by force, and it held. Of ${g.name} the court said nothing more, and nobody asked.`
        : `The seal ${child} took from ${g.name} stayed in ${w.his} hand. The friends of the regency waited a few years for ${w.him} to stumble, and then began to call at the front door.`
      case OUT.Bought: return `${g.name} kept the lands, and ${child} kept the seal. It was the dearest piece of brass in ${w.us}, and nobody had to die for it.`
      case OUT.Never: return `${g.name} never gave the seal back. ${child} wore the crown of ${w.us}, opened the feasts, and signed where ${w.he} was shown.`
      case OUT.ChildDied: return `${child} did not live to hold the seal ${g.name} was keeping. The padding was taken out of the crown for the next head.`
      case OUT.DiedUnsealed: return `${child} died with the seal of ${w.us} still in ${g.name}’s rooms. It had to be fetched to seal the news.`
      case OUT.Broken: return `${g.name} went from the council of ${w.us} to a locked room, and nobody was put in ${g.his} place. The lords sealed by vote, carefully, in front of the guard, and the matter was not raised at dinner again.`
      case OUT.RegentDied: if (run.data[4] < 1) return `${g.name} died with the regency unfinished. The seal of ${w.us} was where it had been all along, in its box beside the throne, with the guard at the door.`
        return `${g.name} died in office. They found the seal under ${g.his} pillow, and ${w.age >= 16 ? `${child}, who had never dared to ask for it, was handed it with the keys` : `the council took it up in turns until ${child} should be grown`}.`
      case End.Swept: return `The question of who held the seal of ${w.us} was settled by others: the throne that ${child} and ${g.name} had measured each other across was lost to the house.`
    }
    return `The matter of the seal was never settled. ${child} and ${g.name} grew used to each other, and in time few in ${w.us} remembered that it had been a question.`
  },

  epitaph(w, out, run) {
    const g = regent(w, run.data)
    switch (out) {
      case OUT.Handed: case OUT.Kept: return `Crowned a child, ${w.he} got the seal back from ${g.name} and used it.`
      case OUT.Bought: return `Crowned a child, ${w.he} bought ${w.his} own seal back from ${g.name}.`
      case OUT.Never: case OUT.DiedUnsealed: return `${cap1(w.he)} was crowned a child, and ${g.name} never let ${w.him} be anything else.`
      case OUT.Broken: return `${cap1(w.he)} was a child when ${w.his} regent was arrested in ${w.his} name.`
      case OUT.ChildDied: return `${cap1(w.he)} never sealed a letter of ${w.his} own.`
    }
    return ''
  },

  primer: '**The regent who won’t let go.** A child is crowned and someone must hold the seal: a kinsman, the mother, a steward. How much power you give away at the start (the option says what Authority it costs) decides how hard it is to get back when the ruler turns sixteen. Taking the seal then restores all Authority but leaves the throne less safe for ten years; buying it back costs gold and restores part; arresting the regent later may fail and cost the crown. A regent kept weak from the start by the crown’s own guard has nothing to keep, but takes the insult to the lords two years on (a mother forgives it): answer it with coin and the seal is handed over in the end; leave it and the regent grows strong after all.',
  persona: 'Cautious shares the seal and buys it back. Aggressive keeps the guard, and arrests the regent when the grievance comes. Giving the regent the whole seal is for a player who needs the lords quiet now (it ends the crisis and has the best odds on the card). Always-defer ends with a regent for life. Greedy for Endure keeps the regent weak and pays for it: the risk of taking the seal is real only when the throne is already shaky.',
}
