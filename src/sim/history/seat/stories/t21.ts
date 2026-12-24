// T21, the reformer against the magnates.
//
// Trigger   an able, grown ruler (ability ABLE) where the great families are too many for the realm's lands (the elite pressure at
//           least PRESS, which the dashboard shows, or the year they split into factions). A tax clerk has measured a great lord's
//           estate, and it is larger than the roll says.
// 0 The missing fields       measure everything / let the lord pay quietly / send the clerk home
// 1 The price of the roll    AFTER years on: the lords offer their taxes for the clerk: stand by the clerk / arrest the lord / settle / let
//           the court try the clerk. If the clerk was sent home, the same card comes from the villages' side.
// Payoff    HOLD years on: what became of the roll, the clerk and the village that paid for a lake; the record may add that the
//           nobility was thinned, that the house fell or the ruler died first.
//
// data: 0 the clerk's salt, 1 the clerk's town, 2 the lord's salt, 3 cards whose answer was read, 4 the first answer (FIRST), 5 the
// second (LAST), 6 the nobility was thinned since (the year, 0)
import { DecisionKind, EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { cap1, nameOther, secondTown, toppled } from './court.ts'
import { emp, psi } from '../../society/api.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const SETTLED = 4, SPREAD = 7, ABLE = 1.05, PRESS = 2, AFTER = 4, HOLD = 6
const FIRST = { None: 0, Measured: 1, Quiet: 2, Home: 3 } as const
const LAST = { None: 0, Stood: 1, Arrested: 2, Settled: 3, Tried: 4, Unpaid: 5 } as const
export const OUT = { Stood: 1, Arrested: 2, Settled: 3, Tried: 4, Unpaid: 5, DiedBefore: 6, DiedAfter: 7, Struck: 8, Toppled: 9 } as const

const placate = (v: StoryView): StoryOption['orders'] => [[OrderKind.Placate, v.p, -1]]
const levy = (v: StoryView): StoryOption['orders'] => [[OrderKind.Levy, v.p, -1]]

function answer(v: StoryView, run: StoryRun): void {
  const a = run.data, n = run.cards.length
  for (let e = v.from; e < v.s.events.length; e++) { const x = v.s.events[e]; if (x.type === EventType.EliteThinned && x.value === v.p) a[6] = v.year }
  if (a[3] >= n) return
  a[3] = n
  const { key, stage, failed } = run.cards[n - 1]
  if (stage === 0) a[4] = key === K.StoryRaise ? FIRST.Measured : key === K.StoryBuy ? FIRST.Quiet : FIRST.Home
  else a[5] = key === K.StoryRaise ? LAST.Stood : key === K.StoryBreak ? LAST.Arrested : key === K.StoryBuy ? (failed ? LAST.Unpaid : LAST.Settled) : LAST.Tried
}

function who(w: StoryWords, a: readonly number[]) {
  const c = nameOther(w, a[0], true), h = nameOther(w, a[2], false, c)
  return { c, h, town: a[1] >= 0 ? w.town(a[1]) : 'a village a day’s walk away' }
}

export const story: StoryDef = {
  id: 21, key: 'reformer', kind: DecisionKind.StoryCaptain, ready: true, drama: 5, cool: 120, maxYears: 40,

  begin(v) {
    const age = v.year - v.R.rBorn[v.r], since = v.year - v.R.rAcc[v.r]
    if (v.house < 0 || age < 20 || age > 52 || since < 2 || v.R.rAbility[v.r] < ABLE || v.ps.pMembers[v.p] < 2) return null
    // (merge r5: the pressure is met from one year on whatever is played, and seed 1 opened the story in 715 for every persona: the clerk now
    // comes SETTLED years into a reign, and in one year of SPREAD, which what has been answered at the throne so far decides: a Choice's
    // target is its card x 8 + the option. Only orders already due are counted: a link's replay holds all of its orders from the first year)
    if (since < SETTLED) return null
    let given = 0
    const ox = v.s.orders
    if (ox) for (let i = 0; i < ox.n; i++) if (ox.year[i] <= v.year) given += 1 + (ox.target[i] & 7)
    const due = (v.year + given) % SPREAD === 0 // (the year the great families split is a date of its own)
    let split = false
    for (let e = v.from; e < v.s.events.length; e++) { const x = v.s.events[e]; if (x.type === EventType.EliteFactions && x.value === v.p) split = true }
    if (!split && !(due && emp(v.s, v.p) >= 1 && psi(v.s, v.p) >= PRESS)) return null
    return {
      data: [v.r * 7 + 3, secondTown(v), v.r * 7 + 4, 0, FIRST.None, LAST.None, 0],
      card: { stage: 0, options: [
        { key: K.StoryRaise, orders: levy(v), effects: [['ease', 0.8]] },
        { key: K.StoryBuy, orders: placate(v) },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1]
    answer(v, run)
    const lost = last.key === K.StoryBreak && last.failed === true
    if (v.r !== run.reign) return { end: lost ? OUT.Struck : toppled(v, run) ? OUT.Toppled : a[5] === LAST.None ? OUT.DiedBefore : OUT.DiedAfter }
    if (lost) return v.year > last.year + 2 ? { end: OUT.Struck } : null
    if (last.stage === 1) return v.year >= last.year + HOLD ? { end: a[5] } : null
    if (v.year < last.year + AFTER) return null
    return { card: { stage: 1, options: [
      { key: K.StoryRaise, orders: levy(v), effects: [['ease', 0.6]] },
      { key: K.StoryBreak, orders: [[OrderKind.Purge, v.p, -1]], effects: [['ease', 0.5]] },
      { key: K.StoryBuy, orders: placate(v), effects: [['ease', 0.9]] },
      { key: K.StoryWait, orders: [], effects: [['defer', 0.8]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const { c, h, town } = who(w, a), me = w.name
    if (stage === 0) return {
      title: `The missing fields: ${c}`,
      situation: `${w.pick(1, [
        `${c}, a tax clerk from ${town}, has walked to ${w.capital} with a knotted cord round her waist and asked to see ${w.ruler}. The cord is for measuring. She has used it, at night, on the estates of Lord ${h}, who commands the household horse. They are a third larger than the tax roll says.`,
        `The clerk had been told to wait, and had waited nine days. Then she stopped ${w.ruler} on the palace stairs and unrolled a map across four of them. This is what Lord ${h} pays for, she said, and this is what Lord ${h} has. Lord ${h} commands the household horse. Her name is ${c}, she comes from ${town}, and nobody had asked her to measure anything.`,
      ])} The village where ${c} was born, meanwhile, pays every year for forty fields that have been at the bottom of a lake since before she was born. She wants the roll of ${w.us} to be true. The great families have more sons than they have places for, and will not want to hear about it. The last clerk who measured for the crown was promoted, to somewhere a very long way off.`,
      options: {
        [K.StoryRaise]: { label: `Give ${c} an escort, and have every field measured`, likely: `Everyone will pay for the measuring first, and will grumble. The great houses will learn what the crown knows, one estate at a time.`, came: () => `${c} set out with twelve riders and a mule, and at the first great house the gate was locked and at the second there was a banquet` },
        [K.StoryBuy]: { label: `Settle it privately with Lord ${h}, and send presents all round`, likely: `Presents cost money, but the great houses will feel easier than they have for years. ${c} will see her map put away.`, came: (ok) => ok ? `Lord ${h} was astonished to hear of the mistake and dined at the palace, and ${c} was given a new cord` : `there was nothing in the treasury to send, and Lord ${h} was astonished at that too` },
        [K.StoryWait]: { label: `Thank ${c}, and send her home`, likely: `Nobody is offended, and the lake goes on paying its taxes. ${c} did not walk all this way because somebody told her to.`, came: () => `${c} folded up the map, and was seen to be measuring the palace courtyard on her way out` },
      },
    }
    const out = a[4] === FIRST.Measured
    return {
      title: out ? `The price of the roll: ${c}` : `The map comes back: ${c}`,
      situation: out
        ? `${w.pick(2, [
          `Eleven great houses came to supper together, which they have not done for a generation. Lord ${h} spoke for them. They would pay on every field that ${c} had found. They asked only that ${c} be tried for false measuring. They had two witnesses, and the witnesses had matching shoes.`,
          `The roll is two thirds done. Lord ${h} has brought ${me} an offer from the great houses: they will pay, in full, from this year. In return the measuring stops where it is, and ${c} answers to a court for the figures. “It is one clerk,” said Lord ${h}, who had not meant to say it so plainly.`,
        ])} ${c} has asked for nothing. She has sent word from the road that the next estate is ${me}’s own, and that the gate is locked.`
        : `${w.pick(3, [
          `${c} has not stopped. A piece of the map has come to the palace every spring, by whatever cart was passing, and there is now enough of it to cover the floor of the council hall.`,
          `Villages have been sending for ${c}. She comes with her cord, sleeps in the barn and is paid in eggs, and when she has gone the village knows what it owes and what its lord does.`,
        ])} Three of them have refused to pay for land they do not have. Lord ${h}, on behalf of the great houses, asks ${me} to have her tried for it${a[4] === FIRST.Quiet ? ', and reminds the court that the matter was settled over dinner' : ''}. The largest gap on the whole map, ${c} has written in the margin, is the crown’s own estate.`,
      options: {
        [K.StoryRaise]: { label: `Stand by ${c}, and open the crown’s own gates first`, likely: `The crown will pay what it owes, and the towns will be asked again. After that nobody can call it a trick. The great houses will not forget who shamed them.`, came: () => `${c} measured the crown’s estate from end to end, found it a quarter too large, and handed ${me} the bill` },
        [K.StoryBreak]: { label: `Arrest Lord ${h}`, likely: `Without the household horse the great houses are only rich. They will be quiet for years, and the army will be the weaker. If Lord ${h} hears of it first, he has the horse.`, came: (ok) => ok ? `Lord ${h} was arrested at his own table, between the fish and the meat, and the other houses began to remember fields they had forgotten` : `the household horse was in the palace courtyard before the order was dry` },
        [K.StoryBuy]: { label: `Take the great houses’ money, and find ${c} a quiet post`, likely: `It has to be paid for with favours, but both sides may keep to it. Half the roll will be true. ${c} will know which half.`, came: (ok) => ok ? `the houses paid, for the fields that had been found, and ${c} was put in charge of an archive` : `the great houses named their favours, the treasury could not meet them, and the measuring simply stopped` },
        [K.StoryWait]: { label: `Let the court try ${c}`, likely: `It is the law, and it will offend nobody who matters. The court has eleven judges, and they all have cousins.`, came: () => `${c} brought the cord to the trial and offered to measure the courtroom, and was found guilty by the afternoon` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { c, h, town } = who(w, a), me = w.name
    const thin = a[6] > 0 ? ` There are fewer great houses now than there were, after the wars and the quarrels, and nobody has claimed all of their fields.` : ''
    const lake = a[5] === LAST.Stood || a[5] === LAST.Arrested
    switch (out) {
      case OUT.Stood: return `The tax roll of ${w.us} is true, or as true as a cord and a stubborn woman can make it. The village near ${town} no longer pays for the lake. Its people sent ${me} a fish. ${c} is measuring the roads.${thin}`
      case OUT.Arrested: return `Lord ${h} has not been seen at court since his arrest, and the great houses of ${w.us} pay for every field, and hate it. The lake near ${town} is off the roll. ${c} finished the work, and asked ${me} whether Lord ${h}’s accounts might be sent to the prisoner for checking, because there was one figure she was not sure of.${thin}`
      case OUT.Settled: return `Half the tax roll of ${w.us} is true. ${c} keeps the archive, and has put the other half on a separate shelf, with a label. The great houses paid for three years and then began to forget again. The village near ${town} still pays for its lake.${thin}`
      case OUT.Tried: return `${c} was sent home to ${town} without her cord. The great houses paid what they had promised, once. The village paid for its forty fields under the lake, and in the evenings she taught its children to tie knots at equal distances.${thin}`
      case OUT.Unpaid: return `The measuring stopped, and nobody ever said that it had. The map of ${w.us} hangs in the council hall, two thirds of it drawn. Lord ${h} is said to find the blank part restful.${thin}`
      case OUT.DiedBefore: return `${w.ruler} died before the map was finished. ${a[4] === FIRST.Measured ? `${c} heard the bells from the middle of somebody’s field, wrote down the number she had reached, and went on.` : `Lord ${h} came to the burial. The last piece of the map arrived the week after, by a cart that was passing.`}`
      case OUT.DiedAfter: return `${w.ruler} is dead, and the great houses of ${w.us} have asked the new reign about the roll before asking about the crown. ${lake ? `It turns out to be hard to put forty fields back into a lake once everyone has seen them come out.` : `${c}’s map was looked for, so that it could be lost, and could not be found.`}${thin}`
      case OUT.Struck: return `Lord ${h} heard of his arrest from the man who was sent to make it. The household horse put ${me} off the throne of ${w.us}, and the great houses burned the roll in the courtyard. ${c} had a copy, in knots.`
      case OUT.Toppled: return `${me} was put off the throne of ${w.us} by ${w.his} own kin, and the great houses did not lift a hand. ${lake ? `“We were never asked,” said the one who had been asked most often.` : `They had been given everything they wanted, and could think of nothing to be grateful for.`}`
      case End.Swept: return run.cards[run.cards.length - 1]?.failed && run.cards[run.cards.length - 1].key === K.StoryBreak ? `The household horse was faster than the order to arrest Lord ${h}, and the house of ${me} has lost the throne of ${w.us} over a tax roll. The new roll is very short. ${c} had made a copy of the old one.` : `The house of ${me} is gone from the throne of ${w.us}, and the new one has asked to see the tax roll. ${a[5] === LAST.Stood || a[5] === LAST.Arrested ? `It is in good order. ${c} brought it herself.` : `Lord ${h} brought it, and explained the lake.`}`
    }
    return `Nobody ever decided about the roll. The lake near ${town} went on paying, Lord ${h} went on forgetting, and ${c} went on measuring ${w.us}, a field at a time, for nobody.`
  },

  epitaph(w, out, run) {
    const { c, h } = who(w, run.data), last = run.data[5]
    if (out === OUT.Struck) return `${cap1(w.he)} tried to arrest Lord ${h}, and was a day late.`
    if (last === LAST.Stood) return `${cap1(w.he)} let ${c} measure the crown’s own fields, and paid for the difference.`
    if (last === LAST.Arrested) return `${cap1(w.he)} broke Lord ${h} over a third of an estate.`
    if (last === LAST.Settled) return `${cap1(w.he)} left ${w.us} half of a true roll.`
    if (last === LAST.Tried) return `${cap1(w.he)} let the court have ${c}, who had been right.`
    return ''
  },

  primer: '**The reformer.** An able ruler, great families with more sons than lands, and a tax clerk who has measured a lord’s estate and found it too large. Measuring everything costs the towns a levy and wins Authority; settling it over dinner costs gold and calms the lords; sending the clerk home costs nothing at once. Some years later the lords ask for the clerk to be tried. You can stand by her, arrest the lord (he commands the household horse, so it may fail and cost the crown), sell half the truth for peace, or let the court have her.',
  persona: 'Cautious settles twice. Aggressive measures everything and arrests the lord. Greedy for Riches sends the clerk home, for Endure buys the lords. Always-defer lets the court try her, and the village goes on paying for the lake.',
}
