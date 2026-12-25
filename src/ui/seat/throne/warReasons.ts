// lane words10: why a war's chance is what it is, in a few words on the card itself (AI play-test #11: "They are weaker than we are" beside 9 chances in 10
// to end with fewer towns; 120 men against 61 and 3 chances in 10 of the next battle). What weighs is what the odds themselves read, one thing taken out at a
// time (sim/history/seat/warWhy.ts). Two sides and no more than three grounds; where our spies and the odds differ on the enemy's numbers, that is said
// first. Also here: which realms on the card are our own sworn allies, and where our strongest ally is. DOM-free.
import { AllyStays, BondEnd, BondKind, WarCause as C } from '../../../contract.ts'
import type { History, SeatWarWhy } from '../../../contract.ts'
import { otherWord, townWord } from '../seatFormat.ts'

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
export const whyAt = (h: History, d: number): SeatWarWhy | null => h.seat?.warWhys?.find((x) => x.d === d) ?? null
type Causes = SeatWarWhy['causes']
interface Ground { text: string; weight: number }

/** A ground counts from here on (of the difference between the two chances), and a second one from this share of the first. */
const LEAST = 0.05, SECOND = 0.35, OTHER = 0.25

/** Every ground of `causes` in words, the heaviest first: above 0 for us, below 0 against us. */
function grounds(h: History, causes: Causes, year: number, us: number, main = -1): Ground[] {
  const at = (c: Causes[number]) => townWord(h, c.at, year), foe = (c: Causes[number]) => otherWord(h, c.foe, us), of = (k: number) => causes.find((c) => c.cause === k)
  const out: Ground[] = [], done = new Set<number>()
  const ours = of(C.OurRoad), theirs = of(C.TheirRoad)
  // (the same said of the town we go for and of the town they come for)
  if (ours && theirs && ours.weight > 0 === theirs.weight > 0 && Math.min(Math.abs(ours.weight), Math.abs(theirs.weight)) >= LEAST) { done.add(C.OurRoad).add(C.TheirRoad); out.push({ text: ours.weight > 0 ? 'the border is nearer to us than to them' : 'the border is nearer to them than to us', weight: ours.weight + theirs.weight }) }
  const hill = of(C.TheirGround)
  if (ours && hill && !done.has(C.OurRoad) && ours.weight < 0 && hill.weight < 0 && ours.at === hill.at && Math.min(-ours.weight, -hill.weight) >= LEAST) { done.add(C.OurRoad).add(C.TheirGround); out.push({ text: `${at(ours)} is far from us, on strong ground`, weight: ours.weight + hill.weight }) }
  const other = of(C.OtherWars)
  if (other) done.add(C.OurWars) // (the other war by its enemy's name)
  for (const c of causes) {
    if (done.has(c.cause) || (other && other.weight < 0 && c.cause === C.Strength && c.weight < 0 && c.foe === other.foe && c.foe !== main)) continue
    const up = c.weight > 0, own = c.cause === C.Strength && c.foe !== main ? causes.find((x) => x.cause === C.Strength && x.foe === main) : undefined
    if (own && own.weight > 0 === up) continue // (the same of two enemies: once)
    const text = ((): string => {
      switch (c.cause) {
        case C.Strength: return main < 0 || c.foe === main ? (up ? OURS : THEIRS) : up ? `our greater strength against ${foe(c)}` : `the greater strength of ${foe(c)}`
        case C.TheirWalls: return up ? '' : `the walls of ${at(c)}`
        case C.OurWalls: return up ? `the walls of ${at(c)}` : ''
        case C.OurRoad: return up ? `${at(c)} is far from their army` : `${at(c)} is far from our army`
        case C.TheirRoad: return up ? 'they come from far' : `${at(c)} is nearer to them than to us`
        case C.OurWars: return up ? '' : 'our army is split between two wars'
        case C.TheirWars: return up ? 'their army is split between two wars' : ''
        case C.OurWear: return up ? '' : 'our men are worn'
        case C.TheirWear: return up ? 'their men are worn' : ''
        case C.OurPay: return up ? '' : 'our soldiers are unpaid'
        case C.TheirPay: return up ? 'their soldiers are unpaid' : ''
        case C.OurGround: return up ? `the strong ground at ${at(c)}` : ''
        case C.TheirGround: return up ? '' : `the strong ground at ${at(c)}`
        case C.Capital: return up ? 'their capital is in our reach' : ''
        case C.OtherWars: return up ? `the war with ${foe(c)} may win us towns` : `our war with ${foe(c)}`
      }
      return ''
    })()
    if (text) out.push({ text, weight: c.weight })
  }
  return out.sort((x, y) => Math.abs(y.weight) - Math.abs(x.weight))
}
const OURS = 'our greater strength', THEIRS = 'their greater strength'
const pick = (xs: readonly Ground[], most: number): string[] => (xs.length === 0 || Math.abs(xs[0].weight) < LEAST ? [] : xs.filter((x, i) => i < most && (i === 0 || (Math.abs(x.weight) >= LEAST && Math.abs(x.weight) >= SECOND * Math.abs(xs[0].weight)))).map((x) => x.text))
const say = (pro: readonly string[], con: readonly string[], first: boolean): string => {
  const a = pro.length ? `For us: ${pro.join(', and ')}.` : '', b = con.length ? `Against us: ${con.join(', and ')}.` : ''
  return (first ? [a, b] : [b, a]).filter(Boolean).join(' ')
}

