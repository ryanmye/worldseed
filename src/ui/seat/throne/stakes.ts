// Throne slice (lane N3): what each option puts at stake, in plain words (ui-additions 4), and honest words for the court's
// own course (EVALUATION §1c: "Crush it" was a Wait-tagged no-op; every option without orders said "The court keeps its own
// counsel"). DOM-free (cardModel.ts and the bots read it). Where an option scales one of the HUD's hazards by a known factor
// of its order (seat/params.ts SEAT: placateMul, designateLaw/Over, the deferral's deference), the card says how the 50-year
// odds would move, "if things stay as they are": the same estimate as the HUD (hudModel.ts), nothing the court could not know.
import { DecisionKind, OrderKind, SeatOptionKey, StructureType } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { OPTION_RISK, SEAT, deferCost } from '../../../sim/history/seat/params.ts'
import { HUD, hudRowOf, oddsOfRow, oddsPct } from './hudModel.ts'
import { commissionBuild } from '../../../sim/history/orders/commission.ts' // lane N3c
import { heirOf, heirPhrase, heirsAt } from './heirs.ts'
import { hiddenLikely, oldCourt } from './hiddenText.ts' // lane R1
import { isStoryKind, storyAuthority, storyDefers, storyOdds, storyOption } from '../stories.ts' // lane ts0
import { STORY_RISK } from '../../../sim/history/seat/stories/params.ts' // lane ts0
import { rivalOption } from './rival.ts' // lane Y2
import { steerOption } from './steer.ts' // lane Z1
import { tidingAt } from './tidings.ts' // lane v8a
import { bindAt, obeyWords, reckonOption } from './bind.ts' // lane Z2
import { coverOf, overLawOf } from '../../../sim/history/seat/bindParams.ts' // lane Z2
import { aimOption } from './ambition.ts' // lane Y2
import { bargain, weighed } from './bargain.ts' // lane Y3
import { BARGAIN } from '../../../sim/history/seat/bargainParams.ts' // lane Y3
import { FoeRole } from '../../../sim/history/seat/foes.ts'
import { costRisk, atOurGates, fightRisk, gateOf, foeRows, marchRisk, seekAllyLikely, sideOf, warGravity } from './warWords.ts' // lane W1
import { spokenNameAt } from '../../../sim/names/spoken.ts'
import { WALLS } from '../../../sim/history/polity/params.ts' // lane R4: walls only for a town with the people
import { ORDERS } from '../../../sim/history/orders/params.ts'

const K = SeatOptionKey

/** Plain words of what likely follows (an option with orders: added to its order's effect line). */
const LIKELY: Partial<Record<number, string>> = {
  [K.FightOn]: 'The levies march: land may be won or lost, and the war wears the realm.',
  [K.SuePeace]: 'They may keep what they took.',
  [K.OfferTribute]: 'Peace for silver, paid for years, if they accept.',
  [K.SeekAlly]: 'Another crown at our side, if they will have us.',
  [K.Strike]: 'War: their towns could be ours, or our levies broken.',
  [K.OfferMatch]: 'A marriage would bind the two houses; one day it could bring their crown.',
  [K.Arrange]: 'The two houses are bound; a claim to their throne may follow.',
  [K.Placate]: 'The treasury pays now, and will be asked again.',
  [K.Purge]: 'No coup while it holds, but the army is weaker, and he may strike first.',
  [K.Fortify]: 'Walls at the capital: harder to take, at the cost of labour.',
  [K.Crush]: 'A garrison holds the town that rose: walls go up there; the grievance stays.',
  [K.Defy]: 'Free of the overlord, unless the overlord comes to collect.',
  [K.Renounce]: 'The treaty ends at once; they will remember.',
  [K.Borrow]: 'The debt, and its interest, comes later.',
  [K.Levy]: 'The coin comes at once; the grumbling fades in a few years.', // (lane N3d: the order's own line already says the towns grumble)
  [K.RepudiateDebts]: 'The debts vanish; no lender will trust us for years.',
  [K.Quarantine]: 'Fewer ships bring the sickness in; trade suffers.',
  [K.MoveCourt]: 'The court escapes the sickness; the old capital may sulk.',
  [K.Embrace]: 'The ruler takes the new faith; the old priests are displeased.',
  [K.SeparatePeace]: 'Our war ends; the ally is left to fight alone, and will remember.',
  [K.Settle]: 'Settlers set out for the new lands.',
  [K.ExploreOn]: 'The explorers go out again, further.',
  [K.TakeUp]: 'Our farmers try the new crop.',
  [K.Seek]: 'Our scholars go to learn it.',
  [K.Reclaim]: 'You rule again in person, but the throne is less safe for years.',
  // lane N3b: the surfacing lane's keys (cards 102-112) had no words here, so their stakes said nothing
  [K.SendRelief]: 'Grain and silver for the stricken: the towns quiet down; the treasury pays.',
  [K.RecallGeneral]: 'The beaten general is called home: no coup from him, but the army is weaker for a while.',
  [K.JoinWar]: 'War beside the ally: the oath is kept, and its enemy becomes ours.',
  [K.Avenge]: 'War on the faithless ally: their towns could be ours, and the betrayal answered.',
  [K.CallBluff]: 'War on the bluffer: they may be weaker than they claimed, or not.',
  [K.OfferTerms]: 'Peace from strength: the war ends while we are ahead.',
  [K.RewardArmy]: 'Gold for the victors: the army is content, and the throne safer from its generals.',
  [K.DefyWithAlly]: 'An ally is sought against the overlord and the tribute stops: free, with a friend, if they come to collect.',
  // lane N3c
  [K.Commission]: 'Finished, it outlasts the ruler who paid for it; a war halts it and may take the masons, and a civil war ends it unfinished.',
  [K.MarchOn]: 'A siege: men die on both sides, whoever wins.', // lane W1
  // lane R5
  [K.RecallVictor]: 'The general is called home in his hour of victory: no coup from him, the war likely ends soon on the border it has reached, and his army mutters.',
}

