// T19, the co-victors: two realms that beat the same foe, and one drum.
//
// Trigger   a war of ours has ended, not lost, in the last LATE years, and a realm on our border that we know, at peace with us, fought the same foe within NEAR
//           years of it, or is our ally. The foe left a war drum behind, and a captain of theirs would like to take it home
// 0 One drum         have it turn about / give it, and pay our own soldiers for it / keep it / marry the two houses over it
// 1 what came of it  NEXT years on, by the answer: the drum is late / they won the war alone, it seems / the captain is back with an
//                    escort / the wedding (or the refusal): let it go / pay / arm the border / fetch it with an army
// Payoff    the two realms after it, as the sim has it: a war (won, lost, neither), peace for HOLD years, the neighbour gone, the ruler dead.
//           Only the player's answers bring the war order; a war the sim makes by itself is told as one.
//
// data: 0 the captain is a woman, 1 cards whose answer was read, 2 the option taken at 0 (its key), 3 the neighbour, 4 the foe, 5 they
// fought (1) or only stood by us (0), 6 the option taken at 1 (0 none), 7 the war between us (its id + 1), 8 married (1)
import { DecisionKind, OrderKind, OrderReason, SeatOptionKey as K, WarOutcome } from '../../../../contract.ts'
import { orderCheck } from '../../orders/system.ts'
import { allied } from '../../polity/bonds.ts'
import { atWar } from '../../polity/formation.ts'
import { relIdx } from '../../polity/relations.ts'
import { End, unbuilt, type CardWords, type StoryDef, type StoryOption, type StoryOrder, type StoryRun, type StoryView } from './types.ts'
import { canPay, cap1, outsider, years } from './realm.ts'

const LATE = 2, NEAR = 8, NEXT = 5, HOLD = 5
const OUT = { Friends: 1, Cold: 2, Won: 3, Lost: 4, Neither: 5, Gone: 6, Died: 7 } as const

/** p met q's people. */
function known(v: StoryView, q: number): boolean {
  const c = v.ps.pCapital[q], k = c >= 0 ? v.s.people[c] : -1
  return k >= 0 && (k === v.k || v.s.know.contact[v.k * v.s.know.P + k] >= 0)
}

/** The largest neighbour who beat the same foe, or stood by us: [neighbour, foe, fought], or null. */
function partner(v: StoryView): [number, number, number] | null {
  const { ps, p, year } = v
  let best: [number, number, number] | null = null
  for (let w = ps.wAtt.length - 1; w >= 0; w--) {
    const a = ps.wAtt[w], d = ps.wDef[w], end = ps.wEnd[w]
    if ((a !== p && d !== p) || end < year - LATE || end > year) continue
    const foe = a === p ? d : a, o = ps.wOutcome[w]
    if (a === p ? o === WarOutcome.DefenderGains : o !== WarOutcome.WhitePeace && o !== WarOutcome.DefenderGains) continue
    for (const q of ps.alive) {
      if (q === p || q === foe || ps.pEnded[q] >= 0 || atWar(ps, p, q) || relIdx(ps, p, q) < 0 || ps.relEdges[relIdx(ps, p, q)].length === 0 || !known(v, q)) continue
      let fought = 0
      for (let j = 0; j < ps.wAtt.length; j++) if (((ps.wAtt[j] === q && ps.wDef[j] === foe) || (ps.wDef[j] === q && ps.wAtt[j] === foe)) && (ps.wEnd[j] < 0 || ps.wEnd[j] >= end - NEAR)) fought = 1
      if (fought === 0 && !allied(ps, p, q)) continue
      if (best === null || fought > best[2] || (fought === best[2] && ps.pPop[q] > ps.pPop[best[0]])) best = [q, foe, fought]
    }
  }
  return best
}

const married = (v: StoryView, q: number): boolean => v.R.mActive.some((m) => (v.R.mA[m] === v.p && v.R.mB[m] === q) || (v.R.mA[m] === q && v.R.mB[m] === v.p))

/** Reads the answer to the last card into the data (once). */
function answer(run: StoryRun): void {
  const a = run.data, n = run.cards.length
  if (a[1] >= n) return
  a[1] = n
  const c = run.cards[n - 1]
  a[c.stage === 0 ? 2 : 6] = c.failed && c.key === K.StoryBuy ? K.StoryWait : c.key
}

/** The story, whole and tested, but not in play: 3 begun in 32 seats of 300 years, all on seed 1 (THRONE_STORIES_SPLIT.md asks for 0.4 a seat
 * or two seeds). To play it, export this one as `story`. */
