// battles: text for the battles' events (EventType 220-227) and battle rows, for the chronicle, the inspector, the war
// panel and the city card. Numbers are a chronicler's, hedged ("some", "perhaps", "it is said"): the armies and their
// casualties are not the people the towns lost (History.battles `dead`, counted in Wars.dead). Null for other events,
// or for a history without battles, so the caller falls back to its own wording.

import { BattleCourse, BattleFactor, BattleFlag, BattleKind, BattleWeather, CommanderFate, CommanderTrait, EventType, type History, type HistoryEvent } from '../contract.ts'
import { politiesOf } from './politiesData.ts'
import { polityName } from './polityFormat.ts'
import { battleName, battlesOf, townAt } from './battlesData.ts'
import { BATTLE } from '../sim/history/battles/params.ts'

/** n4c: a town as said in `year` (the chronicle's spoken name at the event's year, play-test 2). */
const settlementName = (h: History, id: number, year: number) => townAt(h, id, year)

/** Whether an event type is a battles event (220-229; lane R5: battles-fiction 470-479). */
export const isBattleEvent = (t: number): boolean => (t >= 220 && t <= 229) || (t >= 470 && t <= 479)

/** Whether `other` of a battles event is a settlement id (BattleFought: the attackers' base; SiegeLaid: the besiegers'; Renowned, Dismissed: the capital served). */
export const battleOtherIsSettlement = (t: number): boolean => t === EventType.BattleFought || t === EventType.SiegeLaid || t === EventType.CommanderRenowned || t === EventType.CommanderDismissed || t === EventType.GeneralSeized || t === EventType.GeneralRose || t === EventType.GeneralTurned || t === EventType.BattleJoined || t === EventType.WingDefected || t === EventType.GeneralRecalled

/** "some 3,000": a chronicler's round number. */
export function roundMen(n: number): string {
  const x = n < 200 ? Math.round(n / 10) * 10 : n < 1000 ? Math.round(n / 50) * 50 : n < 10000 ? Math.round(n / 100) * 100 : Math.round(n / 1000) * 1000
  return Math.max(10, x).toLocaleString('en-US')
}

/** "a third" of a share lost. */
export function shareWords(f: number): string {
  if (f >= 0.7) return 'most'
  if (f >= 0.45) return 'half'
  if (f >= 0.3) return 'a third'
  if (f >= 0.22) return 'a quarter'
  if (f >= 0.17) return 'a fifth'
  if (f >= 0.09) return 'a tenth'
  return 'a few'
}

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen']

/** "after some four hours". */
export function hoursWords(h: number): string {
  if (h >= 13.5) return 'after two days'
  if (h < 1) return 'within the hour'
  if (h < 1.5) return 'after an hour'
  return `after some ${NUM[Math.round(h)] ?? Math.round(h)} hours`
}

/** The battle's name, capitalised for the start of a line ("The Battle of Vebena Ford"). */
export function battleTitle(h: History, b: number): string {
  const n = battleName(h, b)
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : 'A battle'
}

/** A commander's name with his office: "King Ulem II" style is the rulers panel's; here "its ruler Ulem II" or "Tsoro". */
export function commanderName(h: History, c: number): string {
  const C = (h as Partial<History>).commanders // (merge v9: not battlesOf, which is null until a first battle is fought: "Give the army to  ")
  if (!C || c < 0 || c >= C.count) return ''
  return C.name[c] || 'an unnamed captain'
}

// ---------- lane R5: fortune, the turn of the day (relief, defection), temperaments ----------

/** Below this pre-luck chance of the victors, fortune decided the day (Mohu: 5,000 beaten by 650 is fortune, not the rain). */
export const FORTUNE = 0.15

/** The victors' chance before the day's luck (Battles.pWin), or null (a neutral run, a naval battle, an older cache). */
export function victorsChance(h: History, b: number): number | null {
  const p = h.battles.pWin?.[b]
  if (p === undefined || !(p > 0) || h.battles.kind[b] === BattleKind.Naval) return null
  return h.battles.winner[b] === 0 ? p : 1 - p
}

/** Whether fortune decided battle b: the victors had less than FORTUNE of a chance before the day's luck. */
export function fortuneDecided(h: History, b: number): boolean {
  const c = victorsChance(h, b)
  return c !== null && c < FORTUNE
}

/**
 * The turn of the day: a relief came up, or a wing went over (with who and for whom), or null. `decided`: it went the victors'
 * way and they were the likelier losers before it (Battles.pWin1 below one half for them); else it is only told as "Also".
 */
export function battleTurn(h: History, b: number): { kind: 'joined' | 'defected'; third: number; toDef: boolean; men: number; forWinner: boolean; decided: boolean } | null {
  const B = h.battles
  const c = B.course?.[b] ?? 0
  if (!(c & (BattleCourse.Joined | BattleCourse.Defected))) return null
  const thirdDef = (c & BattleCourse.ThirdDef) !== 0
  const joined = (c & BattleCourse.Joined) !== 0
  const toDef = joined ? thirdDef : !thirdDef // (a wing that left the defenders went to the attackers)
  const forWinner = toDef === (B.winner[b] === 1)
  const p1 = B.pWin1?.[b]
  const before = p1 === undefined ? 0 : B.winner[b] === 0 ? p1 : 1 - p1
  return { kind: joined ? 'joined' : 'defected', third: B.third?.[b] ?? -1, toDef, men: B.menJ?.[b] ?? 0, forWinner, decided: forWinner && before < 0.5 }
}

/** Lane W5: the relief's one name in every line, caption and legend: the realm it came from ("the relief from Turelu"), or ''. */
export function reliefName(h: History, b: number): string {
  const t = battleTurn(h, b)
  if (!t || t.kind !== 'joined') return ''
  const pd = politiesOf(h)
  return pd && t.third >= 0 ? `the relief from ${polityName(pd, t.third, 'an ally')}` : 'the relief'
}

/** Whether the turn of battle b is its "Decided by" (it turned the day, and fortune did not come first). */
export function turnLeads(h: History, b: number): boolean {
  return !fortuneDecided(h, b) && (battleTurn(h, b)?.decided ?? false)
}

/** The turn as a clause ("the relief from Ashtar, some 2,000 strong, came up beside the defenders and turned the day"), or ''. Lane W5: it says whose day was lost. */
export function turnClause(h: History, b: number): string {
  const t = battleTurn(h, b)
  if (!t) return ''
  const side = t.toDef ? 'the defenders' : 'the attackers'
  if (t.kind === 'joined') return `${reliefName(h, b)}, some ${roundMen(t.men)} strong, came up beside ${side}${t.decided ? ' and turned the day' : t.forWinner ? ', who were already winning' : `, but too late: ${side} lost the day all the same`}`
  const from = t.toDef ? 'the attackers' : 'the defenders'
  return `a wing of ${from}, perhaps ${roundMen(t.men)} men, went over to ${side}${t.decided ? ' and turned the day' : t.forWinner ? ', who were already winning' : `, but ${from} won the day all the same`}`
}

