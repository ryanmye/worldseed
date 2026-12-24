// network (lane sn0): the shadow network's numbers. Coin is the house's own book, in marks (about what a modest tavern clears in a
// few months): it moves no town's wealth (plans/SHADOW_SLICE.md). Every value is a design default. No act has a cap: what holds
// a network back is its exposure, its purse and its connections (the owner's rule).
import { DecisionKind, SeatOptionKey as K, VenueKind } from '../../../contract.ts'

export { NETWORK_V } from '../presets.ts'

export const NET = {
  // the founding: the merchant house's purse, and what its honest trade brings a year; hoard: the share of the purse that hiding and
  // moving it costs a year
  coin0: 80, trade: 8, hoard: 0.045,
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
  informer: 14, informerYear: 3, tie: 30, tieYear: 6, strike: 140, silence: 14, silencePer: 0.4, sell: 20, levy: 45,
  // every official more in one realm costs more (those who take it know of the others): tie x (1 + tieMore n); each yearly tieYear x (1 + yearMore n)
  tieMore: 0.4, yearMore: 0.1,
  // exposure a year: the houses' drip, and the officials' (tieDrip x n (n + 1) / 2: a pattern is easier to see than a man), x hunterMul under a
  // ruler who hunts us, x spyMul with the spymaster ours, x lowMul while lying low; it keeps expKeep a year (lowKeep while lying low,
  // huntKeep while a hunt is on: people who look, remember); a hunt feeds itself: huntFeed x its stage a year
  tieDrip: 0.4, talkMul: 1.5, hunterMul: 1.4, spyMul: 0.7, lowMul: 0.35, expKeep: 0.9, lowKeep: 0.86, huntKeep: 0.915, huntFeed: 0.4, lowYears: 6, lowTake: 0.6,
  // exposure of acts
  xOpen: 2, xInformer: 2, xTie: 4, xRefused: 9, xRefusedMore: 2, xPlace: 3, xStrike: 14, xTraced: 55, xSell: 6, xBetray: 18, xUnpaid: 8, xDropped: 4,
  xPull: [10, 5, 3, 8, 6] as readonly number[],
  // silence: silenceOff points at once, of which silenceBack comes back over the next years (backShare of what is left a year); each time
  // lately makes the next dearer by silenceMore of the price (a time is forgotten in about ten years: bribeKeep); the crown that knows asks silenceKnown times
  silenceOff: 30, silenceBack: 0.6, backShare: 0.35, silenceMore: 0.7, bribeKeep: 0.9, silenceKnown: 3,
  // the hunt (NetStage): from steps[k] exposure it moves to stage k + 1, one step a year at most, and falls back a step when exposure has been
  // stepDown under that for two years. At Known it does not fall back by itself: the crackdown comes the year after unless the player answers
  steps: [38, 56, 74, 100] as readonly number[], stepDown: 12,
  // a watched house is raided with watchRaid a year (x judgeMul with the judge ours, x wrathMul under a wrathful ruler) and takes watchTake of its trade
  watchRaid: [0, 0, 0.16, 0.24, 0.24] as readonly number[], judgeMul: 0.5, wrathMul: 1.5, watchTake: 0.6, emptyYears: 5, emptyCost: 14, emptyOff: 12,
  raidCoin: 0.15, raidKeep: 0.9, crackCoin: 0.4, crackLeft: 30, asked: 38, known: 100,
  // someone of ours is taken at stage Missing, at most every takenEvery years; saving them, their family, what they say when nobody answers
  takenEvery: 6, saveCost: 50, saveOdds: 0.65, saveJudge: 0.2, xSaveFail: 12, familyCost: 18, xTalk: 26, xCut: -8,
  // giving the crown a master: masterCost for the papers that prove it, exposure falls to masterLeft, the hunt to Watched; leaving the realm: exposure falls to fledLeft
  masterLeft: 58, masterCost: 30, fledLeft: 30,
  // officials consent with tieOdds (tieBlind without an informer) and by who they are (people.ts); our own for an empty chair: placeOdds, at placeMul of the price;
  // an official is lost with tieGone a year and tieSweep at a new reign (hunterSweep when the new ruler hunts us), less when they are more ours
  tieOdds: 0.74, tieBlind: 0.46, tieHunter: 0.18, tieGone: 0.008, tieSweep: 0.09, hunterSweep: 0.2, placeOdds: 0.82, placeMul: 0.6, cutMemory: 20, cutOdds: 0.07,
  // an approach: approachYears pass between choosing someone and asking them; asked, they are offered a purse, or what they want (dearer, likelier, and they are
  // more ours for it), or their weakness is leaned on (cheap, but they are colder, and a refusal is louder); one who refused is shut to us for doorYears, and the list comes back to the table after nextYears (nextRefused after a refusal)
  approachYears: 2, nextYears: 1, nextRefused: 3, doorYears: 15, wantMul: 1.5, wantOdds: 0.12, wantLoyal: 0.15, leanMul: 0.6, leanDebts: 0.45, leanLoyal: -0.2, xLean: 6,
  // a court in turmoil, or a word used: officials cost cheapMul for cheapYears
  cheapMul: 0.6, cheapYears: 3,
  // a ruler hunts us: able (hunterAble) where we are noticed (hunterSeen), or a hunt was on at the accession, or we struck at the throne and it is known
  hunterAble: 1.12, hunterSeen: 20, avenge: 40,
  // removing a ruler: the chance it is done, by what we hold there, less for each attempt in guardYears; the chance it is traced (more when it fails)
  hit0: 0.46, hitTie: 0.03, hitSeen: 0.2, hitGuard: 0.1, hitGrudge: 0.08, guardYears: 30, hitMin: 0.08, hitMax: 0.85, hitMarshal: 0.12,
  trace0: 0.28, traceSeen: 0.3, traceTie: 0.04, traceMiss: 0.2, traceMin: 0.08, traceMax: 0.9,
  // people: how often one of ours wants more, or is afraid while a hunt is on; what they do when nobody answers within answerYears
  wants: 0.022, afraid: 0.05, restYears: 14, answerYears: 2, runs: 0.4, payMore: 9, calmCost: 7, awayYears: 3, loyalty: [0.5, 0.55, 0.6, 0.75, 0.65] as readonly number[],
  // after a deed: covering our traces, standing behind the new ruler, sending for those who got away
  coverCost: 28, coverOff: 22, standCost: 40, awayOff: 8, sendCost: 20,
  // what a war we led brings: the share of the spoils when it was won
  spoils: 60,
  // four of five offices rule a realm (an empty chair may stand slipYears before the hold is lost); held ruleYears, the ending is told
  control: 4, slipYears: 3, ruleYears: 12,
  // what an office brings: the treasurer a skim a year; the chancellor's word keeps our officials (their loss x chancellorMul)
  skim: 8, chancellorMul: 0.6,
  // exile: the road home opens when the ruler who shut us out is gone (at least roadMin years), or after roadMax
  roadMin: 4, roadMax: 18,
  // cadence: the back room every planEvery years without another card; the other cards' own gaps
  planEvery: 3, huntEvery: 6, nudgeEvery: 5, wordEvery: 9, ledgerEvery: 6, runway: 4, matterYears: 3,
  // word from a court: an old ruler, a crown in need
  oldAge: 62, need: 0.6,
} as const



