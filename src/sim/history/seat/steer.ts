// seat: lane Z1, the war steered (link version 7, STEER_V). AI play-test #6: "once a war of yours begins you only watch"; one branch fought
// sixteen years and lost 8 towns with no card about it. When something turns in a war of the seat's realm (a town lost or won, a captain dead,
// taken or beaten, the chest empty, an ally gone home, years of nothing, a realm worn out) the court is asked, at most every few years:
//
//   Terms     the envoys offer what the enemy would take now (termsOf: who stands better, who is more worn, how long it has lasted), and are answered
//             the same year with the chance the card told: each keeps what it holds, or silver, a town, a tribute, from us or from them;
//   Captain   another captain, a person with a name, an age, a record and a temperament (battles/commanders.ts; from here on the captains of the
//             seat's realm have temperaments in Realistic too, by this pass's own draws);
//   HoldLine  the army stands behind its walls: what lies beyond is given up, the rest is harder to take, the war wears less, and the enemy may go home;
//   HireMen   paid soldiers for some years;
//   Captive   a captain of ours bought back, or one of theirs sold.
//
// Everything the card says is what the campaign itself will reckon with (polity/war.ts nextFront, strikeOn), except the enemy's numbers, which
// are what our court believes. The rows are History.seat.steers. Only in seated runs of link version 7 or later, with a stream of its own
// ('history-steer'): unseated histories and older links never come here (HistoryState.steer null).
import { CommanderFate, CommanderTrait, DecisionKind, EventType, OrderKind, OrderReason, OrderStatus, SeatOptionKey as K, SteerWhy as Y, TermsKind as Tk, WarKind, WarOutcome } from '../../../contract.ts'
import type { SeatSteer } from '../../../contract.ts'
import type { Rng } from '../../rng.ts'
import type { HistoryState } from '../state.ts'
import { expD, logD } from '../../detMath.ts'
import { logEvent } from '../state.ts'
import type { PolityState } from '../polity/state.ts'
import { FAR, setPolity } from '../polity/state.ts'
import { allied, overlordOf, subject } from '../polity/bonds.ts'
import { WAR, VASSAL } from '../polity/params.ts'
import { closeWar, nextFront, strikeOn } from '../polity/war.ts'
import { battleNewCommander } from '../battles/commanders.ts'
import type { BattleState } from '../battles/state.ts'
import { BATTLE } from '../battles/params.ts'
import { musterOf } from '../battles/system.ts'
import { at as grudgeAt } from '../polity/grudgeState.ts'
import { believedMass } from '../beliefs/system.ts'
import { finCredit, finRevOrd, finSpend } from '../finance/hooks.ts'
import { gauss } from '../weather.ts'
import type { OrdersState } from '../orders/state.ts'
import type { SeatState } from './state.ts'
import { distTo } from '../polity/control.ts'
import { CAPTAIN, STEER, told } from './steerParams.ts'
import { gateDanger, gateFalls } from './foes.ts'
import { polityOrder } from '../orders/hooks.ts' // lane v8a
import { contacted, type Card, type Option } from './watch.ts'
import { QUIET_V } from '../presets.ts' // lane v8a

export { STEER } from './steerParams.ts'

interface Note { why: number; at: number; weight: number }
export interface SteerState {
  rng: Rng
  runs: SeatSteer[]
  /** Events, battles looked at so far. */
  seen: number
  /** Per war: the year of its last card (or its start), its turn of this year, the last year anything happened, flags asked once (1 worn, 2 chest). */
  last: Map<number, number>
  stir: Map<number, number>
  asked: Map<number, number>
  notes: Map<number, Note>
  /** Per war: the year our line holds until; the year the hired men leave. */
  hold: Map<number, number>
  hired: number
  /** Captains put forward before and not taken. */
  bench: number[]
  ask: SeatSteer | null
  /** Asked as if this were our captain's temperament (-1: ask the war as it is). */
  as: number
  options: number[]
  owed: number
}
export const createSteer = (rng: Rng): SteerState => ({ rng, runs: [], seen: 0, last: new Map(), stir: new Map(), asked: new Map(), notes: new Map(), hold: new Map(), hired: -1, bench: [], ask: null, as: -1, options: [], owed: 0 })

const foeIn = (ps: PolityState, w: number, p: number): number => (w < 0 || w >= ps.wAtt.length ? -1 : ps.wAtt[w] === p ? ps.wDef[w] : ps.wDef[w] === p ? ps.wAtt[w] : -1)
const sideIn = (ps: PolityState, w: number, p: number): number => (ps.wAtt[w] === p ? 0 : 1)
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const win = (r: number): number => (r * r) / (r * r + 1)

// --- What the war system asks (polity/war.ts) --------------------------------------------------------------------------------

