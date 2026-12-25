// seat: the tunables of seat mode (seat-mode §3.7). Every value is a design default to tune with the stats harness (seat
// step 14), not a historical estimate.
import { DECISION_KIND_COUNT, DecisionKind, SeatOptionKey } from '../../../contract.ts'

const cool = new Int32Array(DECISION_KIND_COUNT) // (every registered kind: a kind past the table would be dropped)
// (years before the same kind may come again; 0: whenever it happens)
cool[DecisionKind.WarOnUs] = 0
cool[DecisionKind.Opening] = 20 // (lane R2: was 25; the state lever is checked every year now)
cool[DecisionKind.Heir] = 35 // (lane R2: was 20; the succession was 28% of the play-test's cards)
cool[DecisionKind.Crisis] = 0
cool[DecisionKind.AllianceMade] = 30
cool[DecisionKind.AllianceSought] = 30
cool[DecisionKind.Overlord] = 30
cool[DecisionKind.Match] = 25
cool[DecisionKind.General] = 15
cool[DecisionKind.Plague] = 0 // (once per epidemic instead)
cool[DecisionKind.Faith] = 40
cool[DecisionKind.Revolt] = 40 // (lane N3: was 25; revolts were a fifth of all cards)
cool[DecisionKind.Credit] = 20
cool[DecisionKind.Charter] = 30
cool[DecisionKind.Betrayal] = 20
cool[DecisionKind.Frontier] = 30
cool[DecisionKind.Crop] = 30
cool[DecisionKind.Idea] = 30
// surfacing (EVALUATION §4 Lane 1): the merged systems' cards
cool[DecisionKind.Default] = 10
cool[DecisionKind.WarChest] = 15
cool[DecisionKind.Battle] = 8
cool[DecisionKind.Bluff] = 15
cool[DecisionKind.Intelligence] = 15
cool[DecisionKind.Disaster] = 10
cool[DecisionKind.AllyCalls] = 15
cool[DecisionKind.Betrayed] = 20
cool[DecisionKind.Commune] = 20
cool[DecisionKind.ColdWar] = 30
cool[DecisionKind.Houses] = 20
cool[DecisionKind.Patronage] = 40 // lane N3c
cool[DecisionKind.Recall] = 10 // lane R5
cool[DecisionKind.WarTurn] = 0 // lane Z1 (seat/steer.ts keeps its own time)
cool[DecisionKind.Reckoning] = 0 // lane Z2 (seat/bind.ts keeps its own time)
cool[DecisionKind.Tidings] = 0 // lane v8a (seat/quiet.ts keeps its own time)
cool[DecisionKind.Ambition] = 0; cool[DecisionKind.Rival] = 0 // lane Y2 (seat/goals.ts, seat/rival.ts keep their own time)
cool[DecisionKind.FreeTown] = 40 // lane W1 (20 there: 12 to 19 of these cards in 300 years; raised at the round-4 merge)