/** "Against us: they are more than our spies think, and the border is nearer to them than to us." ('' nothing recorded): why the chances of decision d are what they are; `good`: more towns are likelier than fewer; `believed`: the enemy's strength beside ours as the card tells it (NaN: it does not). */
export function reasonWords(h: History, d: number, good: boolean, believed: number): string {
  const x = whyAt(h, d)
  if (!x || x.causes.length === 0) return ''
  const D = h.seat!.decisions, all = grounds(h, x.causes, x.year, D.polity[d], x.foe), strength = x.causes.find((c) => c.cause === C.Strength && c.foe === x.foe)?.weight ?? 0
  let pro = all.filter((g) => g.weight > 0), con = all.filter((g) => g.weight < 0)
  // (the card tells the enemy's strength by our spies; the odds know the armies)
  const fewer = x.spies < 0 && believed < 1.2 && strength < 0.02, more = x.spies > 0 && believed >= 0.85 && strength > -0.05
  const first = (xs: Ground[], own: string, text: string, sign: number): Ground[] => { const rest = xs.filter((g) => g.text !== own); return [{ text, weight: sign * Math.max(LEAST, Math.abs(rest[0]?.weight ?? 0)) }, ...rest] }
  if (fewer) con = first(con, THEIRS, 'they are more than our spies think', -1)
  if (more) pro = first(pro, OURS, 'they are fewer than our spies think', 1)
  const lead = good ? pro : con, rest = good ? con : pro // (what stands on the other side, where it is worth a word beside the lead)
  const a = pick(lead, 2), b = Math.abs(rest[0]?.weight ?? 0) >= OTHER * Math.abs(lead[0]?.weight ?? 0) ? pick(rest, 1) : []
  return good ? say(a, b, true) : say(b, a, false)
}
/** What weighs in the chance of a march ('' nothing worth a word): "Against us: the walls of Nushul." */
export const marchReason = (h: History, d: number): string => { const x = whyAt(h, d); return x?.march ? say([], pick(grounds(h, x.march, x.year, h.seat!.decisions.polity[d]).filter((g) => g.weight < 0), 2), false) : '' }
/** What weighs in the chance that the town the rival wants holds. */
export function holdReason(h: History, d: number, good: boolean): string {
  const x = whyAt(h, d)
  if (!x?.hold) return ''
  const g = grounds(h, x.hold, x.year, h.seat!.decisions.polity[d])
  const town = (t: string) => t.replace(`${townWord(h, x.hold![0].at, x.year)} is nearer`, 'it is nearer')
  return say(pick(g.filter((y) => y.weight > 0), 1), pick(g.filter((y) => y.weight < 0), 1).map(town), good)
}

/** The year since which q is our sworn ally at `year` (-1: it is not); an oath broken or renounced in that very year still stood until then. */
export function oathSince(h: History, p: number, q: number, year: number): number {
  const B = h.bonds
  let since = -1
  if (B) for (let i = 0; i < B.count; i++) if (B.kind[i] === BondKind.Alliance && ((B.a[i] === p && B.b[i] === q) || (B.a[i] === q && B.b[i] === p)) && B.startYear[i] < year && (B.endYear[i] < 0 || B.endYear[i] > year || (B.endYear[i] === year && B.end[i] === BondEnd.Betrayed))) since = Math.max(since, B.startYear[i])
  return since
}
/** " and our sworn ally since 906" of a friend of the enemy's, ", our sworn ally since 906," of a realm by its name ('' not one). */
export const allyToo = (h: History, p: number, q: number, year: number): string => { const y = oathSince(h, p, q, year); return y >= 0 ? ` and our sworn ally since ${y}` : '' }

/** Where our strongest ally is in the war of decision d ('' we have none, or nothing is recorded). */
export function allyWords(h: History, d: number, strength: (r: number) => string): string {
  const x = whyAt(h, d)?.ally, D = h.seat!.decisions
  if (!x) return ''
  const p = D.polity[d], y = D.year[d], since = oathSince(h, p, x.polity, y), who = `${cap(otherWord(h, x.polity, p))}, our sworn ally${since >= 0 ? ` since ${since}` : ''}`
  if (x.stays === AllyStays.Here) return `${who}, stands with us.`
  const why = x.stays === AllyStays.NoBorder ? 'stays out: it has no border with them' : x.stays === AllyStays.TwoWars ? 'stays out: it has two wars of its own' : x.stays === AllyStays.Bound ? 'stays out: it is bound to them too' : x.stays === AllyStays.Ours ? 'stays out: an oath is for defence, and we began this war' : 'has not come'
  return `${who}, ${strength(x.strength)}, ${why}.`
}