/**
 * Lane W5: the share of the relief's men still standing at the end. Its losses are not recorded; they are its side's own after
 * the turn (the side it came to had about RELIEF_AT_TURN of its men left when it arrived: battles/lanchester.ts twoPhase
 * turns the day at (1 + break) / 2 of the would-be loser).
 */
export function reliefLeft(h: History, b: number): number {
  const t = battleTurn(h, b)
  if (!t || t.kind !== 'joined') return 0
  const B = h.battles
  const own = t.toDef ? 1 - B.lossD[b] / Math.max(1, B.menD[b]) : 1 - B.lossA[b] / Math.max(1, B.menA[b])
  return Math.min(1, Math.max(0, own / RELIEF_AT_TURN))
}
export const RELIEF_AT_TURN = 0.9

const TRAIT_WORDS = ['', 'bold', 'cautious', 'cunning', 'beloved of his men']

/** A commander's temperament in words ('' for Steady, no record or traits off). */
export function traitWord(h: History, c: number): string {
  const T = h.commanders.trait
  if (!T || c < 0 || c >= T.length || T[c] === CommanderTrait.Steady) return ''
  const w = TRAIT_WORDS[T[c]] ?? ''
  return h.commanders.female[c] === 1 ? w.replace('his', 'her') : w
}

/** Lane W5: a commander by name and temperament ("the bold Tsoro", "Veha, beloved of her men", else the name); '' without one. */
export function captainWords(h: History, c: number): string {
  const n = commanderName(h, c), w = traitWord(h, c)
  if (!n || !w) return n
  if (n === 'an unnamed captain') return w.startsWith('beloved') ? `a captain ${w}` : `a ${w} captain`
  return w.startsWith('beloved') ? `${n}, ${w}` : `the ${w} ${n}`
}

/**
 * Lane W5: how the captains' temperaments bore on battle b, as clauses; only where the record shows what they are said to do
 * (battles/params.ts: the bold and the beloved hold longer, the bold are worse beaten; the cautious choose their ground and lose
 * fewer in the rout; the cunning surprise). Empty with traits off, for steady captains and where nothing recorded bears it out.
 */
export function temperClauses(h: History, b: number): string[] {
  const B = h.battles, T = h.commanders?.trait
  if (!T || B.kind[b] === BattleKind.Naval || !(B.course?.[b])) return []
  const fl = B.flags[b]
  const out: string[] = []
  for (const def of [false, true]) {
    const c = def ? B.cmdD[b] : B.cmdA[b]
    if (c < 0 || c >= T.length) continue
    const won = (B.winner[b] === 1) === def
    const men = def ? 'the defenders' : 'the attackers'
    const loss = def ? B.lossD[b] / Math.max(1, B.menD[b]) : B.lossA[b] / Math.max(1, B.menA[b])
    const who = captainWords(h, c)
    const field = B.kind[b] !== BattleKind.Siege
    switch (T[c]) {
      case CommanderTrait.Bold:
        if (!won && (fl & BattleFlag.Pursuit)) out.push(b % 2 ? `${who} held on too long, and the rout was the bloodier for it` : `${who} would not give ground until it was too late`)
        else if (won && (fl & BattleFlag.Outnumbered)) out.push(`${who} pressed on against the greater host`)
        break
      case CommanderTrait.Cautious:
        if (field && ((fl & BattleFlag.GroundByDefender) !== 0) === def) out.push(`${who} chose the ground with care`)
        else if (!won && loss < 0.3) out.push(`${who} drew ${men} off before the worst`)
        break
      case CommanderTrait.Cunning:
        if ((fl & BattleFlag.Surprise) && ((fl & BattleFlag.SurpriseByDefender) !== 0) === def) out.push(`${who} laid the surprise`)
        break
      case CommanderTrait.Beloved:
        if (won || loss >= 0.3) out.push(`${men} fought hard for ${who}`)
        break
    }
  }
  return out
}

/** Lane W5: the two captains with their temperaments ("the bold Tsoro against the cautious Veha"), or '' when neither has one. */
export function captainsLine(h: History, b: number): string {
  const B = h.battles
  if (!h.commanders || (!traitWord(h, B.cmdA[b]) && !traitWord(h, B.cmdD[b]))) return ''
  const a = captainWords(h, B.cmdA[b]), d = captainWords(h, B.cmdD[b])
  return a && d ? `${a}${a.includes(', ') ? ',' : ''} against ${d}` : a || d
}

function sideName(h: History, p: number): string {
  const pd = politiesOf(h)
  return pd ? polityName(pd, p, 'its enemies') : 'its enemies'
}

// ---------- n5: what decided a battle (History.battles course) ----------

/** A deciding factor of battle b: its BattleFactor id (or NUMBERS) and whether it favoured the defenders (and so the winner). */
export interface DecidingFactor {
  id: number
  def: boolean
  forWinner: boolean
  /** n4c: its estimated share of the odds, |ln| of the factor it multiplied the attackers' odds by (see factorWeight). */
  weight?: number
}

/** n4c: the armies' numbers as a deciding factor (not a BattleFactor: the square of the strength ratio is the odds' base). */
export const NUMBERS = 100

/** The battle's deciding factors (0-2; none for a neutral run, a naval battle or a history cached before they were recorded). */
export function decidingFactors(h: History, b: number): DecidingFactor[] {
  const B = h.battles
  const c = B.course?.[b] ?? 0
  const out: DecidingFactor[] = []
  const defWon = B.winner[b] === 1
  const f1 = c & BattleCourse.Factor, f2 = (c >> BattleCourse.Factor2Shift) & BattleCourse.Factor
  if (f1 !== BattleFactor.None) { const def = (c & BattleCourse.DefFavoured) !== 0; out.push({ id: f1, def, forWinner: def === defWon }) }
  if (f2 !== BattleFactor.None) { const def = (c & BattleCourse.DefFavoured2) !== 0; out.push({ id: f2, def, forWinner: def === defWon }) }
  return out
}

const lnAbs = (x: number) => Math.abs(Math.log(x > 0 ? x : 1))
/** The numbers' share of the odds: the square law, x = (A / D)^2 (battles.md 3.3), as |ln|. */
const numbersWeight = (h: History, b: number) => 2 * lnAbs(h.battles.menA[b] / Math.max(1, h.battles.menD[b]))

/**
 * n4c: how much a recorded factor moved the odds (|ln| of its multiplier), as near as the record allows. The command's
 * from the commanders' skills, morale's from the break fractions (both recorded); the rest are bounded by their
 * parameters (battles/params.ts), so a factor is never under-weighed against the numbers.
 */