/** The honest words of an option without orders (the court's own course): what happens if this is chosen. */
const COURT: Partial<Record<number, string>> = {
  [K.Endure]: 'Nothing is done: the crisis runs its course.',
  [K.LawDecides]: 'No one is named: the law’s heir succeeds, unless the lords contest it.',
  [K.StayOut]: 'Nothing is done: the chance passes.',
  [K.Ignore]: 'Nothing is done: things take their course.',
  [K.Decline]: 'Nothing is done: no match, no treaty.',
  [K.Honour]: 'Things stay as they are: the treaty holds.',
  [K.Pay]: 'Things stay as they are: the tribute is paid.',
  [K.KeepWays]: 'Nothing changes: the ruler keeps the old faith.',
  [K.Stay]: 'Nothing is done: the news is filed away.',
  [K.Retrench]: 'No new coin: the court lives within its means.',
  [K.StandBy]: 'Nothing changes: we fight on beside the ally.',
  [K.FightOn]: 'Nothing changes: the war goes on.', // (lane N3b: the Battle and WarChest cards' court course)
  [K.KeepPaying]: 'Things stay as they are: the tribute is paid, and the overlord grows ready to take the realm whole.',
  [K.LetHimFinish]: 'He fights on: the war may be won outright, and his fame, and the danger to the throne, grow with every victory.', // lane R5
}

export function courtWords(key: number, kind: number): string {
  if (kind === DecisionKind.General && key === K.Honour) return 'Honours, not orders: the general is flattered, nothing more.'
  return COURT[key] ?? 'Nothing is done: things take their course.'
}

export function riskWord(key: number): string {
  const r = OPTION_RISK[key] ?? STORY_RISK[key] ?? 0.5
  return r < 0.25 ? 'low' : r < 0.55 ? 'some' : r < 0.85 ? 'high' : 'grave'
}

export interface Stakes {
  /** Plain words of what likely follows. */
  likely: string
  /** lane Y3: what it can win and what it costs (throne/bargain.ts; '' where the card's older words serve: `likely`). */
  win: string
  price: string
  /** "low", "some", "high", "grave" (the court's risk table: the same the court's pick reads). */
  risk: string
  /** "Odds 62% → 71%" where the option moves a hazard by a known factor ('' otherwise). */
  odds: string
  /** The odds after, 0..1 (NaN when not estimated). */
  oddsAfter: number
}

const pct = (x: number): string => oddsPct(x) // (asked when called, not when this file loads: the screens’ modules import each other; ../imports.test.ts)
/** A purge leaves the overthrow hazard near nothing for its years (not 0, so that the usual one can be told from it: odds.ts). */
const PURGED = 0.02

