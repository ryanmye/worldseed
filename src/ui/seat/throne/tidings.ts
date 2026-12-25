// lane v8a, lane v9a: the words of a matter of quiet years (link version 9; sim/history/seat/quiet.ts): the card's title, what goes on, and its buttons. What each
// answer wins and costs is bargain.ts's, with every other ordinary card's. DOM-free; everything is read from History.seat.tidings, as the court knew it.
import { DecisionKind, EventType, SeatOptionKey as K, TidingWhy as W, TroubleWhy as Tr } from '../../../contract.ts'
import type { History, SeatTiding } from '../../../contract.ts'
import { otherWord, polityWord, townWord, workWord } from '../seatFormat.ts'
import { rulerTitle } from './callbacks.ts'
import { heirName, reignAt } from './heirs.ts'
import { strengthWords } from './warWords.ts'
import { aimLeft, aimSituation, aimTitle, causeCame, causeLabel } from './aims.ts' // lane v11
import { peaceLeft, peaceSituation, peaceTitle } from './peaceCard.ts' // lane v11

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const num = (x: number) => (x >= 1000 ? Math.round(x / 100) * 100 : Math.round(x / 10) * 10).toLocaleString('en-US')

/** The row behind Tidings decision d, null for another card. */
export function tidingAt(h: History, d: number): SeatTiding | null {
  const D = h.seat?.decisions
  return D && D.kind[d] === DecisionKind.Tidings ? h.seat!.tidings?.[D.info?.[d] ?? -1] ?? null : null
}
const usOf = (h: History, d: number) => h.seat!.decisions.polity[d]
/** The child of our house an HeirGrown card is about. */
function child(h: History, d: number, x: SeatTiding): string {
  const r = reignAt(h, usOf(h, d), x.year)
  return r ? heirName(h, r.dynasty, x.born, x.female) : 'the heir'
}
const people = (h: History, t: number, y: number): number => { const S = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor(y / h.snapshotInterval))); return h.population[q * S + t] ?? 0 }

export function tidingTitle(h: History, d: number): string | null {
  const x = tidingAt(h, d)
  if (!x) return null
  if (x.aim) return aimTitle(h, x) // lane v11
  if (x.peace) return peaceTitle(h, d, x)
  const us = usOf(h, d), y = x.year, q = x.foe >= 0 ? otherWord(h, x.foe, us) : '', t = x.town >= 0 ? townWord(h, x.town, y) : ''
  switch (x.why) {
    case W.Truce: return x.n > y ? `The truce with ${q} ends in ${x.n}` : `The truce with ${q} is over`
    case W.TheirWar: return `${cap(otherWord(h, x.other, us))} and ${q} at war`
    case W.NewCrown: { const r = h.rulers?.[x.other]; return r ? `A new ruler in ${q}: ${rulerTitle(r)}` : `A new ruler in ${q}` }
    case W.HeirGrown: return `${child(h, d, x)} is ${y - x.born}`
    case W.OwnReign: { const r = h.rulers?.[x.other]; return r ? `${rulerTitle(r)}’s first council` : 'The first council' }
    case W.Outgrown: return `${t} has outgrown the capital`
    case W.Restless: return `${t} is restless`
    case W.Sickness: return `A sickness at ${t}`
    case W.Walls: return `${t} has no walls`
    case W.Idle: if (x.trouble === Tr.Neighbour) return `${cap(q)} is stronger, and the chest is full`
      return ['Silver, and nobody to spend it on', 'A chest that nobody has opened', 'Quiet years, and a full chest'][h.seat!.tidings!.slice(0, h.seat!.tidings!.indexOf(x)).filter((z) => z.why === x.why).length % 3]
    case W.Land: return x.other >= 0 ? 'Land that nobody holds' : 'The edge of the map'
  }
  return null
}

