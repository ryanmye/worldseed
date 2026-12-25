// network (lane sn0): the decision screen's model for a Network seat's card (cardModel.ts hands over to it): the same shape as a throne's, with the
// network's panel in place of the Authority meter. The bots read exactly this.
import { DEFER_OPTIONS } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { DecisionKind, NetDeed, NetStage } from '../../../contract.ts'
import { rulerTitle } from '../throne/callbacks.ts'
import { personName, personOf } from './people.ts'
import { taleAt } from './door.ts' // lane z3
import { netBrief } from './brief.ts' // lane v8c
import type { CardFace, CardModel, CardOptionModel } from '../cardModel.ts'
import type { OptionTint } from '../seatFormat.ts'
import { SeatOptionKey as K } from '../../../contract.ts'
import { SHORT, netBadge, netBig, shortWords, netCallbacks, netCardAt, netNews, netOptionLabel, netOptionNote, netPanel, netRiskWord, netSituation, netTitle } from './words.ts'

const TAG: Record<number, readonly [string, OptionTint]> = {
  [K.OpenHouse]: ['House', 'works'], [K.OpenAbroad]: ['House', 'discovery'], [K.CloseHouse]: ['House', 'court'], [K.PlaceInformer]: ['Whispers', 'discovery'], [K.PayInformer]: ['Our people', 'coin'],
  [K.DropInformer]: ['Our people', 'court'], [K.LookOver]: ['Officials', 'diplomacy'], [K.TurnTo]: ['The house', 'discovery'], [K.EmptyRooms]: ['Secrecy', 'works'], [K.SaveThem]: ['Our people', 'faith'], [K.CutLoose]: ['Our people', 'war'],
  [K.MindFamily]: ['Our people', 'coin'], [K.PromiseThem]: ['Our people', 'diplomacy'], [K.RefuseThem]: ['Our people', 'court'], [K.SendAway]: ['Our people', 'discovery'], [K.HoldThem]: ['Our people', 'war'], [K.GiveMaster]: ['Secrecy', 'war'],
  [K.Flee]: ['Secrecy', 'discovery'], [K.PullHeir]: ['The realm', 'court'], [K.CoverTraces]: ['Secrecy', 'coin'], [K.FillCourt]: ['Officials', 'diplomacy'], [K.StandBehind]: ['The realm', 'coin'], [K.KeepAway]: ['Secrecy', 'court'],
  [K.TakeSpoils]: ['The realm', 'coin'], [K.LeaveSpoils]: ['Our people', 'court'], [K.SendForThem]: ['Our people', 'discovery'], [K.GoHome]: ['The house', 'works'], [K.SellWord]: ['Whispers', 'coin'], [K.UseWord]: ['Officials', 'diplomacy'], [K.BuyOfficial]: ['Officials', 'coin'], [K.Approach]: ['Officials', 'diplomacy'], [K.OfferWant]: ['Officials', 'faith'], [K.LeanOn]: ['Officials', 'war'], [K.PutForward]: ['Officials', 'diplomacy'],
  [K.DropOfficial]: ['Officials', 'court'], [K.RemoveRuler]: ['The covert arm', 'war'], [K.BuySilence]: ['Secrecy', 'coin'], [K.LieLow]: ['Secrecy', 'court'],
  // lane z3
  [K.DoorKind]: ['A kindness', 'faith'], [K.DoorKeep]: ['A paper', 'discovery'], [K.DoorSell]: ['Coin', 'coin'], [K.DoorDeal]: ['A bargain', 'diplomacy'], [K.DoorTakeIn]: ['Our people', 'works'], [K.DoorAgainst]: ['An enemy', 'war'], [K.DoorBack]: ['The realm', 'court'], [K.DoorBackOther]: ['The realm', 'war'],
  [K.GreatEvening]: ['Good will', 'diplomacy'], [K.GoodName]: ['Secrecy', 'works'], [K.OriginHouse]: ['The house', 'coin'], [K.OriginOrder]: ['The house', 'faith'], [K.OriginDuke]: ['The house', 'court'],
  [K.PullAlly]: ['The realm', 'diplomacy'], [K.PullBuild]: ['The realm', 'works'],
  [K.PullWar]: ['The realm', 'war'], [K.PullPeace]: ['The realm', 'diplomacy'], [K.PullCalm]: ['The realm', 'coin'], [K.PullLevy]: ['The realm', 'coin'],
}

