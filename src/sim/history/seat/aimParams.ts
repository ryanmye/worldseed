// seat: lane v11, the numbers of what moves an ambition and of a war's end (link version 11; seat/aims.ts, seat/peace.ts), apart so that the cards' words read them
// without the systems behind the rules. Design defaults, tuned on the bots (runs/v11). Prices are in years of the crown's ordinary revenue.
export const AIM = {
  /** The card comes when the count has stood still this long, and so many years after the last (`Late`: when the quiet has lasted; `shrug`: more for each that was left alone). */
  still: 8, again: 10, againLate: 7, shrug: 5,
  /** The ambition may be given up when nothing moves it, or when nothing has for a generation; what that costs in Authority. */
  dropFrom: 16, dropLate: 40, drop: 8,
  /** A town worth asking for (people); a realm that has fewer towns than `leave` is not asked; what stays in the chest after a town is bought. */
  town: 80, leave: 3, leave1: 0.25,
  /** Told to give up a town: the chance against no army, less by the army beside ours, with a protector, for more than `much` of its people; at most; offered from. Refused: anger, and Authority; given: what is left of it. */
  ask: 0.75, askArmy: 0.65, askFriend: 0.7, much: 0.3, askMuch: 0.5, askMax: 0.6, askFrom: 0.15, askAnger: 0.35, askLoss: 5, askSore: 0.15,
  /** Silver for a town: the price, more by its share of our people, at most; the chance, more from an empty chest or a crown in debt, less with bad blood. Refused, the envoys' gifts are gone. */
  price: 1, priceTown: 6, priceMax: 3, sell: 0.25, sellShort: 0.25, sellOwes: 0.15, sellCold: 0.35, sellMax: 0.7, sellFrom: 0.15, envoys: 0.25,
  /** The fair: its price, its years, and our towns' trade while it lasts. */
  fairCost: 1.5, fairYears: 20, fairTrade: 1.35,
  /** The tolls lowered: the share of the revenue the crown gives up, for so many years; what is left of the towns' anger. */
  tolls: 0.25, tollYears: 15, tollCalm: 0.7,
  // ---- a war's end ----
  /** At the table the chance to be given a town is so much more for who came out the better (less for who came out the worse), at most. */
  table: 0.25, tableMax: 0.8,
  /** The beaten pay: this share of what their chest holds, at most so many years of our revenue; the chance they pay; the anger. */
  silver: 0.5, silverMax: 1.5, silverOdds: 0.8, silverAnger: 0.3,
  /** A friendly peace: what is left of the bad blood; the truce is so many years longer; the lords who wanted more (Authority). */
  mend: 0.3, mendYears: 10, mendLoss: 3,
  /** The widows: the price, Authority, and what is left of the towns' anger. */
  widows: 0.5, widowsGain: 5, widowsCalm: 0.8,
  /** A match is worth the asking from this chance on. */
  matchFrom: 0.15,
} as const
