// Throne slice (lane N3): the declared ambition in words (play-test #1: "amb= alone is invisible"). The first ambition of
// seat= (amb=) is the reign's ambition: the HUD shows it with how it stands, the reach screen offers the choice, and with
// Unify first the "neighbour is weak" card comes more often (sim/history/seat/watch.ts coolOf). DOM-free.
import { AmbitionKind, DecisionKind, SeatOptionKey as K, TermsKind } from '../../../contract.ts'
import type { History, SeatGoal } from '../../../contract.ts'
import { SEAT } from '../../../sim/history/seat/params.ts'
import { AIM_KEYS, GOAL, oneCrown } from '../../../sim/history/seat/goals.ts' // lane Y2
import { AIMS_V } from '../../../sim/history/presets.ts' // lane v11
import { spokenNameAt } from '../../../sim/names/spoken.ts'
import { otherWord } from '../seatFormat.ts'
import { steerAt } from './steer.ts' // lane Z1
import { bindAt } from './bind.ts' // lane v8b

export const AMBITIONS: readonly { kind: number; label: string; goal: string; hint: string }[] = [
  { kind: AmbitionKind.Endure, label: 'Endure', goal: `Hold the throne ${SEAT.endureYears} years`, hint: 'Keep the house on the throne: placate the lords, name heirs, avoid reckless wars.' },
  { kind: AmbitionKind.Unify, label: 'Unify the land', goal: `Lead the realm to war yourself (Strike, Fight on, Join the war…), take ${SEAT.unifyTaken} towns in wars it declares, and hold your share of the landmass's people (vassals count; at most ${Math.round(SEAT.unifyKeep * 100)} points below where you began) ${SEAT.unifyYears} years running`, hint: 'Strike weak neighbours and hold what you take: placate the towns that rise; the war cards come more often.' },
  { kind: AmbitionKind.Faith, label: 'A faith of the realm', goal: 'A universal faith founded in the realm, or the state faith’s holy city in it', hint: 'Embrace a faith when many of your people follow it.' },
  { kind: AmbitionKind.Riches, label: 'The richest realm', goal: `The richest realm for ${SEAT.richesYears} years running`, hint: 'Take up crops and ideas, keep the peace, keep the treasury sound.' },
  { kind: AmbitionKind.Union, label: 'Two crowns', goal: 'The house holds two thrones at once', hint: 'Arrange matches with neighbouring houses; a marriage claim may bring their crown.' },
  { kind: AmbitionKind.Monument, label: 'A great monument', goal: 'A great work of your doing, begun and finished in your time: one you commissioned when the treasury was full, a victory monument after a war you ordered, a great temple to a faith you embraced, a library or market hall after an idea or crop you sought', hint: 'Commission a great work when the treasury is full (the "A full treasury" card) and keep the peace while it rises: a war halts it, a default or a rising ends it.' },
]

/** The realm the seat held at `year` (-1). */
const heldAt = (h: History, year: number): number => { const S = h.seat!; return S.polityAt[Math.max(0, Math.min(S.polityAt.length - 1, year - S.seat.from))] ?? -1 }

/** Merge r5: how far the ambition has come, where it can be counted ('' where it cannot). */
function progress(h: History, kind: number, year: number): string {
  const S = h.seat!, p = heldAt(h, year)
  if (kind === AmbitionKind.Endure) return `${Math.max(0, year - S.seat.from)} of ${SEAT.endureYears} years held`
  // (as the simulation counts them: sim/history/seat/ambitions.ts; not recorded in links before version 5)
  const n = S.ambitionAt?.[Math.min(S.ambitionAt.length - 1, year - S.seat.from)]
  if (kind === AmbitionKind.Unify && n !== undefined) return n >= SEAT.unifyTaken ? `${n} towns won, and ${SEAT.unifyTaken} were needed; now to hold our share of the land’s people` : `${n} of ${SEAT.unifyTaken} towns won`
  if (kind === AmbitionKind.Riches && n !== undefined) return n > 0 ? `the richest realm for ${n} of ${SEAT.richesYears} years` : 'another realm is richer'
  if (kind === AmbitionKind.Union) {
    const now = (h.rulers ?? []).filter((r) => r.acceded <= year && (r.ended < 0 || r.ended > year)), house = now.find((r) => r.polity === p)?.dynasty ?? -1
    return house < 0 ? '' : `${new Set(now.filter((r) => r.dynasty === house).map((r) => r.polity)).size} of 2 thrones held`
  }
  return ''
}

