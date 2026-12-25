// seat: lane v8a, lane v9a, quiet years (link version 9, TIDINGS_V). AI play-test #7: "13 to 16 years without a card, four times". Quiet years were quiet because
// the ordinary cards wait for their own events and their cooldowns; the world went on all the same. When the throne has been asked nothing for some
// years, the court brings the thing that concerns the realm most just now, out of what the state holds (TidingWhy): a truce about to run out, two
// neighbours at war, a new crown next door, an heir of an age to marry and who would have them, a town grown larger than the capital, a town near
// rising, a sickness abroad, a border town without a wall, our own new ruler's first years. Each is asked with options that do something (orders the
// throne already has) and one that leaves it be; the same matter is not brought twice in a lifetime, and the same kind waits its turn behind the others.
//
// Lane v9a, after the first try lost too many reigns (runs/v9a/PROGRESS.md): leaving such a matter to the court took six points of Authority each time, a
// restless town was offered walls that it then held against us, gifts and envoys that would do nothing were sold beside those that would, and a realm
// with a neighbour three times its strength was asked about pebbles. So: leaving it costs nothing; a realm in danger (`trouble`) is told so, and is offered
// only what helps it; nothing is offered that likely comes to nothing; idle silver goes first to where the realm is weak, and only then to claims and stones.
//
// Pure reads: nothing is drawn and no event is pushed. The rows are History.seat.tidings, absent before link version 9 and for a shadow network.
import { AmbitionKind, PurseDeed, ReckonWhy, DecisionKind, EventType, OrderKind, OrderReason, SeatOptionKey as K, TidingWhy as W, TroubleWhy as Tr } from '../../../contract.ts'
import type { SeatTiding } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { UNREST, WALLS } from '../polity/params.ts'
import { bound } from '../polity/policy.ts'
import { allied } from '../polity/bonds.ts'
import { atWar } from '../polity/formation.ts'
import { RULERS } from '../rulers/params.ts'
import { tied } from '../rulers/marriage.ts'
import { ORDERS } from '../orders/params.ts'
import { orderCheck } from '../orders/system.ts'
import { chordCells, polityOrder } from '../orders/hooks.ts'
import { affords, answerChance } from './choices6.ts'
import { BIND, obeyOf } from './bindParams.ts'
import { BARGAIN } from './bargainParams.ts'
import { SEAT } from './params.ts'
import { borderTown, matchChance } from './rival.ts'
import type { SeatState } from './state.ts'
import { chestOf, authorityNow } from './bind.ts'
import { doomed, foesOf } from './foes.ts'
import { strikeBlocked } from '../orders/strike.ts'
import { commissionAfford, commissionOf, commissionPick, commissionTown } from '../orders/commission.ts'
import { armyOf, aimAsk, aimShown, aimStill } from './aims.ts' // lane v11
import { borderAdvantage, contacted, frontierBeyond, type Card, type Option } from './watch.ts'

