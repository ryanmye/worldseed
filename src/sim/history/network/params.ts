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



/**
 * lane z3: link version 7 is version 6 with a first act of its own (network/door.ts): someone at the door, a season at court that asks several
 * officials at once, three ways that each suit other people, and coin that is hard to hide and has things to be spent on. Only Network seats differ.
 */
export const OPEN_V = 7
/** Version 7's numbers (every one a design default; measured in runs/z3). */
export const OPEN = {
  // someone comes to the door every doorEvery years (doorLater once a realm is ours; the same story again, told otherwise, after `again` years; the first one the year after the house is founded), when no other card came for doorGap years; the back room every planEvery years
  doorFirst: 0, doorEvery: 3, doorLater: 5, again: 24, doorGap: 1, planEvery: 6,
  // a season at court: how many are asked at once (one more after a great evening), the years until the next one (it comes round by itself where we have an informer, the first one seasonFirst years after they are placed; a word used brings it on, seasonWord years after the last); asked alone, someone is likelier (aloneOdds); those asked together compare notes (together: less by how many)
  atOnce: 2, seasonYears: 7, seasonFirst: 7, seasonWord: 5, aloneOdds: 0.08, together: [0, 0, 0.03, 0.18] as readonly number[], minOdds: 0.3,
  // consent: base with an informer, without one; by what they want when a purse is offered [coin, rank, safety, grudge, quiet]; by where they are weak
  base: 0.64, blind: 0.46, purseWant: [0.28, 0.02, -0.02, 0.04, -0.16] as readonly number[], purseDebts: 0.1, pursePride: -0.06,
  // what they want: with the means to give it, and without; coin is a share (cheap today, dear every year), a grudge costs little and is talked of, quiet is a small stipend
  want: [0.06, 0.24, 0.24, 0.14, 0.04] as readonly number[], wantNot: [0.06, -0.22, -0.22, 0.14, 0.04] as readonly number[],
  wantCost: [0.5, 1.4, 1.6, 0.5, 0.9] as readonly number[], wantYear: [1.9, 1, 1, 1, 0.5] as readonly number[], grudgeTalk: 5,
  // where they are weak: with a house where it shows (debts: a gaming house; talk: a wine or a music house; pride never), and without
  lean: [0.28, 0.24, -0.24, 0.04, 0.14] as readonly number[], leanNot: [-0.04, -0.02, -0.24, 0.04, 0.14] as readonly number[], leanCost: 0.5,
  // (every one of ours already in office makes the next more careful by crowd, and dearer by more; under a ruler who hunts us they are less willing by hunter)
  // a kindness owed, a paper held, good will at court; someone asked again after nothing came of it
  owes: 0.22, owesCost: 0.55, paper: 0.26, paperCost: 0.35, favour: 0.1, favourYears: 9, stage: 0.04, crowd: 0.02, hunter: 0.1, more: 0.65, none: -0.04, general: -0.05,
  // those who were leaned on are the first to be afraid, and to ask for more
  coldMood: 2,
  // coin that is hard to hide: every hoardStep marks above hoardFree (x the realm's size) add hoardDrip exposure a year, shared by the realms we have houses in
  hoardFree: 110, hoardStep: 10, hoardDrip: 0.16, hoardMax: 5,
  // a great evening; a gift to the town, under our honest name: the houses draw frontMul of the notice for frontYears
  evening: 42, xEvening: 3, name: 55, frontMul: 0.6, frontYears: 12,
  // someone who owes us, or on whom we hold a paper, keeps the office at least keepYears
  keepYears: 14,
  // someone at the door who became an enemy speaks against us (exposure a year while in office)
  foe: 1.2,
  // the door's prices and odds (x the realm's size)
  kind: 6, xBack: 8, sellMap: 45, sellMapOdds: 0.6, xSellMap: 14, letterOdds: 0.7, xLetter: 7, sellLetter: 30, heir: 25, heirOther: 10, table: 8, tableOdds: 0.55, xTable: 6, debt: 30, forgiven: 85, singer: 35,
  buyStreet: 0.75, dealStreet: 10, taxOdds: 0.55, xTax: 9, trade: 4, tradeYears: 8, xWorkers: 2, book: 14, xCrown: 5, hide: 12, xOfficer: 8, watcher: 20, xWatcher: 14, feedOdds: 0.6, xFeed: 13, shown: 0.82, called: 0.88, abroadHalf: 0.5, xFavour: 15,
  // a house short of coin (under poorUnder) that has had no card for quietYears gets a visitor of its own kind, whatever the hunt does (any house a year later); the same one again after poorAgain years
  quietYears: 3, poorUnder: 45, poorAgain: 8, loan: 38, loanYear: 4, loanYears: 11, buyer: 0.9, xCreditor: 9, creditorOdds: 0.5, parcel: 30, parcelOdds: 0.7, xParcel: 11, wedding: 24, xWedding: 2,
  // behind the throne: what the realm can be made to do follows what goes on there (calm from this unrest; a levy again after levyRest years); our masons' share of a great work
  calmFrom: 0.35, levyRest: 7, masons: 38, xAlly: 3, xBuild: 5,
  // a hidden order: nobody is paid and nobody is bought; it grows by one a season (two after a great evening), and the houses take less
  alms: 0.75,
} as const

