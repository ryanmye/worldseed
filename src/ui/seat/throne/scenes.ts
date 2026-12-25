// Lane Y1 (AI play-test #5: "the king falls in the battle I chose, and it arrives as a line of text"): which moment of the
// seat's own wars is shown as a scene between two cards, and the words of its result screen. DOM-free: the controller asks for the
// scene of the years since the last card, sceneView.ts plays it, the bots count it.
//
// The choice is a pure function of the History: the years between two cards (the decisions' own years) are gone through in
// order from the seat's first, and each gets at most one scene, so a reloaded link shows the same ones. A moment has a score
// (0-100); the greatest (our ruler fallen, a capital taken) always pass, the rest must be worth it: a floor, a higher one soon
// after another scene, and no more than PER_WAR of them in one war.
import { BattleKind, CommanderFate, EventType, OrderKind, OrderStatus, ReignEnd, RivalEnd, WarKind } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { battleOfFall, battlesOf } from '../../battlesData.ts'
import { battleTitle, battleTurn, captainWords, decidingShort, fromOurSide, roundMen, victorsChance } from '../../battleFormat.ts'
import { otherWord, townWord } from '../seatFormat.ts'
import { choiceClause, ordersOfDecisions, rulerTitle } from './callbacks.ts'
import { storyCame } from '../stories.ts'
import { WAR_KEYS, capitalBefore, choiceBehind, warReport, warResult, warTowns } from './warEnd.ts'

/** 'throne' (lane Z1): the heir of the old house met in arms, no war of realms: `war` -1, `foe` -1, `place` our capital. */
export type SceneKind = 'throne' | 'king' | 'capital' | 'foeKing' | 'foeCapital' | 'warEnd' | 'battle'
export interface WarScene {
  kind: SceneKind
  score: number
  year: number
  /** The seat's realm then, the war (History.wars) and its other side. */
  p: number; war: number; foe: number
  /** The battle replayed (-1: none on record: the place is shown, then the result). */
  battle: number
  /** The town the camera goes to. */
  place: number
  /** The ruler who fell (History.rulers id, -1). */
  reign: number
  /** The war ended between the same two cards: the result tells its end too. */
  ended: boolean
}

export const SCENE = {
  /** The least score of a moment shown, and the least within `soonYears` of the scene before. */
  floor: 50, soonFloor: 70, soonYears: 6,
  /** Past this many scenes in one war only a moment of `always` or more is shown. */
  perWar: 2, always: 85,
} as const

/** The seat's realm in `year` (-1); in the year the seat was lost, the realm it was. */
export function seatRealmAt(h: History, year: number): number {
  const S = h.seat
  if (!S) return -1
  let i = Math.min(S.polityAt.length - 1, year - S.seat.from)
  while (i >= 0 && S.polityAt[i] < 0) i--
  return i >= 0 ? S.polityAt[i] : -1
}

const foeOf = (h: History, w: number, p: number) => (h.wars.attacker[w] === p ? h.wars.defender[w] : h.wars.attacker[w])
const own = (h: History, w: number, p: number) => w >= 0 && w < h.wars.count && (h.wars.attacker[w] === p || h.wars.defender[w] === p)
const popAt = (h: History, id: number, year: number) => {
  const N = h.settlements.length, q = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor((year - 1) / h.snapshotInterval)))
  return h.population[q * N + id]
}
/** Town `id`'s share of realm q's people before `year` (0..1). */
function shareOf(h: History, q: number, id: number, year: number): number {
  const N = h.settlements.length, s = Math.max(0, Math.min(h.snapshotCount - 1, Math.floor((year - 1) / h.snapshotInterval)))
  let all = 0
  for (let i = 0; i < N; i++) if (h.polity[s * N + i] === q) all += h.population[s * N + i]
  return all > 0 ? Math.min(1, popAt(h, id, year) / all) : 0
}