export function factorWeight(h: History, b: number, id: number): number {
  const B = h.battles
  switch (id) {
    case BattleFactor.Command: {
      const C = h.commanders
      const sk = (c: number) => (C && c >= 0 && c < C.count && C.skill[c] > 0 ? C.skill[c] : 1)
      return Math.max(lnAbs(BATTLE.factorMin), lnAbs(sk(B.cmdA[b]) / sk(B.cmdD[b])))
    }
    case BattleFactor.Morale: { const bA = B.breakA[b], bD = B.breakD[b]; return Math.max(lnAbs(BATTLE.factorMin), lnAbs((1 - bD * bD) / Math.max(1e-6, 1 - bA * bA))) }
    case BattleFactor.Rain: return Math.max(lnAbs(BATTLE.factorMin), numbersWeight(h, b) / 4) // (x -> x^(3/4))
    case BattleFactor.Surprise: return 2 * lnAbs(1 - BATTLE.surpriseLoss)
    case BattleFactor.Sickness: return lnAbs(BATTLE.sick)
    case BattleFactor.Snow: return lnAbs(BATTLE.snowMul)
    case BattleFactor.Heat: return lnAbs(BATTLE.heatMul)
    case BattleFactor.Height: return lnAbs((1 + BATTLE.heightMax) / (1 - BATTLE.heightMax))
    case BattleFactor.Winter: return lnAbs(1 - BATTLE.winterMul)
    case BattleFactor.Supply: return lnAbs(1 / BATTLE.supplyBase)
    case BattleFactor.Ground: case BattleFactor.Ford: return lnAbs(2.2 + BATTLE.fordBonus) // (defence 1 to 2.2, the ford's bonus: polity/defense.ts)
  }
  return lnAbs(BATTLE.factorMin)
}

/**
 * n4c (play-test 2: "Decided by: outgeneralled" over 2.4 to 1 and 15 to 1): the recorded factors and the numbers, each with
 * its weight, heaviest first. The numbers count when a side had at least NUMBERS_MIN times the other's men and the battle's
 * factors were recorded (none in a neutral run, as before).
 */
export function rankedFactors(h: History, b: number): DecidingFactor[] {
  const B = h.battles
  const fs = decidingFactors(h, b).map((f) => ({ ...f, weight: factorWeight(h, b, f.id) }))
  if (fs.length > 0 && B.kind[b] !== BattleKind.Naval) {
    const r = B.menA[b] / Math.max(1, B.menD[b])
    if (r >= NUMBERS_MIN || r <= 1 / NUMBERS_MIN) {
      const def = r < 1
      fs.push({ id: NUMBERS, def, forWinner: def === (B.winner[b] === 1), weight: numbersWeight(h, b) })
    }
  }
  return fs.sort((x, y) => (y.weight ?? 0) - (x.weight ?? 0))
}
const NUMBERS_MIN = 1.3

/** lane words10 (AI play-test #11: "some 100 against 80 (about 1.6 to 1)"): the odds of the numbers as they are told. */
const toldOdds = (a: number, d: number): string => { const n = (x: number) => Number(roundMen(x).replace(/,/g, '')); return oddsWords(n(a), n(d)) }
/** "about 2.4 to 1" (or "15 to 1"): the larger army against the smaller. */
export function oddsWords(a: number, d: number): string {
  const r = Math.max(a, d) / Math.max(1, Math.min(a, d))
  return r >= 10 ? `${Math.round(r)} to 1` : `about ${r.toFixed(1).replace(/\.0$/, '')} to 1`
}

/** The battle's ground in a word, from its terrain flags ("the pass", "the wood"), or null. */
export function groundWord(fl: number): string | null {
  if (fl & BattleFlag.Pass) return 'the pass'
  if (fl & BattleFlag.Hill) return 'the hills'
  if (fl & BattleFlag.Wood) return 'the wood'
  if (fl & BattleFlag.Marsh) return 'the marsh'
  if (fl & BattleFlag.Coast) return 'the shore'
  return null
}

/** The factor as a clause ("the defenders held the ford", "fog gave the attackers surprise"), in the chronicle's voice. `top`: it is the battle's first decider (only then "outgeneralled"). */
export function factorClause(h: History, b: number, f: DecidingFactor, top = true): string {
  const B = h.battles
  const fl = B.flags[b], w = B.weather[b]
  const side = f.def ? 'the defenders' : 'the attackers', other = f.def ? 'the attackers' : 'the defenders'
  switch (f.id) {
    case NUMBERS: {
      const many = f.def ? B.menD[b] : B.menA[b], few = f.def ? B.menA[b] : B.menD[b]
      if (!f.forWinner) return `${side} had the numbers, some ${roundMen(many)} against ${roundMen(few)} (${toldOdds(many, few)})` // (lane W5: they did not tell)
      return `${side}' numbers told, some ${roundMen(many)} against ${roundMen(few)} (${toldOdds(many, few)})`
    }
    case BattleFactor.Ground: {
      const g = groundWord(fl)
      if (f.def) return g ? `the defenders stood ${g === 'the shore' ? 'on' : 'in'} ${g}` : 'the defenders stood on stronger ground'
      return g ? `the attackers caught them ${g === 'the shore' ? 'on' : 'in'} ${g}, short of the town's stronger ground` : 'the attackers forced battle on open ground'
    }
    case BattleFactor.Ford: return f.def ? 'the defenders held the ford' : 'the attackers won the crossing'
    case BattleFactor.Command: {
      const c = f.def ? B.cmdD[b] : B.cmdA[b]
      const n = commanderName(h, c)
      if (!f.forWinner || !top) return n && n !== 'an unnamed captain' ? `${n} was the better captain` : `${side} were the better led`
      return n && n !== 'an unnamed captain' ? `${n} outgeneralled the enemy` : `${side} were the better led`
    }
    case BattleFactor.Supply: return `hunger thinned the ranks of ${other}`
    case BattleFactor.Sickness: return `sickness ran through the camp of ${other}`
    case BattleFactor.Surprise: return w === BattleWeather.Fog ? `fog gave ${side} surprise` : `${side} caught the enemy unready`
    case BattleFactor.Rain: return w === BattleWeather.Snow ? (f.def ? 'the snow blunted the attack' : 'the snow blunted the defence') : f.def ? 'the rain blunted the attack' : 'the rain blunted the defence'
    case BattleFactor.Snow: return f.def ? (f.forWinner ? 'snow broke the attack' : 'the snow told on the attackers') : 'the snow told on the defenders'
    case BattleFactor.Heat: return f.def ? 'the heat told on the attackers' : 'the heat told on the defenders'
    case BattleFactor.Morale: return f.def ? 'the defenders\' line was the steadier' : 'the attackers\' line was the steadier'
    case BattleFactor.Height: return f.def ? 'the defenders held the higher ground' : 'the attackers came down from the heights'
    case BattleFactor.Winter: return f.def ? 'winter wore down the attackers' : 'winter wore down the defenders'
  }
  return ''
}