/** The medallion of person `id` (throne/heraldry.ts portrait). */
function face(h: History, id: number, year: number): CardFace | undefined {
  const x = personOf(h, id)
  return x ? { key: 900000 + id, female: x.female, age: year - x.born, crowned: false, name: personName(h, x) } : undefined
}
/** Whose face the card shows: the one it is about, else the ruler where the ruler is the matter. */
function cardFace(h: History, d: number): CardFace | undefined {
  const D = h.seat!.decisions, kind = D.kind[d], info = D.info?.[d] ?? -1, c = netCardAt(h, d)!
  if (kind === DecisionKind.NetInformer || kind === DecisionKind.NetTaken || kind === DecisionKind.NetApproach) return face(h, info, D.year[d])
  if (kind === DecisionKind.NetDoor) { const t = taleAt(h, info); return t && t.who >= 0 ? face(h, t.who, D.year[d]) : undefined } // lane z3
  const r = c.reign >= 0 ? h.rulers?.[c.reign] : undefined
  if (r && (kind === DecisionKind.NetTarget || (kind === DecisionKind.NetAftermath && info < NetDeed.HoldLost && info & 1) || (kind === DecisionKind.NetCrackdown && info >= NetStage.Missing))) return { key: r.id, female: r.female, age: D.year[d] - r.born, crowned: true, name: rulerTitle(r) }
  return undefined
}

export function networkCardModel(h: History, d: number, n: number, total: number): CardModel {
  const D = h.seat!.decisions, c = netCardAt(h, d)!
  const options: CardOptionModel[] = []
  for (let i = 0; i < D.optStart[d + 1] - D.optStart[d]; i++) {
    const o = D.optStart[d] + i, key = D.optKey[o], court = D.orderStart[o] === D.orderStart[o + 1]
    const label = netOptionLabel(h, d, i) ?? 'Choose', note = netOptionNote(h, d, i), risk = netRiskWord(h, d, i)
    const [tag, tint] = TAG[key] ?? ['The house', 'court']
    const badge = court ? 'Wait' : netBadge(c, i)
    const who = c.options[i].who >= 0 && (key === K.Approach || c.options[i].asks !== undefined) ? face(h, c.options[i].who, D.year[d]) : undefined
    options.push({ ...(who ? { face: who } : {}), option: i, key, label, tag, tint, badge, note, court, goal: '', stakes: { likely: note, win: '', price: '', risk, odds: '', oddsAfter: NaN }, aria: `${i + 1}. ${label}. ${tag}. ${note} Risk: ${risk}. (${badge})` })
  }
  const short = c.short.map((o, i) => { const label = netOptionLabel(h, d, SHORT + i) ?? 'Choose', [tag, tint] = TAG[o.key] ?? ['The house', 'court']; return { key: o.key, label, tag, tint, badge: o.why === 1 ? 'Shut' : `−${Math.round(o.cost)} marks`, why: shortWords(c, i), note: netOptionNote(h, d, SHORT + i) } })
  let prev = h.seat!.seat.from
  for (let x = d - 1; x >= 0; x--) if (D.year[x] < D.year[d]) { prev = D.year[x]; break }
  const pickLabel = netOptionLabel(h, d, D.courtPick[d]) ?? 'Bide our time'
  const who = cardFace(h, d)
  const news = netNews(h, prev, D.year[d]).filter((t) => D.kind[d] !== DecisionKind.NetTaken || !t.endsWith('was taken.'))
  const chair = c.asks === undefined && c.size !== undefined && D.kind[d] === DecisionKind.NetOffice && h.seat!.network!.held.some((x) => x.polity === c.polity && x.from <= D.year[d] && (x.to < 0 || x.to >= D.year[d])) && [0, 1, 2, 3, 4].filter((i) => c.offices & (1 << i)).length === 3 // (lane z3: our hold on the realm hangs on it)
  const grave = chair || (D.kind[d] === DecisionKind.NetCrackdown && c.stage >= NetStage.Watched) || D.kind[d] === DecisionKind.NetTaken || D.kind[d] === DecisionKind.NetAftermath
  const hint = chair ? 'A grave matter: the elders of the house will try to fill the chair, and no more.' : grave ? 'A grave matter: the elders of the house will do the least that can be done.' : 'Routine business: the elders of the house are careful, and never daring.'
  return {
    d, title: netTitle(h, d), sub: `${D.year[d]}${total > 1 ? ` · decision ${n} of ${total}` : ''}`, year: D.year[d], situation: netSituation(h, d),
    authority: { value: 1, cost: 0, body: 'the elders of the house', why: '' },
    network: netPanel(h, d)!, options, ...(who ? { face: who } : {}),
    defer: { option: DEFER_OPTIONS.defer, words: 'Do nothing — let the elders of the house decide', pickLabel, hint, note: `They would choose: ${pickLabel}.${grave ? ` ${hint}` : ''}` },
    place: D.place[d], callbacks: netCallbacks(h, prev, D.year[d]), news, warEnds: netBig(h, d, prev, D.year[d]).map((x) => ({ ...x, war: -1 })), short, hud: null, ambition: '',
    newsItems: [], newsRest: news, ambitionShort: '', ambitionMore: '', goal: null, rival: '', rivalShort: '', war: null, brief: netBrief(h, d, options.map((o) => o.note)), chest: null, // (merge v6: no ambition and no rival of a throne)
  }
}
