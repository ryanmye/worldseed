// seat: lane R2's card words. AI play-test #3 (runs/llmpt3) read the regency crisis, the flood and the ally's call in the same
// words each time they came in a reign; and the new Opening of a claim to press (seat/levers.ts) needs words that keep its risk
// in view. DOM-free; seatFormat.ts passes in the names it has already made (no import back into it).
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
export function regencyWords(v: number, us: string): string {
  return pick(v, [
    `A child sits on the throne of ${us}, and a regency rules in the child's name. The magnates jostle for the regent's ear.`,
    `The child ruler of ${us} is still too young to rule, and the regency council is split: two great lords each claim the guardianship.`,
    `In ${us} the regents quarrel over the young ruler's seal and purse, and the provinces grow restless while the court argues.`,
    `The regency of ${us} is weak: the regent's own kin hold the great offices, and the lords who were passed over say so openly.`,
  ])
}

/** A disaster struck a town of the realm (`what`: "the great flood of 812", capitalised by the caller as needed). */
export function disasterWords(v: number, what: string, at: string): string {
  const What = what ? what[0].toUpperCase() + what.slice(1) : what
  return pick(v, [
    `${What} has struck ${at}. Many are dead, the fields and stores are ruined, and the survivors look to the crown.`,
    `${at} is counting its dead after ${what}. Granaries are spoiled and the roads are cut; the elders send to the court for help.`,
    `Word comes from ${at}: ${what} has left many homeless and the harvest lost. The court is asked what the crown will do.`,
    `Again the realm is struck: ${what} at ${at}. The tax-gatherers report empty barns, and the priests call it a judgement.`,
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
