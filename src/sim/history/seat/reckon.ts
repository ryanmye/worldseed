// seat: lane v10b (war odds a player can trust). One reckoning over all the wars the realm is in, or would be in. AI play-test #9: the strike
// card gave 4 chances in 10; a year later "War is declared on us" gave 1 in 10, because it counted only the one new enemy. Now every card of a
// war asks the same thing: when we are at war with nobody, shall we hold more towns than today, or fewer?
//
// Pure reads: no draw, no event. The counts of our wars (ps.pWars) are raised while a war not yet declared is weighed, and put back.
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { inCrisis, projAt } from '../polity/state.ts'
import { smoothstep } from '../../util.ts'
import { BondKind, WarKind } from '../../../contract.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { allied } from '../polity/bonds.ts'
import { relIdx } from '../polity/relations.ts'
import { ARMS, POLITY, WAR } from '../polity/params.ts'
import { armsAdv } from '../polity/arms.ts'
import { nextFront } from '../polity/war.ts'
import { crisisDrive } from '../beliefs/bargain.ts'
import { BELIEF } from '../beliefs/params.ts'
import { rulerWar } from '../rulers/system.ts'
import { rivalPair } from './rival.ts'
import { STEER } from './steerParams.ts'
import { steerWear } from './steer.ts'

/** One enemy of ours in a war under way (war >= 0) or weighed (-1). */
export interface Front {
  foe: number
  war: number
  /** We attack (we strike every year; the attacked strikes back from odds of WAR.counter). */
  att: boolean
  /** The odds (A / D) of our next strike on them and of theirs on us. */
  ours: number
  theirs: number
  /** Their next strike is at our capital; ours at theirs. */
  atCap: boolean
  onCap: boolean
  /** Their exhaustion, their army over ours, their towns, the years of the war, and that it is a civil war. */
  worn: number
  mass: number
  towns: number
  years: number
  civil: boolean
}

/** What the player chooses in war `war`, as the rules have it: another captain's temperament, a line held, men hired. */
export interface Way { war: number; trait?: number; line?: boolean; might?: number }

/** The fronts of p in all its wars, with wars on `add` as if declared (`theirs`: they on us, as a friend of the attacked comes). */
export function frontsOf(s: HistoryState, ps: PolityState, p: number, add: readonly { foe: number; att: boolean }[] = [], way: Way | null = null): Front[] {
  const out: Front[] = [], T = s.steer
  const one = (foe: number, war: number, att: boolean) => {
    const mine = way !== null && way.war === war && war >= 0, might = way?.might ?? 1
    if (mine && way.trait !== undefined && T !== null) T.as = way.trait
    const [a, , v] = nextFront(s, ps, war, p, foe), [b, , t] = nextFront(s, ps, war, foe, p)
    if (T !== null) T.as = -1
    const line = mine && way.line === true
    out.push({ foe, war, att, ours: line ? 0 : a * might, theirs: b / might / (line ? STEER.line : 1), atCap: t >= 0 && t === ps.pCapital[p], onCap: v >= 0 && v === ps.pCapital[foe],
      worn: Math.min(1, ps.pExh[foe]), mass: ps.pMass[foe] / (ps.pMass[p] + 1e-9), towns: ps.pMembers[foe], years: war >= 0 ? s.year - ps.wStart[war] : 0, civil: war >= 0 && ps.wKind[war] === WarKind.CivilWar })
  }
  for (const x of add) { ps.pWars[p]++; ps.pWars[x.foe]++ }
  for (const w of ps.activeWars) if (ps.wAtt[w] === p || ps.wDef[w] === p) one(ps.wAtt[w] === p ? ps.wDef[w] : ps.wAtt[w], w, ps.wAtt[w] === p)
  for (const x of add) one(x.foe, -1, x.att)
  for (const x of add) { ps.pWars[p]--; ps.pWars[x.foe]-- }
  return out
}

/** The first year from `from` on in which realms declare wars of their own (polity/system.ts: every POLITY.slowStep years). */
export const nextStep = (from: number): number => Math.ceil(from / POLITY.slowStep) * POLITY.slowStep

/**
 * How hard x would press for a war on p at the next slow step, were p at war with `more` enemies more: the chance of polity/war.ts declarations
 * before the bargain (0: it cannot come). A friend sworn to us or in a truce with us comes only by breaking its oath: `oath`.
 */
export function pressOf(s: HistoryState, ps: PolityState, p: number, x: number, more: number): { press: number; oath: boolean } {
  const none = { press: 0, oath: false }, r = relIdx(ps, x, p)
  if (r < 0 || ps.pEnded[x] >= 0 || ps.relEdges[r].length === 0 || atWar(ps, x, p) || bound(ps, x, p) || ps.pWars[x] >= WAR.maxWars) return none
  if (s.rival !== null && rivalPair(s.rival, x, p)) return none
  const oath = nextStep(s.year + 1) < ps.relTruce[r] || allied(ps, x, p)
  const rv = smoothstep(WAR.rLow, WAR.rHigh, ps.relR[r])
  if (rv <= 0) return { press: 0, oath }
  ps.pWars[p] += more
  let adv = 0, front = -1, at = 0
  const E = ps.relEdges[r]
  for (let e = 0; e < E.length; e += 3) {
    const u = ps.polity[E[e]] === x ? E[e] : E[e + 1], v = u === E[e] ? E[e + 1] : E[e]
    if (ps.polity[u] !== x || ps.polity[v] !== p) continue
    const d = ps.dist[u] + E[e + 2], z = projAt(ps, x, d) / (projAt(ps, p, ps.dist[v]) + 1e-9)
    if (z > adv) { adv = z; front = v; at = d }
  }
  let y = 0
  if (front >= 0) {
    const og = ps.og !== null && ps.og.arms ? ps.og : null, k = og ? armsAdv(ps, og, r, x) : 1
    const drive = s.bel !== null && !BELIEF.shadow ? crisisDrive(s, ps, s.bel, x, p, front, at, adv * k, k) * BELIEF.pressMul : smoothstep(WAR.advLow, WAR.advHigh, adv * k)
    y = POLITY.slowStep * WAR.declare * rv * drive * (inCrisis(s, ps, p) ? WAR.crisisMul : 1) * (1 - Math.min(1, ps.pExh[x])) * (s.rul !== null ? rulerWar(s.rul, x) : 1)
  }
  ps.pWars[p] -= more
  return { press: y, oath }
}
void ARMS; void BondKind; void steerWear