/** The battle's first decider as a noun phrase, to stand after "Decided by" ("the attackers' numbers, some 5,000 against 3,300", "the ford, held by the defenders"); the sentences use factorClause. */
export function factorNoun(h: History, b: number, f: DecidingFactor): string {
  const B = h.battles
  const w = B.weather[b]
  const side = f.def ? 'the defenders' : 'the attackers', other = f.def ? 'the attackers' : 'the defenders'
  switch (f.id) {
    case NUMBERS: {
      const many = f.def ? B.menD[b] : B.menA[b], few = f.def ? B.menA[b] : B.menD[b]
      return `${side}' numbers, some ${roundMen(many)} against ${roundMen(few)} (${toldOdds(many, few)})`
    }
    case BattleFactor.Ground: {
      const g = groundWord(B.flags[b])
      const at = g ? `${g === 'the shore' ? 'on' : 'in'} ${g}` : ''
      if (f.def) return g ? `the defenders' stand ${at}` : 'the defenders\' stronger ground'
      return g ? `the attackers' choice of field, ${at}, short of the town's stronger ground` : 'the attackers\' choice of field, on open ground'
    }
    case BattleFactor.Ford: return f.def ? 'the ford, held by the defenders' : 'the crossing, won by the attackers'
    case BattleFactor.Command: {
      const n = commanderName(h, f.def ? B.cmdD[b] : B.cmdA[b])
      return n && n !== 'an unnamed captain' ? `${n}, who outgeneralled the enemy` : `the better captain of ${side}`
    }
    case BattleFactor.Supply: return `hunger in the ranks of ${other}`
    case BattleFactor.Sickness: return `sickness in the camp of ${other}`
    case BattleFactor.Surprise: return w === BattleWeather.Fog ? `the fog, which gave ${side} surprise` : `surprise: ${side} caught the enemy unready`
    case BattleFactor.Rain: return `the ${w === BattleWeather.Snow ? 'snow' : 'rain'}, which blunted the ${f.def ? 'attack' : 'defence'}`
    case BattleFactor.Snow: return f.def ? 'the snow, which broke the attack' : 'the snow, which told on the defenders'
    case BattleFactor.Heat: return `the heat, which told on ${other}`
    case BattleFactor.Morale: return `the steadier line of ${side}`
    case BattleFactor.Height: return f.def ? 'the higher ground, held by the defenders' : 'the attack from the heights'
    case BattleFactor.Winter: return `the winter, which wore down ${other}`
  }
  return ''
}

/** The turn of the day as a noun phrase, to stand after "Decided by", or ''. */
export function turnNoun(h: History, b: number): string {
  const t = battleTurn(h, b)
  if (!t) return ''
  const side = t.toDef ? 'the defenders' : 'the attackers', from = t.toDef ? 'the attackers' : 'the defenders'
  return t.kind === 'joined' ? `${reliefName(h, b)}, some ${roundMen(t.men)} strong, which came up beside ${side}` : `a wing of ${from}, perhaps ${roundMen(t.men)} men, which went over to ${side}`
}

/** What decided the battle as a clause, for a sentence ("the attackers' numbers told, …"): fortune, the turn of the day or the first decider, or ''. */
export function decidingClause(h: History, b: number): string {
  if (fortuneDecided(h, b)) return fortuneWords(h, b)
  if (turnLeads(h, b)) return turnClause(h, b)
  const { top } = decidingSplit(h, b)
  return top ? factorClause(h, b, top) : ''
}

const fortuneWords = (h: History, b: number) => `fortune: before the day's luck the victors had ${chanceWords(victorsChance(h, b) ?? 0)}`

/** n4c: the battle's factors split for the summaries: the first decider (the heaviest that favoured the victors), the others for them, those against them. */
export function decidingSplit(h: History, b: number): { top: DecidingFactor | null; also: DecidingFactor[]; con: DecidingFactor[] } {
  const fs = rankedFactors(h, b)
  const pro = fs.filter((f) => f.forWinner), con = fs.filter((f) => !f.forWinner)
  return { top: pro[0] ?? null, also: pro.slice(1), con }
}

/** The short form for a caption ("the ford"; "fog gave the defenders surprise"), the first deciding factor, or null. */
export function decidingShort(h: History, b: number): string | null {
  if (fortuneDecided(h, b)) return h.battles.winner[b] === 0 ? 'fortune favoured the attack against the odds' : 'fortune favoured the defence against the odds'
  const t = battleTurn(h, b)
  if (t && t.decided) return t.kind === 'joined' ? `${reliefName(h, b)} came up in time` : `a wing of ${t.toDef ? 'the attackers' : 'the defenders'} went over to the enemy`
  const { top, con } = decidingSplit(h, b)
  if (top) return factorClause(h, b, top)
  return con[0] ? `${h.battles.winner[b] === 0 ? 'the attackers' : 'the defenders'} won, though ${factorClause(h, b, con[0])}` : null
}

/** "What decided it" as a sentence (with the day's course: a winter campaign, mud, a frozen river), or ''. */
export function decidingSentence(h: History, b: number): string {
  const fs = decidingFactors(h, b)
  const { top, also, con } = decidingSplit(h, b)
  const c = h.battles.course?.[b] ?? 0
  let s = ''
  const pro = top ? [top, ...also] : []
  if (pro.length > 0) s = `It is said that ${pro.map((f, i) => factorClause(h, b, f, i === 0)).join(', and ')}${con.length ? `, though ${factorClause(h, b, con[0], false)}` : ''}.`
  else if (con.length > 0) s = `Though ${con.map((f) => factorClause(h, b, f, false)).join(' and ')}, the day went to ${h.battles.winner[b] === 0 ? 'the attackers' : 'the defenders'}.`
  if (fortuneDecided(h, b)) s = `By every reckoning the day should have gone the other way; the chroniclers can only call it fortune.${s ? ' ' + s : ''}` // (lane R5: Mohu)
  const extra: string[] = []
  if (c & BattleCourse.Frozen) extra.push('The river had frozen and gave the defenders nothing.')
  if ((c & BattleCourse.Winter) && !fs.some((f) => f.id === BattleFactor.Winter)) extra.push('It was a winter campaign.')
  if (c & BattleCourse.Mud) extra.push('The field was mud, and the pursuit bogged down.')
  return [s, ...extra].filter(Boolean).join(' ')
}

/**
 * Narrate-only archetypes the merged code already produces (battles-fiction §3 "narrate now"), as one closing line or '':
 * the last stand (A1: the beaten defenders outnumbered two to one, most of them lost, the victors bled), the Pyrrhic victory
 * (A12, the flag), weather deciding the day (A16: the first deciding factor is the weather's and favoured the victors).
 */
