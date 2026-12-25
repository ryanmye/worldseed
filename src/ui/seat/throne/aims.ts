// lane v11: the words of an ambition that stands still (link version 11; sim/history/seat/aims.ts): how far it has come, why it does not move, and what would move
// it. DOM-free; everything is read from the card's own row (SeatTiding.aim, deeds), and every chance and price is the one the order acts by.
import { AimWhy as Y, AmbitionKind as Am, CauseDeed as D, OrderKind, OrderStatus, SeatOptionKey as K } from '../../../contract.ts'
import type { History, SeatTiding } from '../../../contract.ts'
import { AIM } from '../../../sim/history/seat/aimParams.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { goalCountWords, goalName } from './ambition.ts'
import { revenueWords } from './bargain.ts'
import { sumBadge } from './bind.ts'
import { chanceWords, strengthWords } from './warWords.ts'
import { peaceBadge, peaceBargain, peaceCame, peaceLabel } from './peaceCard.ts'

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const pc = (x: number) => `${Math.round(100 * x)}%`
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
export const num = (n: number): string => NUM[n] ?? String(n)
/** The matters of this kind before this one (the same does not read twice alike). */
const nthOf = (h: History, x: SeatTiding): number => { const T = h.seat!.tidings!; return T.slice(0, T.indexOf(x)).filter((z) => z.why === x.why).length }

export function aimTitle(h: History, x: SeatTiding): string {
  const a = x.aim!, name = goalName(a.kind, h)
  return [`${name}: ${num(a.still)} years, and no nearer`, `${name}: still ${a.n} of ${a.need}`][nthOf(h, x) % 2]
}

/** Why it does not move. */
function whyWords(h: History, x: SeatTiding, us: number): string {
  const a = x.aim!, q = x.foe >= 0 ? otherWord(h, x.foe, us) : '', t = x.town >= 0 ? townWord(h, x.town, x.year) : ''
  switch (a.why) {
    case Y.Richer: return a.x >= 1 ? `We are the richest today, by a little; ${q} is next.` : `${cap(q)} is richer: we have ${pc(Math.min(0.99, a.x))} of its wealth.`
    case Y.Truce: return a.x > x.year ? `Every neighbour is a friend, or has our word: the first truce ends in ${a.x}, with ${q}.` : 'Every neighbour is a friend, or bound to us.'
    case Y.Strong: return a.kind === Am.Monument ? 'We are at war, and masons do not work in one.' : `Every neighbour is as strong as we are, or stronger. The least of them is ${q}, whose army is ${strengthWords(x.strength)}.`
    case Y.Nobody: return a.kind === Am.Union ? 'No other crown lies on our border.' : 'No realm and no free town lies on our border.'
    case Y.Poor: return `The masons ask ${revenueWords(a.y)} before the first stone, and the chest holds ${a.x.toFixed(1)}.`
    case Y.NoHouse: return `No court near us would have a wedding now.`
    case Y.NoCity: return q ? `The holy city, ${t}, belongs to ${q}.` : `The holy city, ${t}, answers to nobody.`
    case Y.NoPlace: return 'No town of ours that is large enough lacks a great work, and the others could not carry one.'
    case Y.Spent: return `${cap(q)} has given us all of its towns that count; the rest must come from another crown.`
    case Y.OtherFaith: return `The holy city, ${t}, is ours, and the crown prays elsewhere.`
  }
  return a.kind === Am.Union ? 'There are courts that could be asked, and nobody has asked them.' : a.kind === Am.Monument ? `The chest holds ${a.x.toFixed(1)} years of revenue: enough to begin.` : ['Nothing stands in the way but our own peace and quiet.', 'Nobody has forbidden it. Nobody has begun it, either.', 'It could be begun tomorrow, and has been able to for years.'][nthOf(h, x) % 3]
}
export function aimSituation(h: History, d: number, x: SeatTiding): string {
  const a = x.aim!, us = h.seat!.decisions.polity[d]
  const say = [
    'The old chronicler has left a page free for it, and dusts the page.', 'A young lord asked at dinner what this reign is for, and was told to eat.', 'The council has it on the list, between the drains and the choir.',
    'There is a song about it already, which has had to be sung slowly.',
  ][nthOf(h, x) % 4]
  return `${whyWords(h, x, us)} ${cap(goalCountWords(h, a.kind, a.n, a.need))}, and nothing has moved for ${num(a.still)} years. ${say}`
}

const deedOf = (x: SeatTiding, target: number) => x.deeds?.find((y) => y.target === target) ?? null
/** What a Cause order does to whom: the deed, and the town's people and holder as the card's words need them. */
export function causeAt(h: History, d: number, option: number): { deed: number; id: number; odds: number; price: number } | null {
  const S = h.seat!, D0 = S.decisions, o = D0.optStart[d] + option, at = D0.orderStart[o], x = S.tidings?.[D0.info?.[d] ?? -1]
  if (!x || at === D0.orderStart[o + 1] || D0.orderKind[at] !== OrderKind.Cause) return null
  const t = D0.orderTarget[at], y = deedOf(x, t)
  return { deed: t % 16, id: Math.floor(t / 16), odds: y?.odds ?? 0, price: y?.price ?? 0 }
}
const peopleAt = (h: History, t: number, y: number): number => h.population[Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval))) * h.settlements.length + t] ?? 0
export const folk = (h: History, t: number, y: number): string => { const n = peopleAt(h, t, y); return n >= 20 ? ` (${(Math.round(n / 10) * 10).toLocaleString('en-US')} people)` : '' }
/** Who gives or sells the town: as the card's row has it. */
function giver(h: History, x: SeatTiding | undefined, target: number, us: number): string { const q = x?.deeds?.find((z) => z.target === target)?.of ?? -1; return q >= 0 && q !== us ? otherWord(h, q, us) : 'its crown' }