// --- lane Y2: link version 6 (sim/history/seat/goals.ts): each ambition is one count over what it asks of this realm ---------------------

/** The ambition card's words per AmbitionKind: its button, what it takes, and its count ("3 of 5 towns won"). */
const GOALS: Record<number, { name: string; takes: (h: History, g: SeatGoal, year: number, us: number) => string; count: (n: number, need: number) => string; short: (n: number, need: number) => string }> = {
  [AmbitionKind.Endure]: {
    name: 'A house that lasts',
    takes: (_h, g) => `Keep one house on the throne for ${g.need} years. A coup or a usurper of another blood starts the count again. It takes heirs the lords accept, gold for the restless, and few reckless wars.`,
    count: (n, need) => `${n} of ${need} years with one house on the throne`, short: (n, need) => `${n} of ${need} years`,
  },
  [AmbitionKind.Unify]: {
    name: 'Lord of the whole land',
    takes: (_h, g) => `Win ${g.need} towns and hold them, by war or by a march. ${g.n} towns of this land answer to someone else. It takes soldiers, and the nerve to strike when a neighbour is weak.`,
    count: (n, need) => `${n} of ${need} towns won and held`, short: (n, need) => `${n} of ${need} towns`,
  },
  [AmbitionKind.Riches]: {
    name: 'The richest crown of all',
    takes: (h, g, _y, us) => `Be the richest realm for ${g.need} years without a break. ${g.n === 1 ? `We are the richest today, but ${otherWord(h, g.who, us)} is close behind.` : `We are number ${g.n} today; the richest is ${otherWord(h, g.who, us)}.`} It takes peace, new crops and crafts, and towns that are not robbed.`,
    count: (n, need) => (n > 0 ? `the richest realm for ${n} of ${need} years` : `another realm is richer (0 of ${need} years)`), short: (n, need) => `${n} of ${need} years richest`,
  },
  [AmbitionKind.Faith]: {
    name: 'Keeper of the faith',
    takes: (h, g) => `Two things together: hold the holy city of ${h.faiths?.[g.who]?.name ?? 'a great faith'}, and kneel to that faith yourself. It takes a town, by whatever means, and a ruler willing to anger the old priests.`,
    count: (n, need) => (n === 0 ? `0 of ${need}: no holy city is ours` : n === 1 ? `1 of ${need}: the holy city is ours, but the crown keeps another faith` : `${n} of ${need}`), short: (n, need) => `${n} of ${need} for the faith`,
  },
  [AmbitionKind.Union]: {
    name: 'Two crowns, one house',
    takes: (h, g, _y, us) => `Set your house on a second throne. ${cap(otherWord(h, g.who, us))} has a house we could marry into. It takes a wedding, and patience: a crown passes only when their line fails.`,
    count: (n, need) => `${n} of ${need} thrones held by the house`, short: (n, need) => `${n} of ${need} crowns`,
  },
  [AmbitionKind.Monument]: {
    name: 'Something that outlasts us',
    takes: (h, g, y) => `Raise one great work: a temple, a library, a market hall or a monument to a victory, most likely at ${spokenNameAt(h, g.who, y)}. It takes a full treasury, masons paid to the end, and years without war.`,
    count: (n, need) => (n >= need ? 'the great work stands' : 'no great work finished yet'), short: (n, need) => (n >= need ? 'the great work stands' : '0 of 1 great work'),
  },
}
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
type Words = (typeof GOALS)[number]
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
const num = (n: number): string => NUM[n] ?? String(n)
/** lane v11 (link version 11; sim/history/seat/goals.ts `measured`): what the ambitions ask when they are measured against the realm and its neighbours. */
const GOALS11: Record<number, Partial<Words>> = {
  [AmbitionKind.Endure]: { takes: (h, g, _y, us) => `Keep one house on the throne for ${g.need} years.${g.who >= 0 && g.n > 0 ? ` The house of ${otherWord(h, g.who, us)} next door has sat for ${g.n}.` : ''} A coup or a usurper of another blood starts the count again.` },
  [AmbitionKind.Unify]: { takes: (_h, g) => `Win ${g.need} towns and hold them: by war or march, by word or silver. No more than ${oneCrown(g.need)} of any one crown’s towns count, so it takes more than one neighbour. ${g.n} towns of this land answer to someone else.` },
  [AmbitionKind.Riches]: {
    takes: (h, g, _y, us) => `Be the richest realm for ${g.need} years in all; a bad year stops the count, and does not undo it. ${g.n === 1 ? `We are the richest today, but ${otherWord(h, g.who, us)} is close behind.` : `We are number ${g.n} today; the richest is ${otherWord(h, g.who, us)}.`} Fairs, low tolls, new crafts, and somebody else’s rich towns.`,
    count: (n, need) => `the richest realm for ${n} of ${need} years`,
  },
  [AmbitionKind.Faith]: {
    takes: (h, g) => `Hold the holy city of ${h.faiths?.[g.who]?.name ?? 'a great faith'}, kneel to that faith, and raise a great temple to it. The city counts for two of the ${g.need} steps.`,
    count: (n, need) => `${n} of ${need} steps to keep the faith`, short: (n, need) => `${n} of ${need} steps`,
  },
  [AmbitionKind.Union]: {
    name: 'A cousin on every throne',
    takes: (_h, g) => `Join ${g.need} of our neighbours’ houses to ours by marriage, all at one time.${g.n > 0 ? ` ${cap(num(g.n))} ${g.n === 1 ? 'is' : 'are'} already.` : ''} It takes dowries and patience. A war between us, or a new house on either throne, undoes a wedding.`,
    count: (n, need) => `${n} of ${need} houses joined to ours`, short: (n, need) => `${n} of ${need} houses`,
  },
  [AmbitionKind.Monument]: {
    takes: (h, g, y) => `Raise ${g.n > 1 ? `${num(g.n)} great works` : 'one great work'}: temples, libraries, market halls, or a monument to a victory, the first most likely at ${spokenNameAt(h, g.who, y)}. Each is four steps: begun, half built, roofed, finished. It takes a full chest, and years without war.`,
    count: (n, need) => (n >= need ? 'the great works stand' : `${n} of ${need} steps of our great works`), short: (n, need) => (n >= need ? 'the great works stand' : `${n} of ${need} steps`),
  },
}
/** The words of ambition `kind` in this game. */
const wordsIn = (h: History | null, kind: number): Words => ((h?.seat?.rules ?? 0) >= AIMS_V ? { ...GOALS[kind], ...GOALS11[kind] } : GOALS[kind])
/** An ambition's name ("Lord of the whole land"). */
export const goalName = (kind: number, h: History | null = null): string => wordsIn(h, kind)?.name ?? 'Your ambition'

