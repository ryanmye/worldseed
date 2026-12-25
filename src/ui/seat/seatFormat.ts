// seat: words for the decision cards (decisionCard.ts) and for the seat in the Chronicle and Legend (seat-mode §6.3-6.4).
// DOM-free: reads a History only, so the phrase tables are tested in Node (seatFormat.test.ts).
import { AccessionHow, BondKind, DEFER_OPTIONS, PolityEnd, DecisionKind, DisasterKind, EventType, LandmarkKind, OrderKind, OrderStatus, ReignEnd, SeatEnd, SeatKind, SeatOptionKey, describeDecisionKinds, describeOrderKinds } from '../../contract.ts'
import { NET_OPTION_LABEL } from './network/optionLabels.ts'
import { houseWords, isNetKind, netBrokenWords, netChoiceWords, netOptionLabel, netSituation, netTitle } from './network/words.ts' // lane sn0
import { spokenNameAt } from '../../sim/names/spoken.ts' // language: the name as said in the year
import type { History } from '../../contract.ts'
import { DramaCat, registerDrama } from '../story/drama.ts'
import { DECIDER, deciderChronicle, deciderNameOf } from './decider.ts'
import { disasterTitle, volcanoName } from '../disastersFormat.ts'
import { heirOptionLabel, heirsLine } from './throne/stakes.ts' // lane N3: named heirs
import { SEAT } from '../../sim/history/seat/params.ts'
import { battleName, battleOfFall } from '../battlesData.ts' // n4c: battle names as said that year
import { commissionBuild } from '../../sim/history/orders/commission.ts' // lane N3c: build years of a commissioned work
import { HUD, HUD_N } from '../../sim/history/seat/hud.ts'
import { claimAdvOf } from '../../sim/history/seat/levers.ts' // lane R2: the claim to press
import { allyCallWords, cardsBefore, matchWords, claimWords, defaultWords, disasterMemory, disasterWords, masonsAskNo, patronageWords, regencyWords, risingWords, variantOf } from './throne/variants.ts' // lanes R2, W4
import { reignAt } from './throne/heirs.ts'
import { hiddenLabel, hiddenSituation, hiddenTitle, oldCourt } from './throne/hiddenText.ts' // lane R1
import { freeTownWords } from './throne/freeTown.ts' // merge r5
import { rivalDeed, rivalOption, rivalSituation, rivalTitle, rivalWarWords, rivalWho } from './throne/rival.ts' // lane Y2
import { causeBadge } from './throne/aims.ts' // lane v11
import { tidingLabel, tidingSituation, tidingTitle } from './throne/tidings.ts' // lane v8a
import { steerOption, steerSituation, steerTitle } from './throne/steer.ts' // lane Z1
import { bindAt, reckonOption, reckonSituation, reckonTitle, sumBadge, warCostBadge } from './throne/bind.ts' // lane Z2
import { BIND } from '../../sim/history/seat/bindParams.ts' // lane Z2
import { oathOf, paysLords } from '../../sim/history/seat/bindParams.ts' // lane Z2
import { aimOption } from './throne/ambition.ts' // lane Y2
import { houseLost, houseLostWords, type HouseLost } from './throne/houseLost.ts' // lane v8b
import { isStoryKind, storyAt, storyAuthority, storyDeed, storyOption, storySituation, storyTitle } from './stories.ts' // lane ts0
import { cameFor, outlookAt } from './throne/outlook.ts' // lane v10b
import { friendsWords, allySince, truceBroken, weakWords, matchedClaimWords, openingTitle, openingWords, seekAllyLabel, warOnUsWords, warOptionWords, marchWords } from './throne/warWords.ts' // lane W1
import { asked, revenueWords, weighed } from './throne/bargain.ts' // lane Y3
import { captainMemory, famousCaptain, memoryWords } from './throne/memory.ts' // lane Y3
import { FIN } from '../../sim/history/finance/params.ts' // lane R4: the Credit card's reasons

// The story director's rules for the seat events (ui/story/drama.ts; base weights a design default [A]). The court kinds'
// events (274-279) come with seat steps 8, 9 and 13 and keep the provisional rule until then.
registerDrama(270, { cat: DramaCat.Nudge, base: 7 }) // SeatTaken
registerDrama(271, { cat: DramaCat.Nudge, base: 5 }) // SeatPassed
registerDrama(272, { cat: DramaCat.Nudge, base: 7 }) // SeatLost
registerDrama(273, { cat: DramaCat.Nudge, base: 7 }) // AmbitionFulfilled
registerDrama(274, { cat: DramaCat.Nudge, base: 3 }) // HeirNamed
registerDrama(275, { cat: DramaCat.Nudge, base: 3 }) // CourtPlacated
registerDrama(276, { cat: DramaCat.Nudge, base: 5 }) // GeneralPurged (struck first: a coup follows)
registerDrama(277, { cat: DramaCat.Nudge, base: 4 }) // BondRenounced
registerDrama(278, { cat: DramaCat.Nudge, base: 4 }) // TributeOffered
registerDrama(279, { cat: DramaCat.Nudge, base: 2 }) // LevyRaised
registerDrama(182, { cat: DramaCat.Nudge, base: 6 }) // SeatDeclined: the court rules in all but name
registerDrama(183, { cat: DramaCat.Nudge, base: 5 }) // SeatReasserted
registerDrama(EventType.RivalRose, { cat: DramaCat.Nudge, base: 5 }); registerDrama(EventType.RivalActed, { cat: DramaCat.Nudge, base: 3 }); registerDrama(EventType.RivalEnded, { cat: DramaCat.Nudge, base: 5 }); registerDrama(EventType.TermsSigned, { cat: DramaCat.Nudge, base: 4 }) // lane Y2
registerDrama(184, { cat: DramaCat.Nudge, base: 2 }) // DeferBlamed


const DK = describeDecisionKinds()
const OK = describeOrderKinds()

/** The button word of each option key. */
export const OPTION_LABEL: Record<number, string> = {
  [SeatOptionKey.FightOn]: 'Fight on', [SeatOptionKey.SuePeace]: 'Sue for peace', [SeatOptionKey.OfferTribute]: 'Offer tribute', [SeatOptionKey.SeekAlly]: 'Seek an ally',
  [SeatOptionKey.Strike]: 'Strike', [SeatOptionKey.StayOut]: 'Stay out', [SeatOptionKey.OfferMatch]: 'Offer a match', [SeatOptionKey.NameHeir]: 'Name an heir',
  [SeatOptionKey.LawDecides]: 'Let the law decide', [SeatOptionKey.Placate]: 'Placate them', [SeatOptionKey.CrushPretender]: 'Crush the pretender',
  [SeatOptionKey.Endure]: 'Endure', [SeatOptionKey.Honour]: 'Honour it', [SeatOptionKey.Renounce]: 'Renounce it', [SeatOptionKey.Pay]: 'Pay',
  [SeatOptionKey.Defy]: 'Defy', [SeatOptionKey.Arrange]: 'Arrange the match', [SeatOptionKey.Decline]: 'Decline', [SeatOptionKey.Purge]: 'Purge him',
  [SeatOptionKey.Ignore]: 'Ignore it', [SeatOptionKey.Quarantine]: 'Quarantine the ports', [SeatOptionKey.MoveCourt]: 'Move the court',
  [SeatOptionKey.Embrace]: 'Embrace it', [SeatOptionKey.KeepWays]: 'Keep the old ways', [SeatOptionKey.Fortify]: 'Fortify the capital',
  [SeatOptionKey.Crush]: 'Garrison the town', [SeatOptionKey.Borrow]: 'Borrow', [SeatOptionKey.Levy]: 'Raise taxes', [SeatOptionKey.Retrench]: 'Retrench',
  [SeatOptionKey.Grant]: 'Grant it', [SeatOptionKey.Refuse]: 'Refuse', [SeatOptionKey.SeparatePeace]: 'Make a separate peace', [SeatOptionKey.StandBy]: 'Stand by them',
  [SeatOptionKey.Settle]: 'Send settlers', [SeatOptionKey.ExploreOn]: 'Explore further', [SeatOptionKey.Stay]: 'Stay at home',
  [SeatOptionKey.TakeUp]: 'Take it up', [SeatOptionKey.Seek]: 'Seek it out', [SeatOptionKey.RepudiateDebts]: 'Refuse the debts', [SeatOptionKey.Reclaim]: 'Reclaim power',
  // surfacing (the merged systems' cards)
  [SeatOptionKey.SendRelief]: 'Send relief', [SeatOptionKey.RecallGeneral]: 'Recall the general', [SeatOptionKey.JoinWar]: 'Join the war',
  [SeatOptionKey.Avenge]: 'Avenge it', [SeatOptionKey.CallBluff]: 'Call the bluff', [SeatOptionKey.OfferTerms]: 'Offer terms',
  [SeatOptionKey.RewardArmy]: 'Reward the army',
  // lane N3b
  [SeatOptionKey.DefyWithAlly]: 'Defy, with an ally', [SeatOptionKey.KeepPaying]: 'Keep paying',
  // lane N3c (the button reads "Commission a great temple at Rilko": optionLabel)
  [SeatOptionKey.Commission]: 'Commission a monument',
  // lane R5
  [SeatOptionKey.RecallVictor]: 'Recall him', [SeatOptionKey.LetHimFinish]: 'Let him finish',
  [SeatOptionKey.MarchOn]: 'March on the town', // lane W1
  // lane Y2 (the cards name the rival and the town: throne/rival.ts, throne/ambition.ts)
  [SeatOptionKey.AimEndure]: 'A house that lasts', [SeatOptionKey.AimUnify]: 'Lord of the whole land', [SeatOptionKey.AimFaith]: 'Keeper of the faith',
  [SeatOptionKey.AimRiches]: 'The richest crown of all', [SeatOptionKey.AimUnion]: 'Two crowns, one house', [SeatOptionKey.AimMonument]: 'Something that outlasts us',
  [SeatOptionKey.PressOn]: 'Press on', [SeatOptionKey.SeekTerms]: 'Seek terms', [SeatOptionKey.ChangeCaptain]: 'Change the captain', [SeatOptionKey.HoldLine]: 'Hold the line', [SeatOptionKey.HireMen]: 'Hire soldiers', [SeatOptionKey.RansomOurs]: 'Buy our captain back', [SeatOptionKey.SellTheirs]: 'Sell their captain back', // lane Z1
  // lane Z2 (the cards say more: throne/bind.ts)
  [SeatOptionKey.FaceDown]: 'Order them home', [SeatOptionKey.OpenChest]: 'Open the chest to the lords', [SeatOptionKey.ArmLevies]: 'Arm and drill the levies', [SeatOptionKey.TakeLoan]: 'Borrow from the lenders', [SeatOptionKey.PayLenders]: 'Pay them', [SeatOptionKey.GiveCustoms]: 'Give them the customs', [SeatOptionKey.GrantRights]: 'Sign their charter',
  [SeatOptionKey.AskTown]: 'Tell them to give up a town', [SeatOptionKey.BuyTown]: 'Buy a town', [SeatOptionKey.HoldFair]: 'Found a great fair', [SeatOptionKey.LowerTolls]: 'Lower the tolls by law', [SeatOptionKey.NewAim]: 'Give it up, and choose another', // lane v11
  [SeatOptionKey.TakeSilver]: 'Make them pay for the war', [SeatOptionKey.MendPeace]: 'Make it a friendly peace', [SeatOptionKey.PayWidows]: 'Look after the widows', // lane v11
  [SeatOptionKey.PayRival]: 'Buy them off', [SeatOptionKey.YieldTown]: 'Give up the town', [SeatOptionKey.Reprisal]: 'Burn their town',
  // lane ts0: throne stories (a card's buttons are its story's own words: stories.ts storyOption)
  [SeatOptionKey.StoryEntrust]: 'Give the power whole', [SeatOptionKey.StoryShare]: 'Divide the power', [SeatOptionKey.StoryGuard]: 'Keep the means in hand',
  [SeatOptionKey.StoryTake]: 'Take the power back', [SeatOptionKey.StoryWait]: 'Let it be', [SeatOptionKey.StoryBuy]: 'Buy it', [SeatOptionKey.StoryBreak]: 'Break them',
  [SeatOptionKey.StorySpare]: 'Spare them', [SeatOptionKey.StoryExile]: 'Send them away', [SeatOptionKey.StoryProbe]: 'Find out the truth', [SeatOptionKey.StoryRaise]: 'Raise them higher',
  [SeatOptionKey.StoryWed]: 'Bind them by marriage', [SeatOptionKey.StoryNameHeir]: 'Settle the succession', [SeatOptionKey.StoryMarch]: 'Answer with an army',
  ...NET_OPTION_LABEL, // lane sn0: the shadow network's (the button names the town, the office, the ruler)
}

/** lane N3c: what a commission costs, in words (SEAT.commissionDown, commissionYearly: the treasury's; without finance the capital pays a share of its wealth instead). */
const COST_WORDS = `${SEAT.commissionDown} years of the crown’s revenue at once and ${Math.round(SEAT.commissionYearly * 100)}% of a year’s every year after`