export function causeLabel(h: History, d: number, key: number, target: number): string | null {
  const t = target >= 0 ? Math.floor(target / 16) : -1, D0 = h.seat!.decisions, y = D0.year[d], us = D0.polity[d], n = t > 0 || key === K.AskTown || key === K.BuyTown || key === K.HoldFair ? townWord(h, t, y) : ''
  const P = h.seat!.tidings?.[D0.info?.[d] ?? -1]
  if (P?.peace) { const own = target >= 0 && (key === K.TakeSilver || key === K.MendPeace || key === K.PayWidows) ? peaceLabel(h, d, P, target % 16) : null; if (own) return own }
  switch (key) {
    case K.AskTown: return `Tell ${giver(h, P, target, us)} to give up ${n}`
    case K.BuyTown: return `Buy ${n} from ${giver(h, P, target, us)}`
    case K.HoldFair: return `Found a great fair at ${n}`
    case K.LowerTolls: return 'Lower the tolls by law'
    case K.NewAim: return 'Give it up, and choose another'
  }
  return null
}
export function causeBargain(h: History, d: number, option: number): { win: string; price: string } | null {
  const c = causeAt(h, d, option), D0 = h.seat!.decisions
  if (!c) return null
  const P = h.seat!.tidings![D0.info![d]], end = P.peace ? peaceBargain(h, d, P, c.deed, c.id, c.odds, c.price) : null
  if (end) return end
  const y = D0.year[d], us = D0.polity[d], n = townWord(h, c.id, y), q = c.deed === D.Ask || c.deed === D.Buy ? giver(h, P, c.id * 16 + c.deed, us) : ''
  switch (c.deed) {
    case D.Ask: return { win: `${cap(chanceWords(c.odds))} that they give it up: ${n}${folk(h, c.id, y)} ours within the year, and nobody buried.`, price: `Refused, Authority −${AIM.askLoss}, and ${q} does not forget the tone. Given, it remembers that too.` }
    case D.Buy: return { win: `${cap(chanceWords(c.odds))} that they sell ${n}${folk(h, c.id, y)}: ours within the year, by a paper with a seal on it.`, price: `${cap(revenueWords(c.price))}, and it goes into their chest. If they will not sell, only the envoys’ gifts are gone: ${revenueWords(AIM.envoys)}.` }
    case D.Fair: return { win: `For ${AIM.fairYears} years our towns’ trade brings ${pc(AIM.fairTrade - 1)} more, and the silver is spent in them.`, price: `${cap(revenueWords(AIM.fairCost))}, for the halls, the road and the watch.` }
    case D.Tolls: return { win: `What the crown leaves, the towns keep, and they are ${pc(1 - AIM.tollCalm)} calmer today.`, price: `A quarter of the revenue, every year for ${AIM.tollYears} years.` }
    case D.NewAim: return { win: 'The court asks next year what this reign is for, and this one is not asked for again.', price: `Authority −${AIM.drop}: they all heard you say it the first time.` }
  }
  return null
}
export function causeBadge(h: History, d: number, option: number): string | null {
  const c = causeAt(h, d, option)
  if (!c) return null
  const end = peaceBadge(c.deed, c.price, sumBadge)
  if (end) return end
  switch (c.deed) {
    case D.Ask: return 'No silver'
    case D.Buy: case D.Fair: return sumBadge(c.price)
    case D.Tolls: return `−${pc(AIM.tolls)} revenue`
    case D.NewAim: return `Authority −${AIM.drop}`
  }
  return null
}
/** What leaving it be costs. */
export const aimLeft = (x: SeatTiding): string => `It stays at ${x.aim!.n} of ${x.aim!.need}, until something else moves it.`

/** What came of a Cause order, for the "Because you…" line. */
export function causeCame(h: History, d: number, year: number): string {
  const S = h.seat!, D0 = S.decisions, k = (h.orders ?? []).findIndex((o) => o.kind === OrderKind.Cause && o.year === D0.year[d] + 1), r = k >= 0 ? h.orderOutcomes?.[k] : undefined
  const o = D0.chosen[d], c = o >= 0 ? causeAt(h, d, o) : null
  if (!c || !r || r.year > year) return ''
  const ok = r.status === OrderStatus.Fulfilled, n = townWord(h, c.id, r.year), q = c.deed <= D.Buy ? giver(h, S.tidings![D0.info![d]], c.id * 16 + c.deed, D0.polity[d]) : ''
  if (c.deed >= D.Silver) return peaceCame(h, S.tidings![D0.info![d]], D0.polity[d], c.deed, ok)
  switch (c.deed) {
    case D.Ask: return ok ? `${q} gave up ${n}, and sent the keys on a very old cushion` : `${q} kept ${n}, and had our letter read aloud at dinner`
    case D.Buy: return ok ? `${q} sold us ${n}, and counted the silver twice` : `${q} would not sell ${n}; our envoys left their gifts behind`
    case D.Fair: return ok ? `the first fair at ${n} was held in the rain, and sold out of hats` : 'the chest could not pay for the fair'
    case D.Tolls: return 'the toll-gates stand open, and the toll-keepers have taken up fishing'
  }
  return ''
}
