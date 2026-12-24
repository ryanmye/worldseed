// T10, the poisoned chalice: a crown come by in a bad year, and the magnate who stepped back to let you have it.
//
// Trigger   a grown ruler of the realm's own accedes amid TROUBLES or more of its troubles (realm.ts: default, empty treasury, unpaid
//           soldiers, a war lost or on, a predecessor who reigned briefly or fell, a disputed succession)
// 0 The crown nobody wanted  the year of the accession, in place of the Crisis card: pay (or borrow) / share the purse / collect
// 1 The cup tastes better    from MEND years on, when the troubles that can be mended mostly are: the magnate remembers who stepped aside
// 2 The same cup             after LONG years, when they are not: the magnate offers to take the weight
// 3 The coat left behind     LATER years on, if the magnate was given the credit or the weight, or was refused and nothing mended: now the
//                            crown itself
// Payoff    HOLD years after the magnate was answered; or the reign ends, the crown better or worse than it was; or the house falls.
//
// data: 0 the magnate is a woman, 1 the troubles at the start, 2 the years the ruler before reigned (-1 none), 3 the option taken at 0
// (its key), 4 the troubles at the last card, 5 an heir's birth year (0) and 6 a woman, 7 this card's gift is a loan (1), 8 cards whose
// answer was read, 9 the year the magnate was answered (0), 10 how (the key), 11 the reign's end was violent, 12 the troubles at the end,
// 13 the crown was fought over: seized, or its succession disputed,
// 14 the magnate was refused at 2
import { AccessionHow, DecisionKind, EventType, OrderKind, ReignEnd, SeatOptionKey as K } from '../../../../contract.ts'
import { End, type CardWords, type OptionWords, type StoryDef, type StoryOption, type StoryRun, type StoryWords } from './types.ts'
import { asCrowned } from './blood.ts'
import { MENDABLE, Trouble, before, canPay, cap1, count, lawHeir, listed, outsider, ownRuler, pay, payOrBorrow, troubles, years } from './realm.ts'

const TROUBLES = 3, MEND = 4, LONG = 8, LATER = 5, HOLD = 4
const OUT = { Kept: 1, Lent: 2, Bitter: 3, Better: 4, Arrested: 5, Heir: 6 } as const
const T = Trouble

/** Reads the answer to the last card into the data (once). */
function answer(run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[8] >= n) return
  a[8] = n
  const c = run.cards[n - 1]
  if (c.stage === 0) { a[3] = c.key; return }
  if (c.key === K.StoryWait || c.key === K.StoryEntrust || c.key === K.StoryGuard || c.failed) return // (refused, the magnate waits to see whether the realm mends)
  a[9] = c.year; a[10] = c.key
}

/** What the realm's books say, for the opening. */
function woes(w: StoryWords, m: number, reigned: number): string {
  const xs: string[] = []
  if (m & T.Default) xs.push('The crown had stopped paying its debts')
  else if (m & T.Empty) xs.push('The treasury held a list of what it owed, and nothing else')
  if (m & T.Unpaid) xs.push('The soldiers had not had their wages')
  if (m & T.War) xs.push(m & T.Lost ? 'One war was lost and another was still going on' : 'There was a war on')
  else if (m & T.Lost) xs.push('The last war was lost')
  if (w.before !== '' && reigned >= 0 && m & (T.Short | T.Violent)) {
    xs.push(m & T.Short ? `${w.before} had worn it for ${years(reigned)}${m & T.Violent ? ', and had not ended quietly' : ''}` : `${w.before} had not ended quietly`)
  }
  if (m & T.Disputed && xs.length < 3) xs.push('Half the court had quarrelled over whose it was')
  return `${xs.slice(0, 4).join('. ')}.`
}

/** The troubles of `was` that are gone in `now`, said plainly. */
function mended(was: number, now: number, then = false): string {
  const xs: string[] = [], gone = was & ~now, is = then ? 'was' : 'is'
  if (gone & T.Unpaid) xs.push(`the soldiers ${then ? 'were' : 'are'} paid`)
  if (gone & (T.Default | T.Empty) && !(now & (T.Default | T.Empty))) xs.push(`there ${is} coin in the treasury`)
  if (gone & T.War) xs.push(`the war ${is} over`)
  else if (gone & T.Lost && !(now & T.War)) xs.push(`nobody ${then ? 'talked' : 'talks'} about the lost war`)
  return xs.length > 0 ? cap1(listed(xs)) : then ? 'Fewer people were shouting at the door' : 'Nothing has fallen down for some years'
}