/** lane N3c: a commissioned great work of LandmarkKind `kind` in words ("a great temple", "a victory monument"). */
export function workWord(kind: number): string {
  return kind === LandmarkKind.Monument ? 'a victory monument' : kind === LandmarkKind.GreatTemple ? 'a great temple' : kind === LandmarkKind.Library ? 'a great library' : kind === LandmarkKind.MarketHall ? 'a market hall' : 'a great work'
}

/** The court's own course (an option without orders): what the card says will happen. */
const COURT_EXPECTS = 'The court keeps its own counsel; events take their course.'

/** (politiesData.ts's qualifiers: a successor that kept its parent's name is "West Temukuntin") */
const QUALIFIERS: readonly string[] = ['', 'North', 'South', 'East', 'West', 'New', 'Upper', 'Lower', 'Restored']
/** A polity's distinct name: its proper name with the qualifier a successor bears ("West Temukuntin"). */
export function polityWord(h: History, q: number): string {
  const P = h.polities?.[q]
  if (!P) return 'a neighbour'
  const x = QUALIFIERS[P.qualifier] ?? ''
  return x ? `${x} ${P.name}` : P.name
}
/** A polity named on a card of the seat polity `us`: never reads as the player's own realm (a same-named rival is "the rival X"). */
export function otherWord(h: History, q: number, us: number): string {
  const w = polityWord(h, q)
  return q !== us && us >= 0 && w === polityWord(h, us) ? `the rival ${w}` : w
}
export function townWord(h: History, id: number, year: number): string {
  return id >= 0 && id < h.settlements.length ? spokenNameAt(h, id, year) : 'a town'
}

/** The name of a decision's subject (per kind). */
export function subjectWord(h: History, kind: number, subject: number, year: number, us = -1): string {
  switch (kind) {
    case DecisionKind.WarOnUs: case DecisionKind.Opening: case DecisionKind.AllianceMade: case DecisionKind.AllianceSought:
    case DecisionKind.Overlord: case DecisionKind.Match: case DecisionKind.Betrayal: return otherWord(h, subject, us)
    case DecisionKind.WarChest: case DecisionKind.Bluff: case DecisionKind.Intelligence: case DecisionKind.AllyCalls:
    case DecisionKind.Betrayed: case DecisionKind.ColdWar: return otherWord(h, subject, us)
    case DecisionKind.Default: return ''
    case DecisionKind.Battle: return h.battles && subject >= 0 && subject < h.battles.count ? battleName(h, subject) : 'a battle' // n4c: the town as said that year
    case DecisionKind.Disaster: return disasterWord(h, subject)
    case DecisionKind.Commune: return townWord(h, subject, year)
    case DecisionKind.Houses: return h.families && subject >= 0 && subject < h.families.count ? `House ${h.families.name[subject]}` : 'a merchant house'
    case DecisionKind.Heir: case DecisionKind.General: return rulerWord(h, subject)
    case DecisionKind.Crisis: case DecisionKind.Credit: return ''
    case DecisionKind.Plague: { const e = h.epidemics?.[subject]; const d = e ? h.diseases?.[e.disease] : undefined; return d ? `the ${d.name}` : 'a pestilence' }
    case DecisionKind.Faith: return h.faiths?.[subject]?.name ?? 'a faith'
    case DecisionKind.Revolt: return townWord(h, subject, year)
    case DecisionKind.Crop: return h.species?.[subject]?.name ?? 'a crop'
    case DecisionKind.Idea: return h.ideas?.[subject]?.name ?? 'an idea'
    case DecisionKind.Frontier: return 'the new lands'
    case DecisionKind.WarTurn: return us >= 0 ? otherWord(h, subject, us) : polityWord(h, subject) // lane Z1
    case DecisionKind.FreeTown: return townWord(h, subject, year) // lane W1
    case DecisionKind.Ambition: return '' // lane Y2
    case DecisionKind.Reckoning: return '' // lane Z2
    case DecisionKind.Tidings: return '' // lane v8a
    case DecisionKind.Rival: return '' // lane Y2 (a realm or a town: throne/rival.ts names them)
    case DecisionKind.Patronage: return townWord(h, subject, year) // lane N3c: the town the work would rise in
    case DecisionKind.Recall: return h.commanders && subject >= 0 && subject < h.commanders.count ? `the general ${h.commanders.name[subject] || 'of the army'}` : 'the general' // lane R5
  }
  return ''
}

/** A disaster row in a word or two ("an eruption of Mount Oru", "the Year Without Summer"). */
function disasterWord(h: History, row: number): string {
  const d = h.disasters
  if (!d || row < 0 || row >= d.count) return 'a disaster'
  const t = disasterTitle(h, row)
  if (t) return t
  switch (d.kind[row]) {
    case DisasterKind.Eruption: return `the eruption of ${volcanoName(h, row)}`
    case DisasterKind.Earthquake: return 'an earthquake'
    case DisasterKind.Tsunami: return 'a great wave'
    case DisasterKind.Flood: return 'a great flood'
    case DisasterKind.Drought: return 'a drought'
  }
  return 'a disaster'
}

/** Battle b from the seat polity us's side: [won, our men, their men, the dead] (null without the row). */
function battleSide(h: History, b: number, us: number): [boolean, number, number, number] | null {
  const B = h.battles
  if (!B || b < 0 || b >= B.count) return null
  const a = B.attacker[b] === us
  return [B.winner[b] === (a ? 0 : 1), a ? B.menA[b] : B.menD[b], a ? B.menD[b] : B.menA[b], B.dead[b]]
}
const roundMen = (x: number) => (Math.round(x / (x >= 1000 ? 100 : 10)) * (x >= 1000 ? 100 : 10)).toLocaleString('en-US')
/** The polity holding settlement id at `year` (snapshot), -1. */
function polityIdAt(h: History, id: number, year: number): number {
  if (id < 0 || id >= h.settlements.length || !h.polity) return -1
  const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval)))
  return h.polity[q * S + id]
}

/** Card title: "War is declared on us: Vosk". */
export function decisionTitle(h: History, d: number): string {
  const D = h.seat!.decisions
  const info = D.info?.[d] ?? -1
  if (isNetKind(D.kind[d])) return netTitle(h, d) // lane sn0
  if (D.kind[d] === DecisionKind.Ambition) return (D.info?.[d] ?? 0) > 0 ? (houseGone(h, d) ? 'Your house has lost the throne' : 'What will your house do next?') : 'What will this reign be for?' // lane Y2
  const told = tidingTitle(h, d) ?? storyTitle(h, d) ?? rivalTitle(h, d) ?? steerTitle(h, d) ?? reckonTitle(h, d) // lane Z1; lane ts0, lane Y2
  if (told !== null) return told
  const hidden = hiddenTitle(h, d) // lane R1
  if (hidden !== null) return hidden
  // lane N3d: the throne taken by the sword, or the ruler fallen in battle (Crisis info 1000 + the ReignEnd cause); a town broken away
  if (D.kind[d] === DecisionKind.Crisis && info >= 1000) {
    const { old, now } = throneChange(h, d)
    if (info === 1000 + ReignEnd.Battle) return `Fallen in battle: ${old ? rulerTitleOf(old) : 'the ruler'}`
    return `A new house seizes the throne${now ? `: ${now.name}` : ''}`
  }
  if (D.kind[d] === DecisionKind.Revolt && info === 2) return `A town breaks away: ${townWord(h, D.subject[d], D.year[d])}`
  if (D.kind[d] === DecisionKind.Opening && (claimAdvOf(info) < 0 || claimAdvOf(info) >= 0.985)) { const t = openingTitle(h, d); if (t !== null) return t } // lane W1: not "weak" when it, or it and its friends, are the stronger
  if (D.kind[d] === DecisionKind.Opening && claimAdvOf(info) >= 0) return `A claim to press: ${subjectWord(h, D.kind[d], D.subject[d], D.year[d], D.polity[d])}` // lane R2
  // (lane R4: the masons' ask is its own matter, not "A full treasury" again: play-test #3)
  if (D.kind[d] === DecisionKind.Patronage && info >= 16) return `The masons ask for more: ${townWord(h, D.subject[d], D.year[d])}`
  const s = subjectWord(h, D.kind[d], D.subject[d], D.year[d], D.polity[d])
  const label = DK[D.kind[d]]?.label ?? 'A decision'
  if (D.kind[d] === DecisionKind.Crisis && (info === EventType.Regency || info === EventType.SuccessionCrisis)) return `${label}: ${info === EventType.Regency ? 'the regency' : 'the succession'}` // (lane W4: which crisis)
  if (D.kind[d] === DecisionKind.Disaster && D.place[d] >= 0) { // (lane W4: where, when the name does not say it)
    const at = townWord(h, D.place[d], D.year[d])
    if (!s.includes(at)) return `${label}: ${s} at ${at}`
  }
  return s ? `${label}: ${s}` : label
}

const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
type RulerRow = NonNullable<History['rulers']>[number]
const rulerTitleOf = (r: RulerRow) => `${r.female ? 'Queen' : 'King'} ${r.name}${r.regnal > 1 ? ` ${ROMAN[r.regnal - 1] ?? r.regnal}` : ''}`
/** lane N3d: the reign of decision d's realm that ended in its year (by force or in battle), and the one that began. */
export function throneChange(h: History, d: number): { old: RulerRow | null; now: RulerRow | null } {
  const D = h.seat!.decisions
  const y = D.year[d], p = D.polity[d], R = h.rulers ?? []
  let old: RulerRow | null = null, now: RulerRow | null = null
  for (const r of R) {
    if (r.polity !== p) continue
    if (r.ended === y && (r.end === ReignEnd.Battle || r.end === ReignEnd.Deposed || r.end === ReignEnd.Overthrown)) old = r
    if (r.acceded === y) now = r
  }
  return { old, now }
}
/** lane N3d: "our own tributary" / "our own vassal" when q bows to p at `year` ('' otherwise). */
function boundTo(h: History, p: number, q: number, year: number): string {
  const B = h.bonds
  if (!B) return ''
  for (let i = 0; i < B.count; i++) {
    if (B.a[i] !== q || B.b[i] !== p || B.startYear[i] > year || (B.endYear[i] >= 0 && B.endYear[i] < year)) continue
    if (B.kind[i] === BondKind.Vassal) return 'our own vassal'
    if (B.kind[i] === BondKind.Tribute) return 'our own tributary'
  }
  return ''
}
/**
 * lane W4: who chose the war realm p declared on q at `year`: the player (a card's Strike, or a War order given by hand), the
 * body a card was left to, or no one but the ruler's own court (play-test #4: "Our court has declared war" after the player's Strike).
 */
export function warChooser(h: History, p: number, q: number, year: number): 'you' | 'left' | 'court' {
  const O = h.orders ?? [], R = h.orderOutcomes ?? []
  let deferred = false
  let who: 'you' | 'left' | 'court' = 'court'
  for (let k = 0; k < O.length; k++) {
    const o = O[k]
    if (o.kind === OrderKind.Choice) { deferred = (o.target ?? 0) % 8 === DEFER_OPTIONS.defer; continue }
    if (o.kind !== OrderKind.War || o.actor !== p || o.target !== q || o.year > year) { if (k > 0 && O[k - 1].year !== o.year) deferred = false; continue }
    if (R[k]?.status === OrderStatus.Fulfilled && R[k].year === year) who = deferred && k > 0 && O[k - 1].year === o.year ? 'left' : 'you'
  }
  return who
}
/**
 * Merge v7 (link version 7): a war of realm p's that its ruler did not choose: 'lords', who march by themselves while Authority is low
 * (seat/bind.ts lordsMarch), or the ally it came in for ({ ally }); null: neither, or an older link.
 */
export function warUnasked(h: History, p: number, q: number, year: number): 'lords' | { ally: number } | null {
  const S = h.seat, W = h.wars
  if (!S?.binds) return null
  for (let w = 0; w < W.count; w++) if (W.attacker[w] === p && W.defender[w] === q && W.startYear[w] === year && W.ally[w] >= 0) return { ally: W.defender[W.ally[w]] }
  let d = S.decisions.count - 1
  while (d >= 0 && S.decisions.year[d] >= year) d--
  return warChooser(h, p, q, year) === 'court' && d >= 0 && (S.binds[d]?.authority ?? 100) < BIND.leagueFrom ? 'lords' : null
}
function warLead(h: History, p: number, q: number, year: number, them: string): string {
  const who = warChooser(h, p, q, year), why = who === 'court' ? warUnasked(h, p, q, year) : null
  if (why === 'lords') return `The lords have marched on ${them} without you.`
  if (why !== null) return `${polityWord(h, why.ally)} was attacked, and our oath has brought us into its war with ${them}.`
  return who === 'you' ? `At your word, we have declared war on ${them}.`
    : who === 'left' ? `The court, to which you left the matter, has declared war on ${them}.`
    : `Our court has declared war on ${them}.`
}