export const QUIET = {
  /** Years without a card after which a fresh matter is brought, and after which any is. */
  fresh: 8, any: 8,
  /** A crown with silver to spare (years of revenue) is asked what to do with it sooner. */
  idle: 6, chest: 4, chestAgain: 40,
  /** What must stay in the chest (years of revenue) after a dowry or gifts offered in a quiet year, and after a great work's first payment: a quiet year is no reason to be poor. */
  leave: 1.5, leaveWork: 2.5,
  /** lane v9a: the realm is in danger already below this chest (years of revenue), this Authority, above this debt, and beside a neighbour this many times as strong. */
  poor: 1, weak: 55, debt: 0.5, strong: 1.5,
  /** lane v9a: envoys are sent for an oath from this chance on; the chest is opened to the lords where there is this much Authority to win; a claim is pressed at Authority where the lords carry the order out. */
  ask: 0.2, gain: 10, press: 70,
  /** lane v11: a neighbour whose army is this much of ours is no small matter; a new ruler's first council matters below this Authority. */
  equal: 0.8, council: 70,
  /** lane v11: the years a routine card keeps, those without a card before the court brings anything, and the routine matters the end of a war stands in for. */
  gap11: 8, idle11: 8, over: 4, /** and those between two cards of a full chest, here or on the crown's reckoning, and of land that serves nothing. */ silver11: 45, land11: 90, /** From this long a silence on they come as before. */ long11: 9,
  /** Years a routine card keeps from the last one (SEAT.minGap before link version 8). */
  gap: 7,
  /** After this many, no routine matter is left to the court to make room for another (watch.ts, `owed`). */
  room: 8,
  /** Routine matters left to the court to make room for one of these, if they fall due soon after it. */
  owed: 3,
  /** Years before the same matter comes again (`late`: once a year has found nothing else), and in which a kind already brought gives way (by `turn` each time). */
  again: 45, late: 25, lately: 70, turn: 3,
  /** A truce told this many years before its end; a neighbours' war, a new crown, our own new reign, a sickness this many years old at most. */
  truce: 3, war: 5, crown: 4, reign: 5, sick: 3,
  /** A match is offered from this chance on that they agree; the heir's age. */
  match: 0.25,
  heir: [16, 24] as readonly number[],
  /** A town this much larger than the capital; unrest at this share of the line where towns rise (`stirring`: once a year has found nothing else). */
  outgrown: 1.15, restless: 0.45, stirring: 0.25,
} as const

/** `owed`: a matter of quiet years stands in for the next routine ones, if they come soon after (watch.ts). */
export interface QuietState { runs: SeatTiding[]; ask: SeatTiding | null; owed: number; /** lane v11: the row of the card of a war that is over (seat/peace.ts). */ over: SeatTiding | null }
export const createQuiet = (): QuietState => ({ runs: [], ask: null, owed: 0, over: null })
export const copyTidings = (Q: QuietState): SeatTiding[] => Q.runs.map((x) => ({ ...x, ...(x.aim ? { aim: { ...x.aim } } : {}), ...(x.peace ? { peace: { ...x.peace, also: x.peace.also.slice() } } : {}), ...(x.deeds ? { deeds: x.deeds.map((y) => ({ ...y })) } : {}) }))

interface Found { x: SeatTiding; score: number; fresh: boolean; options: Option[] }

/** The matter the court would bring this year (null: none, or the throne was asked lately). */
export function quietCard(s: HistoryState, st: SeatState, ps: PolityState, p: number): Card | null {
  const Q = st.quiet, since = s.year - (st.dYear.length > 0 ? st.dYear[st.dYear.length - 1] : st.opts.from)
  if (Q === null || since < QUIET.idle || ps.pEnded[p] >= 0) return null
  Q.ask = null
  if (s.aims !== null) return aimedCard(s, st, ps, p, Q, since) // lane v11
  // (a first look for what is new; when there is nothing, one that is less particular)
  return look(s, st, ps, p, Q, since, false) ?? (since >= QUIET.any ? look(s, st, ps, p, Q, since, true) : null)
}
/**
 * lane v11 (link version 11): the ambition of the reign first, when it stands still; then what goes on, but of the small matters only those that matter: a truce
 * with a realm that could hurt us, a crown next door worth a wedding or a wall, a first council with something to settle, land and walls where they serve the
 * ambition or a danger. The rest only breaks a long silence. A realm in danger is asked about its danger, and its ambition waits.
 */