/** lane N3b: the surfacing lane's keys whose orders are an older key's (Placate as relief or the army's reward, Purge as the
 * recall, Peace as terms): the odds move as that key's. */
const ORDER_ALIAS: Partial<Record<number, number>> = { [K.SendRelief]: K.Placate, [K.RewardArmy]: K.Placate, [K.RecallGeneral]: K.Purge, [K.OfferTerms]: K.SuePeace }

/** The 50-year odds after option `option` of decision d (or the deferral, option = -1), NaN when no known factor. */
export function oddsAfter(h: History, d: number, option: number): number {
  const r0 = hudRowOf(h, d)
  if (!r0) return NaN
  const r = Array.from(r0)
  const D = h.seat!.decisions
  if (option < 0) {
    // a deferral: deference + deferCost(divisive), the overthrow factor (1 + deferOverthrow x k), k = min(1, dv / deferFull)
    const dv = Number.isFinite(r[HUD.Deference]) ? r[HUD.Deference] : 0
    const k0 = Math.min(1, dv / SEAT.deferFull), k1 = Math.min(1, (dv + deferCost(D.divisive[d]) + storyLeft(h, d)) / SEAT.deferFull)
    r[HUD.Overthrow] *= (1 + SEAT.deferOverthrow * k1) / (1 + SEAT.deferOverthrow * k0)
    const c = (1 + SEAT.deferContest * k1) / (1 + SEAT.deferContest * k0)
    r[HUD.Contest] *= c
    if (r.length > HUD.ContestCalm) r[HUD.ContestCalm] *= c
    return oddsOfRow(r)
  }
  if (isStoryKind(D.kind[d])) return storyOdds(h, d, option) // lane ts0
  const key = D.optKey[D.optStart[d] + option]
  const o = D.optStart[d] + option
  switch (ORDER_ALIAS[key] ?? key) {
    // (lane W2: an order's cover is an episode: OvOrders tells odds.ts that the hazard is under one, so past its years the usual counts)
    case K.Placate:
      if (r[HUD.Crisis] > 0) { const e = Math.min(1, r[HUD.Exhaustion] || 0); r[HUD.Overthrow] *= (1 + e) / (2 + e); r[HUD.Crisis] = 0 }
      if (!(r[HUD.OvOrders] <= SEAT.placateMul)) { const b = bindAt(h, d), m = b && D.kind[d] !== DecisionKind.Disaster ? coverOf(b.paid) : SEAT.placateMul; r[HUD.Overthrow] *= m; r[HUD.OvOrders] = m } // (lane Z2: paid again, the gold quiets fewer)
      r[HUD.Unrest] *= SEAT.placateUnrest
      break
    case K.Purge: {
      const m = r[HUD.OvOrders] > 0 ? r[HUD.OvOrders] : 1
      if (r[HUD.Overthrow] > 0) { r[HUD.Overthrow] *= PURGED / m; r[HUD.OvOrders] = PURGED }
      break
    }
    case K.NameHeir: {
      const law = D.info?.[d] ?? -1, born = D.orderTarget[D.orderStart[o]]
      // (the next succession only: ContestCalm, the later ones', stays; in a crisis Contest is 0 and the next is ContestCalm)
      r[HUD.Contest] = (r[HUD.Contest] || r[HUD.ContestCalm] || 0) * (born === law ? SEAT.designateLaw : bindAt(h, d) ? overLawOf(bindAt(h, d)!.authority) : SEAT.designateOver)
      break
    }
    case K.SuePeace: case K.OfferTribute: r[HUD.WarLoss] = 0; r[HUD.Wars] = 0; break
    default: return NaN
  }
  return oddsOfRow(r)
}

/** What leaving story card d adds to the deferral: its court's pick is carried out as well (0 another card). */
export const storyLeft = (h: History, d: number): number => { const D = h.seat!.decisions; return isStoryKind(D.kind[d]) && D.courtPick[d] >= 0 ? storyDefers(h, d, D.courtPick[d]) : 0 }
/** lane v8b (AI play-test #8: "at least 1 chance in 7 … that is the throne lost" was some, high and grave on three cards): the one word for it, by the scale of the lords' league (bind.ts Endure: from 8 in 100 that the throne goes). */
export const PURGE_RISK = 'grave'
const purges = (h: History, d: number, option: number): boolean => { const D = h.seat!.decisions, o = D.optStart[d] + option; for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === OrderKind.Purge) return true; return false }
/** A story's arrest is a purge like any other: its chance (merge v7, AI play-test: the one grave option without one). */
function storyArrest(h: History, d: number, option: number): string {
  const D = h.seat!.decisions, o = D.optStart[d] + option
  for (let j = D.orderStart[o]; j < D.orderStart[o + 1]; j++) if (D.orderKind[j] === OrderKind.Purge) return 'At least 1 chance in 7 that it goes wrong, and that is the throne lost.'
  return ''
}

