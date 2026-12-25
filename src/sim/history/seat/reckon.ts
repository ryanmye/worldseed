// seat: lane v10b (war odds a player can trust). One reckoning over all the wars the realm is in, or would be in. AI play-test #9: the strike
// card gave 4 chances in 10; a year later "War is declared on us" gave 1 in 10, because it counted only the one new enemy. Now every card of a
// war asks the same thing: when we are at war with nobody, shall we hold more towns than today, or fewer?
//
// Pure reads: no draw, no event. The counts of our wars (ps.pWars) are raised while a war not yet declared is weighed, and put back.
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { inCrisis, projAt } from '../polity/state.ts'
import { smoothstep } from '../../util.ts'
import { WarKind } from '../../../contract.ts'
import type { Outlook, SeatOutlook } from '../../../contract.ts'
import { expD, logD } from '../../detMath.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { allied } from '../polity/bonds.ts'
import { relIdx } from '../polity/relations.ts'
import { POLITY, WAR } from '../polity/params.ts'
import { armsAdv } from '../polity/arms.ts'
import { nextFront } from '../polity/war.ts'
import { crisisDrive } from '../beliefs/bargain.ts'
import { BELIEF } from '../beliefs/params.ts'
import { rulerWar } from '../rulers/system.ts'
import { rivalGathered, rivalPair } from './rival.ts'
import { STEER, told } from './steerParams.ts'
import { FoeRole, type Foe } from './foes.ts'
import { steerHolds } from './steer.ts'
import { finRevOrd } from '../finance/hooks.ts'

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
export interface Way { war: number; trait?: number; line?: boolean; might?: number; /** A friend of ours takes the field against them. */ friend?: boolean }