export const SEAT = {
  // at most maxCards decisions a year (by PRIORITY), none within minGap years of the last one unless urgent
  maxCards: 2,
  minGap: 4,
  // the worker posts the History at least every maxRun years even without a decision
  maxRun: 50,
  cool,
  // Opening: the realm's advantage at the border over a weak neighbour (polity/war.ts advantage)
  openAdv: 1.2,
  // Frontier: an expedition's news of at least frontierCells newly known cells
  frontierCells: 20,
  // Frontier: a settle target has no town within frontierClear hops
  frontierClear: 3,
  // Faith: a universal faith holding at least faithShare of the realm's people
  faithShare: 0.25,
  // Plague: quarantine at most plagueQuarantine ports (largest first); move the court to a town of >= seatShare of the capital
  plagueQuarantine: 3,
  // Heir: the ruler is old (age from the birth year only), or the succession may well be contested
  oldAge: 60, // (lane N3: was 58)
  heirContest: 0.45, // (lane N3: was 0.25; with short reigns the Heir card was 40% of all cards; lane R2: was 0.35, still 28%: seed 61343's
  // contest stays 0.25-0.47 for 300 years (runs/r2/tools/probe-heir.ts), so every reign got the card)
  // General: a throne whose yearly overthrow chance is at least riseX, at war or with a war lost in the last generalLost years
  riseX: 0.015,
  generalLost: 10,
  // Overlord: the card comes again every overlordEvery years while the realm is a vassal or tributary
  overlordEvery: 30,
  // Match: an heir of the realm aged matchAge[0]..matchAge[1]
  matchAge: [14, 30] as readonly number[],
  // Betrayal: the realm, an ally in an alliance war, is worn (exhaustion >= betrayCase; a proxy for the oath calculus' case)
  betrayCase: 0.5,
  // Credit: the crown's need (finance finNeed) at least creditNeed (surfacing lane: 0.5 needed war and heavy debt together, and
  // never came in 100 seated years; 0.4 is debt, arrears or a recent default, or a war with some debt)
  creditNeed: 0.4,
  // Battle: a battle of the realm's army with at least battleMen men on both sides together (the armies of 800-1000 field a few
  // hundred to a few thousand; the kind's cooldown keeps it to one card a war season)
  battleMen: 300,
  // Disaster: a shock that killed at least disasterDead of the realm's people (or destroyed a town; a great flood of a city kills 250-450)
  disasterDead: 200,
  // ---- the court kinds' orders (orders/seatOrders.ts, orders/hooks.ts; seat-mode §3.6) ----
  // Repudiate: the rivalry with the renounced rises by renounceR; with oaths, an AllyBetrayed grievance at renounceGrief of its weight
  renounceR: 0.25,
  renounceGrief: 0.5,
  // Submit: a yearly chance (orders' stream) that the enemy accepts tribute for peace, once the war is peace-after years old
  submitChance: 0.35,
  // Ally: an ordered pair's threat test reads ALLIANCE.threat * allyThreat; the alliance chance times allyMul (C7 order factor)
  allyThreat: 0.6,
  allyMul: 4,
  // Marry: a refused match may still be agreed with chance marryConsent * (1 - rivalry) (orders' stream); the rivalry test is waived
  marryConsent: 0.6,
  // Designate: the contest chance times designateLaw when the designee is the law's own pick, designateOver when not
  designateLaw: 0.6,
  designateOver: 1.6,
  // Placate: costs placateCost of the capital's wealth (with finance: placateR * R° from the treasury); overthrow times placateMul
  // while in force (C3 order factor); member unrest times placateUnrest once
  placateCost: 0.15,
  placateR: 0.5,
  placateMul: 0.35,
  placateUnrest: 0.7,
  // Purge: the general strikes first with chance purgeFail + purgeAble * max(0, 1 - ability); else no overthrow while in force and
  // the realm's mass times purgeMass
  purgeFail: 0.15,
  purgeAble: 0.4,
  purgeMass: 0.9,
  // Levy (the proxy without finance): levyShare of the members' wealth to the capital, member unrest + levyUnrest; with finance
  // taxMul eases toward FIN.taxMax at levyRate times its rate
  levyShare: 0.1,
  levyUnrest: 0.08,
  levyRate: 3,
  // ---- deference: matters left to the body that decides without the player (orders/seatOrders.ts seatChoice) ----
  // +1 per deferral, x deferTaken per decision taken, x deferKeep a year; its weight k = min(1, deference / deferFull)
  deferKeep: 0.98,
  // a deferral costs deferCost(divisive) = deferMin + deferSpan * divisive (lane N3d: routine business costs less to leave,
  // a grave matter left to others more; play-test #2 met "leaving it: -19" on a new idea and -7 on a crisis. Tuned after the
  // bots' bisect (runs/n3d/bisect): 0.35 + 0.65 d cost a grave-heavy seat (the old power) about twice n3b's deference; 0.2 +
  // 0.4 d keeps a grave matter near the old cost (crisis 0.56 was 0.37, overlord 0.48 was 0.51) and routine far cheaper); the body bears its blame: its
  // shield (a negative Provincial grievance for the ruler) grows by blameShield * divisive and fades x blameKeep a year, and the
  // court spends credit (deference x (1 - blameSpend * divisive))
  deferMin: 0.2,
  deferSpan: 0.4,
  blameShield: 0.06,
  blameKeep: 0.85,
  blameSpend: 0.1,
  deferTaken: 0.9,
  deferFull: 5,
  // the throne grows less safe (C3 order factor 1 + deferOverthrow k), successions more contested (x 1 + deferContest k), the
  // towns restive (Provincial grievance + deferUnrest k: UnrestPart.Deference)
  deferOverthrow: 1,
  deferContest: 0.8,
  deferUnrest: 0.08,
  // at deferDecline the deciding body rules in all but name (SeatDeclined): only urgent cards; reasserted by reassertRun
  // decisions taken in a row, or by Reclaim (the throne then less safe x reclaimRisk for reclaimYears)
  deferDecline: 4,
  reassertRun: 3,
  reclaimYears: 10,
  reclaimRisk: 2.5,
  // Ambitions: Endure years; Unify share and towns for unifyYears running; Riches years running
  endureYears: 300,
  unifyShare: 0.6, // (lane N3: was 0.8; the bots found it unreachable: seed 61343's realm peaks near 0.5 of its landmass unaided)
  unifyTowns: 5,
  unifyYears: 10,
  // lane N3b: Unify is won by war: unifyTaken towns taken in wars the realm declared since the seat was taken, the player
  // having chosen a war option at least once, and the share kept at least min(unifyShare, the share at the seat's year) -
  // unifyKeep (the bots, runs/n3b/probe/tune.py: shares moved <= 0.08 with any play; 8 towns are met by 1-2 of 13 runs on
  // each of the 6 curated setups, never by the cautious or the deferring persona)
  unifyTaken: 8,
  unifyKeep: 0.1,
  // lane N3b: Monument: the great work begun within monumentAfter years (a lifetime) of the seat's order that leads to it (ambitions.ts drivenBy)
  monumentAfter: 60,
  richesYears: 25,
  // ---- lane N3 (the throne slice; design defaults, tuned with the bots harness) ----
  // Heir: an heir younger than heirMinAge is never offered by name (the law may still pick the infant: "Let the law decide")
  heirMinAge: 3,
  // the same matter (kind, subject, detail) is not put again within repeatYears; a Crisis of the same cause within crisisRepeat
  repeatYears: 15,
  crisisRepeat: 20,
  // Opening as a state lever: a neighbour at peace that we overmatch at the border by openAdvState (checked every 5 years);
  // with Unify as the first ambition, Opening's cooldown is openCoolUnify instead of cool[Opening]
  openAdvState: 1.25,
  openCoolUnify: 10,
  openCool11: 14, // (lane v11, link version 11: as the ambition's own card asks too)
  // the free town's cooldown with Unify as the first ambition (lane W1; 10 there, raised at the round-4 merge)
  freeTownCoolUnify: 20,
  // ---- lane R2 (throne war levers; seat/levers.ts) ----
  // Opening, a claim to press: no neighbour we overmatch at the border, but one with at most 1/claimPop of our people that holds
  // its border at advantage >= claimAdv (war is possible, and hard: the card says so), the realm at peace and its exhaustion
  // below claimExh (the probe, runs/r2: seed 61343's Tidu met only borders at 0.25-0.5 from 790 to 870; seed 1's old power 0.5)
  claimAdv: 0.45,
  claimPop: 1.5,
  claimExh: 0.3,
  // Opening: no claim on a target whose own best front over us reaches openRev (it would strike back at our towns) or whose
  // overlord or ally has more people than we do; no weak neighbour whose own best front reaches openRevWeak or whose protector
  // has openGuard times our people (seat/levers.ts; the bots: a3 with one rule for both left seed 7's aggressive one card)
  openRev: 1,
  openRevWeak: 2,
  openGuard: 1.5,
  // Opening (state check): none while the realm is a vassal or tributary, or within openCalm years of a usurpation or a breakaway (levers.ts unsettled)
  openCalm: 10,
  // a card's war is declared at once (orders/strike.ts) only when the realm's best front is at least strikeAdv of the enemy's there
  // and the enemy's own best front below openRevWeak x ours; else it stays a nudge
  strikeAdv: 0.45,
  // ---- lane W1 (war honesty; seat/foes.ts, seat/levers.ts, orders/allyCall.ts) ----
  // foes: a protector of the target counts as coming when its chance to join is at least foeLikely
  foeLikely: 0.25,
  // doomed: a war likely to be the realm's end (calibrated: foes.ts)
  // (doomCapital 0.8: about 4 chances in 10 each year that the capital falls; seed 1234's Slozios stood at 0.89)
  doomCapital: 0.8,
  doomShadow: 1.5,
  // lane Y3: the danger to our capital is told from this share of the odds at which an enemy dares a counterstroke (it wears on us as the war goes on)
  gateFrom: 0.85,
  // Opening: "weak" only when the target and those likely to come are together below openSide of our army
  openSide: 1,
  // an ally called to a war under way comes with chance callBase + callRival x its rivalry with the enemy + callFear x the threat
  // the enemy is to it - callCold x its rivalry with us (x its size and freshness), at most callMax; the card offers it from callMin
  callBase: 0.1,
  callRival: 0.35,
  callFear: 0.4,
  callCold: 0.3,
  callMax: 0.75,
  callMin: 0.15,
  // a march on a free town (orders/march.ts): offered on its own card at a power ratio of marchAdv (even odds are 1) for a town of
  // marchPop people; on a breakaway's card from marchMin; a march lost adds marchWorn to the realm's war exhaustion
  marchAdv: 0.7,
  marchPop: 150,
  marchMin: 0.4,
  marchWorn: 0.25,
  // Heir: an old ruler's succession is put to the throne only when it is contested with at least heirOldContest (watch.ts heirMatters)
  heirOldContest: 0.3,
  // ---- lane N3b (throne balance r2) ----
  // Overlord, looming: a vassal bond within absorbWarn years of VASSAL.absorbYears whose overlord already projects absorbNear x
  // VASSAL.absorb x the realm's mass at its capital (the absorption test, a little early); the card comes every absorbEvery years
  // (the plain Overlord card's 30 years let seed 7's old power be swallowed 3 years after its last "Pay / Defy")
  absorbWarn: 25,
  // (lane R5: 0.7, was 0.8, the same margin as R1's absorbSoon: seed 1's old power from 1080 in Dramatic sat at 0.78-0.80 of
  // the test for the 15 years before it was taken whole in 1110 and never saw the warning)
  absorbNear: 0.7,
  absorbEvery: 10,
  // lane R1: absorption looms by the chiefdom test (looming.ts: a realm of fewer than POLITY.absorbMembers towns whose capital would
  // submit to a neighbour of 3x its people; play-test #3's Tidu went from 20 towns to 3 in 845 at a ratio of 3.0 and was taken
  // whole in 850): the card (Overlord info 7) when the test's ratio is at least absorbSoon, at least absorbSoonEvery years after
  // the last Overlord card; Provinces rise (Revolt info 3) at most every riseCool years
  absorbSoon: 0.7,
  absorbSoonEvery: 4,
  riseCool: 5,
  // ---- lane N3c: patronage (OrderKind.Commission, orders/commission.ts; the Patronage card) ----
  // the down payment: commissionDown x the crown's ordinary revenue R° from the treasury (without finance: commissionCost of the
  // capital's wealth); each year of building commissionYearly x R° (without: commissionUpkeep of the capital's wealth); unpaid, the
  // work stops
  commissionDown: 2,
  commissionYearly: 0.25,
  commissionCost: 0.25,
  commissionUpkeep: 0.03,
  // a major town: at least commissionPop people and commissionTown of the capital's
  commissionPop: 2000,
  commissionTown: 0.5,
  // a victory monument after a war won within commissionVictory years
  commissionVictory: 25,
  // overrunAsks times in the build (evenly on the way) the masons ask for more: overrunCost x R°, or overrunShare of what the
  // treasury holds if more (a rich crown is asked for more: lane R2) (the Patronage card again: Pay the masons / Retrench); unpaid
  // within overrunWait years, the work is given up
  // (lane R2, AI play-test #3: seed 61343's market hall was begun at card 1 and met Monument by 720, card 6, two asks paid out of
  // a full treasury with no doubt: asks 3, was 2; overrunShare new (bots a4: with overrunCost 1 too, Realistic's greedy Monument
  // lost five works to unpaid masons in 300 years); builds longer; war stops 0.3, was 0.2)
  overrunAsks: 3,
  overrunCost: 0.75,
  overrunShare: 0.3,
  overrunWait: 2,
  // each year the realm is at war while it is building, the work is given up with chance commissionWarStop (orders' stream)
  commissionWarStop: 0.3,
  // build years [min, max] of a commissioned work, drawn at give (orders' stream); a year at war adds a year (lane R2: longer:
  // monument 5-12, library 10-25, market hall 6-15 before)
  commissionBuild: {
    monument: [10, 18] as readonly [number, number], temple: [15, 35] as readonly [number, number],
    library: [15, 30] as readonly [number, number], market: [14, 24] as readonly [number, number],
  },
  // Patronage: checked every patronageEvery years at peace (and after a war won), the treasury holding patronageTreasury down payments
  patronageEvery: 5,
  patronageTreasury: 1.5,
} as const