/**
 * lane v10house: link version 10 is version 9 with a third kind of house (a great noble house of the realm: network/noble.ts) and a hidden order that lives on
 * belief, which thins as it grows. A merchant house plays as it did. Only Network seats differ.
 */
export const HOUSE_V = 10
/** The ducal house's numbers (design defaults, measured in runs/v10house). */
export const DUKE = {
  // who counts as one: the realm's towns, the people of the town its land lies about, how long ago its forefathers wore a crown
  members: 4, landPop: 150, crownYears: 200, cadetAge: 16, captainWins: 1, captainYears: 160,
  // rents (across: what is left of them while the land lies in another realm than the crown they bow to): base x the realm's size + rate x size (as a house's takings, without a court) x the town's wealth; what living like a duke costs a year (x the realm's size); its houses are run by a steward, who keeps a part
  coin0: 60, rentBase: 19, rent: 0.5, across: 0.5, household: 7, steward: 0.75,
  // everyone watches a duke: exposure a year at home, less while the heir lives at court, more with the old claim kept warm; doors of a duke are not kicked in lightly
  eyes: 1, eyesHostage: 0.35, eyesClaim: 1.3, raid: 0.5,
  // when the crown knows, a duke is judged by the peers of the realm: the chance they spare the house (more for each great office that is ours); spared, it pays a fine and is still watched
  peers: 0.3, peersOffice: 0.08, peersMax: 0.76, fine: 0.4, sparedAt: 44,
  // before they judge: the peers dined (coin x the realm's size), or half of the land given back (as often as there is land): what each adds to the chance
  dine: 45, xDine: 0.2, xLand: 0.24, landLeft: 0.5, peersBest: 0.92,
  // cousins who could marry: at the founding, one more every kinYears, at most kinMax waiting
  kin0: 1, kinYears: 7, kinMax: 4,
  // a marriage, a place in our gift, a child brought up in our hall: by what they want or where they are weak; prices, yearly costs, loyalty, exposure
  marry: [0.12, 0.28, 0.08, 0, -0.16] as readonly number[], marryPride: 0.08, marryCost: 1, marryYear: 0.35, marryLoyal: 0.25, xMarry: 3,
  place: [0.2, 0.02, 0.18, 0.02, 0.16] as readonly number[], placeCost: 0.75, placeYear: 1, placeLoyal: 0.08,
  ward: [0.08, -0.02, -0.24, 0.24, 0.02] as readonly number[], wardCost: 0.6, wardYear: 0.45, wardLoyal: -0.12,
  // every official we have makes the next wedding dearer by less than it makes a place or a ward; who is married into the house keeps the office at a new reign more often
  marryMore: 0.25, kinKeep: 0.35,
  // the peers talk: a house that gathers the great offices of the realm is counted by the others. By how many there would be before this one: how much less likely a yes is, and the exposure
  talk: [0, 0, 0.08, 0.26, 0.3] as readonly number[], xTalk: [0, 0, 5, 10, 10] as readonly number[],
  // a name at court: our own put forward; the first season, and the years between them; the claim moves those who hate the throne, and the throne
  putForward: 0.06, seasonFirst: 5, seasonYears: 6, claimGrudge: 0.14, traced: 0.06, hit: 0.06,
  // its own cards: the summons every summonsYears; prices x the realm's size
  summonsYears: 10, summonsFirst: 5, table: 2, raise: 5, raiseYears: 10, xClaim: 5,
  go: 0.84, goStage: 0.12, xGo: 18, heldYears: 3, heldShare: 0.7, xHeir: 9, heirYears: 8, ride: 40, xRide: 5, xIll: 5,
  wardIn: 9, pony: 5, wardSold: 32, match: 24, xMatch: 14, mill: 4, millYears: 10, xMill: 12, books: 0.56, xBooks: 16, xBooksBad: 11,
  // a tie comes back once: a marriage, a child brought up, an heir at court, so many years on
  // lane v11 (link version 11): the in-law's debts: paid, bought up at this share of them, or left; what holding the paper takes off their pay; a guest at our cousin's table: a present, or a whole winter of dinners, and who is seen at them
  debts: 18, debtsNote: 0.55, debtsPaid: 0.25, debtsHeld: -0.1, debtsLeft: -0.25, debtsPay: 0.5, xDebts: 4, present: 6, winter: 20, xWinter: 5,
  kinBack: 6, grownBack: 8, heirBack: 3,
  letters: 0.7, xLetters: 14, lettersCold: -0.25, godparent: 14, godLoyal: 0.3, godYears: 14, homeGain: 22, homeCold: -0.35,
  stayCold: -0.15, postLoyal: 0.25, matchGain: 34, matchCold: -0.3,
  listen: 0.65, xListen: 9, heirHome: 5, courtMatch: 38,
  // a duke whose last house is shut: asked every ruinYears; a tavern on our own land, on credit
  ruinYears: 4, credit: 3, creditYears: 8,
} as const
/** A hidden order's belief, 0..100 (link version 10). */
export const LAMP = {
  start: 66,
  // where it settles: rest, less for everyone in office who is ours, every house over one, every realm over one, and every ten marks in the chest over chestFree (x the realm's size); it moves by pace a year
  rest: 82, office: 5, house: 3, realm: 7, chest: 1.8, chestFree: 40, chestMax: 26, pace: 0.12,
  // what it costs: bread, candles and a back stair for everyone who serves (a year, x the realm's size), and a tenth of the chest to the poor every year
  serve: 2.5, poor: 0.1,
  // what an order puts in the hands of those who join (their kin, a journey, a debt paid): this much of what a purse would be
  gift: 0.65,
  // from many on people come of themselves: one more can be asked in a season; consent moves with it (a point of belief from mid); under low people talk of doubt (exposure a year a point), under out nobody can be asked, and ours stop believing (a year, each)
  many: 50, mid: 58, odds: 0.006, low: 40, talk: 0.09, out: 20, leave: 0.05, leaveUnder: 32,
  // what we do to it
  strike: -14, lean: -5, refused: -2, raid: -4, cut: -10, given: -12, saved: 7, alms: 14, evening: 5,
  // its own cards: the lamp burns low (every doubtYears at most), the full chest (over gold marks x the realm's size, every goldYears)
  doubtYears: 6, bread: 30, xBread: 16, preach: 20, xPreach: 10, sendHome: 9, gold: 85, goldYears: 9, give: 0.5, xGive: 22, tenth: 0.15, tenthOdds: 0.5, xTenth: 9, xGoldBad: -9,
} as const

