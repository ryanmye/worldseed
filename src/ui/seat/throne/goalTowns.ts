// lane v8b (AI play-test #8: "2 of 5 towns ▼ −1" under a card about Mera, when the town that had gone was Tuhochu, and no line said so): which
// towns stand behind the count of Lord of the whole land, and which one joined or left it. The simulation keeps the number alone
// (SeatHistory.ambitionAt, sim/history/seat/goals.ts); the towns are read back from the record (wars, marches, charters, and who held a town
// at the snapshots) and checked against the number year by year: a town is named only where the two agree. DOM-free.
import { AmbitionKind, DecisionKind, EventType, OrderKind, OrderStatus, WarKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { charters } from './memory.ts'

/** A year's change of the count: `towns` named (empty: the record does not say which), `among` those it may have been; `to` who holds a town that left (-1 nobody, -2 not known). */
export interface GoalTown { year: number; how: 'won' | 'back' | 'left'; towns: number[]; among: number[]; n: number; to: number }

const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** Who held town t at the end of year y: the last snapshot, and what the wars of realm p did to it since (townPolity reads the next snapshot, where a town won a year later is ours already). */
export function heldBefore(h: History, p: number, t: number, y: number): number {
  const N = h.settlements.length, every = h.snapshotInterval, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / every))), W = h.wars
  let who = h.polity[q * N + t]
  for (const e of h.events) {
    if (e.type !== EventType.Conquered || e.settlement !== t || e.year <= q * every || e.year > y || !(e.value >= 0 && e.value < W.count) || (W.attacker[e.value] !== p && W.defender[e.value] !== p)) continue
    who = who === p && W.kind[e.value] !== WarKind.CivilWar ? (W.attacker[e.value] === p ? W.defender[e.value] : W.attacker[e.value]) : p
  }
  return who
}

/**
 * Merge v8 (link version 8, sim/history/seat/goals.ts homeTowns): of the towns that came to realm p after `start`, those the rule counts. The realm's own, taken
 * back from rebels or a neighbour, are no conquest; a town by charter always counts, and one that has counted once counts for good. An older link: all of them.
 */
export function counted<T extends { year: number; t: number; charter?: boolean }>(h: History, p: number, start: number, came: readonly T[]): T[] {
  if (h.seat?.tidings === undefined) return [...came]
  const N = h.settlements.length, every = h.snapshotInterval, own = new Set<number>(), ever = new Set<number>(), out: T[] = []
  for (let t = 0; t < N; t++) if (heldBefore(h, p, t, start) === p) own.add(t)
  let q = Math.floor(start / every)
  for (const c of [...came].sort((a, b) => a.year - b.year)) {
    while ((q + 1) * every < c.year && q + 1 < h.snapshotCount) { q++; for (let t = 0; t < N; t++) if (h.polity[q * N + t] === p && !ever.has(t)) own.add(t) }
    if (c.charter || ever.has(c.t) || !own.has(c.t)) { ever.add(c.t); out.push(c) }
  }
  return out
}

