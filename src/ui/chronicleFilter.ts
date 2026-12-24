// Categories of chronicle entries for the chronicle's filter (chronicle.ts).

import type { History, HistoryEvent } from '../contract.ts'
import { EntryKind } from './historyIndex.ts'
import { isWallEvent } from './polityFormat.ts'
import { isFaithEvent, isRulersEvent } from './rulersData.ts'
import { isOrderEvent, orderEventIsPolitics } from './nudgeFormat.ts'
import { isBattleEvent } from './battleFormat.ts'

/** Filter labels; index 0 shows everything, the others one category each. */
export const CHRONICLE_FILTERS: readonly string[] = ['All', 'Politics and war', 'Settlement', 'Trade and exploration', 'Nature and crops', 'Sickness', 'Travel']
const POLITICS = 1, SETTLEMENT = 2, TRADE = 3, NATURE = 4, SICKNESS = 5, TRAVEL = 6
// rulers, religion: two more categories (pushed on their own line, found by name, so other additions merge beside them)
;(CHRONICLE_FILTERS as string[]).push('Rulers', 'Faiths')
const RULERS = CHRONICLE_FILTERS.indexOf('Rulers'), FAITHS = CHRONICLE_FILTERS.indexOf('Faiths')
// ideas: one more (on its own line, found by name; offered only when the history has ideas)
;(CHRONICLE_FILTERS as string[]).push('Ideas')
const IDEAS = CHRONICLE_FILTERS.indexOf('Ideas')
// battles: one more (on its own line, found by name; offered only when the history has battles)
;(CHRONICLE_FILTERS as string[]).push('Battles')
const BATTLES = CHRONICLE_FILTERS.indexOf('Battles')
/** The order the filter lists them in (indices into CHRONICLE_FILTERS, which stay the stored values): rulers and faiths beside politics. */
export const CHRONICLE_FILTER_ORDER: readonly number[] = [0, POLITICS, BATTLES, RULERS, FAITHS, SETTLEMENT, TRADE, NATURE, SICKNESS, TRAVEL, IDEAS]
/** Whether filter i is offered only when the history has entries of its kind (Rulers, Faiths: a history without them shows the filter as before). */
export const isOptionalFilter = (i: number) => i === RULERS || i === FAITHS || i === IDEAS || i === BATTLES

/** Category (1 .. CHRONICLE_FILTERS.length - 1) of a chronicle entry of kind `kind` whose first member is `first` (null for non-event members). */
export function entryCategory(h: History, kind: number, first: HistoryEvent | null): number {
  // rulers (80-88 and their groups) and faiths (89-97 and theirs)
  if (kind === EntryKind.Rulers || (kind === EntryKind.Single && first && isRulersEvent(first.type as number))) return RULERS
  if (kind === EntryKind.Faiths || (kind === EntryKind.Single && first && isFaithEvent(first.type as number))) return FAITHS
  // ideas (120-123 and their groups)
  if (kind === EntryKind.Ideas || (kind === EntryKind.Single && first && (first.type as number) >= 120 && (first.type as number) <= 123)) return IDEAS
  // battles (220-229; lane R5: 470-479)
  if (kind === EntryKind.Single && first && isBattleEvent(first.type as number)) return BATTLES
  switch (kind) {
    case EntryKind.PolityGains:
    case EntryKind.Raids:
    case EntryKind.SmallRaids:
    case EntryKind.Revolts:
    case EntryKind.Bonds:
    case EntryKind.Alliances:
    case EntryKind.Blockades:
    case EntryKind.Forts:
    case EntryKind.BorderDisputes:
      return POLITICS
    case EntryKind.FamineBurst:
      return NATURE
    case EntryKind.Disease:
      return SICKNESS
    case EntryKind.Tourism:
      return TRAVEL
    case EntryKind.Foundings:
    case EntryKind.Migrations:
      return SETTLEMENT
    case EntryKind.TradeOpenings:
    case EntryKind.TradeClosings:
    case EntryKind.TradeDanger:
    case EntryKind.Repaths:
    case EntryKind.Named:
    case EntryKind.Landfalls:
    case EntryKind.Goods:
      return TRADE
  }
  if (!first) return TRADE
  const t = first.type as number
  // 20-43: polities, the second version's smuggling and piracy included (they are the outlaw side of trade policy and war)
  if (t >= 20 && t <= 43) return POLITICS
  if (t >= 190 && t <= 194) return POLITICS // oaths, balance, arms
  if (t >= 210 && t <= 219) return POLITICS // finance (the money of states)
  if (t >= 200 && t <= 209) return POLITICS // governments (charters, communes, signorie, theocracies)
  if (t >= 240 && t <= 249) return POLITICS // society (classes and the secular cycle)
  if (t >= 230 && t <= 239) return POLITICS // beliefs (intrigue between states)
  if (t === 166 || t === 167) return POLITICS // families: marriages into ruling houses, backed civil wars
  if (t >= 161 && t <= 169) return TRADE // families: the merchant houses
  if ((t === 4 || t === 7) && isWallEvent(h, first)) return POLITICS
  if ((t === 4 || t === 7) && h.structures?.[first.other]?.type === 3) return POLITICS // forts
  if ((t === 4 || t === 7) && (h.structures?.[first.other]?.type === 4 || h.structures?.[first.other]?.type === 5)) return TRADE // mines and merchants' quarters
  // disease (66-72) and the sickness a first contact brings (19)
  if (t === 19 || (t >= 66 && t <= 72)) return SICKNESS
  // tourism (100-105): leisure travel, resorts and their fashion, sights
  if (t >= 100 && t <= 105) return TRAVEL
  // renaming (110): a place renamed by conquest, cession, a new capital, a faith, trade or restoration
  if (t === 110) return POLITICS
  // orders (170-173): the player's nudges, by kind (a state's or a town's, a people's)
  if (isOrderEvent(t)) return orderEventIsPolitics(h, first) ? POLITICS : TRADE
  // claims (130): border disputes between states
  if (t === 130) return POLITICS
  // seat (270-279): the player's seat and its court
  if ((t >= 270 && t <= 279) || (t >= 182 && t <= 184) || (t >= 473 && t <= 475)) return POLITICS // (and deference, 182-184)
  // absentee (185-187): a realm governed in its ruler's name, ruled in person again, a ruler taken captive
  if (t >= 185 && t <= 187) return POLITICS
  // landmarks (140-146): great buildings are the settlements' (a house of worship rededicated, the faiths')
  if (t === 146) return FAITHS
  if (t >= 140 && t <= 145) return SETTLEMENT

  // disasters (260-268): eruptions, quakes, waves, floods, droughts, climate epochs
  if (t >= 260 && t <= 268) return NATURE
  if (t === 2 || (t >= 17 && t <= 19) || (t >= 44 && t <= 49)) return NATURE
  if (t === 8 || t === 9 || (t >= 10 && t <= 15)) return TRADE
  // goods (50-65): deposits, crafts, secrets, lanes and posts are trade and exploration
  if (t >= 50 && t <= 65) return TRADE
  // merchant capital (160): merchant houses leaving a bypassed mart
  if (t === 160) return TRADE
  // danger on the way (150-151): trade routes forsaken and trodden again
  if (t === 150 || t === 151) return TRADE
  return SETTLEMENT
}
