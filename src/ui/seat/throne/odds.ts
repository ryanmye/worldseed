// lane W2: the 50-year odds of the throne HUD: the chance that no blow falls on the realm in the next 50 years (an overthrow, a
// contested succession, a crown default, a quarter of the realm's people lost to risings, a war lost badly: a quarter lost to
// others, bowed as a vassal, or the realm's end). DOM-free and cheap (a few dozen operations a row).
//
// Until round 4 every yearly hazard of the moment was held for 50 years, so a war with an even foe alone cost four fifths of
// the odds, and an open crisis RAISED them (no contest is drawn during one, so 50 years of contested successions vanished).
// Here what is under way is an episode: it weighs for as long as such things last in the sim's own histories, and then the
// realm is back at the ordinary risk of a realm of its kind. odds = exp(-(sum of the parts below)); each part is the expected
// number of such blows in 50 years. The constants are fitted per part on 6 seeds x 2 presets and checked on 6 others
// (scripts/odds/, docs/odds-calibration.md); the first succession and this ruler's overthrow are the sim's own hazards, unscaled.
import { HUD, deathChance } from '../../../sim/history/seat/hud.ts'
import { BIND } from '../../../sim/history/seat/bindParams.ts' // lane hud9

export const ODDS = {
  years: 50,
  /** A war lasts about this many more years, whatever its age (the mean of the years left: 5.5 in its first year, 4.9 at 3-5). */
  warYears: 5.5,
  /** A war's strain on the rest while it lasts (debts, an unquiet throne), whoever the foe: this much, once. */
  warStrain: 0.12,
  /** An open crisis or regency lasts about this many more years; the cover of gold or a purge (Placate, Purge) about
   * orderYears more (its orders hold 15 and 12). Under a purge the row holds no hazard: a usual one, purged, stands in for it. */
  crisisYears: 5,
  orderYears: 10,
  purged: 0.002,
  /** Troubles come together (a realm in trouble meets several of them), so of the parts' ordinary risks (every ...Base below)
   * only this share is added up: with all of it the odds ran 8 points too low at peace. */
  common: 0.6,
  /** Years between successions after the present ruler's. */
  reignYears: 22,
  /** A later succession is contested with chance laterContest x (as now) + laterBase. */
  laterContest: 0.22,
  laterBase: 0.17,
  /** Later rulers face laterOverthrow of the present hazard (the house and its enemies stay), and any realm overthrowBase in 50 years. */
  laterOverthrow: 0.5,
  overthrowBase: 0.15,
  /** Debts: a crown that owes interest, by its share of what it can bear; any crown defaultBase. */
  owes: 0.3,
  service: 3,
  defaultBase: 0.03,
  /** Risings: by the square of the unrest (1 = towns ready to rise); any realm risingBase. */
  unrest: 0.5,
  risingBase: 0.04,
  /** Wars to come: a small realm's, falling as the realm grows past fullTowns; a subject realm is also likely taken whole. */
  warBase: 0.26,
  subject: 0.5,
  /** The towns from which a realm has the troubles of a great one. */
  fullTowns: 10,
} as const

export type OddsPart = 'succession' | 'overthrow' | 'war' | 'default' | 'risings' | 'subject'
export type OddsParts = Record<OddsPart, number>

/** The years of the next `ODDS.years` a ruler of each age may expect to live, and the chance of dying within them. */
const LIFE: { q: number; years: number; dies: number }[] = []
for (let a = 0; a <= 110; a++) {
  let alive = 1, years = 0
  for (let t = 0; t < ODDS.years; t++) { years += alive; alive *= 1 - deathChance(a + t) }
  LIFE.push({ q: deathChance(a), years, dies: 1 - alive })
}
/** The life table's row by the yearly chance of death the HUD row holds. */
function lifeOf(q: number): { years: number; dies: number } {
  let best = LIFE[0]
  for (const x of LIFE) if (Math.abs(x.q - q) < Math.abs(best.q - q)) best = x
  return best
}

