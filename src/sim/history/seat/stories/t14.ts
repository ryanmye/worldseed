// T14, the mandate lost: a realm where too much has gone wrong, and the one who sits on the palace steps and keeps count of it.
//
// Trigger   within SPAN years the realm has met KINDS or more kinds of ill (one fewer with hunger or sickness), all from the record: one of nature (famine, sickness, flood,
//           earthquake, drought, a failed summer) and one of the crown's own (a war lost, soldiers unpaid or debts refused, a rising)
// 0 The cord            somebody ties a knot for each, and one small one that is not explained: go down and answer / open the granaries /
//                       put them out of the city / leave them there
// 1 Another knot        the next ill the record brings (NEXT years on or later): how many now sit on the steps follows from the answer
// 2 No new knot         or QUIET years without one: ask about the small knot / give them the granaries / put the cord away
// Payoff    the cord put away, or the ruler dead under it, or the house gone. What the small knot was is told only to a ruler who asks.
//
// data: 0 a woman, 1 cards whose answer was read, 2 the option taken at 0 (its key), 3 the one at 1 (0 none), 4 the one at 2 (0 none),
// 5-7 the new ill: kind, year, town, 8 an heir's birth year (0), 9 a woman, 10 the year of the last ill,
// 11 how many ills at the start, 12 on: kind, year, town of each
import { DecisionKind, EventType, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'
import { canPay, cap1, lawHeir, listed, num, outsider, pay, years } from './realm.ts'

// (a flood that drowned nobody to speak of, or a tremor, is not a knot)
const FLOOD = 0.02, QUAKE = 6.5
const SPAN = 12, KINDS = 4, NEXT = 2, QUIET = 6, HOLD = 2, MOST = 5
const Ill = { Famine: 1, Sickness: 2, Flood: 3, Quake: 4, Drought: 5, Winter: 6, Defeat: 7, Unpaid: 8, Default: 9, Rising: 10 } as const
const OUT = { Asked: 1, Keys: 2, Drawer: 3, Under: 4, Between: 5 } as const
/** Of nature's kinds (the others are the crown's own). */
const natural = (k: number): boolean => k <= Ill.Winter
/** Kinds counted as one: the crown's money. */
const family = (k: number): number => (k === Ill.Default ? Ill.Unpaid : k)
const EVENTS: Readonly<Record<number, number>> = {
  [EventType.Famine]: Ill.Famine, [EventType.Epidemic]: Ill.Sickness, [EventType.CityStricken]: Ill.Sickness, [EventType.Flood]: Ill.Flood,
  [EventType.Tsunami]: Ill.Flood, [EventType.Earthquake]: Ill.Quake, [EventType.DroughtBegan]: Ill.Drought, [EventType.VolcanicWinter]: Ill.Winter,
}

/** What has gone wrong in the realm after year `since`: the gravest of each kind (the largest town it struck), oldest first. */
function ills(v: StoryView, since: number): [number, number, number][] {
  const { s, ps, p, year } = v, best = new Map<number, [number, number, number]>()
  const put = (k: number, y: number, town: number) => {
    const b = best.get(family(k))
    if (!b || (town >= 0 && s.pop[town] > (b[2] >= 0 ? s.pop[b[2]] : 0))) best.set(family(k), [k, y, town])
  }
  for (let e = s.events.length - 1; e >= 0 && s.events[e].year > since; e--) {
    const x = s.events[e], id = x.settlement
    if (id < 0) continue
    const k = EVENTS[x.type]
    if (k !== undefined) { if ((x.type === EventType.Flood && (x.extra ?? 0) < FLOOD) || (k === Ill.Quake && (x.extra ?? 0) < QUAKE)) continue; if (id < ps.polity.length && ps.polity[id] === p && !s.outpost[id]) put(k, x.year, id) }
    else if (x.type === EventType.Revolt && x.other === v.cap) put(Ill.Rising, x.year, id)
    else if (x.type === EventType.CrownDefault && x.value === p) put(Ill.Default, x.year, -1)
  }
  if (v.R.lost[p] > since) put(Ill.Defeat, v.R.lost[p], -1)
  if (s.fin && p < s.fin.pcap && s.fin.unpaid[p] >= 1 && !best.has(Ill.Unpaid)) put(Ill.Unpaid, year, -1)
  return [...best.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0])
}