/** lane N3d: what leaving a matter of divisiveness `div` (DIVISIVE) to the court adds to the deference (seat/system.ts; the card shows it). lane v9a: below 0 (a matter of quiet years: nobody came to ask) nothing. */
export const deferCost = (div: number): number => div < 0 ? 0 : SEAT.deferMin + SEAT.deferSpan * (div > 1 ? 1 : div)

/** Urgent kinds come whatever the gap since the last card. */
export const URGENT: readonly number[] = [
  DecisionKind.WarOnUs, DecisionKind.Crisis, DecisionKind.Plague,
  // surfacing: the merged systems' cards that answer an event of this year (a battle, a default, a disaster, an ally's call,
  // a betrayal, a town's rising) come whatever the gap; their cooldowns keep them rare
  DecisionKind.Battle, DecisionKind.Default, DecisionKind.Disaster, DecisionKind.AllyCalls, DecisionKind.Betrayed, DecisionKind.Commune,
  DecisionKind.Recall, // lane R5: this year's victories
]

/** The order cards are kept in when more than maxCards come in one year (first kept). */
export const PRIORITY: readonly number[] = [
  DecisionKind.WarOnUs, DecisionKind.Crisis, DecisionKind.Plague, DecisionKind.Overlord, DecisionKind.General, DecisionKind.Heir,
  DecisionKind.Revolt, DecisionKind.Betrayal, DecisionKind.Opening, DecisionKind.FreeTown, DecisionKind.AllianceMade, DecisionKind.AllianceSought,
  DecisionKind.Betrayed, DecisionKind.Battle, DecisionKind.Default, DecisionKind.WarChest, DecisionKind.Disaster, DecisionKind.Commune,
  DecisionKind.AllyCalls, DecisionKind.Intelligence, DecisionKind.Bluff, DecisionKind.Houses, DecisionKind.ColdWar,
  DecisionKind.Credit, DecisionKind.Charter, DecisionKind.Match, DecisionKind.Faith, DecisionKind.Frontier, DecisionKind.Idea,
  DecisionKind.Crop, DecisionKind.Patronage,
  DecisionKind.Recall, // lane R5 (after the rest: it is rare, and an Overlord or General card says more)
]

