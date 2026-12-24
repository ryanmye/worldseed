// network (lane sn0): the words of a Network seat: its cards (title, situation, options), what came of the choices, the news since the last card, and the
// panel the decision screen, the dashboard and the bots read. DOM-free, from History.seat.network (NetCard: the figures the watcher recorded).
// Register (the owner's, binding; words.test.ts checks it): the houses are places to drink, play, trade talk and hear music; a ruler's removal is told
// only as a sudden death and the talk of a plot, never how.
import { DEFER_OPTIONS, DecisionKind as D, NET_OFFICE_COUNT, NetLog, NetPull, NetWordKind, OrderKind, SeatEnd, SeatOptionKey as K, TieEnd, VenueEnd } from '../../../contract.ts'
import type { History, NetCard, SeatNetwork } from '../../../contract.ts'
import { NET, NET_RISK, isNetKind } from '../../../sim/history/network/params.ts'
import { polityWord, townWord } from '../seatFormat.ts'
import { HUD, hudRowOf, oddsOfRow, oddsPct } from '../throne/hudModel.ts'
import { rulerTitle } from '../throne/callbacks.ts'

export { isNetKind }

export const HOUSE_WORD: readonly string[] = ['tavern', 'gaming house', 'wine house', 'music house']
export const OFFICE_WORD: readonly string[] = ['judge', 'spymaster', 'treasurer', 'chancellor', 'marshal']
/** What each office does for the network, in a line. */
export const OFFICE_DOES: readonly string[] = [
  'with the judge ours, raids are half as likely', 'with the spymaster ours, we draw a third less notice', 'with the treasurer ours, a little of the crown’s purse sticks to our hands every year',
  'with the chancellor ours, our officials keep their places longer', 'with the marshal ours, the palace guard looks away more easily',
]
/** The button word of each option key (the card names the town, the office, the price). */
export const NET_OPTION_LABEL: Record<number, string> = {
  [K.OpenHouse]: 'Open a house', [K.OpenAbroad]: 'Open a house abroad', [K.PlaceInformer]: 'Place an informer at court', [K.BuyOfficial]: 'Buy an official',
  [K.RemoveRuler]: 'Have the ruler removed', [K.LieLow]: 'Lie low', [K.Bide]: 'Bide our time', [K.BuySilence]: 'Buy silence', [K.CloseHouse]: 'Close a house',
  [K.SellWord]: 'Sell the word', [K.KeepWord]: 'Keep it to ourselves', [K.UseWord]: 'Use it: buy an official cheaply', [K.PutForward]: 'Put our own man forward',
  [K.LetOfficeGo]: 'Let the office go', [K.PayInformer]: 'Pay the informer more', [K.DropInformer]: 'Let the informer go', [K.PullWar]: 'Lead the realm to war',
  [K.PullPeace]: 'Have the realm make peace', [K.PullCalm]: 'Calm the towns', [K.PullLevy]: 'Raise a levy, and take our share', [K.DropOfficial]: 'Stop an official’s stipend',
}

const pct = (x: number): string => oddsPct(x)
const n0 = (x: number): string => Math.round(x).toLocaleString('en-US')
const marks = (x: number): string => `${n0(x)} mark${Math.round(x) === 1 ? '' : 's'}`
const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)
const bits = (m: number): number[] => Array.from({ length: NET_OFFICE_COUNT }, (_, i) => i).filter((i) => m & (1 << i))
const list = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const realm = (h: History, q: number): string => (q >= 0 ? polityWord(h, q) : 'no realm')

export const networkOf = (h: History): SeatNetwork | null => h.seat?.network ?? null
/** The figures of decision d (null: not a network's card). */
export function netCardAt(h: History, d: number): NetCard | null {
  const N = networkOf(h)
  if (!N || d < 0) return null
  return N.cards[d]?.d === d ? N.cards[d] : N.cards.find((c) => c.d === d) ?? null
}