/** Reads the answer to the last card into the data (once). */
function answer(run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[1] >= n) return
  a[1] = n
  const c = run.cards[n - 1]
  a[2 + c.stage] = c.failed ? K.StoryWait : c.key
}

/** An ill, as somebody would name it who had been there. */
function knot(w: StoryWords, k: number, year: number, town: number): string {
  const at = town >= 0 ? w.town(town) : w.us
  switch (k) {
    case Ill.Famine: return `the hunger at ${at} in ${year}`
    case Ill.Sickness: return `the sickness at ${at} in ${year}`
    case Ill.Flood: return `the water at ${at} in ${year}`
    case Ill.Quake: return `the earthquake at ${at} in ${year}`
    case Ill.Drought: return `the drought that came to ${at} in ${year}`
    case Ill.Winter: return `the summer that never came in ${year}`
    case Ill.Defeat: return `the war lost in ${year}`
    case Ill.Default: return `the debts the crown walked away from in ${year}`
    case Ill.Rising: return `the rising at ${at} in ${year}`
  }
  return 'the soldiers who have not been paid'
}

/** The new ill, as news. */
function news(w: StoryWords, k: number, town: number): string {
  const at = town >= 0 ? w.town(town) : w.us
  switch (k) {
    case Ill.Famine: return `There is no bread at ${at}`
    case Ill.Sickness: return `There is sickness at ${at}`
    case Ill.Flood: return `The water has been through ${at}`
    case Ill.Quake: return `The ground has shaken at ${at}`
    case Ill.Drought: return `The wells are failing round ${at}`
    case Ill.Winter: return 'There has been no summer this year'
    case Ill.Defeat: return 'Another war is lost'
    case Ill.Default: return 'The crown has stopped paying its debts'
    case Ill.Rising: return `${at} has risen against the crown`
  }
  return 'The soldiers have not been paid'
}