/** The stakes of option `option` of decision d. */
export function stakesOf(h: History, d: number, option: number): Stakes {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  const key = D.optKey[o]
  const court = D.orderStart[o] === D.orderStart[o + 1]
  let likely = court ? courtWords(key, D.kind[d]) : LIKELY[key] ?? ''
  // lane N3c: the masons' ask (Patronage, info >= 16)
  const ask = D.kind[d] === DecisionKind.Patronage && (D.info?.[d] ?? -1) >= 16
  if (ask) likely = court ? 'The masons go unpaid: they go home, and the work is left unfinished.' : 'The masons are paid, and the work goes on.'
  // (lane N3d: the court moves from a flood or a quake, not "escapes the sickness"; a usurper's purge is of the old house's men)
  if (key === K.MoveCourt && D.kind[d] !== DecisionKind.Plague) likely = 'The court leaves the stricken capital for a sounder seat; the old capital may sulk.'
  if (key === K.MoveCourt && !court) { // (lane R4: say where: play-test #3 "the court moved" and never where)
    const t = D.orderTarget[D.orderStart[o]]
    if (t >= 0 && t < h.settlements.length) likely = likely.replace(/^The court (leaves the stricken capital for a sounder seat|escapes the sickness)/, (m) => `${m} at ${spokenNameAt(h, t, D.year[d])}`)
  }
  if (key === K.Purge && D.kind[d] === DecisionKind.Crisis) likely = `The usurper’s throne is safer while it holds; ${oldCourt(h, d) === 'the old house' ? 'the old house' : 'the old ruler’s men'} will remember.`
  likely = hiddenLikely(h, d, option) ?? seekAllyLikely(h, d, option) ?? likely // lane R1; lane W1
  if (court && key === K.Endure && D.kind[d] === DecisionKind.Disaster) likely = 'Nothing is done: the stricken bury their dead and rebuild without the crown.' // (lane W4: not "the crisis runs its course")
  if (isStoryKind(D.kind[d])) likely = [storyOption(h, d, option)?.likely ?? '', storyArrest(h, d, option), storyAuthority(h, d, option)].filter(Boolean).join(' ') // lane ts0
  if (key === K.LawDecides) {
    const law = D.info?.[d] ?? -1
    const x = law >= 0 ? heirOf(h, d, law) : null
    if (x) likely = `No one is named: the law’s heir, ${heirPhrase(x)}, succeeds unless the lords contest it.`
  }
  const mine = rivalOption(h, d, option), aim = aimOption(h, d, option) // lane Y2: the rival's options and the ambitions say it themselves
  if (mine !== null) return { likely: mine.note, win: '', price: '', risk: mine.risk, odds: '', oddsAfter: NaN }
  const war = steerOption(h, d, option) ?? reckonOption(h, d, option) // lane Z1, lane Z2
  if (war !== null) return { likely: `${war.win} ${war.price}`, win: war.win, price: war.price, risk: war.risk, odds: '', oddsAfter: NaN }
  if (aim !== null) return { likely: aim.note, win: '', price: '', risk: riskWord(key), odds: '', oddsAfter: NaN }
  const r0 = hudRowOf(h, d)
  const now = r0 ? oddsOfRow(r0) : NaN
  const after = oddsAfter(h, d, option)
  let odds = Number.isFinite(now) && Number.isFinite(after) && Math.abs(after - now) >= 0.005 ? `Odds of 50 years unshaken: ${pct(now)} → ${pct(after)}` : ''
  let risk = riskWord(key)
  if (purges(h, d, option)) risk = PURGE_RISK // lane v8b
  // (lane W1: a war's risk is that of everyone it would be fought against, not one word for every Strike)
  if (!court && D.orderKind[D.orderStart[o]] === OrderKind.War) { const g = warGravity(foeRows(h, d)); if (g === 'grave') risk = 'grave'; else if (g === 'light') risk = 'some'
    const c = gateOf(foeRows(h, d)); if (c >= 0.25) risk = 'grave'; else if (c > 0 && risk !== 'grave') risk = 'high'
    const z = costRisk(foeRows(h, d)); if (z) risk = z } // (lane Z1b: the counted odds, and the capital's, say it: a strong neighbour beside the capital made a war of 9 chances in 10 "grave", and the capital fell in 2 such of 509) // lane Z1 // (lane Y3: a capital at stake is never "some")
  // (merge r5: a march's risk is the captains' own reckoning, and fighting on a war declared on us that of the enemy's strength, not one word for every such card)
  const town = key === K.MarchOn ? foeRows(h, d).find((f) => f.role === FoeRole.Town) : undefined
  if (town) risk = marchRisk(town.join)
  if (key === K.FightOn && D.kind[d] === DecisionKind.WarOnUs) { const x = sideOf(foeRows(h, d)); if (Number.isFinite(x)) risk = costRisk(foeRows(h, d)) || fightRisk(x, atOurGates(foeRows(h, d)) !== undefined) } // (merge v7: by the chance that it costs more than it wins, where that is told)
  if (key === K.Commission && !court && r0) { // (lane N3c; lane R4: the years left and the asks left as the court can reckon them)
    const kind = tidingAt(h, d)?.other ?? (D.info?.[d] ?? -1) % 16 // (lane v8a: a quiet year's card names the work itself)
    const most = asksOf(h)
    if (!ask) odds = workOdds(r0, kind, -1, most)
    else { const a = masonsAsk(h, d); odds = workOdds(r0, kind, a.left, most - a.n) }
  }
  // (lane N3d: one scale on the succession card: naming the law's own heir is the safest road (fewer contest it), leaving it to the
  // law is the contest as it stands, naming another is the risk; "Let the law decide" says its odds too, unchanged)
  if (D.kind[d] === DecisionKind.Heir) {
    const law = D.info?.[d] ?? -1
    if (key === K.NameHeir && !court) risk = D.orderTarget[D.orderStart[o]] === law ? 'low' : 'high'
    else if (key === K.LawDecides) { risk = 'some'; if (Number.isFinite(now)) odds = `Odds of 50 years unshaken: ${pct(now)}, unchanged` }
  }
  const b = bargain(h, d, option) // lane Y3
  const no = obeyWords(h, d, option) // lane Z2: the lords may not carry it out: the first thing to know of its price
  if (b && no) b.price = `${no} ${b.price}`
  return { likely: b ? `${b.win} ${b.price}` : likely, win: b?.win ?? '', price: b?.price ?? '', risk, odds, oddsAfter: key === K.LawDecides && Number.isFinite(now) ? now : after }
}