/** "House Rilko, merchants of Kubeta" (without families: "the old merchant house of Kubeta"). */
export function houseWords(h: History): string {
  const N = networkOf(h), id = N?.town ?? h.seat?.seat.id ?? -1
  const at = id >= 0 && id < h.settlements.length ? townWord(h, id, h.seat?.seat.from ?? h.years) : 'an old town'
  const f = N && N.family >= 0 ? h.families?.name[N.family] : undefined
  return f ? `House ${f}, merchants of ${at}` : `the old merchant house of ${at}`
}

function rulerOf(h: History, reign: number): string {
  const r = reign >= 0 ? h.rulers?.[reign] : undefined
  return r ? rulerTitle(r) : 'the ruler'
}

// ---------- the card ----------

export function netTitle(h: History, d: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)
  const q = realm(h, S.subject[d]), info = S.info?.[d] ?? -1
  switch (S.kind[d]) {
    case D.NetVenue: return 'The back room'
    case D.NetSuccession: return `Word from the court of ${q}`
    case D.NetTarget: return `A ruler who hunts us: ${rulerOf(h, c?.reign ?? -1)}`
    case D.NetCrackdown: return info === 1 ? `The crown of ${q} knows` : `Questions are asked in ${q}`
    case D.NetInformer: return `An informer wants more: ${q}`
    case D.NetExposed: return `They came at dawn: ${q}`
    case D.NetLedger: return 'The books do not balance'
    case D.NetOffice: return `An empty chair: the ${OFFICE_WORD[info] ?? 'official'} of ${q}`
    case D.NetNudge: return `Behind the throne of ${q}`
  }
  return 'A matter of the house'
}

/** What the informer knows: what the throne there would know of itself ('' without one). */
export function informerWords(h: History, d: number): string {
  const c = netCardAt(h, d), r = c?.informer ? hudRowOf(h, d) : null
  if (!c || !r) return ''
  const y = h.seat!.decisions.year[d], S = h.seat!.decisions
  const ruler = c.reign >= 0 ? h.rulers?.[c.reign] : undefined
  const out: string[] = []
  if (ruler) {
    const heirs = S.heirStart && S.heirBorn && ruler.dynasty >= 0 ? S.heirStart[d + 1] - S.heirStart[d] : -1
    const eldest = heirs > 0 ? y - Math.min(...S.heirBorn!.subarray(S.heirStart![d], S.heirStart![d + 1])) : -1
    out.push(`${rulerTitle(ruler)} is ${y - ruler.born}${heirs === 0 ? ', with no heir' : heirs > 0 ? `, with ${heirs === 1 ? `one heir of ${eldest}` : `${heirs} possible heirs, the eldest ${eldest}`}` : ''}`)
  }
  const odds = oddsOfRow(r)
  if (Number.isFinite(odds)) out.push(`the court puts the throne’s chance of 50 quiet years at ${pct(odds)}`)
  if (r[HUD.Wars] > 0) out.push(`it is at war, with a foe ${r[HUD.EnemyRatio] >= 1.15 ? 'stronger than itself' : r[HUD.EnemyRatio] <= 0.85 ? 'weaker than itself' : 'of its own strength'}`)
  if (Number.isFinite(r[HUD.Treasury])) out.push(r[HUD.Treasury] < 0.05 ? 'its treasury is empty' : `its treasury holds ${r[HUD.Treasury].toFixed(1)} years of revenue`)
  if (r[HUD.Unrest] >= 0.7) out.push('its towns are close to rising')
  return out.length ? `Our informer says: ${list(out)}.` : ''
}

const WORD: Record<number, (h: History, c: NetCard, y: number) => string> = {
  [NetWordKind.NewReign]: (h, c) => `${rulerOf(h, c.reign)} is new on the throne of ${realm(h, c.polity)}, and the court does not yet know whom to trust.`,
  [NetWordKind.War]: (h, c) => `${realm(h, c.polity)} is at war, and our informer has seen the muster rolls.`,
  [NetWordKind.Crisis]: (h, c) => `The succession of ${realm(h, c.polity)} is in doubt; the lords are counting their friends.`,
  [NetWordKind.Treasury]: (h, c) => `The crown of ${realm(h, c.polity)} cannot pay its debts, and hides it.`,
  [NetWordKind.OldRuler]: (h, c) => `${rulerOf(h, c.reign)} is failing, and the court of ${realm(h, c.polity)} looks past the throne.`,
}