export function battleArchetype(h: History, b: number): 'last-stand' | 'pyrrhic' | 'weather' | null {
  const B = h.battles
  const fl = B.flags[b]
  const won = B.winner[b] === 0
  const fW = won ? B.lossA[b] / Math.max(1, B.menA[b]) : B.lossD[b] / Math.max(1, B.menD[b])
  const fL = won ? B.lossD[b] / Math.max(1, B.menD[b]) : B.lossA[b] / Math.max(1, B.menA[b])
  if (won && B.kind[b] !== BattleKind.Naval && B.menA[b] >= 2 * B.menD[b] && fL >= 0.6 && fW >= 0.1) return 'last-stand'
  if (fl & BattleFlag.Pyrrhic) return 'pyrrhic'
  const f = rankedFactors(h, b)[0] // (n4c: the heaviest factor, the numbers included)
  if (f && f.forWinner && !fortuneDecided(h, b) && !battleTurn(h, b) && (f.id === BattleFactor.Rain || f.id === BattleFactor.Snow || f.id === BattleFactor.Heat || (f.id === BattleFactor.Surprise && B.weather[b] === BattleWeather.Fog))) return 'weather'
  return null
}

const KIND_WORDS = ['A field battle', 'A siege assault', 'A relief', 'A sea fight', 'An ambush', 'A landing']
const WEATHER_WORDS = ['Clear', 'Rain', 'Fog', 'Snow', 'Heat']

/**
 * The ground in words: "a river crossing, in a wood; the defenders chose it", or "open ground". n4c: `height`, the side the
 * higher ground favoured (the Height factor: the slope between the site and the attackers' approach, which the terrain flags
 * do not show; play-test 2: "Ground: open ground" beside "came down from the heights").
 */
export function groundWords(fl: number, kind: number, height: 'att' | 'def' | null = null): string {
  const g: string[] = []
  if (fl & BattleFlag.Ford) g.push('a river crossing')
  if (fl & BattleFlag.Pass) g.push('a pass')
  if (fl & BattleFlag.Hill) g.push('hills')
  if (fl & BattleFlag.Wood) g.push('woods')
  if (fl & BattleFlag.Marsh) g.push('marsh')
  if (fl & BattleFlag.Coast) g.push('the shore')
  let s = g.length ? g.join(', ') : kind === BattleKind.Siege ? 'the walls' : kind === BattleKind.Naval ? 'open sea' : 'open ground'
  if (kind === BattleKind.Siege && g.length) s = `the walls, ${s}`
  if (height && kind !== BattleKind.Naval) s += height === 'att' ? ', sloping down from the attackers' : ', rising toward the defenders'
  if (kind !== BattleKind.Naval && kind !== BattleKind.Siege) s += fl & BattleFlag.GroundByDefender ? '; the defenders chose it' : '; the attackers chose it'
  return s
}

/** n4c: battle b's ground in words, with the higher ground where a factor of the day was the height. */
export function groundOf(h: History, b: number): string {
  const ht = decidingFactors(h, b).find((f) => f.id === BattleFactor.Height)
  return groundWords(h.battles.flags[b], h.battles.kind[b], ht ? (ht.def ? 'def' : 'att') : null)
}

/** Lane W5: "perhaps 1 chance in 100", "perhaps 8 chances in 100", "less than 1 chance in 100". */
export function chanceWords(p: number): string {
  const n = Math.round(100 * p)
  return n < 1 ? 'less than 1 chance in 100' : `perhaps ${n} chance${n === 1 ? '' : 's'} in 100`
}

/** n4c: "Decided by" (the heaviest factor for the victors), "Also" (the others for them), "Though" (those against them), as label / value rows. */
export function decidingRows(h: History, b: number): [string, string][] {
  const { top, also: also0, con } = decidingSplit(h, b)
  const rows: [string, string][] = []
  const t = battleTurn(h, b)
  // lane R5: fortune first when the victors had little chance (Mohu); the turn of the day when it went the victors' way
  const lead = fortuneDecided(h, b) ? fortuneWords(h, b)
    : turnLeads(h, b) ? turnNoun(h, b) : null
  const also = lead && top ? [top, ...also0] : also0
  if (lead) rows.push(['Decided by', lead])
  else if (top) rows.push(['Decided by', factorNoun(h, b, top)])
  const alsoText = also.map((f) => factorClause(h, b, f, false))
  if (t && t.forWinner && !turnLeads(h, b)) alsoText.push(turnClause(h, b)) // (a turn that only added to the victors' advantage, or came second to fortune)
  if (alsoText.length) rows.push(['Also', alsoText.join('; ')])
  const though = con.map((f) => factorClause(h, b, f, false))
  if (t && !t.forWinner) though.unshift(turnClause(h, b))
  if (though.length) rows.push([top || lead ? 'Though' : 'Won though', though.join('; ')])
  return rows
}

/** n5: the context panel's summary of battle b, as label / value rows (the chronicler's numbers, hedged). */
export function battleSummary(h: History, b: number): [string, string][] {
  const bd = battlesOf(h)
  if (!bd || b < 0 || b >= bd.B.count) return []
  const B = bd.B
  const fl = B.flags[b], c = B.course?.[b] ?? 0, kind = B.kind[b]
  const naval = kind === BattleKind.Naval
  const unit = naval ? ' ships' : ''
  const rows: [string, string][] = []
  rows.push(['Battle', `${KIND_WORDS[kind] ?? 'A battle'} for ${settlementName(h, B.target[b], B.year[b])}`])
  const cmd = (k: number) => { const n = captainWords(h, k); return n ? ` under ${n}` : '' }
  rows.push(['Attackers', `${sideName(h, B.attacker[b])}, some ${roundMen(B.menA[b])}${unit}${cmd(B.cmdA[b])}`])
  rows.push(['Defenders', `${sideName(h, B.defender[b])}, perhaps ${roundMen(B.menD[b])}${unit}${cmd(B.cmdD[b])}`])
  const tn = battleTurn(h, b)
  if (tn && tn.kind === 'joined') rows.push(['Relief', `${sideName(h, tn.third)}, some ${roundMen(tn.men)}, beside ${tn.toDef ? 'the defenders' : 'the attackers'}`]) // lane W5
  const temper = temperClauses(h, b)
  if (temper.length) rows.push(['Captains', temper.join('; ')]) // lane W5: what their temperaments did
  rows.push(['Ground', groundOf(h, b)])
  const wx = [WEATHER_WORDS[B.weather[b]] ?? 'Clear']
  if (c & BattleCourse.Winter) wx.push('winter campaign')
  if (c & BattleCourse.Mud) wx.push('mud')
  if (c & BattleCourse.Frozen) wx.push('the river frozen')
  if (fl & BattleFlag.Surprise) wx.push(fl & BattleFlag.SurpriseByDefender ? 'the defenders surprised the attackers' : 'the attackers surprised the defenders')
  rows.push(['Weather', wx.join(', ')])
  for (const [k, v] of decidingRows(h, b)) rows.push([k, v])
  const won = B.winner[b] === 0
  const la = B.lossA[b] / Math.max(1, B.menA[b]), ld = B.lossD[b] / Math.max(1, B.menD[b])
  rows.push(['Losses', `the attackers ${shareWords(la)}, the defenders ${shareWords(ld)}${tn && tn.kind === 'joined' ? `, the relief ${shareWords(1 - reliefLeft(h, b))}` : ''}${fl & BattleFlag.Pursuit ? ' (in the rout)' : ''}`])
  const arch = battleArchetype(h, b)
  const outcome = won ? (kind === BattleKind.Relief ? 'The besiegers were driven off' : naval ? 'The attackers won the sea' : `${settlementName(h, B.target[b], B.year[b])} fell`) : 'The defenders held'
  rows.push(['Outcome', `${outcome} ${hoursWords(B.hours[b])}${arch === 'last-stand' ? '; a last stand' : arch === 'pyrrhic' ? '; a Pyrrhic victory' : arch === 'weather' ? '; the weather decided it' : ''}`])
  return rows
}

