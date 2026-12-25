// Fun-harness personas (EVALUATION §4 Lane 2; docs/bots/PERSONAS.md is the human and LLM-facing copy, same version).
// A persona decides only from what the seat UI shows at that pause: the decision screen's CardModel (cardModel.ts, the
// same data decisionCard.ts renders) and its own memory of the cards it has seen and what it chose. No History reads.
// Its answer is an option index or DEFER_OPTIONS.defer, which the driver sends through the real seat path.
//
// Versioning: bump PERSONA_VERSION and the doc's version together and add a changelog line there. A change to a persona
// and a change to the game never go in one commit (docs/bots/metrics-vN.json snapshots attribute metric moves).
import { DecisionKind, DEFER_OPTIONS, SeatOptionKey, AmbitionKind } from '../contract.ts'
import { OPTION_RISK } from '../sim/history/seat/params.ts'
import { STORY_RISK } from '../sim/history/seat/stories/params.ts' // lane ts0
import { NET_RISK } from '../sim/history/network/params.ts' // lane sn0
import { WAR_KEYS } from './strikes.ts'
import type { CardModel } from '../ui/seat/cardModel.ts'

export const PERSONA_VERSION = 26

const K = SeatOptionKey
export type PersonaId = 'cautious' | 'aggressive' | 'always-defer' | 'random' | 'greedy'
export const PERSONA_IDS: readonly PersonaId[] = ['cautious', 'aggressive', 'always-defer', 'random', 'greedy']

/** What a persona remembers: the cards it saw and what it did (a human player's memory of the reign). */
export interface PersonaMemory {
  seen: { year: number; title: string; situation: string; picked: number; deferred: boolean; label: string; /** v7: the card offered a lever for the persona's goal. */ lever?: boolean }[]
}

export interface Decision {
  option: number
  /** Why, in the persona's own words (for the log and the LLM comparison). */
  why: string
  /** The card offered nothing the persona could judge by (every option scored alike for its goal, or no information shown). */
  blind: boolean
  /** The card offered at least one option that moves the persona's goal (a lever). */
  lever: boolean
}

export interface Persona {
  id: PersonaId
  /** Goal, risk appetite, defer rule, what it watches: the definition shared with docs/bots/PERSONAS.md. */
  goal: string
  choose(card: CardModel, mem: PersonaMemory, rng: () => number): Decision
}

/**
 * Per option key, the stance of each goal (+ pursue, - avoid, 0 indifferent). Every SeatOptionKey must be listed for every goal
 * (coverage.test.ts): a new option key fails the drift test until the personas take a view of it.
 */
type Stance = Record<number, number>
const allKeys = Object.values(SeatOptionKey) as number[]
function stance(partial: Stance): Stance {
  const s: Stance = {}
  for (const k of allKeys) s[k] = partial[k] ?? 0
  return s
}

