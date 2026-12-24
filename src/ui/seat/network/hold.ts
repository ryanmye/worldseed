// network (lane v8a, link version 8): the words of a realm ruled from behind the throne (sim/history/network/hold.ts): the card's title and what goes
// on there, by its matter. DOM-free; the figures are the card's own (NetCard) and the record's.
import { DecisionKind, HoldMatter as M, NetLog, NetStage, SeatOptionKey as K } from '../../../contract.ts'
import type { History, NetCard } from '../../../contract.ts'
import { NET } from '../../../sim/history/network/params.ts'
import { HUD, hudRowOf } from '../throne/hudModel.ts'
import { rulerTitle } from '../throne/callbacks.ts'
import { polityWord } from '../seatFormat.ts'
import { OFFICE_WORD, ageOf, loyalWords, personName, personOf } from './people.ts'

const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const num = (n: number): string => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n)

interface At { m: number; who: number; c: NetCard; q: string; y: number; nth: number }
/** The matter of NetNudge decision d (null: another card, an older link's, or the council's day). */
function matter(h: History, d: number): At | null {
  const S = h.seat!.decisions, info = S.info?.[d] ?? -1, c = h.seat!.network?.cards.find((x) => x.d === d)
  if (S.kind[d] !== DecisionKind.NetNudge || info <= 0 || !c) return null
  let nth = 0
  for (let e = 0; e < d; e++) if (S.kind[e] === DecisionKind.NetNudge && ((S.info?.[e] ?? 0) & 7) === (info & 7)) nth++
  return { m: info & 7, who: info >> 3, c, q: polityWord(h, S.subject[d]), y: S.year[d], nth }
}
const reign = (h: History, c: NetCard) => (c.reign >= 0 ? h.rulers?.[c.reign] : undefined)
/** What the option of key `k` is about (-1). */
function at(h: History, d: number, c: NetCard, k: number): number { const S = h.seat!.decisions; for (let o = S.optStart[d]; o < S.optStart[d + 1]; o++) if (S.optKey[o] === k) return c.options[o - S.optStart[d]]?.at ?? -1; return -1 }

export function holdTitle(h: History, d: number): string | null {
  const x = matter(h, d)
  if (!x) return null
  const { c, q } = x
  switch (x.m) {
    case M.Eyes: return `The strings show in ${q}`
    case M.Crown: { const r = reign(h, c); return r ? `The head under the crown: ${rulerTitle(r)}` : `The head under the crown of ${q}` }
    case M.War: return `Our realm at war: ${q}`
    case M.Chair: { const o = [0, 1, 2, 3, 4].find((i) => !(c.offices & (1 << i))); return `One chair in ${q} is not ours${o !== undefined ? `: the ${OFFICE_WORD[o]}` : ''}` }
    case M.Cold: { const p = personOf(h, x.who); return p ? `${personName(h, p)} has stopped smiling` : `One of ours in ${q}` }
    case M.Abroad: { const f = at(h, d, c, K.PullWar); return f >= 0 ? `${polityWord(h, f)}, next door` : `The neighbours of ${q}` }
    case M.Plenty: return `The strongroom of ${q}`
  }
  return null
}

