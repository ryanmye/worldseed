// battles: the general recalled in victory (lane R5; battles-fiction A9, "Yue Fei's gold plaques"). Switch: BATTLE_TERMS.recall
// (BattleTerms.recall), not neutral only.
//
// A general (not a ruler) of polity p is recallable this year when he serves, his fame is at least renown / 2, he has won at
// least recallWins battles in his current war (still going), and he took a town within recallHops of the enemy's capital this
// year (battleFought keeps cWarWins and cNearCap). The court's suspicion is the coup factor's excess, zeta = battleCoup - 1
// (0..2: his fame against the throne). An AI realm recalls him with chance recall x zeta x (1 - ability / 1.6) (x belovedRecall
// for a Beloved general), one course draw per recallable general a year ('history-battles-course', after the year's battles);
// the seat's realm is asked instead (DecisionKind.Recall; the order OrderKind.Recall acts without a draw).
// A recall: fate Recalled (CommanderFate 10), the war's next appointment is a new man (commanderOf), he is no longer the realm's
// veteran, his base town loses recallAsab of its asabiya, GeneralRecalled 472, and the next year's peace chance of the war
// gains recallPeace (C6 factor 5, lifting the gates like a decisive battle: the court wants peace).

import { CommanderFate, EventType } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { BATTLE } from './params.ts'
import type { BattleState } from './state.ts'
import { battleCoup, fameNow } from './commanders.ts'
import { CommanderTrait } from '../../../contract.ts'

/** Whether general c of polity p is recallable this year (see the file comment). */
function recallable(s: HistoryState, bs: BattleState, ps: PolityState, c: number, p: number, year: number): boolean {
  if (bs.cPolity[c] !== p || bs.cReign[c] >= 0 || bs.cFate[c] !== CommanderFate.Serving) return false
  if (bs.cNearCap[c] !== year) return false
  const F = bs.diag.recallFunnel
  F[0]++
  if (bs.cWarWins[c] < BATTLE.recallWins) return false
  F[1]++
  const w = bs.cWar[c]
  if (w < 0 || ps.wEnd[w] >= 0) return false
  if (s.year - bs.cBorn[c] >= bs.cRetire[c]) return false
  if (fameNow(bs, c, s.year) < BATTLE.renown / 2) return false
  F[2]++
  return true
}

/** p's general recallable for his victories of `year` (default this year; the order looks at last year's), the most famous, or -1. Read by the seat's watcher (the Recall card) and the order. */
export function recallCandidate(s: HistoryState, bs: BattleState, ps: PolityState, p: number, year = s.year): number {
  if (!bs.terms.recall) return -1
  let best = -1, bf = -1
  for (let c = bs.cPolity.length - 1; c >= 0; c--) {
    if (bs.cLast[c] !== year || !recallable(s, bs, ps, c, p, year)) continue
    if (bs.cFame[c] > bf) { best = c; bf = bs.cFame[c] }
  }
  return best
}

/** Recalls general c (see the file comment). */
export function recallGeneral(s: HistoryState, bs: BattleState, ps: PolityState, c: number): void {
  const p = bs.cPolity[c], w = bs.cWar[c]
  bs.cFate[c] = CommanderFate.Recalled; bs.cFateYear[c] = s.year; bs.cFateWar[c] = w
  if (p < bs.pVeteran.length && bs.pVeteran[p] === c) bs.pVeteran[p] = -1
  while (bs.wRecall.length <= w) bs.wRecall.push(-1)
  bs.wRecall[w] = s.year
  const base = bs.cBase[c]
  if (base >= 0 && s.abandoned[base] < 0 && ps.polity[base] === p) { const a = ps.asab[base] - BATTLE.recallAsab; ps.asab[base] = a > 0 ? a : 0 }
  const lb = bs.cLastBattle[c]
  s.events.push({ year: s.year, type: EventType.GeneralRecalled, settlement: lb >= 0 ? bs.bTarget[lb] : ps.pCapital[p], other: ps.pCapital[p], value: c, extra: w })
  bs.diag.recalls++
}

/** Yearly, after the campaigns: AI realms' courts recall their winning generals (the seat's realm is asked instead). */
export function recallYear(s: HistoryState, ps: PolityState, bs: BattleState): void {
  if (!bs.terms.recall) return
  const crng = bs.crng!
  const R = s.rul
  // (only generals who fought this year can be recallable: scan the year's battles' commanders, in battle order)
  const B = bs.bYear.length
  let b0 = B
  while (b0 > 0 && bs.bYear[b0 - 1] === s.year) b0--
  for (let b = b0; b < B; b++) {
    if (bs.bWinner[b] !== 0) continue // (cNearCap: the attackers took a town)
    const c = bs.bCmdA[b]
    const p = bs.cPolity[c]
    if (bs.cLastBattle[c] !== b) continue // (once a year: at his last battle of the year)
    if (p === bs.seat || !recallable(s, bs, ps, c, p, s.year)) continue
    bs.diag.recallFunnel[3]++
    const zeta = battleCoup(s, bs, p) - 1
    const ab = R !== null && p < R.pcap && R.cur[p] >= 0 ? R.rAbility[R.cur[p]] : 1
    let k = 1 - ab / 1.6
    if (k < 0) k = 0
    const chance = BATTLE.recall * zeta * k * (bs.terms.traits && bs.cTrait[c] === CommanderTrait.Beloved ? BATTLE.belovedRecall : 1)
    if (crng.next() < chance) recallGeneral(s, bs, ps, c)
  }
}

/** C6 factor 5: whether war w's general was recalled last year (the court wants peace this year). */
export function battleRecalled(bs: BattleState, w: number, year: number): boolean {
  return w < bs.wRecall.length && bs.wRecall[w] === year - 1
}