/** Aggressive: wars, expansion, a strong hand at home. */
export const AGGRESSIVE: Stance = stance({
  [K.FightOn]: 3, [K.Strike]: 4, [K.Defy]: 3, [K.Crush]: 3,  [K.CrushPretender]: 3, [K.Purge]: 2, [K.Renounce]: 1, [K.RepudiateDebts]: 2,
  [K.Settle]: 2, [K.ExploreOn]: 1, [K.Levy]: 1, [K.Grant]: 1, [K.Borrow]: 1, [K.Fortify]: 1, [K.SeekAlly]: 1, [K.Reclaim]: 2, [K.NameHeir]: 1,
  [K.SuePeace]: -2, [K.OfferTribute]: -3, [K.StayOut]: -2, [K.Pay]: -2, [K.Placate]: -1, [K.SeparatePeace]: -1, [K.Stay]: -1,
  [K.Decline]: -1, [K.Endure]: -1, [K.Retrench]: -1, [K.Ignore]: -1, [K.LawDecides]: -1,
  // v2: the merged systems' cards
  [K.JoinWar]: 3, [K.Avenge]: 4, [K.CallBluff]: 4, [K.RecallGeneral]: 1, [K.RewardArmy]: 1, [K.OfferTerms]: -2, [K.SendRelief]: -1,
  // v4: the looming Overlord card
  [K.DefyWithAlly]: 2, [K.KeepPaying]: -3,
  // v5: the war chest is not for masons (A full treasury: Retrench)
  [K.Commission]: -2,
  // v11 (lane R5; v8 in the lane): the winning general finishes the war
  [K.RecallVictor]: -2, [K.LetHimFinish]: 3,
  // v12 (lane W1): a free town is a prize too, a lesser one than a realm
  [K.MarchOn]: 3.5,
  // (lane Y2) the reign is for conquest; a rival is answered in kind, never paid
  [K.AimUnify]: 5, [K.AimEndure]: -1, [K.Reprisal]: 3, [K.YieldTown]: -4, [K.PayRival]: -2, [K.Refuse]: 1,
  // v19 (lane Z1): a war in the middle of it: on, with more men and a better captain; no line, no envoys (but see warSense)
  [K.PressOn]: 2, [K.HireMen]: 3, [K.RansomOurs]: 3, [K.ChangeCaptain]: 2.5, [K.SeekTerms]: -2, [K.HoldLine]: -2, [K.SellTheirs]: -1,
  // v20 (lane Z2): a crown that commands; the chest is for spears
  [K.FaceDown]: 3, [K.ArmLevies]: 4, [K.OpenChest]: 1, [K.TakeLoan]: 3, [K.PayLenders]: 1, [K.GiveCustoms]: 2, [K.GrantRights]: -1,
  // v13 (lane ts0): the throne stories: power is taken, not shared or bought
  [K.StoryTake]: 3, [K.StoryBreak]: 3, [K.StoryMarch]: 4, [K.StoryGuard]: 2, [K.StoryExile]: 1, [K.StoryRaise]: 1, [K.StoryEntrust]: -2, [K.StoryShare]: -1, [K.StoryWait]: -1, [K.StoryBuy]: -1, [K.StorySpare]: -1,
  // v14 (lane sn0): a shadow network: the covert arm first, then what feeds it
  [K.RemoveRuler]: 5, [K.PullWar]: 4, [K.PlaceInformer]: 3, [K.OpenHouse]: 2, [K.OpenAbroad]: 2, [K.BuyOfficial]: 2, [K.UseWord]: 2, [K.PutForward]: 2, [K.PullLevy]: 1, [K.PayInformer]: 1, [K.SellWord]: 1, [K.LieLow]: -2, [K.Bide]: -1, [K.KeepWord]: -1, [K.LetOfficeGo]: -2, [K.CloseHouse]: -2, [K.DropInformer]: -1, [K.DropOfficial]: -2, [K.PullPeace]: -2,
  // (the network's second round: people, the hunt, aftermath)
  [K.Approach]: 3, [K.OfferWant]: 1, [K.LeanOn]: 3, [K.LookOver]: 3, [K.FillCourt]: 3, [K.HoldThem]: 2, [K.TakeSpoils]: 3, [K.CoverTraces]: 1, [K.CutLoose]: 1, [K.GiveMaster]: 1, [K.SaveThem]: 1, [K.PullHeir]: 1, [K.RefuseThem]: 1, [K.GoHome]: 2, [K.SendForThem]: 1, [K.EmptyRooms]: 1, [K.Flee]: -3, [K.KeepAway]: -2, [K.SendAway]: -1, [K.MindFamily]: 0, [K.PromiseThem]: 1, [K.NoOne]: -3, [K.MakeLife]: 0, [K.LeaveSpoils]: -2, [K.StandBehind]: -1, [K.TurnTo]: 0,
  [K.PullAlly]: 3, [K.PullBuild]: -1, [K.DoorKind]: -1, [K.DoorKeep]: 3, [K.DoorSell]: 2, [K.DoorDeal]: 1, [K.DoorTakeIn]: 1, [K.DoorAgainst]: 4, [K.DoorBack]: 0, [K.DoorBackOther]: 3, [K.GreatEvening]: 1, [K.GoodName]: -1, [K.OriginHouse]: 1, [K.OriginDuke]: 2, // (v20, lane z3: the network's first act)
  [K.AskTown]: 3.5, [K.BuyTown]: 1, [K.LowerTolls]: -1, [K.NewAim]: -2, [K.TakeSilver]: 2, [K.MendPeace]: -2, // (v26, lane v11: the ambition's own means, and a war's end)
})