export function holdWords(h: History, d: number): string | null {
  const x = matter(h, d)
  if (!x) return null
  const { c, q, y, nth } = x, say = (...xs: string[]): string => xs[nth % xs.length], r = reign(h, c), N = h.seat!.network!
  const out: string[] = []
  switch (x.m) {
    case M.Eyes:
      out.push(c.stage >= NetStage.Watched ? `The crown of ${q} pays our people twice: once for their offices, and once to find out who else pays them.` : `Somebody in ${q} has noticed that the council always agrees.`)
      out.push(`Exposure stands at ${Math.round(c.exposure)}, and at this pace at ${Math.round(c.ahead)} in five years.`)
      out.push(say('A ballad about a puppet is sung in the market. The tune is good.', 'A clerk has drawn a map of who dines with whom, and has run out of ink at our door.', 'Two of our people were asked, separately, who had chosen the new carpets.'))
      break
    case M.Crown: {
      const age = r ? y - r.born : 0, name = r ? rulerTitle(r) : 'The ruler'
      if (c.hunter) out.push(`${name}, ${age}, means to know who rules ${q}, and has begun to ask the right people, who are ours.`)
      else if (age < 18) out.push(`${name} is ${age}, and has asked who all these people are that decide things.`)
      else if (r && y - r.acceded <= 4) out.push(`${name}, ${age}, has worn the crown since ${r.acceded}, and still believes that the council is there to help.`)
      else out.push(`${name} is ${age}, and signs what is put on the table without asking for the light.`)
      out.push(say('A crown can be a friend, or an accident, or simply left where it is.', 'What the crown thinks of us has never been settled.', 'It would be well to know where this head will turn.'))
      break
    }
    case M.War: {
      const foe = at(h, d, c, K.PullPeace), W = h.wars
      let w = -1
      for (let i = 0; i < W.count; i++) if (((W.attacker[i] === c.polity && W.defender[i] === foe) || (W.defender[i] === c.polity && W.attacker[i] === foe)) && W.startYear[i] <= y && (W.endYear[i] < 0 || W.endYear[i] >= y)) w = i
      const ours = N.log.some((l) => l.kind === NetLog.Pulled && l.a === 0 && l.polity === c.polity && w >= 0 && Math.abs(l.year - W.startYear[w]) <= 2)
      out.push(`${ours ? 'The war we wanted' : `The war of ${q}`} with ${foe >= 0 ? polityWord(h, foe) : 'its neighbour'}${w < 0 ? ' goes on' : W.startYear[w] === y ? ' began this year' : ` has gone on since ${W.startYear[w]}`}.`)
      out.push(say(`The marshals ask the council for orders, and the council asks us.`, 'The bread is dearer, and the taverns are full of people who are not going.', 'Both sides have begun to pray in the same words.'))
      break
    }
    case M.Chair: {
      const o = [0, 1, 2, 3, 4].find((i) => !(c.offices & (1 << i))) ?? 0
      out.push(`Four chairs at the council of ${q} are ours. The fifth, the ${OFFICE_WORD[o]}’s, is not, and whoever sits there has noticed that they always vote alone.`)
      out.push(say('A fifth would make us hard to unseat: one of the others could be lost, and nothing would change.', 'They have begun to keep a diary.', 'Last week they asked for the minutes.'))
      break
    }
    case M.Cold: {
      const p = personOf(h, x.who)
      if (p) out.push(`${personName(h, p)}, ${ageOf(p, y)}, our ${OFFICE_WORD[p.role]} in ${q}, is ${loyalWords(p)}.${popcount(c.offices) === NET.control ? ' It is one of the four chairs that hold the realm.' : ''}`)
      out.push(say('They come late, sit near the door, and have asked twice what the others are paid.', 'They have returned a present, unopened, with a very short letter.', 'They were seen at the palace on a day when nobody had sent them.'))
      break
    }
    case M.Abroad: {
      const foe = at(h, d, c, K.PullWar)
      out.push(`${foe >= 0 ? polityWord(h, foe) : 'The neighbour'} lies on the border of ${q}${c.others.some((z) => z.polity === foe && z.houses > 0) ? ', and we have a door there' : ', and we have no door there'}. The marshals of ${q} have a plan for it, as marshals do.`)
      out.push(say('A realm that is ruled well can be pointed at things.', 'Its ambassador talks about the weather, and looks at the walls.', 'There is a village on the border that pays taxes to both, and is thanked by neither.'))
      break
    }
    case M.Plenty: {
      const row = hudRowOf(h, d), T = row ? row[HUD.Treasury] : NaN
      out.push(`The strongroom of ${q} is full${Number.isFinite(T) ? `: ${T.toFixed(1)} years of what the crown takes in` : ''}. Everyone at court has a plan for it.`)
      out.push(say('The treasurer has asked us, before asking the crown.', 'They have begun to stack it in the chapel.', 'Someone has suggested giving it back to the people, and was laughed at kindly.'))
      break
    }
  }
  const held = N.held.find((z) => z.polity === c.polity && z.from <= y && (z.to < 0 || z.to > y))
  if (held && held.ruled < 0) { const left = NET.ruleYears - (y - held.from); if (left > 0 && left <= 4) out.push(`${cap(num(left))} more year${left === 1 ? '' : 's'}, and it will have been ours long enough to call it ruling.`) }
  return out.join(' ')
}
const popcount = (x: number): number => { let n = 0; for (; x; x &= x - 1) n++; return n }

/** Letting it be, by the matter ('' the council's day). */
export function holdWait(h: History, d: number): string {
  const x = matter(h, d)
  switch (x?.m) {
    case M.Eyes: return 'We change nothing, dine separately for a while, and hope.'
    case M.Crown: return 'The crown stays where it is, and thinks what it thinks.'
    case M.War: return 'The war goes its own way, and nobody asks us about it.'
    case M.Chair: return 'One vote against four. It looks more honest so.'
    case M.Cold: return 'We notice nothing, and are polite. They may come round, or not.'
    case M.Abroad: return 'The marshals keep their plan, and the border its village.'
    case M.Plenty: return 'It stays in the strongroom, where it is admired.'
  }
  return ''
}