/** lane v11: a count in words, by itself ("3 of 5 towns won and held"). */
export const goalCountWords = (h: History, kind: number, n: number, need: number): string => wordsIn(h, kind)?.count(n, need) ?? `${n} of ${need}`

/** The ambition the seat pursues at `year` in a link of version 6 (null: none, or an older link): its count now, at the last card, and whether it is met. */
export function goalNow(h: History, year: number): { kind: number; name: string; n: number; need: number; count: string; short: string; met: number } | null {
  const S = h.seat, a = S?.seat.ambitions?.[0]
  if (!S?.goals || a === undefined || !S.goals[a]) return null
  const g = S.goals[a], G = wordsIn(h, a), met = S.ambitionYear?.[0] ?? -1
  const i = year - S.seat.from, n = Math.min(g.need, S.ambitionAt?.[Math.max(0, Math.min(S.ambitionAt.length - 1, i))] ?? 0)
  return { kind: a, name: G.name, n, need: g.need, count: G.count(n, g.need), short: G.short(n, g.need), met: met >= 0 && met <= year ? met : -1 }
}

const BADGE: Record<number, (need: number) => string> = {
  [AmbitionKind.Endure]: (n) => `${n} years`, [AmbitionKind.Unify]: (n) => `${n} towns`, [AmbitionKind.Riches]: (n) => `${n} years`,
  [AmbitionKind.Faith]: () => 'A holy city', [AmbitionKind.Union]: () => '2 thrones', [AmbitionKind.Monument]: () => '1 great work',
}
const badgeOf = (h: History, kind: number, need: number): string => ((h.seat?.rules ?? 0) >= AIMS_V && (kind === AmbitionKind.Faith || kind === AmbitionKind.Monument || kind === AmbitionKind.Union) ? (kind === AmbitionKind.Union ? `${need} houses` : kind === AmbitionKind.Faith ? 'A holy city' : need > GOAL.steps ? `${need / GOAL.steps} great works` : '1 great work') : BADGE[kind](need)) // lane v11
/** An ambition's line in the dashboard's list ("Lord of the whole land: 8 towns"; '' in links before version 6). */
export const aimLabel = (h: History, kind: number): string => { const g = h.seat?.goals?.[kind]; return g ? `${goalName(kind, h)}: ${badgeOf(h, kind, g.need)}` : '' }
/** The option of the Ambition card that takes ambition `kind`: its button and what it takes. */
export function aimOption(h: History, d: number, option: number): { label: string; note: string; kind: number; badge: string } | null {
  const S = h.seat!, D = S.decisions
  const kind = AIM_KEYS.indexOf(D.optKey[D.optStart[d] + option])
  const g = S.goals?.[kind]
  return D.kind[d] === DecisionKind.Ambition && g ? { label: goalName(kind, h), note: wordsIn(h, kind).takes(h, g, D.year[d], D.polity[d]), kind, badge: badgeOf(h, kind, g.need) } : null
}