/** Greedy's stance per ambition (AmbitionKind). */
export const AMBITION_STANCE: Record<number, Stance> = {
  [AmbitionKind.Endure]: stance({
    [K.AskTown]: -1, [K.LowerTolls]: 1, [K.NewAim]: -2, [K.MendPeace]: 3, [K.PayWidows]: 2, [K.TakeSilver]: -1, // (v26, lane v11)
    [K.SeekTerms]: 3, [K.HoldLine]: 2, [K.RansomOurs]: 1, [K.ChangeCaptain]: 1, [K.PressOn]: -1, // (v19: a war under way)
    [K.FaceDown]: 1, [K.OpenChest]: 3, [K.ArmLevies]: 1, [K.TakeLoan]: -1, [K.PayLenders]: 4, [K.GiveCustoms]: 2, [K.GrantRights]: 3, // (v20: what binds a crown)
    [K.AimEndure]: 9, [K.PayRival]: 2, [K.Reprisal]: -2, [K.YieldTown]: -1, // (lane Y2)
    [K.LawDecides]: 2, [K.Placate]: 2, [K.Fortify]: 2, [K.Honour]: 1, [K.Quarantine]: 2, [K.SuePeace]: 2, [K.Pay]: 1, [K.StayOut]: 1,
    [K.SeekAlly]: 2, [K.Levy]: 1, [K.Borrow]: -1, [K.Retrench]: 1, [K.Endure]: 1, [K.StandBy]: 1, [K.KeepWays]: 1, [K.Arrange]: 1, [K.OfferMatch]: 1,
    [K.Strike]: -2, [K.Defy]: -3, [K.Purge]: -2, [K.RepudiateDebts]: -3, [K.Renounce]: -2, [K.CrushPretender]: -1, [K.MoveCourt]: -1,
    [K.Reclaim]: -1, [K.NameHeir]: -1, [K.Embrace]: -1,
    [K.SendRelief]: 2, [K.RewardArmy]: 2, [K.OfferTerms]: 2, [K.RecallGeneral]: -1, [K.JoinWar]: -1, [K.Avenge]: -2, [K.CallBluff]: -2,
    [K.DefyWithAlly]: 2, [K.KeepPaying]: -3, // (v4)
    [K.Commission]: -1, // (v5: the treasury is the throne's safety)
    [K.MarchOn]: -1, // (v12: men lost for no safety)
    [K.RecallVictor]: 2, [K.LetHimFinish]: -2, // (v11: a general too famous is the throne's danger)
    // v7 (n3d, LLM play-test #2): allies against a stronger neighbour are survival (Seek an ally 2, was 1); a war chest is paid by
    // taxes, not debt (Raise taxes 1, Borrow -1: a debt can end in a default)
    [K.StoryGuard]: 2, [K.StoryNameHeir]: 2, [K.StoryBuy]: 2, [K.StoryShare]: 1, [K.StorySpare]: 1, [K.StoryWed]: 1, [K.StoryProbe]: 1, [K.StoryEntrust]: -1, [K.StoryBreak]: -2, [K.StoryMarch]: -2, // (v13: the throne stories)
    [K.LieLow]: 3, [K.BuySilence]: 3, [K.PayInformer]: 2, [K.PlaceInformer]: 2, [K.OpenAbroad]: 2, [K.OpenHouse]: 1, [K.CloseHouse]: 1, [K.PullCalm]: 1, [K.PullPeace]: 1, [K.PutForward]: 1, [K.KeepWord]: 1, [K.BuyOfficial]: -1, [K.UseWord]: -1, [K.SellWord]: -1, [K.PullLevy]: -1, [K.PullWar]: -3, [K.RemoveRuler]: -4, // (v14: a shadow network)
    [K.EmptyRooms]: 4, [K.SaveThem]: 2, [K.MindFamily]: 3, [K.CoverTraces]: 3, [K.StandBehind]: 3, [K.Flee]: 2, [K.GiveMaster]: 1, [K.SendAway]: 2, [K.KeepAway]: 2, [K.GoHome]: 1, [K.PullHeir]: 1, [K.LeaveSpoils]: 1, [K.CutLoose]: -2, [K.HoldThem]: -3, [K.RefuseThem]: -2, [K.LookOver]: -1, [K.NoOne]: 1, [K.TakeSpoils]: -1, [K.FillCourt]: -1, // (the network's second round)
    [K.PullBuild]: -1, [K.PullAlly]: 1, [K.DoorKind]: 2, [K.DoorKeep]: 1, [K.DoorDeal]: 2, [K.DoorTakeIn]: 1, [K.DoorAgainst]: -2, [K.DoorBack]: 2, [K.DoorBackOther]: -1, [K.GoodName]: 3, [K.OriginOrder]: 1, // (v20, lane z3: the network's first act)
  }),
  [AmbitionKind.Unify]: stance({
    [K.AskTown]: 4, [K.BuyTown]: 4, [K.LowerTolls]: -1, [K.NewAim]: -1, [K.TakeSilver]: 1, [K.PayWidows]: 1, // (v26, lane v11)
    [K.PressOn]: 2, [K.HireMen]: 3, [K.RansomOurs]: 2.5, [K.ChangeCaptain]: 2.5, [K.HoldLine]: -3, [K.SellTheirs]: -1, // (v19: a war under way)
    [K.FaceDown]: 2, [K.ArmLevies]: 4, [K.OpenChest]: 2, [K.TakeLoan]: 2, [K.PayLenders]: 2, [K.GiveCustoms]: 2, [K.GrantRights]: 2, [K.Grant]: 3, // (v20: what binds a crown; a charter counts)
    [K.AimUnify]: 9, [K.Reprisal]: 1, [K.YieldTown]: -4, [K.PayRival]: -1, // (lane Y2)
    [K.Strike]: 4, [K.FightOn]: 3, [K.CrushPretender]: 2, [K.Crush]: 2, [K.Settle]: 3, [K.ExploreOn]: 1, [K.SeekAlly]: 1, [K.Honour]: 1,
    [K.Defy]: 2, [K.Fortify]: 1, [K.Levy]: 1, [K.Borrow]: 1, [K.Placate]: 2, [K.Arrange]: 1, [K.OfferMatch]: 1, [K.StandBy]: 1, // (v4: Placate 2, was 1)
    [K.SuePeace]: -2, [K.OfferTribute]: -3, [K.StayOut]: -2, [K.Stay]: -2, [K.SeparatePeace]: -1, [K.Pay]: -1, [K.Renounce]: -1,
    [K.JoinWar]: 3, [K.Avenge]: 3, [K.CallBluff]: 4, [K.RewardArmy]: 1, [K.SendRelief]: 1, [K.OfferTerms]: -1,
    [K.DefyWithAlly]: 2, [K.KeepPaying]: -2, // (v4)
    [K.Commission]: -1, // (v5: coin for the wars)
    [K.MarchOn]: 4, // (v12: towns taken for the ambition)
    [K.RecallVictor]: -3, [K.LetHimFinish]: 3, // (v11: the enemy's capital is within reach)
    [K.StoryTake]: 2, [K.StoryMarch]: 4, [K.StoryRaise]: 1, [K.StoryGuard]: 1, [K.StoryEntrust]: -1, [K.StoryWait]: -1, // (v13: the throne stories)
    [K.PutForward]: 5, [K.BuyOfficial]: 4, [K.UseWord]: 4, [K.BuySilence]: 3, [K.PlaceInformer]: 3, [K.OpenHouse]: 2, [K.PayInformer]: 2, [K.LieLow]: 2, [K.OpenAbroad]: 1, [K.PullCalm]: 1, [K.PullWar]: 1, [K.SellWord]: 1, [K.LetOfficeGo]: -3, [K.DropOfficial]: -3, [K.RemoveRuler]: -1, // (v14: a shadow network)
    [K.Approach]: 4, [K.OfferWant]: 4, [K.LeanOn]: 3, [K.LookOver]: 4, [K.EmptyRooms]: 4, [K.SaveThem]: 3, [K.MindFamily]: 3, [K.CoverTraces]: 3, [K.StandBehind]: 4, [K.FillCourt]: 3, [K.PullHeir]: 3, [K.LeaveSpoils]: 2, [K.GoHome]: 3, [K.GiveMaster]: 1, [K.Flee]: -1, [K.SendAway]: 1, [K.KeepAway]: 1, [K.CutLoose]: -2, [K.HoldThem]: -2, [K.RefuseThem]: -3, [K.PromiseThem]: -1, [K.NoOne]: -2, [K.TurnTo]: 0, // (the network's second round)
    [K.PullAlly]: 2, [K.PullBuild]: 1, [K.DoorKind]: 3, [K.DoorKeep]: 3, [K.DoorSell]: -1, [K.DoorDeal]: 3, [K.DoorTakeIn]: 3, [K.DoorAgainst]: 1, [K.DoorBack]: 2, [K.DoorBackOther]: 1, [K.GreatEvening]: 4, [K.GoodName]: 2, [K.OriginHouse]: 1, [K.OriginDuke]: 2, // (v20, lane z3: the network's first act)
  }),
  [AmbitionKind.Faith]: stance({
    [K.AskTown]: 3, [K.BuyTown]: 3, [K.NewAim]: 0, [K.MendPeace]: 1, [K.PayWidows]: 1, // (v26, lane v11)
    [K.SeekTerms]: 2, [K.HoldLine]: 1, [K.ChangeCaptain]: 1, // (v19: a war under way)
    [K.FaceDown]: 1, [K.OpenChest]: 2, [K.PayLenders]: 3, [K.GiveCustoms]: 1, [K.GrantRights]: 2, // (v20)
    [K.AimFaith]: 9, [K.YieldTown]: -1, // (lane Y2)
    [K.Embrace]: 4, [K.Seek]: 1, [K.Fortify]: 1, [K.Placate]: 1, [K.LawDecides]: 1, [K.Quarantine]: 1,
    [K.KeepWays]: -3, [K.Strike]: -1, [K.Defy]: -1,
    [K.SendRelief]: 1, [K.CallBluff]: -1, [K.Avenge]: -1,
    [K.Commission]: -1, // (v5: no lever for the faith)
    [K.StorySpare]: 1, [K.StoryWed]: 1, // (v13: the throne stories)
    [K.KeepWord]: 1, [K.PullPeace]: 1, [K.RemoveRuler]: -3, // (v14: a shadow network)
    [K.SaveThem]: 2, [K.CutLoose]: -2, // (the network's second round)
    [K.DoorKind]: 2, [K.DoorAgainst]: -1, [K.OriginOrder]: 4, // (v20, lane z3: the network's first act)
  }),
  [AmbitionKind.Riches]: stance({
    [K.HoldFair]: 5, [K.LowerTolls]: 4, [K.BuyTown]: 3, [K.AskTown]: 3, [K.NewAim]: -1, [K.TakeSilver]: 3, [K.MendPeace]: 1, // (v26, lane v11)
    [K.SeekTerms]: 3, [K.SellTheirs]: 2, [K.ChangeCaptain]: 1, [K.HireMen]: -1, [K.PressOn]: -1, // (v19: a war under way)
    [K.FaceDown]: 2, [K.OpenChest]: 1, [K.PayLenders]: 3, [K.GiveCustoms]: -2, [K.GrantRights]: 1, [K.TakeLoan]: -1, // (v20)
    [K.AimRiches]: 9, [K.PayRival]: 1, [K.Reprisal]: 1, [K.YieldTown]: -3, // (lane Y2)
    [K.TakeUp]: 4, [K.Seek]: 3, [K.Settle]: 2, [K.ExploreOn]: 1, [K.Retrench]: 2, [K.Quarantine]: 2, [K.SuePeace]: 2, [K.StayOut]: 2,
    [K.Pay]: 1, [K.Honour]: 1, [K.Arrange]: 1, [K.OfferMatch]: 1, [K.Levy]: 1, [K.Fortify]: 1, [K.Grant]: 3,
    [K.Placate]: -1, [K.Borrow]: -1, [K.RepudiateDebts]: -2, [K.Strike]: -1, [K.FightOn]: -1, [K.Defy]: -1, [K.OfferTribute]: -2,
    [K.MoveCourt]: -1, [K.Ignore]: -1,
    [K.OfferTerms]: 2, [K.SendRelief]: 1, [K.JoinWar]: -1, [K.Avenge]: -1, [K.CallBluff]: -1, [K.RewardArmy]: -1,
    [K.KeepPaying]: -1, // (v4)
    [K.Commission]: -2, // (v5: two years of revenue sunk in stone)
    [K.MarchOn]: -1, // (v12)
    [K.RecallVictor]: 1, // (v11: the war ends sooner)
    [K.StoryEntrust]: 2, [K.StoryWait]: 1, [K.StoryShare]: 1, [K.StoryGuard]: -1, [K.StoryBuy]: -2, [K.StoryMarch]: -2, // (v13: the throne stories)
    [K.OpenHouse]: 4, [K.OpenAbroad]: 3, [K.PullLevy]: 4, [K.SellWord]: 3, [K.PlaceInformer]: 2, [K.BuySilence]: 1, [K.LieLow]: 1, [K.CloseHouse]: -2, [K.BuyOfficial]: -1, [K.PullWar]: -1, [K.RemoveRuler]: -3, // (a shadow network)
    [K.TakeSpoils]: 4, [K.EmptyRooms]: 2, [K.CoverTraces]: 1, [K.Flee]: 1, [K.CutLoose]: 1, [K.LookOver]: 1, [K.RefuseThem]: 1, [K.StandBehind]: -1, [K.SaveThem]: -1, [K.GoHome]: 2, // (the network's second round)
    [K.PullBuild]: 4, [K.DoorSell]: 4, [K.DoorDeal]: 1, [K.DoorTakeIn]: 2, [K.GreatEvening]: -2, [K.GoodName]: -1, [K.OriginHouse]: 3, // (v20, lane z3: the network's first act)
  }),
  [AmbitionKind.Union]: stance({
    [K.NewAim]: 0, [K.MendPeace]: 3, [K.PayWidows]: 1, // (v26, lane v11)
    [K.SeekTerms]: 2, [K.HoldLine]: 1, [K.ChangeCaptain]: 1, // (v19: a war under way)
    [K.FaceDown]: 1, [K.OpenChest]: 2, [K.PayLenders]: 3, [K.GiveCustoms]: 1, [K.GrantRights]: 2, // (v20)
    [K.AimUnion]: 9, [K.YieldTown]: -1, // (lane Y2)
    [K.OfferMatch]: 4, [K.Arrange]: 4, [K.Honour]: 1, [K.NameHeir]: 1, [K.LawDecides]: 1, [K.Strike]: 1, [K.SeekAlly]: 1,
    [K.Decline]: -2, [K.Renounce]: -2, [K.Defy]: -1,
    [K.JoinWar]: 1, [K.Avenge]: -1,
    [K.Commission]: -1, // (v5)
    [K.StoryWed]: 5, [K.StoryNameHeir]: 1, [K.StorySpare]: 1, [K.StoryMarch]: -1, // (v13: the throne stories)
    [K.BuyOfficial]: 1, [K.PullPeace]: 1, [K.RemoveRuler]: -2, // (v14: a shadow network)
    [K.PullHeir]: 2, [K.StandBehind]: 2, // (the network's second round)
    [K.OriginDuke]: 3, // (v25, lane v10house: weddings are its trade)
    [K.DoorBack]: 3, [K.DoorBackOther]: 1, [K.GreatEvening]: 1, // (v20, lane z3: the network's first act)
  }),
  [AmbitionKind.Monument]: stance({
    [K.NewAim]: -1, [K.TakeSilver]: 2, [K.MendPeace]: 2, [K.PayWidows]: 1, // (v26, lane v11)
    [K.SeekTerms]: 3, [K.HoldLine]: 1, [K.ChangeCaptain]: 1, [K.HireMen]: -1, [K.PressOn]: -1, // (v19: a war under way: peace for the masons)
    [K.FaceDown]: 1, [K.OpenChest]: 1, [K.PayLenders]: 3, [K.GiveCustoms]: 1, [K.GrantRights]: 2, [K.TakeLoan]: 1, // (v20)
    [K.AimMonument]: 9, [K.PayRival]: 1, [K.Reprisal]: -2, [K.YieldTown]: -1, // (lane Y2)
    [K.Retrench]: 2, [K.SuePeace]: 2, [K.StayOut]: 2, [K.Fortify]: 2, [K.TakeUp]: 2, [K.Seek]: 2, [K.Pay]: 1, [K.Quarantine]: 1,
    [K.LawDecides]: 1, [K.Placate]: 1, [K.Strike]: -2, [K.MoveCourt]: -3, [K.Defy]: -2, [K.RepudiateDebts]: -1, [K.Borrow]: -1,
    [K.OfferTerms]: 2, [K.SendRelief]: 1, [K.JoinWar]: -2, [K.Avenge]: -2, [K.CallBluff]: -2,
    [K.KeepPaying]: -2, // (v4)
    [K.Commission]: 5, // (v5: the patronage order is the ambition's own lever)
    [K.MarchOn]: -2, // (v12: a worn realm builds nothing)
    [K.RecallVictor]: 1, // (v11: peace for the masons)
    [K.StoryWait]: 1, [K.StoryShare]: 1, [K.StoryBuy]: -1, [K.StoryGuard]: -1, [K.StoryMarch]: -3, // (v13: the throne stories)
    [K.OpenHouse]: 1, [K.PullCalm]: 1, [K.RemoveRuler]: -2, // (v14: a shadow network)
    [K.SaveThem]: 1, [K.PullHeir]: 1, // (the network's second round)
    [K.PullBuild]: 5, [K.GoodName]: 2, // (v20, lane z3: the network's first act)
  }),
}