/** Whether the player's own word (a strike, an ally's call answered) is behind war w. */
export function byYourWord(h: History, p: number, w: number): boolean {
  const D = h.seat?.decisions, c = choiceBehind(h, p, w, foeOf(h, w, p))
  return !!D && !!c && D.deferred?.[c.d] !== 1 && WAR_KEYS.has(D.optKey[D.optStart[c.d] + D.chosen[c.d]])
}

/** The score of battle b as a moment of its own, from p's side. */
export function battleScore(h: History, b: number, p: number): number {
  const B = h.battles, men = B.menA[b] + B.menD[b]
  // (early hosts are a few hundred men, later ones tens of thousands: a skirmish is told in a line at any age)
  if (B.kind[b] === BattleKind.Naval ? men < 12 : men < 150) return 0
  let s = 22 + (B.kind[b] === BattleKind.Naval ? 6 : Math.min(18, 4 * Math.log2(men / 150)))
  const fell = B.winner[b] === 0 && B.kind[b] !== BattleKind.Relief
  if (fell) s += 6 + Math.min(14, 70 * shareOf(h, B.defender[b], B.target[b], B.year[b]))
  if (byYourWord(h, p, B.war[b])) s += 12
  const ch = victorsChance(h, b)
  if (ch !== null && ch < 0.3) s += ch < 0.15 ? 12 : 7
  if (battleTurn(h, b)?.decided) s += 8
  const C = h.commanders, us = B.attacker[b] === p ? B.cmdA[b] : B.cmdD[b]
  if (us >= 0 && C.reign[us] >= 0) s += 8
  for (const c of [B.cmdA[b], B.cmdD[b]]) if (c >= 0 && C.fateBattle[c] === b && (C.fate[c] === CommanderFate.Slain || C.fate[c] === CommanderFate.Taken)) s += 6
  return Math.min(80, s)
}

/** lane Z1: the battles for the throne itself: the decision that sent our men, the year, and whether the crown was held. */
function thronesFought(h: History): { d: number; year: number; held: boolean }[] {
  const out: { d: number; year: number; held: boolean }[] = []
  if (!(h.orders ?? []).some((o) => o.kind === OrderKind.ExileRises)) return out
  for (const [d, ks] of ordersOfDecisions(h)) for (const k of ks) {
    const o = h.orders![k], r = h.orderOutcomes?.[k]
    if (o.kind === OrderKind.ExileRises && r && r.acted === o.year) out.push({ d, year: o.year, held: r.status === OrderStatus.Fulfilled })
  }
  return out
}
/** lane Z1 (AI play-test #6: the war that finished Thunek III ended in a line): war w is the one that ended our rival. */
const rivalFell = (h: History, w: number, foe: number, y: number): boolean => (h.seat?.rivals ?? []).some((r) => r.polity === foe && r.outcome === RivalEnd.Beaten && r.end >= h.wars.startYear[w] && r.end >= y - 1 && r.end <= y + 1)