/** lane N3d: the treasury in words at decision d (HUD row: Treasury, Debt), for the war-chest cards. */
function treasuryWords(h: History, d: number): string {
  const D = h.seat!.decisions
  const r = D.hud && D.hud.length >= (d + 1) * HUD_N ? D.hud.subarray(d * HUD_N, (d + 1) * HUD_N) : null
  const t = r ? r[HUD.Treasury] : NaN, db = r ? r[HUD.Debt] : NaN
  if (!Number.isFinite(t)) return 'A war must be paid for, and the treasury cannot carry a long one alone.'
  if (t < 0) return 'The treasury is empty and the soldiers’ pay is already behind.'
  if (t >= 3 && !(db >= 0.5)) return `The treasury holds ${t.toFixed(1)} years of revenue and owes little: it can pay for a while, but a long war empties any chest.`
  if (t >= 1) return `The treasury holds ${t.toFixed(1)} years of revenue${db >= 0.5 ? `, and the crown owes ${db.toFixed(1)}× its revenue` : ''}: a long war will need more.`
  return 'The treasury is nearly empty: the soldiers’ pay will fall behind.'
}

/** lane W4: what the masons ask for at decision d, in years of the crown's revenue: what the order will spend (orders/commission.ts overrunCost), for the card's text and its badge alike. */
export function masonsAskYears(h: History, d: number): number {
  const D = h.seat!.decisions
  const T = D.hud && D.hud.length >= (d + 1) * HUD_N ? D.hud[d * HUD_N + HUD.Treasury] : NaN
  return asked(h, T, weighed(h)) // (lane Y3: one larger ask from link version 6)
}
/** "1.5 years", "1 year", "0.75 of a year" → the badge's "−1.5 yrs revenue", "−0.75 yr revenue". */
const askBadge = (x: number) => { const t = x > SEAT.overrunCost + 1e-9 ? x.toFixed(1).replace(/\.0$/, '') : String(x); return `−${t} ${Number(t) > 1 ? 'yrs' : 'yr'} revenue` }

/**
 * lane R2: the masons' ask (Patronage info >= 16): what they ask (orders/commission.ts overrunCost: SEAT.overrunCost years of the
 * crown's revenue, or SEAT.overrunShare of the treasury if more, read from the HUD row) and which of their SEAT.overrunAsks asks it is.
 */
function masonsWords(h: History, d: number, work: string, at: string): string {
  const ask = masonsAskYears(h, d)
  if (weighed(h)) return `${capFirst(work)} at ${at} is half built, and the master mason stands in the hall with his cap in his hands. The ground was softer than it looked, he says, and the quarry dearer. He asks for ${revenueWords(ask)}, once, and swears by his own roof not to come again; or he takes his men home and leaves it to the rain.` // lane Y3: one matter, not three
  const n = masonsAskNo(h, d)
  const which = n >= SEAT.overrunAsks ? 'This is their last ask, they swear' : n === 1 ? 'It is their first ask; they warn there may be more' : 'It is not their first ask, and may not be their last'
  const coin = ask > SEAT.overrunCost + 1e-9 ? `${ask.toFixed(1).replace(/\.0$/, '')} ${ask.toFixed(1) === '1.0' ? 'year' : 'years'} of the crown’s revenue, about a third of what the treasury holds,` : `${Math.round(ask * 100)}% of a year of the crown’s revenue`
  return `The masons at work on ${work} at ${at} say it has cost more than was reckoned: they ask for ${coin} more, or they go home and leave it unfinished. ${which}.`
}

/**
 * lane R4: why the Credit card came, in words (play-test #3: "debts are heavy, or pay falls behind, or a war must be paid for"
 * while the dashboard read Debt 0). The parts of the crown's need (finance finNeed: arrears, debt over revenue, a war, a default
 * within FIN.defaultedYears, a revenue too small to carry a war) that hold at the decision, from its HUD row and the record.
 */
export function creditWhy(h: History, d: number): string {
  const D = h.seat!.decisions
  const y = D.year[d], p = D.polity[d]
  const r = D.hud && D.hud.length >= (d + 1) * HUD_N ? D.hud.subarray(d * HUD_N, (d + 1) * HUD_N) : null
  const t = r ? r[HUD.Treasury] : NaN, db = r ? r[HUD.Debt] : NaN
  const why: string[] = []
  if (t < 0) why.push('the soldiers’ pay is already behind')
  if (db >= 0.5) why.push(`the crown owes ${db.toFixed(1)}× its yearly revenue`)
  const W = h.wars
  let enemy = -1
  for (let w = 0; w < W.count && enemy < 0; w++) if ((W.attacker[w] === p || W.defender[w] === p) && W.startYear[w] <= y && (W.endYear[w] < 0 || W.endYear[w] >= y)) enemy = W.attacker[w] === p ? W.defender[w] : W.attacker[w]
  if (enemy >= 0) why.push(`the war with ${otherWord(h, enemy, p)} must be paid for${Number.isFinite(t) ? '' : ', and the crown’s revenue is too small to carry it'}`)
  let dy = -1
  for (const e of h.events) if ((e.type === EventType.CrownDefault || e.type === EventType.Repudiation) && e.value === p && e.year <= y && e.year >= y - FIN.defaultedYears) dy = e.year
  if (dy >= 0) why.push(`${why.length > 0 && /^the crown owes/.test(why[why.length - 1]) ? 'it' : 'the crown'} ${dy === y ? 'has just defaulted' : `defaulted in ${dy}`}, and lenders are wary`)
  if (why.length === 0) return 'its needs outrun what it takes in'
  return why.length === 1 ? why[0] : `${why.slice(0, -1).join(', ')}, and ${why[why.length - 1]}`
}

/** The card's situation: what is known, and what the court remembers of the place, the realm or the captain (lane Y3: throne/memory.ts). */
export function decisionSituation(h: History, d: number): string {
  return [situationNow(h, d), memoryWords(h, d)].filter(Boolean).join(' ')
}

/** Two short lines of situation, from what the seat's people knows. */
function situationNow(h: History, d: number): string {
  const D = h.seat!.decisions
  const y = D.year[d], k = D.kind[d], subj = D.subject[d], at = townWord(h, D.place[d], y)
  const us = D.polity[d] >= 0 ? polityWord(h, D.polity[d]) : 'our people'
  const name = subjectWord(h, k, subj, y, D.polity[d])
  if (isNetKind(k)) return netSituation(h, d) // lane sn0
  if (k === DecisionKind.Ambition) return ambitionSituation(h, d) // lane Y2
  const told = tidingSituation(h, d) ?? storySituation(h, d) ?? rivalSituation(h, d) ?? steerSituation(h, d) ?? reckonSituation(h, d) // lane Z1; lane ts0, lane Y2
  if (told !== null) return told
  const hidden = hiddenSituation(h, d) // lane R1
  if (hidden !== null) return hidden
  switch (k) {
    case DecisionKind.Heir: {
      // (lane N3: "grows old" only when the ruler is old: the evaluator saw it 9 years after a child took the throne)
      const age = y - (h.rulers?.[subj]?.born ?? y)
      const lead = age >= SEAT.oldAge ? `${capFirst(name)} grows old (${age}).` : `${capFirst(name)} is ${age}, but the succession is uncertain: the lords doubt the heir.`
      return `${lead} The lords ask whom the crown will name.${heirsLine(h, d) ? ' ' + heirsLine(h, d) : ''}`
    }
    case DecisionKind.Crisis: {
      // (lane N3: the cause told; the same words no longer come back: seat/watch.ts repeats)
      const why = D.info?.[d] ?? -1
      if (why >= 1000) {
        // lane N3d: the throne changed by force or in battle
        const { old, now } = throneChange(h, d)
        const heir = now ? `${rulerTitleOf(now)}, aged ${y - now.born}` : 'an heir'
        if (why === 1000 + ReignEnd.Battle) {
          const minor = old !== null && y - old.born < 16
          let q = -1 // (the enemy: the Sue for peace option's target)
          for (let o = D.optStart[d]; o < D.optStart[d + 1]; o++) if (D.optKey[o] === SeatOptionKey.SuePeace && D.orderStart[o + 1] > D.orderStart[o]) q = D.orderTarget[D.orderStart[o]]
          // (lane Y1: he fell in the battle on record, which may have been another war of that year than the one to be settled)
          const b = old ? battleOfFall(h, old) : -1, w = b >= 0 ? h.battles.war[b] : -1, p = D.polity[d]
          const foe = w < 0 ? -1 : h.wars.attacker[w] === p ? h.wars.defender[w] : h.wars.defender[w] === p ? h.wars.attacker[w] : -1
          const goesOn = q >= 0 && foe >= 0 && foe !== q ? ` The war with ${otherWord(h, q, p)} goes on.` : ''
          if (foe >= 0) q = foe
          const war = q >= 0 ? ` in the war with ${otherWord(h, q, D.polity[d])}` : ''
          const fell = old ? `${rulerTitleOf(old)} ${minor ? 'was killed in the fighting' : 'fell in battle'}${war}, aged ${y - old.born}${minor ? ', though a regency ruled for the child' : ''}.` : `The ruler of ${us} fell in battle${war}.`
          return `${fell} The crown passes to ${heir}${now && y - now.born < 16 ? ', and a regency rules for the child' : ''}.${goesOn} The court is in mourning and the army waits for orders.`
        }
        const how = why === 1000 + ReignEnd.Overthrown ? 'was overthrown and killed' : 'was driven from the throne'
        return `${old ? rulerTitleOf(old) : `The ruler of ${us}`} ${how}: ${now ? `${now.name}, of a new house,` : 'a usurper'} has seized the throne of ${us}. The old house’s friends are many; the lords wait to see whether the usurper holds.`
      }
      if (why === EventType.Regency) { // (lane R2: not the same words twice in a reign; lane W4: nor on the throne, and the child by name)
        const r = reignAt(h, D.polity[d], y)
        return regencyWords(cardsBefore(h, d, (e) => D.info?.[e] === why).length, us, r && y - r.born < 16 ? `${rulerTitleOf(r)}, aged ${y - r.born},` : '')
      }
      // (lane N3d: the play-test's "succession disputed" when the lawful heir had taken the throne by right)
      const now = (h.rulers ?? []).filter((r) => r.polity === D.polity[d] && r.acceded <= y && (r.ended < 0 || r.ended >= y)).pop()
      if (now && now.acceded >= y - 1 && now.how === AccessionHow.Inherited) return `${rulerTitleOf(now)} took the throne of ${us} by right, but a rival of the house claims it: magnates take sides and the provinces wait to see who wins.`
      if (now && now.acceded >= y - 1 && now.how === AccessionHow.Usurped) return `${now.name} has seized the throne of ${us}, and the lawful heir claims it: magnates take sides and the provinces wait to see who wins.`
      const last = cardsBefore(h, d, (e) => D.info?.[e] === why).pop() // (lane W4: the same line came 13 times on one throne)
      if (last !== undefined && D.year[last] < y) return `The throne of ${us} is contested again, ${y - D.year[last] === 1 ? 'a year' : `${y - D.year[last]} years`} after the dispute of ${D.year[last]}${now ? `: not every lord will kneel to ${rulerTitleOf(now)}` : ''}. Magnates take sides and the provinces wait to see who wins.`
      return `The succession of ${us} is disputed: magnates take sides and the provinces wait to see who wins.`
    }
    case DecisionKind.General: { const c = famousCaptain(h, d); if (c >= 0 && captainMemory(h, d, c)) return `The soldiers have a new song, and it is about ${h.commanders!.name[c] || 'their general'}. It says he would make a better ruler than ${name}, and it has a good tune.` // lane Y3: the man by name
      return `The army is restless after the wars, and its general is spoken of as a better ruler than ${name}.` }
    case DecisionKind.Match: return matchWords(cardsBefore(h, d).length, name, us) // (lane W4: varied)
    case DecisionKind.AllianceMade: return `${capFirst(name)} and ${us} are now allies against a common rival. The treaty binds us both.`
    case DecisionKind.AllianceSought: return `A rival at least our size threatens ${us}, and ${name} too. They might stand with us.`
    case DecisionKind.Overlord: return D.info?.[d] === 1
      ? `${us} has bowed to ${name} for most of a lifetime, and ${name} is now far the stronger at our very gates. Its envoys speak of one realm: if we go on paying, it will take us whole within a few years.`
      : `${us} pays ${name} as its overlord. The tribute is heavy; the overlord is far.`
    case DecisionKind.Credit: return `The treasury of ${us} is short: ${creditWhy(h, d)}.`
    case DecisionKind.Betrayal: return `${us} fights beside ${name} in its war, and our levies are worn out. The enemy would take our own peace.`
    case DecisionKind.WarOnUs: return `In ${y} ${name}${allySince(h, d) >= 0 ? `, our sworn ally since ${allySince(h, d)}, broke its oath and` : ''} declared war on ${us}${truceBroken(h, d)}. ${rivalWarWords(h, subj, y) || (outlookAt(h, d) && cameFor(h, d)) || 'Its armies gather at the border.'} ${warOnUsWords(h, d)}`.trimEnd() // (lane W1: how strong they are, and who could be asked)
    case DecisionKind.Opening: if (claimAdvOf(D.info?.[d] ?? -1) >= 0) return matchedClaimWords(h, d, claimAdvOf(D.info![d])) ?? `${claimWords(name, us, claimAdvOf(D.info![d]))} ${friendsWords(h, d)}`.trimEnd() // lane R2; lane W1: its friends named
      return openingWords(h, d, D.info?.[d] !== 1) ?? (D.info?.[d] === 1 ? weakWords(h, d, name) : `${name} is in turmoil: its court is divided and its levies uncertain. Our forces at the border are the stronger.`)
    case DecisionKind.Plague: return `${capFirst(name)} has reached ${at}. The sick fill the streets; the ships still come in.`
    case DecisionKind.Faith: return `Many in ${us} now follow ${name}, but the ruler keeps the old faith.`
    case DecisionKind.Revolt: {
      if (D.info?.[d] === 2) {
        // lane N3d: the rising won and the town left the realm (play-test #2: "Stateless" with no word of it)
        const S0 = h.settlements.length, q = h.polity ? h.polity[Math.max(0, Math.min(h.snapshotCount - 1, Math.ceil((y + 1) / h.snapshotInterval))) * S0 + subj] : -1 // (the snapshot after the rising)
        const where = q >= 0 && q !== D.polity[d] ? `it is part of ${otherWord(h, q, D.polity[d])} now` : 'it governs itself now'
        return `${capFirst(name)} rose against the crown and broke away: ${where}. The other towns of ${us} are watching.`
      }
      return D.info?.[d] === 1 ? risingWords(cardsBefore(h, d, (e) => D.info?.[e] === 1).length, name) : `${capFirst(name)} has risen against the crown. The garrison holds for now.`
    }
    case DecisionKind.Frontier: return `Explorers came home to ${at} with tales of lands no one of ours has seen.`
    case DecisionKind.Crop: return `Traders tell of ${name}, grown by the people of ${at}. Our fields have never known it.`
    case DecisionKind.Idea: return `At ${at} they have ${name}. Our scholars know of it only by report.`
    // surfacing (the merged systems' cards)
    case DecisionKind.Default: { // (lane W4: varied, and the last default told)
      const b = cardsBefore(h, d)
      return defaultWords(b.length, us, b.length ? D.year[b[b.length - 1]] : -1)
    }
    case DecisionKind.WarChest: {
      // (lane N3d: who began it, a tributary or vassal named as such, and the treasury as the HUD reads it: the play-test's
      // "cannot carry it alone" beside 6 years of revenue and no debt)
      const bound = boundTo(h, D.polity[d], subj, y)
      const them = bound ? `${name}, ${bound}` : name
      const lead = D.info?.[d] === 1 ? warLead(h, D.polity[d], subj, y, them) : `The soldiers fighting ${them} have gone unpaid.`
      return `${lead} ${treasuryWords(h, d)}`
    }
    case DecisionKind.Battle: {
      const b = battleSide(h, subj, D.polity[d])
      if (!b) return `Our army has fought ${name}.`
      const dead = b[3] >= 5 ? `, and some ${roundMen(b[3])} dead on the field` : ', and few dead'
      // (lane N3d: no "broke … the road lies open" for a siege we laid and lost: the attacker falls back, a defender's road opens)
      const att = h.battles!.attacker[subj] === D.polity[d]
      return b[0]
        ? `Our army won ${name}: about ${roundMen(b[1])} of ours against ${roundMen(b[2])}${dead}. The enemy is shaken; the war goes on.`
        : att
          ? `Our army was beaten at ${name}: about ${roundMen(b[1])} of ours against ${roundMen(b[2])}${dead}. It falls back, and the war goes on.`
          : `Our army broke at ${name}: about ${roundMen(b[1])} of ours against ${roundMen(b[2])}${dead}. The enemy holds the field, and the war goes on.`
    }
    case DecisionKind.Bluff: return polityIdAt(h, D.place[d], y) === D.polity[d] // (the card is told at our capital when the bluff was ours)
      ? `${capFirst(name)} has seen through our show of strength: the musters were thinner than we let it believe.`
      : `Our envoys and spies say ${name} is weaker than it shows: its musters and rumours were a bluff.`
    case DecisionKind.Intelligence: return `Our agents report on ${name}: a secret pact against us has come to light, or its spies were caught in our towns.`
    case DecisionKind.Disaster: { // (lane R2: varied within a reign; lane W4: over the whole seat, with the toll and what the crown did last time)
      const X = h.disasters
      return disasterWords(cardsBefore(h, d).length, name, at, X && subj >= 0 && subj < X.count && X.kind[subj] !== DisasterKind.Drought ? X.deaths[subj] : NaN, disasterMemory(h, d))
    }
    case DecisionKind.AllyCalls: { // (lane R2: the enemy named, the Join the war option's target; varied within a reign)
      let q = -1
      for (let o = D.optStart[d]; o < D.optStart[d + 1]; o++) if (D.optKey[o] === SeatOptionKey.JoinWar && D.orderStart[o + 1] > D.orderStart[o]) q = D.orderTarget[D.orderStart[o]]
      return allyCallWords(variantOf(h, d), name, us, q >= 0 ? otherWord(h, q, D.polity[d]) : '')
    }
    case DecisionKind.Betrayed: return `${capFirst(name)}, our ally, has made its own peace behind our back and left ${us} to fight alone.`
    case DecisionKind.Commune: return `${capFirst(name)} has thrown off the crown of ${us}: its council rules it now as a free city.`
    case DecisionKind.ColdWar: return `${capFirst(name)} and ${us} arm and watch each other. Neither dares the first blow, but every court must choose a side.`
    case DecisionKind.Houses: return `${capFirst(name)} of ${at} has put its money behind a side in our civil war.`
    case DecisionKind.Recall: return `${capFirst(name)} has beaten the enemy again and again, and his army stands near ${at}, within reach of the enemy’s capital. At court they whisper that a man so loved by the soldiers could take more than the enemy’s crown.` // lane R5
    case DecisionKind.FreeTown: return freeTownWords(h, d, name, us) // lane W1; merge r5: what is known of it, and of last time
    case DecisionKind.Patronage: {
      // lane N3c: what the masons would raise, and what it costs; or (info >= 16) the masons ask for more half-way
      const kind = D.info?.[d] ?? -1
      if (kind >= 16) return masonsWords(h, d, workWord(kind - 16).replace(/^an? /, 'the '), name) // (lane R2: the ask as the treasury stands, and which ask it is)
      const [lo, hi] = commissionBuild(kind)
      const r = reignAt(h, D.polity[d], y) // (lane W4: the later cards say what came of the last)
      return patronageWords(h, d, { us, at: name, work: workWord(kind), years: `${lo}–${hi}`, cost: COST_WORDS, victory: kind === LandmarkKind.Monument, ruler: r ? rulerTitleOf(r) : '', reigned: r ? y - r.acceded : 0, faith: kind === LandmarkKind.GreatTemple ? ' to the crown’s faith' : '' })
    }
  }
  return `In ${y}, a matter for the court.`
}