const WARS: ReadonlySet<number> = new Set([K.Strike, K.JoinWar, K.Avenge, K.CallBluff])
/** What option `option` of decision d does for the ambition, in a line ('' nothing worth saying): shown on its card. */
export function goalMove(h: History, d: number, option: number): string {
  const D = h.seat!.decisions, y = D.year[d], g = goalNow(h, y)
  if (!g || g.met >= 0) return ''
  const o = D.optStart[d] + option, key = D.optKey[o], at = `${g.n} of ${g.need}`, next = `${Math.min(g.need, g.n + 1)} of ${g.need}`
  const masons = D.kind[d] === DecisionKind.Patronage
  switch (g.kind) {
    case AmbitionKind.Unify:
      if (key === K.MarchOn) return `If the town falls, that makes ${next} towns.`
      if (key === K.AskTown || key === K.BuyTown) return `If they agree, that makes ${next} towns.` // lane v11
      if (key === K.Grant && D.kind[d] === DecisionKind.FreeTown && bindAt(h, d)) return `If it signs, it counts too: ${next} towns.` // lane v8b (choices6.ts: by treaty as by war, from link version 7; before it the price says that it does not)
      if (WARS.has(key)) return `Every town we take and hold counts: ${at} so far.`
      if (key === K.SeekTerms) { const k = steerAt(h, d)?.terms?.kind; return k === TermsKind.TheyCede ? `If they sign, that makes ${next} towns.` : k === TermsKind.WeCede ? 'A town given away is one more to win back.' : '' } // lane Z1
      if (key === K.HoldLine) return 'Nothing is won from behind a line.'
      if (key === K.FightOn || key === K.LetHimFinish || key === K.PressOn) return `Towns taken in this war count too: ${at} so far.`
      if (key === K.YieldTown) return 'A town given away is one more to win back.'
      return ''
    case AmbitionKind.Endure:
      if (key === K.Placate || key === K.RewardArmy) return `Contented lords leave a house where it is: ${at} years.`
      if (key === K.NameHeir && D.info?.[d] === D.orderTarget[D.orderStart[o]]) return 'An heir the lords accept keeps the crown in the house.'
      if (key === K.Purge) return `If he strikes first, a new house takes the throne and the ${g.n} years count for nothing.`
      if (WARS.has(key)) return 'A lost war is how houses fall, and the count with them.'
      return ''
    case AmbitionKind.Riches:
      if (key === K.TakeUp || key === K.Seek || key === K.Settle) return 'What we learn and plant makes the towns richer.'
      if (key === K.HoldFair || key === K.LowerTolls) return 'Richer towns are the whole of it.' // lane v11
      if (key === K.AskTown || key === K.BuyTown) return 'The town brings its wealth with it.'
      if (key === K.Reprisal) return 'What our riders carry off, they lose and we gain.'
      if (key === K.YieldTown) return 'The town’s wealth goes with it.'
      if (WARS.has(key)) return 'Rich towns could be won, and ours burned.'
      return ''
    case AmbitionKind.Faith: if (key === K.AskTown || key === K.BuyTown || key === K.MarchOn || WARS.has(key)) return D.kind[d] === DecisionKind.Tidings ? 'The holy city is half of it.' : '' // lane v11
      return key === K.Embrace ? 'A crown must kneel to a faith before it can keep it.' : ''
    case AmbitionKind.Union: return key === K.OfferMatch || key === K.Arrange || key === K.StoryWed ? ((h.seat?.rules ?? 0) >= AIMS_V ? `If they say yes, that makes ${next} houses.` : 'Every wedding is a road to a second throne.') : ''
    case AmbitionKind.Monument:
      if (key === K.Commission) return masons && (D.info?.[d] ?? -1) >= 16 ? 'Unpaid, the masons go home, and the ambition with them.' : 'This is the work your reign was meant for.'
      if (WARS.has(key) || key === K.FightOn || key === K.PressOn) return 'War halts masons, and may scatter them.'
      return ''
  }
  return ''
}