/** p holds its line in war w: it attacks no more. */
export const steerHolds = (T: SteerState, s: HistoryState, w: number, p: number): boolean => p === s.seatHeld && (T.hold.get(w) ?? -1) >= s.year
/** The strength of p's army beside what it was (hired men). */
export const steerMight = (T: SteerState, s: HistoryState, p: number): number => (p === s.seatHeld && T.hired >= s.year ? STEER.hired : 1)
/** Our captain's part in the strength of a strike in the war of p and q (lane Z1b; `ours`: we strike, else we are struck; `walled`: at walls or a capital). */
export function steerHand(T: SteerState, s: HistoryState, ps: PolityState, p: number, q: number, walled: boolean): number {
  const us = s.seatHeld, foe = p === us ? q : q === us ? p : -1
  if (us < 0 || foe < 0) return 1
  let t = T.as
  if (t < 0) for (const w of ps.activeWars) if (foeIn(ps, w, us) === foe) { const c = captainOf(s, ps, w, us); t = c >= 0 ? s.bat!.cTrait[c] : -1; break }
  if (t < 0) return 1
  const x = CAPTAIN[t]
  return p === us ? x.strike * (walled ? x.walls : 1) : x.hold
}
/** The wear of a year of war on the seat's realm under its captains (the hardest of them). */
export function steerWear(s: HistoryState, ps: PolityState, p: number): number {
  let x = 0
  for (const w of ps.activeWars) if (foeIn(ps, w, p) >= 0) { const c = captainOf(s, ps, w, p); x = Math.max(x, c >= 0 ? CAPTAIN[s.bat!.cTrait[c]].wear : 1) }
  return x || 1
}
/** The next year of war w for us with a captain of temperament `t` (-1: as it is) and `might` times our strength: the chance to take the town we strike, that town, and that the one they strike falls. */
function yearWith(s: HistoryState, ps: PolityState, T: SteerState, w: number, p: number, q: number, t: number, might = 1): { take: number; aim: number; falls: number } {
  T.as = t
  const [ro, , aim] = nextFront(s, ps, w, p, q), [rt] = nextFront(s, ps, w, q, p)
  T.as = -1
  const goes = ps.wAtt[w] === p || ro * might >= WAR.counter, come = ps.wAtt[w] === q || rt / might >= WAR.counter
  return { take: goes && ro > 0 ? told(win(ro * might)) : 0, aim: goes ? aim : -1, falls: come && rt > 0 ? told(win(rt / might)) : 0 }
}
/** The defence of q's towns against p while q holds its line. */
export function steerWall(T: SteerState, s: HistoryState, ps: PolityState, p: number, q: number): number {
  if (q !== s.seatHeld || T.hold.size === 0) return 1
  for (const [w, until] of T.hold) if (until >= s.year && ps.wEnd[w] < 0 && foeIn(ps, w, q) === p) return STEER.line
  return 1
}

// --- The captains ------------------------------------------------------------------------------------------------------------

/** The temperament of a new captain of the seat's realm where the battles draw none (Realistic): by this pass's own stream. */
export function steerTrait(T: SteerState): number {
  const u = T.rng.next(), W = BATTLE.traitW
  let t = 0, acc = W[0]
  while (t < W.length - 1 && u >= acc) { t++; acc += W[t] }
  return t
}
const serving = (s: HistoryState, bs: BattleState, c: number, p: number): boolean => c >= 0 && bs.cPolity[c] === p && bs.cFate[c] === CommanderFate.Serving && (bs.cReign[c] >= 0 ? s.rul !== null && s.rul.cur[p] === bs.cReign[c] : s.year - bs.cBorn[c] < bs.cRetire[c])
/** Our captain in war w now, -1. */
function captainOf(s: HistoryState, ps: PolityState, w: number, p: number): number {
  const bs = s.bat
  if (bs === null) return -1
  const c = bs.wCmd[2 * w + sideIn(ps, w, p)] ?? -1
  return serving(s, bs, c, p) ? c : -1
}
/** Captains who could be given the army of war w: the best the realm has who leads no other war of ours, then a new man (`T.bench` or drawn). */
function candidates(s: HistoryState, ps: PolityState, T: SteerState, w: number, p: number, n: number): number[] {
  const bs = s.bat!, now = captainOf(s, ps, w, p), busy = new Set<number>([now])
  for (const x of ps.activeWars) if (foeIn(ps, x, p) >= 0) busy.add(captainOf(s, ps, x, p))
  let vet = -1
  for (let c = bs.cPolity.length - 1; c >= 0; c--) {
    if (s.year - bs.cLast[c] > 40) continue
    if (bs.cReign[c] >= 0 || busy.has(c) || bs.cBattles[c] < 1 || !serving(s, bs, c, p)) continue
    if (vet < 0 || bs.cWins[c] > bs.cWins[vet]) vet = c
  }
  const out = vet >= 0 ? [vet] : []
  T.bench = T.bench.filter((c) => serving(s, bs, c, p) && bs.cBattles[c] === 0 && s.year - bs.cBorn[c] < 52)
  for (const c of T.bench) if (out.length < n && !busy.has(c)) out.push(c)
  while (out.length < n) {
    const skill = 1 + BATTLE.skillSd * gauss(T.rng), age = 24 + Math.floor(T.rng.next() * 24), female = T.rng.next() < 2 * BATTLE.female ? 1 : 0
    const c = battleNewCommander(s, bs, p, s.year - age, female, skill, -1)
    // (never of the same temperament as the man before: else the choice is of two names)
    let t = steerTrait(T)
    const other = out.length > 0 ? bs.cTrait[out[0]] : now >= 0 ? bs.cTrait[now] : -1
    if (t === other) t = t === CommanderTrait.Bold ? CommanderTrait.Cautious : CommanderTrait.Bold
    bs.cTrait[c] = t
    bs.cHome[c] = ps.pCapital[p]
    T.bench.push(c)
    out.push(c)
  }
  return out
}