/** The network's cards, the most pressing first (one a year). */
export const NET_PRIORITY: readonly number[] = [
  DecisionKind.NetAftermath, DecisionKind.NetCrackdown, DecisionKind.NetTaken, DecisionKind.NetExile, DecisionKind.NetExposed, DecisionKind.NetApproach, DecisionKind.NetPick, DecisionKind.NetLedger,
  DecisionKind.NetTarget, DecisionKind.NetOffice, DecisionKind.NetInformer, DecisionKind.NetNudge, DecisionKind.NetSuccession, DecisionKind.NetVenue,
]
export const isNetKind = (kind: number): boolean => NET_PRIORITY.indexOf(kind) >= 0

/** Risk per option (0 safe .. 1 reckless): the elders' pick is the least; the cards' risk word and the cautious persona read it. */
export const NET_RISK: Record<number, number> = {
  [K.Bide]: 0.1, [K.LieLow]: 0.12, [K.BuySilence]: 0.15, [K.PayInformer]: 0.12, [K.KeepWord]: 0.1, [K.PutForward]: 0.3, [K.LetOfficeGo]: 0.2,
  [K.OpenHouse]: 0.3, [K.OpenAbroad]: 0.35, [K.PlaceInformer]: 0.25, [K.BuyOfficial]: 0.45, [K.CloseHouse]: 0.2, [K.DropInformer]: 0.3,
  [K.DropOfficial]: 0.35, [K.SellWord]: 0.4, [K.UseWord]: 0.45, [K.PullCalm]: 0.3, [K.PullPeace]: 0.35, [K.PullLevy]: 0.5, [K.PullWar]: 0.8,
  [K.RemoveRuler]: 0.95,
  [K.LookOver]: 0.28, [K.TurnTo]: 0.15, [K.EmptyRooms]: 0.13, [K.SaveThem]: 0.4, [K.CutLoose]: 0.3, [K.MindFamily]: 0.2, [K.PromiseThem]: 0.35, [K.RefuseThem]: 0.4,
  [K.SendAway]: 0.14, [K.HoldThem]: 0.6, [K.GiveMaster]: 0.2, [K.Flee]: 0.25, [K.PullHeir]: 0.4, [K.CoverTraces]: 0.15, [K.FillCourt]: 0.35, [K.StandBehind]: 0.25,
  [K.KeepAway]: 0.1, [K.TakeSpoils]: 0.4, [K.LeaveSpoils]: 0.1, [K.SendForThem]: 0.3, [K.GoHome]: 0.4, [K.MakeLife]: 0.1, [K.NoOne]: 0.1,
  [K.Approach]: 0.2, [K.OfferWant]: 0.4, [K.LeanOn]: 0.55,
}
