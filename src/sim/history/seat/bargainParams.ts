// seat: lane Y3, the numbers of the ordinary cards from link version 6 (choices6.ts), apart so that the orders' hooks and the cards' words read them
// without the systems behind the rules.
import { RIVAL_V } from '../presets.ts'

/** The first link version with these rules. */
export const CHOICES_V = RIVAL_V

export const BARGAIN = {
  // prices, in years of the crown's ordinary revenue: the lords' oath to a named heir, a dowry, seed and teachers, a free town's charter
  oath: 0.25, dowry: 0.25, seed: 0.25, charter: 1,
  /** A price is asked only of a treasury that holds it this many times over. */
  spare: 1.15,
  /** A free town takes the crown's charter with chance charterBase + charterFear x the chance a march would have; refused, half the silver stays there. */
  charterBase: 0.3, charterFear: 0.35, charterLost: 0.5,
  /** Provinces let go: the quarrel with the new realm is quietened to this share, at this much deference (Authority). */
  letGo: 0.3, letGoDefer: 0.4,
  /** Disaster, nothing sent: the stricken town's unrest rises. */
  forgotten: 0.15,
  /** An alliance asked for: the chance they swear with a rival in common, or with none; less for the rivalry between us. */
  askShared: 0.8, askAlone: 0.15, askCold: 0.9, askMin: 0.05,
  /** Tribute for peace is taken each year with this chance (a plea for peace alone: ORDERS.peaceChance): it costs, so it works. */
  submit: 0.7,
  /** The masons ask once, half way: this much of a year's revenue, or this share of the treasury if more. */
  asks: 1, askCost: 1.5, askShare: 0.4,
  /** A yearly chance of a coup from which gold for the army or a beaten general's recall is worth a thought. */
  coup: 0.008,
  /** The lords of a disputed throne are worth arresting from this yearly chance of a coup. */
  stir: 0.002,
  /** A war of our own word needs no card about its cost while the treasury holds this many years of revenue. */
  chest: 3,
  /** A free town smaller than smallTown is no matter for a throne that does not count towns. A rising of less than this share of the realm's people, put down, is the governors' business, as is a hamlet of less than `hamlet` that breaks away (the news tells it); provinces rising again within riseAgain years a matter only from riseShare. */
  smallTown: 0.03, hamlet: 0.01, riseAgain: 12, riseShare: 0.04,
  /** A free town left in peace comes back to the table after this many years. */
  townAgain: 40,
  /** A full treasury is put to a throne with another ambition than a great work once in this many years; a disaster away from the capital when it kills this share of the realm's people. */
  chestAgain: 80, calamity: 0.015,
  /** The levy is offered after a lost battle from a treasury below this. */
  poor: 1,
} as const

/** The chance a free town at power ratio r takes the crown's charter. */
export const charterChance = (march: number): number => BARGAIN.charterBase + BARGAIN.charterFear * march
