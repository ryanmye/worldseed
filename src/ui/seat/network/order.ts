// network (lane z3, link version 7): the voice of a hidden order (NetOrigin.Order): what a house held together by a faith says where a merchant house talks of
// money. One sentence more for each story at the door, and its own words for the season, the back room, a realm won and the ends. DOM-free.
import { NetOrigin, NetTaleId as T } from '../../../contract.ts'
import type { History } from '../../../contract.ts'

export const isOrderHouse = (h: History): boolean => h.seat?.network?.origin === NetOrigin.Order
/** The faith of a hidden order, by name. */
export const faithOf = (h: History, f: number): string => (f >= 0 && h.faiths?.[f] ? `the ${h.faiths[f].name} faith` : 'the old faith')
export const ourFaith = (h: History): string => faithOf(h, h.seat?.network?.faith ?? -1)

/** What the order sees in a story ('' for a merchant house). */
export function orderSees(h: History, id: number, second: boolean): string {
  if (!isOrderHouse(h)) return ''
  const f = ourFaith(h)
  if (second) return id === T.General ? ' There is a candle on the table that was not there last time.' : id === T.Name ? ' “I said your prayers out there,” says the guest. “All of them. There was time.”' : id === T.Strangers ? ' There is a niche behind the oven there, just deep enough for a lamp.' : ''
  switch (id) {
    case T.General: return ' Under the last hill is a line of our evening prayer, and it was not we who wrote it.'
    case T.Letter: return ` The pilgrim was of ${f}, and asked us for the last words. We said them.`
    case T.Heirs: return ' Before the soup, both of them looked at the lamp over the door, a moment longer than guests do.'
    case T.Name: return ` The family built the first shrine of ${f} here, and has forgotten where. We have not.`
    case T.Singer: return ' Three of the forty songs are hymns, if you know where to breathe.'
    case T.Street: return ' There is no lamp over that door. Some of ours have stopped looking for one.'
    case T.Book: return ' The clerk came down to confess, and brought the books because they were heavier than the sin.'
    case T.Strangers: return ' At the door they made the sign that is made to nobody but us.'
    case T.Watcher: return ' On the last page, crossed out, are the words we say when the lamp is lit.'
    case T.Creditor: return ' There is alms money in the box under the stairs. It is not ours to pay with, and the guest has seen the box.'
    case T.Favour: return ' The rule says that we carry what we are asked to carry. It says nothing about string.'
    case T.Wedding: return ' The bride’s mother has asked, very quietly, whether there is anyone here who still knows the old blessing.'
  }
  return ''
}
/** The season's opening words, and what the order can do with it. */
export const orderSeason = (_h: History, q: string): string => `The court of ${q} has come to town for the season, and some of it finds the stairs down to the lamp. Nobody here can be bought. We can promise what they pray for, or let them know what has been confessed.`
/** What is promised to one of them, by what they want; how they are leaned on, by their weakness. */
export const ORDER_PROMISE = ['bread and coin for their kin', 'a task that is worthy of them', 'a house of the faith to go to', 'justice, and on whom', 'one duty, and then silence'] as const
export const ORDER_PRESS = ['the debts, and who forgave them', 'what was said on the stairs', 'the sin of pride, by example', 'a prayer for the family, by name', 'the dark, and who is in it'] as const
/** A quiet season below stairs. */
export const orderMoods = (h: History): readonly string[] => ['The lamp burned all week, and nobody upstairs asked what oil costs.', 'Eleven came down to pray, and twelve went up. The twelfth had only been looking for the cellar.', `A child in the kitchen knows the whole evening prayer of ${ourFaith(h)}. Nobody admits to having taught it.`, 'The poor had soup, the roof had none, and the books agree with the rule.', 'It was a feast day, and we served fish and kept our faces straight.', 'Somebody has carved the sign into the best table, very small. It was sanded off by morning.']
export const orderHolds = (q: string): string => ` Each of them has stood before the lamp and said the words. The temples of ${q} ring for the crown; the crown asks four people what to do, and they ask us, and we pray about it.`
export const orderRuled = (h: History, q: string, mine: string): string => ` Nobody was bought for it. ${mine ? `${mine} said the evening prayer in four different houses, at the same hour, and` : 'Those who served'} never once spoke of it at court. In ${q} the poor eat better than they did, and thank the weather. The lamp of ${ourFaith(h)} is still in the cellar. It turns out that it lights the whole street.`
export const orderBroken = (h: History): string => ` They took the lamp up into the daylight, and found that it was only a lamp. The faith was never in the cellar. In some kitchen, somebody is teaching a child the evening prayer of ${ourFaith(h)}, and does not say where it is from.`