/** Lane W5: " It is said that the cautious Veha chose the ground with care.", or ''. */
export function temperSentence(h: History, b: number): string {
  const t = temperClauses(h, b)
  return t.length ? ` Men remembered that ${t.join(', and that ')}.` : ''
}

/** The chronicle's account of battle b (one or two sentences). */
export function describeBattle(h: History, b: number): string {
  const bd = battlesOf(h)
  if (!bd) return 'A battle'
  const B = bd.B, C = bd.C
  const att = sideName(h, B.attacker[b]), def = sideName(h, B.defender[b])
  const won = B.winner[b] === 0
  const fl = B.flags[b]
  const under = (c: number, ruler: boolean) => (c < 0 ? '' : ruler ? ` led by ${captainWords(h, c)} in person` : ` under ${captainWords(h, c)}`)
  const cA = under(B.cmdA[b], B.cmdA[b] >= 0 && C.reign[B.cmdA[b]] >= 0), cD = under(B.cmdD[b], B.cmdD[b] >= 0 && C.reign[B.cmdD[b]] >= 0)
  const target = settlementName(h, B.target[b], B.year[b])
  const menA = `some ${roundMen(B.menA[b])} of ${att}${cA}`, menD = `perhaps ${roundMen(B.menD[b])} of ${def}${cD}`
  const title = battleTitle(h, b)
  const loser = won ? def : att
  const lossL = won ? B.lossD[b] / Math.max(1, B.menD[b]) : B.lossA[b] / Math.max(1, B.menA[b])
  let s: string
  switch (B.kind[b]) {
    case BattleKind.Siege: {
      const yr = B.siegeYear[b]
      s = `${title}${yr > 0 ? `, ${ordinalYear(yr + 1)} year` : ''}: ${menA} stormed the walls against ${menD}. `
      const tc = turnClause(h, b)
      if (tc) s += `In the midst of it ${tc}. `
      s += won ? `The walls were carried ${hoursWords(B.hours[b])}; the defenders lost, it is said, ${shareWords(lossL)} of their men.` : `The assault failed; the besiegers are said to have lost ${roundMen(B.lossA[b])}.`
      const why = decidingSentence(h, b)
      if (why) s += ' ' + why
      s += temperSentence(h, b)
      if (won) s += ` ${target} fell.`
      return s
    }
    case BattleKind.Relief:
      s = `${title}: ${menA} struck the besiegers' lines at ${target}, held by ${menD}. `
      break
    case BattleKind.Ambush:
      s = `${title}: the army of ${att}${cA}, some ${roundMen(B.menA[b])} strong, was caught on the march by ${menD}. `
      break
    case BattleKind.Landing:
      s = `${title}: ${menA} came ashore and met ${menD} on the strand. `
      break
    default:
      s = fl & BattleFlag.Ford ? `${title}: ${menA} forced the river against ${menD}. ` : `${title}: ${menA} met ${menD} on the way to ${target}. `
  }
  if (B.weather[b] === BattleWeather.Rain) s += 'Rain had soaked the field. '
  else if (B.weather[b] === BattleWeather.Snow) s += 'They fought in the snow. '
  else if (B.weather[b] === BattleWeather.Fog) s += 'A fog lay over the ground. '
  else if (B.weather[b] === BattleWeather.Heat) s += 'The heat was terrible. '
  const tc = turnClause(h, b)
  if (tc) s += `With the lines engaged, ${tc}. `
  s += `The ${loser} line broke ${hoursWords(B.hours[b])} and lost, it is said, ${shareWords(lossL)} of its men${fl & BattleFlag.Pursuit ? ' in the rout' : ''}.`
  const why = decidingSentence(h, b)
  if (why) s += ' ' + why
  s += temperSentence(h, b)
  const arch = battleArchetype(h, b)
  if (arch === 'last-stand') s += ` The defenders made a last stand, and it cost the victors dear.`
  else if (fl & BattleFlag.Pyrrhic) s += ' It was a victory that cost the victors nearly as much as defeat.'
  else if (fl & BattleFlag.Outnumbered) s += ' The victors had been outnumbered.'
  if (arch === 'weather') s += ' Men said afterwards that the weather, not the generals, decided the day.'
  if (won && B.kind[b] !== BattleKind.Relief) s += ` ${target} fell.`
  return s
}

