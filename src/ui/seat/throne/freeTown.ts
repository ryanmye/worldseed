// Merge r5: the free town's card in words. The same line came every time ("pays no crown: it stands at our border and governs itself"), so
// the card now says what is known: how large the town is beside our own, what it would add, its walls, and what happened last time.
// DOM-free; every figure is the record's (population snapshots, History.structures, the orders' outcomes).
import { DecisionKind, OrderKind, OrderStatus, SeatOptionKey, StructureType } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { ordersOfDecisions } from './callbacks.ts'
import { charters } from './memory.ts' // lane Y3

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const round = (x: number) => (x >= 1000 ? Math.round(x / 100) * 100 : Math.max(10, Math.round(x / 10) * 10)).toLocaleString('en-US')
const snap = (h: History, year: number) => Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval)))

/** A town beside realm p at `year`: its people, the realm's, how many of the realm's towns are larger, and how many towns it has. */
export function townBeside(h: History, town: number, p: number, year: number): { pop: number; realm: number; larger: number; towns: number } {
  const N = h.settlements.length, q = snap(h, year)
  const pop = town >= 0 && town < N && h.population ? h.population[q * N + town] : 0
  let realm = 0, larger = 0, towns = 0
  if (h.population && h.polity) for (let i = 0; i < N; i++) {
    if (i === town || h.polity[q * N + i] !== p || !(h.population[q * N + i] > 0)) continue
    const x = h.population[q * N + i]
    realm += x; towns++
    if (x > pop) larger++
  }
  return { pop, realm, larger, towns }
}

const NTH = ['', 'second ', 'third ', 'fourth ', 'fifth ']
/** What the town would give us: its place among our towns, or its share of our people. */
function gain(h: History, town: number, p: number, year: number, n0: number): string {
  const { pop, realm, larger, towns } = townBeside(h, town, p, year)
  if (towns === 0 || realm <= 0) return ''
  if (larger < NTH.length && towns > larger) return `It would be the ${NTH[larger]}largest town of the realm.`
  const n = Math.round(realm / Math.max(1, pop))
  return n >= 40 ? ['It would hardly change what we are: a small town more, and its tolls.', `We rule ${round(realm)} people already; its own would be lost among them.`, 'It is a small prize: some fields, and a few more taxes.'][n0 % 3] : `It would bring one more for every ${n <= 1 ? 'one' : n} people we rule.`
}

const townTook = (h: History, e: number): boolean => charters(h).some((c) => c.d === e && c.yes)
/** Decision e's answer was a march on `town`. */
function marched(h: History, e: number, town: number): boolean {
  const D = h.seat!.decisions, o = D.optStart[e] + D.chosen[e]
  for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === OrderKind.March && D.orderTarget[j] === town) return true
  return false
}

/** The card's situation; `name` the town, `us` the realm. */
export function freeTownWords(h: History, d: number, name: string, us: string): string {
  const D = h.seat!.decisions, y = D.year[d], town = D.subject[d], p = D.polity[d], Name = cap(name)
  const { pop } = townBeside(h, town, p, y)
  const people = `some ${round(pop)} people`
  const walls = (h.structures ?? []).some((x) => x.type === StructureType.Walls && x.settlement === town && x.builtYear <= y && (x.lostYear < 0 || x.lostYear > y))
  // the last time this town was before us, and what became of a march on it; else how many such towns this court has weighed
  let last = -1, n = 0
  for (let e = 0; e < d; e++) {
    if (D.polity[e] !== p) continue
    const about = D.kind[e] === DecisionKind.FreeTown
    if (about) n++
    if (D.subject[e] === town && D.chosen[e] >= 0 && (about || D.kind[e] === DecisionKind.Revolt || marched(h, e, town))) last = e // (lane Y3: or a march on it from the rival's card)
  }
  const guard = walls ? ['It has walls, and no realm behind them.', 'Its walls are its only ally.'][n % 2] : ['It has no walls, and no realm would come to its aid.', 'No wall stands round it, and no crown behind it.', 'It has neither walls nor allies.'][n % 3]
  const tail = [gain(h, town, p, y, n), guard].filter(Boolean).join(' ')
  if (last >= 0) {
    const key = D.optKey[D.optStart[last] + D.chosen[last]], when = D.year[last]
    const k = (ordersOfDecisions(h).get(last) ?? []).find((x) => h.orders![x].kind === OrderKind.March)
    const took = k !== undefined && h.orderOutcomes?.[k]?.status === OrderStatus.Fulfilled
    if (key === SeatOptionKey.MarchOn && k !== undefined) return took
      ? `${Name} fell to our levies in ${h.orderOutcomes![k].year}, and has since slipped the crown again: it governs itself, ${people}. ${tail} The captains know the way.`
      : `Our levies were beaten before ${name} in ${h.orderOutcomes?.[k]?.year ?? when + 1}. It still pays no crown, ${people} at our border, and the men who came home want to go back. ${tail}`
    if (key === SeatOptionKey.Grant) return `We offered ${name} a charter in ${when}. ${townTook(h, last) ? 'It signed, and has slipped the crown since' : 'Its council kept half the silver and sent the parchment back'}: it governs itself, ${people}. ${tail}`
    if (D.kind[last] === DecisionKind.FreeTown) return `We looked at ${name} in ${when} and left it in peace. It still governs itself at our border, ${people}. ${tail} The war party asks what we are waiting for.`
    return `${Name} rose against ${us} in ${when}, and has governed itself since: ${people} who paid us taxes once. ${tail}`
  }
  return [
    `${Name} pays no crown: it stands at our border and governs itself, ${people}. ${tail} The war party says it should be ours.`,
    `Between our border and nobody’s lies ${name}, ${people} who answer to their own council. ${tail} Some at court cannot see it on the map without asking why.`,
    `The road past our last toll-gate leads to ${name}: ${people}, and no lord. ${tail} The captains have counted the days it would take.`,
    `${Name} has never sent us tribute, nor asked us for anything. It has ${people} and its own laws. ${tail} The younger lords would like land there.`,
    `A carter coming in from ${name} was asked who rules there, and said that nobody does, it is only a town. There are ${people} in it. ${tail} At court the answer was repeated all evening.`,
    `Two of our towns quarrel over which of them ${name} would belong to, if it belonged to us. It does not: it has ${people} and no crown. ${tail}`,
  ][n % 6]
}

/** How the matter of a town that rose or broke away weighs in the whole realm: '' a grave one, else the words for its size (cardModel.ts deferHint). */
export function smallTownWords(h: History, town: number, p: number, year: number): string {
  const { pop, realm } = townBeside(h, town, p, year)
  if (!(pop > 0) || realm <= 0) return ''
  const share = pop / (realm + pop)
  if (share >= 0.05) return ''
  return `${share < 0.02 ? 'A small matter' : 'A serious matter, not a grave one'} (${pop < 100 ? Math.round(pop) : `some ${round(pop)}`} of the realm’s ${round(realm + pop)} people)`
}