/** lane v8b: on the card that asks for another ambition: the seat's house has lost the throne since the last one was won (null: it has not). */
function houseGone(h: History, d: number): HouseLost | null {
  const S = h.seat!, D = S.decisions, n = D.info?.[d] ?? 0, A = S.ambitionYear ?? []
  const met = n > 0 ? A[A.length - n] ?? -1 : -1 // (newest first: the one asked about here is the n-th from the end)
  return met >= 0 ? houseLost(h, D.polity[d], met, D.year[d]) : null
}
/** lane Y2: who you are, in three sentences: the first card of a throne never said (play-test #5: "Nothing says who you are, what you want or who threatens you"). */
function ambitionSituation(h: History, d: number): string {
  const D = h.seat!.decisions, y = D.year[d], p = D.polity[d], r = reignAt(h, p, y), us = polityWord(h, p)
  const n = Math.round(D.hud?.[d * HUD_N + HUD.Towns] ?? NaN), pop = D.hud?.[d * HUD_N + HUD.Pop] ?? NaN, age = y - (h.polities?.[p]?.foundedYear ?? y)
  const who = r ? `You are ${rulerTitleOf(r)} of ${us}, ${y - r.born} years old.` : `You rule ${us}.`
  const what = Number.isFinite(n) ? ` ${n === 1 ? 'One town answers' : `${n} towns`}${n === 1 ? '' : ' answer'} to you${pop >= 1000 ? `, some ${roundMen(pop)} people` : ''}, in a realm ${age} years old.` : ''
  // lane v8b (AI play-test #8): another house sits there since the last ambition was won: the loss is told, and nobody is congratulated
  const gone = houseGone(h, d)
  if (gone) { const w = houseLostWords(gone); return `${w.how} ${w.passed} ${r ? `You are ${rulerTitleOf(r)} of ${us} now, ${y - r.born} years old, the first of a new house.` : `You rule ${us} for a new house now.`} What the old one won stays in the chronicle. The new one has set itself nothing yet.` }
  if ((D.info?.[d] ?? 0) > 0) return `${who} What your house set out to do is done, and the poets are paid. The young lords want to know what comes next.`
  return `${who}${what} Rulers die and are forgotten by the dozen; the ones who are remembered wanted something. When you die your heir takes up the crown, and this with it. Every card will show how far you have come.`
}

/** lane R4: decision d's realm is at war at its year (its HUD row; the wars table without one). */
function atWarAt(h: History, d: number): boolean {
  const D = h.seat!.decisions
  const r = D.hud && D.hud.length >= (d + 1) * HUD_N ? D.hud[d * HUD_N + HUD.Wars] : NaN
  if (Number.isFinite(r)) return r > 0
  const W = h.wars, p = D.polity[d], y = D.year[d]
  for (let w = 0; w < W.count; w++) if ((W.attacker[w] === p || W.defender[w] === p) && W.startYear[w] <= y && (W.endYear[w] < 0 || W.endYear[w] >= y)) return true
  return false
}

const key0 = (h: History, d: number, option: number): number => h.seat!.decisions.optKey[h.seat!.decisions.optStart[d] + option]
/** "The court expects…": the effect of the option's first order, or the court's own course. */
export function optionExpects(h: History, d: number, option: number): string {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  if (isStoryKind(D.kind[d]) || D.kind[d] === DecisionKind.Rival || D.kind[d] === DecisionKind.Ambition || D.kind[d] === DecisionKind.WarTurn || D.kind[d] === DecisionKind.Reckoning || key0(h, d, option) === SeatOptionKey.FaceDown) return '' // (lane ts0: the story says what is likely itself; lane Y2: so does the rival's card)
  if (D.orderStart[o] === D.orderStart[o + 1]) return COURT_EXPECTS
  const kind = D.orderKind[D.orderStart[o]]
  const n = D.orderStart[o + 1] - D.orderStart[o]
  const info = OK[kind]
  const key = D.optKey[o]
  // (lane N3d: a key that gives an older order other words says only its own (stakes.ts LIKELY): relief is not "an open crisis
  // ends"; Borrow in a war is not "a war chest even in peace"; Purge on a usurper's throne is the old house's men, not a general)
  if (key === SeatOptionKey.SendRelief || key === SeatOptionKey.RewardArmy || key === SeatOptionKey.RecallGeneral) return ''
  // (lane R4: "Refuse the debts" began with Renounce's "The alliance and any marriage tie…"; "Garrison the town" with Fortify's
  // "The town raises walls even without danger"; "Pay the masons" with the whole commission: their stakes line says it alone)
  if (key === SeatOptionKey.RepudiateDebts || key === SeatOptionKey.Crush) return ''
  if (kind === OrderKind.Commission && (D.info?.[d] ?? -1) >= 16) return ''
  if (kind === OrderKind.Borrow && (D.kind[d] === DecisionKind.WarChest || D.kind[d] === DecisionKind.Battle || atWarAt(h, d))) return 'The treasury borrows to pay for the war, if lenders will lend.'
  if (kind === OrderKind.Borrow && D.kind[d] === DecisionKind.Credit) return 'The treasury borrows to cover what it lacks, if lenders will lend.' // (lane R4: not "a war chest even in peace")
  if (kind === OrderKind.Seat) return `The court may move to ${townWord(h, D.orderTarget[D.orderStart[o]], D.year[d])}, if the ruler agrees.` // (lane R4: where)
  if (kind === OrderKind.March) return marchWords(h, d) // lane W1
  if (kind === OrderKind.War && warOptionWords(h, d)) return `War is declared at once, unless a truce or a bond now forbids it, or our levies at the border are hopelessly outmatched. ${warOptionWords(h, d)}` // lane W1: who it would be fought against
  if (kind === OrderKind.War) return 'War is declared at once (unless a truce or a bond now forbids it, or our levies at the border are hopelessly outmatched: then the court only leans toward war), and their allies and protectors may come to their aid.' // (lane R2: a card's war is declared: orders/strike.ts)
  if (kind === OrderKind.Purge && D.kind[d] === DecisionKind.Crisis) return `${capFirst(oldCourt(h, d))}’s captains and friends at court are broken: no one rises against the new throne while it holds, but the army is weaker.`
  return (info?.effect ?? '') + (n > 1 && kind === OrderKind.Quarantine ? ` (${n} ports)` : '')
}