// --- Terms -------------------------------------------------------------------------------------------------------------------

/** The wars that end with war w when its two sides sign: those of the friends who came in for either (the oaths' record). */
function withFriends(ps: PolityState, w: number, p: number): number[] {
  const og = ps.og, out = [w]
  if (og === null) return out
  for (const x of ps.activeWars) if (x !== w && grudgeAt(og.wAlly, x, -1) === w && foeIn(ps, x, p) >= 0) out.push(x)
  return out
}
/** The town of `of` that `by` would ask for: one it could well take, the more people the better; never the capital, nor a great share of the realm. */
function exposed(s: HistoryState, ps: PolityState, by: number, of: number): number {
  let best = -1, br = 0
  for (const v of s.living) {
    if (ps.polity[v] !== of || v === ps.pCapital[of] || s.outpost[v]) continue
    const r = win(strikeOn(s, ps, by, of, v, null)) * Math.sqrt(s.pop[v]) * (s.pop[v] > STEER.askShare * ps.pPop[of] ? 0.3 : 1)
    if (r > br) { br = r; best = v }
  }
  return best
}
const pays = (s: HistoryState, p: number, x: number): boolean => { const R = finRevOrd(s, p); return R > 0 ? s.fin!.treas[p] >= x * R : ps0(s, p) > 0 }
const ps0 = (s: HistoryState, p: number): number => { const c = s.pol!.pCapital[p]; return c >= 0 ? s.wealth[c] : 0 }
/** `x` years of p's revenue out of its chest (without finance: a tenth of the capital's wealth a year of it). */
function spend(s: HistoryState, p: number, x: number, to: number): boolean {
  const R = finRevOrd(s, p)
  if (R > 0) { if (!finSpend(s, p, x * R, 'other')) return false; finCredit(s, to, x * R, 'subsidy'); return true }
  const c = s.pol!.pCapital[p]
  if (c < 0) return false
  s.wealth[c] *= 1 - Math.min(0.5, 0.1 * x)
  return true
}

/** Whose war it is: > 0 they stand better than we do. */
function swayOf(ps: PolityState, p: number, q: number, ours: number, theirs: number, lost: number, won: number): number {
  return STEER.swayOdds * logD((theirs + 0.1) / (ours + 0.1)) + STEER.swayWorn * (Math.min(1, ps.pExh[p]) - Math.min(1, ps.pExh[q])) + STEER.swayTown * clamp(lost - won, -3, 3)
}
function termsOf(s: HistoryState, ps: PolityState, w: number, p: number, q: number, sway: number, captive: number): SeatSteer['terms'] {
  if (ps.wKind[w] === WarKind.CivilWar) return null
  const T = s.rival, x = T?.cur, his = T !== null && T !== undefined && T.war === w && x ? x.want : -1
  const gained = s.year - ps.wLastGain[w] < WAR.winning && ps.wAtt[w] === q && ps.wTaken[w] > 0
  const chance = clamp(STEER.sign + STEER.signWorn * Math.min(1, ps.pExh[q]) + STEER.signLong * Math.min(1, (s.year - ps.wStart[w]) / STEER.longYears) - (gained ? STEER.signGain : 0) + (captive >= 0 ? STEER.signHome : 0), STEER.signMin, STEER.signMax)
  const mk = (kind: number, town = -1, price = 0) => ({ kind: kind as NonNullable<SeatSteer['terms']>['kind'], town, price, chance, all: withFriends(ps, w, p).length > 1, home: captive })
  const cede = (): SeatSteer['terms'] => { const v = his >= 0 && ps.polity[his] === p ? his : ps.pMembers[p] >= 3 ? exposed(s, ps, q, p) : -1; return v >= 0 ? mk(Tk.WeCede, v) : null }
  const quarter = (z: number) => Math.round(z * 4) / 4
  if (sway >= STEER.bow && ps.pSub[p] < 0 && overlordOf(ps, q) !== p && his < 0) return mk(Tk.WeBow)
  if (sway >= STEER.cede || (his >= 0 && sway >= STEER.pay)) { const t = cede(); if (t) return t }
  if (sway >= STEER.pay) { const y = clamp(quarter(0.5 + (sway - STEER.pay)), 0.5, 1.5); return pays(s, p, y) ? mk(Tk.WePay, -1, y) : cede() ?? mk(Tk.AsWeStand) }
  if (sway > STEER.theyPay) return mk(Tk.AsWeStand)
  if (sway <= STEER.theyCede && ps.pMembers[q] >= 3) { const v = exposed(s, ps, p, q); if (v >= 0) return mk(Tk.TheyCede, v) }
  // (what they can pay, told in our own years of revenue)
  const R = finRevOrd(s, p), Rq = finRevOrd(s, q)
  if (R > 0 && Rq > 0) { const y = quarter(Math.min(s.fin!.treas[q] * 0.8, Rq * 1.25) / R); if (y >= 0.25) return mk(Tk.TheyPay, -1, Math.min(3, y)) }
  return mk(Tk.AsWeStand)
}