/** The decision kinds the personas have seen and judged (coverage.test.ts: a new DecisionKind fails until added here). */
export const HANDLED_DECISION_KINDS: ReadonlySet<number> = new Set([
  DecisionKind.WarOnUs, DecisionKind.Opening, DecisionKind.Heir, DecisionKind.Crisis, DecisionKind.AllianceMade, DecisionKind.AllianceSought,
  DecisionKind.Overlord, DecisionKind.Match, DecisionKind.General, DecisionKind.Plague, DecisionKind.Faith, DecisionKind.Revolt,
  DecisionKind.Credit, DecisionKind.Charter, DecisionKind.Betrayal, DecisionKind.Frontier, DecisionKind.Crop, DecisionKind.Idea,
  // v2: the merged systems' cards (surfacing lane); every persona judges them by their option keys, like the others
  DecisionKind.Default, DecisionKind.WarChest, DecisionKind.Battle, DecisionKind.Bluff, DecisionKind.Intelligence, DecisionKind.Disaster,
  DecisionKind.AllyCalls, DecisionKind.Betrayed, DecisionKind.Commune, DecisionKind.ColdWar, DecisionKind.Houses,
  // v5: lane N3c's patronage card
  DecisionKind.Patronage,
  // v11: lane R5's recall card
  DecisionKind.Recall,
  // v12: lane W1's free town card
  DecisionKind.FreeTown,
  // lane Y2: the ambition asked for, and the rival
  DecisionKind.Ambition, DecisionKind.Rival,
  // v19: lane Z1's war under way
  DecisionKind.WarTurn,
  // v20: lane Z2's reckoning
  DecisionKind.Reckoning,
  // v24: lane v8a's matters of quiet years (judged by their option keys, which every persona knows)
  DecisionKind.Tidings,
  // v13: lane ts0's throne stories (judged by their option keys; each story's file says how a persona should play it)
  // v14: lane sn0's shadow network
  DecisionKind.NetOrigin, DecisionKind.NetDoor, DecisionKind.NetVenue, DecisionKind.NetPick, DecisionKind.NetApproach, DecisionKind.NetTaken, DecisionKind.NetAftermath, DecisionKind.NetExile, DecisionKind.NetSuccession, DecisionKind.NetTarget, DecisionKind.NetCrackdown, DecisionKind.NetInformer, DecisionKind.NetExposed, DecisionKind.NetLedger, DecisionKind.NetOffice, DecisionKind.NetNudge,
  DecisionKind.StoryCourt, DecisionKind.StoryCaptain, DecisionKind.StoryKin, DecisionKind.StoryClaim, DecisionKind.StoryCrown, DecisionKind.StoryRealm,
])