/** lane v9a: what puts the realm in danger already ('' nothing): said in place of the pleasantry, and never held back (brief.ts DANGER); a neighbour's strength where the card is about that neighbour. */
function troubleWords(x: SeatTiding): string {
  switch (x.trouble) {
    case Tr.War: return 'We are at war, with little to spare for anything else.'
    case Tr.League: return 'The lords have sworn a league against the crown.'
    case Tr.Debt: return 'The crown is in debt already.'
    case Tr.Court: return 'The quarrel at court is not over.'
    case Tr.Chest: return 'The chest is nearly empty.'
    case Tr.Authority: return 'The lords obey when it suits them.'
  }
  return ''
}
export function tidingSituation(h: History, d: number): string | null {
  const x0 = tidingAt(h, d)
  if (x0?.aim) return `${aimSituation(h, d, x0)} ${troubleWords(x0)}`.trim() // lane v11
  if (x0?.peace) return peaceSituation(h, d, x0)
  const x = x0, danger = x ? troubleWords(x) : '', told = x ? matterWords(h, d, x, danger !== '') : null
  return told === null ? null : `${told.trim()} ${danger}`.trim()
}
/** The matter itself; `plain`: without its pleasantry. */
function matterWords(h: History, d: number, x: SeatTiding, plain: boolean): string | null {
  const us = usOf(h, d), y = x.year, q = x.foe >= 0 ? otherWord(h, x.foe, us) : '', t = x.town >= 0 ? townWord(h, x.town, y) : ''
  // (the same matter does not read twice alike)
  const T = h.seat!.tidings!, nth = T.slice(0, T.indexOf(x)).filter((z) => z.why === x.why).length
  const say = (...xs: string[]) => plain && x.why !== W.Land ? '' : xs[nth % xs.length] // (free land has nothing else to tell one time from another)
  const army = `Their army is ${strengthWords(x.strength)}.`
  switch (x.why) {
    case W.Truce: { // (the last war between us, by the record)
      const G = h.wars
      let w = -1
      for (let i = 0; i < G.count; i++) if (((G.attacker[i] === us && G.defender[i] === x.foe) || (G.attacker[i] === x.foe && G.defender[i] === us)) && G.endYear[i] >= 0 && G.endYear[i] <= y && (w < 0 || G.endYear[i] > G.endYear[w])) w = i
      const last = w >= 0 ? `Our last war with ${q} ended in ${G.endYear[w]}. ` : ''
      const when = x.n <= y ? 'The truce has run out this year' : x.n === y + 1 ? 'The truce runs out next year' : `The truce has ${x.n - y} years left`
      return `${last}${when}, and after it nothing but good sense keeps either side at home. ${army} ${say('Our envoys say that their smiths work late.', 'The old soldiers have begun to tell the young ones how it was.', 'Both courts have sent each other very polite letters.')}`
    }
    case W.TheirWar: {
      const them = otherWord(h, x.other, us)
      return `${cap(q)} and ${them} have been at war since ${x.n}. ${cap(q)} is our neighbour, and would be glad of a friend. The army of ${them} is ${strengthWords(x.strength)}. ${say('Whoever wins will be larger, and next door.', 'Carts with families in them have begun to cross our border.', 'Both have sent to ask what we think, and were told that we are thinking.')}`
    }
    case W.NewCrown: {
      const r = h.rulers?.[x.other], old = r && r.predecessor >= 0 ? h.rulers?.[r.predecessor] : undefined
      const who = r ? `${rulerTitle(r)}, ${y - r.born}, has ruled ${q} since ${r.acceded}${old ? `, after ${rulerTitle(old)}` : ''}.` : `${cap(q)} has a new ruler.`
      return `${who} ${army} ${say('A new crown has not yet decided whom to dislike.', 'Every court on that border is sending presents, and counting what comes back.', 'What was sworn to the last one is remembered there, but not by everyone.')}`
    }
    case W.HeirGrown: {
      const two = x.other >= 0
      return `${child(h, d, x)}, ${x.female ? 'daughter' : 'son'} of the ruler, is of an age to marry. ${two ? `Two courts could be asked: ${q}, whose army is ${strengthWords(x.strength)}, and ${otherWord(h, x.other, us)}.` : `The court of ${q} could be asked; its army is ${strengthWords(x.strength)}.`} ${say(`${x.female ? 'She' : 'He'} has asked whether anyone means to ask ${x.female ? 'her' : 'him'}.`, 'The painters have been told to be kind.', 'The aunts have a list.')}`
    }
    case W.OwnReign: {
      const r = h.rulers?.[x.other]
      return `${r ? `${rulerTitle(r)}, ${y - r.born}, has worn the crown since ${x.n}` : `The crown changed hands in ${x.n}`}, and has not yet been asked for anything. The council sits today, and every lord has brought one small request. ${say('The first thing a ruler does is the one they remember.', 'They are all watching to see who is listened to.', 'The chair is too high, and nobody has said so.')}`
    }
    case W.Outgrown: { const c = capitalOf(h, us, y); return `${t} has some ${num(x.n)} people now, and ${c >= 0 ? `${townWord(h, c, y)}, where the court sits, ${num(people(h, c, y))}` : 'the capital fewer'}. ${say('The merchants there ask, politely, why they must ride so far to be ruled.', 'The best tailors have already moved.')}` }
    case W.Restless: return `${t} is ${x.n >= 1 ? 'past the point at which towns rise' : `${Math.round(x.n * 100)}% of the way to a rising`}. ${say('The governor writes that all is well, and has sent his family to the country.', 'The bells there were rung at night, twice, and nobody will say by whom.', 'The tax clerk came home early, and without his hat.')}`
    case W.Sickness: { const e = h.epidemics?.[x.other], s = e ? h.diseases?.[e.disease] : undefined; return `${s ? cap(`the ${s.name}`) : 'A sickness'} is at ${t}${x.n < y ? ` since ${x.n}` : ''}. It has not reached a city of ours. ${say('It travels as we do, by ship and by cart, and does not pay the toll.', 'The physicians agree that it is serious, and on nothing else.')}` }
    case W.Idle: if (x.trouble === Tr.Neighbour) return `${cap(q)} lies next door, and its army is ${strengthWords(x.strength)}. The chest holds ${x.n.toFixed(1)} years of revenue. ${say('Silver has never yet stood on a wall.', 'They have sent to ask how we are, twice.', 'The captains have drawn a map, and do not like it.')}`
      return `The chest holds ${x.n.toFixed(1)} years of revenue, and nobody has asked the crown for anything lately. ${x.foe >= 0 ? `The war party has an old claim on the border of ${q}, whose army is ${strengthWords(x.strength)}. ` : ''}${say('The council would like to be remembered for something.', 'The treasurer polishes it, and has begun to give the coins names.', 'The young lords are bored, which has never been cheap.')}`
    case W.Land: return x.other >= 0 ? `There is good land ${landWords(x.n)} ${t}, with no town near it and no flag on it. ${say('Shepherds have seen it, and say that it is empty; they said it quietly, and in turn.', 'A younger son has drawn a street plan.', 'The surveyors came back late, and sunburnt, and want to go again.', 'A hermit lives there, and says that it is taken.', 'The last men sent to measure it sent for their wives.')}`
      : `Our maps stop not far from ${t}. ${say('The mapmaker has filled the space with a whale, and is not proud of it.', 'What lies beyond is known to three sailors, who do not agree.')}`
    case W.Walls: return `${t}, some ${num(x.n)} people, ${q ? `lies on our border with ${q} and has no wall. ${army}` : 'is the largest of our towns after the capital, and has no wall.'} ${say('The town keeps geese, which are said to be nearly as good.', 'The children there play at being besieged, and lose.', 'A pedlar walked in last week by night, and out again, to win a bet.')}`
  }
  return null
}
/** "a day's ride from", by hops of the grid. */
const landWords = (n: number): string => (n <= 5 ? 'not far from' : n <= 12 ? 'some days’ ride from' : 'weeks away from')
function capitalOf(h: History, p: number, y: number): number {
  const P = h.polities?.[p]
  let c = -1
  if (P) for (let i = 0; i < P.capitals.length && P.capitalYears[i] <= y; i++) c = P.capitals[i]
  return c
}