/** A town changes hands by a treaty or because it was left: written like any town of the war's (its count, the ambition's, the chronicle's). */
function hand(s: HistoryState, ps: PolityState, w: number, v: number, to: number): void {
  const d = distTo(ps, to, v, s.abandoned)
  setPolity(s, ps, v, to, d < FAR ? d : FAR)
  ps.conqueredAt[v] = s.year
  ps.unrest[v] = Math.max(ps.unrest[v], 0.2)
  if (ps.wAtt[w] === to) ps.wTaken[w]++
  else ps.wRetaken[w]++
  if (ps.wSiege[w] === v) ps.wSiege[w] = -1
  logEvent(s, EventType.Conquered, v, -1, w)
}

function sign(s: HistoryState, ps: PolityState, w: number, p: number, q: number, t: NonNullable<SeatSteer['terms']>): boolean {
  if ((t.kind === Tk.WeCede && ps.polity[t.town] !== p) || (t.kind === Tk.TheyCede && ps.polity[t.town] !== q)) return false
  if (t.kind === Tk.WePay && !spend(s, p, t.price, q)) return false
  if (t.kind === Tk.TheyPay) { const R = finRevOrd(s, p); if (!finSpend(s, q, Math.min(s.fin!.treas[q], t.price * R), 'other')) return false; finCredit(s, p, t.price * R, 'subsidy') }
  if (t.kind === Tk.WeCede) hand(s, ps, w, t.town, q)
  if (t.kind === Tk.TheyCede) hand(s, ps, w, t.town, p)
  if (t.home >= 0 && s.bat !== null && s.bat.cFate[t.home] === CommanderFate.Taken) s.bat.cFate[t.home] = CommanderFate.Serving
  for (const x of withFriends(ps, w, p)) {
    const a = ps.wTaken[x], b = ps.wRetaken[x], att = ps.wAtt[x] === p
    const o = x === w && (t.kind === Tk.WeBow || t.kind === Tk.WePay || t.kind === Tk.WeCede) ? (att ? WarOutcome.DefenderGains : WarOutcome.AttackerGains)
      : x === w && (t.kind === Tk.TheyPay || t.kind === Tk.TheyCede) ? (att ? WarOutcome.AttackerGains : WarOutcome.DefenderGains) : a > b ? WarOutcome.AttackerGains : b > a ? WarOutcome.DefenderGains : WarOutcome.WhitePeace
    closeWar(s, ps, x, o, false)
  }
  if (t.kind === Tk.WeBow && ps.pEnded[p] < 0 && ps.pEnded[q] < 0 && ps.pSub[p] < 0) {
    subject(s, ps, p, q, true)
    s.events.push({ year: s.year, type: EventType.TributeOffered, settlement: ps.pCapital[p], other: ps.pCapital[q], value: w, extra: VASSAL.tributeYears })
  }
  s.events.push({ year: s.year, type: EventType.TermsSigned, settlement: ps.pCapital[p], other: ps.pCapital[q], value: w, extra: t.kind })
  return true
}

// --- The orders (orders/seatOrders.ts) ---------------------------------------------------------------------------------------

export const isSteerOrder = (k: number): boolean => k >= OrderKind.Terms && k <= OrderKind.Captive
/** The row whose card gave this year's order. */
const rowNow = (s: HistoryState, p: number): SeatSteer | null => { const T = s.steer; if (T === null) return null; for (let i = T.runs.length - 1; i >= 0 && T.runs[i].year >= s.year - 1; i--) if (T.runs[i].us === p && T.runs[i].year === s.year - 1) return T.runs[i]; return null }
/** The order can be given now: for the card being written (T.ask), or the one answered. */
export function steerCheck(s: HistoryState, ps: PolityState, p: number): boolean {
  const T = s.steer, x = T === null ? null : T.ask ?? rowNow(s, p)
  return x !== null && x.us === p && ps.wEnd[x.war] < 0
}
export function steerGive(s: HistoryState, ox: OrdersState, ps: PolityState, k: number): number {
  const T = s.steer!, p = ox.actor[k], t = ox.target[k], x = rowNow(s, p)
  ox.acted[k] = s.year
  const no = (): number => { ox.reason[k] = OrderReason.Refused; if (x) x.done = false; return OrderStatus.Failed }
  if (x === null || ps.wEnd[x.war] >= 0) return no()
  const w = x.war, q = x.foe, bs = s.bat
  ox.product[k] = w
  switch (ox.kind[k]) {
    case OrderKind.Terms: if (x.terms === null || T.rng.next() >= x.terms.chance || !sign(s, ps, w, p, q, x.terms)) return no(); break
    case OrderKind.HoldLine:
      for (const v of x.beyond) if (ps.polity[v] === p && v !== ps.pCapital[p]) hand(s, ps, w, v, q)
      T.hold.set(w, s.year + STEER.lineYears)
      break
    case OrderKind.HireMen: if (!spend(s, p, x.hire, -1)) return no(); T.hired = s.year + STEER.hireYears - 1; break
    case OrderKind.Captain: {
      if (bs === null || !serving(s, bs, t, p)) return no()
      const old = captainOf(s, ps, w, p)
      while (bs.wCmd.length < 2 * (w + 1)) bs.wCmd.push(-1)
      bs.wCmd[2 * w + sideIn(ps, w, p)] = t
      x.pick = t
      // (a captain his men love does not go quietly)
      if (old >= 0 && bs.cReign[old] < 0) { const b = bs.cBase[old]; if (bs.cTrait[old] === CommanderTrait.Beloved && b >= 0 && ps.polity[b] === p) ps.unrest[b] = Math.min(1, ps.unrest[b] + STEER.stir) }
      break
    }
    case OrderKind.Captive: {
      if (bs === null || t < 0 || bs.cFate[t] !== CommanderFate.Taken) return no()
      if (bs.cPolity[t] === p) {
        if (!spend(s, p, x.ransom, q)) return no()
        while (bs.wCmd.length < 2 * (w + 1)) bs.wCmd.push(-1)
        bs.wCmd[2 * w + sideIn(ps, w, p)] = t
      } else {
        const sum = Math.min(x.ransom * finRevOrd(s, p), s.fin?.treas[q] ?? 0)
        if (!finSpend(s, q, sum, 'other')) return no()
        finCredit(s, p, sum, 'subsidy')
        while (bs.pVeteran.length <= q) bs.pVeteran.push(-1)
        bs.pVeteran[q] = t
      }
      bs.cFate[t] = CommanderFate.Serving
      x.pick = t
      break
    }
  }
  x.done = true
  return OrderStatus.Fulfilled
}