/** Aggressive reports "no lever" when this many cards in a row offered nothing warlike (v2). */
export const NO_LEVER_AFTER = 5

/** The option's risk as the card's badge and the court's table show it (OPTION_RISK; 0.5 unknown). */
const risk = (key: number) => OPTION_RISK[key] ?? STORY_RISK[key] ?? NET_RISK[key] ?? 0.5
/** The card says the option does nothing ("The court keeps its own counsel"; the Wait badge). */
const isWait = (o: CardModel['options'][number]) => o.court

/** The best option by score (ties: lower risk, then the first). */
function best(card: CardModel, score: (o: CardModel['options'][number]) => number): { i: number; s: number; flat: boolean } {
  let bi = 0, bs = -Infinity
  const seen = new Set<number>()
  for (let i = 0; i < card.options.length; i++) {
    const o = card.options[i], s = score(o)
    seen.add(s)
    if (s > bs + 1e-9 || (Math.abs(s - bs) <= 1e-9 && risk(o.key) < risk(card.options[bi].key))) { bi = i; bs = s }
  }
  return { i: card.options[bi]?.option ?? 0, s: bs, flat: seen.size <= 1 }
}

/** The chance an official takes it, as the option says (0..1; 0 not said). */
const takes = (o: CardModel['options'][number]): number => Number(/(\d+)% they take it/.exec(o.note)?.[1] ?? 0) / 100

