// The test players of a shadow network (scripts/scenarios.ts try <seed>:<town>:<year>:strings), as rules over its cards: lane sn0's, whose balance
// was measured with them (plans/SHADOW_SLICE.md). The throne's personas (src/bots) only know what a card's options are, not how a network is built.
import * as C from '../src/contract.ts'
import type { History, HistoryOptions, SeatOptions } from '../src/contract.ts'
import { createHistoryRun, generateWorld } from '../src/sim/index.ts'

const K: any = C.SeatOptionKey
export const NET_PLAYERS = ['skilled', 'player', 'careful', 'bold', 'recipe']
const L: Record<string, number[]> = {
  recipe: [K.BuySilence, K.Approach, K.PutForward, K.PayInformer, K.MindFamily, K.StandBehind, K.CoverTraces, K.BuyOfficial, K.PlaceInformer, K.LookOver, K.UseWord, K.OpenHouse, K.PullLevy, K.Bide, K.NoOne, K.KeepWord, K.MakeLife],
  careful: [K.EmptyRooms, K.OfferWant, K.Approach, K.LieLow, K.SaveThem, K.MindFamily, K.PutForward, K.PayInformer, K.CoverTraces, K.StandBehind, K.OpenHouse, K.PlaceInformer, K.OpenAbroad, K.LookOver, K.BuyOfficial, K.PullHeir, K.PullCalm, K.LeaveSpoils, K.BuySilence, K.Bide, K.GoHome, K.KeepWord],
  bold: [K.GiveMaster, K.LeanOn, K.Approach, K.RemoveRuler, K.PullWar, K.TakeSpoils, K.FillCourt, K.BuyOfficial, K.PlaceInformer, K.OpenHouse, K.LookOver, K.SellWord, K.CutLoose, K.CoverTraces, K.PutForward, K.PayInformer, K.OpenAbroad, K.Bide],
  skilled: [K.EmptyRooms, K.OfferWant, K.Approach, K.SaveThem, K.MindFamily, K.StandBehind, K.CoverTraces, K.PutForward, K.PayInformer, K.PlaceInformer, K.BuyOfficial, K.LookOver, K.UseWord, K.OpenHouse, K.PullHeir, K.PullLevy, K.LeaveSpoils, K.LieLow, K.BuySilence, K.OpenAbroad, K.SellWord, K.GoHome, K.Bide],
  player: [K.EmptyRooms, K.SaveThem, K.MindFamily, K.PutForward, K.PayInformer, K.StandBehind, K.CoverTraces, K.OfferWant, K.BuyOfficial, K.Approach, K.PlaceInformer, K.BuySilence, K.OpenHouse, K.UseWord, K.LookOver, K.FillCourt, K.PullHeir, K.PullLevy, K.LieLow, K.LeaveSpoils, K.GiveMaster, K.Flee, K.GoHome, K.OpenAbroad, K.Bide],
  exile: [K.Flee, K.GoHome, K.SendForThem, K.StandBehind, K.RemoveRuler, K.PlaceInformer, K.OpenAbroad, K.OpenHouse, K.Bide],
  gambler: [K.RemoveRuler, K.PlaceInformer, K.OpenHouse, K.SellWord, K.OpenAbroad, K.Bide],
}

/** The kinds of house a player can be told to found (the first card's option key); one the card does not offer is a merchant house. */
export const NET_ORIGINS: Record<string, number> = { house: K.OriginHouse, order: K.OriginOrder, duke: K.OriginDuke }
/** Those who answer the stories at the door: the answers they can pay for with a third of the purse left, taken in turn. The others let every story be. */
const ANSWERS = new Set(['player', 'skilled', 'careful'])

