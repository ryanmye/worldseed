// seat: lane R2's card words. AI play-test #3 (runs/llmpt3) read the regency crisis, the flood and the ally's call in the same
// words each time they came in a reign; and the new Opening of a claim to press (seat/levers.ts) needs words that keep its risk
// in view. DOM-free; seatFormat.ts passes in the names it has already made (no import back into it).
import { SeatOptionKey } from '../../../contract.ts'
import type { History } from '../../../contract.ts'

/**
 * Which wording decision d gets: the number of earlier cards of its kind (and detail, when `sameInfo`) for the same realm in
 * the same reign, so the second card of a reign never reads as the first. (Before any reign is known: since the seat was taken.)
 */
export function variantOf(h: History, d: number, sameInfo = false): number {
  const D = h.seat!.decisions
  const y = D.year[d], p = D.polity[d], k = D.kind[d], info = D.info?.[d] ?? -1
  let since = -Infinity
  for (const r of h.rulers ?? []) if (r.polity === p && r.acceded <= y && (r.ended < 0 || r.ended >= y) && r.acceded > since) since = r.acceded
  let n = 0
  for (let e = 0; e < d; e++) if (D.kind[e] === k && D.polity[e] === p && D.year[e] >= since && (!sameInfo || (D.info?.[e] ?? -1) === info)) n++
  return n
}

/** The masons' ask decision d is (1 the first; Patronage info >= 16): the asks at its town since the work was commissioned there. */
export function masonsAskNo(h: History, d: number): number {
  const D = h.seat!.decisions
  let n = 1
  for (let e = d - 1; e >= 0; e--) {
    if (D.kind[e] !== D.kind[d] || D.subject[e] !== D.subject[d] || D.polity[e] !== D.polity[d]) continue
    if ((D.info?.[e] ?? -1) >= 16) n++
    else break
  }
  return n
}

const pick = (v: number, xs: readonly string[]): string => xs[v % xs.length]

/** A regency: a child on the throne (Crisis, EventType.Regency). */
export function regencyWords(v: number, us: string, child = ''): string {
  return pick(v, [
    `${child || 'A child'} sits on the throne of ${us}, and a regency rules in the child’s name. The magnates jostle for the regent’s ear.`,
    `${child ? `${child} is` : `The child ruler of ${us} is still`} too young to rule${child ? ` ${us}` : ''}, and the regency council is split: two great lords each claim the guardianship.`,
    `${child ? `${child} reigns in ${us}, and the regents quarrel over the child’s` : `In ${us} the regents quarrel over the young ruler’s`} seal and purse; the provinces grow restless while the court argues.`,
    `The regency of ${us}${child ? ` for ${child}` : ''} is weak: the regent’s own kin hold the great offices, and the lords who were passed over say so openly.`,
  ])
}

/** lane W4: the cards before d of its kind for the same realm that `ok` accepts, oldest first (the whole seat, not only the reign: the "A full treasury" text came word for word 8 times). */
export function cardsBefore(h: History, d: number, ok: (e: number) => boolean = () => true): number[] {
  const D = h.seat!.decisions
  const out: number[] = []
  for (let e = 0; e < d; e++) if (D.kind[e] === D.kind[d] && D.polity[e] === D.polity[d] && ok(e)) out.push(e)
  return out
}
/** The option key taken at decision d (-1: none). */
const keyOf = (h: History, d: number): number => { const D = h.seat!.decisions; return D.chosen[d] >= 0 ? D.optKey[D.optStart[d] + D.chosen[d]] : -1 }
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const yearsAgo = (n: number) => (n <= 1 ? 'Only last year' : n <= 4 ? `Only ${n} years ago` : `${n} years ago`)

/** The dead of a disaster in a sentence (`dead` people killed outright; NaN unknown). */
function tollWords(dead: number): string {
  if (!Number.isFinite(dead)) return 'Many are dead'
  if (dead < 10) return 'Few died outright'
  const x = dead >= 1000 ? Math.round(dead / 100) * 100 : dead >= 100 ? Math.round(dead / 10) * 10 : Math.round(dead)
  return `Some ${x.toLocaleString('en-US')} are dead`
}

/** What the crown did when disaster last came to the realm, before decision d ('' the first time). */
export function disasterMemory(h: History, d: number): string {
  const e = cardsBefore(h, d).pop()
  if (e === undefined) return ''
  const D = h.seat!.decisions, k = keyOf(h, e), n = D.year[d] - D.year[e]
  const did = k === SeatOptionKey.SendRelief ? 'the crown sent grain and silver to the stricken, and the survivors hope for as much now'
    : k === SeatOptionKey.Levy ? 'the crown took its taxes from the ruins, and it is not forgotten'
    : k === SeatOptionKey.MoveCourt ? 'the court left a stricken capital behind it'
    : k === SeatOptionKey.Endure ? 'the crown sent nothing, and it is not forgotten' : ''
  return n > 0 && did ? ` ${yearsAgo(n)}, in ${D.year[e]}, ${did}.` : ''
}

/** A disaster struck a town of the realm (`what`: "the great flood of 812", capitalised by the caller as needed); lane W4: `dead` its toll, `memory` disasterMemory. */
export function disasterWords(v: number, what: string, at: string, dead = NaN, memory = ''): string {
  const What = cap(what), toll = tollWords(dead)
  return pick(v, [
    `${What} has struck ${at}. ${toll}, the fields and stores are ruined, and the survivors look to the crown.`,
    `${cap(at)} is counting its losses after ${what}. ${toll}; the granaries are spoiled and the roads are cut, and the elders send to the court for help.`,
    `Word comes from ${at}: ${what} has left many homeless and the harvest lost. ${toll}. The court is asked what the crown will do.`,
    `The realm is struck: ${what} at ${at}. ${toll}, the tax-gatherers report empty barns, and the priests call it a judgement.`,
  ]) + memory
}

