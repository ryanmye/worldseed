// seat: lane words10 (AI play-test #11: "They are weaker than we are", beside 9 chances in 10 to lose, and no word why). What weighs most in the
// odds a card of a war tells, for us and against us. The odds read the next strike of each side on each front (reckon.ts frontsOf, polity/war.ts
// strike): this takes one thing at a time out of those same strikes (the walls, the road, the other wars, the wear...) and asks what the odds
// would be without it. For the words of the card only (ui/seat/throne/warReasons.ts): pure reads, no draw, no event, and nothing in the simulation
// reads it back; the hashes leave it out (hashing.ts UNHASHED), so that a link's hash is that of its history.
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import type { SeatWarWhy } from '../../../contract.ts'
import { AllyStays as W, BondKind, WarCause as C, WarKind } from '../../../contract.ts'
import { FAR, grip, isCapital, localOf, projAt, wallFactor } from '../polity/state.ts'
import { believedMass } from '../beliefs/system.ts'
import { marchFront } from '../orders/march.ts'
import { logD } from '../../detMath.ts'
import { FORT, POLITY, WAR } from '../polity/params.ts'
import { nextFront } from '../polity/war.ts'
import { atWar } from '../polity/formation.ts'
import { bound } from '../polity/policy.ts'
import { relIdx } from '../polity/relations.ts'
import { facts, odds, type Case, type Front } from './reckon.ts'

/** By cause what a strike's odds are times without it (1: it does not bear on it), and the town struck. */
interface Blow { r: number; at: number; cap: boolean; without: Partial<Record<C, number>> }
const NONE: Blow = { r: 0, at: -1, cap: false, without: {} }
type Weighed = SeatWarWhy['causes']
/** A cause that moves the odds by less is not kept. */
const LEAST = 0.02
/** The most causes kept of a reckoning. */
const MOST = 8
const third = (x: number): number => Math.round(x * 1000) / 1000

/** The strike of p on town v of q (-1: a free town) from u, at odds r; `us`: p is our realm, whose road, wars and wear are then the striker's. */
function blowOf(s: HistoryState, ps: PolityState, p: number, q: number, u: number, v: number, r: number, us: boolean): Blow {
  if (v < 0 || u < 0 || !(r > 0)) return NONE
  const cap = isCapital(ps, v), k = (ps.gNb[v] ?? []).indexOf(u), d = Math.min(FAR, ps.dist[u] + (k >= 0 ? ps.gCost[v][k] : 0))
  const def = ps.defense[s.cell[v]], F = q < 0 ? 0 : projAt(ps, q, ps.dist[v]) * (cap ? WAR.capitalField : 1) * def, L = localOf(s, ps, v), D = F + L + 1e-9
  const wars = (x: number): number => 1 + POLITY.multiWar * Math.max(0, ps.pWars[x] - 1), fresh = (x: number): number => 1 / (1 - POLITY.exhaustionProj * Math.min(1, ps.pExh[x])), paid = (x: number): number => 1 / Math.max(0.05, ps.pPay[x])
  /** What the odds are times, were the field army that defends the town times x. */
  const field = (x: number): number => D / (F * x + L + 1e-9)
  const N: Blow['without'] = {}
  N[us ? C.TheirWalls : C.OurWalls] = D / (F + L / (wallFactor(ps, v, cap) * (ps.fort[v] >= 0 ? 1 + FORT.bonus : 1)) + 1e-9)
  // (the road beside that of the army that defends the town: a free town has none, and is measured against a day's march)
  N[us ? C.OurRoad : C.TheirRoad] = Math.min(20, Math.max(0.05, (q < 0 ? 1 : grip(ps.dist[v], ps.pReach[q])) / Math.max(1e-6, grip(d, ps.pReach[p]))))
  N[us ? C.OurWars : C.TheirWars] = wars(p)
  N[us ? C.OurWear : C.TheirWear] = fresh(p)
  N[us ? C.OurPay : C.TheirPay] = paid(p)
  N[us ? C.TheirGround : C.OurGround] = def
  if (q >= 0) {
    N[us ? C.TheirWars : C.OurWars] = field(wars(q))
    N[us ? C.TheirWear : C.OurWear] = field(fresh(q))
    N[us ? C.TheirPay : C.OurPay] = field(paid(q))
    N[C.Strength] = (ps.pMass[q] + 1e-9) / (ps.pMass[p] + 1e-9)
  }
  return { r, at: v, cap, without: N }
}
const sorted = (xs: Weighed): Weighed => xs.sort((x, y) => Math.abs(y.weight) - Math.abs(x.weight) || x.cause - y.cause).slice(0, MOST)
const win = (r: number): number => (r * r) / (r * r + 1)
/** One strike by itself: its causes by what they do to its chance; `sign` -1: it is a strike on us. */
function alone(b: Blow, foe: number, sign: number): Weighed {
  const out: Weighed = []
  for (const cause of Object.values(C)) { const y = b.without[cause]; if (y === undefined) continue; const w = sign * (win(b.r) - win(b.r * y)); if (Math.abs(w) >= LEAST) out.push({ cause, weight: third(w), at: b.at, foe }) }
  return sorted(out)
}