/** The buttons (null: another card, or the key's own word). `target`: the realm or town the option's order names. */
export function tidingLabel(h: History, d: number, key: number, target: number): string | null {
  const x = tidingAt(h, d)
  if (!x) return null
  const own = causeLabel(h, d, key, target) // lane v11
  if (own !== null) return own
  if (x.peace) { if (key === K.StayOut) return 'Let it stand as it is signed'; if (key === K.Commission) return `Build ${workWord(x.other)} at ${townWord(h, target, x.year)}` }
  if (x.aim) { if (key === K.StayOut) return 'Let it wait'; if (key === K.MarchOn) return `March on ${townWord(h, target, x.year)}`; if (key === K.Embrace) return `Kneel to ${h.faiths?.[target]?.name ?? 'the faith'}`; if (key === K.TakeLoan) return 'Borrow from the lenders'; if (key === K.Levy) return 'Raise taxes for it' }
  const us = usOf(h, d), t = townWord(h, x.town, x.year), q = target >= 0 ? otherWord(h, target, us) : ''
  switch (key) {
    case K.OfferMatch: return x.why === W.HeirGrown ? `Offer the match to ${q}` : `Offer ${q} a marriage`
    case K.SeekAlly: return `Offer ${q} an alliance`
    case K.Crush: return `Wall ${t}`
    case K.Placate: return 'Gifts for the lords and the towns'
    case K.MoveCourt: return `Move the court to ${t}`
    case K.Strike: return `Press our claim on ${q}`
    case K.Commission: return `Build ${workWord(x.other)} at ${t}`
    case K.ArmLevies: return 'Arm and drill the levies'
    case K.OpenChest: return 'Open the chest to the lords'
    case K.Settle: return 'Send settlers'
    case K.ExploreOn: return 'Send explorers past the edge'
    case K.Stay: return x.why === W.Land ? 'Every hand stays at home' : 'The court stays where it is'
    case K.StayOut: return x.why === W.Idle ? 'Keep the silver, and the peace' : x.why === W.Truce ? 'Let it run out' : x.why === W.HeirGrown ? 'There is no hurry' : x.why === W.OwnReign ? 'Listen, and promise nothing' : x.why === W.Walls ? 'Leave it as it is' : x.why === W.NewCrown ? 'Send a polite letter' : 'Stay out of it'
    case K.Ignore: return x.why === W.Restless ? 'Leave it to the governor' : 'Keep the harbours open'
  }
  return null
}