/**
 * lane W4: the "A full treasury" card. The first says how things stand; each later one says what came of the last time (its year,
 * the choice, the ruler since), so no two read alike. `ruler`: the ruler's title at d ('' unknown), `reigned` the years reigned.
 */
export function patronageWords(h: History, d: number, o: { us: string; at: string; work: string; years: string; cost: string; victory: boolean; ruler: string; reigned: number; faith: string }): string {
  const D = h.seat!.decisions
  const before = cardsBefore(h, d, (e) => (D.info?.[e] ?? -1) < 16)
  const v = before.length, e = before[v - 1]
  const lead = o.victory ? `${o.us} has won its war, and the treasury is full.` : pick(v, [
    `The treasury of ${o.us} is full, and the realm is at peace.`,
    `Peace holds, and coin lies idle in the vaults of ${o.us}.`,
    `The stewards of ${o.us} report more silver than the crown can spend, and no war to spend it on.`,
    `The tax-carts still come in and no enemy stands at the border: the treasury of ${o.us} is full.`,
  ])
  let memory = ''
  if (e !== undefined) {
    const y = D.year[e], k = keyOf(h, e), newRuler = o.ruler && o.reigned < D.year[d] - y
    if (k === SeatOptionKey.Commission) memory = ` The crown last called for masons in ${y}.`
    else if (k === SeatOptionKey.Retrench) memory = newRuler ? (v % 2 ? ` In ${y} the crown kept its coin; ${o.ruler} may think otherwise.` : ` The crown sent the masons away in ${y}, before the time of ${o.ruler}.`) : (v % 2 ? ` In ${y} the crown kept its coin, and the masons have not forgotten.` : ` The masons, sent away in ${y}, have come back to ask again.`)
  }
  const work = `${o.work}${o.faith}`
  return `${lead}${memory} ${pick(v, [
    `The masons of ${o.at} could raise ${work}, if the crown pays: ${o.years} years of work, ${o.cost}.`,
    `${cap(work)} could stand at ${o.at} after ${o.years} years of work, at a price: ${o.cost}.`,
    `The master mason of ${o.at} has drawn plans for ${work}: ${o.years} years of work, at a cost of ${o.cost}.`,
  ])}`
}

/** lane W4: a marriage between our house and `them`'s. */
export function matchWords(v: number, them: string, us: string): string {
  return pick(v, [
    `The house ruling ${them} has a child to marry, and so has ours. A match would bind the two courts.`,
    `A portrait has come from the court of ${them}, with a letter: they have a child of an age with ours, and would hear an offer.`,
    `At a feast the envoys of ${them} let it be known that their ruler seeks a match, and ${us} has a child unwed. It would bind the two courts.`,
  ])
}

/** lane W4: the crown has defaulted; `last` the year of the default card before (-1 none). */
export function defaultWords(v: number, us: string, last: number): string {
  return pick(v, [
    `The crown of ${us} has stopped paying its lenders. The houses that lent to it are ruined or angry, and no one will lend again soon.`,
    `The crown of ${us} cannot meet its debts. Its notes are worth nothing in the markets, and the lenders who trusted it are shutting their doors.`,
    `The crown of ${us} has turned its creditors away unpaid. No lender will open a ledger to the crown for years.`,
  ]) + (last >= 0 ? ` It last broke its word in ${last}.` : '')
}

/** lane W4: a town of the realm rose and was put down. */
export function risingWords(v: number, town: string): string {
  const Town = cap(town)
  return pick(v, [
    `${Town} rose against the crown and was put down. Its people are sullen; it may rise again.`,
    `The rising at ${town} is broken. The town pays its taxes again, and says nothing.`,
    `${Town} threw out the crown’s men and barred its gates, and the soldiers took it back. The anger is still there.`,
  ])
}

/** An ally at war calls on the realm (`enemy`: '' when unknown). */
export function allyCallWords(v: number, ally: string, us: string, enemy: string): string {
  const Ally = ally ? ally[0].toUpperCase() + ally.slice(1) : ally
  const Enemy = enemy ? enemy[0].toUpperCase() + enemy.slice(1) : enemy
  const vs = enemy ? ` with ${enemy}` : ''
  return pick(v, [
    `Our ally ${ally} is at war${vs}, and the treaty binds us to it. Its envoys ask whether ${us} will march.`,
    enemy ? `${Enemy} has attacked ${ally}, our ally. Its envoys are at court, reminding ${us} of the oath it swore.` : `${Ally}, our ally, has been attacked. Its envoys are at court, reminding ${us} of the oath it swore.`,
    `${Ally} is at war${vs} and calls on its allies. Our captains are ready to march; the treasury is less eager.`,
  ])
}

/**
 * An Opening of a claim to press (seat/levers.ts): the neighbour is far smaller but holds its border; `adv` is our strength
 * at the border over theirs (1 even), so the risk is said in words, not hidden.
 */
export function claimWords(name: string, us: string, adv: number): string {
  const Name = name ? name[0].toUpperCase() + name.slice(1) : name
  const held = adv >= 0.9
    ? 'its border is held about as strongly as ours is near it: a war could be won, but not quickly'
    : adv >= 0.65
      ? 'it holds its border in strength, and its levies there outnumber ours: a war would be slow and costly, and could be lost'
      : 'its border is held in strength, and our levies there are outnumbered about two to one: a war would be long and bloody, and might be lost'
  return `${Name} has far fewer people than ${us}, but ${held}. The war party says the claim will never be cheaper to press.`
}