/** Every moment of p's wars in (from, to], scored. */
export function moments(h: History, p: number, from: number, to: number): WarScene[] {
  const out: WarScene[] = []
  if (p < 0) return out
  const W = h.wars, B = battlesOf(h) ? h.battles : null
  const add = (kind: SceneKind, score: number, year: number, war: number, battle: number, place: number, reign = -1) => {
    if (place < 0) return
    out.push({ kind, score, year, p, war, foe: foeOf(h, war, p), battle, place, reign, ended: W.endYear[war] >= year && W.endYear[war] <= to })
  }
  const warAt = (a: number, year: number) => { // (the war a ruler of a fell in when no battle says: p's war of that year)
    for (let w = W.count - 1; w >= 0; w--) if (own(h, w, p) && (a === p || foeOf(h, w, p) === a) && W.startYear[w] <= year && (W.endYear[w] < 0 || W.endYear[w] >= year)) return w
    return -1
  }
  // rulers fallen
  for (const r of h.rulers ?? []) {
    if (r.ended <= from || r.ended > to || (r.end !== ReignEnd.Battle && r.end !== ReignEnd.Sack)) continue
    const ours = r.polity === p, cap = r.end === ReignEnd.Sack
    const b = battleOfFall(h, r), w = b >= 0 ? h.battles.war[b] : warAt(r.polity, r.ended)
    if (w < 0 || !own(h, w, p) || (!ours && foeOf(h, w, p) !== r.polity)) continue
    add(ours ? 'king' : 'foeKing', ours ? 100 : 78, r.ended, w, b, b >= 0 ? h.battles.target[b] : capitalBefore(h, cap || ours ? r.polity : p, r.ended), r.id)
  }
  // capitals taken
  for (const e of h.events) {
    if (e.year > to) break
    if (e.type !== EventType.Conquered || e.year <= from || !own(h, e.value, p)) continue
    const w = e.value, foe = foeOf(h, w, p), ours = capitalBefore(h, p, e.year) === e.settlement, theirs = !ours && capitalBefore(h, foe, e.year) === e.settlement
    if (!ours && !theirs) continue
    let b = -1
    if (B) for (const i of battlesOf(h)!.byTarget.get(e.settlement) ?? []) if (B.year[i] === e.year && B.war[i] === w && B.winner[i] === 0) b = i
    // (taken back from the enemy that held it, or lost by him who had just taken it: told by the side it leaves)
    add(ours ? 'capital' : 'foeCapital', ours ? 95 : 85, e.year, w, b, e.settlement)
  }
  // lane Z1 (AI play-test #6: the field against Selo, with the throne at stake, had no scene): the exile, or who says so, met in arms
  for (const x of thronesFought(h)) if (x.year > from && x.year <= to && h.seat!.decisions.polity[x.d] === p) out.push({ kind: 'throne', score: 92, year: x.year, p, war: -1, foe: -1, battle: -1, place: capitalBefore(h, p, x.year), reign: -1, ended: false })
  // wars ended
  for (let w = 0; w < W.count; w++) {
    if (!own(h, w, p) || W.endYear[w] <= from || W.endYear[w] > to) continue
    const foe = foeOf(h, w, p), y = W.endYear[w]
    const { lost, gained } = warTowns(h, p, w)
    let share = 0
    for (const t of lost) share += shareOf(h, p, t, W.startYear[w])
    for (const t of gained) share += shareOf(h, foe, t, W.startYear[w])
    const res = warResult(h, p, w), over = [p, foe].some((q) => h.polities?.[q]?.endedYear === y)
    const s = 20 + Math.min(20, 4 * (lost.length + gained.length)) + Math.min(14, 40 * share) + (res === 'drawn' ? 0 : 6) + (over ? 25 : 0) + (W.kind[w] === WarKind.CivilWar ? 10 : 0) + (byYourWord(h, p, w) ? 12 : 0) + (rivalFell(h, w, foe, y) ? 30 : 0)
    // its greatest battle since the last card, one that went the war's way before one that did not
    let b = -1
    const weight = (i: number) => battleScore(h, i, p) + (res !== 'drawn' && (B!.winner[i] === (B!.attacker[i] === p ? 0 : 1)) === (res === 'won') ? 100 : 0)
    if (B) for (const i of battlesOf(h)!.byWar.get(w) ?? []) if (B.year[i] > from && B.year[i] <= y && (B.attacker[i] === p || B.defender[i] === p) && (b < 0 || weight(i) >= weight(b))) b = i
    const tb = b >= 0 ? B!.target[b] : lost[0] ?? gained[0] ?? capitalBefore(h, foe, y)
    add('warEnd', Math.min(84, s), y, w, b, tb)
  }
  // battles
  if (B) for (let b = 0; b < B.count; b++) if (B.year[b] > from && B.year[b] <= to && (B.attacker[b] === p || B.defender[b] === p) && own(h, B.war[b], p)) add('battle', battleScore(h, b, p), B.year[b], B.war[b], b, B.target[b])
  return out
}

/** The years between two cards, up to `to`: [from, to] pairs, the seat's first year on. */
function spans(h: History, to: number): [number, number][] {
  const S = h.seat!, out: [number, number][] = []
  let a = S.seat.from
  for (let d = 0; d < S.decisions.count; d++) { const y = S.decisions.year[d]; if (y > a && y <= to) { out.push([a, y]); a = y } }
  if (to > a) out.push([a, to])
  return out
}