/**
 * lane N3c: the odds a commissioned work is finished, if things stay as they are: no crown default, coup or rising (the HUD's
 * yearly hazards: overthrow, default, a town's rising) through the years of work left (a rough figure; a war only halts it).
 * lane R4 (play-test #3: 11% → 25% → 100% with no word): the years left (`left`, -1: the middle of its build years) and that
 * yearly risk are said, so a move is read from the line itself; never "100%"; the masons' asks still to come (`asks`), not
 * "will ask for more" on the last.
 */
export function workOdds(r: ArrayLike<number>, kind: number, left = -1, asks: number = SEAT.overrunAsks): string {
  const v = (i: number) => (Number.isFinite(r[i]) ? r[i] : 0)
  const [lo, hi] = commissionBuild(kind)
  const rate = v(HUD.Overthrow) + Math.min(0.05, v(HUD.Default)) + v(HUD.Revolt)
  const yrs = left >= 0 ? Math.max(1, Math.round(left)) : Math.round((lo + hi) / 2)
  const risk = rate < 0.001 ? 'almost nothing threatens it now (no coup, rising or default in sight)' : `a coup, a rising or a default threatens it at ${(rate * 100).toFixed(rate < 0.1 ? 1 : 0)}% a year now`
  const more = asks <= 0 ? 'this is the masons’ last ask' : asks === 1 ? 'the masons may ask once more' : `the masons will ask for more ${asks === 2 ? 'twice' : `${asks} times`} on the way`
  const span = left >= 0 ? `about ${yrs} more year${yrs === 1 ? '' : 's'} of a ${lo}–${hi}-year work` : `${lo}–${hi} years of work, about ${yrs}`
  return `Odds the work is finished: ${pct(Math.exp(-yrs * rate))} (${span}; ${risk}; ${more}; the realm’s 50-year odds do not move)`
}