export function netSituation(h: History, d: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)
  if (!c) return ''
  const y = S.year[d], q = realm(h, c.polity), info = S.info?.[d] ?? -1
  const first = d === 0
  const spy = informerWords(h, d)
  const add = (t: string): string => [t, spy].filter(Boolean).join(' ')
  switch (S.kind[d]) {
    case D.NetVenue: {
      if (first) return `You are the head of ${houseWords(h)}: a respected name, honest shops, and a door behind them that is never on the bill. What is said over wine there is worth more than the wine. Four of the five great offices of a realm, bought quietly, would rule it; but officials are paid every year, so the houses come first.`
      const n = bits(c.offices).length
      const held = c.polity < 0 ? 'We answer to no crown here.' : n >= NET.control ? `${q} is ours from behind the throne.` : n > 0 ? `In ${q} ${n} of the five offices ${n === 1 ? 'is' : 'are'} ours (the ${list(bits(c.offices).map((i) => OFFICE_WORD[i]))}).` : `No office of ${q} is ours yet.`
      const save = c.strike > c.coin ? ` To have ${rulerOf(h, c.reign)} removed would take ${marks(c.strike)}, more than we have.` : ''
      return add(`A quiet season. ${held}${save}`)
    }
    case D.NetSuccession: return add(WORD[info]?.(h, c, y) ?? 'There is news.')
    case D.NetTarget: return add(`${rulerOf(h, c.reign)} has sworn to know what is done in the back rooms of ${q}. While they reign, every errand of ours there draws half as much notice again.`)
    case D.NetCrackdown: return info === 1
      ? add(`The crown of ${q} has our name. Bring exposure under ${NET.known} within the year, or every house we have there is shut, every official lost and two fifths of the purse seized.${c.others.some((o) => o.houses > 0) ? '' : ' We have no house elsewhere: that would be the end of us.'}`)
      : add(`Officers of the crown have been drinking slowly in our houses in ${q} and asking who owns them. From ${NET.asked} on, a raid may come any year; at ${NET.known} the crown knows.`)
    case D.NetInformer: return `Our informer at the court of ${q} has grown nervous, and expensive. Left unanswered, they may tell the crown what they know of us.`
    case D.NetExposed: return add(`The authorities of ${q} shut ${info === 1 ? 'one of our houses' : `${info} of our houses`} and took what coin they found. ${c.houses > 0 ? `${c.houses === 1 ? 'One is' : `${c.houses} are`} still open there.` : `None is left there${c.others.some((o) => o.houses > 0) ? '; we have others abroad' : ''}.`}`)
    case D.NetLedger: return `The network costs ${marks(c.upkeep)} a year and brings in ${marks(c.income)}. At this pace the purse is empty ${info < 1 ? 'within the year' : `in about ${info} year${info === 1 ? '' : 's'}`}; then the last official we bought goes unpaid, and talks.`
    case D.NetOffice: return `Our ${OFFICE_WORD[info]} in ${q} no longer holds the office. A successor will be named within the season. ${cap(OFFICE_DOES[info] ?? '')}.`
    case D.NetNudge: return add(`${n0(bits(c.offices).length)} of the five offices of ${q} are ours: the realm does what the network wishes, and the throne believes it chose. What shall it do?`)
  }
  return ''
}

/** The option's object: the office, the realm, the house. */
export function netOptionLabel(h: History, d: number, option: number): string | null {
  const S = h.seat?.decisions, c = S ? netCardAt(h, d) : null
  if (!S || !c || !isNetKind(S.kind[d])) return null
  const key = S.optKey[S.optStart[d] + option], o = c.options[option], y = S.year[d]
  if (!o) return NET_OPTION_LABEL[key] ?? null
  const office = OFFICE_WORD[o.at] ?? 'official', q = realm(h, c.polity)
  switch (key) {
    case K.OpenHouse: return `Open a ${HOUSE_WORD[o.detail]} at ${townWord(h, o.at, y)}`
    case K.OpenAbroad: return `Open a ${HOUSE_WORD[o.detail]} abroad, at ${townWord(h, o.at, y)}`
    case K.BuyOfficial: return `Buy the ${office} of ${q}`
    case K.UseWord: return `Use it: buy the ${office} cheaply`
    case K.PutForward: return `Put our own man forward as ${office}`
    case K.RemoveRuler: return `Have ${rulerOf(h, c.reign)} removed`
    case K.LieLow: return `Lie low in ${q}`
    case K.CloseHouse: return `Close the ${HOUSE_WORD[o.detail]} at ${townWord(h, o.at, y)}`
    case K.DropOfficial: return `Stop the ${office}’s stipend`
    case K.PullWar: return `Lead ${q} to war on ${realm(h, o.at)}`
    case K.PullPeace: return `Have ${q} make peace with ${realm(h, o.at)}`
  }
  return NET_OPTION_LABEL[key] ?? null
}

