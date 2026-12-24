// T11, the impostor, or not.
//
// Trigger   FROM..TO years after a house was driven out with a small child (rulers/claimants.ts), someone of the right age says that they are that child.
// The other person is the claimant. The record knows whether the child is still alive; if not, the claimant is false, and if so may be either
// (data 3). The nurse's behaviour in the opening card shows it. The story never says it outright.
// 0 The right age            hear them before the court / arrest / let people talk
// 1 What the nurse said      by the course: take them into the house (true or not) / meet them in arms / a purse and a road / leave it
// Payoff    as T5's: the order's own draw, or what the household makes of them.
//
// data: 0 the row of the claimants, 1 the child's birth year, 2 a woman, 3 the claimant is the child, 4 the neighbour who believes it (-1), 5 course (HEARD), 6 what became of them (FATE),
// 7 cards read, 8 the year the house was driven out, 9 the year of the fate, 10 -, 11-12 the ruler now (noteRuler)
import { DecisionKind, OrderKind, SeatOptionKey as K } from '../../../../contract.ts'
import { claimOpen } from '../../rulers/claimants.ts'
import { cap1, fresh, lastCard, noteRuler, num, placate, purge, rulerNow, shelter, years } from './blood.ts'
import { End, type CardWords, type StoryDef, type StoryOption, type StoryRun, type StoryView, type StoryWords } from './types.ts'

const FROM = 7, TO = 34, NEXT = 3, HOLD = 8, SMALL = 10
const HEARD = { Talk: 0, Heard: 1, Held: 2 } as const
const FATE = { None: 0, Beaten: 1, Home: 2, Paid: 3, Left: 4 } as const
const OUT = { Beaten: 1, Home: 2, Paid: 3, Left: 4, Crowned: 5 } as const

function readAnswer(v: StoryView, run: StoryRun): void {
  const a = run.data, c = fresh(run, 7)
  if (c === null) return
  if (c.stage === 0) { a[5] = c.key === K.StoryProbe ? HEARD.Heard : c.key === K.StoryBreak ? HEARD.Held : HEARD.Talk; return }
  if (c.failed && c.key !== K.StoryBuy) return
  a[6] = c.key === K.StoryMarch ? FATE.Beaten : c.key === K.StoryWed ? FATE.Home : c.key === K.StoryBuy && !c.failed ? FATE.Paid : FATE.Left
  a[9] = v.year
}

function cast(w: StoryWords, a: readonly number[]) {
  const f = a[2] === 1
  return { P: w.stranger(a[1] * 5 + 13, f), e: w.pronouns(f), N: w.stranger(a[1] * 5 + 14, true), age: w.year - a[1], small: Math.max(1, a[8] - a[1]), Q: a[4] >= 0 ? w.realm(a[4]) : '', now: rulerNow(w, a, 11), f, child: f ? 'daughter' : 'son' }
}