/** What leaving it be costs, by the matter. */
export function tidingLeft(h: History, d: number): string {
  const x = tidingAt(h, d)!, us = usOf(h, d), t = townWord(h, x.town, x.year), q = x.foe >= 0 ? otherWord(h, x.foe, us) : ''
  if (x.aim) return aimLeft(x) // lane v11
  if (x.peace) return peaceLeft(h, d, x)
  switch (x.why) {
    case W.Truce: return `From ${Math.max(x.n, x.year)} on, ${q} may march on us, and we on them.`
    case W.TheirWar: return `Whoever wins owes us nothing.`
    case W.NewCrown: return `Others will write warmer letters.`
    case W.HeirGrown: return `No kinsman on any border, and the offers are best now.`
    case W.OwnReign: return `The lords go home as they came, and compare notes.`
    case W.Outgrown: return `${t} goes on growing, and is ruled from a smaller town.`
    case W.Idle: return x.trouble === Tr.Neighbour ? `Silver in a vault stops nobody at the border.` : x.trouble !== Tr.None ? 'The lords go on counting it.' : 'Silver in a vault wins no friends and is on no map.'
    case W.Land: return x.other >= 0 ? 'Someone else will find it.' : 'The whale stays on the map.'
    case W.Restless: return `What ${t} is angry about is still there.`
    case W.Sickness: return `It comes where the ships come.`
    case W.Walls: return `If ${q || 'anyone'} ever comes, ${t} is taken in a morning.`
  }
  return ''
}
/** What came of a tiding left or answered, for the "Because you…" line ('' nothing to tell): only what the record bears out. */
export function tidingCame(h: History, d: number, year: number): string {
  const x = tidingAt(h, d), D = h.seat!.decisions
  if (!x || D.chosen[d] < 0) return ''
  if (x.aim || x.peace) return causeCame(h, d, year) // lane v11
  const key = D.optKey[D.optStart[d] + D.chosen[d]], us = usOf(h, d)
  if (x.why === W.Truce && key === K.StayOut) for (let i = 0; i < h.wars.count; i++) if (h.wars.startYear[i] > x.year && h.wars.startYear[i] <= year && h.wars.attacker[i] === x.foe && h.wars.defender[i] === us) return `${polityWord(h, x.foe)} marched on us in ${h.wars.startYear[i]}`
  if (x.why === W.Restless && key === K.Ignore) for (const e of h.events) if (e.type === EventType.Revolt && e.settlement === x.town && e.year > x.year && e.year <= Math.min(year, x.year + 12)) return `${townWord(h, x.town, e.year)} rose in ${e.year}`
  return ''
}