/** What the option does, costs and risks: every figure is the act's own quote (sim/history/network/reads.ts). */
export function netOptionNote(h: History, d: number, option: number): string {
  const S = h.seat!.decisions, c = netCardAt(h, d)!
  const key = S.optKey[S.optStart[d] + option], o = c.options[option]
  const q = realm(h, c.polity)
  const move = c.polity >= 0 && Math.abs(o.exposure - c.exposure) >= 0.5 ? `Exposure ${n0(c.exposure)} → ${n0(o.exposure)}.` : ''
  const known = (x: number): string => (x >= NET.known ? ' (the crown would know: a crackdown within the year)' : x >= NET.asked ? ' (questions would be asked)' : '')
  switch (key) {
    case K.OpenHouse: return `${yearWords(o.yearly)}, and it draws some notice every year. ${move}`.trim()
    case K.OpenAbroad: return `${yearWords(o.yearly)}, the cost of running in one realm more counted. Somewhere to live if this realm closes on us.`
    case K.PlaceInformer: return `We would know what the throne of ${q} knows: the ruler’s age, the heirs, the treasury, how safe the throne is. Officials are easier to buy, and nothing can be done about a ruler without one. ${yearWords(o.yearly)}. ${move}`.trim()
    case K.BuyOfficial: case K.UseWord: return `${pct(o.odds)} that they take it. ${yearWords(o.yearly)}. Refused, half the coin is lost and exposure goes to ${n0(o.traced)}${known(o.traced)}. ${cap(OFFICE_DOES[o.at])}. ${bits(c.offices).length + 1} of 5 would be ours; ${NET.control} rule the realm.`
    case K.PutForward: return `${pct(o.odds)} that our man is chosen. ${yearWords(o.yearly)}. ${cap(OFFICE_DOES[o.at])}.`
    case K.LetOfficeGo: return 'The crown names whom it likes, and the office is one we no longer hold.'
    case K.RemoveRuler: return `${pct(o.odds)} that the reign ends; ${pct(o.trace)} that it is traced to us, more if it fails. Exposure ${n0(c.exposure)} → ${n0(o.exposure)}, or ${n0(o.traced)} if traced${known(o.traced)}. A new court is easier to buy, and the hunt ends with the hunter.`
    case K.LieLow: return `For ${NET.lowYears} years we draw far less notice there and take less at the tables.`
    case K.Bide: return S.kind[d] === D.NetNudge ? 'The realm keeps its own course, and no one wonders who chose it.' : S.kind[d] === D.NetCrackdown ? `Nothing changes: ${aheadWords(c)}` : S.kind[d] === D.NetInformer ? 'They wait for an answer, and may not wait long.' : 'The houses pour, the purse fills or empties, and no one looks up.'
    case K.BuySilence: return `The right people are paid to forget. ${move}`.trim()
    case K.CloseHouse: return `Half of what it cost comes back, and there is less to see. ${move}`.trim()
    case K.SellWord: return `Coin at once, from a court that would like to know. ${move}`.trim()
    case K.KeepWord: return 'What we know stays with us.'
    case K.PayInformer: return 'They calm down, and keep listening.'
    case K.DropInformer: return `We would hear nothing more from that court. ${move}`.trim()
    case K.DropOfficial: return `They keep the office and forget us, mostly. ${yearWords(o.yearly)}. ${move}`.trim()
    case K.PullWar: return `${o.detail >= 125 ? 'It is the stronger at the border' : o.detail >= 95 ? 'The two are about even at the border' : 'It is the weaker at the border'}. The war is the realm’s, and so are the dead. ${move}`.trim()
    case K.PullPeace: return `Envoys seek terms. ${move}`.trim()
    case K.PullCalm: return `Gold for the restive: the throne is safer for some years, and the towns calmer. ${move}`.trim()
    case K.PullLevy: return `Its towns are squeezed and grumble, and part of what is gathered never reaches the treasury. ${move}`.trim()
  }
  return ''
}