/** The expected blows of each part in the next 50 years, from a HUD row. */
export function oddsParts(r: ArrayLike<number>): OddsParts {
  const v = (i: number) => (i < r.length && Number.isFinite(r[i]) ? r[i] : 0)
  const O = ODDS
  const size = Math.min(1, v(HUD.Towns) / O.fullTowns)
  const common = O.common * size
  const crisis = v(HUD.Crisis) > 0
  // the throne: this ruler's years, then the successors'
  const life = r[HUD.DeathYear] > 0 ? lifeOf(r[HUD.DeathYear]) : null
  const L = life ? life.years : 0, later = O.years - L
  const calm = v(HUD.ContestCalm) || v(HUD.Contest) // (Contest is 0 in a crisis; the next succession likely comes after it)
  const next = v(HUD.Contest) || calm
  const succession = life ? next * life.dies + (later / O.reignYears) * (O.laterContest * calm + O.laterBase * common) : 0
  // (an open crisis adds 1 to the hazard's 1 + exhaustion, and an order's cover passes: both for their own years only)
  const now = v(HUD.Overthrow)
  const ex = Math.min(1, v(HUD.Exhaustion))
  const order = r.length > HUD.OvOrders && r[HUD.OvOrders] > 0 ? r[HUD.OvOrders] : 1
  const settled = now * (crisis ? (1 + ex) / (2 + ex) : 1)
  const usual = r.length > HUD.OvOrders && r[HUD.OvOrders] === 0 && now === 0 ? O.purged : settled / order
  const yC = crisis ? Math.min(L, O.crisisYears) : 0
  const yO = order !== 1 || usual !== settled ? Math.max(0, Math.min(L, O.orderYears) - yC) : 0
  const overthrow = life ? now * yC + settled * yO + usual * (L - yC - yO) + O.laterOverthrow * usual * later + O.overthrowBase * common : 0
  const war = (v(HUD.Wars) > 0 ? O.warStrain : 0) + O.warYears * v(HUD.WarLoss) + O.common * O.warBase * Math.min(1, O.fullTowns / Math.max(1, v(HUD.Towns)))
  const owes = v(HUD.DebtService) > 0 || v(HUD.Default) > 0
  const def = Number.isFinite(r[HUD.DebtService]) ? O.defaultBase * common + (owes ? O.owes + O.service * (v(HUD.Default) >= 0.5 ? 1 : Math.min(1, v(HUD.DebtService))) : 0) : 0
  const u = v(HUD.Unrest)
  return { succession, overthrow, war, default: def, risings: O.unrest * u * u + O.risingBase * common, subject: v(HUD.Subject) > 0 ? O.subject : 0 }
}

/** The 50-year odds of a HUD row. */
export function oddsOfRow(r: ArrayLike<number>): number {
  const p = oddsParts(r)
  return Math.exp(-(p.succession + p.overthrow + p.war + p.default + p.risings + p.subject))
}

/**
 * lane hud9: what ends the player's reign, of the same blows (seat/system.ts resolve): the realm ends with no living realm of the
 * house, or the lords' league takes the throne (link version 7 on). Every other blow shakes the throne and leaves it held. The
 * realm's constants are fitted on the unseated samples of scripts/odds, the league's on played reigns (docs/odds-calibration.md).
 */
export const STILL = {
  /** Of the wars under way that are lost badly, the share that ends the realm. */
  war: 0.5,
  /** The ordinary risk of a realm's end in 50 years: a realm of fullTowns or fewer; it falls as the realm grows. */
  realm: 0.06,
  /** A subject realm taken whole (most that end so end in a union of crowns: the house keeps a throne, and the seat passes to it). */
  subject: 0.02,
  /** A lords' league that stands comes for the throne at its yearly peril for about this many years. */
  leagueYears: 3,
  /** Leagues to come in 50 years that take the throne: any crown, and one whose Authority is gone (falling to 0 at leagueFrom). */
  lords: 0.01,
  lordsWeak: 0.2,
} as const

/** What the throne knows of its lords (SeatBind; null before link version 7: no league can take the throne). */
export type Lords = { authority: number; league: number; peril: number } | null

/** The chance that the player still holds the throne after ODDS.years, shaken or not. Never below the unshaken odds: a reign's end is one of the blows. */
export function stillOfRow(r: ArrayLike<number>, lords: Lords): number {
  const v = (i: number) => (i < r.length && Number.isFinite(r[i]) ? r[i] : 0)
  const realm = STILL.war * ODDS.warYears * v(HUD.WarLoss) + STILL.realm * Math.min(1, ODDS.fullTowns / Math.max(1, v(HUD.Towns))) + (v(HUD.Subject) > 0 ? STILL.subject : 0)
  const league = lords ? (lords.league >= 0 ? STILL.leagueYears * lords.peril : 0) + STILL.lords + STILL.lordsWeak * Math.max(0, 1 - lords.authority / BIND.leagueFrom) : 0
  return Math.max(oddsOfRow(r), Math.exp(-(realm + league)))
}