/** v19: the risk word on a war's card, which moves with the war. */
const WAR_RISK: Record<string, number> = { low: 0.1, some: 0.3, high: 0.6, grave: 0.9 }
/** (v20, lane z3) The card says that the purse would lose coin every year from then on, more than a few marks. */
const drains = (o: CardModel['options'][number]): boolean => Number(/purse would then lose (\d+)/.exec(o.note)?.[1] ?? 0) > 3

/** No information: every option says the same thing (or none says anything). */
function noInfo(card: CardModel): boolean {
  return card.options.length === 0 || new Set(card.options.map((o) => o.note)).size <= 1
}
const routine = (card: CardModel) => card.defer.hint.startsWith('Routine')
/** Authority left after deferring, as the meter shows it (whole percent: the bar and "leaving it: −N"). */
export function authorityLeft(card: CardModel): number {
  const v = Math.round(card.authority.value * 100), c = Math.round(Math.min(card.authority.value, card.authority.cost) * 100)
  return (v - c) / 100
}

/** v14: what an option costs in Authority, as its line says it (a story's "Authority −22."): twenty points weigh as much as one step of a stance. */
const authorityCost = (o: CardModel['options'][number]): number => Number(/Authority −(\d+)/.exec(o.note)?.[1] ?? 0) / 2

/** (lane Y3) The card says the gift buys no safety today ("No coup is near, so it buys nothing there"): a persona after safety keeps its coin. */
const idle = (o: CardModel['options'][number]): boolean => /buys nothing there/.test(o.note)

/**
 * v19 (lane Z1): a war under way, read as a player reads it: terms that pay us are taken by anyone; pressing on when the card calls it grave is
 * for nobody who has another road; a town or the knee is given only then.
 */