/** lane Y3: how often the masons of a work ask for more (once from link version 6). */
export const asksOf = (h: History): number => (weighed(h) ? BARGAIN.asks : SEAT.overrunAsks)

/**
 * lane R4: the masons' ask on Patronage decision d (info >= 16): which ask it is (1-based, at most SEAT.overrunAsks), the card it
 * follows (the commission, -1 unknown) and the years of work left as the court can reckon them (the asks come a third and two
 * thirds of the way: the years so far x (asks + 1 - n) / n, within the work's build years).
 */
export function masonsAsk(h: History, d: number): { n: number; from: number; left: number } {
  const D = h.seat!.decisions
  let n = 1, from = -1
  for (let x = d - 1; x >= 0; x--) {
    if (D.kind[x] !== DecisionKind.Patronage || D.polity[x] !== D.polity[d] || D.subject[x] !== D.subject[d]) continue
    if ((D.info?.[x] ?? -1) >= 16) { n++; continue }
    from = x
    break
  }
  const most = asksOf(h)
  n = Math.min(n, most)
  const [lo, hi] = commissionBuild((D.info?.[d] ?? -1) % 16)
  const done = from >= 0 ? Math.max(1, D.year[d] - D.year[from] - 1) : NaN
  const total = Number.isFinite(done) ? Math.min(hi, Math.max(lo, (done * (most + 1)) / n)) : (lo + hi) / 2
  const left = Number.isFinite(done) ? Math.max(1, total - done) : (total * (most + 1 - n)) / (most + 1)
  return { n, from, left }
}

/**
 * lane R4: an option whose walls would be a no-op (play-test #3: "Garrison the town" offered for a town too small, and the
 * outcome "no walls were raised (too small a town)"): a Fortify order at a town that already has walls, or with fewer people
 * than the order needs (ORDERS.fortifyPop of WALLS.pop, a capital's WALLS.capitalPop: polity/danger.ts), at the card's year
 * (the snapshot's people). '' when it could act, else the reason. The card does not offer it.
 */
export function wallsNoop(h: History, d: number, option: number): string {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  if (D.orderStart[o + 1] === D.orderStart[o] || D.orderKind[D.orderStart[o]] !== OrderKind.Fortify) return ''
  if (D.optKey[o] === K.Grant && bindAt(h, d)) return '' // (lane Z2: a charter is a charter, with or without the walls)
  const t = D.orderActor[D.orderStart[o]], y = D.year[d]
  if (t < 0 || t >= h.settlements.length || !h.population) return ''
  if (D.kind[d] === DecisionKind.Rival) return '' // (lane Y2: a ditch and a garrison where the town is too small for stone: seat/rival.ts)
  for (const x of h.structures) if (x.type === StructureType.Walls && x.settlement === t && x.builtYear <= y && (x.lostYear < 0 || x.lostYear > y)) return 'its walls are already up'
  const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval)))
  const pop = h.population[q * S + t]
  const P = h.polities?.[D.polity[d]]
  let cap = -1
  if (P) for (let i = 0; i < P.capitals.length && P.capitalYears[i] <= y; i++) cap = P.capitals[i]
  const need = ORDERS.fortifyPop * (t === cap ? WALLS.capitalPop : WALLS.pop)
  return Number.isFinite(pop) && pop < need ? 'too small a town' : ''
}

/** The heir option's label: "Name Aru (son, 23) heir, the law's choice". */
export function heirOptionLabel(h: History, d: number, option: number): string | null {
  const D = h.seat!.decisions
  const o = D.optStart[d] + option
  if (D.optKey[o] !== K.NameHeir || D.orderStart[o + 1] === D.orderStart[o]) return null
  const born = D.orderTarget[D.orderStart[o]]
  const x = heirOf(h, d, born)
  if (!x) return null
  const law = D.info?.[d] ?? -1
  return `Name ${heirPhrase(x)} heir${born === law ? ', the law’s choice' : ''}`
}

/** The heirs line of an Heir card's situation: "The heirs: Aru (son, 23), Mina (daughter, 20)". */
export function heirsLine(h: History, d: number): string {
  const xs = heirsAt(h, d)
  return xs.length === 0 ? '' : `The heirs: ${xs.map(heirPhrase).join(', ')}.`
}