/** The scenes of the reign so far, in order: at most one between two cards (`to`: the pause's year). */
export function scenesOf(h: History, to: number): WarScene[] {
  const out: WarScene[] = []
  if (!h.seat) return out
  const perWar = new Map<number, number>()
  let last = -Infinity
  for (const [a, b] of spans(h, to)) {
    const p = seatRealmAt(h, b)
    let best: WarScene | null = null
    for (const m of moments(h, p, a, b)) {
      const floor = (perWar.get(m.war) ?? 0) >= SCENE.perWar ? SCENE.always : m.year - last < SCENE.soonYears ? SCENE.soonFloor : SCENE.floor
      if (m.score < floor) continue
      if (!best || m.score > best.score || (m.score === best.score && m.year > best.year)) best = m
    }
    if (!best) continue
    out.push(best)
    perWar.set(best.war, (perWar.get(best.war) ?? 0) + 1)
    last = best.year
  }
  return out
}

/** The scene shown before the cards of the pause at `year` (null: none worth it). */
export function sceneAt(h: History, year: number): WarScene | null {
  const S = h.seat
  if (!S) return null
  const s = scenesOf(h, year).pop()
  if (!s) return null
  let from = S.seat.from
  for (let d = 0; d < S.decisions.count; d++) if (S.decisions.year[d] < year) from = Math.max(from, S.decisions.year[d])
  return s.year > from ? s : null
}

// ---------- the words ----------

/** The ruler in scene s's battle, whose standard stands on the field: the one who falls (`line`, told when the day is over), else our own who
 * leads and lives (`line` '': a standard gives nothing away); null: none. */
export function sceneFall(h: History, s: WarScene): { ours: boolean; name: string; line: string } | null {
  if (s.battle < 0) return null
  const r = s.reign >= 0 ? h.rulers![s.reign] : null
  if (r) return { ours: r.polity === s.p, name: rulerTitle(r), line: `${rulerTitle(r)} ${s.year - r.born < 16 || r.end === ReignEnd.Sack ? 'is killed' : 'has fallen'}` }
  const B = h.battles, c = B.attacker[s.battle] === s.p ? B.cmdA[s.battle] : B.cmdD[s.battle], own = c >= 0 ? h.commanders.reign[c] : -1
  return own >= 0 ? { ours: true, name: rulerTitle(h.rulers![own]), line: '' } : null
}