/** "Ambition: Unify the land: 3 of 8 towns won. Lead the realm…", or "achieved in 812". '' when none declared. */
export function ambitionLine(h: History, year: number): string {
  const { line, more } = ambitionParts(h, year)
  return more ? `${line} ${more}` : line
}
/** Merge r6d: the same in two parts: the short line with its progress, and what the ambition asks (the card shows it on a tap). */
export function ambitionParts(h: History, year: number): { line: string; more: string } {
  const S = h.seat
  const a = S?.seat.ambitions?.[0]
  if (!S || a === undefined) return { line: '', more: '' }
  const g = goalNow(h, year) // lane Y2: the name and the count, nothing else
  if (g) return { line: g.met >= 0 ? `Your ambition, ${g.name.toLowerCase()}: done, in ${g.met}.` : `Your ambition: ${g.name}. ${cap(g.count)}.`, more: '' }
  const A = AMBITIONS.find((x) => x.kind === a)
  if (!A) return { line: '', more: '' }
  const y = S.ambitionYear?.[0] ?? -1
  if (y >= 0 && y <= year) return { line: `Ambition: ${A.label}: achieved in ${y}.`, more: '' }
  const so = progress(h, a, year)
  return { line: `Ambition: ${A.label}: ${so || 'not yet'}.`, more: `${A.goal}. ${A.hint}` }
}