export const story: StoryDef = {
  id: 11, key: 'impostor', kind: DecisionKind.StoryClaim, ready: true, drama: 8, cool: 100, maxYears: 30,

  begin(v) {
    const X = v.R.claims.rows, runs = v.st.stories?.runs ?? []
    for (let i = X.length - 1; i >= 0; i--) {
      const x = X[i], since = v.year - x.year, age = v.year - x.born
      if (since > TO) break
      if (since < FROM || x.polity !== v.p || x.parent !== x.reign || x.year - x.born > SMALL || age < 17 || age > 36 || !claimOpen(v.R, v.p, i)) continue
      if (runs.some((r) => (r.id === 5 || r.id === 11) && r.data[0] === i)) continue // (this heir's own story is told already)
      return {
        data: [i, x.born, x.female, x.death > v.year && (x.born * 3 + x.reign) % 3 > 0 ? 1 : 0, shelter(v), HEARD.Talk, FATE.None, 0, x.year, 0, 0, 0, 0],
        card: { stage: 0, options: [
          { key: K.StoryProbe, orders: placate(v) },
          { key: K.StoryBreak, orders: purge(v) },
          { key: K.StoryWait, orders: [], effects: [['defer', 0.4]] },
        ] },
      }
    }
    return null
  },

  step(v, run) {
    const a = run.data
    readAnswer(v, run)
    noteRuler(v, run, 11)
    if (a[6] === FATE.Home) {
      if (v.R.rBorn[v.r] === a[1] && v.R.rFemale[v.r] === a[2]) return { end: OUT.Crowned }
      return v.year >= a[9] + HOLD || v.R.claims.rows[a[0]].death <= v.year ? { end: OUT.Home } : null
    }
    if (a[6] !== FATE.None) return v.year >= a[9] + (a[6] === FATE.Beaten ? 1 : 4) ? { end: a[6] === FATE.Beaten ? OUT.Beaten : a[6] === FATE.Paid ? OUT.Paid : OUT.Left } : null
    if (lastCard(run).failed && lastCard(run).key === K.StoryWed) return { end: End.Faded }
    if (lastCard(run).stage > 0 || v.year < run.start + NEXT) return null
    if (a[4] >= 0 && v.ps.pEnded[a[4]] >= 0) a[4] = shelter(v)
    const o: StoryOption[] = [{ key: K.StoryWed, orders: [[OrderKind.ExileHome, v.p, a[0]]], effects: [['defer', a[5] === HEARD.Talk ? 1 : 0.7]] }]
    if (a[5] === HEARD.Talk) o.push({ key: K.StoryMarch, orders: [[OrderKind.ExileRises, v.p, a[0]]] })
    o.push({ key: K.StoryBuy, orders: placate(v) }, { key: K.StoryWait, orders: [], effects: [['defer', a[5] === HEARD.Talk ? 1 : 0.4]] })
    return { card: { stage: 1, options: o } }
  },

  card(w, stage, a): CardWords {
    const { P, e, N, age, small, Q, now, f, child } = cast(w, a), real = a[3] === 1, me = now.name, ago = years(w.year - a[8])
    if (stage === 0) {
      const nurse = real
        ? w.pick(5, [`${N}, who was the child’s nurse, was fetched to look at ${e.him}. She looked for a long time, said that she could not tell, and asked to be taken home.`, `${N}, the child’s old nurse, was taken to see ${e.him} and came out with her shawl over her face. She had got something in her eye, she said.`])
        : w.pick(5, [`${N}, who was the child’s nurse, was fetched to look at ${e.him}, and cried “My lamb!” from the doorway, before ${e.he} had turned round.`, `${N}, the child’s old nurse, swears to ${e.him}. She has sworn to two others in her time, and has a new shawl.`])
      return {
        title: `The right age: a ${f ? 'woman' : 'man'} called ${P}`,
        situation: w.pick(1, [
          `${cap1(ago)} ago, when the old house was driven from ${w.capital}, its youngest ${child} was ${num(small)}, and in the confusion nobody wrote down what became of ${e.him}. Now there is a ${f ? 'woman' : 'man'} of ${num(age)} going from inn to inn who answers to ${P}, and, late in the evening, to another name. ${nurse}`,
          `A miller in the south has put a stranger at the head of his table. ${P} is ${num(age)}, has soft hands, and will not say where ${e.he} was a child, except that there were a great many stairs. People have worked it out for themselves: the last ${child} of the old house would be just that age, and has not been seen for ${ago}. ${nurse}`,
        ]),
        options: {
          [K.StoryProbe]: { label: `Send for ${P}, and ask ${e.him} in front of everyone`, likely: `Three questions that only the child could answer. You will have to live with the answers; so will the lords, who will want paying for their trouble.`, came: () => real ? `${P} was asked about the bed, the dog and the back stair, and got the dog wrong, and then ${me} remembered that there had been two dogs` : `${P} was asked about the bed, the dog and the back stair, and answered all three beautifully, in the words of a groom who had been dismissed the year before` },
          [K.StoryBreak]: { label: `Have ${P} arrested before it spreads`, likely: `Either ${e.he} is a liar or ${e.he} is the other thing. A locked door does for both. It is the friends you do not know about who may mind.`, came: (ok) => ok ? `${P} was taken at the miller’s table, and asked if ${e.he} might finish ${e.his} soup` : `the men sent for ${P} drank with ${e.him} until morning, and came back on ${e.his} side` },
          [K.StoryWait]: { label: 'Let people talk', likely: 'There is one every few years. They run out of dinners. While it lasts, some will take their troubles to the miller’s house instead of yours.', came: () => `people talked, and by the winter ${P} had forty men who called themselves ${e.his} household, and a chair with arms` },
        },
      }
    }
    const v = a[5] === HEARD.Heard
      ? (real
        ? { t: `What ${me} knows`, s: `Since the three questions ${me} has not slept well. ${P} has gone back to the miller’s and makes no trouble. But ${me} went down alone one night to the back stair, and put a hand under the third step, where ${P} had said that a child had once hidden a tin horse. It is on the desk now, under some papers. Nobody else has seen it.` }
        : { t: `What ${P} knows`, s: `Everyone at court knows by now who taught ${P} the answers. ${P} knows it too. ${cap1(e.he)} came to see ${me} without being sent for, and stood there with ${e.his} soft hands. ${cap1(e.he)} was a foundling, ${e.he} said. Somebody had told ${e.him} the story one winter, and it had fitted so well. ${cap1(e.he)} would like to know what ${e.he} should be now.` })
      : a[5] === HEARD.Held
        ? { t: `The window: ${P} in the tower`, s: `${P} has been in the tower some years and has not once changed ${e.his} story. There are flowers under the window every morning. ${real ? `Yesterday the gaoler reported that ${e.he} hums at night, and hummed the tune over for ${me}, who had to sit down. The old house’s children were sung to sleep with it.` : `Yesterday the gaoler reported that ${e.he} has been asking him, very casually, for the names of the old house’s dogs.`}` }
        : { t: `${P} has an army`, s: `The miller’s house was not large enough. ${P} has some thousands round ${e.him} now${Q ? `, and drill sergeants from ${Q}, whose ruler has recognised ${e.him} as a cousin` : ', farmers mostly, with a few old soldiers to show them how to stand'}. ${real ? `${cap1(e.he)} has sent ${me} a message, and it is not a threat. It says where a tin horse was once hidden, under the third step of the back stair. ${me} has been to look.` : `${cap1(e.he)} has had a crown made. Those who have seen it say that it is much larger than the real one.`}` }
    return {
      title: v.t, situation: v.s,
      options: {
        [K.StoryWed]: { label: real || a[5] !== HEARD.Heard ? `Take ${P} into the family, as the lost child` : `Take ${P} into the family anyway`, likely: `A wedding, a name, a place among the heirs, and room at court for the old house’s friends. ${real ? `${cap1(e.he)} may be exactly who ${e.he} says.` : `If enough people say that it is true, it will do as well as true.`} Whoever ${e.he} is, ${e.he} could one day be crowned.`, came: () => `${P} was given the lost child’s name, and a wedding, and wrote the name very carefully in the book${real ? '' : ', copying it from a card'}` },
        [K.StoryMarch]: { label: `Meet ${P} in the field`, likely: `Farmers run, mostly. If these do not, the miller’s guest will sleep at ${w.capital}, and nobody will ask about the dog again.`, came: (ok) => ok ? `the farmers ran, and ${P} did not, which was remarked on` : `the farmers did not run` },
        [K.StoryBuy]: { label: a[5] === HEARD.Held ? `Open the tower: a purse, a horse and a road out` : `Offer ${P} a farm, a long way off, and a different name`, likely: `Liars take it. So do some tired people who are telling the truth.`, came: (ok) => ok ? `${a[5] === HEARD.Held ? `${P} took the purse, looked the horse over, and ${real ? 'called it by a name nobody had told ' + e.him : 'asked which road had the inns'}` : `${P} took the farm, and asked only that it should have ${real ? 'room for a horse' : 'a good road past the door'}`}` : `there was no money for it, and ${P} was very civil about that, and stayed where ${e.he} was` },
        [K.StoryWait]: a[5] === HEARD.Heard ? { label: real ? 'Put the tin horse in the fire' : `Say that ${e.he} must work that out for ${f ? 'herself' : 'himself'}`, likely: real ? 'Nobody else has seen it. You will have.' : 'It is honest advice, and no use to anybody.', came: () => real ? `the tin horse went into the fire, where it lost its shape and did not burn` : `${P} thanked ${me}, and stood on the steps for some time before going one way rather than the other` }
          : a[5] === HEARD.Held ? { label: `Leave ${P} where ${e.he} is`, likely: 'The flowers are only flowers. They will tire of it before the door does.', came: () => `the door stayed shut, and there were flowers, and then fewer flowers` }
            : { label: 'Wait for the harvest to call them home', likely: `An army of farmers has a season. In the meantime there are two courts in ${w.us}, and yours is the older.`, came: () => `the barley ripened, and the army of ${P} went home by twos and threes to cut it` },
      },
    }
  },

  ending(w, out, run) {
    const a = run.data, { P, e, N, now, f, child } = cast(w, a), real = a[3] === 1, me = now.name
    switch (out) {
      case OUT.Beaten: return `${P} was not found after the battle, or was found and not named; there are two reports. ${real ? `One of ${me}’s own people brought back a tin horse from the baggage. ${me} said that such things are sold at every fair.` : `The big crown was found. It was wood, under the paint.`} ${N} the nurse had a mass said that week, and would not say for whom.`
      case OUT.Home: return real
        ? `${P} has been ${years(Math.max(1, run.end - a[9]))} in the house, under the old name. ${cap1(e.he)} has never been asked again. When ${e.he} goes down the back stair in the dark ${e.he} steps over the third step, which creaks, without looking; and ${me}, who has noticed, says nothing either.`
        : `${P} has been the lost ${child} of the old house for ${years(Math.max(1, run.end - a[9]))}, and is better at it than most people are at being themselves. ${cap1(e.he)} visits the old house’s graves. ${cap1(e.he)} has been seen to cry there. ${me} no longer finds it funny, and is not sure when that stopped.`
      case OUT.Crowned: return `${P} is crowned at ${w.capital}${w.crowned(a[1], f) === P ? '' : ` as ${w.crowned(a[1], f)}`}, in the place of a child who was lost when the old house fell. ${real ? `${cap1(e.he)} went down first to the back stair, alone, and stayed there for some time.` : `The groom who had taught ${e.him} the answers was at the crowning, and mouthed the words.`} Whether it is true has become a rude question, and in another reign it will be a stupid one.`
      case OUT.Paid: return `${P} lives a long way off, under a third name, and is said to be good with ${real ? 'horses' : 'customers'}. ${real ? `Once a year ${me} receives a small tin horse, wrapped in a page with nothing written on it.` : `On winter evenings ${e.he} tells the whole story at the inn, as something that happened to a friend.`} ${N} is dead, and there is nobody left to ask.`
      case OUT.Left: return a[5] === HEARD.Held
        ? (real ? `${P} is still in the tower. The gaoler’s children have learned the tune. ${me} has had the back stair boarded up.` : `${P} is still in the tower, and has got the dogs right at last. By now ${e.he} may well believe it. The flowers have stopped.`)
        : a[5] === HEARD.Heard
          ? (real ? `${P} died at the miller’s, or moved on; the miller says one thing and his wife another. There is a lump of tin on ${me}’s desk that holds the papers down. When people ask, ${me} says that it is a lump of tin.` : `${P} is an actor now, and a good one. ${cap1(e.he)} plays only kings and queens. ${me} went once, and sat at the back.`)
          : (real ? `The farmers never came back to ${P}, and ${e.he} did not send for them. For some years a tin horse was found on the lowest of the palace steps, each autumn, facing the door. Then there was none.` : `By the next spring there was a new one, in the north, a year too old. ${P} is said to have gone to hear ${f ? 'her' : 'him'}, and to have been convinced.`)
      case End.Swept: {
        const l = lastCard(run)
        if (l.failed && l.key === K.StoryMarch) return `The army of farmers walked into ${w.capital} behind ${P}, looking up at the roofs. The old house has the throne again, or somebody has. ${real ? `${cap1(e.he)} asked to be left alone for an hour, and went straight to the back stair without needing to be shown.` : `They had to show ${e.him} the way to the great hall.`} ${me} left by a side door. Nobody has asked about the dog.`
        if (l.failed) return `The men who should have arrested ${P} opened the gates to ${e.his} friends. ${me} fell; and then the friends found that they did not agree who ${P} was, and gave the throne to somebody about whom there was no doubt at all.`
        if (a[6] === FATE.Home) return `The family that had taken ${P} in has lost the throne, and ${e.he} has been driven out of the same palace ${real ? 'for the second time' : 'as if it had been true all along'}. This time somebody wrote down what became of ${e.him}: ${e.he} went on foot, by the south road, and did not look back.`
        if (a[6] === FATE.Paid) return `${P} was a long way off when the throne changed hands again, and heard of it from a carter. The new house sent someone to ask who ${e.he} was. “Nobody,” ${e.he} said, and it was the first time that anyone had believed ${e.him} at once.`
        return `While ${w.us} argued about who ${P} was, the throne changed hands again. The new house has sent ${e.him} a polite letter. It asks for nothing except that ${e.he} should make up ${e.his} mind.`
      }
    }
    return `Nobody ever settled who ${P} was. There are still inns in ${w.us} where it is unwise to laugh about it.`
  },

  epitaph(w, out, run) {
    const { P } = cast(w, run.data)
    if (run.data[11]) return ''
    switch (out) {
      case OUT.Beaten: return `${cap1(w.he)} beat ${P} in the field, and never said who ${w.he} thought it was.`
      case OUT.Home: case OUT.Crowned: return `${cap1(w.he)} took in someone who said that they were the lost child, and that was the end of the question.`
      case OUT.Left: case OUT.Paid: return `${cap1(w.he)} knew more about ${P} than ${w.he} told anyone.`
    }
    return ''
  },

  primer: '**The impostor, or not.** Years after a house was driven out with a small child, somebody of the right age says that they are that child. Question them before the court, arrest them, or let people talk. A few years later you must decide: take them into the family (they become an heir, true or not), pay them to go, leave it, or, if you let them gather a following, meet them in the field, where the throne itself is at stake. How the old nurse behaves on the first card tells you what the story will not say aloud.',
  persona: 'Cautious hears the claimant and then pays them to go. Aggressive arrests them at once. Greedy for Endure hears them, then takes them in or pays; it does not let them gather an army. Watch the nurse: one who is moved and says nothing has seen the child.',
}