// --- The year ----------------------------------------------------------------------------------------------------------------

/** The year's turns in the seat's wars, the enemy that goes home from our line, and the war a card asks about (T.ask). After the campaigns, before the watcher. */
export function steerYear(s: HistoryState, st: SeatState): void {
  const T = s.steer, ps = s.pol
  if (T === null) return
  const from = T.seen
  T.seen = s.events.length
  T.ask = null
  T.notes.clear()
  const p = st.polity
  if (ps === null || p < 0 || st.lostYear >= 0) return
  // a line held a year through: the enemy may go home
  for (const [w, until] of T.hold) {
    if (ps.wEnd[w] >= 0 || until < s.year) { T.hold.delete(w); continue }
    let fell = false
    for (let e = from; e < s.events.length; e++) if (s.events[e].type === EventType.Conquered && s.events[e].value === w) fell = true
    if (!fell && T.rng.next() < STEER.quit) {
      const a = ps.wTaken[w], b = ps.wRetaken[w]
      closeWar(s, ps, w, a > b ? WarOutcome.AttackerGains : b > a ? WarOutcome.DefenderGains : WarOutcome.WhitePeace, false)
      T.hold.delete(w)
    }
  }
  const bs = s.bat
  const note = (w: number, why: number, at: number, weight: number) => { const n = T.notes.get(w); if (!n || weight > n.weight) T.notes.set(w, { why, at, weight }) }
  const mine = ps.activeWars.filter((w) => foeIn(ps, w, p) >= 0 && (contacted(s, ps, st.people, foeIn(ps, w, p)) || (s.seatRules >= QUIET_V && ps.wKind[w] === WarKind.CivilWar))) // (lane v8a: whoever tears the realm is known to it)
  const live = new Set(mine)
  const pop = Math.max(1, ps.pPop[p])
  for (const w of mine) { if (!T.last.has(w)) T.last.set(w, ps.wStart[w]); if (!T.stir.has(w)) T.stir.set(w, ps.wStart[w]) }
  for (let e = from; e < s.events.length; e++) {
    const x = s.events[e]
    if (x.type === EventType.Conquered && live.has(x.value)) {
      const v = x.settlement, ours = ps.polity[v] === p
      T.stir.set(x.value, s.year)
      if (s.pop[v] >= 60 || ps.pMembers[p] < 6) note(x.value, ours ? Y.TownWon : Y.TownLost, v, (ours ? 2.45 : 3) + 8 * Math.min(0.5, s.pop[v] / pop))
    } else if (x.type === EventType.PeaceMade && x.value >= 0 && x.value < ps.wAtt.length && foeIn(ps, x.value, p) < 0) {
      // (a friend who fought our enemy, and has made his own peace)
      for (const w of mine) { const q = foeIn(ps, w, p), y = foeIn(ps, x.value, q); if (y >= 0 && y !== p && ps.pEnded[y] < 0 && allied(ps, p, y)) note(w, Y.AllyGone, y, 4.5) }
    }
  }
  if (bs !== null) for (let b = bs.bYear.length - 1; b >= 0 && bs.bYear[b] === s.year; b--) {
    const w = bs.bWar[b]
    if (!live.has(w)) continue
    T.stir.set(w, s.year)
    const att = bs.bAtt[b] === p
    if (!att && bs.bDef[b] !== p) continue
    const cu = att ? bs.bCmdA[b] : bs.bCmdD[b], ct = att ? bs.bCmdD[b] : bs.bCmdA[b], beaten = bs.bWinner[b] !== (att ? 0 : 1)
    if (cu >= 0 && bs.cReign[cu] < 0 && bs.cFateBattle[cu] === b) { if (bs.cFate[cu] === CommanderFate.Slain) note(w, Y.CaptainLost, cu, 5); else if (bs.cFate[cu] === CommanderFate.Taken) note(w, Y.CaptainTaken, cu, 5.2) }
    if (ct >= 0 && bs.cReign[ct] < 0 && bs.cFateBattle[ct] === b && (bs.cFate[ct] === CommanderFate.Slain || bs.cFate[ct] === CommanderFate.Taken)) note(w, Y.TheirCaptain, ct, bs.cFate[ct] === CommanderFate.Taken ? 3.4 : 2.6)
    const men = att ? bs.bMenA[b] : bs.bMenD[b], loss = att ? bs.bLossA[b] : bs.bLossD[b]
    if (beaten && cu >= 0) note(w, Y.Beaten, cu, men >= 150 && loss >= 0.15 * men ? 2.9 : 2.2)
  }
  // lane v8a (link version 8): the same field lost again and again
  if (bs !== null && s.seatRules >= QUIET_V) for (const w of mine) { const [n, v] = lostRunning(ps, bs, w, p, T.last.get(w)!); if (n >= STEER.again) note(w, Y.Again, v, STEER.grave + 0.1) }
  const R = finRevOrd(s, p)
  let ask = -1, best = 0
  for (const w of mine) {
    const since = s.year - T.last.get(w)!, was = T.asked.get(w) ?? 0, long = s.year - ps.wStart[w]
    if (R > 0 && s.fin!.treas[p] < STEER.empty * R && (was & 2) === 0 && long >= 1) note(w, Y.ChestEmpty, -1, 3.8)
    if (ps.pExh[p] >= STEER.worn && (was & 1) === 0) note(w, Y.Worn, -1, 3.6)
    if (s.year - T.stir.get(w)! >= STEER.lull) note(w, Y.Lull, -1, 2.6)
    if (since >= STEER.long) note(w, ps.pExh[p] >= 0.5 ? Y.Worn : Y.Lull, -1, STEER.floor)
    const n = T.notes.get(w)
    const early = T.last.get(w) === ps.wStart[w] // (no card of this war yet)
    if (due(s, ps, T, w, p)) { // lane v8a: over a year old, and never asked about: before anything else, the longest waiting first
      const weight = 100 + since + (n ? n.weight / 100 : 0)
      if (weight > best) { best = weight; ask = w }
      continue
    }
    if (!n || n.weight < STEER.floor || since < (early ? STEER.first : n.weight >= STEER.grave ? STEER.gapHard : STEER.gap)) continue
    if (n.weight > best) { best = n.weight; ask = w }
  }
  if (ask >= 0) { const n = T.notes.get(ask); T.ask = rowOf(s, ps, T, ask, p, n && (best < 100 || n.weight >= STEER.turn) ? n : { why: Y.Stands, at: -1, weight: STEER.floor }) }
}

