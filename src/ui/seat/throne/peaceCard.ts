// lane v11: the words of the card at a war's end (link version 11; sim/history/seat/peace.ts): what was won and lost, whether it brought what it was fought for,
// who made the peace, and what can still be settled. The figures are the war's own report (warEnd.ts) and the card's row (SeatTiding.peace, deeds). DOM-free.
import { CauseDeed as D } from '../../../contract.ts'
import type { History, SeatTiding } from '../../../contract.ts'
import { AIM } from '../../../sim/history/seat/aimParams.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { folk, num } from './aims.ts'
import { revenueWords } from './bargain.ts'
import { termsSentence } from './steer.ts'
import { chanceWords } from './warWords.ts'
import { warReport } from './warEnd.ts'

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export const peaceTitle = (h: History, d: number, x: SeatTiding): string => warReport(h, h.seat!.decisions.polity[d], x.peace!.war)?.title.replace(/ \([^)]*\)$/, '') ?? 'The war is over'
export function peaceSituation(h: History, d: number, x: SeatTiding): string {
  const us = h.seat!.decisions.polity[d], P = x.peace!, W = h.wars, r = warReport(h, us, P.war), y = x.year
  if (!r) return 'The war is over.'
  const names = (ts: readonly number[]) => (ts.length > 4 ? `${list(ts.slice(0, 3).map((t) => townWord(h, t, y)))} and ${num(ts.length - 3)} more` : list(ts.map((t) => townWord(h, t, y))))
  const s: string[] = [], them = otherWord(h, x.foe, us)
  s.push([r.gained.length ? `${names(r.gained)} ${r.gained.length > 1 ? 'are' : 'is'} ours now.` : '', r.lost.length ? `${names(r.lost)} ${r.lost.length > 1 ? 'are' : 'is'} lost.` : ''].filter(Boolean).join(' ') || (/is no more/.test(r.text) ? `${cap(them)} is no more.` : 'No town changed hands for good.'))
  // what it was fought for
  if (P.goal >= 0 && !r.gained.includes(P.goal) && !r.lost.includes(P.goal)) s.push(P.holder === us ? `It was fought over ${townWord(h, P.goal, y)}, and ${townWord(h, P.goal, y)} is ours.` : `It was fought for ${townWord(h, P.goal, y)}, and ${townWord(h, P.goal, y)} ${P.holder === x.foe ? 'is still theirs' : P.holder >= 0 ? `belongs to ${otherWord(h, P.holder, us)}` : 'answers to nobody'}.`)
  else if (P.goal >= 0 && r.gained.includes(P.goal)) s.push(`${townWord(h, P.goal, y)} is what it was fought for.`)
  const bond = /By its terms ([^.]*)\./.exec(r.text)
  if (bond) s.push(`${cap(bond[1])}.`)
  const signed = termsSentence(h, P.war)
  s.push(signed || 'The captains and the court made the peace; what is left to settle is yours.')
  for (const w of P.also) { const z = warReport(h, us, w); if (z) s.push(`${z.title}.`) }
  if (W.dead[P.war] >= 10) { const n = W.dead[P.war]; s.push(`Some ${(n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10).toLocaleString('en-US')} are dead, both sides counted.`) }
  return s.join(' ')
}

export function peaceLabel(h: History, d: number, x: SeatTiding, deed: number): string | null {
  const us = h.seat!.decisions.polity[d], them = otherWord(h, x.foe, us)
  return deed === D.Silver ? `Make ${them} pay for the war` : deed === D.Mend ? `Make it a friendly peace` : deed === D.Widows ? 'Look after the widows' : null
}
export function peaceBargain(h: History, d: number, x: SeatTiding, deed: number, id: number, odds: number, price: number): { win: string; price: string } | null {
  const us = h.seat!.decisions.polity[d], y = x.year, them = otherWord(h, x.foe, us), n = id >= 0 && deed <= D.Buy ? townWord(h, id, y) : ''
  switch (deed) {
    case D.Ask: return { win: `${cap(chanceWords(odds))} that they give up ${n}${folk(h, id, y)} at the table, while our army still stands where it stands.`, price: `Refused, Authority −${AIM.askLoss}, and the peace begins with an insult.` }
    case D.Buy: return { win: `${cap(chanceWords(odds))} that they sell ${n}${folk(h, id, y)} back: ours within the year.`, price: `${cap(revenueWords(price))}. If they will not sell, only the envoys’ gifts are gone: ${revenueWords(AIM.envoys)}.` }
    case D.Silver: return { win: `${cap(chanceWords(odds))} that ${cap(revenueWords(price)).replace(/^./, (c) => c.toLowerCase())} comes to our chest, out of theirs.`, price: `${cap(them)} will pay it off for a generation, and hate us for every coin.` }
    case D.Mend: return { win: `The bad blood between us falls to a third, and the truce is ${AIM.mendYears} years longer.`, price: `Authority −${AIM.mendLoss}: there are lords who wanted more.` }
    case D.Widows: return { win: `Authority +${AIM.widowsGain}, and every town is a fifth calmer.`, price: `${cap(revenueWords(AIM.widows))}, in pensions and roofs.` }
  }
  return null
}
export const peaceBadge = (deed: number, price: number, sum: (x: number, sign?: string) => string): string | null => (deed === D.Silver ? sum(price, '+') : deed === D.Mend ? `Authority −${AIM.mendLoss}` : deed === D.Widows ? sum(AIM.widows) : null)
export function peaceCame(h: History, x: SeatTiding, us: number, deed: number, ok: boolean): string {
  const them = otherWord(h, x.foe, us)
  return deed === D.Silver ? (ok ? `${them} paid for the war, in very small coins` : `${them} has not paid, and says that the cart was robbed`) : deed === D.Mend ? `our court and that of ${them} have exchanged portraits, and hung them` : deed === D.Widows ? (ok ? 'there are new roofs in the towns that sent the most men' : 'the chest could not pay the widows') : ''
}
/** Leaving it as it was signed. */
export const peaceLeft = (h: History, d: number, x: SeatTiding): string => { const P = x.peace!, us = h.seat!.decisions.polity[d]; return P.goal >= 0 && P.holder !== us ? `${townWord(h, P.goal, x.year)} stays where it is.` : 'What was not said now will not be said later.' }