function warSense(card: CardModel, o: CardModel['options'][number]): number {
  if (!card.war) return 0
  const on = card.options.find((x) => x.key === K.PressOn), dire = on?.stakes.risk === 'grave'
  if (o.key === K.PressOn) return dire ? -4 : 0
  if (o.key === K.SeekTerms) return o.badge.startsWith('+') ? 5 : dire ? 4 : /^(−1 town|Tribute)/.test(o.badge) ? -2 : 0
  if (o.key === K.HoldLine) return dire ? 3 : 0
  return 0
}

/** v26 (lane v11): on the card of an ambition that stands still, who has set out for something does not let it wait while an answer would move it and the chest can bear it. */
function aimSense(card: CardModel, o: CardModel['options'][number]): number {
  if (!card.options.some((x) => x.key === K.StayOut && x.label === 'Let it wait')) return 0
  return o.key === K.StayOut ? -3 : o.key === K.TakeLoan || o.key === K.Levy ? 1 : 0
}
/** v26 (lane v11): the ambition the reign has set out for, as the row under the title names it (null: none yet, or done): it is what a sensible player plays for, whatever they had come for (a realm that is not offered The richest crown takes another, and then tended its fields for a crown it had never asked for). */
const SET_OUT: Record<string, number> = {
  'A house that lasts': AmbitionKind.Endure, 'Lord of the whole land': AmbitionKind.Unify, 'Keeper of the faith': AmbitionKind.Faith, 'The richest crown of all': AmbitionKind.Riches,
  'Two crowns, one house': AmbitionKind.Union, 'A cousin on every throne': AmbitionKind.Union, 'Something that outlasts us': AmbitionKind.Monument,
}
const setOut = (card: CardModel): number | null => (card.goal && !card.goal.short.startsWith('done') ? SET_OUT[card.goal.name] ?? null : null)
/** A chance as an option's words give it ("About 7 chances in 10 that they obey": 0.7), NaN not said. */
const said = (t: string, what: RegExp): number => { const m = new RegExp(`(\\d+) chances? in (\\d+)[^.]*${what.source}`, 'i').exec(t); return m ? Number(m[1]) / Number(m[2]) : NaN }
/** The years of revenue a badge asks ("−1¼ yr revenue"; 0 none). */
const askedOf = (badge: string): number => { const m = /^−(\d*(?:\.\d+)?)([¼½¾]?) yrs? revenue/.exec(badge); return m ? Number(m[1] || 0) + ({ '¼': 0.25, '½': 0.5, '¾': 0.75 }[m[2]] ?? 0) : 0 }
/**
 * v20 (lane Z2, link version 7): the two meters over the card, read as a player reads them: nothing is ordered of lords who will likely not do it,
 * they are told to go home when they likely will, coin is not spent to the last, a full chest is for spending, and a poor heir is passed over by a crown that is feared.
 */
function bindSense(card: CardModel, o: CardModel['options'][number]): number {
  if (!card.chest) return 0
  const chest = card.chest.text === 'empty' ? 0 : Number(card.chest.text.split(' ')[0]) || 0, a = 100 * card.authority.value, sum = askedOf(o.badge)
  let x = 0
  if (sum > 0) x += chest - sum < 0.4 ? -2 : chest - sum < 1 ? -1 : chest > 4 * sum ? 1 : 0
  if (o.key === K.FaceDown) { const c = said(o.note, /that they obey/); if (!Number.isNaN(c)) x += (c - 0.6) * 12 }
  const obey = said(o.note, /that the lords carry it out/)
  if (!Number.isNaN(obey) && obey < 0.8) x -= (0.8 - obey) * 8
  if (o.key === K.OpenChest) x += (75 - a) / 12
  if (o.key === K.NameHeir && /Authority/.test(o.badge)) x += /A poor ruler/.test(o.note) && a >= 55 ? 2.5 : -1
  if (o.key === K.LawDecides && /slow, and signs|drinks/.test(o.note)) x -= 1
  if (o.key === K.Endure && /that they take the throne/.test(o.note)) x -= 3
  return x
}

function make(id: PersonaId, goal: string, choose: Persona['choose']): Persona {
  return { id, goal, choose }
}