const yearWords = (x: number): string => (x >= 0.5 ? `It brings about ${marks(x)} a year` : x <= -0.5 ? `It costs about ${marks(-x)} a year` : 'It pays for itself, no more')

/** The corner badge: the price or the gain. */
export const netBadge = (c: NetCard, option: number): string => {
  const o = c.options[option]
  return o.cost > 0.5 ? `−${marks(o.cost)}` : o.gain > 0.5 ? `+${marks(o.gain)}` : 'Free'
}
export function netRiskWord(key: number, o: NetCard['options'][number]): string {
  if (o.traced >= NET.known) return 'grave'
  const r = NET_RISK[key] ?? 0.5
  return r < 0.25 ? 'low' : r < 0.55 ? 'some' : r < 0.85 ? 'high' : 'grave'
}

/** Where exposure is heading, in words. */
export function aheadWords(c: Pick<NetCard, 'exposure' | 'ahead' | 'raid'>): string {
  const to = `about ${n0(c.ahead)} in 5 years if nothing changes`
  if (c.exposure >= NET.known) return `the crown knows; ${to}`
  if (c.raid > 0) return `${to}; the chance of a raid next year is ${pct(c.raid)}`
  return c.ahead >= NET.asked && c.exposure < NET.asked ? `${to}: questions begin at ${NET.asked}` : to
}

export interface NetPanel {
  coin: string
  /** "+6 a year" and, when losing, the years left. */
  flow: string
  /** A year's gain or loss, in marks (as the flow says). */
  net: number
  losing: boolean
  /** The covert arm waits only for coin (the back room's text names the price). */
  saving: boolean
  /** The realm the card is about ('' none), exposure 0..100 (the bar), and the words. */
  realm: string
  exposure: number
  exposureText: string
  /** The offices of the realm: each named, ours or not; the count, and what rules. */
  offices: { name: string; ours: boolean }[]
  officesText: string
  houses: string
  others: string[]
  low: string
}

/** The network's panel at decision d (-1: the last one): what the decision screen shows in place of the Authority meter. */
export function netPanel(h: History, d = -1): NetPanel | null {
  const N = networkOf(h)
  const c = N ? (d >= 0 ? netCardAt(h, d) : N.cards[N.cards.length - 1]) : null
  if (!c) return null
  const net = c.income - c.upkeep, n = bits(c.offices).length
  return {
    coin: marks(c.coin),
    flow: `${net >= 0 ? '+' : '−'}${n0(Math.abs(net))} a year${net < -0.5 ? `, ${c.coin / -net < 1 ? 'under a year' : `${Math.floor(c.coin / -net)} year${Math.floor(c.coin / -net) === 1 ? '' : 's'}`} left` : ''}`,
    net: Math.round(net),
    saving: c.strike > c.coin,
    losing: net < -0.5,
    realm: c.polity >= 0 ? realm(h, c.polity) : '',
    exposure: Math.min(NET.known, c.exposure),
    exposureText: c.polity >= 0 ? `${n0(c.exposure)} of ${NET.known}: ${aheadWords(c)}` : 'no crown rules here to ask questions',
    offices: OFFICE_WORD.map((name, i) => ({ name, ours: (c.offices & (1 << i)) !== 0 })),
    officesText: `${n} of 5 offices ours${n >= NET.control ? ': we rule the realm' : ` (${NET.control} rule the realm)`}`,
    houses: `${c.houses} house${c.houses === 1 ? '' : 's'}${c.informer ? ', an informer at court' : ''}`,
    others: c.others.map((o) => `${realm(h, o.polity)}: exposure ${n0(o.exposure)}${o.raid > 0 ? ` (a raid next year: ${pct(o.raid)})` : ''}, ${o.houses} house${o.houses === 1 ? '' : 's'}, ${bits(o.offices).length} of 5 offices`),
    low: c.low >= 0 ? `Lying low until ${c.low}.` : '',
  }
}