export const story: StoryDef = {
  id: 14, key: 'mandate', kind: DecisionKind.StoryRealm, ready: true, drama: 8, cool: 90, maxYears: 30,

  begin(v) {
    const { year, R, r } = v
    if (v.house < 0 || year - R.rAcc[r] < 2 || year - R.rBorn[r] < 16) return null
    const xs = ills(v, year - SPAN)
    if (xs.length < KINDS - (xs.some((x) => x[0] <= Ill.Sickness) ? 1 : 0) || !xs.some((x) => natural(x[0])) || !xs.some((x) => !natural(x[0])) || xs[xs.length - 1][1] < year - 1) return null
    const kept = xs.length <= MOST ? xs : xs.slice(-MOST)
    return {
      data: [((r * 17 + year) >> 1) & 1, 0, 0, 0, 0, 0, 0, -1, 0, 0, kept[kept.length - 1][1], kept.length, ...kept.flat()],
      card: { stage: 0, options: [
        // (merge r5: 11 of 13 went down, for nothing: a ruler who has owned to each fault loses Authority by it, beside the ten years)
        { key: K.StoryTake, orders: [], effects: [['reclaim'], ['defer', 0.9]] },
        ...(canPay(v) ? [pay(v)] : []),
        { key: K.StoryExile, orders: [[OrderKind.Levy, v.p, -1]] },
        { key: K.StoryWait, orders: [], effects: [['defer', 0.5]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1], { year } = v
    answer(run)
    // (soldiers unpaid from the start are one long knot, never a new one)
    let owed = false
    for (let i = 0; i < a[11]; i++) if (family(a[12 + i * 3]) === Ill.Unpaid) owed = true
    const fresh = ills(v, last.year).filter((x) => x[0] !== Ill.Unpaid || !owed)
    if (v.r !== run.reign) return { end: fresh.length > 0 && last.stage < 2 ? OUT.Under : OUT.Between }
    if (last.stage === 2) return year < last.year + HOLD ? null : { end: a[4] === K.StoryProbe ? OUT.Asked : a[4] === K.StoryRaise ? OUT.Keys : OUT.Drawer }
    if (year < last.year + NEXT) return null
    const h = lawHeir(v, 6), xs = ills(v, last.year)
    a[8] = h ? h[0] : 0; a[9] = h ? h[1] : 0
    if (xs.length > 0) a[10] = Math.max(...xs.map((x) => x[1]))
    if (last.stage === 0 && fresh.length > 0) {
      const x = fresh[fresh.length - 1], promised = a[2] === K.StoryTake
      a[5] = x[0]; a[6] = x[1]; a[7] = x[2]
      return { card: { stage: 1, options: [
        // (who has said that he would answer cannot only come down again: the promise is called in)
        ...(promised ? [] : [{ key: K.StoryTake, orders: [], effects: [['reclaim']] } as StoryOption]),
        ...(canPay(v) ? [pay(v)] : []),
        ...(promised || !canPay(v) ? [{ key: K.StoryGuard, orders: [[OrderKind.Levy, v.p, -1]] } as StoryOption] : []),
        ...(h ? [{ key: K.StoryNameHeir, orders: [[OrderKind.Designate, v.p, h[0]]], effects: [['defer', 0.4]] } as StoryOption] : []),
        { key: K.StoryWait, orders: [], effects: [['defer', promised ? 1.5 : 1]] },
      ] } }
    }
    if (year < Math.max(a[10], last.year) + QUIET) return null
    return { card: { stage: 2, options: [
      { key: K.StoryProbe, orders: [], effects: [['reclaim']] },
      ...(canPay(v) ? [{ key: K.StoryRaise, orders: [[OrderKind.Placate, v.p, -1]], effects: [['defer', 0.4]] } as StoryOption] : []),
      { key: K.StoryWait, orders: [], effects: [['defer', 0.3]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const x = outsider(w, 14, a[0] === 1), X = x.name, me = w.name, home = homeOf(w, a), heir = a[8] > 0 ? w.kin(a[8], a[9] === 1) : ''
    if (stage === 0) {
      const ks: string[] = []
      for (let i = 0; i < a[11]; i++) ks.push(knot(w, a[12 + i * 3], a[13 + i * 3], a[14 + i * 3]))
      const all = `${cap1(listed(ks))}.`
      return {
        title: `The cord: ${X} of ${home}`,
        situation: w.pick(1, [
          `${X} used to weigh grain at ${home}. This spring ${x.he} ${home === w.capital ? 'walked across the city' : `walked to ${w.capital}`}, sat down on the palace steps, and took out a long cord with knots in it. ${cap1(x.he)} will tell anyone what they are. ${all} There is a small one after those, and when people ask about it ${x.he} shakes ${x.his} head. ${cap1(x.he)} says that ${x.he} is waiting for somebody to come down.`,
          `${X} of ${home} counted sacks for the crown until there were no sacks. The palace guards took ${x.him} for a beggar, and dropped a coin in ${x.his} lap. ${cap1(x.he)} gave it back. ${cap1(x.he)} is not begging, ${x.he} is counting, on a cord, one knot at a time. ${all} That makes ${num(a[11])}, and one small knot at the end that ${x.he} will not explain. By evening forty people were sitting on the steps with ${x.him}.`,
          `Somebody has been sitting on the palace steps for nine days. The guards know ${x.him} by now: ${X}, a corn-weigher from ${home}, with a knotted cord. They can say it by heart, and they do, at the table, when they think nobody is listening. ${all} And then a small one. ${X} says only that it is ${x.his} own, and that it can wait.`,
        ]),
        options: {
          [K.StoryTake]: { label: 'Go down, sit on the step, and answer for each knot', likely: `The council is against it. ${me} takes the blame in person, and with it the rule: afterwards nobody can say that somebody else decides. A ruler who has admitted fault is easier to push, and is asked for more.`, came: () => `${me} sat on the step until dark and answered for every knot but the small one; “ask me that one in a good year,” ${X} said` },
          [K.StoryBuy]: { label: 'Open the crown’s granaries, and pay what is owed', likely: `It costs half a year’s revenue, and the towns grow quieter. ${X} asked for somebody, not for something, and may stay where ${x.he} is.`, came: (ok) => ok ? `the granaries were opened, and ${X} ate the bread, thanked the baker, and went back to the steps` : `the granaries were opened, and ${X}, who knew about such things, could see the floor from the door` },
          [K.StoryExile]: { label: `Have ${X} put out of the city, and the gates watched`, likely: `The steps are clear by morning. The towns pay for the watch. A cord is an easy thing to copy.`, came: () => `${X} was walked to the gate and told not to come back, and ${x.he} tied something in the cord before ${x.he} went` },
          [K.StoryWait]: { label: `Leave ${X} on the steps`, likely: `${cap1(x.he)} harms nobody. Everyone who has business with the crown will have to walk round ${x.him}, and hear.`, came: () => `the palace began to use the side door` },
        },
      }
    }
    if (stage === 1) {
      const then = a[2] === K.StoryTake ? `${X} tied the knot on the palace steps, and then sent the end of the cord up to ${me} by a guard. The message with it was that ${me} had said ${w.he} would answer. There are some hundreds on the steps, and they are quiet, because last time somebody came.`
        : a[2] === K.StoryBuy ? `${X} tied the knot and moved up a step to make room. The people who had bread from the crown’s granaries once are back to ask whether they may have it again, and they have brought their neighbours.`
          : a[2] === K.StoryExile ? `${X} has not been seen since ${x.he} was put out of the city, but this morning there was a knotted cord on every gate of ${w.capital}. They are all the same length. They all have the small knot at the end.`
            : `${X} tied the knot without looking down. The steps are full now, and so is the square. The side door has been found. Nobody shouts, and the captain of the guard has said that he would feel better if they did.`
      return {
        title: `Another knot: ${w.ruler}`,
        situation: `${news(w, a[5], a[7])}. ${then}`,
        options: {
          [K.StoryTake]: { label: a[2] === K.StoryExile ? `Send for ${X}, and go to the gate to meet ${x.him}` : 'Go down to them', likely: `${me} rules in person, and is blamed in person. It is later than it might have been, and everyone knows it.`, came: () => `${me} came out by the front, and the noise stopped, and ${X} held out the cord for ${w.him} to read with ${w.his} fingers` },
          [K.StoryBuy]: { label: 'Send carts before anyone asks for them', likely: 'Half a year’s revenue, on the roads by the end of the week. The next knot will cost the same.', came: (ok) => ok ? `the carts were on the road by the end of the week, and ${X} was seen to stop with the knot half tied` : 'the carts were ordered, and there was nothing to put in them' },
          [K.StoryGuard]: { label: 'Make the towns that have send to the towns that have not', likely: 'It feeds people and it keeps a promise. The towns that have will call it a tax, because it is one.', came: () => `grain went from town to town under guard, and in ${w.capital} ${X} was asked by both sides whether this was a knot` },
          [K.StoryNameHeir]: { label: `Show them ${heir}, and name ${w.pronouns(a[9] === 1).him} heir`, likely: `They will have somebody to hope for. Some of them will begin hoping at once, and ${me} will be the one they are hoping past.`, came: () => `${heir} was brought out and named, and the square cheered for the first time in years, and ${me} stood beside it` },
          [K.StoryWait]: { label: 'Say that these things happen to every realm', likely: `It is true, and it has never yet helped.${a[2] === K.StoryTake ? ` ${me} sat on that step and said something else.` : ''}`, came: () => `the crown let it be known that such things happen everywhere, and people brought chairs` },
        },
      }
    }
    return {
      title: `No new knot: ${X}`,
      situation: `${w.pick(2, [
        `${a[2] === K.StoryExile ? `${X} has come back, and nobody at the gate could remember the order.` : `There are only four or five people on the steps these days, and one of them is asleep.`} It is ${years(w.year - a[10])} since ${X} had anything to tie. This morning ${x.he} asked the guard whether ${me} would like to have the cord. ${cap1(x.he)} is thinking of going home${home === w.capital ? '' : ` to ${home}`}, to see whether the scales still work.`,
        `The cord has not grown. ${a[2] === K.StoryExile ? `${X} walked in through the gate ${x.he} was put out of, and was wished good morning.` : `${X} has taken to mending baskets, to have something to do with ${x.his} hands.`} Today ${x.he} sent the cord in to ${me}, coiled up in one of them. ${cap1(x.he)} would like the basket back.`,
      ])} The small knot is still there, at the end.`,
      options: {
        [K.StoryProbe]: { label: 'Ask about the small knot, in front of everyone', likely: `Nobody saves a thing like that for years because it is pleasant to hear. Those at court who would rather not know will remember who asked.`, came: () => `${X} said that it was for the day ${x.he} had first come to the palace, with word of ${home === w.capital ? 'the lower streets' : home} while there was still time to help, and had been told at the door to come back on a market day` },
        [K.StoryRaise]: { label: `Fill the granaries, and give ${X} the keys`, likely: `It costs half a year’s revenue. ${X} will count everything, and will say out loud what is missing.`, came: (ok) => ok ? `${X} hung the cord on the inside of the granary door, and sent back the first cart for being short` : `${X} was given the keys, opened the doors, and sent word that there was nothing to lock up` },
        [K.StoryWait]: { label: 'Thank them, and put the cord in a drawer', likely: 'It is over, and everyone may stop thinking about it. That is also what the drawer is for.', came: () => `the cord went into a drawer with some old treaties, and ${X} went home with the basket` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, x = outsider(w, 14, a[0] === 1), X = x.name, me = w.name
    const did = run.cards[0]?.key ?? 0
    const small = did === K.StoryTake ? `The small knot had been left for a better day, and ${X} never did say what it was.` : 'Nobody had ever asked what the small knot was for.'
    switch (out) {
      case OUT.Asked: return `${me} had the clerk who had kept the door found, and he turned out to have been following an order. It was the crown’s order, and an old one, and ${me} read it out and tore it up. ${X} went home without the cord. There was no more to count, ${x.he} said, and somebody had come down.`
      case OUT.Keys: return `${X} kept the granaries of ${w.us} for the rest of ${x.his} working life, and was hated by every miller in it. The cord stayed on the inside of the door. Once ${x.he} asked ${me} whether ${w.he} did not want to know about the small knot, and ${me} said that ${w.he} thought ${w.he} could guess.`
      case OUT.Drawer: return `The bad years of ${w.us} went into the drawer with the cord, every knot of them. ${did === K.StoryTake ? `People remembered that ${me} had once sat on the step until dark.` : 'The steps were scrubbed.'} ${small}`
      case OUT.Under: return `${me} died with the cord still growing. ${did === K.StoryTake ? `They let the ruler’s bier go down by the front steps, and ${X} stood up for it.` : did === K.StoryExile ? `On the day of the burial there was a cord on every gate, with one knot more than the day before.` : `The burial had to go out by the side door, as there were people on the steps.`} The next ruler of ${w.us} was asked on the first morning whether ${X} should be moved.`
      case OUT.Between: return `${me} died in a year without a knot. ${did === K.StoryTake ? `${X} came to the burial and put the end of the cord in the grave, and cut it there.` : `${X} went on sitting on the steps for a week, and then went home, since the one ${x.he} had been waiting for would not be coming down.`} ${small}`
      case End.Swept: return `The house of ${me} lost ${w.us} with the cord still lying on the palace steps. ${did === K.StoryTake ? `${me} had answered for every one of them, and it had not been enough. ${X} said that it had not been nothing.` : did === K.StoryBuy ? 'Bread had been given out, and eaten. Nobody could remember being spoken to.' : did === K.StoryExile ? `${X} walked back in through an open gate, and sat down on the steps again to wait for the next one.` : `The people on the steps had not lifted a hand. They had only stopped getting up when the ruler went by.`}`
    }
    return `Some years were good and some were bad, and ${X} grew too old to tell them apart by touch. ${cap1(x.he)} left the cord on the palace steps one evening, and in the morning somebody had used it to tie up a goat. ${small}`
  },

  epitaph(w, out, run) {
    const did = run.cards[0]?.key ?? 0, He = cap1(w.he)
    if (out === OUT.Asked) return `${He} asked what the small knot was for.`
    if (did === K.StoryTake) return `In the bad years ${w.he} came down and sat on the step.`
    if (out === OUT.Keys) return `${He} gave the keys of the granaries to someone who could count.`
    if (out === OUT.Under) return did === K.StoryExile ? `${He} had the counting stopped, and the count went on.` : `${He} died with too much gone wrong, and people were counting.`
    return ''
  },

  primer: '**The cord on the palace steps.** When famine, sickness or some other blow of nature falls in the same dozen years as a lost war, unpaid soldiers or a rising, somebody comes to the palace steps and keeps count. Each knot is a thing that really happened to your realm, and the next real one brings the next card; six years without one brings a gentler card. Going down in person restores all Authority and leaves the throne less safe for ten years; bread costs coin; clearing the steps costs the towns; leaving it costs Authority. What the small knot is for is told only to a ruler who asks.',
  persona: 'Cautious opens the granaries, later names an heir. Aggressive clears the steps. Always-defer uses the side door and puts the cord in a drawer. Greedy for Endure pays while the treasury allows it, and goes down in person only when much Authority is lost already or the throne is safe enough to bear ten uneasy years.',
}

/** Where the one with the cord comes from: the town of the first blow of nature. */
function homeOf(w: StoryWords, a: readonly number[]): string {
  for (let i = 0; i < a[11]; i++) if (natural(a[12 + i * 3]) && a[14 + i * 3] >= 0) return w.town(a[14 + i * 3])
  return w.capital
}