export function playNetwork(seed: number, seat: SeatOptions, strat: string, span: number, options: HistoryOptions, origin = 'order', stories = false): { history: History; cards: number; o: string } {
  const run = createHistoryRun(generateWorld(seed, { subdivisions: 48 }), { ...options, seat }), end = seat.from + span
  let h: any = null
  while (run.year < end) {
    run.playSeat(end)
    h = run.advanceTo(run.year)
    if (h.seat.lostYear >= 0) break
    const S = h.seat.decisions
    for (let d = 0; d < S.count; d++) if (S.year[d] === run.year) {
      const keys: number[] = [...S.optKey.slice(S.optStart[d], S.optStart[d + 1])], c = h.seat.network.cards[d]
      let o = keys.length - 1
      if (S.kind[d] === C.DecisionKind.NetOrigin) o = Math.max(0, keys.indexOf(NET_ORIGINS[origin]))
      else if (stories && ANSWERS.has(strat) && S.kind[d] === C.DecisionKind.NetDoor) {
        const can = keys.map((_, i) => i).slice(0, -1).filter((i) => c.options[i].cost < 0.67 * c.coin && (c.options[i].odds < 0 || c.options[i].odds >= 0.5))
        if (can.length > 0) o = h.seat.network.tales[S.info[d] >> 1].id === C.NetTaleId.Ruin ? 0 : can[(seed + 3 * d) % can.length] // (a duke with no house left begins again)
      } else if (stories && ANSWERS.has(strat) && S.kind[d] === C.DecisionKind.NetCrackdown && (keys.includes(K.DoorDeal) || keys.includes(K.DoorBack))) o = keys.indexOf(keys.includes(K.DoorDeal) ? K.DoorDeal : K.DoorBack) // (the crown knows of a duke: the peers are spoken to)
      else for (const k of L[strat]) { let i = keys.indexOf(k); if (i < 0) continue
        // (those who answer stories read a season's own warning too: nobody is hired who could not be paid for nine years)
        if (stories && ANSWERS.has(strat) && S.kind[d] === C.DecisionKind.NetPick && c.options[i].asks) {
          const flow = c.income - c.upkeep, sound = (j: number): boolean => { const y = c.options[j], f = flow + y.yearly; return f >= -1 || (c.coin - y.cost) / -f >= 9 }
          i = keys.findIndex((y, j) => y === k && sound(j)); if (i < 0) continue
        }
        const x = c.options[i], net = c.income - c.upkeep
        if (k === K.LookOver && strat !== 'gambler' && net < 5) continue
        if (k === K.OpenHouse && strat === 'recipe' && c.houses >= 3) continue
        if (k === K.OpenHouse && strat === 'bold' && c.houses >= 3) continue
        if (k === K.OpenHouse && strat === 'careful' && (c.stage > 0 || c.houses >= 5)) continue
        if (k === K.Approach) { let best = -1; keys.forEach((y, j) => { if (y === k && c.options[j].odds >= (strat === 'careful' ? 0.55 : 0) && (best < 0 || c.options[j].odds - c.options[j].detail / 200 > c.options[best].odds - c.options[best].detail / 200)) best = j }); if (best < 0) continue; i = best }
        if (strat === 'player') { // spends what it has: an idle purse is approaches, houses, silence
          const rich = c.coin + 12 * net > 60
          if ((k === K.LookOver || k === K.Approach || k === K.UseWord || k === K.FillCourt || k === K.OfferWant) && (!rich || c.exposure > 66 || (k === K.OfferWant && x.cost > 0.6 * c.coin))) continue
          if (k === K.OpenHouse && (c.stage > 1 || c.houses >= 4)) continue
          if (k === K.BuySilence && (c.exposure < 42 || x.cost > 0.5 * c.coin)) continue
          if (k === K.LieLow && c.exposure < 50) continue
          if (k === K.OpenAbroad && c.others.length > 0) continue
          if (k === K.StandBehind && !c.hunter && x.cost > 0.4 * c.coin) continue
        }
        if (strat === 'skilled') {
          if ((k === K.LookOver || k === K.Approach || k === K.UseWord) && (net < 3 || c.exposure > 50)) continue
          if (k === K.OpenHouse && (c.stage > 1 || c.houses >= 5)) continue
          if (k === K.LieLow && c.exposure < 44) continue
          if (k === K.BuySilence && (c.exposure < 55 || c.bribes > 1.2)) continue
          if (k === K.OpenAbroad && c.others.length > 0) continue
        }
        if (k === K.BuySilence && strat === 'careful' && c.stage < 3) continue
        void x; o = i; break }
      // (those who answer stories also know what coin is for: an evening, or something for the town, when it is under two fifths of the purse and nothing above was worth doing)
      if (stories && ANSWERS.has(strat) && S.kind[d] === C.DecisionKind.NetVenue && (keys[o] === K.Bide || keys[o] === K.OpenAbroad)) {
        const j = [K.GoodName, K.GreatEvening].map((k) => keys.indexOf(k)).filter((i) => i >= 0 && c.options[i].cost < 0.4 * c.coin)
        if (j.length > 0) o = j[c.exposure >= 20 || (c.lamp ?? 100) < 60 ? 0 : j.length - 1]
      }

      run.addOrders(C.decisionOrders(h, d, o))
    }
  }
  return { history: h, cards: h.seat.decisions.count, o: C.encodeOrders(h.orders ?? []) }
}