/** The enemies of p's wars under way, and `add`, those of the war a card would begin. */
export function warWhy(s: HistoryState, ps: PolityState, p: number, d: number, add: readonly number[], c: Case, turn: number): SeatWarWhy | null {
  const wars: { foe: number; war: number; att: boolean }[] = []
  for (const x of add) { ps.pWars[p]++; ps.pWars[x]++ }
  for (const w of ps.activeWars) if (ps.wAtt[w] === p || ps.wDef[w] === p) wars.push({ foe: ps.wAtt[w] === p ? ps.wDef[w] : ps.wAtt[w], war: w, att: ps.wAtt[w] === p })
  for (const foe of add) wars.push({ foe, war: -1, att: true })
  const xs = wars.map((x) => {
    const [ra, ua, va] = nextFront(s, ps, x.war, p, x.foe), [rb, ub, vb] = nextFront(s, ps, x.war, x.foe, p)
    const a = blowOf(s, ps, p, x.foe, ua, va, ra, true), b = blowOf(s, ps, x.foe, p, ub, vb, rb, false)
    const front: Front = { foe: x.foe, war: x.war, att: x.att, ours: ra, theirs: rb, atCap: b.cap, onCap: a.cap, worn: Math.min(1, ps.pExh[x.foe]), mass: ps.pMass[x.foe] / (ps.pMass[p] + 1e-9), towns: ps.pMembers[x.foe], years: 0, civil: x.war >= 0 && ps.wKind[x.war] === WarKind.CivilWar }
    return { a, b, front }
  })
  for (const x of add) { ps.pWars[p]--; ps.pWars[x]-- }
  if (xs.length === 0) return null
  const score = (F: readonly Front[], fresh = false): number => { const f = facts(s, ps, p, F, c); if (fresh) f[6] = 0; const o = odds(f); return o.win - o.cost } // (f[6]: how worn we are, which the odds read by itself too)
  const all = xs.map((x) => x.front), now = score(all), out: Weighed = []
  const put = (cause: C, y: number, at: number, foe: number) => { if (Math.abs(now - y) >= LEAST) out.push({ cause, weight: third(now - y), at, foe }) }
  for (const cause of Object.values(C)) {
    if (cause === C.OtherWars || cause === C.Capital || cause === C.Strength) continue
    let best = 0, at = -1, foe = xs[0].front.foe // (the strike on which it tells most, and the town that is about)
    for (const x of xs) for (const y of [x.a, x.b]) { const m = Math.abs(logD(y.without[cause] ?? 1)); if (m > best) { best = m; at = y.at; foe = x.front.foe } }
    if (best > 0) put(cause, score(xs.map((x) => ({ ...x.front, ours: x.front.ours * (x.a.without[cause] ?? 1), theirs: x.front.theirs * (x.b.without[cause] ?? 1) })), cause === C.OurWear), at, foe)
  }
  // (the armies, enemy by enemy)
  for (const y of xs) put(C.Strength, score(xs.map((x) => (x === y ? { ...x.front, ours: x.front.ours * (x.a.without[C.Strength] ?? 1), theirs: x.front.theirs * (x.b.without[C.Strength] ?? 1), mass: 1 } : x.front))), y.a.at, y.front.foe)
  const cap = xs.find((x) => x.a.cap)
  if (cap) put(C.Capital, score(all.map((f) => ({ ...f, onCap: false }))), cap.a.at, cap.front.foe)
  const own = turn >= 0 ? all.filter((f) => f.foe === turn) : all.filter((f) => f.war < 0)
  if (own.length > 0 && own.length < all.length) put(C.OtherWars, score(own), -1, all.find((f) => !own.includes(f))!.foe)
  const foe = own[0]?.foe ?? all[0].foe
  const ally = allyOf(s, ps, p, foe, turn >= 0 && !(own[0]?.att ?? true))
  return { d, year: s.year, foe, causes: sorted(out), spies: spiesOf(s, ps, p, foe), ...(ally ? { ally } : {}) }
}
/** Our strongest ally and where it is in a war with foe (as polity/war.ts declare asks who may come to the attacked). */
function allyOf(s: HistoryState, ps: PolityState, p: number, foe: number, defence: boolean): SeatWarWhy['ally'] | null {
  let best = -1, most = 0
  for (const k of ps.activeBonds) {
    if (ps.bKind[k] !== BondKind.Alliance || (ps.bA[k] !== p && ps.bB[k] !== p)) continue
    const x = ps.bA[k] === p ? ps.bB[k] : ps.bA[k], m = believedMass(s, ps, p, x)
    if (x !== foe && ps.pEnded[x] < 0 && m > most) { best = x; most = m }
  }
  if (best < 0) return null
  const r = relIdx(ps, best, foe)
  const stays = atWar(ps, best, foe) ? W.Here : !defence ? W.Ours : bound(ps, best, foe) ? W.Bound : r < 0 || ps.relEdges[r].length === 0 ? W.NoBorder : ps.pWars[best] >= WAR.maxWars ? W.TwoWars : W.NotCome
  return { polity: best, strength: third(most / (ps.pMass[p] + 1e-9)), stays }
}
/** What our spies make of realm q beside what the odds read: they count too few (-1), or too many (1). */
function spiesOf(s: HistoryState, ps: PolityState, p: number, q: number): number { if (s.aims !== null) return 0 /* lane v11: the card tells the true armies */; const x = believedMass(s, ps, p, q) / (ps.pMass[q] + 1e-9); return x <= 0.8 ? -1 : x >= 1.25 ? 1 : 0 }

/** A march on the free town v: what weighs in its chance (orders/march.ts). */
export function marchWhy(s: HistoryState, ps: PolityState, p: number, v: number): Weighed {
  const [r, u] = marchFront(s, ps, p, v)
  return alone(blowOf(s, ps, p, -1, u, v, r, true), -1, 1)
}
/** The rival's strike on the town of ours it wants: what weighs in the chance that it holds (rival.ts holdChance). */
export function holdWhy(s: HistoryState, ps: PolityState, p: number, q: number, v: number): Weighed {
  const nb = ps.gNb[v] ?? [], co = ps.gCost[v]
  let from = -1, best = 0
  for (let k = 0; k < nb.length; k++) { const u = nb[k]; if (ps.polity[u] !== q || s.abandoned[u] >= 0) continue; const x = projAt(ps, q, ps.dist[u] + co[k]) / (1 + 0.5 * ps.ravage[u]); if (x > best) { best = x; from = u } }
  if (from < 0) return []
  return alone(blowOf(s, ps, q, p, from, v, best / (projAt(ps, p, ps.dist[v]) * (isCapital(ps, v) ? WAR.capitalField : 1) * ps.defense[s.cell[v]] + localOf(s, ps, v) + 1e-9), false), q, -1)
}