/** lane v8a: how many battles of war w our side has lost running at one place, after year `since`, and that town. */
export function lostRunning(ps: PolityState, bs: BattleState, w: number, p: number, since: number): [number, number] {
  let n = 0, at = -1
  for (let b = bs.bYear.length - 1; b >= 0 && bs.bYear[b] > since && bs.bYear[b] >= ps.wStart[w]; b--) {
    if (bs.bWar[b] !== w || (bs.bAtt[b] !== p && bs.bDef[b] !== p)) continue
    if (at >= 0 && bs.bTarget[b] !== at) break
    if (bs.bWinner[b] === (bs.bAtt[b] === p ? 0 : 1)) break
    at = bs.bTarget[b]; n++
  }
  return [n, at]
}
/** lane v8a: war w is a civil war for the realm of p itself, and the other side holds a good part of its people. */
const torn = (ps: PolityState, w: number, p: number): boolean => { const q = foeIn(ps, w, p); return ps.wKind[w] === WarKind.CivilWar && q >= 0 && ps.pPop[q] >= STEER.civil * (ps.pPop[p] + ps.pPop[q]) }
/** lane v8a (link version 8): war w has lasted a year and more, and neither it nor the war it belongs to has had a card (a civil war that tears the realm: from its first year). */
export function due(s: HistoryState, ps: PolityState, T: SteerState, w: number, p: number): boolean {
  if (s.seatRules < QUIET_V || (s.year <= ps.wStart[w] && !torn(ps, w, p))) return false
  const og = ps.og, root = og === null ? w : grudgeAt(og.wAlly, w, -1) >= 0 ? grudgeAt(og.wAlly, w, -1) : w
  return !T.runs.some((x) => x.us === p && x.year > ps.wStart[w] && (x.war === w || x.war === root || (og !== null && grudgeAt(og.wAlly, x.war, -1) === root)))
}
const yearOf = (y: { take: number; aim: number }): { take: number; aim: number } => ({ take: y.take, aim: y.aim })
/** How war w stands now, for the card. */
function rowOf(s: HistoryState, ps: PolityState, T: SteerState, w: number, p: number, n: Note): SeatSteer {
  const q = foeIn(ps, w, p), bs = s.bat, group = withFriends(ps, w, p)
  const lost: number[] = [], won: number[] = [], seen = new Set<number>()
  for (let e = s.events.length - 1; e >= 0 && s.events[e].year >= ps.wStart[w]; e--) {
    const x = s.events[e]
    if (x.type !== EventType.Conquered || !group.includes(x.value) || seen.has(x.settlement)) continue
    seen.add(x.settlement)
    let falls = 0
    for (let j = e; j >= 0 && s.events[j].year >= ps.wStart[w]; j--) if (s.events[j].type === EventType.Conquered && group.includes(s.events[j].value) && s.events[j].settlement === x.settlement) falls++
    if (falls % 2 === 0) continue
    if (ps.polity[x.settlement] === p) won.push(x.settlement)
    else lost.push(x.settlement)
  }
  const [ro] = nextFront(s, ps, w, p, q), [rt, , next] = nextFront(s, ps, w, q, p)
  const weGo = ro > 0 && (ps.wAtt[w] === p || ro >= WAR.counter), theyCome = rt > 0 && (ps.wAtt[w] === q || rt >= WAR.counter)
  const pw = win(ro), pl = win(rt)
  const field = clamp(weGo && theyCome ? (pw + 1 - pl) / 2 : weGo ? pw : theyCome ? 1 - pl : 0.5, 0.05, 0.95)
  const captain = captainOf(s, ps, w, p), tr = captain >= 0 ? bs!.cTrait[captain] : -1
  const lg = logD(field / (1 - field)) + (tr === CommanderTrait.Bold ? STEER.bold : tr === CommanderTrait.Cautious ? STEER.cautious : tr === CommanderTrait.Beloved ? STEER.beloved : 0)
  let captive = -1
  if (bs !== null) for (let b = bs.bYear.length - 1; b >= 0 && bs.bYear[b] >= ps.wStart[w]; b--) {
    if (bs.bWar[b] !== w) continue
    for (const c of [bs.bCmdA[b], bs.bCmdD[b]]) if (c >= 0 && bs.cReign[c] < 0 && bs.cFate[c] === CommanderFate.Taken && bs.cFateBattle[c] === b && (captive < 0 || (bs.cPolity[c] === p && bs.cPolity[captive] !== p))) captive = c
  }
  const theirs = captive >= 0 && bs!.cPolity[captive] === q
  const beyond: number[] = []
  let behind = 0
  if ((s.rival === null || s.rival.war !== w) && ps.wKind[w] !== WarKind.CivilWar && (T.hold.get(w) ?? -1) < s.year) {
    const xs: [number, number][] = []
    for (const v of s.living) if (ps.polity[v] === p && v !== ps.pCapital[p] && !s.outpost[v]) { const c = win(strikeOn(s, ps, q, p, v, null)); if (c >= STEER.beyondFrom) xs.push([v, c]) }
    xs.sort((a, b) => b[1] - a[1] || a[0] - b[0])
    for (const [v] of xs) if (beyond.length < 1 && ps.pMembers[p] > 3 && s.pop[v] / ps.pPop[p] <= STEER.beyondShare) beyond.push(v)
    for (const v of s.living) if (ps.polity[v] === p && !beyond.includes(v) && !s.outpost[v]) behind = Math.max(behind, win(strikeOn(s, ps, q, p, v, null) / STEER.line))
  }
  const E = (x: number) => Math.min(1, ps.pExh[x])
  const R = finRevOrd(s, p)
  let dead = 0
  for (const x of group) dead += ps.wDead[x]
  const mu = s.bat !== null
  return {
    d: -1, war: w, year: s.year, us: p, foe: q, why: n.why as SeatSteer['why'], at: n.at, lost, won, dead,
    men: mu ? musterOf(ps, p, 1, true) : 0, foeMen: mu ? musterOf(ps, q, 1, true) * (believedMass(s, ps, p, q) / (ps.pMass[q] + 1e-9)) : 0,
    worn: E(p), foeWorn: E(q), captain, belief: 1 / (1 + expD(-lg)), field, peril: theyCome ? pl : 0, falls: theyCome ? told(pl) : 0, next: theyCome ? next : -1, gate: gateFalls(theyCome && next === ps.pCapital[p] ? pl : gateDanger(s, ps, q, p, true), ps.wAtt[w] === q),
    terms: termsOf(s, ps, w, p, q, swayOf(ps, p, q, ro, rt, lost.length, won.length), theirs ? captive : -1),
    ...yearOf(yearWith(s, ps, T, w, p, q, -1)), as: [],
    beyond, behind, quits: STEER.quit, line: (T.hold.get(w) ?? -1) >= s.year ? T.hold.get(w)! : 0, hire: R > 0 && s.fin!.treas[p] >= 1.15 * STEER.hire * R && T.hired < s.year ? STEER.hire : 0,
    ransom: captive >= 0 && R > 0 && (theirs ? s.fin!.treas[q] >= 0.5 * STEER.ransom * R : s.fin!.treas[p] >= 1.1 * STEER.ransom * R) ? STEER.ransom : 0, captive, key: -1, pick: -1,
  }
}

