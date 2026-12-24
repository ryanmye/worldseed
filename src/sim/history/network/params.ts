// network (lane sn0): the shadow network's numbers. Coin is the house's own book, in marks (about what a modest tavern clears in a
// few months): it moves no town's wealth (plans/SHADOW_SLICE.md). Every value is a design default. No act has a cap: what holds
// a network back is its exposure, its purse and its connections (the owner's rule).
import { DecisionKind, NetOffice, SeatOptionKey as K, VenueKind } from '../../../contract.ts'

export { NETWORK_V } from '../presets.ts'

export const NET = {
  // the founding: the merchant house's purse, and what its honest trade brings a year; hoard: the share of the purse that hiding and
  // moving it costs a year
  coin0: 80, trade: 8, hoard: 0.03,
  // takings of a house: rate[kind] x size, size = k / (1 + k / sizeHalf) with k the town's hundreds of people (+ court in a capital: its petitioners), x its wealth a
  // head over the world's (richMin..richMax), x capitalMul in a capital (music and gaming houses)
  rate: { [VenueKind.Tavern]: 0.42, [VenueKind.GamingHouse]: 0.62, [VenueKind.WineHouse]: 0.46, [VenueKind.MusicHouse]: 0.58 } as Record<number, number>,
  sizeHalf: 30, court: 5, richMin: 0.7, richMax: 1.6, capitalMul: 1.25,
  // what a house needs of its town (hundreds of people), costs to open and to keep, and draws in exposure a year
  needs: { [VenueKind.Tavern]: 0.8, [VenueKind.GamingHouse]: 4, [VenueKind.WineHouse]: 2, [VenueKind.MusicHouse]: 6 } as Record<number, number>,
  open: { [VenueKind.Tavern]: 18, [VenueKind.GamingHouse]: 40, [VenueKind.WineHouse]: 26, [VenueKind.MusicHouse]: 50 } as Record<number, number>,
  keep: { [VenueKind.Tavern]: 1.5, [VenueKind.GamingHouse]: 3, [VenueKind.WineHouse]: 2, [VenueKind.MusicHouse]: 4 } as Record<number, number>,
  drip: { [VenueKind.Tavern]: 0.5, [VenueKind.GamingHouse]: 1.5, [VenueKind.WineHouse]: 0.5, [VenueKind.MusicHouse]: 1 } as Record<number, number>,
  // a house abroad costs more to open; a town is worth less the farther it is (cells); running houses in n realms costs n (n + 1) a year
  abroadMul: 1.4, farCells: 25,
  // prices by the realm's size (chiefdom, kingdom, empire)
  tier: [0.7, 1, 1.6] as readonly number[],
  informer: 14, informerYear: 3, tie: 30, tieYear: 6.5, strike: 140, silence: 10, silencePer: 0.55, sell: 20, levy: 45,
  // exposure a year: the houses' drip and tieDrip an official, x hunterMul under a ruler who hunts us, x spyMul with the spymaster
  // ours, x lowMul while lying low; it keeps expKeep a year (lowKeep while lying low)
  tieDrip: 0.7, hunterMul: 1.5, spyMul: 0.65, lowMul: 0.4, expKeep: 0.9, lowKeep: 0.84, lowYears: 8, lowTake: 0.7,
  // exposure of acts
  xOpen: 2, xInformer: 2, xTie: 4, xRefused: 10, xPlace: 3, xStrike: 15, xTraced: 60, xSell: 6, xBetray: 22, xUnpaid: 8, xDropped: 4,
  xPull: [10, 5, 3, 8] as readonly number[], silenceOff: 32,
  // questions are asked from `asked`: a raid's yearly chance is raid0 + raid1 u^2, u = (exposure - asked) / 50; x judgeMul with the judge ours;
  // at `known` the crown knows: one year to answer, then every house there is shut
  asked: 50, known: 100, raid0: 0.03, raid1: 0.22, judgeMul: 0.5, raidCoin: 0.15, raidKeep: 0.6, crackCoin: 0.4, crackLeft: 35,
  // an official consents with tieOdds (tieBlind without an informer), less under a hunter; an official is lost with tieGone a year and
  // tieSweep at a new reign (hunterSweep when the new ruler hunts us); our man for an empty chair: placeOdds, at placeMul of the price
  tieOdds: 0.88, tieBlind: 0.6, tieHunter: 0.2, tieGone: 0.02, tieSweep: 0.08, hunterSweep: 0.22, placeOdds: 0.8, placeMul: 0.5,
  // a court in turmoil, or a word used: officials cost cheapMul for cheapYears
  cheapMul: 0.6, cheapYears: 2,
  // a ruler hunts us: able (hunterAble) where we are noticed (hunterSeen), or questions were being asked at the accession
  hunterAble: 1.12, hunterSeen: 20,
  // removing a ruler: the chance it is done, by what we hold there; and the chance it is traced
  hit0: 0.45, hitTie: 0.05, hitSeen: 0.2, hitGuard: 0.1, guardYears: 30, hitMin: 0.08, hitMax: 0.85,
  trace0: 0.3, traceSeen: 0.35, traceTie: 0.05, traceMiss: 0.2, traceMin: 0.08, traceMax: 0.9,
  // informers waver; left unpaid, they betray us within waverYears
  waver: 0.03, waverYears: 2, betray: 0.4, payMore: 8,
  // four of five offices rule a realm (an empty chair may stand slipYears before the hold is lost); held ruleYears, the ending is told
  control: 4, slipYears: 2, ruleYears: 10,
  // what an office brings: the treasurer a skim a year; the chancellor's word keeps our officials (their loss x chancellorMul); the marshal's
  // guard looks away (+ hitMarshal to the chance a ruler is removed)
  skim: 9, chancellorMul: 0.6, hitMarshal: 0.12,
  // cadence: the back room every planEvery years without another card; the other cards' own gaps
  planEvery: 3, askEvery: 5, nudgeEvery: 6, wordEvery: 9, ledgerEvery: 6, runway: 4, matterYears: 3,
  // word from a court: an old ruler, a crown in need
  oldAge: 62, need: 0.6,
} as const

