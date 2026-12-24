// battles: parameters (battles.md 3.6). Every value is a design default unless a source is named (see lanchester.ts).

/** HistoryOptions.battles default (false until the modifiers are tuned and the default flip PR lands: battles#14). */
export const BATTLES_ON = false

/**
 * The battles' sub-switches (MASTER-PLAN §3.3: params, not HistoryOptions), read once when a run's battle state is created.
 * Mutable so the tests and the harness can run the other modes (restore them after).
 *   neutral       record only: every modifier 1, equal breaks, the baseline toll; wars, pop, rulers bit-identical to battles off.
 *   toll          the population toll: 'baseline' (2% of the front towns, as off), 'split' (the same total, shared by
 *                 casualties: the loser pays more), 'escalate' (part of the toll scales with the armies: battles.md 3.12).
 *   tempo         war tempo (battles.md 3.12; C6 factors 1 and 4): a near-constant peace hazard and decisive battles end wars.
 *   navalDecides  a lost naval battle prevents the blockade that year (else naval battles are recorded, the blockade as today).
 *   pretenders    famous generals seize thrones (C3 factor 3), rise in civil wars and turn traitor (battles.md 3.9).
 */
export const BATTLE_MODE: { neutral: boolean; toll: 'baseline' | 'split' | 'escalate'; tempo: boolean; navalDecides: boolean; pretenders: boolean } = {
  neutral: false,
  toll: 'escalate',
  tempo: true,
  navalDecides: true,
  pretenders: true,
}

/**
 * Battle terms (lane N5, EVALUATION §3 "Battles" 4-6): cheap mechanics, each its own switch, read once when a run's battle
 * state is created (a preset's PresetParams.battleTerms, else these defaults: all off). Not neutral only.
 *   season  campaigning season: a battle falls in winter with BATTLE.winterP x (1 - k) (k the site's cold, 0 mild .. 1 deep
 *           cold: armies keep winter quarters there); a winter battle costs the attackers (x' x (1 - winterMul k), and
 *           winterLoss k of what is left), and its rain falls as snow below snowT + winterChill. One draw a battle
 *           ('history-battles-course').
 *   height  the higher ground: the defenders' site against the attackers' approach cell, M = (1 - d) / (1 + d),
 *           d = clamp(heightK (elev site - elev approach), +-heightMax) (field, ambush and landing battles).
 *   mud     a field fought in rain (or a wet year's) is mud: hours x mudHours, the rout x mudRout (the war's tempo slows:
 *           fewer decisive pursuits).
 *   frozen  in deep cold (snow or winter, the site below frozenT) the river froze: no ford bonus for the defenders and no
 *           river behind the beaten attackers.
 */
/*
 * Lane R5 (battles-fiction §2 A5, A7, A9, A20; §3.1-3.3), each its own switch like the terms above, not neutral only:
 *   rainCap  the rain's compression of the odds (x -> x^(3/4)) moves x by at most rainCap either way (the Mohu credibility
 *            fix: at 9 to 1 the uncapped compression cut the odds threefold, and the chronicle said the rain decided it).
 *   traits   a commander's temperament (Commanders.trait: Steady, Bold, Cautious, Cunning, Beloved), one course draw at a
 *            general's appointment (a ruler's from his warlike trait, no draw); small, side-symmetric effects on the break,
 *            the surprise, the choice of ground, the rout, the relief's march, defection and recall.
 *   relief   A5: the would-be loser's ally (a polity at war with the same enemy, a town within joinHops of the target) may
 *            arrive mid-battle: two-phase Lanchester (lanchester.ts twoPhase), the same single war draw U.
 *   defect   A7: a wing of a side goes over mid-battle: levies of a front town taken from the enemy while the enemy still
 *            holds the grievance (grudges, oaths on), or a commander of the enemy's people. Two-phase; the same U.
 *   recall   A9: a jealous court recalls a winning general (fame, wins this war, the enemy's capital near; the ruler's
 *            suspicion from the coup factor). AI realms draw; the seat is asked (the Recall card, OrderKind.Recall).
 *   musters  lane W5, for a later link version (no preset sets it): the armies' sizes without the display clamps. Men = the larger of
 *            WAR.army x mass and musterFloor of the realm's people, at least WAR.armyMin, at most musterMax (else WAR.armyMax:
 *            the 5,000, and with menDHi the 15,000, that recur). Defenders and reliefs alike, and the Army
 *            journeys. Recorded sizes only: no draw, outcome, toll or fame reads them, so wars, towns and people are the same.
 * The course stream ('history-battles-course') exists when any of season, traits, relief, defect or recall is on. Its draws, in
 * order: the season draw (season on), a trait draw per general appointed (traits on), four course draws [c0 defect A, c1
 * defect D, c2 relief, c3 spare] per land battle (relief or defect on), and per year a recall draw per eligible general.
 */