/** The button word of option `option` of decision d. */
export function optionLabel(h: History, d: number, option: number): string {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  if (D.optKey[o] === SeatOptionKey.NameHeir && D.orderStart[o + 1] > D.orderStart[o]) {
    const named = heirOptionLabel(h, d, option) // (lane N3: the heir by name)
    if (named) return named
    const born = D.orderTarget[D.orderStart[o]]
    return `Name the heir born in ${born} (aged ${D.year[d] - born})${option === 0 ? ', the law’s choice' : ''}`
  }
  const plot = netOptionLabel(h, d, option) // lane sn0
  if (plot !== null) return plot
  const told = storyOption(h, d, option) // lane ts0
  if (told !== null) return told.label
  const mine = rivalOption(h, d, option) ?? aimOption(h, d, option) ?? steerOption(h, d, option) ?? reckonOption(h, d, option) // lane Y2, lane Z1, lane Z2
  if (mine !== null) return mine.label
  const quiet = tidingLabel(h, d, D.optKey[o], D.orderStart[o] < D.orderStart[o + 1] ? D.orderTarget[D.orderStart[o]] : -1) // lane v8a
  if (quiet !== null) return quiet
  const hidden = hiddenLabel(h, d, option) // lane R1: the ally, the enemy named
  if (hidden !== null) return hidden
  const asked = seekAllyLabel(h, d, option) // lane W1: the ally by name
  if (asked !== null) return asked
  if (D.kind[d] === DecisionKind.General && D.optKey[o] === SeatOptionKey.Honour) return 'Honour him' // (lane N3: a general, not a treaty)
  if (D.optKey[o] === SeatOptionKey.Commission && D.orderStart[o + 1] > D.orderStart[o]) { // (lane N3c: the work and the town)
    const t = D.orderTarget[D.orderStart[o]]
    if ((D.info?.[d] ?? -1) >= 16) return 'Pay the masons'
    return `Commission ${workWord(D.info?.[d] ?? -1).replace(/^an? /, 'a ')} at ${townWord(h, t, D.year[d])}`
  }
  const info = D.info?.[d] ?? -1
  if (D.kind[d] === DecisionKind.Crisis && D.optKey[o] === SeatOptionKey.Purge) return info < 1000 ? 'Arrest the loudest lords' : 'Purge the old court' // (lane N3d: a usurper's throne; lane Y3: a disputed one)
  const plain = plainLabel(h, d, D.kind[d], D.optKey[o], info) // lane Y3
  if (plain !== null) return plain
  return OPTION_LABEL[D.optKey[o]] ?? 'Choose'
}

/** lane Y3: an option's button said for its own card, where the key's one word ("Endure", "Placate them") says nothing (null: that word). */
function plainLabel(h: History, d: number, kind: number, key: number, info: number): string | null {
  const D = h.seat!.decisions, at = townWord(h, D.subject[d], D.year[d])
  switch (kind) {
    case DecisionKind.Revolt: return key === K.Placate ? (info === 2 || info === 3 ? 'Keep the others with gold' : 'Buy the towns’ calm') : key === K.Ignore ? (info === 2 || info === 3 ? `Let ${at} go` : 'Leave it to the governor') : key === K.Crush ? `Garrison ${at}` : null
    case DecisionKind.Crisis: return key === K.Placate ? 'Pay the lords' : key === K.Endure ? 'Stand firm and wait' : null
    case DecisionKind.FreeTown: return key === K.Grant ? `Offer ${at} a charter` : key === K.MarchOn ? `March on ${at}` : key === K.StayOut ? `Leave ${at} alone` : null
    case DecisionKind.Patronage: return key === K.Levy ? 'Pay them, and tax the towns for it' : key === K.Placate ? 'Give it to the great families' : key === K.Retrench ? (info >= 16 ? 'Send the masons home' : 'Keep the silver') : null
    case DecisionKind.Disaster: return key === K.Endure ? 'Send nothing' : key === K.Levy ? 'Tax the realm for relief' : null
    case DecisionKind.Faith: return key === K.Embrace ? 'Kneel to the new faith' : null
    case DecisionKind.General: return key === K.Ignore ? 'Let them sing' : key === K.Purge ? 'Arrest him' : null
  }
  return null
}

/** A ruler (History.rulers) by name: "Queen Asha", or "the ruler". */
function rulerWord(h: History, r: number): string {
  const x = h.rulers?.[r] as { name?: string } | undefined
  return x?.name ? x.name : 'the ruler'
}

/** The polity ruling settlement id at `year` (its distinct name), from the snapshot. */
function polityAt(h: History, id: number, year: number): string {
  if (id < 0 || id >= h.settlements.length || !h.polity) return 'a realm'
  const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(year / h.snapshotInterval)))
  const p = h.polity[q * S + id]
  return p >= 0 ? polityWord(h, p) : townWord(h, id, year)
}
/** The deciding body of polity p at `year` in the third person ("the elders", "its court"). */
function DECIDER_BODY_AT(h: History, p: number, year: number): string {
  // (a House seat's body is the family; any realm's otherwise, the seat's or an AI's: absentee rulers' blame is told here too)
  const b = h.seat?.seat.kind === SeatKind.House ? deciderChronicle(h, h.seat.seat, year) : deciderNameOf(h, p, year)
  return b === 'its court' || b === DECIDER.court ? 'the court' : b
}

const capFirst = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)

/** The seat in words: "the throne of Tarsa", "House Rilkoik", "the Oreni". */
export function seatWords(h: History): string {
  const S = h.seat
  if (!S) return ''
  const { kind, id } = S.seat
  if (kind === SeatKind.Polity) return `the throne of ${polityWord(h, id)}`
  if (kind === SeatKind.Network) return `the back rooms of ${houseWords(h)}` // lane sn0
  if (kind === SeatKind.House) return `House of ${h.dynasties?.[id]?.name ?? id}`
  return `the ${h.peoples?.[id]?.name ?? 'people'}`
}

export const SEAT_END_WORDS: Record<number, string> = {
  [SeatEnd.Conquered]: 'the realm was conquered',
  [SeatEnd.HouseEnded]: 'the house came to an end',
  [SeatEnd.PeopleGone]: 'the people is no more',
  [SeatEnd.Overthrown]: 'the house was overthrown and holds no throne',
  [SeatEnd.Broken]: 'the last house was shut', // lane sn0
}

/**
 * lane R4: how the seat was lost, in words that agree with the chronicle (play-test #3: "the realm was conquered" while the
 * chronicle read "The Chiefdom of Tidu submits to Rise"): a Polity seat's realm by its PolityEnd and the realm it ended to.
 */
export function seatEndWords(h: History, extra: number): string {
  const S = h.seat
  if (S && extra === SeatEnd.Broken) return netBrokenWords(h) // lane sn0
  if (S && extra === SeatEnd.Overthrown && S.seat.kind === SeatKind.Polity) { const l = S.binds?.filter((x) => x.league >= 0).pop()?.league ?? -1; return `the lords${l >= 0 ? ` of the league of ${l}` : ''} came for the throne, and took it` } // lane Z2
  if (S && extra === SeatEnd.Conquered && S.seat.kind === SeatKind.Polity && S.lostYear >= 0) {
    const i = S.lostYear - 1 - S.seat.from
    const p = i >= 0 && i < S.polityAt.length ? S.polityAt[i] : S.seat.id
    const P = h.polities?.[p]
    const e = h.events.find((x) => x.type === EventType.SeatLost && x.year === S.lostYear)
    const q = e && e.other >= 0 ? polityIdAt(h, e.other, S.lostYear) : -1 // (`other` is the taker's capital)
    const by = q >= 0 && q !== p ? polityWord(h, q) : ''
    switch (P?.endCause) {
      case PolityEnd.Absorbed: return `the realm submitted${by ? ` to ${by}` : ' to a neighbour'} and was absorbed`
      case PolityEnd.Reunified: return `the realm was taken back into ${by || 'a kindred realm'}`
      case PolityEnd.Fragmented: return 'the realm broke apart'
      case PolityEnd.Dwindled: return 'the realm dwindled away'
      case PolityEnd.Conquered: return `the realm was conquered${by ? ` by ${by}` : ''}`
    }
  }
  return SEAT_END_WORDS[extra] ?? 'it ended'
}

// ---------- the Chronicle (hedged) and the Legend (story) of the seat (seat-mode §6.4) ----------
// A Chronicle line never states the player's motive and never says the choice caused the result beyond what the outcome
// records ("seems", "is said to", "the annals record"). The Legend tells it as plain story.