function ordinalYear(n: number): string {
  return ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}th`
}

/** A short line for a battle row: "1203 · the Battle of Vebena Ford, won by Kubeta (Vebena fell)". */
export function battleShortLine(h: History, b: number): string {
  const bd = battlesOf(h)
  if (!bd) return ''
  const B = bd.B
  const won = B.winner[b] === 0
  const victor = sideName(h, won ? B.attacker[b] : B.defender[b])
  const fell = won && B.kind[b] !== BattleKind.Relief ? `; ${settlementName(h, B.target[b], B.year[b])} fell` : ''
  return `${B.year[b]} · ${battleName(h, b) || 'a battle'}, won by ${victor} (some ${roundMen(B.menA[b] + B.menD[b])} engaged${fell})`
}

/** Chronicle line for a battles event, or null. */
export function describeBattleEvent(h: History, e: HistoryEvent): string | null {
  const t = e.type as number
  if (!isBattleEvent(t)) return null
  const bd = battlesOf(h)
  const name = settlementName(h, e.settlement, e.year)
  switch (t) {
    case EventType.BattleFought:
      return bd && e.value >= 0 && e.value < bd.B.count ? describeBattle(h, e.value) : `A battle is fought for ${name}`
    case EventType.SiegeLaid:
      return `The siege of ${name} begins` + (e.other >= 0 ? ` (the besiegers come from ${settlementName(h, e.other, e.year)})` : '')
    case EventType.CommanderFell: {
      const who = commanderName(h, e.value) || 'A commander'
      const b = bd ? bd.C.fateBattle[e.value] : -1
      const where = bd && b >= 0 ? battleName(h, b) : `the battle for ${name}`
      return (e.extra ?? 0) === 1 ? `${who} is taken prisoner at ${where}` : `${who} falls at ${where}`
    }
    case EventType.CommanderRenowned: {
      const who = commanderName(h, e.value) || 'A commander'
      return `After the battle for ${name}, ${who}'s name is known across ${e.other >= 0 ? `the realm of ${settlementName(h, e.other, e.year)}` : 'the land'}`
    }
    case EventType.CommanderDismissed:
      return `${commanderName(h, e.value) || 'A general'} is relieved of command after the defeat at ${name}`
    case EventType.GeneralSeized:
      return `The general ${commanderName(h, e.value) || ''} takes the throne at ${name}`.replace('  ', ' ')
    case EventType.GeneralRose:
      return `The general ${commanderName(h, e.value) || ''} raises a rising at ${name}`.replace('  ', ' ')
    case EventType.GeneralTurned:
      return `The general ${commanderName(h, e.value) || ''} goes over to the enemy with ${name}`.replace('  ', ' ')
    // lane R5 (battles-fiction 470-472): the chronicle hedges the motive
    case EventType.BattleJoined: {
      const bn = bd && e.value >= 0 && e.value < bd.B.count ? battleName(h, e.value) : `the battle for ${name}`
      const t = bd && e.value >= 0 && e.value < bd.B.count ? battleTurn(h, e.value) : null
      const from = t && t.kind === 'joined' ? reliefName(h, e.value) : 'a relief' // lane W5: by its realm, as in the caption and the replay
      return `At ${bn}, ${from}, some ${roundMen(e.extra ?? 0)} strong, comes up beside ${t ? (t.toDef ? 'the defenders' : 'the attackers') : 'its friends'} in the midst of the fighting`
    }
    case EventType.WingDefected: {
      const bn = bd && e.value >= 0 && e.value < bd.B.count ? battleName(h, e.value) : `the battle for ${name}`
      const who = (e.extra ?? -1) >= 0 ? `the men of ${commanderName(h, e.extra ?? -1)}` : 'the levies of a town lately taken'
      // lane W5: a battle has two sides: the wing leaves one realm's host for the other's, and the line says who lost the day
      const b = e.value
      const t = bd && b >= 0 && b < bd.B.count ? battleTurn(h, b) : null
      if (!t || t.kind !== 'defected') return `At ${bn}, with the lines engaged, ${who} go over to the enemy; it is not agreed why`
      const B = bd!.B
      const to = t.toDef ? B.defender[b] : B.attacker[b], left = t.toDef ? B.attacker[b] : B.defender[b]
      const lost = B.winner[b] === 0 ? B.defender[b] : B.attacker[b]
      return `At ${bn}, with the lines engaged, ${who} leave the host of ${sideName(h, left)} and go over to ${sideName(h, to)}; it is not agreed why. ${sideName(h, lost)} ${t.forWinner ? 'lost the day' : 'lost the day all the same'}`
    }
    case EventType.GeneralRecalled:
      return `The general ${commanderName(h, e.value) || ''}, victorious before ${name}, is recalled by the court of ${e.other >= 0 ? settlementName(h, e.other, e.year) : 'his realm'}; some say it feared him more than the enemy`.replace('  ', ' ')
  }
  return null
}

/** Inspector line for a battles event from the point of view of settlement `id`, or null. */
export function describeBattleEventFor(h: History, e: HistoryEvent, id: number): string | null {
  const t = e.type as number
  if (!isBattleEvent(t)) return null
  const bd = battlesOf(h)
  const self = e.settlement === id
  switch (t) {
    case EventType.BattleFought: {
      if (!bd || e.value < 0 || e.value >= bd.B.count) return self ? 'A battle was fought for it' : 'Its army fought a battle'
      const B = bd.B, b = e.value
      const won = B.winner[b] === 0
      const n = battleName(h, b) || 'a battle'
      return self ? `${n.charAt(0).toUpperCase() + n.slice(1)}: ${won ? 'the attackers won' : 'the defenders held'}` : `Its army fought ${n} and ${won ? 'won' : 'was beaten'}`
    }
    case EventType.SiegeLaid:
      return self ? 'Besieged' : `Its army laid siege to ${settlementName(h, e.settlement, e.year)}`
    case EventType.CommanderFell:
      return `${commanderName(h, e.value) || 'A commander'} ${(e.extra ?? 0) === 1 ? 'was taken' : 'fell'} in the battle for it`
    case EventType.CommanderRenowned:
      return self ? `${commanderName(h, e.value) || 'A commander'} won renown in the battle for it` : `Its general ${commanderName(h, e.value)} won renown`
    case EventType.CommanderDismissed:
      return self ? `${commanderName(h, e.value) || 'A general'} was relieved after the defeat here` : `Its general ${commanderName(h, e.value)} was relieved`
  }
  return describeBattleEvent(h, e)
}

/** Chronicle / inspector dot class for a battles event, or null. */
export function battleEventKind(e: HistoryEvent): 'battle' | null {
  return isBattleEvent(e.type as number) ? 'battle' : null
}

/** Whether a battles event is a chronicle headline: a great battle (BATTLE.logMen x 4 engaged), a ruler in the field, a commander's renown. */
export function isBattleHeadline(h: History, e: HistoryEvent): boolean {
  const t = e.type as number
  if (t === EventType.CommanderRenowned || t === EventType.GeneralSeized || t === EventType.GeneralRose || t === EventType.BattleJoined || t === EventType.WingDefected || t === EventType.GeneralRecalled) return true
  if (t !== EventType.BattleFought) return false
  const bd = battlesOf(h)
  if (!bd || e.value < 0 || e.value >= bd.B.count) return false
  const B = bd.B, b = e.value
  return B.menA[b] + B.menD[b] >= 6000 || (B.flags[b] & BattleFlag.RulerLed) !== 0
}

/** The fate of a commander in words ("fell at the Battle of X in 1203"). */
export function commanderFateWords(h: History, c: number): string {
  const bd = battlesOf(h)
  if (!bd) return ''
  const C = bd.C
  const at = C.fateBattle[c] >= 0 ? ` at ${battleName(h, C.fateBattle[c])}` : ''
  const y = C.fateYear[c] >= 0 ? ` in ${C.fateYear[c]}` : ''
  switch (C.fate[c]) {
    case CommanderFate.Slain: return `fell${at}${y}`
    case CommanderFate.Taken: return `was taken${at}${y}`
    case CommanderFate.Dismissed: return `was relieved of command${y}`
    case CommanderFate.Retired: return C.reign[c] >= 0 ? `led until the reign ended${y}` : `retired${y}`
    case CommanderFate.Seized: return `took the throne${y}`
    case CommanderFate.Rose: return `rose against the realm${y}`
    case CommanderFate.Turned: return `went over to the enemy${y}`
    case CommanderFate.RealmEnded: return `outlived the realm${y}`
    case CommanderFate.Recalled: return `was recalled by the court in the hour of victory${y}`
  }
  return 'still served'
}

// ---------- n4c: the replay's figures (battleMap.ts) ----------