export interface BattleTerms { season: boolean; height: boolean; mud: boolean; frozen: boolean; rainCap?: boolean; traits?: boolean; relief?: boolean; defect?: boolean; recall?: boolean; musters?: boolean }
export const BATTLE_TERMS: BattleTerms = { season: false, height: false, mud: false, frozen: false, rainCap: false, traits: false, relief: false, defect: false, recall: false, musters: false }

export const BATTLE = {
  /** Strength left when a side breaks (lost 20%) [design default; no fixed breakpoint in the data: Clark 1954, Dupuy 1990]. */
  break0: 0.8,
  /** Pursuit: share of what is left of the beaten side lost in the rout. */
  rout: 0.15,
  /** Hours per unit of tau (an even fight lasts about four hours). */
  hourScale: 30,
  minHours: 0.5,
  maxHours: 14,
  /** Approach cells (before the target) considered for a field battle. */
  reach: 3,
  /** T added to a defended river crossing in the defender's choice of ground. */
  fordBonus: 0.15,
  /** Surprise: base chance (x 3 in fog, x 2 with cover), and the share of the surprised side lost in the opening volley. */
  surprise: 0.06,
  surpriseLoss: 0.15,
  /** Weather: rain chance base (x (0.5 + rainfall) x 1.5 in a wet year), fog chance (x 2 by water), snow below this temperature (0..1 scale). */
  rain: 0.18,
  fog: 0.06,
  snowT: 0.35,
  /** Heat: a clear day on desert above this temperature. */
  heatT: 0.75,
  /** New general's skill = clamp(1 + skillSd * gauss, skillMin, skillMax); veterancy per battle survived, capped. */
  skillSd: 0.2,
  skillMin: 0.6,
  skillMax: 1.5,
  veteran: 0.02,
  veteranMax: 0.1,
  /** Chance a ruler leads a war's army himself, by Tier (Chiefdom, Kingdom, Empire), x (0.5 + warlike). */
  rulerLead: [0.2, 0.12, 0.06] as readonly number[],
  /** An appointed general is a kinsman of the ruling house. */
  kin: 0.25,
  /** A woman in command (a general). */
  female: 0.03,
  /** A general's age at appointment: 25 + U * 20; retirement age 55 + U * 17. */
  ageMin: 25,
  ageSpan: 20,
  retireMin: 55,
  retireSpan: 17,
  /** Per battle: a commander of the beaten side is killed with slainLoser + slainRout * rho, else taken with taken; the winners' with slainWinner. */
  slainLoser: 0.03,
  slainRout: 0.2,
  slainWinner: 0.01,
  taken: 0.02,
  /** A beaten general is relieved with dismiss * (1 - min(1, fame / renown)). */
  dismiss: 0.2,
  /** Fame: a win, doubled when decisive (the loser lost >= decisive), x sqrt(min(3, odds)), + capital, + famous enemy share; decays yearly. */
  fameWin: 1,
  decisive: 0.3,
  fameCapital: 2,
  fameEnemy: 0.5,
  fameDecay: 0.97,
  /** Fame of a saga's hero (CommanderRenowned). */
  renown: 15,
  /** BattleFought is logged when the armies together reach logMen (or a named commander fell, a walled town or capital fell, the war's first battle). */
  logMen: 1500,
  /** Flags: Pursuit when the rout took >= pursuitLog of the loser's men; Pyrrhic when the winners lost >= pyrrhic. */
  pursuitLog: 0.1,
  pyrrhic: 0.18,
  /** Flank: the winner's horse exceeds the loser's by flankHorse, or x' beyond flankRatio either way, or a surprise. */
  flankHorse: 0.2,
  flankRatio: 4,
  /** Defender's men: clamped to [armyMin * lo, armyMax * hi]. */
  menDLo: 0.5,
  menDHi: 3,
  // --- Modifiers (battles#6; not neutral): x = r^2 * M, M = ground * cmd * supply * sick * surprise * weather (battles.md 3.3) ---
  /** Supply: M = (supplyBase + (1 - supplyBase) fA) / (... fD), f = the front town's food (x the regional harvest, capped at 1, for the marching side). */
  supplyBase: 0.8,
  /** A stricken army (ArmyStricken against its side within sickYears) fights at sick of its strength. */
  sick: 0.8,
  sickYears: 2,
  /** The attackers' effectiveness in snow, in heat. */
  snowMul: 0.9,
  heatMul: 0.92,
  /** beliefs: an intelEdge (in [-1, 1]) of at least feintEdge lets the better-informed side choose the ground (a feint). */
  feintEdge: 0.5,
  /** Morale: b = clamp(break0 - asabK (asab - 0.5) - zeal - famed + exhK min(1, exh), breakMin, breakMax). */
  asabK: 0.1,
  zeal: 0.05,
  famed: 0.04,
  exhK: 0.03,
  breakMin: 0.6,
  breakMax: 0.92,
  // --- Toll (3.5, 3.12) ---
  /** Escalate: dead = (1 - realmShare) T_front + realmShare kill (lossA + lossD) C, C = 1 + coalition * linked wars (<= coalitionMax). */
  realmShare: 0.5,
  kill: 0.025,
  coalition: 0.5,
  coalitionMax: 4,
  /** Escalation: the realm toll x (1 + escalate)^(war-years so far), capped at escalateMax. */
  escalate: 0.4,
  escalateMax: 3000,
  /** A decisive defeat (x' beyond annihilateRatio either way) costs the loser annihilate of the men it had left. */
  annihilate: 0.15,
  annihilateRatio: 6,
  /** Realm deaths per side and battle are capped at realmCap of its people (two battles a war-year at most; tuned with kill and escalate against realism war.alpha, maxShare and the median war's dead). */
  realmCap: 0.03,
  // --- Tempo (3.12; C6) ---
  /** The tired-peace chance (C6 factor 1, replaces WAR.peaceChance), the years before it, and the exhaustion per war-year (replaces WAR.perYear). */
  peaceChance: 0.11,
  peaceAfter: 1,
  perYear: 0.04,
  /** A decisive battle (the beaten side lost decisiveLoss of its men: a rout or an annihilation; or a ruler slain or taken) adds decisivePeace to that year's peace chance (C6 factor 4). */
  decisivePeace: 0.3,
  decisiveLoss: 0.45,
  // --- Commanders (battles#7) ---
  /** Ruler battle deaths: RULERS.battle x this when not neutral (rulers in the field fall in the battles instead). */
  rulerBattleCut: 0.5,
  // --- Naval (battles#8) ---
  /** Ships per port x navy, clamped to [shipsMin, shipsMax]. */
  shipsPerPort: 12,
  shipsMin: 3,
  shipsMax: 300,
  // --- Pretenders (battles#9) ---
  /** Coup: the overthrow chance x (1 + coup min(2, fame / renown)) while a general of fame >= renown / 2 serves (C3 factor 3). */
  coup: 1,
  /** A famous general's base qualifies as a rival centre at riseBar x the usual bar. */
  riseBar: 0.6,
  /** A famous general passed over (dismissed while fame >= renown / 2) turns to the enemy with turn a year, his base on its border. */
  turn: 0.004,
  // --- Battle terms (BATTLE_TERMS; lane N5) ---
  /** season: winter share where winters are mild; the cold k = clamp((winterT - temp) / winterSpan, 0, 1); attackers' effectiveness and extra loss at k = 1; snow below snowT + winterChill. */
  winterP: 0.25,
  winterT: 0.6,
  winterSpan: 0.4,
  winterMul: 0.3,
  winterLoss: 0.1,
  winterChill: 0.15,
  /** height: M = (1 - d) / (1 + d), d = clamp(heightK x elevation difference, +-heightMax). */
  heightK: 1,
  heightMax: 0.1,
  /** mud: a wet year (harvest above mudHarvest) or rain; hours and the rout multiplied. */
  mudHarvest: 1.1,
  mudHours: 1.3,
  mudRout: 0.7,
  /** frozen: the site's temperature below this in snow or winter. */
  frozenT: 0.4,
  /** Deciding factors (History.battles course): a factor is named when it moved the odds by at least factorMin (x or 1 / x); terrain and weather take the second slot from factorTerrain. */
  factorMin: 1.05,
  factorTerrain: 1.15,
  // --- Lane R5 (battles-fiction; every value a design default [A] unless a source is named) ---
  /** rainCap: the rain's compression changes x by at most this factor either way. */
  rainCap: 1.5,
  /** traits: weights of Steady, Bold, Cautious, Cunning, Beloved at a general's appointment (battles-fiction A20, Beloved added). */
  traitW: [0.4, 0.2, 0.2, 0.1, 0.1] as readonly number[],
  /** A ruler is Bold when warlike >= traitBold, Cautious when <= traitCautious. */
  traitBold: 0.7,
  traitCautious: 0.3,
  /** Break offsets (b + offset: lower fights longer): Bold, Cautious, Beloved. */
  boldBreak: -0.02,
  cautiousBreak: 0.02,
  belovedBreak: -0.03,
  /** Surprise: a Cunning commander's side x cunningSurprise; a Cautious one is surprised x cautiousSurprised. */
  cunningSurprise: 1.5,
  cautiousSurprised: 0.7,
  /** A Cautious commander's ground choice weight x cautiousGround. */
  cautiousGround: 1.2,
  /** Rout when the side loses: Bold x boldRout, Cautious x cautiousRout. */
  boldRout: 1.15,
  cautiousRout: 0.85,
  /** relief: arrival chance join x sJ / (sJ + 1) (sJ the joiner's commander's skill, 1 without one; Bold x 1.2, Cautious x 0.8). */
  join: 0.5,
  /** relief: hops (town graph) from the target to the joiner's nearest town. */
  joinHops: 4,
  /** relief: the joiner's detachment, a share of its army (WAR.army x mass, clamped like the attackers'); J capped at joinMax. */
  joinShare: 0.5,
  joinMax: 1.5,
  /** Two-phase: phase-2 break fractions clamped to [phaseBreakMin, phaseBreakMax]. */
  phaseBreakMin: 0.3,
  phaseBreakMax: 0.95,
  /** defect: chance defect x (1 + min(defectG, G)) (x fogDefect in fog; Beloved own commander x 0.5, Cunning enemy x 1.5), the wing's share. */
  defect: 0.02,
  defectG: 2,
  fogDefect: 2,
  defectShare: 0.2,
  /** defect: a front town taken within defectYears; the people-kin case's chance factor. */
  defectYears: 30,
  defectKin: 0.5,
  /** defect: the unrest left in the town whose levies turned. */
  defectUnrest: 0.2,
  /** recall: chance recall x zeta x (1 - ability / 1.6) (zeta = battleCoup - 1, 0..2), Beloved x belovedRecall; wins this war, hops to the enemy capital. */
  recall: 0.6,
  belovedRecall: 1.5,
  recallWins: 2,
  recallHops: 3,
  /** recall: the next year's peace chance + recallPeace (C6 factor 5, additive; lifts the gates like a decisive battle); the base town's asabiya - recallAsab. */
  recallPeace: 0.15,
  recallAsab: 0.1,
  // --- Lane W5: musters [design defaults] ---
  /** musters: the least a realm fields, as a share of its people (a tired realm of hamlets: 5% of a mass that is a tenth of its people), and the most men on a side. */
  musterFloor: 0.015,
  musterMax: 60000,
  /** musters: a defender records at most this many times its own muster (the townsmen beside the levies). */
  musterOwn: 1.5,
} as const