/** lane words10: years for which a captain gone is still asked after. */
const RECENT = 3
export interface SceneRow { label: string; text: string }
export interface SceneWords {
  /** Before the turning point: nothing here says how it ends. */
  eyebrow: string; title: string; before: string
  /** The result screen. */
  result: 'won' | 'lost' | 'drawn'
  headline: string
  rows: SceneRow[]
}
const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
const stop = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`)

/** What decided the day, from our side, to stand after "The Battle of X is won" (": the ford was held", ", though they had the numbers"; '' unknown). */
function whyWords(h: History, b: number, usAtt: boolean, won: boolean, foe: string): string {
  const why = decidingShort(h, b)
  if (!why) return ''
  const con = /^the (?:attackers|defenders) won, though (.*)$/.exec(why)
  // (merge v6: "against the odds" is the ground's and the walls' say; not said of the side with more men)
  const B = h.battles, att = B.winner[b] === 0, more = att ? B.menA[b] >= B.menD[b] : B.menD[b] >= B.menA[b]
  const said = fromOurSide((con ? con[1] : why).replace(/ against the odds$/, (m) => (more ? '' : m)), usAtt, foe)
  // (the clause speaks of the victor's doing, or, after "though", of the beaten side's: "the enemy" is us when that side is his)
  const his = con ? won : !won
  return `${con ? ', though ' : ': '}${his && !said.includes('our men') ? said.replace(/the enemy unready/, 'us unready').replace(/outgeneralled the enemy/, 'outgeneralled us') : said}`
}

/** A war declared on us in the very year the player's own strike on another realm went out, by no bond on record: both facts, no cause claimed ('' none). */
function sameYearStrike(h: History, p: number, w: number): string {
  const W = h.wars
  if (W.attacker[w] === p) return ''
  for (let v = 0; v < W.count; v++) {
    if (v === w || W.attacker[v] !== p || W.startYear[v] !== W.startYear[w] || !byYourWord(h, p, v)) continue
    const c = choiceBehind(h, p, v, W.defender[v])!
    return `${cap(c.text.replace(/^It began when /, '').replace(/\.$/, ''))}, and war with ${otherWord(h, W.defender[v], p)} followed; ${otherWord(h, foeOf(h, w, p), p)} declared war on us the same year.`
  }
  return ''
}

/** lane Z1: the battle for the throne: told from the story's own words, for no battle of realms is on record. */
function throneWords(h: History, s: WarScene): SceneWords {
  const x = thronesFought(h).find((y) => y.year === s.year)!, r = (h.rulers ?? []).filter((y) => y.polity === s.p && y.acceded < s.year).pop(), me = r ? rulerTitle(r) : 'The ruler'
  const place = townWord(h, s.place, s.year), came = storyCame(h, x.d)
  return {
    eyebrow: `${s.year} · the throne at stake`, title: 'The battle for the throne',
    before: `${me} rides out of ${place} with every man who still answers. Somebody else says that the crown is theirs, and has brought soldiers to say it. Whoever loses today does not reign tomorrow.`,
    result: x.held ? 'won' : 'lost', headline: x.held ? `${me} keeps the throne` : `${me} loses the throne`,
    rows: [...(came ? [{ label: 'The battle', text: cap(stop(came)) }] : []), { label: 'The throne', text: x.held ? 'Nobody will come for it under that name again.' : 'The old house’s friends open the gates of the palace.' }, { label: 'Your choice', text: `${cap(choiceClause(h, x.d))}.` }],
  }
}

/** The words of scene s, told at the pause of `to`. */
export function sceneWords(h: History, s: WarScene, to: number): SceneWords {
  if (s.kind === 'throne') return throneWords(h, s)
  const { p, war: w, foe, battle: b, year } = s
  const B = h.battles, C = h.commanders, W = h.wars
  const them = otherWord(h, foe, p), place = townWord(h, s.place, year)
  const civil = W.kind[w] === WarKind.CivilWar
  const rep = s.ended ? warReport(h, p, w) : null
  const r = s.reign >= 0 ? h.rulers![s.reign] : null
  const usAtt = b >= 0 && B.attacker[b] === p, wonDay = b >= 0 && B.winner[b] === (usAtt ? 0 : 1)
  // (the battle's other side: the enemy of the war, or a realm that fights beside him)
  const other = b >= 0 ? otherWord(h, usAtt ? B.defender[b] : B.attacker[b], p) : them
  const ships = b >= 0 && B.kind[b] === BattleKind.Naval
  // ---- before ----
  let before = r && r.end !== ReignEnd.Sack ? `News of the war with ${them} comes to ${place}.` : s.kind === 'warEnd' ? `The war with ${them} draws to a close.` : `The war with ${them} comes to ${place}.`
  if (b >= 0) {
    const ours = usAtt ? B.menA[b] : B.menD[b], theirs = usAtt ? B.menD[b] : B.menA[b], c = usAtt ? B.cmdA[b] : B.cmdD[b]
    const cr = c >= 0 && C.reign[c] >= 0 ? rulerTitle(h.rulers![C.reign[c]]) : c >= 0 ? captainWords(h, c) : ''
    const n = `${roundMen(ours)}${ships ? ' of our ships' : ' of our men'}`, m = `perhaps ${roundMen(theirs)}${ships ? '' : ` of ${other}`}`
    before = cr ? `${cap(cr)} leads some ${n} against ${m}${ships ? ` of ${other}` : ''}.` : `Some ${n} stand against ${m}${ships ? ` of ${other}` : ''}.`
  }
  // lane words10 (AI play-test #11: the army was given to Arit, Losi leads it, and no word of Arit): what became of the captain who led us in the battle before this one
  if (b >= 0) {
    const mine = usAtt ? B.cmdA[b] : B.cmdD[b]
    let was = -1
    for (let i = 0; i < b; i++) if (B.war[i] === w && B.year[i] <= year) { const c = B.attacker[i] === p ? B.cmdA[i] : B.defender[i] === p ? B.cmdD[i] : -1; if (c >= 0 && c !== mine) was = c }
    const nm = was >= 0 && C.reign[was] < 0 ? C.name[was] : '', f = was >= 0 ? C.fateBattle[was] : -1
    if (nm && f !== b && C.fateYear[was] > year - RECENT && C.fateYear[was] <= year) { const at = f >= 0 && f < B.count ? ` at ${townWord(h, B.target[f], C.fateYear[was])}` : '', how = C.fate[was] === CommanderFate.Slain ? `was killed${at}` : C.fate[was] === CommanderFate.Taken ? `was taken${at}` : C.fate[was] === CommanderFate.Dismissed ? 'was sent home' : C.fate[was] === CommanderFate.Retired ? 'left the army' : ''; if (how) before += ` ${nm}, who led them before, ${how} in ${C.fateYear[was]}.` }
  }
  // (what is at stake, when it is a throne's own town)
  if (b < 0 || B.kind[b] !== BattleKind.Relief) { if (capitalBefore(h, p, year) === s.place) before += ` ${place} is our capital.`; else if (capitalBefore(h, foe, year) === s.place) before += ` ${place} is their capital.` }
  // ---- the result ----
  const rows: SceneRow[] = []
  const minor = r ? year - r.born < 16 : false
  const headline =
    s.kind === 'king' || s.kind === 'foeKing' ? `${rulerTitle(r!)}${s.kind === 'foeKing' ? ` of ${them}` : ''} ${r!.end === ReignEnd.Sack ? 'is killed as the capital falls' : minor ? 'is killed in the fighting' : 'falls in battle'}`
    : s.kind === 'capital' ? `${place}, our capital, falls`
    : s.kind === 'foeCapital' ? `${place}, their capital, is ours`
    : rep && s.kind === 'warEnd' ? rep.title.replace(/ \([^)]*\)$/, '')
    : wonDay ? 'The day is ours' : 'The day is lost'
  if (b >= 0) {
    const name = battleTitle(h, b), said = whyWords(h, b, usAtt, wonDay, `the men of ${other}`)
    rows.push({ label: 'The battle', text: stop(`${cap(name)} is ${wonDay ? 'won' : 'lost'}${said}`) })
    // (merge v6, AI play-test #6: these are the chroniclers' casualties, not the dead alone, whom the war's report counts)
    const lost = (x: number, of: number, whose: string, what = '') => `${x < 0.5 ? 'none' : x < 10 ? 'fewer than 10' : `some ${roundMen(x)}`} of ${whose} ${roundMen(of)}${what}`
    const [la, ma, ld, md] = [B.lossA[b], B.menA[b], B.lossD[b], B.menD[b]]
    rows.push({ label: 'The cost', text: `${ships ? 'Sunk, taken or scattered' : 'Killed, wounded, taken or scattered'}: ${usAtt ? lost(la, ma, 'our', ships ? ' ships' : ' men') : lost(ld, md, 'our', ships ? ' ships' : ' men')}, ${usAtt ? lost(ld, md, 'their') : lost(la, ma, 'their')}.` })
  }
  const fell: string[] = []
  if (r) fell.push(`${rulerTitle(r)} was ${year - r.born}, and had reigned ${year - r.acceded < 1 ? 'less than a year' : `${year - r.acceded} year${year - r.acceded === 1 ? '' : 's'}`}.`)
  if (b >= 0) for (const [c, ours] of [[B.cmdA[b], usAtt], [B.cmdD[b], !usAtt]] as const) {
    if (c < 0 || C.fateBattle[c] !== b || (r && C.reign[c] === r.id)) continue
    const nm = C.reign[c] >= 0 ? rulerTitle(h.rulers![C.reign[c]]) : captainWords(h, c)
    if (!nm) continue
    if (C.fate[c] === CommanderFate.Slain) fell.push(`${cap(nm)}, who led ${ours ? 'our men' : `the men of ${other}`}, was killed.`)
    else if (C.fate[c] === CommanderFate.Taken) fell.push(`${cap(nm)}, who led ${ours ? 'our men' : `the men of ${other}`}, was taken.`)
  }
  if (fell.length) rows.push({ label: 'The fallen', text: fell.join(' ') })
  // what changed on the map: the towns that changed hands at that place and year, or over the war when it is over
  if (rep) {
    const some = (ids: number[]) => { const xs = ids.includes(s.place) ? [s.place, ...ids.filter((t) => t !== s.place)] : ids, n = xs.slice(0, 3).map((t) => townWord(h, t, rep.year)); return xs.length > 3 ? `${n.slice(0, 2).join(', ')} and ${xs.length - 2} more towns` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0] }
    const is = (xs: number[]) => (xs.length > 1 ? 'are' : 'is')
    const bond = /By its terms ([^.]*)\./.exec(rep.text)?.[1] ?? ''
    const xs = [rep.gained.length ? `${some(rep.gained)} ${is(rep.gained)} ours now.` : '', rep.lost.length ? `${some(rep.lost)} ${is(rep.lost)} lost to them.` : '', rep.back.includes(s.place) ? `${place} fell and was won back.` : '', bond ? `${cap(bond)}.` : ''].filter(Boolean)
    rows.push({ label: 'The map', text: xs.join(' ') || 'No town changed hands for good.' })
  } else {
    const took = h.events.filter((e) => e.type === EventType.Conquered && e.year === year && e.value === w).map((e) => e.settlement)
    const t = took.includes(s.place) ? s.place : -1
    const more = took.filter((x) => x !== t).length
    // (who took it: the battle's attacker; without one, a capital's own side)
    const toUs = b >= 0 && B.target[b] === t ? usAtt : s.kind === 'foeCapital'
    if (b >= 0 || t >= 0) rows.push({ label: 'The map', text: t < 0 ? (more ? `${place} did not change hands.` : 'No town changed hands.') : `${place} is ${toUs ? 'ours' : `held by ${them}`} now${more ? `, and ${more} more town${more > 1 ? 's' : ''} fell that year` : ''}.` })
  }
  const ourEnd = h.polities?.[p]?.endedYear ?? -1, foeEnd = h.polities?.[foe]?.endedYear ?? -1
  if (ourEnd >= 0 && ourEnd <= to) rows.push({ label: 'The war', text: 'The realm did not outlive it.' })
  else if (rep && foeEnd >= 0 && foeEnd <= to) rows.push({ label: 'The war', text: `${s.kind === 'warEnd' ? '' : `${rep.title}. `}${cap(them)} is no more.` })
  else if (rep && s.kind !== 'warEnd') rows.push({ label: 'The war', text: `${rep.title}.` })
  else if (!rep && W.endYear[w] < 0) rows.push({ label: 'The war', text: `The ${civil ? 'civil war' : 'war'} with ${them} goes on.` })
  const ch = choiceBehind(h, p, w, foe)
  const said = ch?.text ?? sameYearStrike(h, p, w)
  if (said) rows.push({ label: 'Your choice', text: said.replace(/^(.* came in for (.*), after .*) \(\2\)/, '$1') }) // (the realm struck named once)
  return {
    eyebrow: `${year} · ${civil ? 'civil war' : 'your war'} with ${them}`,
    title: b >= 0 ? cap(battleTitle(h, b)) : `The war with ${them}`,
    before,
    result: s.kind === 'king' || s.kind === 'capital' ? 'lost' : s.kind === 'foeCapital' ? 'won' : rep && s.kind === 'warEnd' ? rep.result : b >= 0 ? (wonDay ? 'won' : 'lost') : 'drawn',
    headline: cap(headline), rows,
  }
}