/** How divisive each kind of matter is (0..1): every course of it angers someone (a design default). A deferral of a divisive matter costs more authority (deferCost) and its blame falls on the deciding body. */
export const DIVISIVE: readonly number[] = (() => {
  const t = new Array<number>(DECISION_KIND_COUNT).fill(0.3)
  t[DecisionKind.WarOnUs] = 0.6; t[DecisionKind.Opening] = 0.3; t[DecisionKind.Heir] = 0.8; t[DecisionKind.Crisis] = 0.9
  t[DecisionKind.AllianceMade] = 0.4; t[DecisionKind.AllianceSought] = 0.3; t[DecisionKind.Overlord] = 0.7; t[DecisionKind.Match] = 0.2
  t[DecisionKind.General] = 0.8; t[DecisionKind.Plague] = 0.5; t[DecisionKind.Faith] = 0.9; t[DecisionKind.Revolt] = 0.8
  t[DecisionKind.Credit] = 0.7; t[DecisionKind.Charter] = 0.6; t[DecisionKind.Betrayal] = 0.7; t[DecisionKind.Frontier] = 0.1
  t[DecisionKind.Crop] = 0.05; t[DecisionKind.Idea] = 0.1
  t[DecisionKind.Default] = 0.8; t[DecisionKind.WarChest] = 0.5; t[DecisionKind.Battle] = 0.6; t[DecisionKind.Bluff] = 0.5
  t[DecisionKind.Intelligence] = 0.4; t[DecisionKind.Disaster] = 0.4; t[DecisionKind.AllyCalls] = 0.7; t[DecisionKind.Betrayed] = 0.6
  t[DecisionKind.Commune] = 0.7; t[DecisionKind.ColdWar] = 0.5; t[DecisionKind.Houses] = 0.6
  t[DecisionKind.Patronage] = 0.2 // lane N3c
  t[DecisionKind.FreeTown] = 0.3 // lane W1
  t[DecisionKind.Ambition] = 0; t[DecisionKind.Rival] = 0.5 // lane Y2
  t[DecisionKind.WarTurn] = 0.5 // lane Z1
  t[DecisionKind.Reckoning] = 0.6 // lane Z2
  t[DecisionKind.Tidings] = -1 // lane v9a (the court itself brought it: to leave it takes no Authority; six points each, in quiet years, was what the first try cost a throne that let it be)
  t[DecisionKind.Recall] = 0.7 // lane R5: the army against the court
  return t
})()