/** The card of the war that turned this year (seat/watch.ts puts it with the others; steerShown when it is recorded). */
export function steerCard(s: HistoryState, ps: PolityState, p: number): Card | null {
  const T = s.steer, x = T?.ask
  if (!T || !x || ps.wEnd[x.war] >= 0) return null
  const q = x.foe, bs = s.bat
  const own: Option = { key: K.PressOn, orders: [] }
  const terms: Option | null = x.terms ? { key: K.SeekTerms, orders: [[OrderKind.Terms, p, q]] } : null
  const more: [number, Option][] = []
  const back = x.why === Y.Again || x.why === Y.TownLost || x.why === Y.Beaten || x.why === Y.Worn || x.why === Y.AllyGone || x.why === Y.CaptainLost || x.why === Y.CaptainTaken
  const ours = x.captive >= 0 && bs!.cPolity[x.captive] === p
  if (x.ransom > 0) more.push([ours ? 8 : x.why === Y.TheirCaptain ? 7 : 3, { key: ours ? K.RansomOurs : K.SellTheirs, orders: [[OrderKind.Captive, p, x.captive]] }])
  if (x.beyond.length > 0) more.push([x.why === Y.TownLost ? 7.5 : x.why === Y.Worn || x.why === Y.AllyGone ? 6.5 : x.peril >= 0.5 ? 5.5 : 0, { key: K.HoldLine, orders: [[OrderKind.HoldLine, p, q]] }])
  if (x.hire > 0) more.push([x.foeMen > x.men * 1.1 ? 6 : back ? 5 : x.why === Y.Lull || x.why === Y.TownWon ? 4 : 2.5, { key: K.HireMen, orders: [[OrderKind.HireMen, p, q]] }])
  if (bs !== null) {
    const c = x.captain, gone = c < 0 && (x.why === Y.CaptainLost || x.why === Y.CaptainTaken || x.why === Y.Beaten)
    const bad = c >= 0 && (bs.cReign[c] >= 0 ? 5.2 : bs.cBattles[c] - bs.cWins[c] > bs.cWins[c] ? 6.2 : x.why === Y.Lull && bs.cTrait[c] !== CommanderTrait.Bold ? 5.4 : 0)
    x.as = x.hire > 0 ? [{ c: -1, ...yearWith(s, ps, T, x.war, p, q, -1, STEER.hired) }] : []
    const first = !gone && !bad && s.seatRules >= QUIET_V && (x.why === Y.Again || !T.runs.some((r) => r.war === x.war)) ? 2 : 0 // (lane v8a: the first word on a war: another captain can always be had)
    if (gone || bad || first) candidates(s, ps, T, x.war, p, gone && !ours ? 2 : 1).forEach((y, i) => (x.as.push({ c: y, ...yearWith(s, ps, T, x.war, p, q, bs.cTrait[y]) }), more.push([(gone ? 7 : bad ? (bad as number) : first) - i * 0.5, { key: K.ChangeCaptain, orders: [[OrderKind.Captain, p, y]] }])))
  }
  // lane v8a: the lenders' coin for the war, on the crown's word (finance/system.ts borrows no more than BIND.unasked without it)
  const Rp = finRevOrd(s, p)
  if (s.seatRules >= QUIET_V && Rp > 0 && s.fin!.treas[p] < STEER.borrow * Rp && !(s.orders !== null && polityOrder(s.orders, OrderKind.Borrow, p) >= 0)) more.push([x.why === Y.ChestEmpty ? 7.2 : 4.5, { key: K.Borrow, orders: [[OrderKind.Borrow, p, -1]] }])
  more.sort((a, b) => b[0] - a[0])
  const sit = more.filter(([v]) => v > 0).slice(0, terms ? 2 : 3).map(([, o]) => o)
  const n = sit.length > 1 && sit[0].key === sit[1].key ? 2 : 1 // (two captains stand side by side)
  const opts = [...sit.slice(0, n), ...(terms ? [terms] : []), ...sit.slice(n), own]
  return { kind: DecisionKind.WarTurn, subject: q, place: x.why === Y.TownLost || x.why === Y.TownWon ? x.at : x.next >= 0 ? x.next : ps.pCapital[q], info: T.runs.length, options: opts }
}