/** The changes of the count in (from, to], for the ambition to win towns (none for another, or before link version 6). */
export function goalTowns(h: History, p: number, from: number, to: number): GoalTown[] {
  const S = h.seat, at = S?.ambitionAt, D = S?.decisions
  if (!S?.goals || !at || !D || S.seat.ambitions?.[0] !== AmbitionKind.Unify || !h.polity) return []
  let start = S.seat.from
  for (let d = 0; d < D.count; d++) if (D.kind[d] === DecisionKind.Ambition && D.year[d] < to && D.chosen[d] !== -1) start = D.year[d]
  const N = h.settlements.length, every = h.snapshotInterval, W = h.wars, count = (y: number) => at[y - S.seat.from] ?? 0
  /** Who held town t at the first snapshot from year y on (-2: none yet), and at the last before it (then what the wars did to it since). */
  const after = (t: number, y: number) => { const q = Math.ceil(y / every); return q < h.snapshotCount ? h.polity[q * N + t] : -2 }
  const now = new Map<number, { who: number; year: number }>()
  const before = (t: number, y: number) => { const q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor((y - 1) / every))), x = now.get(t); return x && x.year > q * every ? x.who : h.polity[q * N + t] }
  // the towns won, by year: in a war of ours, by a march, by a charter; and those the enemy took
  const won = new Map<number, Set<number>>(), taken = new Map<number, Map<number, number>>()
  const add = (y: number, t: number) => { if (!won.has(y)) won.set(y, new Set()); won.get(y)!.add(t) }
  for (const e of h.events) {
    if (e.type !== EventType.Conquered || e.year <= start - every || e.year > to || !(e.value >= 0 && e.value < W.count) || (W.attacker[e.value] !== p && W.defender[e.value] !== p)) continue
    const foe = W.attacker[e.value] === p ? W.defender[e.value] : W.attacker[e.value]
    if (!taken.has(e.year)) taken.set(e.year, new Map())
    if (before(e.settlement, e.year) === p) taken.get(e.year)!.set(e.settlement, foe)
    // (each fall passes the town to the other side; a civil war's towns were ours in the last snapshot, and the rebels' by now)
    const who = W.kind[e.value] !== WarKind.CivilWar && before(e.settlement, e.year) === p ? foe : p
    now.set(e.settlement, { who, year: e.year })
    if (who === p) add(e.year, e.settlement); else won.get(e.year)?.delete(e.settlement)
  }
  ;(h.orders ?? []).forEach((o, k) => { const r = h.orderOutcomes?.[k]; if (o.kind === OrderKind.March && o.actor === p && r?.status === OrderStatus.Fulfilled && r.year > start && r.year <= to) add(r.year, o.target ?? -1) })
  const byCharter = S.binds ? charters(h).filter((c) => c.yes && c.year > start) : []
  if (S.tidings !== undefined) { // merge v8: the realm's own towns come back are no conquest
    const came = [...[...won].flatMap(([year, ts]) => [...ts].map((t) => ({ year, t }))).filter((c) => c.year > start), ...byCharter.map((c) => ({ year: c.year, t: c.town, charter: true }))]
    won.clear()
    for (const c of counted(h, p, start, came)) add(c.year, c.t)
  } else for (const c of byCharter) add(c.year, c.town)
  const inIt = new Set<number>(), out = new Set<number>(), res: GoalTown[] = []
  for (let y = start + 1; y <= to; y++) {
    const was = y === start + 1 ? 0 : count(y - 1), n = count(y)
    const gain = [...(won.get(y) ?? [])].filter((t) => !inIt.has(t))
    if (n === was && gain.length === 0) continue
    const rest = n - was - gain.length
    const note = (how: GoalTown['how'], towns: number[], among: number[], k: number, holder: number) => { if (y > from) res.push({ year: y, how, towns, among, n: k, to: holder }) }
    if (rest < 0 && gain.some((t) => after(t, y) !== p)) return res // (won, and lost again before anyone wrote it down)
    if (gain.length) note('won', gain, [], gain.length, p)
    for (const t of gain) { inIt.add(t); out.delete(t) }
    if (rest < 0) {
      const old = [...inIt].filter((t) => !gain.includes(t)), foes = taken.get(y)
      let left = old.filter((t) => foes?.has(t) || (after(t, y) !== p && after(t, y) !== -2))
      if (left.length !== -rest) left = old.length === -rest ? old : []
      const holder = left.length ? foes?.get(left[0]) ?? after(left[0], y) : -2
      note('left', left, old, -rest, holder)
      if (left.length) for (const t of left) { inIt.delete(t); out.add(t) }
    } else if (rest > 0) {
      const old = [...out]
      let back = old.filter((t) => after(t, y) === p)
      if (back.length !== rest) back = old.length === rest ? old : []
      note('back', back, old, rest, p)
      if (back.length) for (const t of back) { out.delete(t); inIt.add(t) }
    }
    if (inIt.size !== n) return res // (the record and the number have parted: no more names)
  }
  return res
}

/** The changes in (from, to] in a line each; one whose towns `told` already names is left out. */
export function goalTownWords(h: History, p: number, from: number, to: number, told: string): { year: number; text: string; names: string[] }[] {
  const S = h.seat!, need = S.goals?.[AmbitionKind.Unify]?.need ?? 0, out: { year: number; text: string; names: string[] }[] = []
  for (const x of goalTowns(h, p, from, to)) {
    const name = (t: number) => townWord(h, t, x.year), names = list(x.towns.slice(0, 4).map(name)) + (x.towns.length > 4 ? ` and ${x.towns.length - 4} more` : '')
    const now = `${Math.min(need, S.ambitionAt![x.year - S.seat.from] ?? 0)} of ${need} towns`, many = x.n > 1, among = x.among.length > 1 && x.among.length <= 4 ? `: ${list(x.among.map(name)).replace(/ and (?=[^ ]*$)/, ' or ')}` : ''
    if (x.towns.length > 0 && x.towns.every((t) => told.includes(name(t)))) continue
    const text = x.how === 'left'
      ? x.towns.length ? `${names} left us in ${x.year}${x.to >= 0 ? ` for ${otherWord(h, x.to, p)}` : x.to === -1 ? ` and govern${many ? '' : 's'} ${many ? 'themselves' : 'itself'}` : ''}: ${now}.` : `${many ? `${x.n} towns` : 'A town'} we had won left us in ${x.year}${among}. ${now[0].toUpperCase()}${now.slice(1)}.`
      : x.how === 'back' ? (x.towns.length ? `${names} came back to us in ${x.year}, by ${many ? 'themselves' : 'itself'}: ${now}.` : `${many ? `${x.n} towns` : 'A town'} we had won came back in ${x.year}${among}. ${now[0].toUpperCase()}${now.slice(1)}.`)
        : x.towns.length ? `${names} ${many ? 'were' : 'was'} won in ${x.year}: ${now}.` : ''
    if (text) out.push({ year: x.year, text, names: x.towns.map(name) })
  }
  return out
}