/** The network's cards, the most pressing first (one a year). The watcher's ranks count on the places down to NetPick: a new kind goes after them. */
export const NET_PRIORITY: readonly number[] = [
  DecisionKind.NetAftermath, DecisionKind.NetCrackdown, DecisionKind.NetTaken, DecisionKind.NetExile, DecisionKind.NetExposed, DecisionKind.NetApproach, DecisionKind.NetPick, DecisionKind.NetLedger,
  DecisionKind.NetTarget, DecisionKind.NetOffice, DecisionKind.NetInformer, DecisionKind.NetNudge, DecisionKind.NetSuccession, DecisionKind.NetDoor, DecisionKind.NetVenue, DecisionKind.NetOrigin,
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
  // lane z3
  [K.DoorKind]: 0.2, [K.DoorKeep]: 0.4, [K.DoorSell]: 0.45, [K.DoorDeal]: 0.25, [K.DoorTakeIn]: 0.3, [K.DoorAgainst]: 0.6, [K.DoorBack]: 0.3, [K.DoorBackOther]: 0.6, [K.GreatEvening]: 0.3, [K.GoodName]: 0.12,
  [K.OriginHouse]: 0.1, [K.OriginOrder]: 0.3, [K.OriginDuke]: 0.4, [K.PullAlly]: 0.35, [K.PullBuild]: 0.35,
}