/** The card was put to the player as decision d. */
export function steerShown(s: HistoryState, d: number): void {
  const T = s.steer!, x = T.ask!
  x.d = d
  T.runs.push(x)
  T.ask = null
  T.last.set(x.war, s.year)
  T.asked.set(x.war, (T.asked.get(x.war) ?? 0) | (x.why === Y.Worn ? 1 : 0) | (x.why === Y.ChestEmpty ? 2 : 0))
  T.owed = Math.min(3, T.owed + 1)
}
/** The option taken on decision d (with its Choice record, seat/system.ts; the order has been given by then). */
export function steerChoice(s: HistoryState, st: SeatState, d: number, o: number): void {
  if (s.steer === null || o < 0 || st.dKind[d] !== DecisionKind.WarTurn) return
  const x = s.steer.runs[st.dInfo[d]]
  if (x) x.key = st.optKey[st.optStart[d] + o]
}
/** What a cautious court does with the war when it is left the matter: signs what costs nothing, or little; else holds the line; never the knee, and a town only when the next is as good as lost and they are likely to sign (merge v7, AI play-test: the court pressed on at 8 chances in 10 that the town falls, with a peace on the table at 8 in 10). */
export function steerCourt(s: HistoryState, opts: readonly Option[]): number {
  const x = s.steer?.ask ?? null, at = (k: number) => opts.findIndex((o) => o.key === k)
  const t = x?.terms, cheap = t !== null && t !== undefined && (t.kind === Tk.AsWeStand || t.kind === Tk.TheyPay || t.kind === Tk.TheyCede || t.kind === Tk.WePay)
  const lost = x !== null && Math.max(x.peril, x.gate) >= STEER.courtYields && t !== null && t !== undefined && t.kind === Tk.WeCede && t.chance >= 0.5
  const xs = [cheap ? at(K.SeekTerms) : -1, x !== null && x.peril >= 0.5 ? at(K.HoldLine) : -1, lost ? at(K.SeekTerms) : -1, at(K.PressOn)]
  return xs.find((i) => i >= 0) ?? 0
}
export const copySteers = (T: SteerState): SeatSteer[] => T.runs.map((x) => ({ ...x, lost: x.lost.slice(), won: x.won.slice(), beyond: x.beyond.slice(), as: x.as.map((y) => ({ ...y })), terms: x.terms ? { ...x.terms } : null }))