// ---------- what came of it ----------

function logLine(h: History, l: SeatNetwork['log'][number]): string {
  const N = networkOf(h)!, q = realm(h, l.polity)
  const v = l.a >= 0 ? N.venues[l.a] : undefined
  const house = v ? `the ${HOUSE_WORD[v.kind]} at ${townWord(h, v.town, l.year)}` : 'a house'
  const t = l.a >= 0 ? N.ties[l.a] : undefined
  switch (l.kind) {
    case NetLog.Opened: return `${house} opened its doors`
    case NetLog.Closed: return l.b === VenueEnd.Raided ? `${house} was shut by the authorities` : l.b === VenueEnd.TownGone ? `${house} went with its town` : l.b === VenueEnd.Starved ? `${house} was closed for want of coin` : `${house} was closed`
    case NetLog.Informer: return [`the informer at the court of ${q} was let go`, `someone at the court of ${q} began to talk to us`, `our informer at the court of ${q} told the crown what they knew`, `our informer went with the court of ${q}`, `the informer at the court of ${q} was paid, and listens still`, `the informer at the court of ${q}, unpaid, stopped talking to us`][l.b] ?? ''
    case NetLog.Tied: return `the ${OFFICE_WORD[t?.office ?? 0]} of ${q} is ours`
    case NetLog.Refused: return l.b === 1 ? `another man was named ${OFFICE_WORD[l.a]} of ${q}` : `the ${OFFICE_WORD[l.a]} of ${q} would not be bought, and spoke of it`
    case NetLog.TieLost: {
      const o = `our ${OFFICE_WORD[t?.office ?? 0]} in ${q}`
      return l.b === TieEnd.Died ? `${o} left the office` : l.b === TieEnd.NewCourt ? `${o} was dismissed by the new court` : l.b === TieEnd.Purged ? `${o} was dismissed in disgrace` : l.b === TieEnd.Unpaid ? `${o} went unpaid, and talked` : l.b === TieEnd.LetGo ? `${o} was let go` : `${o} fell with the realm`
    }
    case NetLog.Struck: return `${l.b & 1 ? `${rulerOf(h, l.a)} of ${q} died suddenly` : `${rulerOf(h, l.a)} of ${q} lives still; the attempt failed`}, ${l.b & 2 ? 'and it was traced to us' : 'and no one could say who was behind it'}`
    case NetLog.Silence: return `the questions in ${q} grew fewer (exposure −${l.a})`
    case NetLog.LowBegan: return `our people in ${q} kept their heads down`
    case NetLog.Sold: return `what we knew of ${q} brought ${marks(l.a)}`
    case NetLog.Raid: return `the authorities of ${q} raided us and took ${marks(l.b)}`
    case NetLog.Crackdown: return `the crown of ${q} shut every house we had there and took ${marks(l.b)}`
    case NetLog.Hunter: return `${rulerOf(h, l.a)} of ${q} began to hunt us`
    case NetLog.Control: return `${q} is ruled from our back room`
    case NetLog.ControlLost: return `our hold on ${q} was lost`
    case NetLog.Ruled: return `${NET.ruleYears} years behind the throne of ${q}`
    case NetLog.Pulled: return l.a === NetPull.War ? `${q} was led toward war` : l.a === NetPull.Peace ? `${q} sent envoys for peace` : l.a === NetPull.Calm ? `the lords and towns of ${q} were given gold` : `${q} raised its levy, and our share came quietly`
    case NetLog.Known: return `the crown of ${q} came to know of us`
  }
  return ''
}