function aimedCard(s: HistoryState, st: SeatState, ps: PolityState, p: number, Q: QuietState, since: number): Card | null {
  const late = since >= QUIET.any, tr = troubleOf(s, ps, p, chestOf(s, p), s.bind !== null ? authorityNow(s, p) : 100, false)
  const aim = (): Card | null => {
    const still = aimStill(s, st, late)
    if (still < 0) return null
    const c = aimAsk(s, st, ps, p, still)
    if (c === null) return null
    const cap = ps.pCapital[p]
    Q.ask = { d: -1, year: s.year, why: W.Aim, foe: -1, other: -1, town: cap, n: 0, born: -1, female: false, strength: 0, strength2: 0, match: 0, match2: 0, trouble: tr, ...c.row }
    return { kind: DecisionKind.Tidings, subject: Q.ask.foe >= 0 ? Q.ask.foe : Q.ask.town, place: Q.ask.town >= 0 ? Q.ask.town : cap, info: Q.runs.length, options: [...c.options, { key: c.own, orders: [] }] }
  }
  if (since < QUIET.idle11) return null
  return (tr === Tr.None || (late && tr !== Tr.War && tr !== Tr.League && tr !== Tr.Debt) ? aim() : null) ?? look(s, st, ps, p, Q, since, false, true) ?? (late ? look(s, st, ps, p, Q, since, true, true) ?? aim() ?? look(s, st, ps, p, Q, since, true) : null)
}
function look(s: HistoryState, st: SeatState, ps: PolityState, p: number, Q: QuietState, since: number, late: boolean, dear = false): Card | null {
  const rare = s.aims !== null && since < QUIET.long11 // lane v11
  const again = late ? QUIET.late : QUIET.again
  const k = st.people, cap = ps.pCapital[p], R = s.rul, y = s.year
  const auth = s.bind !== null ? authorityNow(s, p) : 100
  const found: Found[] = []
  const ok = (o: Option): boolean => o.orders.every(([kd, a, t]) => orderCheck(s, kd, a, t) === OrderReason.None)
  const add = (why: number, score: number, fresh: boolean, d: Partial<SeatTiding>, options: (Option | false)[], own: number = K.StayOut) => {
    if (dear && !matters(why, d)) return
    const x: SeatTiding = { d: -1, year: y, why: why as SeatTiding['why'], foe: -1, other: -1, town: cap, n: 0, born: -1, female: false, strength: 0, strength2: 0, match: 0, match2: 0, trouble, ...d }
    if (x.foe >= 0) x.match = matchChance(s, ps, p, x.foe, 1)
    if (why === W.HeirGrown && x.other >= 0) x.match2 = matchChance(s, ps, p, x.other, 1)
    if (why === W.OwnReign && near.length > 0) x.match = matchChance(s, ps, p, near[0].q, 1)
    // (the same matter in living memory, and free land whichever it is; a kind brought lately gives way to one that was not)
    if (Q.runs.some((r) => r.why === why && y - r.year < (why === W.Land ? (rare ? QUIET.land11 : QUIET.again) : rare && why === W.Idle ? QUIET.silver11 : again) && (why === W.Idle ? y - r.year < (rare ? QUIET.silver11 : QUIET.late) : why === W.Land ? true : why === W.Restless || why === W.Walls || why === W.Outgrown || why === W.Sickness ? r.town === x.town : why === W.OwnReign || why === W.HeirGrown ? r.born === x.born : r.foe === x.foe))) return
    const opts = options.filter((o): o is Option => o !== false && ok(o)).slice(0, 3)
    if (opts.length === 0) return
    const lately = Q.runs.filter((r) => r.why === why && y - r.year < QUIET.lately).length
    found.push({ x, score: score - QUIET.turn * lately, fresh, options: [...opts, { key: own, orders: [] }] })
  }
  // lane v11: a small matter that matters
  const goal = st.ambitionYear[0] < 0 || st.ambitionYear.length === 0 ? st.opts.ambitions?.[0] ?? -1 : -1
  const matters = (why: number, d: Partial<SeatTiding>): boolean => {
    const m = d.strength ?? 0
    switch (why) {
      case W.Truce: return m >= QUIET.equal || goal === AmbitionKind.Unify
      case W.NewCrown: return m >= QUIET.equal || goal === AmbitionKind.Union
      case W.OwnReign: return auth < QUIET.council || ps.pCrisisUntil[p] > y
      case W.Land: return goal === AmbitionKind.Riches
      case W.Walls: return m >= QUIET.equal
    }
    return true
  }
  const chest = chestOf(s, p), spare = (x: number, left: number): boolean => trouble !== Tr.Debt && affords(s, p, x) && (s.bind === null || chest >= x + left)
  const ask = (q: number): Option | false => answerChance(s, ps, p, q) >= QUIET.ask && { key: K.SeekAlly, orders: [[OrderKind.Ally, p, q]] }
  const wed = (q: number): Option | false => !grave && spare(BARGAIN.dowry, QUIET.leave) && R !== null && !tied(R, p, q) && matchChance(s, ps, p, q, 1) >= QUIET.match && { key: K.OfferMatch, orders: [[OrderKind.Marry, p, q]] }
  // (walls are ordered of lords who will raise them)
  const wall = (v: number): Option | false => v >= 0 && obeyOf(auth) >= 1 && ps.walls[v] <= 0 && s.pop[v] >= ORDERS.fortifyPop * WALLS.pop && { key: v === cap ? K.Fortify : K.Crush, orders: [[OrderKind.Fortify, v, -1]] }
  const might = (q: number): number => armyOf(s, ps, p, q) / (ps.pMass[p] + 1e-9)

  // the neighbours we know, the stronger first
  const near: { q: number; r: number; m: number }[] = []
  for (let r = 0; r < ps.relA.length; r++) {
    const a = ps.relA[r], b = ps.relB[r]
    if ((a !== p && b !== p) || ps.relEdges[r].length === 0) continue
    const q = a === p ? b : a
    if (ps.pEnded[q] < 0 && contacted(s, ps, k, q)) near.push({ q, r, m: might(q) })
  }
  near.sort((a, b) => b.m - a.m || a.q - b.q)
  const strong = near.find((z) => z.m >= QUIET.strong && !bound(ps, p, z.q) && !allied(ps, p, z.q)) ?? null
  const trouble = troubleOf(s, ps, p, chest, auth, strong !== null), grave = trouble !== Tr.None && trouble !== Tr.Neighbour
  const gold: Option | false = spare(SEAT.placateR, grave ? 0.5 : QUIET.leave) && (s.orders === null || polityOrder(s.orders, OrderKind.Placate, p) < 0) && { key: K.Placate, orders: [[OrderKind.Placate, p, -1]] }
  const purse = (key: number, deed: number): Option => ({ key, orders: [[OrderKind.Purse, p, deed]] })
  const arm: Option | false = !grave && s.bind !== null && s.bind.armed < y && spare(BIND.arm, QUIET.leave) && purse(K.ArmLevies, PurseDeed.ArmLevies)
  const open: Option | false = s.bind !== null && auth <= 100 - QUIET.gain && spare(BIND.open, QUIET.leave) && purse(K.OpenChest, PurseDeed.OpenChest)

  for (const { q, r, m } of near) {
    if (atWar(ps, p, q)) continue
    const v = borderTown(s, ps, p, q)
    // a truce that runs out
    const left = ps.relTruce[r] - y
    if (left >= 0 && left <= QUIET.truce && ps.relLastWar[r] > 0 && !bound(ps, p, q)) add(W.Truce, 9, true, { foe: q, town: v, n: ps.relTruce[r], strength: m }, [wed(q), ask(q), wall(v)])
    // a new crown next door
    const c = R !== null && q < R.pcap ? R.cur[q] : -1
    if (c >= 0 && y - R!.rAcc[c] <= QUIET.crown && y > R!.rAcc[c]) add(W.NewCrown, 6 + Math.min(1.5, m), true, { foe: q, other: c, n: R!.rAcc[c], strength: m }, [wed(q), ask(q), m >= 0.6 && wall(v)])
  }
  // two neighbours at each other's throats
  for (const w of ps.activeWars) {
    const a = ps.wAtt[w], b = ps.wDef[w], i = near.findIndex((z) => z.q === b), j = near.findIndex((z) => z.q === a)
    if (a === p || b === p || (i < 0 && j < 0) || !contacted(s, ps, k, a) || !contacted(s, ps, k, b) || y - ps.wStart[w] > QUIET.war || y <= ps.wStart[w] || ps.pEnded[a] >= 0 || ps.pEnded[b] >= 0) continue
    // (the one struck asks for friends; else the one on our border)
    const q = i >= 0 ? b : a, foe = q === a ? b : a
    if (atWar(ps, p, q) || atWar(ps, p, foe)) continue
    add(W.TheirWar, 7.5 + (i >= 0 && j >= 0 ? 0.5 : 0), true, { foe: q, other: foe, n: ps.wStart[w], town: borderTown(s, ps, p, q), strength: might(foe) }, [!allied(ps, p, foe) && ask(q), wall(borderTown(s, ps, p, q)), wed(q)])
  }
  if (R !== null && p < R.pcap && R.cur[p] >= 0 && R.rDyn[R.cur[p]] >= 0) {
    const r = R.cur[p]
    // a child of the house of an age to marry, and two courts that could be asked
    let who = -1
    for (let j = 0; j < R.hN[p]; j++) {
      const i = p * RULERS.heirs + j, age = y - R.hBorn[i]
      if (R.hDeath[i] > y && R.hChild[i] === 1 && age >= QUIET.heir[0] && age <= QUIET.heir[1] && (who < 0 || R.hBorn[i] < R.hBorn[who])) who = i
    }
    if (who >= 0) {
      const xs = near.filter((z) => !atWar(ps, p, z.q) && wed(z.q) !== false && ok(wed(z.q) as Option))
      if (xs.length > 0) add(W.HeirGrown, 6 + (xs.length > 1 ? 0.5 : 0), true, { foe: xs[0].q, other: xs.length > 1 ? xs[1].q : -1, born: R.hBorn[who], female: R.hFemale[who] === 1, strength: xs[0].m, strength2: xs.length > 1 ? xs[1].m : 0 }, xs.slice(0, 2).map((z) => wed(z.q)))
    }
    // our own new ruler, whom nobody has asked for anything yet
    if (y - R.rAcc[r] <= QUIET.reign && y > R.rAcc[r]) add(W.OwnReign, 5, true, { born: R.rBorn[r], other: r, n: R.rAcc[r] }, [gold, wall(cap), near.length > 0 && !atWar(ps, p, near[0].q) && wed(near[0].q)])
  }
  // the towns
  let big = -1, hot = -1
  for (const v of s.living) {
    if (ps.polity[v] !== p || s.outpost[v] || v === cap) continue
    if (big < 0 || s.pop[v] > s.pop[big]) big = v
    if (s.pop[v] >= SEAT_TOWN && (hot < 0 || ps.unrest[v] > ps.unrest[hot])) hot = v
  }
  if (cap >= 0 && big >= 0 && s.pop[big] >= QUIET.outgrown * s.pop[cap] && !grave) add(W.Outgrown, 6, false, { town: big, n: s.pop[big] }, [{ key: K.MoveCourt, orders: [[OrderKind.Seat, p, big]] }, wall(cap)], K.Stay)
  // (lane v9a: no walls for a town about to rise: it would hold them against us)
  if (hot >= 0 && ps.unrest[hot] >= (late ? QUIET.stirring : QUIET.restless) * UNREST.revolt) add(W.Restless, ps.unrest[hot] >= 0.8 * UNREST.revolt ? 8 : 5, false, { town: hot, n: ps.unrest[hot] / UNREST.revolt }, [gold], K.Ignore)
  // a sickness in the lands we know, not yet in ours
  for (let e = s.events.length - 1; e >= 0 && y - s.events[e].year <= QUIET.sick; e--) {
    const x = s.events[e], v = x.settlement
    if ((x.type !== EventType.GreatEpidemic && x.type !== EventType.CityStricken) || st.epidemics.has(x.value) || v < 0 || s.abandoned[v] >= 0 || ps.polity[v] === p || s.know.known[k * s.terrain.cellCount + s.cell[v]] < 0) continue
    const ports = s.living.filter((id) => ps.polity[id] === p && s.port[id] >= 0 && !s.outpost[id] && orderCheck(s, OrderKind.Quarantine, id, -1) === OrderReason.None).sort((a, b) => s.pop[b] - s.pop[a] || a - b).slice(0, SEAT.plagueQuarantine)
    if (ports.length > 0 && trouble !== Tr.Chest && trouble !== Tr.Debt) add(W.Sickness, 8, true, { town: v, other: x.value, n: x.year }, [{ key: K.Quarantine, orders: ports.map((id) => [OrderKind.Quarantine, id, -1]) }], K.Ignore)
    break
  }
  // a border town with nothing round it, on the side of the strongest neighbour
  for (const { q, m } of near) {
    const v = bound(ps, p, q) ? -1 : borderTown(s, ps, p, q)
    if (v >= 0 && wall(v) !== false) { add(W.Walls, m >= QUIET.strong ? 8 : 4 + Math.min(1, m), false, { foe: q, town: v, n: s.pop[v], strength: m }, [wall(v), ask(q), m >= QUIET.strong && arm, wed(q)]); break }
  }
  // free land that our people know, and the edge of what they know
  if (s.know.P > k && cap >= 0 && trouble !== Tr.War && trouble !== Tr.League && trouble !== Tr.Court) {
    const site = freeLand(s, k, cap), far = late ? frontierBeyond(s, k, s.cell[cap]) : -1
    if (site >= 0 || far >= 0) add(W.Land, 4.6, false, { town: cap, other: site, n: site >= 0 ? Math.round(chordCells(s, s.cell[cap], site) / (1.12 / s.terrain.n)) : 0 }, [site >= 0 && { key: K.Settle, orders: [[OrderKind.Settle, k, site]] }, far >= 0 && { key: K.ExploreOn, orders: [[OrderKind.Explore, k, far]] }], K.Stay)
  }
  // the largest town without a wall, whatever lies beside it
  if (late && big >= 0) add(W.Walls, 3.5, false, { town: big, n: s.pop[big] }, [wall(big)])
  // silver and the lords' ear, and nothing to do with either: a claim to press, a great work, the levies drilled
  // (a reign that is for a great work has a card of its own for its silver: watch.ts patronageCard)
  if (s.bind !== null && st.opts.ambitions?.[0] !== AmbitionKind.Monument && s.year - s.bind.last[ReckonWhy.Full] >= (rare ? QUIET.silver11 : QUIET.late) && chest >= QUIET.chest && trouble !== Tr.War && trouble !== Tr.Debt) {
    let foe = -1, ca = 0
    if (trouble === Tr.None && auth >= QUIET.press) for (const { q } of near) {
      const a = borderAdvantage(ps, p, q)
      if (a > ca && a >= SEAT.claimAdv && !bound(ps, p, q) && !allied(ps, p, q) && strikeBlocked(s, ps, p, q) === OrderReason.None && !doomed(foesOf(s, ps, p, q, (z) => contacted(s, ps, k, z)))) { ca = a; foe = q }
    }
    const at = trouble === Tr.None && s.lm !== null && commissionOf(s, p) < 0 && spare(SEAT.commissionDown, QUIET.leaveWork) && commissionAfford(s, ps, p, 1) ? commissionTown(s, ps, p) : -1, kind = at >= 0 ? commissionPick(s, p, at) : -1
    if (trouble === Tr.Neighbour) { // (lane v9a: the silver goes to the border where the danger is)
      const q = strong!.q, v = borderTown(s, ps, p, q)
      add(W.Idle, 10, true, { foe: q, town: v >= 0 ? v : cap, n: chest, strength: strong!.m }, [wall(v), ask(q), arm, open, wed(q)])
    } else if (grave) add(W.Idle, 10, true, { n: chest }, [open, gold]) // (and here to the lords)
    else {
      // (the levies are drilled for somebody: a claim to press, or a rival; for nobody it is a year and a half of silver thrown away, which was what the bots did with most of it)
      const drill = (foe >= 0 || (s.rival !== null && s.rival.cur !== null)) && arm
      const press: Option | false = foe >= 0 && { key: K.Strike, orders: [[OrderKind.War, p, foe]] }, work: Option | false = kind >= 0 && { key: K.Commission, orders: [[OrderKind.Commission, p, at]] }
      add(W.Idle, 10, true, { foe, other: kind, town: at >= 0 ? at : cap, n: chest, strength: foe >= 0 ? might(foe) : 0 }, auth < 80 ? [open, press, work, drill] : [press, work, drill, open])
    }
  }
  let best: Found | null = null
  for (const f of found) if ((f.x.why === W.Idle || (f.fresh ? since >= QUIET.fresh : since >= QUIET.any)) && (best === null || f.score > best.score)) best = f
  if (best === null) return null
  Q.ask = best.x
  return { kind: DecisionKind.Tidings, subject: best.x.foe >= 0 ? best.x.foe : best.x.town, place: best.x.town >= 0 ? best.x.town : cap, info: Q.runs.length, options: best.options }
}
/** lane v9a: what puts realm p in danger already, the gravest first. */
function troubleOf(s: HistoryState, ps: PolityState, p: number, chest: number, auth: number, strong: boolean): Tr {
  const B = s.bind, f = s.fin
  if (ps.pWars[p] > 0) return Tr.War
  if (B !== null && B.league >= 0) return Tr.League
  if ((B !== null && B.due >= 0) || (f !== null && p < f.pcap && f.debt[p] > QUIET.debt * f.revOrd[p])) return Tr.Debt
  if (ps.pCrisisUntil[p] > s.year) return Tr.Court
  if (f !== null && chest < QUIET.poor) return Tr.Chest
  if (auth < QUIET.weak) return Tr.Authority
  return strong ? Tr.Neighbour : Tr.None
}
/** The best free land our people know, the nearer the better: no town within SEAT.frontierClear hops of it (-1). */
function freeLand(s: HistoryState, k: number, cap: number): number {
  const N = s.terrain.cellCount, hop = 1.12 / s.terrain.n, near = SEAT.frontierClear * hop
  let best = -1, bw = 0
  for (let c = 0; c < N; c++) {
    if (s.know.known[k * N + c] < 0 || s.terrain.sea[c] || !(s.terrain.capacity[c] > 0)) continue
    const w = s.terrain.capacity[c] / (1 + chordCells(s, s.cell[cap], c) / (LAND_HOPS * hop))
    if (w <= bw || s.living.some((id) => chordCells(s, s.cell[id], c) <= near)) continue
    best = c; bw = w
  }
  return best
}
const LAND_HOPS = 6
/** A town worth the throne's word (people). */
const SEAT_TOWN = 200

/** The full chest was asked about lately, here or on the reckoning's card (seat/bind.ts): one of the two is enough. */
export const idleLately = (Q: QuietState | null, year: number): boolean => Q !== null && Q.runs.some((r) => r.why === W.Idle && year - r.year < QUIET.chestAgain)

/** The matter was put to the throne as decision d. */
export function quietShown(s: HistoryState, st: SeatState, d: number): void {
  const Q = st.quiet!
  Q.runs.push({ ...Q.ask!, d })
  aimShown(s, Q.ask!) // lane v11
  Q.ask = null
  Q.owed = QUIET.owed
}
/** lane v11: the end of a war was put to the throne as decision d (it stands in for a routine matter or two, as the others do). */
export function peaceShown(s: HistoryState, st: SeatState, d: number): void {
  const Q = st.quiet!
  Q.runs.push({ ...Q.over!, d })
  aimShown(s, Q.over!)
  Q.over = null
  Q.owed = Math.max(Q.owed, QUIET.over)
}
