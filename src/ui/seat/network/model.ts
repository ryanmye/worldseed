// network (lane sn0): the decision screen's model for a Network seat's card (cardModel.ts hands over to it): the same shape as a throne's, with the
// network's panel in place of the Authority meter. The bots read exactly this.
import { DEFER_OPTIONS } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import type { CardModel, CardOptionModel } from '../cardModel.ts'
import type { OptionTint } from '../seatFormat.ts'
import { SeatOptionKey as K } from '../../../contract.ts'
import { netBadge, netCallbacks, netCardAt, netNews, netOptionLabel, netOptionNote, netPanel, netRiskWord, netSituation, netTitle } from './words.ts'

const TAG: Record<number, readonly [string, OptionTint]> = {
  [K.OpenHouse]: ['House', 'works'], [K.OpenAbroad]: ['House', 'discovery'], [K.CloseHouse]: ['House', 'court'], [K.PlaceInformer]: ['Whispers', 'discovery'], [K.PayInformer]: ['Whispers', 'coin'],
  [K.DropInformer]: ['Whispers', 'court'], [K.SellWord]: ['Whispers', 'coin'], [K.UseWord]: ['Officials', 'diplomacy'], [K.BuyOfficial]: ['Officials', 'diplomacy'], [K.PutForward]: ['Officials', 'diplomacy'],
  [K.DropOfficial]: ['Officials', 'court'], [K.RemoveRuler]: ['The covert arm', 'war'], [K.BuySilence]: ['Secrecy', 'coin'], [K.LieLow]: ['Secrecy', 'court'],
  [K.PullWar]: ['The realm', 'war'], [K.PullPeace]: ['The realm', 'diplomacy'], [K.PullCalm]: ['The realm', 'coin'], [K.PullLevy]: ['The realm', 'coin'],
}

export function networkCardModel(h: History, d: number, n: number, total: number): CardModel {
  const D = h.seat!.decisions, c = netCardAt(h, d)!
  const options: CardOptionModel[] = []
  for (let i = 0; i < D.optStart[d + 1] - D.optStart[d]; i++) {
    const o = D.optStart[d] + i, key = D.optKey[o], court = D.orderStart[o] === D.orderStart[o + 1]
    const label = netOptionLabel(h, d, i) ?? 'Choose', note = netOptionNote(h, d, i), risk = netRiskWord(key, c.options[i])
    const [tag, tint] = TAG[key] ?? ['The house', 'court']
    const badge = court ? 'Wait' : netBadge(c, i)
    options.push({ option: i, key, label, tag, tint, badge, note, court, stakes: { likely: note, risk, odds: '', oddsAfter: NaN }, aria: `${i + 1}. ${label}. ${tag}. ${note} Risk: ${risk}. (${badge})` })
  }
  let prev = h.seat!.seat.from
  for (let x = d - 1; x >= 0; x--) if (D.year[x] < D.year[d]) { prev = D.year[x]; break }
  const pickLabel = netOptionLabel(h, d, D.courtPick[d]) ?? 'Bide our time'
  const hint = 'Routine business: the elders of the house are careful, and never daring.'
  return {
    d, title: netTitle(h, d), sub: `${D.year[d]}${total > 1 ? ` · decision ${n} of ${total}` : ''}`, year: D.year[d], situation: netSituation(h, d),
    authority: { value: 1, cost: 0, body: 'the elders of the house', why: '' },
    network: netPanel(h, d)!, options,
    defer: { option: DEFER_OPTIONS.defer, words: 'Do nothing — let the elders of the house decide', pickLabel, hint, note: `They would choose: ${pickLabel}. ${hint}` },
    place: D.place[d], callbacks: netCallbacks(h, prev, D.year[d]), news: netNews(h, prev, D.year[d]), warEnds: [], hud: null, ambition: '',
  }
}