const K = SeatOptionKey
/** lane Z2: the reckoning's answers, [chronicle, legend]. */
const RECKON_PHRASE: Record<number, readonly [string, string]> = {
  [K.OpenChest]: ['{year}: the court of {us} is recorded giving lands and silver to its lords.', '{us} opened its chest, and the lords came with carts.'],
  [K.ArmLevies]: ['{year}: {us} is recorded buying spears in great number.', '{us} turned silver into spears.'],
  [K.Commission]: ['{year}: the court of {us} is recorded hiring masons.', '{us} sent for masons.'],
  [K.TakeLoan]: ['{year}: {us} is recorded borrowing against a fixed day.', '{us} signed for silver, and a day was written under it.'],
  [K.Levy]: ['{year}: with its chest empty, {us} is recorded raising its taxes.', '{us} sent the tax-gatherers out in pairs.'],
  [K.PayLenders]: ['{year}: {us} paid its lenders on the day.', '{us} paid, and the paper was burnt.'],
  [K.GiveCustoms]: ['{year}: the customs of {us} passed to its lenders.', 'Strangers counted the barrels at the gates of {us}.'],
  [K.RepudiateDebts]: ['{year}: {us} did not pay its lenders.', '{us} sent its lenders home with their hats in their hands.'],
  [K.GrantRights]: ['{year}: the lords of {us} obtained a charter of their rights.', 'The lords of {us} got it in writing.'],
  [K.Placate]: ['{year}: the court of {us} is said to have bought its lords out of their league.', 'Gold went out from {us} by night, and seals came off the paper.'],
  [K.FaceDown]: ['{year}: the ruler of {us} is recorded ordering the lords to their estates.', 'Go home, said the ruler of {us}.'],
  [K.Purge]: ['{year}: the leaders of the league in {us} were arrested, or were to have been.', 'There were boots on the stairs in {us}.'],
  [K.Endure]: ['{year}: the court of {us} seems to have let the league stand.', '{us} waited, and counted the seals.'],
  [K.Retrench]: ['{year}: the court of {us} seems to have kept its silver.', '{us} turned the key twice.'],
}
/** The option keys of each DecisionKind (seat-mode §3.5), with [chronicle, legend] templates: {year} {us} {them} {at}. */
export const CHOICE_PHRASES: Record<number, Record<number, readonly [string, string]>> = {
  [DecisionKind.WarOnUs]: {
    [K.FightOn]: ['{year}: when {them} declared war, the court of {us} seems to have resolved to fight; the annals record the levies called out.', 'When {them} came over the border, {us} did not bend. The levies marched.'],
    [K.SuePeace]: ['{year}: when {them} declared war, the court of {us} seems to have sought terms at once; the annals record envoys, not battles.', 'When {them} came, {us} sent salt and silver instead of soldiers.'],
    [K.OfferTribute]: ['{year}: {us} is said to have offered {them} tribute for peace.', '{us} bought peace from {them} with a yearly chest of silver.'],
    [K.SeekAlly]: ['{year}: at war with {them}, {us} is recorded sending envoys for allies.', 'Beset by {them}, {us} looked for friends.'],
  },
  [DecisionKind.Opening]: {
    [K.Strike]: ['{year}: with {them} divided, the court of {us} is said to have chosen war.', '{them} was weak, and {us} struck.'],
    [K.StayOut]: ['{year}: though {them} was in turmoil, {us} seems to have kept its peace.', '{them} bled, and {us} only watched.'],
    [K.OfferMatch]: ['{year}: {us} is said to have offered {them} a marriage while its court was divided.', 'To a {them} in turmoil, {us} offered a bride instead of a sword.'],
    [K.SeekAlly]: ['{year}: eyeing a claim on {them}, {us} is recorded sending envoys for allies first.', '{us} looked for friends before it pressed its claim on {them}.'], // lane R2
  },
  [DecisionKind.Heir]: {
    [K.NameHeir]: ['{year}: the ruler of {us} named an heir; the lords are said to have murmured.', 'The ruler of {us} chose an heir, and the law was made to bend.'],
    [K.LawDecides]: ['{year}: the succession of {us} seems to have been left to the law.', 'The ruler of {us} let the old law choose.'],
  },
  [DecisionKind.Crisis]: {
    [K.Placate]: ['{year}: the court of {us} is said to have bought off its magnates.', 'Gold went out from the treasury of {us}, and the lords fell quiet.'],
    [K.CrushPretender]: ['{year}: {us} is recorded moving against the pretender.', '{us} went after the pretender with fire.'],
    [K.Endure]: ['{year}: the court of {us} seems to have waited the crisis out.', '{us} held its breath and waited.'],
    [K.Reclaim]: ['{year}: the ruler of {us} is said to have taken the power back from those who had ruled in the ruler’s name.', 'The ruler of {us} walked into the council chamber and sat down at its head again.'],
    // lane R4: "Purge the old court" on a usurper's throne (the chronicle had no line: "A choice of the court")
    [K.Purge]: ['{year}: the new ruler of {us} is said to have broken {old}’s friends at court.', 'The new ruler of {us} swept {old}’s men from the court.'],
    // (lane R2: the options of lane N3d's fallen-in-battle card had no phrase)
    [K.SuePeace]: ['{year}: with its ruler dead in the field, {us} seems to have sought terms.', 'Its ruler fallen, {us} sent envoys instead of soldiers.'],
    [K.FaceDown]: ['{year}: the ruler of {us} is recorded ordering the quarrelling lords to their estates.', 'Go home, said the ruler of {us}.'], // lane Z2
    [K.FightOn]: ['{year}: though its ruler had fallen, {us} is said to have fought on.', '{us} buried its ruler and marched again.'],
  },
  [DecisionKind.AllianceMade]: {
    [K.Honour]: ['{year}: {us} kept faith with its new ally {them}, as far as the annals tell.', '{us} gave its word to {them} and kept it.'],
    [K.Renounce]: ['{year}: {us} is said to have renounced its alliance with {them}.', '{us} tore up the treaty with {them}.'],
  },
  [DecisionKind.AllianceSought]: {
    [K.SeekAlly]: ['{year}: {us} is recorded seeking an alliance against a common enemy.', '{us} looked for friends against the coming storm.'],
    [K.Decline]: ['{year}: {us} seems to have chosen to stand alone.', '{us} would stand alone.'],
  },
  [DecisionKind.Overlord]: {
    [K.Pay]: ['{year}: {us} is recorded paying its tribute to {them}.', '{us} paid what {them} asked, and bided its time.'],
    [K.Defy]: ['{year}: {us} stopped paying {them} its tribute; war, as the chroniclers expected, was not far behind.', '{us} sent {them} an empty chest.'],
    [K.KeepPaying]: ['{year}: {us} is recorded still paying {them}, though its envoys spoke of one realm.', '{us} paid on, and waited for {them} to come.'],
    [K.DefyWithAlly]: ['{year}: {us} is said to have sought friends abroad and stopped paying {them} in the same season.', '{us} found a friend and sent {them} an empty chest.'],
    // lane R1: the absorption warning before a great neighbour (Overlord info 7)
    [K.Strike]: ['{year}: rather than bow whole to {them}, {us} is said to have chosen war.', '{us} would not be swallowed by {them}, and struck first.'],
    [K.Fortify]: ['{year}: with {them} pressing on its borders, {us} is recorded raising walls at its capital.', '{us} raised its walls against the shadow of {them}.'],
    [K.SeekAlly]: ['{year}: with {them} pressing on its borders, {us} is recorded seeking allies.', '{us} looked for friends against {them}.'],
    [K.Endure]: ['{year}: {us} seems to have waited, though {them} pressed on its borders.', '{us} waited for {them} to come.'],
  },
  [DecisionKind.Match]: {
    [K.Arrange]: ['{year}: the court of {us} is said to have sought a match with {them}.', '{us} sent envoys to {them} to seek a bride.'], // (lane N3: sought, not made: their court may still say no)
    [K.Decline]: ['{year}: {us} seems to have declined a match with {them}.', '{us} would not marry into {them}.'],
  },
  [DecisionKind.General]: {
    [K.Honour]: ['{year}: the court of {us} heaped honours on its general.', 'The ruler of {us} gave the general gold and a seat at the table.'],
    [K.Purge]: ['{year}: the ruler of {us} moved against the general.', 'The ruler of {us} reached for the general\'s head.'],
    [K.Ignore]: ['{year}: the court of {us} seems to have let the general be.', 'The ruler of {us} let the general be.'],
  },
  [DecisionKind.Plague]: {
    [K.Quarantine]: ['{year}: when {them} came to {at}, the ports of {us} are said to have been closed to ships.', 'When {them} came to {at}, {us} shut its harbours and let no ship in.'],
    [K.MoveCourt]: ['{year}: as {them} raged in {at}, the court of {us} seems to have left the capital.', 'The court of {us} fled {them} and set up its throne elsewhere.'],
    [K.Endure]: ['{year}: {them} reached {at}; the court of {us} is not recorded doing anything against it.', '{them} came to {at}, and {us} endured it.'],
  },
  [DecisionKind.Faith]: {
    [K.Embrace]: ['{year}: the ruler of {us} is said to have turned toward {them}.', 'The ruler of {us} bowed before the altar of {them}.'],
    [K.KeepWays]: ['{year}: the ruler of {us} seems to have kept the old faith, though many had taken up {them}.', 'The ruler of {us} would not kneel to {them}.'],
  },
  [DecisionKind.Revolt]: {
    [K.Placate]: ['{year}: when {them} rose, the court of {us} is said to have offered terms.', '{them} rose, and {us} answered with gifts.'],
    [K.Fortify]: ['{year}: when {them} rose, {us} is recorded raising walls at its capital.', '{them} rose, and {us} raised its walls high.'],
    [K.Crush]: ['{year}: after {them} rose against the crown of {us}, the annals record a garrison sent and walls raised there.', '{them} rose, and {us} walled the town and left soldiers in it.'],
    [K.Ignore]: ['{year}: {them} rose against the crown of {us}; the court is not recorded doing anything more.', '{them} rose, and {us} shrugged.'],
    [K.MarchOn]: ['{year}: when {them} broke away, {us} is said to have sent its levies to take it back.', '{them} broke away, and {us} marched on its gates.'], // lane W1
    [K.Strike]: ['{year}: when {them} broke away, {us} is said to have sent an army after it.', '{them} broke away, and {us} marched to take it back.'], // (lane R1: the breakaway cards' Strike)
  },
  [DecisionKind.Credit]: {
    [K.Borrow]: ['{year}: the treasury of {us} is said to have borrowed.', '{us} borrowed against the future.'],
    [K.Levy]: ['{year}: {us} raised its taxes, the annals record, to grumbling.', '{us} squeezed its towns for coin.'],
    [K.Retrench]: ['{year}: the court of {us} seems to have tightened its belt.', '{us} lived within its means.'],
    [K.RepudiateDebts]: ['{year}: the crown of {us} is said to have refused its debts; the lenders, the annals record, were not repaid.', '{us} burned the bonds and told its lenders to whistle for their silver.'],
  },
  [DecisionKind.Charter]: {
    [K.Grant]: ['{year}: {us} is said to have granted {them} a charter.', '{them} got its charter from {us}.'],
    [K.Refuse]: ['{year}: {us} refused {them} its charter.', '{us} told {them} no.'],
  },
  [DecisionKind.Betrayal]: {
    [K.SeparatePeace]: ['{year}: {us} is said to have made a separate peace, leaving its ally to fight alone.', '{us} made its own peace and left its ally to the wolves.'],
    [K.StandBy]: ['{year}: {us} stood by its ally, as far as the annals tell.', '{us} stood by its friends.'],
  },
  [DecisionKind.Frontier]: {
    [K.Settle]: ['{year}: after the explorers came home to {at}, settlers of {us} are recorded setting out for the new lands.', 'The explorers came home to {at}, and the settlers of {us} followed their tracks.'],
    [K.ExploreOn]: ['{year}: after the explorers came home to {at}, {us} seems to have sent them out again, further.', 'The explorers came home to {at}, and {us} sent them out again.'],
    [K.Stay]: ['{year}: the explorers came home to {at} with news of new lands; {us} is not recorded going there.', 'The explorers told of new lands, and {us} stayed home.'],
  },
  [DecisionKind.Crop]: {
    [K.TakeUp]: ['{year}: {us} is said to have sought out {them}, known from the traders of {at}.', '{us} brought {them} home from {at} and planted it.'],
    [K.Ignore]: ['{year}: {us} seems to have had no use for {them}.', '{us} would not grow {them}.'],
  },
  [DecisionKind.Idea]: {
    [K.Seek]: ['{year}: {us} is said to have sent to {at} to learn {them}.', '{us} sent its cleverest to {at} to learn {them}.'],
    [K.Ignore]: ['{year}: {us} seems to have let {them} pass it by.', '{us} had no use for {them}.'],
  },
  // surfacing (the merged systems' cards)
  [DecisionKind.Default]: {
    [K.Levy]: ['{year}: after the default, {us} raised its taxes, the annals record, to grumbling.', 'The lenders were gone, so {us} turned to its own towns for coin.'],
    [K.RepudiateDebts]: ['{year}: the crown of {us} is said to have refused the rest of its debts.', '{us} burned what bonds were left.'],
    [K.Placate]: ['{year}: the court of {us} is said to have bought quiet with what gold it had.', 'What gold {us} had left went to keep the lords quiet.'],
    [K.Retrench]: ['{year}: the court of {us} seems to have tightened its belt after the default.', '{us} lived within its means.'],
  },
  [DecisionKind.WarChest]: {
    [K.Borrow]: ['{year}: to pay for the war with {them}, the treasury of {us} is said to have borrowed.', '{us} borrowed to pay its soldiers against {them}.'],
    [K.Levy]: ['{year}: {us} raised its taxes for the war with {them}, the annals record.', '{us} squeezed its towns to pay for the war with {them}.'],
    [K.SuePeace]: ['{year}: its soldiers unpaid, {us} seems to have sought terms with {them}.', 'With no coin for its soldiers, {us} sent envoys to {them}.'],
    [K.Retrench]: ['{year}: {us} is not recorded raising money for the war with {them}.', '{us} paid for the war with {them} as it went.'],
    [K.FightOn]: ['{year}: unpaid or not, the levies of {us} are recorded still in the field against {them}.', 'The soldiers of {us} fought on against {them} without their pay.'],
  },
  [DecisionKind.Battle]: {
    [K.SuePeace]: ['{year}: after {them}, the court of {us} seems to have sought terms.', 'Beaten at {them}, {us} asked for peace.'],
    [K.Levy]: ['{year}: after {them}, {us} is recorded raising new levies.', 'Beaten at {them}, {us} raised another army.'],
    [K.RecallGeneral]: ['{year}: after {them}, the ruler of {us} is said to have recalled the beaten general.', 'The general who lost {them} was called home in disgrace.'],
    [K.OfferTerms]: ['{year}: after {them}, {us} seems to have offered terms from strength.', 'Victorious at {them}, {us} offered peace.'],
    [K.RewardArmy]: ['{year}: after {them}, the court of {us} is said to have rewarded its army.', 'The victors of {them} came home to gold.'],
    [K.FightOn]: ['{year}: after {them}, the army of {us} is recorded still in the field.', 'After {them}, {us} fought on.'],
  },
  [DecisionKind.Bluff]: {
    [K.CallBluff]: ['{year}: believing {them} weaker than it showed, {us} is said to have chosen war.', '{us} called the bluff of {them}.'],
    [K.Defy]: ['{year}: believing {them} weaker than it showed, {us} stopped paying its tribute.', '{us} saw through {them} and stopped paying.'],
    [K.StayOut]: ['{year}: though {them} seemed weaker than it showed, {us} kept its peace.', '{us} knew {them} was bluffing, and let it be.'],
    [K.Levy]: ['{year}: its show of strength seen through by {them}, {us} is recorded raising real levies.', 'Caught bluffing, {us} made its musters real.'],
    [K.Fortify]: ['{year}: its bluff seen through by {them}, {us} raised walls at its capital.', 'Caught bluffing, {us} built walls instead.'],
    [K.SeekAlly]: ['{year}: its bluff seen through by {them}, {us} looked for allies.', 'Caught bluffing, {us} went looking for friends.'],
    [K.Endure]: ['{year}: its bluff seen through by {them}, {us} is not recorded doing anything.', '{us} was caught bluffing, and waited.'],
  },
  [DecisionKind.Intelligence]: {
    [K.SeekAlly]: ['{year}: warned of {them}, {us} is recorded seeking allies of its own.', 'Warned of {them}, {us} looked for friends.'],
    [K.Strike]: ['{year}: its spies caught, {them} found {us} at war with it, the annals say.', '{us} answered the spies of {them} with an army.'],
    [K.Renounce]: ['{year}: its spies caught, {us} is said to have renounced its bond with {them}.', '{us} tore up its treaty with {them}.'],
    [K.Fortify]: ['{year}: warned of {them}, {us} raised walls at its capital.', 'Warned of {them}, {us} built walls.'],
    [K.Ignore]: ['{year}: warned of {them}, the court of {us} seems to have done nothing.', '{us} heard the report on {them} and shrugged.'],
  },
  [DecisionKind.Disaster]: {
    [K.SendRelief]: ['{year}: after {them} struck {at}, the court of {us} is said to have sent relief.', 'When {them} struck {at}, grain and silver went out from the crown of {us}.'],
    [K.Levy]: ['{year}: after {them} struck {at}, {us} still raised its taxes, the annals record.', 'Even after {them}, {us} took its taxes.'],
    [K.MoveCourt]: ['{year}: after {them} struck {at}, the court of {us} seems to have left the capital.', 'The court of {us} fled the ruins of {at}.'],
    [K.Endure]: ['{year}: {them} struck {at}; the court of {us} is not recorded sending help.', '{at} buried its dead alone.'],
  },
  [DecisionKind.AllyCalls]: {
    [K.JoinWar]: ['{year}: {us} is said to have marched beside its ally {them}.', '{us} kept its oath and marched with {them}.'],
    [K.Renounce]: ['{year}: called to war by {them}, {us} renounced the alliance instead.', '{us} broke its oath to {them}.'],
    [K.StayOut]: ['{year}: called to war by its ally {them}, {us} seems to have stayed home.', '{us} let {them} fight alone.'],
  },
  [DecisionKind.Betrayed]: {
    [K.Avenge]: ['{year}: deserted by {them}, {us} is said to have turned its armies on its old ally.', '{us} paid {them} back for its treachery.'],
    [K.SeekAlly]: ['{year}: deserted by {them}, {us} is recorded seeking new allies.', 'Betrayed by {them}, {us} found other friends.'],
    [K.Endure]: ['{year}: deserted by {them}, {us} seems to have swallowed the wrong.', '{us} remembered what {them} did, and waited.'],
  },
  [DecisionKind.Commune]: {
    [K.Strike]: ['{year}: when {them} broke free, {us} is said to have sent an army to take it back.', '{us} would not let {them} go.'],
    [K.SeekAlly]: ['{year}: {us} seems to have made terms with the free city of {them}.', '{us} let {them} go, and made a friend of it.'],
    [K.StayOut]: ['{year}: {them} broke free of {us}; the crown is not recorded acting.', '{them} went free, and {us} let it.'],
  },
  [DecisionKind.ColdWar]: {
    [K.SeekAlly]: ['{year}: in its cold war with {them}, {us} is recorded seeking allies.', 'Against {them}, {us} gathered friends.'],
    [K.Levy]: ['{year}: in its cold war with {them}, {us} raised its taxes for arms.', '{us} armed against {them}.'],
    [K.Fortify]: ['{year}: in its cold war with {them}, {us} raised walls at its capital.', '{us} built walls against {them}.'],
    [K.Endure]: ['{year}: in its cold war with {them}, {us} seems to have waited.', '{us} watched {them}, and waited.'],
  },
  [DecisionKind.Houses]: {
    [K.Placate]: ['{year}: with {them} backing a side, the court of {us} is said to have bought off the magnates.', '{us} outbid {them} for the lords.'],
    [K.Fortify]: ['{year}: with {them} backing a side, {us} raised walls at its capital.', '{us} built walls against the money of {them}.'],
    [K.Ignore]: ['{year}: {them} backed a side in the civil war of {us}; the court seems to have let it be.', '{us} let {them} bet as it liked.'],
  },
  // lane N3c
  // lane R5
  [DecisionKind.Recall]: {
    [K.RecallVictor]: ['{year}: the court of {us} is said to have called {them} home while he was winning.', 'The riders came with the order, and {them} turned his army for home with the enemy’s capital in sight.'],
    [K.LetHimFinish]: ['{year}: the court of {us} seems to have let {them} fight on.', 'The ruler of {us} let {them} finish what he had begun.'],
  },
  // lane W1
  [DecisionKind.FreeTown]: {
    [K.Grant]: ['{year}: {us} is said to have offered the free town of {them} a charter, with walls and silver.', '{us} sent {them} a charter and a chest of silver instead of an army.'], // lane Y3
    [K.MarchOn]: ['{year}: the levies of {us} are recorded marching on the free town of {them}.', '{them} paid no crown, and {us} sent its levies to change that.'],
    [K.StayOut]: ['{year}: {us} seems to have left the free town of {them} in peace.', '{us} looked at the walls of {them}, and went home.'],
  },
  [DecisionKind.Patronage]: {
    [K.Levy]: ['{year}: the crown of {us} is said to have paid the masons of {them} and raised its taxes to do it.', 'The masons of {them} were paid, and the towns of {us} paid for them.'], // lane Y3
    [K.Placate]: ['{year}: its treasury full, the court of {us} is said to have been generous to its great families.', '{us} had silver to spare, and its great families helped it spare it.'],
    [K.Commission]: ['{year}: the crown of {us} is said to have paid masons for a great work at {them}.', 'The crown of {us} sent its coin and its masons to {them}, to build something that would outlast it.'],
    [K.Retrench]: ['{year}: the court of {us} seems to have kept its coin.', '{us} kept its gold in the vaults.'],
  },
}