function still(now: number): string {
  const xs: string[] = []
  if (now & T.Unpaid) xs.push('the soldiers are owed their wages')
  if (now & T.Default) xs.push('no lender will open the door')
  else if (now & T.Empty) xs.push('the treasury is a list of debts')
  if (now & T.War) xs.push('there is a war on')
  else if (now & T.Lost) xs.push('the last war was lost')
  return cap1(listed(xs))
}

export const story: StoryDef = {
  id: 10, key: 'chalice', kind: DecisionKind.StoryCrown, ready: true, drama: 6, cool: 80, maxYears: 28,

  begin(v) {
    const { R, r, year } = v
    if (R.rAcc[r] !== year || v.house < 0 || year - R.rBorn[r] < 16 || !ownRuler(v)) return null
    const m = troubles(v)
    if (count(m) < TROUBLES || (m & MENDABLE) === 0) return null
    const q = before(v), [orders, loan] = payOrBorrow(v)
    return {
      data: [((r * 31 + year) >> 1) & 1, m, q >= 0 ? R.rEnd[q] - R.rAcc[q] : -1, 0, m, 0, 0, loan, 0, 0, 0, 0, 0, m & T.Disputed || R.rHow[r] === AccessionHow.Usurped ? 1 : 0, 0],
      card: { stage: 0, replaces: v.s.events.slice(v.from).some((x) => x.type === EventType.SuccessionCrisis && x.value === v.p) ? [DecisionKind.Crisis] : undefined, options: [
        { key: K.StoryBuy, orders },
        { key: K.StoryShare, orders: [], effects: [['defer', 0.8]] },
        // (merge r5: 14 of 16 took this one: the towns' grievance now goes to the magnate, and costs more Authority than the purse)
        { key: K.StoryGuard, orders: [[OrderKind.Levy, v.p, -1]], effects: [['defer', 1.1]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, last = run.cards[run.cards.length - 1]
    answer(run)
    if (v.r !== run.reign) {
      const c = v.R.rCause[run.reign]
      a[11] = c === ReignEnd.Natural || c === ReignEnd.Plague ? 0 : 1
      a[12] = troubles(v) & MENDABLE
      return { end: a[9] > 0 && a[10] === K.StoryNameHeir && v.R.rBorn[v.r] === a[5] ? OUT.Heir : count(a[12]) < count(a[1] & MENDABLE) ? OUT.Better : OUT.Bitter }
    }
    if (a[9] > 0) return v.year < a[9] + HOLD ? null : { end: a[10] === K.StoryBreak ? OUT.Arrested : OUT.Kept }
    if (last.stage === 3) return { end: OUT.Lent }
    const now = troubles(v) & MENDABLE, h = lawHeir(v, 3)
    a[14] = last.stage === 2 && last.key === K.StoryGuard ? 1 : 0
    const ask = (stage: number, options: (StoryOption | null)[]) => { a[4] = now; a[7] = 0; if (h) { a[5] = h[0]; a[6] = h[1] } return { card: { stage, options: options.filter((x) => x !== null) } } }
    const name: StoryOption | null = h ? { key: K.StoryNameHeir, orders: [[OrderKind.Designate, v.p, h[0]]], effects: [['ease', 0.8]] } : null
    if (last.stage === 0) {
      if (v.year < run.start + MEND) return null
      if (count(now) <= 1 && count(now) < count(a[1] & MENDABLE)) return ask(1, [
        { key: K.StoryTake, orders: [], effects: [['reclaim']] }, name, canPay(v) ? pay(v) : null, { key: K.StoryWait, orders: [], effects: [['defer', 1]] },
      ])
      if (v.year < run.start + LONG || now === 0) return null
      return ask(2, [
        { key: K.StoryGuard, orders: [[OrderKind.Levy, v.p, -1]] },
        { key: K.StoryBreak, orders: [[OrderKind.Purge, v.p, -1]], effects: [['ease', 0.4]] },
        { key: K.StoryEntrust, orders: [], effects: [['defer', 1.8]] },
      ])
    }
    if ((last.failed && last.key === K.StoryBreak) || v.year < last.year + LATER) return null // (the magnate struck first: the throne falls within the year)
    if (last.key === K.StoryGuard && count(now) < count(a[4])) { a[9] = last.year; a[10] = last.key; return { end: OUT.Kept } } // (the squeeze worked)
    return ask(3, [{ key: K.StoryTake, orders: [], effects: [['reclaim']] }, name, { key: K.StoryWait, orders: [], effects: [['defer', 1.5]] }])
  },

  card(w, stage, a): CardWords {
    const x = outsider(w, 10, a[0] === 1), me = w.name, X = x.name, heir = w.kin(a[5], a[6] === 1)
    const nameHeir: OptionWords = {
      label: `Name ${heir} as heir, with ${X} for a witness`, likely: `${X} has been waiting for an empty chair. This fills it, and ${x.he} will have to hold the pen.`,
      came: () => `${X} signed as witness that ${heir} would follow ${me}, and pressed so hard that the pen broke`,
    }
    if (stage === 0) {
      const stood = a[13] ? `${X}, who has more spears than any of the claimants, had sat the quarrel out. When it was over ${x.he}` : `${X}, who has more spears than anyone in the hall and a royal grandmother, could have disputed it. Instead ${x.he}`
      const book = a[1] & (T.Default | T.Empty | T.Unpaid) ? 'the account book' : 'the letters from the border'
      return {
        title: `${a[13] ? 'What came with the crown' : 'The crown nobody wanted'}: ${w.ruler}`,
        situation: w.pick(1, [
          `${a[13] ? `${me} had to fight for the crown of ${w.us}, and was shown ${book} afterwards.` : `They brought ${me} the crown of ${w.us} on a tray, like a dish that somebody had sent back.`} ${woes(w, a[1], a[2])} ${stood} asked to read ${book}, closed ${a[1] & (T.Default | T.Empty | T.Unpaid) ? 'it' : 'them up again'} gently, and was the first to kneel.`,
          `${me} asked the clerk of the council of ${w.us} for the good news first. The clerk turned over a page, and then another. ${woes(w, a[1], a[2])} ${stood} knelt before anybody else did, gave ${me} a beautiful cloak, and went back to ${x.his} seat to watch.`,
          `The goldsmith has taken the crown of ${w.us} in again, to fit ${me}. ${woes(w, a[1], a[2])} ${stood} knelt, first of all of them. “Not this year,” ${x.he} told a friend at the door, not quite quietly enough.`,
        ]),
        options: {
          [K.StoryBuy]: a[7] === 1
            ? { label: 'Borrow, and pay the worst of it', likely: `If anyone will lend, the shouting stops for a while. The debt will have ${me}’s name on it, and not the last ruler’s.`, came: () => `the crown went looking for lenders, and ${me} signed for debts that ${w.he} had not made` }
            : { label: 'Pay the loudest of them now', likely: 'Half a year’s revenue is gone before the crowning feast. The lords and the towns stop shouting.', came: (ok) => ok ? `the loudest were paid first, and the crowning feast was mostly soup` : 'the chest was opened in front of the creditors, and there was not enough in it to pay the first' },
          [K.StoryShare]: { label: `Make ${X} keeper of the purse`, likely: `${cap1(x.he)} knelt first, so ${x.he} can carry something. ${cap1(x.he)} will share the blame. ${cap1(x.he)} will also have the purse.`, came: () => `${X} accepted the keys of the treasury with a sigh, and had a second set cut` },
          [K.StoryGuard]: { label: 'Send the collectors out again', likely: `The towns have paid once this year. They will pay again, and they will remember whose name was on the order. ${X} will be glad to listen to them about it.`, came: () => w.pick(6, [`the collectors went round ${w.us} a second time, with soldiers, and ${me}’s name was read out in every market`, `the second tax was brought in, a good part of it in hens, and nobody in the markets of ${w.us} needed telling whose tax it was`]) },
        },
      }
    }
    if (stage === 1) return {
      title: `The cup tastes better: ${X}`,
      situation: `${mended(a[1], a[4])}. ${w.pick(2, [
        `And ${X} has begun to remember the crowning differently. ${cap1(x.he)} stepped aside for ${me}, ${x.he} says, out of love for ${w.us}, and a thing that was only put down can be picked up again.`,
        `${X} came to look at the crown on its cushion last week, and stood there some time with ${x.his} head on one side. ${cap1(x.he)} asked the keeper whether it was heavy.`,
      ])} ${a[3] === K.StoryShare
        ? `${cap1(x.he)} has held the purse all this while, and when people in the market bless somebody for it, it is ${X} they bless.`
        : a[3] === K.StoryGuard ? `The towns that were made to pay twice have found somebody who will listen to them about it. ${X} keeps an open table on market days.`
          : `The lords who were paid to be quiet have been quiet, and are now dining with ${X}.`}`,
      options: {
        [K.StoryTake]: { label: `Thank ${X} before the whole court, and send ${x.him} home`, likely: `Everyone sees who rules in ${w.us}. ${X}’s friends will spend ten years hoping that ${me} stumbles.`, came: () => w.pick(5, [`${X} was thanked at such length that ${x.he} could not stay, and ${me} walked ${x.him} to the gate`, `${X} was given a gold chain and an escort home, and the escort was told not to come back without having seen ${x.him} go in`]) },
        [K.StoryNameHeir]: nameHeir,
        [K.StoryBuy]: { label: `Pay ${X} for stepping aside`, likely: `Then it was a sale, and it is finished. ${cap1(x.he)} may think of the price as a first payment.`, came: (ok) => ok ? `${X} was given lands for a kindness ${x.he} had not done, and a receipt was drawn up, which ${me} kept` : `there was less in the treasury than ${X} had been told, and ${x.he} said that ${x.he} could wait` },
        [K.StoryWait]: { label: `Let ${X} have the credit`, likely: `It costs nothing today. A person who is thanked for saving a realm begins to feel that ${x.he} owns it.`, came: () => `${me} said nothing, and by winter there was a song about how ${X} saved ${w.us}` },
      },
    }
    if (stage === 2) return {
      title: `The same cup, still full: ${w.ruler}`,
      situation: `${still(a[4])}. ${w.pick(3, [
        `${me} has grey in ${w.his} hair that was not there at the crowning. ${X} came by the garden door last night, with wine, and was very kind. ${cap1(x.he)} offered to take the weight: the purse, the soldiers, the letters. ${me} would keep the crown, naturally.`,
        `Nobody blames whoever wore it before; ${me} is the one they can see. ${X} says that it need not be so. ${cap1(x.he)} would take the purse and the soldiers and the blame, and ${me} could be ill for a year or two. ${cap1(x.he)} has already spoken to the doctors.`,
      ])}`,
      options: {
        [K.StoryGuard]: { label: 'Refuse, and squeeze the towns once more', likely: `The money may come in time, and so may the towns. If things are no better in five years, the towns will be on ${X}’s side.`, came: () => `${X} was shown out by the garden door, and the collectors went out by the front` },
        [K.StoryBreak]: { label: `Ask ${X} where the money went, in a locked room`, likely: `${a[3] === K.StoryShare ? `${cap1(x.he)} has had the purse, so it is a fair question.` : `${cap1(x.he)} has done well out of these years, and nobody has asked how.`} If ${x.he} hears of it first, it will be ${me}’s room that is locked.`, came: (ok) => ok ? `${X} was asked, for three days, and the answer filled two chests` : `${X} had been told of the question before ${x.he} was asked it, and came with ${x.his} spears to answer` },
        [K.StoryEntrust]: { label: `Let ${X} take the weight`, likely: `Somebody else lies awake. ${X} never does anything halfway, giving back least of all.`, came: () => `${X} took the purse, the soldiers and the letters, and ${me} slept until noon for the first time since the crowning` },
      },
    }
    return {
      title: `${X} asks for it`,
      situation: a[14] === 1 ? `The towns that were squeezed have sent a petition, with eleven seals on it. It thanks ${me} for keeping the crown of ${w.us} through the bad years, notes that they are still bad, and asks that ${X} now wear it. ${X} says that ${x.he} is as surprised as anybody. ${cap1(x.he)} has brought ${x.his} own cushion.` : w.pick(4, [
        `${X} asked for the crown of ${w.us} today. ${cap1(x.he)} did it pleasantly, after the soup, as one asks for a coat left at a friend’s house. ${cap1(x.he)} had only put it down, ${x.he} said. ${me} noticed that the guards at the door were looking at ${X} and not at the throne.`,
        `The petition has eleven seals on it. It thanks ${me} for keeping the crown of ${w.us} warm through the bad years, and proposes that ${X} now wear it on feast days, to begin with. ${X} says that ${x.he} is as surprised as anybody.`,
      ]),
      options: {
        [K.StoryTake]: { label: `Tell ${X} that the crown fits now`, likely: `${me} rules in ${w.his} own voice from that evening. ${X}’s friends have their answer, and their grievance.`, came: () => `${me} put the crown on, there at the table, and asked ${X} to pass the salt` },
        [K.StoryNameHeir]: nameHeir,
        [K.StoryWait]: { label: `Let ${X} have everything but the thing itself`, likely: `${X} rules ${w.us}. ${me} keeps the crown, and the room it is kept in.`, came: () => `${X} moved ${x.his} table into the council hall, and ${me} was told each evening what had been decided` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, x = outsider(w, 10, a[0] === 1), me = w.name, X = x.name, n = years(run.end - run.start)
    const it = a[13] ? 'a broken crown' : 'a crown nobody wanted'
    const did = run.cards[0]?.key ?? a[3]
    const first = did === K.StoryShare ? `${X} still had the second set of keys` : did === K.StoryGuard ? 'the towns still remembered who had made them pay twice' : 'some of the debts still had the old seal on them'
    switch (out) {
      case OUT.Kept: return a[10] === K.StoryBuy
        ? `${X} never asked for the crown again. ${me} had a receipt for it, and was known to take it out and read it. ${cap1(it)} had turned out to have a price after all.`
        : a[10] === K.StoryGuard ? `${X} went on visiting, and was given wine, and nothing else. ${me} had taken a ruined crown in ${run.start} and had not let go of it, and after ${n} even the towns had stopped expecting ${w.him} to.`
          : w.pick(7, [`${X} went home and bred horses. The crown that had come to ${me} ${a[13] ? 'in pieces' : 'on a tray'} had become, in ${n}, something worth stealing, and nobody had stolen it.`, `${X} came to the next feast, and the one after, and looked at the crown, and passed the bread. ${me} had been given ${n} of ${x.his} patience and had used them.`])
      case OUT.Arrested: return `${X} did not come back to court. ${cap1(x.he)} had been right about one thing: in ${run.start} it was a crown that would ruin somebody.`
      case OUT.Lent: return `${me} wore the crown of ${w.us} and ${X} ruled it. ${cap1(x.he)} had declined it when it was offered, collected it when it suited ${x.him}, and never once had to wear the thing.`
      case OUT.Heir: return `${me} had worn ${it} for ${n}, and at the end of it ${asCrowned(w, a[5], a[6] === 1)} took it up at once, with both hands. ${X} was a witness to that too.`
      case OUT.Better: return `${me} ${a[11] ? 'fell' : 'died'} after ${n}, and the crown went to the next head in better order than it had come: ${lower(mended(a[1], a[12], true))}. ${cap1(first)}. But this time there was somebody who wanted it.`
      case OUT.Bitter: return `${me} wore it for ${n}, and ${a[11] ? 'did not end quietly' : 'died tired'}. Nothing that was wrong with the crown of ${w.us} in ${run.start} had been put right, and ${first}. ${X} looked at the account book again, and again was the first to kneel.`
      case End.Swept: if (run.cards.some((c) => c.failed) && run.cards[run.cards.length - 1].key === K.StoryBreak) return `${X} had once knelt first for a crown that ${x.he} did not want yet. In the end ${me} sent for ${x.him} one day too late, and lost it ${n} after picking it up. ${cap1(x.he)} did not kneel that time.`
        return `The crown of ${w.us} passed out of the house ${n} after ${me} had taken it in ${run.start}, the bad year. ${cap1(first)}. ${X} was the first to kneel to whoever held it next; ${x.he} had had the practice.`
    }
    return `${X} grew old waiting for the crown to be worth having, and one winter stopped coming to look at it. ${me} never found out whether ${x.he} had meant it.`
  },

  epitaph(w, out, run) {
    const a = run.data, X = outsider(w, 10, a[0] === 1).name, He = cap1(w.he), it = a[13] ? 'a broken crown' : 'a crown nobody wanted'
    switch (out) {
      case OUT.Arrested: return `${He} took ${it}, and put ${X} in prison for wanting it.`
      case OUT.Kept: return `${He} took ${it}, and did not give it to ${X}.`
      case OUT.Lent: return `${He} took ${it}, and kept it warm for ${X}.`
      case OUT.Heir: case OUT.Better: return `${He} took ${it}, and left it in better order than ${w.he} found it.`
      case OUT.Bitter: return `${He} took ${it}, and found out why.`
    }
    return ''
  },

  primer: '**The crown nobody wanted.** A grown ruler takes the throne amid at least three troubles (debts, unpaid soldiers, a lost war, a predecessor who fell). A magnate who could have disputed the crown kneels instead, and waits. How you find the first money (pay or borrow, give the magnate the purse, tax the towns again) colours what follows. If the realm’s troubles are mended within a few years the magnate comes back for the credit; if they are not, to take over. Whoever is given the credit or the weight asks for the crown itself five years later. What mends the troubles is your ordinary play: coin in the treasury, soldiers paid, no war.',
  persona: 'Cautious pays, or shares the purse and later names an heir. Aggressive taxes, then thanks the magnate and sends them home, or arrests. Refusing the magnate in a realm still in trouble works only if the treasury and the wars are put right within five years. Always-defer gives away the purse, the credit and in the end the rule. Greedy for Endure pays first and keeps the magnate out: every step the magnate is given costs Authority.',
}

const lower = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1)
