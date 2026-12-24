// seat: lane Z2, the numbers of what binds a crown (link version 7; seat/bind.ts), apart so that the systems' hooks and the cards' words read
// them without the systems behind the rules. Design defaults, tuned on the bots (runs/z2). Prices are in years of the crown's ordinary
// revenue, Authority in points of 100.

import { DecisionKind, OrderKind } from '../../../contract.ts'

/** The first link version with these rules. */
export const BIND_V = 7

export const BIND = {
  // ---- the chest ----
  /** Each year the court eats this share of what the chest holds above `eatFrom` years; a war of the seat's costs this many times the usual. */
  eat: 0.1, eatFrom: 2, war: 1.35,
  /** Quieting the lords: the price, more for each payment within `memory` years, more for a chest above `rich` years (they can count), and more to a crown they do not fear; at least, at most. */
  price: 0.5, again: 0.5, memory: 30, rich: 2.5, count: 0.12, weak: 0.5, priceMax: 3.5,
  /** What is left of the danger of a coup while the gold is remembered: the first payment, each further one within memory, at most. */
  cover: 0.35, coverAgain: 0.17, coverMax: 0.85,
  /** A chest above `hoard` years is worth a throne: the danger of a coup rises by this much a year of it; a rival's price too. */
  hoard: 4, hoardCoup: 0.15, hoardRival: 0.15,
  /** The full chest is put to the throne from this many years on, once in fullEvery years. */
  full: 4.5, fullEvery: 55,
  open: 2, openGain: 14, openCover: 0.6, openYears: 15,
  arm: 1.5, armMass: 1.2, armYears: 12,
  /** The empty chest: below this with a war on or soldiers unpaid (else it fills again and is no question), once in emptyEvery years. */
  empty: 0.25, emptyEvery: 25,
  /** A loan: what it brings, what is owed, in how many years. The customs given instead: this share of the revenue for so many years. Refused: no loan for loanAgain years. */
  loan: 2, owed: 2.75, loanYears: 10, customs: 0.15, customsYears: 20, loanAgain: 25,
  /** lane v8a (link version 8): what the treasury may come to owe in a war, in years of revenue, without an order to borrow (finance/system.ts; in peace arrears are covered as ever). */
  unasked: 1,
  // ---- Authority ----
  /** A decision of the ruler's own restores this share of what is missing (link version 6: a tenth). */
  taken: 0.97,
  /** And a year without unpaid soldiers this much more beside deferKeep. */
  year: 0.985,
  /** What a new ruler loses of it: by right, sworn to by the lords, a child, disputed, a usurper. */
  heir: 12, sworn: 5, child: 22, disputed: 18, usurper: 28,
  warWon: 9, warLost: 10, fault: 15, capital: 15, bowed: 12, unpaid: 2, work: 10,
  /** Paying the lords again within memory; waiting a quarrel out; ordering them home (obeyed, or not); heavy taxes; a purge; an heir against the law; a march beaten; an order not carried out. */
  paid: 4, waited: 7, faced: 6, defied: 12, tax: 5, purge: 7, law: 8, beaten: 6, left: 3, gift: 3, rights: 12, refused: 15,
  /** Orders the lords carry out (war, a march, walls, taxes) are carried out whatever happens from `firm` on; at none, with chance obeyMin. */
  firm: 70, obeyMin: 0.4,
  /** The lords go home when told to: faceBase + faceAuth x Authority, less while a war is on or the army unpaid. */
  faceBase: 0.1, faceAuth: 0.75, faceWar: 0.1, faceUnpaid: 0.2, faceCover: 0.6, faceYears: 10,
  /** Below `keepFrom` the lords keep back a share of the taxes, up to keepMost at none. */
  keepFrom: 55, keepMost: 0.25,
  /** The danger of a coup: times 1 + coup x what is missing of Authority (link version 6: 1 +), and highCoup from `high` on. */
  coup: 2.5, high: 85, highCoup: 0.7,
  /** An heir against the law: the disputed succession likelier by overLow at no Authority, overHigh at full. */
  overLow: 1.9, overHigh: 1.15,
  /** The lords' oath to an heir costs this share of what quieting them does. */
  oath: 0.5,
  /** What is said of an heir from age `known` on; it moves the ability to rule by this much at most. */
  known: 12, promise: 0.24, slow: -0.35, able: 0.35,
  // ---- the lords' league ----
  /** The chance a year that one is sworn: below leagueFrom, more with an unpaid army, a quarrel, a default lately, a poor ruler; not again within leagueRest years of the last. */
  leagueFrom: 60, league: 0.06, leagueUnpaid: 0.04, leagueCrisis: 0.02, leagueDefault: 0.015, leagueRest: 15, leagueTowns: 3,
  /** The chance a year, from the second on, that they come for the throne; how often they are held at the gate; and that they simply go home once Authority is back at leagueEnd. */
  come: 0.06, comeWeak: 0.14, comeUnpaid: 0.1, comeWar: 0.03, defiedCome: 0.08, held: 0.25, heldAuth: 0.45, leagueEnd: 65, fade: 0.3,
  /** Its card comes again while it stands. The lords paid to leave it: the price times, and the chance; their charter: the chance that enough of them sign, this share of the revenue for good (rightsYears), and at most so many. */
  leagueAgain: 5, leaguePay: 1.5, leaguePaid: 0.75, rightsSign: 0.7, rightsShare: 0.07, rightsYears: 100,
  /** A free town's council signs more readily with a crown that is obeyed; its charter's price. */
  charterAuth: 0.2, charter: 0.75,
} as const

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const quarter = (x: number): number => Math.round(x * 4) / 4
/** The chance an order the lords must carry out is carried out, at Authority `a` (0..100). */
export const obeyOf = (a: number): number => clamp(BIND.obeyMin + ((1 - BIND.obeyMin) * a) / BIND.firm, 0, 1)
/** The share of the taxes the lords keep back at Authority `a`. */
export const keptOf = (a: number): number => (a >= BIND.keepFrom ? 0 : (BIND.keepMost * (BIND.keepFrom - a)) / BIND.keepFrom)
/** The chance the lords go home when told to. */
export const faceOf = (a: number, war: boolean, unpaid: boolean): number => clamp(BIND.faceBase + (BIND.faceAuth * a) / 100 - (war ? BIND.faceWar : 0) - (unpaid ? BIND.faceUnpaid : 0), 0.05, 0.9)
/** What quieting the lords costs, a crown with `chest` years of revenue at Authority `a` that has paid them `n` times in living memory. */
export const priceOfLords = (chest: number, a: number, n: number): number => clamp(quarter((BIND.price + BIND.count * Math.max(0, chest - BIND.rich)) * (1 + BIND.again * n) * (1 + (BIND.weak * (100 - a)) / 100)), BIND.price, BIND.priceMax)
/** What it costs to buy them out of a league. */
export const leaguePriceOf = (price: number): number => quarter(price * BIND.leaguePay)
/** What the gold leaves of the danger of a coup when they have been paid `n` times before. */
export const coverOf = (n: number): number => Math.min(BIND.coverMax, BIND.cover + BIND.coverAgain * n)
/** How much likelier a disputed succession is for an heir named against the law. */
export const overLawOf = (a: number): number => BIND.overLow + ((BIND.overHigh - BIND.overLow) * a) / 100
/** The factor of Authority on the danger of a coup. */
export const coupOf = (a: number): number => (a >= BIND.high ? BIND.highCoup : 1 + (BIND.coup * (100 - a)) / 100)
/** The factor of a hoard on it. */
export const hoardOf = (chest: number): number => 1 + BIND.hoardCoup * Math.max(0, chest - BIND.hoard)
/** The price of the lords' oath to an heir. */
export const oathOf = (price: number): number => Math.max(0.25, quarter(BIND.oath * price))
const LORDS_CARRY: readonly number[] = [OrderKind.War, OrderKind.March, OrderKind.Levy, OrderKind.Fortify, OrderKind.Reprisal]
/** The orders of a card that the lords must carry out. */
export const lordsCarry = (kind: number): boolean => LORDS_CARRY.includes(kind)
/** The cards whose gold goes to the lords (or to towns that have learned from them); relief is grain, a story's and a rival's price is their own. */
export const paysLords = (kind: number): boolean => kind === DecisionKind.Crisis || kind === DecisionKind.General || kind === DecisionKind.Houses || kind === DecisionKind.Revolt || kind === DecisionKind.Default || kind === DecisionKind.Reckoning
