// seat: lane Z1, the tunables of the war steered (seat/steer.ts), in a file of their own: the card's words read them too. Design defaults.
import { expD, logD } from '../../detMath.ts'

export const STEER = {
  /** Years into a war before its first card, years between two cards of one war (hard: for a grave turn), and after which one comes whatever happened. */
  first: 2, gap: 4, gapHard: 2, long: 8,
  /** A turn's weight that is worth a card, and that is grave. */
  floor: 2.5, grave: 5.5,
  /** lane v8a: a turn at least this heavy is what the first card of a war over a year old is about (else: a year on, as it stands). */
  turn: 2.2,
  /** lane v8a: fields lost running at one place, since the last card, that are a grave turn; a civil war that takes this share of the realm's people is asked about at once; the treasury (years of revenue) from which a loan is offered. */
  again: 3, civil: 0.2, borrow: 0.5,
  /** The danger to the next town (the risk the card calls grave) at which a court left the war gives a town up for a likely peace. */
  courtYields: 0.6,
  /** Years with no battle and no town changing hands: a lull. The exhaustion called worn. The treasury (years of revenue) called empty. */
  lull: 3, worn: 0.65, empty: 0.12,
  /** Terms: how the war stands (sway > 0: they are ahead): the odds of the next strikes, the wear, the towns; and from where on what is asked. */
  swayOdds: 0.55, swayWorn: 0.9, swayTown: 0.3, bow: 1.7, cede: 0.85, pay: 0.3, theyPay: -0.45, theyCede: -1,
  /** The chance they sign: a base, more the more worn they are and the longer it has lasted, less in the years they gain, more when a captive comes home with it. */
  sign: 0.35, signWorn: 0.45, signLong: 0.25, longYears: 6, signGain: 0.2, signHome: 0.15, signMin: 0.1, signMax: 0.9,
  /** No side asks for a town of more than this share of the other's people if it can have another. */
  askShare: 0.2,
  /** The line: the defence of the towns behind it, the share of a war-year's wear, its years, the chance a year that the enemy goes home; what may be given up (share of the people) and from what danger on. */
  // (1.6, 0.2 and two towns at first: in the same four wars as pressing on it cost twice the towns, runs/z1/line.log)
  line: 2.4, lineWear: 0.5, lineYears: 8, quit: 0.3, beyondShare: 0.2, beyondFrom: 0.38,
  /** Hired men: years of revenue, how many years they stay, how much stronger we are. */
  hire: 1, hireYears: 3, hired: 1.4,
  /** A captive: years of our revenue. */
  ransom: 0.5,
  /** Temperament in what a captain believes (on the logit of the plain reckoning): bold, cautious, beloved. */
  bold: 0.4, cautious: -0.4, beloved: 0.2,
  /** Share of a town's people that must stand behind a captain thrown out for his men to be angry. */
  stir: 0.12,
} as const

/**
 * lane Z1b: what a captain of the seat's does to a war, by temperament (contract.ts CommanderTrait): the strength of our strikes, of our defence, and
 * the wear of a year of war. AI play-test #7: "two captains, and Press on, give the same next card"; the battles' own terms (battles/params.ts: two
 * points of nerve, a rout a little worse) could not be told from nothing. Each gives and takes, so that wars are other wars, not safer ones: the
 * bold wins and loses towns, the cautious keeps what there is, the cunning opens walls and is weak in the open.
 */
export const CAPTAIN: readonly { strike: number; hold: number; walls: number; wear: number }[] = [
  { strike: 1, hold: 1, walls: 1, wear: 1 }, // Steady
  { strike: 1.35, hold: 0.8, walls: 1, wear: 1.25 }, // Bold
  { strike: 0.75, hold: 1.35, walls: 1, wear: 0.75 }, // Cautious
  { strike: 0.9, hold: 0.95, walls: 1.6, wear: 1 }, // Cunning (`walls`: beside `strike`, against a walled town or a capital)
  { strike: 1.1, hold: 1.1, walls: 1, wear: 1 }, // Beloved (and to be rid of him costs: STEER.stir)
]

/**
 * lane Z1b: the chance that a town falls within the year (the one they come for, the one we strike), from the odds of the strike itself: there may be peace first, or they strike
 * elsewhere, or the day goes against the numbers. Fitted on 212 towns of ours and 243 of theirs (runs/z1b/tools/fit3.py).
 */
export const told = (x: number): number => { const y = x < 0.02 ? 0.02 : x > 0.98 ? 0.98 : x; return 1 / (1 + expD(0.42 - 0.93 * logD(y / (1 - y)))) }