/** What came of the player's choices after `since` and up to `year`: "Because you chose to ... in 712, ...". */
export function netCallbacks(h: History, since: number, year: number): { d: number; text: string }[] {
  const N = networkOf(h), S = h.seat?.decisions
  if (!N || !S) return []
  const out: { d: number; text: string }[] = []
  for (const l of N.log) {
    if (l.d < 0 || l.year <= since || l.year > year || S.chosen[l.d] < 0) continue
    const line = logLine(h, l), label = netOptionLabel(h, l.d, S.chosen[l.d]) ?? 'act'
    if (line) out.push({ d: l.d, text: S.deferred[l.d] ? `The elders chose “${label}”: ${line}.` : `You chose “${label}”: ${line}.` })
  }
  return out
}
/** What befell the network after `since` and up to `year`, not of a choice. */
export function netNews(h: History, since: number, year: number): string[] {
  const N = networkOf(h)
  return N ? N.log.filter((l) => l.d < 0 && l.year > since && l.year <= year && !(l.kind === NetLog.Opened)).map((l) => `${l.year}: ${logLine(h, l)}.`) : []
}

/** The ending of the hand behind the throne, for a hold that reached NET.ruleYears after `since` and up to `year` (null: none). */
export function netRuled(h: History, since: number, year: number): { title: string; text: string } | null {
  const N = networkOf(h)
  const x = N?.held.find((y) => y.ruled > since && y.ruled <= year && !N.held.some((z) => z !== y && z.polity === y.polity && z.ruled >= 0 && z.ruled < y.ruled)) // (once a realm)
  if (!N || !x) return null
  const q = realm(h, x.polity), strikes = N.log.filter((l) => l.kind === NetLog.Struck && l.b & 1).length
  return {
    title: `The hand behind the throne of ${q}`,
    text: `For ${NET.ruleYears} years, since ${x.from}, no one has sat in judgement, struck a coin or raised an army in ${q} without a word from the back room of ${houseWords(h)}. ${x.ruled - h.seat!.seat.from} years after the first door opened, the network rules a country${strikes > 0 ? `; ${strikes === 1 ? 'one ruler' : `${strikes} rulers`} died suddenly on the way` : ', and no ruler died for it'}. The chronicles name only the ruler.`,
  }
}
/** The end of a broken network. */
export function netBrokenWords(h: History): string {
  const N = networkOf(h)
  if (!N) return 'no network could be founded there'
  const last = [...N.log].reverse().find((l) => l.kind === NetLog.Closed)
  const why = last && last.b === VenueEnd.Raided ? 'the authorities shut the last house' : last && last.b === VenueEnd.Starved ? 'the last house closed for want of coin' : last && last.b === VenueEnd.TownGone ? 'the last house went with its town' : 'the last house was closed'
  return `${why}, ${h.seat!.lostYear - h.seat!.seat.from} years after the first opened`
}
export const NET_END = SeatEnd.Broken

// ---------- the chronicle ----------

export const isNetOrderKind = (k: number): boolean => k === OrderKind.NetVenue || (k >= OrderKind.NetInformer && k <= OrderKind.NetAssassinate) || k === OrderKind.NetBribe || k === OrderKind.NetSellIntel || (k >= OrderKind.NetTie && k <= OrderKind.NetRacket)
/** The chronicle's line for a network order (k: its row in History.orders): what came of it, hedged; the choice's own line says the rest. */
export function netOrderStory(h: History, k: number): string {
  const o = h.orders?.[k]
  if (!o) return 'A matter of the house'
  let d = -1
  for (let j = k - 1; j >= 0 && h.orders![j].year === o.year; j--) if (h.orders![j].kind === OrderKind.Choice) { d = (h.orders![j].target ?? -8) >> 3; break }
  const l = networkOf(h)?.log.find((x) => x.d === d && x.year === o.year)
  return l ? cap(logLine(h, l)) : 'A matter of the house'
}
/** A network choice in the chronicle's register. */
export function netChoiceWords(h: History, d: number, option: number, deferred: boolean): string | null {
  const label = netOptionLabel(h, d, option)
  if (label === null) return null
  const t = `${label[0].toLowerCase()}${label.slice(1)}`
  return deferred ? `In the back room, the elders of the house settled it: ${t}` : `In the back room it was decided: ${t}`
}
export const NET_DEFER = DEFER_OPTIONS.defer