// lane Y2: the ambition's and the rival's options as the tables know them (the lines told are throne/ambition.ts's and throne/rival.ts's own: choiceWords)
Object.assign(CHOICE_PHRASES, {
  [DecisionKind.Ambition]: Object.fromEntries([K.AimEndure, K.AimUnify, K.AimFaith, K.AimRiches, K.AimUnion, K.AimMonument].map((k) => [k, ['{year}: the court of {us} is said to have set itself one great aim.', '{us} chose what it would be remembered for.']])),
  [DecisionKind.Reckoning]: Object.fromEntries([K.OpenChest, K.ArmLevies, K.Commission, K.TakeLoan, K.Levy, K.PayLenders, K.GiveCustoms, K.RepudiateDebts, K.GrantRights, K.Placate, K.FaceDown, K.Purge, K.Endure, K.Retrench].map((k) => [k, RECKON_PHRASE[k]])), // lane Z2
  [DecisionKind.WarTurn]: Object.fromEntries([K.PressOn, K.SeekTerms, K.ChangeCaptain, K.HoldLine, K.HireMen, K.Borrow, K.RansomOurs, K.SellTheirs].map((k) => [k, ['{year}: the court of {us} is recorded giving orders for its war with {them}.', '{us} took its war with {them} in hand.']])), // lane Z1
  [DecisionKind.Tidings]: Object.fromEntries([K.OfferMatch, K.SeekAlly, K.Strike, K.Commission, K.ArmLevies, K.OpenChest, K.Crush, K.Fortify, K.Placate, K.Levy, K.MoveCourt, K.Quarantine, K.Settle, K.ExploreOn, K.Stay, K.StayOut, K.Ignore, K.AskTown, K.BuyTown, K.HoldFair, K.LowerTolls, K.NewAim, K.TakeSilver, K.MendPeace, K.PayWidows, K.MarchOn, K.Embrace, K.TakeLoan].map((k) => [k, ['{year}: in a quiet year the court of {us} is recorded giving an order.', '{us} used a quiet year.']])), // lane v8a
  [DecisionKind.Rival]: Object.fromEntries([K.YieldTown, K.PayRival, K.OfferMatch, K.Refuse, K.Reprisal, K.Fortify, K.Crush, K.Levy, K.SeekAlly, K.Strike, K.MarchOn, K.Placate, K.Endure].map((k) => [k, ['{year}: the court of {us} is recorded giving its rival an answer.', '{us} answered its rival.']])),
})

/** lane R2: the Opening of a weak neighbour or a claim to press (no turmoil: "while its court was divided" was the crisis's words). */
const OPENING_STATE_PHRASES: Record<number, readonly [string, string]> = {
  [K.Strike]: ['{year}: the court of {us} is said to have chosen war on {them}, to press its claims.', '{us} pressed its claim on {them} with the sword.'],
  [K.StayOut]: ['{year}: though the war party urged it, {us} seems to have kept its peace with {them}.', '{us} could have gone to war with {them}, and did not.'],
  [K.OfferMatch]: ['{year}: {us} is said to have offered {them} a marriage instead of a war.', '{us} offered {them} a bride instead of a sword.'],
}

/** The words of a decision's choice: [chronicle, legend] filled for decision d and option `option` (null: no phrase). */
export function choiceWords(h: History, d: number, option: number, legend: boolean, deferred = false): string | null {
  const D = h.seat?.decisions
  if (!D || d < 0 || d >= D.count) return null
  const key = D.optKey[D.optStart[d] + option]
  if (isNetKind(D.kind[d])) return netChoiceWords(h, d, option, deferred) // lane sn0
  const tale = storyOption(h, d, option) ?? rivalOption(h, d, option) ?? steerOption(h, d, option) ?? (aimOption(h, d, option) ? { label: `Set the reign on one thing: ${aimOption(h, d, option)!.label.toLowerCase()}` } : null) // lane ts0: a story's choice in its own words; lane Y2
  if (tale !== null) {
    const what = tale.label.charAt(0).toLowerCase() + tale.label.slice(1), realm = polityWord(h, D.polity[d])
    const said = legend ? `In ${realm} the choice was to ${what}` : `The court of ${realm} is said to have chosen to ${what}`
    return `${said}${deferred ? `; the ruler left the matter to ${deciderChronicle(h, h.seat!.seat, D.year[d])}` : ''}.`
  }
  const oi = D.kind[d] === DecisionKind.Opening ? D.info?.[d] ?? -1 : -1
  const t = (oi === 1 || claimAdvOf(oi) >= 0 ? OPENING_STATE_PHRASES[key] : undefined) ?? CHOICE_PHRASES[D.kind[d]]?.[key] // (lane R2)
  if (!t) return null
  const y = D.year[d]
  const us = D.polity[d] >= 0 ? polityWord(h, D.polity[d]) : `the ${h.peoples?.[h.seat!.peopleAt[y - h.seat!.seat.from]]?.name ?? 'people'}`
  const vars: Record<string, string> = { year: String(y + 1), us, them: subjectWord(h, D.kind[d], D.subject[d], y, D.polity[d]), at: townWord(h, D.place[d], y), old: D.kind[d] === DecisionKind.Crisis ? oldCourt(h, d) : '' }
  // (lane N3: the chronicle dates its own lines: no "702 · 702:"; the year is said only in the legend's prose)
  let line = (legend ? t[1] : t[0].replace(/^\{year\}: /, '')).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')
  if (deferred) {
    // (a matter left to the deciding body: who decided, and on a divisive one who bore the blame)
    const body = deciderChronicle(h, h.seat!.seat, y)
    line = legend ? `${line.replace(/\.$/, '')}; but it was ${body === 'its court' ? 'the court' : body} that chose, not the ruler.` : `${line.replace(/\.$/, '')}; the ruler left the matter to ${body}.`
  }
  return line.charAt(0).toUpperCase() + line.slice(1)
}

/** A decision as a fact (for the sagas): its year, kind, the option key chosen (-1: no card answered) and the line in each register. */
export interface DecisionFact { d: number; year: number; kind: number; key: number; chronicle: string; legend: string }

/** The decisions the player answered for polity p (the seat's polity then) up to year Y, in order. */
export function seatDecisionFacts(h: History, p: number, Y: number): DecisionFact[] {
  const D = h.seat?.decisions
  const out: DecisionFact[] = []
  if (!D) return out
  for (let d = 0; d < D.count; d++) {
    if (D.year[d] >= Y || D.polity[d] !== p || D.chosen[d] < 0) continue
    const o = D.chosen[d]
    const df = D.deferred?.[d] === 1
    out.push({ d, year: D.year[d], kind: D.kind[d], key: D.optKey[D.optStart[d] + o], chronicle: choiceWords(h, d, o, false, df) ?? '', legend: choiceWords(h, d, o, true, df) ?? '' })
  }
  return out
}

/**
 * lane R4: a Purge order given in `year` by polity p came from a usurper's throne (a Crisis card's "Purge the old court"), not a
 * general's card: a seat decision of p of that kind answered with Purge the year before (orders act the year after the card).
 */
export function crisisPurgeAt(h: History, p: number, year: number): boolean {
  return crisisPurge(h, p, year) >= 0
}
/** lane W4: whose friends that purge broke: "the old house", or "the old ruler" when the throne stayed in the house. */
export const purgedCourt = (h: History, p: number, year: number): string => { const d = crisisPurge(h, p, year); return d >= 0 ? oldCourt(h, d) : 'the old house' }
/** Merge r5: whether realm p's purge of `year` was of a general: any but one a throne story ordered whose card was not about a captain (T2, T12, T15 are). */
function purgeOfGeneral(h: History, p: number, year: number): boolean {
  const D = h.seat?.decisions
  if (!D) return true
  for (let d = 0; d < D.count; d++) {
    if (D.polity[d] !== p || !isStoryKind(D.kind[d]) || D.chosen[d] < 0 || (D.year[d] !== year - 1 && D.year[d] !== year)) continue
    const o = D.optStart[d] + D.chosen[d]
    for (let k = D.orderStart[o]; k < D.orderStart[o + 1]; k++) if (D.orderKind[k] === OrderKind.Purge) return [2, 12, 15].includes(storyAt(h, d)?.def.id ?? -1)
  }
  return true
}
function crisisPurge(h: History, p: number, year: number): number {
  const D = h.seat?.decisions
  if (!D) return -1
  for (let d = 0; d < D.count; d++) {
    if (D.polity[d] !== p || D.kind[d] !== DecisionKind.Crisis || D.chosen[d] < 0 || (D.year[d] !== year - 1 && D.year[d] !== year)) continue
    if (D.optKey[D.optStart[d] + D.chosen[d]] === SeatOptionKey.Purge) return d
  }
  return -1
}

/** Whether an event type is a seat event (270-279). */
export const isSeatEvent = (t: number): boolean => (t >= 270 && t <= 279) || (t >= 182 && t <= 184) || (t >= 473 && t <= 476) || t === EventType.NetCrackdown