/** The risk a cautious court sees in each option (0 safe .. 1 reckless; a design default): left a matter, it takes the least risky (ties: the first). */
export const OPTION_RISK: Record<number, number> = {
  [SeatOptionKey.FightOn]: 0.6, [SeatOptionKey.SuePeace]: 0.2, [SeatOptionKey.OfferTribute]: 0.3, [SeatOptionKey.SeekAlly]: 0.3,
  [SeatOptionKey.Strike]: 0.8, [SeatOptionKey.StayOut]: 0.1, [SeatOptionKey.OfferMatch]: 0.2, [SeatOptionKey.NameHeir]: 0.5,
  [SeatOptionKey.LawDecides]: 0.2, [SeatOptionKey.Placate]: 0.25, [SeatOptionKey.CrushPretender]: 0.8, [SeatOptionKey.Endure]: 0.4,
  [SeatOptionKey.Honour]: 0.1, [SeatOptionKey.Renounce]: 0.7, [SeatOptionKey.Pay]: 0.2, [SeatOptionKey.Defy]: 0.9,
  [SeatOptionKey.Arrange]: 0.2, [SeatOptionKey.Decline]: 0.1, [SeatOptionKey.Purge]: 0.8, [SeatOptionKey.Ignore]: 0.3,
  [SeatOptionKey.Quarantine]: 0.15, [SeatOptionKey.MoveCourt]: 0.5, [SeatOptionKey.Embrace]: 0.6, [SeatOptionKey.KeepWays]: 0.3,
  [SeatOptionKey.Fortify]: 0.2, [SeatOptionKey.Crush]: 0.5, [SeatOptionKey.Borrow]: 0.4, [SeatOptionKey.Levy]: 0.5,
  [SeatOptionKey.Retrench]: 0.3, [SeatOptionKey.Grant]: 0.4, [SeatOptionKey.Refuse]: 0.3, [SeatOptionKey.SeparatePeace]: 0.7,
  [SeatOptionKey.StandBy]: 0.4, [SeatOptionKey.Settle]: 0.3, [SeatOptionKey.ExploreOn]: 0.3, [SeatOptionKey.Stay]: 0.1,
  [SeatOptionKey.TakeUp]: 0.1, [SeatOptionKey.Seek]: 0.15, [SeatOptionKey.RepudiateDebts]: 0.9, [SeatOptionKey.Reclaim]: 1,
  [SeatOptionKey.SendRelief]: 0.2, [SeatOptionKey.RecallGeneral]: 0.7, [SeatOptionKey.JoinWar]: 0.75, [SeatOptionKey.Avenge]: 0.8,
  [SeatOptionKey.CallBluff]: 0.75, [SeatOptionKey.OfferTerms]: 0.2, [SeatOptionKey.RewardArmy]: 0.25,
  // lane N3b: keep paying an overlord about to take the realm whole is the realm's end; defying it with an ally beside us less reckless than alone
  [SeatOptionKey.KeepPaying]: 0.95, [SeatOptionKey.DefyWithAlly]: 0.5,
  // lane N3c: a great work ties up the treasury for years (a cautious court keeps its coin)
  [SeatOptionKey.Commission]: 0.45,
  // lane R5: a cautious court recalls the general (the throne's safety before the war's gains)
  [SeatOptionKey.RecallVictor]: 0.3, [SeatOptionKey.LetHimFinish]: 0.6,
  // lane W1: a march on a free town (no realm behind it, but men die)
  [SeatOptionKey.MarchOn]: 0.65,
  // lane Y2: the ambitions (left to the court: to endure), and the rival's
  [SeatOptionKey.AimEndure]: 0.1, [SeatOptionKey.AimUnify]: 0.7, [SeatOptionKey.AimFaith]: 0.4, [SeatOptionKey.AimRiches]: 0.3, [SeatOptionKey.AimUnion]: 0.35, [SeatOptionKey.AimMonument]: 0.4,
  // lane Z1: a war in the middle of it
  [SeatOptionKey.PressOn]: 0.55, [SeatOptionKey.SeekTerms]: 0.22, [SeatOptionKey.ChangeCaptain]: 0.4, [SeatOptionKey.HoldLine]: 0.35, [SeatOptionKey.HireMen]: 0.42, [SeatOptionKey.RansomOurs]: 0.3, [SeatOptionKey.SellTheirs]: 0.3,
  // lane Z2: what binds a crown
  [SeatOptionKey.FaceDown]: 0.5, [SeatOptionKey.OpenChest]: 0.25, [SeatOptionKey.ArmLevies]: 0.3, [SeatOptionKey.TakeLoan]: 0.5, [SeatOptionKey.PayLenders]: 0.1, [SeatOptionKey.GiveCustoms]: 0.35, [SeatOptionKey.GrantRights]: 0.3,
  [SeatOptionKey.AskTown]: 0.45, [SeatOptionKey.BuyTown]: 0.3, [SeatOptionKey.HoldFair]: 0.25, [SeatOptionKey.LowerTolls]: 0.3, [SeatOptionKey.NewAim]: 0.5, [SeatOptionKey.TakeSilver]: 0.35, [SeatOptionKey.MendPeace]: 0.15, [SeatOptionKey.PayWidows]: 0.2, // lane v11
  [SeatOptionKey.PayRival]: 0.32, [SeatOptionKey.YieldTown]: 0.4, [SeatOptionKey.Reprisal]: 0.7,
}