/** The fronts of p in all its wars, with wars on `add` as if declared (`theirs`: they on us, as a friend of the attacked comes). */
export function frontsOf(s: HistoryState, ps: PolityState, p: number, add: readonly { foe: number; att: boolean }[] = [], way: Way | null = null): Front[] {
  const out: Front[] = [], T = s.steer
  const one = (foe: number, war: number, att: boolean) => {
    const mine = way !== null && way.war === war && war >= 0, might = way?.might ?? 1
    if (mine && way.trait !== undefined && T !== null) T.as = way.trait
    const [a, , v] = nextFront(s, ps, war, p, foe), [b, , t] = nextFront(s, ps, war, foe, p)
    if (T !== null) T.as = -1
    const line = mine && way.line === true, held = T !== null && war >= 0 && steerHolds(T, s, war, p) // (held already: their odds have it, we do not strike)
    out.push({ foe, war, att, ours: line || held ? 0 : a * might, theirs: b / might / (line && !held ? STEER.line : 1), atCap: t >= 0 && t === ps.pCapital[p], onCap: v >= 0 && v === ps.pCapital[foe],
      worn: Math.min(1, ps.pExh[foe]), mass: ps.pMass[foe] / (ps.pMass[p] + 1e-9), towns: ps.pMembers[foe], years: war >= 0 ? s.year - ps.wStart[war] : 0, civil: war >= 0 && ps.wKind[war] === WarKind.CivilWar })
  }
  const pressed = way?.friend && way.war >= 0 ? (ps.wAtt[way.war] === p ? ps.wDef[way.war] : ps.wAtt[way.war]) : -1
  if (pressed >= 0) ps.pWars[pressed]++
  for (const x of add) { ps.pWars[p]++; ps.pWars[x.foe]++ }
  for (const w of ps.activeWars) if (ps.wAtt[w] === p || ps.wDef[w] === p) one(ps.wAtt[w] === p ? ps.wDef[w] : ps.wAtt[w], w, ps.wAtt[w] === p)
  for (const x of add) one(x.foe, -1, x.att)
  for (const x of add) { ps.pWars[p]--; ps.pWars[x.foe]-- }
  if (pressed >= 0) ps.pWars[pressed]--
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

const lg = (x: number, a: number, b: number): number => logD(x < a ? a : x > b ? b : x)
const chance = (z: number): number => 1 / (1 + expD(-z))
const win = (r: number): number => (r * r) / (r * r + 1)
/** What the odds are read for: a war not yet begun (the first blow is ours, and may be struck again every year), one with a friend of the target's in the field, a line held, a war just declared on us. */
export interface Case { strike?: boolean; onUs?: boolean; friend?: boolean; line?: boolean }
/** What the odds are read from: a year's towns likely won and lost over all our fronts, the best strike of each side, their armies over ours, how worn we are, our chest, their capital in our reach. */
export function facts(s: HistoryState, ps: PolityState, p: number, fronts: readonly Front[], c: Case): number[] {
  let G = 0, L = 0, ours = 0, theirs = 0, mass = 0, cap = 0
  for (const f of fronts) {
    const a = f.ours > 0 && (f.att || f.ours >= WAR.counter) ? told(win(f.ours)) : 0, b = f.theirs > 0 && (!f.att || f.theirs >= WAR.counter) ? told(win(f.theirs)) : 0
    G += a
    L += b
    if (f.onCap && a > cap) cap = a
    if (f.ours > ours) ours = f.ours
    if (f.theirs > theirs) theirs = f.theirs
    mass += f.mass
  }
  const R = finRevOrd(s, p), chest = R > 0 ? Math.max(-1, Math.min(2, s.fin!.treas[p] / R)) : 0, o = lg(ours, 0.2, 5), t = lg(theirs, 0.1, 3)
  return [1, lg(G, 0.05, 3), lg(L, 0.05, 3), o, t, lg(mass, 0.1, 4), Math.min(1, ps.pExh[p]), chest, cap, c.friend ? 1 : 0, c.line ? 1 : 0, c.strike ? 1 : 0, c.strike ? o : 0, fronts.length - 1, c.onUs ? 1 : 0, c.strike ? t : 0, c.onUs ? fronts.length - 1 : 0]
}
/** How many figures `facts` gives. */
export const COUNTED = 17
// Fitted on 5,364 cards of wars that were over (2,375 strikes, 592 wars on us, 2,397 cards of a war under way; 64 seeds, 6002-6031, 8001-8018 and 8101-8126, both presets, the first
// to the fourth realm, warlike bots that answer by lot; runs/v10odds, tools/final.py): AUC 0.87 for more towns and for fewer, each seed told by a fit on others.
const WIN: readonly number[] = [-0.402, 0.909, -0.37, 0.671, -0.341, -0.198, -0.729, 0.192, 2.784, -0.155, -0.869, 0.049, -0.298, 0.087, -0.699, 0.032, 0.519]
const COST: readonly number[] = [0.085, -0.231, 0.609, -0.733, 0.815, 0.178, -0.377, -0.017, -2.129, -0.014, 2.618, -0.08, 0.206, -0.254, -0.111, -0.241, 0.079]
export function odds(x: readonly number[]): Outlook {
  const dot = (w: readonly number[]): number => { let z = 0; for (let i = 0; i < x.length; i++) z += w[i] * x[i]; return chance(z) }
  const a = dot(WIN), b = dot(COST), over = a + b
  return over > 0.97 ? { win: (0.97 * a) / over, cost: (0.97 * b) / over } : { win: a, cost: b }
}

/** The share of the wars we declare in which we are still at war so many years after the card. */
const LASTS: readonly number[] = [1, 1, 0.75, 0.5, 0.35, 0.25, 0.2, 0.15, 0.1, 0.06, 0.05]
/** A chance from which a third attacker is named. */
export const THIRD = 0.15
/** The realm outside the quarrel likeliest to attack us before a war on `target` is over: the rival that has gathered its army, or one that would declare at the next slow step. */
function thirdOf(s: HistoryState, ps: PolityState, p: number, target: number, foes: readonly Foe[], known: (x: number) => boolean): SeatOutlook['third'] {
  if (target < 0) return null
  let best = -1, c = THIRD
  const lasts = (y: number) => LASTS[Math.min(LASTS.length - 1, Math.max(1, y - s.year))], out = (x: number) => foes.some((f) => f.polity === x) || !known(x)
  const see = (x: number, y: number) => { if (y >= c && !out(x)) { c = y; best = x } }
  if (s.rival !== null) { const [x, y, at] = rivalGathered(s, ps, s.rival); if (x >= 0 && !atWar(ps, x, p)) see(x, y * lasts(at)) }
  const on = lasts(nextStep(s.year + 1))
  if (on >= THIRD) for (const x of ps.alive) if (x !== p) { const y = pressOf(s, ps, p, x, 1); see(x, Math.min(1, y.press) * on * (y.oath ? OATHS : 1)) }
  return best < 0 ? null : { polity: best, chance: c, ally: allied(ps, best, p) }
}
/** How much rarer the war of a realm that must break an oath for it. */
const OATHS = 0.5

/** The reckoning on a card: of the wars under way, and with `foes` (foes.ts foesOf: the target first) of the one it would begin. */
export function outlookOf(s: HistoryState, ps: PolityState, p: number, d: number, foes: readonly Foe[], known: (x: number) => boolean, onUs: boolean, ways: readonly { option: number; way: Way }[]): SeatOutlook {
  const target = foes.length > 0 && foes[0].role === FoeRole.Target ? foes[0].polity : -1
  const friends = target < 0 ? [] : foes.filter((f) => f.known && (f.role === FoeRole.Overlord || f.role === FoeRole.Ally)).map((f) => f.polity)
  const first = target < 0 ? [] : [{ foe: target, att: true }], fronts = frontsOf(s, ps, p, first), strike = target >= 0, as = odds(facts(s, ps, p, fronts, { strike, onUs }))
  const with1 = friends.length > 0 ? odds(facts(s, ps, p, frontsOf(s, ps, p, [...first, ...friends.map((foe) => ({ foe, att: false }))]), { strike, friend: true })) : null
  const joined = with1 && { win: Math.min(as.win, with1.win), cost: Math.max(as.cost, with1.cost) } // (a friend with an open border is one more to take towns from: it does not make the war a better one)
  return {
    d, year: s.year, us: p, foes: fronts.map((f) => f.foe), target, as, joined, friends, third: thirdOf(s, ps, p, target, foes, known),
    ways: ways.map(({ option, way }) => ({ option, ...odds(facts(s, ps, p, frontsOf(s, ps, p, first, way), { line: way.line, onUs })) })),
  }
}
/** The odds of a war with the chance that a friend of the target comes counted in: the risk word's. */
export function blended(x: SeatOutlook, foes: readonly Foe[]): Outlook {
  if (x.joined === null) return x.as
  let none = 1
  for (const f of foes) if (x.friends.includes(f.polity)) none *= 1 - f.join
  return { win: none * x.as.win + (1 - none) * x.joined.win, cost: none * x.as.cost + (1 - none) * x.joined.cost }
}