export const PERSONAS: Record<PersonaId, (ambition?: number) => Persona> = {
  cautious: () => make('cautious',
    'Keep the realm safe and the throne secure. Lowest risk on every card (the court\'s risk table, the badges). Defers only routine matters, and only when the court would choose the same option and authority stays above 80.',
    (card) => {
      // (v14: a network that only waits is no network: unseen (exposure under 30) and in funds, the safest step forward; else the least risk)
      const forward = card.network !== undefined && card.network.stage === 0 && card.network.exposure < 30 && !card.network.losing
      const b = best(card, (o) => (card.war ? WAR_RISK[o.stakes.risk] ?? 0.5 : 0) * -1 - Math.max(risk(o.key), card.network === undefined ? 0 : o.stakes.risk === 'grave' ? 0.95 : o.stakes.risk === 'high' ? 0.7 : 0) - (isWait(o) ? (forward ? 0.4 : 0.05) : 0) - (idle(o) ? 0.3 : 0) + 0.12 * bindSense(card, o) + 0.12 * aimSense(card, o))
      const pick = card.options.find((o) => o.option === b.i)!
      if (routine(card) && card.defer.pickLabel === pick.label && authorityLeft(card) >= 0.8) return { option: DEFER_OPTIONS.defer, why: `routine; the court would also ${pick.label}`, blind: noInfo(card), lever: true }
      return { option: b.i, why: `least risky: ${pick.label}`, blind: noInfo(card), lever: true }
    }),
  aggressive: () => make('aggressive',
    'Seek war and expansion with the cards actually offered: Strike, Fight on, Defy, Crush, send settlers. Never defers. Where no option is warlike, takes the boldest (highest risk) non-waiting option.',
    (card, mem) => {
      // (v16: the back room says what removing the ruler would cost: with a purse that gains, it saves for it)
      const wait = card.network?.saving && card.network.net >= 5 ? card.options.find((o) => o.key === K.Bide) : undefined
      if (wait) return { option: wait.option, why: 'saving for the covert arm', blind: false, lever: true }
      const b = best(card, (o) => (AGGRESSIVE[o.key] + warSense(card, o) + 0.5 * bindSense(card, o)) * 10 + risk(o.key) - (isWait(o) ? 5 : 0))
      const pick = card.options.find((o) => o.option === b.i)!
      const lever = card.options.some((o) => AGGRESSIVE[o.key] > 0)
      // (v2, play-test #1: report a drought of levers: the cards since the last warlike one)
      let dry = 0
      for (let i = mem.seen.length - 1; i >= 0 && !/^(Strike|March on|Fight on|Defy|Garrison the town|Crush)/.test(mem.seen[i].label); i--) dry++
      const note = !lever && dry >= NO_LEVER_AFTER ? ` (no lever for ${dry} cards)` : ''
      return { option: b.i, why: lever ? `bold: ${pick.label}` : `no warlike option; boldest: ${pick.label}${note}`, blind: noInfo(card) || !lever, lever }
    }),
  'always-defer': () => make('always-defer',
    'Leaves every matter to the court (the Do nothing button), whatever it costs in authority. Measures what the game does without a player.',
    (card) => ({ option: DEFER_OPTIONS.defer, why: `defer (court picks ${card.defer.pickLabel})`, blind: false, lever: false })),
  random: () => make('random',
    'Picks uniformly among the options and the Do nothing button, from a seeded generator. The null player for noise.',
    (card, _m, rng) => {
      const n = card.options.length + 1
      const k = Math.min(n - 1, Math.floor(rng() * n))
      return k === card.options.length ? { option: DEFER_OPTIONS.defer, why: 'random: defer', blind: false, lever: false } : { option: card.options[k].option, why: `random: ${card.options[k].label}`, blind: false, lever: false }
    }),
  greedy: (ambition = AmbitionKind.Unify) => make('greedy',
    `Maximises one declared ambition (${['Endure', 'Unify', 'Faith', 'Riches', 'Union', 'Monument'][ambition] ?? ambition}) from what the cards show. Takes the option that moves it most (ties: lower risk). Defers a card only when no option moves the ambition, the matter is routine and authority stays above 70; never defers when authority is below 60.`,
    (card, mem) => {
      const st = AMBITION_STANCE[setOut(card) ?? ambition] ?? AMBITION_STANCE[AmbitionKind.Unify]
      // (v12, lane W1: a war the card calls the realm's possible end is no lever for an ambition: the option's risk word, grave)
      // (v15: a network's officials are paid every year: none is bought while the purse gains under 5 marks a year; the houses come first)
      const poor = card.network !== undefined && card.network.net < 5
      const want = (o: CardModel['options'][number]) => ((poor && (o.key === K.Approach || o.key === K.UseWord || o.key === K.LookOver || o.key === K.GreatEvening || o.key === K.GoodName)) || drains(o) ? -1 : st[o.key] > 0 && WAR_KEYS.has(o.key) && o.stakes.risk === 'grave' ? -1 : idle(o) ? 0 : st[o.key] + warSense(card, o) + bindSense(card, o) + aimSense(card, o))
      // (among a court's officials, the one likeliest to say yes)
      const b = best(card, (o) => want(o) * 10 - risk(o.key) - (isWait(o) ? 0.5 : 0) - authorityCost(o) + (card.network !== undefined && (o.key === K.Approach || o.key === K.BuyOfficial || o.key === K.OfferWant || o.key === K.LeanOn) ? takes(o) : 0))
      const pick = card.options.find((o) => o.option === b.i)!
      const lever = card.options.some((o) => want(o) > 0)
      // (v7, n3d, LLM play-test #2: greedy Unify reports a drought of levers as aggressive does: the cards since the last that moved it)
      let dry = 0
      for (let i = mem.seen.length - 1; i >= 0 && !mem.seen[i].lever; i--) dry++
      const note = !lever && dry >= NO_LEVER_AFTER ? ` (no lever for ${dry} cards)` : ''
      if (!lever && routine(card) && authorityLeft(card) >= 0.7) return { option: DEFER_OPTIONS.defer, why: `nothing here for the ambition; defer${note}`, blind: true, lever }
      return { option: b.i, why: lever ? `for the ambition: ${pick.label}` : `nothing for the ambition; safest: ${pick.label}${note}`, blind: noInfo(card) || !lever, lever }
    }),
}

/** A seeded generator (mulberry32) for the random persona. */
export function rngOf(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Parses "greedy:3" etc. into a persona. */
export function personaOf(spec: string): { persona: Persona; ambition: number | null } {
  const [id, a] = spec.split(':')
  const make = PERSONAS[id as PersonaId]
  if (!make) throw new Error(`unknown persona ${id} (${PERSONA_IDS.join(', ')})`)
  const ambition = id === 'greedy' ? (a !== undefined ? Number(a) : AmbitionKind.Unify) : null
  return { persona: make(ambition ?? undefined), ambition }
}