/** Chronicle line of a seat event (270-273; the court kinds' events with their steps). */
export function describeSeatEvent(h: History, e: { year: number; type: number; settlement: number; other: number; value: number; extra?: number }): string | null {
  if (!isSeatEvent(e.type)) return null
  const at = townWord(h, e.settlement, e.year)
  if (e.type === EventType.TermsSigned) return `${capFirst(at)} signs terms with ${townWord(h, e.other, e.year)}: the war is over` // lane Z1
  if (e.type >= EventType.RivalRose) { // lane Y2
    const x = h.seat?.rivals?.[e.value]
    if (!x) return `At ${at}, a quarrel with the realm`
    if (e.type === EventType.RivalRose) return `${capFirst(rivalWho(h, x, e.year).full)} is said to have set ${x.female ? 'her' : 'him'}self against ${polityWord(h, x.us)}`
    if (e.type === EventType.RivalEnded) return `The quarrel of ${polityWord(h, x.us)} and ${rivalWho(h, x, e.year).full} ends`
    const l = x.log.find((y) => y.year === e.year && y.act === e.extra)
    return l ? capFirst(rivalDeed(h, x, l).replace(/\bour riders\b/, `the riders of ${polityWord(h, x.us)}`).replace(/\bour border\b/, 'the border').replace(/\bour crown\b/, 'the crown').replace(/^we /, `${polityWord(h, x.us)} `).replace('what we paid', 'what was paid').replace('likes us no better', `has no love for ${polityWord(h, x.us)}`)) : `At ${at}, a quarrel with the realm`
  }
  switch (e.type) {
    case 270: return `The player takes ${seatWords(h) || 'a seat'}${e.settlement >= 0 ? `, ruling from ${at}` : ''}`
    case 271: return `The seat passes to ${polityWord(h, e.value)}, ruled from ${at}`
    case 272: return `The seat is lost: ${seatEndWords(h, e.extra ?? 0)}`
    case EventType.NetCrackdown: return `The authorities of ${polityWord(h, e.value)} shut ${(e.extra ?? 0) === 1 ? 'a house' : `${e.extra ?? 0} houses`} and arrested the keepers; it was said they answered to one master` // lane sn0
    case 273: return `${capFirst(AMBITION_WORDS[e.value] ?? 'An ambition')} is achieved, ${e.extra ?? 0} years after the seat was taken`
    case 274: return `The ruler of ${polityAt(h, e.settlement, e.year)} names an heir, born in ${e.extra ?? '?'}`
    case 275: return `The court of ${polityAt(h, e.settlement, e.year)} is said to have bought off its restive lords`
    case 276: {
      // (lane R4: the purge of a usurper's old court is not of "the general")
      if (crisisPurgeAt(h, e.value, e.year)) return (e.extra ?? 0) === 1 ? `The ruler of ${polityWord(h, e.value)} moved against ${purgedCourt(h, e.value, e.year)}’s friends at court, who seem to have struck first` : `The ruler of ${polityWord(h, e.value)} breaks ${purgedCourt(h, e.value, e.year)}’s friends at court`
      // (merge r5: a story's purge is of whoever the card was about: a general only in the captains' stories)
      if (!purgeOfGeneral(h, e.value, e.year)) return (e.extra ?? 0) === 1 ? `The ruler of ${polityWord(h, e.value)} moved against a rival at court, whose friends seem to have struck first` : `The ruler of ${polityWord(h, e.value)} breaks a rival at court`
      return (e.extra ?? 0) === 1 ? `The ruler of ${polityWord(h, e.value)} moved against the general, who seems to have struck first` : `The ruler of ${polityWord(h, e.value)} purges a too-popular general`
    }
    case 277: return `${capFirst(polityAt(h, e.settlement, e.year))} renounces its ${(e.extra ?? 0) % 16 === 2 ? 'alliance' : (e.extra ?? 0) % 16 === 3 ? 'marriage tie' : 'bond'} with ${polityWord(h, e.value)}`
    case 278: return `${capFirst(polityAt(h, e.settlement, e.year))} buys peace from ${polityAt(h, e.other, e.year)} with ${e.extra ?? 0} years of tribute`
    case 279: return `The crown of ${polityWord(h, e.value)} raises an extraordinary levy on its towns`
    case 182: return `It was said that in ${polityWord(h, e.value)} ${DECIDER_BODY_AT(h, e.value, e.year)} ruled in all but name`
    case 183: return (e.extra ?? 0) === 1 ? `The ruler of ${polityWord(h, e.value)} took the power back from ${DECIDER_BODY_AT(h, e.value, e.year)}, at some risk to the throne` : `The ruler of ${polityWord(h, e.value)} seems to have ruled again in person`
    case 184: return `${capFirst(DECIDER_BODY_AT(h, e.value, e.year))} of ${polityWord(h, e.value)} bore the blame for ${(e.extra ?? 0) === 100 ? 'a lost war' : (e.extra ?? 0) === 101 ? 'the crown’s default' : (DK[e.extra ?? -1]?.label ?? 'a hard matter').toLowerCase()}` // (100, 101: absentee, an AI court's blame)
  }
  return `At ${at}, a matter of the seat`
}

export const AMBITION_WORDS: Record<number, string> = {
  0: 'to endure', 1: 'to unify the land', 2: 'a faith of the realm', 3: 'the richest realm', 4: 'two crowns at once', 5: 'a great monument',
}

/** The Choice order's story (the Nudge list and the chronicle): the decision's phrase in the chronicle register. */
export function choiceStory(h: History, target: number): string {
  if (target < 0) return 'A choice of the court'
  const d = Math.floor(target / 8), x = target % 8
  if (x === DEFER_OPTIONS.defer) return choiceWords(h, d, h.seat?.decisions.courtPick[d] ?? 0, false, true) ?? 'A matter left to the court'
  if (x === DEFER_OPTIONS.reclaim) return `The ruler of ${h.seat ? polityWord(h, h.seat.decisions.polity[d] ?? -1) : 'the realm'} took the power back`
  return choiceWords(h, d, x, false) ?? 'A choice of the court'
}

// ---------- option cards (decisionCard.ts): the type tag, the tint and the corner badge of each option ----------

/** Tints of the option cards (seat.css --seat-tint-*), by the kind of thing an option does. */
export type OptionTint = 'war' | 'diplomacy' | 'court' | 'coin' | 'faith' | 'works' | 'discovery'
/** Per order kind: [type tag, tint, corner badge (what it costs or risks, in a word or a number)]. */
const OPTION_KIND: Record<number, readonly [string, OptionTint, string]> = {
  [OrderKind.War]: ['War', 'war', 'War'],
  [OrderKind.Peace]: ['Diplomacy', 'diplomacy', 'Terms'],
  [OrderKind.Submit]: ['Diplomacy', 'coin', 'Tribute'],
  [OrderKind.Ally]: ['Diplomacy', 'diplomacy', 'Ally'],
  [OrderKind.Marry]: ['Diplomacy', 'diplomacy', 'Match'],
  [OrderKind.Repudiate]: ['Diplomacy', 'war', 'Grudge'],
  [OrderKind.Defy]: ['Diplomacy', 'war', 'War risk'],
  [OrderKind.Betray]: ['Diplomacy', 'war', 'Grudge'],
  [OrderKind.Designate]: ['Court', 'court', 'Heir'],
  [OrderKind.Placate]: ['Court', 'coin', '−½ yr revenue'], // (lane Y3: what the order takes with a treasury, SEAT.placateR; it said −15% gold)
  [OrderKind.Purge]: ['Court', 'war', 'Risk'],
  [OrderKind.Borrow]: ['Coin', 'coin', 'Debt'],
  [OrderKind.Levy]: ['Coin', 'coin', 'Unrest'],
  [OrderKind.Faith]: ['Faith', 'faith', 'Faith'],
  [OrderKind.Fortify]: ['Works', 'works', 'Walls'],
  [OrderKind.Quarantine]: ['Works', 'works', 'Ports'],
  [OrderKind.Seat]: ['Court', 'court', 'Capital'],
  [OrderKind.Settle]: ['Discovery', 'discovery', 'Settlers'],
  [OrderKind.Explore]: ['Discovery', 'discovery', 'Explorers'],
  [OrderKind.Crop]: ['Discovery', 'discovery', 'Fields'],
  [OrderKind.Idea]: ['Discovery', 'discovery', 'Learning'],
  [OrderKind.Commission]: ['Works', 'works', `−${SEAT.commissionDown} yrs revenue`], // lane N3c
  [OrderKind.Recall]: ['Court', 'court', 'Peace likely'], // lane R5
  [OrderKind.March]: ['War', 'war', 'March'], // lane W1
  [OrderKind.ExileRises]: ['War', 'war', 'Risk'], // lane tsB
  [OrderKind.ExileHome]: ['Court', 'court', 'Heir'], // lane tsB
  [OrderKind.Cause]: ['Ambition', 'court', ''], // lane v11
  [OrderKind.Command]: ['Command', 'court', 'Authority'], [OrderKind.Purse]: ['Coin', 'coin', 'Revenue'], [OrderKind.Rights]: ['Court', 'court', 'Rights'], // lane Z2
  [OrderKind.Terms]: ['Diplomacy', 'diplomacy', 'Peace'], [OrderKind.Captain]: ['War', 'war', 'New captain'], [OrderKind.HoldLine]: ['War', 'works', 'Line'], [OrderKind.HireMen]: ['Coin', 'coin', 'Revenue'], [OrderKind.Captive]: ['Coin', 'coin', 'Ransom'], // lane Z1
  [OrderKind.BuyPeace]: ['Coin', 'coin', 'Revenue'], [OrderKind.CedeTown]: ['Diplomacy', 'court', '−1 town'], [OrderKind.Dowry]: ['Diplomacy', 'diplomacy', 'Dowry'], [OrderKind.Reprisal]: ['War', 'war', 'Raid'], // lane Y2
}

const AIM_TINT: Record<number, OptionTint> = { [K.AimUnify]: 'war', [K.AimFaith]: 'faith', [K.AimRiches]: 'coin', [K.AimUnion]: 'diplomacy', [K.AimMonument]: 'works' } // lane Y2
/** The option's card face: type tag, tint, badge text (the court's own course: "Court"). */
export function optionMeta(h: History, d: number, option: number): { tag: string; tint: OptionTint; badge: string; key: number; court: boolean } {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  const key = D.optKey[o]
  const mine = rivalOption(h, d, option) ?? steerOption(h, d, option) ?? reckonOption(h, d, option) // lane Y2, lane Z1, lane Z2
  if (mine !== null) return { tag: mine.tag, tint: mine.tint, badge: mine.badge, key, court: D.orderStart[o] === D.orderStart[o + 1] }
  if (D.kind[d] === DecisionKind.Ambition) return { tag: 'Ambition', tint: AIM_TINT[key] ?? 'court', badge: aimOption(h, d, option)?.badge ?? '', key, court: false }
  if (storyDeed(h, d, option)) return { tag: 'Court', tint: 'court', badge: 'Risk', key, court: false } // lane ts0
  if (D.orderStart[o] === D.orderStart[o + 1]) return { tag: 'Court', tint: 'court', badge: key === K.FightOn && D.kind[d] === DecisionKind.WarOnUs && bindAt(h, d) ? warCostBadge(false) : 'Wait', key, court: true } // (merge v7: a war is paid for every year)
  const kind = D.orderKind[D.orderStart[o]]
  const n = D.orderStart[o + 1] - D.orderStart[o]
  const m = OPTION_KIND[kind] ?? ['Court', 'court', '']
  let badge = m[2]
  if (kind === OrderKind.Quarantine) badge = `${n} port${n > 1 ? 's' : ''}`
  if (kind === OrderKind.Repudiate && D.orderTarget[D.orderStart[o]] === D.orderActor[D.orderStart[o]]) badge = 'Credit'
  if (kind === OrderKind.Commission && D.kind[d] !== DecisionKind.Tidings && (D.info?.[d] ?? -1) >= 16) badge = askBadge(masonsAskYears(h, d)) // (lane R4: the masons' ask, not the commission's 2 years; lane W4: the sum the text names)
  const b = bindAt(h, d) // lane Z2 (link version 7): the badge is the price
  if (b && D.info) {
    const k = D.kind[d]
    if (kind === OrderKind.War) badge = warCostBadge(true)
    if (kind === OrderKind.Placate) badge = sumBadge(paysLords(k) ? b.price : SEAT.placateR) // (merge v7: as the order takes it, seat/bind.ts bindPay: a story's price is its own)
    if (kind === OrderKind.Designate && isStoryKind(k)) badge = /Authority [−+]\d+/.exec(storyAuthority(h, d, option))?.[0] ?? m[2] // (merge v7: a story's own price; the law's is not taken there, seat/bind.ts bindChoice)
    else if (kind === OrderKind.Designate) badge = D.orderTarget[D.orderStart[o]] === D.info[d] ? sumBadge(oathOf(b.price)) : `Authority −${BIND.law}`
    if (kind === OrderKind.Purse && D.kind[d] === DecisionKind.Tidings) badge = key === K.TakeLoan ? sumBadge(BIND.loan, '+') : sumBadge(key === K.OpenChest ? BIND.open : BIND.arm) // lane v8a, lane v11
    if (kind === OrderKind.Fortify && key === SeatOptionKey.Grant) badge = sumBadge(BIND.charter)
  }
  if (kind === OrderKind.Cause) badge = causeBadge(h, d, option) ?? badge // lane v11
  return { tag: m[0], tint: m[1], badge, key, court: false }
}