/** The offices in the order an official is looked for. */
export const OFFICE_ORDER: readonly number[] = [NetOffice.Judge, NetOffice.Spymaster, NetOffice.Treasurer, NetOffice.Chancellor, NetOffice.Marshal]

/** The network's cards, the most pressing first (one a year). */
export const NET_PRIORITY: readonly number[] = [
  DecisionKind.NetCrackdown, DecisionKind.NetExposed, DecisionKind.NetLedger, DecisionKind.NetTarget, DecisionKind.NetOffice,
  DecisionKind.NetInformer, DecisionKind.NetNudge, DecisionKind.NetSuccession, DecisionKind.NetVenue,
]
export const isNetKind = (kind: number): boolean => NET_PRIORITY.indexOf(kind) >= 0

/** Risk per option (0 safe .. 1 reckless): the elders' pick is the least; the cards' risk word and the cautious persona read it. */
export const NET_RISK: Record<number, number> = {
  [K.Bide]: 0.1, [K.LieLow]: 0.12, [K.BuySilence]: 0.15, [K.PayInformer]: 0.12, [K.KeepWord]: 0.1, [K.PutForward]: 0.3, [K.LetOfficeGo]: 0.2,
  [K.OpenHouse]: 0.3, [K.OpenAbroad]: 0.35, [K.PlaceInformer]: 0.25, [K.BuyOfficial]: 0.45, [K.CloseHouse]: 0.2, [K.DropInformer]: 0.3,
  [K.DropOfficial]: 0.35, [K.SellWord]: 0.4, [K.UseWord]: 0.45, [K.PullCalm]: 0.3, [K.PullPeace]: 0.35, [K.PullLevy]: 0.5, [K.PullWar]: 0.8,
  [K.RemoveRuler]: 0.95,
}