export const drum: StoryDef = {
  id: 19, key: 'covictors', kind: DecisionKind.StoryRealm, ready: true, drama: 8, cool: 60, maxYears: 34,

  begin(v) {
    if (v.house < 0 || v.year - v.R.rBorn[v.r] < 16) return null
    const x = partner(v)
    if (x === null) return null
    const [q, foe, fought] = x, p = v.p
    const give: StoryOrder[] = [...(canPay(v) ? [[OrderKind.Placate, p, -1] as StoryOrder] : []), ...(orderCheck(v.s, OrderKind.Ally, p, q) === OrderReason.None ? [[OrderKind.Ally, p, q] as StoryOrder] : [])]
    return {
      data: [((v.r * 11 + v.year) >> 1) & 1, 0, 0, q, foe, fought, 0, 0, 0],
      card: { stage: 0, options: [
        { key: K.StoryShare, orders: [], effects: [['defer', 0.4]] },
        ...(give.length > 0 ? [{ key: K.StoryRaise, orders: give, effects: [['defer', 0.3]] } as StoryOption] : []),
        { key: K.StoryGuard, orders: [[OrderKind.Levy, p, -1]] },
        { key: K.StoryWed, orders: [[OrderKind.Marry, p, q]] },
      ] },
    }
  },

  step(v, run) {
    const a = run.data, { ps, p, year } = v, q = a[3], last = run.cards[run.cards.length - 1]
    answer(run)
    if (a[7] === 0) for (let w = ps.wAtt.length - 1; w >= 0; w--) if (ps.wStart[w] >= run.start && ((ps.wAtt[w] === p && ps.wDef[w] === q) || (ps.wAtt[w] === q && ps.wDef[w] === p))) { a[7] = w + 1; break }
    if (a[7] > 0) {
      const w = a[7] - 1, o = ps.wOutcome[w]
      if (ps.wEnd[w] < 0 && ps.pEnded[q] < 0) return null
      const ours = ps.wAtt[w] === p ? o !== WarOutcome.DefenderGains : o === WarOutcome.DefenderGains
      return { end: o === WarOutcome.WhitePeace || o === WarOutcome.Ongoing ? OUT.Neither : ours ? OUT.Won : OUT.Lost }
    }
    if (ps.pEnded[q] >= 0) return { end: OUT.Gone }
    if (v.r !== run.reign) return { end: OUT.Died }
    if (last.stage === 1) return year < last.year + HOLD ? null : { end: a[6] === K.StoryWait || a[6] === K.StoryBuy ? OUT.Friends : OUT.Cold }
    if (year < run.start + NEXT) return null
    a[8] = married(v, q) ? 1 : 0
    return { card: { stage: 1, options: [
      { key: K.StoryWait, orders: [], effects: [['defer', a[2] === K.StoryShare ? 0.6 : 0.8]] },
      ...(canPay(v) ? [{ key: K.StoryBuy, orders: [[OrderKind.Placate, p, -1]] } as StoryOption] : []),
      { key: K.StoryGuard, orders: [[OrderKind.Levy, p, -1]], effects: [['ease', 0.85]] },
      { key: K.StoryMarch, orders: [[OrderKind.War, p, q]] },
    ] } }
  },

  card(w, stage, a): CardWords {
    const x = outsider(w, 19, a[0] === 1), X = x.name, me = w.name, them = w.realm(a[3]), foe = w.realm(a[4])
    if (stage === 0) return {
      title: `One drum: ${w.us} and ${them}`,
      situation: `${a[5] === 1
        ? `${w.us} fought ${foe}, and ${them} fought ${foe}, and when the last field was cleared ${foe} turned out to have left its great war drum in it.`
        : `The war with ${foe} is over, and ${foe} left its great war drum behind in a field. ${them}, our ally, had not sent soldiers. It had sent bread, and ${X} to count the loaves.`} ${w.pick(1, [
        `Our soldiers have hold of one side of it. ${X}, a captain of ${them}, has hold of the other, and has been very polite since dawn. ${a[5] === 1 ? `Half of ${x.his} company is buried within hearing of that drum, ${x.he} says,` : `An army that has not eaten does not win, ${x.he} says,`} and ${x.he} would like to take it home. A drum cannot be cut in two.`,
        `${X}, a captain of ${them}, is sitting on it. ${cap1(x.he)} has asked for nothing else: not for land and not for prisoners. ${a[5] === 1 ? `${cap1(x.he)} promised ${x.his} company that they would march home behind it, and there are not many of them left to disappoint.` : `${cap1(x.he)} promised the bakers of ${them} that they would hear it.`} Our own soldiers are waiting for ${x.him} to get off.`,
      ])}`,
      options: {
        [K.StoryShare]: { label: 'Let the two realms have it year about', likely: `It is fair, and both armies go home annoyed. Every year somebody will have to give it back.`, came: () => `the drum went to ${w.capital} for the first year, and ${X} walked beside the cart as far as the border to be sure of the road` },
        [K.StoryRaise]: { label: `Give it to ${X}, and make it up to our own soldiers`, likely: `${them} will remember it. So will our soldiers, whatever they are paid. In time there may be only one story about who beat ${foe}.`, came: (ok) => ok ? `${X} went home behind the drum, and could be heard for two days` : `${X} got the drum, and our own soldiers got a promise, as the treasury was empty` },
        [K.StoryGuard]: { label: 'Take it home tonight, under guard', likely: `It will look well in ${w.capital}. The towns pay for the guard. ${X} knows the way to ${w.capital}.`, came: () => `the drum was on the road before light, and in the morning ${X} was found sitting where it had been` },
        [K.StoryWed]: { label: 'Offer a marriage, and let the drum be played at it', likely: `If ${them} agrees the two houses are kin, and may quarrel as kin do. If it refuses, there is an insult to put beside the drum.`, came: () => `the offer went to ${them} with the drum on the same cart, and ${X} was asked to see that both arrived` },
      },
    }
    const wait = {
      [K.StoryShare]: 'Say nothing, and beat a kettle this year', [K.StoryRaise]: `Go to the feast, and sit where they put ${me}`,
      [K.StoryGuard]: `Let ${X} have it, before the snow`, [K.StoryWed]: a[8] ? 'Lend it to them for as long as they like' : 'Swallow it',
    }[a[2]] ?? 'Say nothing'
    const waited = {
      [K.StoryShare]: `a kettle was beaten at the harvest feast of ${w.us}, and people were surprisingly fond of it`,
      [K.StoryRaise]: `${me} sat at the second table and clapped when the others clapped, and ${X} could not eat`,
      [K.StoryGuard]: `the drum was rolled out of the gate, ${X} put both arms round it, and the two thousand turned round and went home`,
      [K.StoryWed]: a[8] ? `the drum went to ${them} and stayed, and the children of both houses were allowed to hit it` : `nothing was said, in a way that everybody at court noticed`,
    }[a[2]] ?? 'nothing was said'
    const situation = a[2] === K.StoryShare
      ? w.pick(2, [
        `It was the turn of ${w.us} at midsummer, and the drum has not come. ${them} says that it is being mended. ${X} has written privately to say that there is nothing wrong with it. They have built a tower for it, and nobody wishes to be the one who takes it down again.`,
        `This year the drum came back from ${them} on time, with a new skin and a line of gold letters round the rim: “Taken from ${foe} by ${them}.” ${X} came with it, and got down from the cart very slowly.`,
      ])
      : a[2] === K.StoryRaise ? `There is a song in ${them} now about how ${foe} was beaten. It has eleven verses, and ${w.us} is in none of them. ${X} came in person to ask ${me} to the yearly feast of the drum. ${cap1(x.he)} turned ${x.his} hat round and round while ${x.he} said where the seat would be. It is at the second table.`
        : a[2] === K.StoryGuard ? `Every autumn ${X} has come to ${w.capital} alone, stood in front of the drum for an hour, asked for it, and been refused. This autumn ${x.he} has brought two thousand men of ${them} as far as the border. ${cap1(x.he)} says that they only want to hear it. ${cap1(x.he)} looks as if ${x.he} has not slept.`
          : a[8] ? `The drum was played at the wedding, and both houses danced to it. That was the easy part. ${them} now says that it came with the bride, and ${w.us} says that it was lent to the band. ${X}, who has been sent to settle it, has asked for a chair and something to drink.`
            : `${them} never agreed to the marriage. It never sent the drum back, either. ${X} has come to explain, and has been explaining since noon. What it comes to is that ${them} does not marry people it has had to rescue.`
    return {
      title: `The drum again: ${X} of ${them}`,
      situation,
      options: {
        [K.StoryWait]: { label: wait, likely: `The peace holds, as far as ${w.us} can hold it. Our own captains will say that ${me} gives way.`, came: () => waited },
        [K.StoryBuy]: { label: `Pay the captains of ${w.us} to forget about drums`, likely: `Half a year’s revenue, and it is our own side that is bought. ${them} keeps whatever it has a mind to.`, came: (ok) => ok ? `the captains of ${w.us} were given land and good boots, and some of them learned the flute` : 'the captains were promised something, and saw the treasury, and went on talking about drums' },
        [K.StoryGuard]: { label: 'Put soldiers on the border, and say that it was our war too', likely: `${me} is seen to stand up, and the towns pay for the standing. ${X} will have to take that answer home.`, came: () => `the soldiers stood on the border all that winter, and across it ${X} raised a hand to them once, and then did not again` },
        [K.StoryMarch]: { label: 'Go and settle it with an army', likely: `Two realms that beat ${foe} find out which of them it was. ${X} will be standing on the other side.`, came: () => `the army of ${w.us} was called out against ${them}, and ${X} was sent home first, so as not to have to be a prisoner` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, x = outsider(w, 19, a[0] === 1), X = x.name, me = w.name, them = w.realm(a[3]), foe = w.realm(a[4]), first = run.cards[0]?.key ?? 0
    const chose = run.cards.some((c) => c.key === K.StoryMarch)
    const began = chose ? `${me} had gone to war over a drum.` : `Nobody afterwards could say that the war had been about the drum, or that it had not.`
    switch (out) {
      case OUT.Friends: return run.data[6] === K.StoryBuy
        ? `${w.us} and ${them} are still at peace. The captains who might have broken it are farming. Once a year, if the wind is right, the drum can be heard at the border, and they put down what they are doing.`
        : first === K.StoryGuard ? `${X} marched home behind the drum in the end, years late, with those who were left. ${w.us} and ${them} stayed at peace. ${cap1(x.he)} never came to ${w.capital} again; ${x.he} had only ever come for one thing.`
          : `${w.us} and ${them} had beaten ${foe}, and then managed not to beat each other, which has no song. ${X} knew what it had cost ${me}, and once, late, at a feast, stood up and said so.`
      case OUT.Cold: if (chose) return `${me} had called out the army of ${w.us} against ${them}, and it never crossed the border. It stood there, and theirs stood there, and in the evenings they could hear each other cooking. ${X} was not sent as an envoy again. The drum was not beaten that year by anyone.`
        return `It did not come to a war. The soldiers stayed on the border of ${w.us} and ${them} until people forgot that they had not always been there. ${X} was not sent as an envoy again. Children on both sides were taught who had beaten ${foe}, and it was not the same answer.`
      case OUT.Won: return `${began} ${w.us} had the better of it. The drum of ${foe} was found in ${them} with its skin cut, so that nobody should have it. ${X} was not among the prisoners, and ${me} asked twice.`
      case OUT.Lost: return `${began} ${them} had the better of it, and came on behind the drum. It was ${X} who walked in front. ${cap1(x.he)} had once asked for it politely.`
      case OUT.Neither: return `${began} It ended with nothing settled. ${w.us} and ${them} had each buried more people over who beat ${foe} than ${x.he} cared to count, said ${X}, who had been made to count them.`
      case OUT.Gone: return `${them} is gone, and there is nobody left to quarrel with about the drum of ${foe}. ${first === K.StoryGuard ? `It still stands in ${w.capital}.` : `It turned up in a barn, some years on, with hens in it.`} Now that ${w.us} could tell the story of that war in any way it liked, it found that it told it less often.`
      case OUT.Died: return `${me} died before it was settled whose drum it was. ${X} came from ${them} for the burial, ${first === K.StoryGuard ? 'and looked at the drum in passing, and did not ask.' : first === K.StoryRaise ? `and brought the drum with ${x.him}, and beat it once, and took it home.` : `and stood beside the drum at the graveside, and nobody could remember whose turn it was.`}`
      case End.Swept: return `The house of ${me} no longer rules ${w.us}, and whoever does has no idea why there should be a drum. ${X} of ${them} could have explained it. Nobody asked ${x.him}.`
    }
    return `The skin of the drum split one winter, ${years(run.end - run.start)} after the war, and neither ${w.us} nor ${them} would pay to mend it. ${X} took that for a kind of agreement.`
  },

  epitaph(w, out, run) {
    const He = cap1(w.he), them = w.realm(run.data[3])
    switch (out) {
      case OUT.Friends: return `${He} beat a foe beside ${them}, and kept the peace with ${them} afterwards, which was harder.`
      case OUT.Won: case OUT.Lost: case OUT.Neither: return run.cards.some((c) => c.key === K.StoryMarch) ? `${He} beat a foe beside ${them}, and then went to war with ${them} over the drum.` : ''
    }
    return ''
  },

  primer: '**The co-victors.** After a war that you did not lose, a neighbour who fought the same foe (or stood by you as an ally) wants the drum the foe left behind. Share it, give it, keep it, or offer a marriage over it; five years on the matter comes back, shaped by what you did. You may give way, pay your own captains, arm the border, or go to war over it. The war is a real one, with the odds the card shows, and the ending is whatever became of the two realms.',
  persona: 'Cautious shares the drum and pays the captains. Aggressive keeps it and marches. The matchmaker offers the marriage. Always-defer shares it and beats a kettle. Greedy for Unify may take the war, if the odds on the card are good; Greedy for Endure never does.',
}

export const story: StoryDef = unbuilt(19, 'covictors', DecisionKind.StoryRealm, 'Written (drum, above) but too rare to play: 4 openings and 3 begun in 32 seats of 300 years, all on seed 1; 0.1 a seat.')