/**
 * n4c: men still standing as the chroniclers count them: the start's round figure less the losses' own (rounded finer),
 * so the end counter shows every loss (play-test 2: 11,000 "still standing" after 140 lost) and adds up with the sub-title.
 */
export function standingWords(men: number, left: number): string {
  const lost = men * (1 - Math.min(1, Math.max(0, left)))
  if (lost < 0.5) return roundMen(men)
  const start = Number(roundMen(men).replace(/,/g, ''))
  const l = Number(roundMen(lost).replace(/,/g, ''))
  return Math.max(10, start - Math.min(l, start - 10)).toLocaleString('en-US')
}

/** CIE Lab of a colour (D65). */
function labOf(c: [number, number, number]): [number, number, number] {
  const f = (u: number) => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4 }
  const [r, g, bl] = c.map(f)
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * bl, z = (0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))]
}
/**
 * n4c: whether two sides' colours tell apart on the field's small figures: a lightness gap of SIDE_MIN_DL, or (both of
 * some colour) hues SIDE_MIN_HUE degrees apart in Lab, or (greys) a ΔE of SIDE_MIN_DELTA_E. (Play-test 2's teal and green
 * are ΔE 56 apart but 32° in hue at one lightness: hard to tell, so ΔE alone is not the test.)
 */
export function sidesDistinct(a: [number, number, number], b: [number, number, number]): boolean {
  const p = labOf(a), q = labOf(b)
  if (Math.abs(p[0] - q[0]) >= SIDE_MIN_DL) return true
  const cp = Math.hypot(p[1], p[2]), cq = Math.hypot(q[1], q[2])
  if (cp >= 20 && cq >= 20) {
    let dh = Math.abs(Math.atan2(p[2], p[1]) - Math.atan2(q[2], q[1])) * (180 / Math.PI)
    if (dh > 180) dh = 360 - dh
    return dh >= SIDE_MIN_HUE
  }
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= SIDE_MIN_DELTA_E
}
const SIDE_MIN_DL = 20, SIDE_MIN_HUE = 60
/** Lane W5: the least ΔE between the sides over normal sight and the dichromacies (worstDeltaE). */
const SIDE_MIN_CVD = 25
function parseCss(c: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(c.trim())
  if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
  const r = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c)
  return r ? [Number(r[1]), Number(r[2]), Number(r[3])] : null
}
/** n4c: the least ΔE between two greyish sides' colours (sidesDistinct). */
export const SIDE_MIN_DELTA_E = 30
const SIDE_FALLBACK = ['#e05a4f', '#4a7fd6', '#f0c330', '#f2f2f2', '#9b59d0', '#1f1f1f']

/**
 * Lane W5: a colour as a dichromat sees it (Machado, Oliveira and Fernandes 2009, "A physiologically-based model for simulation
 * of color vision deficiency", severity 1.0, linear RGB): 'p' protanopia, 'd' deuteranopia, 't' tritanopia.
 */
export function asSeenBy(c: [number, number, number], kind: 'p' | 'd' | 't'): [number, number, number] {
  const M = CVD[kind]
  const lin = c.map((u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4 })
  return [0, 1, 2].map((i) => {
    const v = Math.min(1, Math.max(0, M[3 * i] * lin[0] + M[3 * i + 1] * lin[1] + M[3 * i + 2] * lin[2]))
    return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
  }) as [number, number, number]
}
const CVD = {
  p: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  d: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  t: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
} as const

/** Lane W5: the least ΔE (CIE76) between two colours over normal sight and the three dichromacies. */
export function worstDeltaE(a: [number, number, number], b: [number, number, number]): number {
  const dE = (p: [number, number, number], q: [number, number, number]) => { const u = labOf(p), v = labOf(q); return Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]) }
  return Math.min(dE(a, b), ...(['p', 'd', 't'] as const).map((k) => dE(asSeenBy(a, k), asSeenBy(b, k))))
}
/** Lane W5: the least worstDeltaE between the relief and each side. */
export const RELIEF_MIN_DELTA_E = 35
const RELIEF_COLOURS = ['#ffd21f', '#ffffff', '#111111', '#e8389a', '#1746c8', '#ff7a1a', '#12b0a0', '#f7a8c8', '#8c1414', '#7fd8ff']

/**
 * Lane W5 (play-test 4: a dark blue relief beside cyan attackers): the relief's colour: its realm's own when it tells apart from
 * both sides in every kind of sight, else the fixed colour that is furthest from the nearer of the two. The replay also hatches
 * its blocks, so it never rests on colour alone.
 */
export function reliefColour(own: string | undefined, a: string, d: string): string {
  const pa = parseCss(a), pd = parseCss(d)
  if (!pa || !pd) return own ?? RELIEF_COLOURS[0]
  const gap = (c: [number, number, number]) => Math.min(worstDeltaE(c, pa), worstDeltaE(c, pd))
  const po = own ? parseCss(own) : null
  if (po && gap(po) >= RELIEF_MIN_DELTA_E && sidesDistinct(po, pa) && sidesDistinct(po, pd)) return own!
  let best = RELIEF_COLOURS[0], g = -1
  for (const f of RELIEF_COLOURS) { const x = gap(parseCss(f)!); if (x > g) { g = x; best = f } }
  return best
}

/** The attackers' and defenders' colours: their realms', unless too alike; then the defenders take the most distinct of a fixed set (the attackers keep theirs). */
export function sideColours(a: string | undefined, d: string | undefined): [string, string] {
  const ca = a ?? SIDE_FALLBACK[0], cd = d ?? SIDE_FALLBACK[1]
  const pa = parseCss(ca), pd = parseCss(cd)
  const apart = (q: [number, number, number]) => sidesDistinct(pa!, q) && worstDeltaE(pa!, q) >= SIDE_MIN_CVD // (lane W5: red and green are one colour to many)
  if (!pa || !pd || apart(pd)) return [ca, cd]
  for (const f of SIDE_FALLBACK) if (apart(parseCss(f)!)) return [ca, f] // (the first distinct one, in a fixed order: the same pair reads the same)
  const best = SIDE_FALLBACK[3]
  return [ca, best]
}

/** Lane Y1: a line about a battle told from one side ("the defenders held the ford" -> "our men held the ford"): `usAtt`, we were the attackers; `foe`, the other side's words. */
export function fromOurSide(text: string, usAtt: boolean, foe: string): string {
  const w = (us: boolean, own: string) => (us ? `our men${own && '’s'}` : own ? `${foe.replace(/^the men of /, '')}’s` : foe)
  return text
    .replace(new RegExp(`(wing of the ${usAtt ? 'defenders' : 'attackers'} (?:goes|went) over) to the enemy`), '$1 to us')
    .replace(/the attackers(')?/gi, (_, q) => w(usAtt, q ?? '')).replace(/the defenders(')?/gi, (_, q) => w(!usAtt, q ?? ''))
}
