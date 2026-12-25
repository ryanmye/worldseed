// network (lane sn0): the network's year, at the end of the step in place of a throne's seatYear: the founding; the books; officials and informers
// lost; the new reigns; exposure, raids and the crackdown; the realms held; the end. It changes nothing in the world (the houses' coin is
// the network's own), so a Network seat that gives no order leaves the history as it was but for History.seat and events 270-273 and 423.
// Draws only from 'history-network', in a fixed order: officials (row order), informers, raids (polity order).
import { DecisionKind, EventType, NetDeed, NetLog, NetMood, NetOffice, NetStage, NetTemper, NetWantKind, NetWeakKind, NetWordKind, NobleLog, SeatEnd, SeatKind, TieEnd, VenueEnd, VenueKind, WarOutcome } from '../../../contract.ts'
import type { HistoryState } from '../state.ts'
import type { SeatState } from '../seat/state.ts'
import type { PolityState } from '../polity/state.ts'
import { topFamilyAt } from '../families/api.ts'
import { finNeed } from '../finance/hooks.ts'
import { DUKE, LAMP, NET, OPEN } from './params.ts'
import { findNoble, homeOf, knows, lampBy, landed, loseLand, nobleLog, peersOdds } from './noble.ts' // lane v10house
import { houseYear } from './houseTales.ts' // lane v10house
import { ensureNet, type NetworkState } from './state.ts'
import { books, controls, payIn, sizeOf, exposureNext, fits, housesIn, hunts, livePolity, liveTown, officesIn, raidChance, realmOf, takings, temperOf, worldWealth } from './reads.ts'
import { RULERS } from '../rulers/params.ts'
import { backed, doorYear } from './door.ts' // lane z3
import { closeHouse, exiled, losePerson, matter, netLog, openHouse, setStage } from './acts.ts'
import { EAR, fillOffices, goneFromRecord, holderOf, ours, serves, talks } from './people.ts'

function push(s: HistoryState, type: number, settlement: number, other: number, value: number, extra: number): void {
  s.events.push({ year: s.year, type: type as EventType, settlement, other, value, extra })
}
function found(s: HistoryState, nx: NetworkState): void {
  nx.coin = NET.coin0
  nx.family = topFamilyAt(s, nx.town)
  const kind = s.port[nx.town] >= 0 && fits(s, nx, nx.town, VenueKind.WineHouse) ? VenueKind.WineHouse : VenueKind.Tavern
  openHouse(s, nx, nx.town, kind)
  const home = realmOf(s, nx.town)
  if (home >= 0) fillOffices(s, nx, home)
  if (nx.open !== null && nx.open.deep !== null) { nx.open.deep.noble = findNoble(s, home, nx.town); nx.open.deep.home = home } // lane v10house
  if (s.rul !== null) for (let q = 0; q < nx.reign.length && q < s.rul.pcap; q++) nx.reign[q] = s.rul.cur[q]
  nx.evSeen = s.events.length
}

/** Upkeep unpaid: the last one hired is lost and may talk; when there is nobody, the poorest house shuts. */
function unpaid(s: HistoryState, nx: NetworkState): void {
  nx.coin = 0
  const all = ours(nx).sort((a, b) => b.from - a.from || b.id - a.id), last = all.find((x) => x.role !== EAR) ?? all[0]
  if (last !== undefined) { nx.exp[last.polity] += last.role === EAR ? NET.xDropped : NET.xUnpaid; losePerson(s, nx, last.id, TieEnd.Unpaid); return }
  if (landed(nx) !== null && housesIn(s, nx).length === 1) return // (lane v10house: a duke does without fires before the steward shuts the last tavern)
  const mean = worldWealth(s)
  let worst = -1, w = Infinity
  for (const v of housesIn(s, nx)) { const x = takings(s, nx.vTown[v], nx.vKind[v], mean) - NET.keep[nx.vKind[v]]; if (x < w) { w = x; worst = v } }
  if (worst >= 0) closeHouse(s, nx, worst, VenueEnd.Starved)
}

/** The authorities of q shut the houses `list` and seize a share of the coin. */
function shut(s: HistoryState, nx: NetworkState, q: number, list: number[], coin: number, kind: number): void {
  const seized = coin * nx.coin
  nx.coin -= seized
  for (const v of list) closeHouse(s, nx, v, VenueEnd.Raided)
  netLog(s, nx, kind, q, list.length, Math.round(seized))
  push(s, EventType.NetCrackdown, s.pol!.pCapital[q], -1, q, list.length)
}

function yearOf(s: HistoryState, nx: NetworkState, people: number, lastCard: number): void {
  const ps = s.pol!, R = s.rul, year = s.year
  // towns and realms gone
  for (const v of housesIn(s, nx)) if (!liveTown(s, nx.vTown[v])) closeHouse(s, nx, v, VenueEnd.TownGone)
  for (let q = 0; q < nx.exp.length; q++) if (!livePolity(ps, q) && (nx.exp[q] > 0 || nx.ear[q] >= 0 || ours(nx, q).length > 0)) {
    for (const x of ours(nx, q)) losePerson(s, nx, x.id, TieEnd.RealmGone)
    nx.exp[q] = 0; nx.known[q] = -1; nx.stage[q] = 0; nx.watched[q] = -1; nx.owed[q] = 0; nx.exile[q] = -1
  }
  if (landed(nx) !== null) { if (!liveTown(s, landed(nx)!.town)) loseLand(s, nx, NobleLog.TownGone) } // lane v10house
  // the books; those unpaid grow colder, those paid closer
  const b = books(s, nx)
  nx.coin += b.income - b.upkeep
  for (const x of ours(nx)) if (serves(x) && x.loyal < 0.85) x.loyal += 0.01
  if (nx.coin < 0) unpaid(s, nx)
  // new reigns: the new ruler's own people take offices; a friend's court keeps ours; one who has cause hunts us
  const sweep = new Map<number, number>()
  if (R !== null) for (let q = 0; q < nx.reign.length && q < R.pcap; q++) {
    const r = R.cur[q]
    if (r === nx.reign[q] || r < 0 || !livePolity(ps, q)) continue
    const was = nx.reign[q]
    nx.reign[q] = r
    // (the end of a ruler is news where we live, or lived; one we removed has a card of its own)
    if (was >= 0 && (housesIn(s, nx, q).length > 0 || nx.ear[q] >= 0 || ours(nx, q).length > 0 || nx.exile[q] >= 0) && !nx.log.some((l) => l.kind === NetLog.Struck && l.a === was && l.b & 1))
      netLog(s, nx, NetLog.RulerDied, q, was, (nx.friend[q] === was ? 1 : 0) + (nx.hunter[q] === was ? 2 : 0) + (nx.log.some((l) => l.kind === NetLog.Struck && l.a === was) ? 4 : 0) + (nx.exile[q] >= 0 && nx.road[q] === was ? 8 : 0))
    const kin = ours(nx, q).find((x) => x.source === 2 && x.born === R.rBorn[r] && x.ref === R.rDyn[r])
    const friend = backed(s, nx, q, r) || kin !== undefined || (nx.heir[q] >= 0 && R.rBorn[r] === nx.heir[q])
    if (nx.heir[q] >= 0 && R.rBorn[r] !== nx.heir[q]) netLog(s, nx, NetLog.HeirPassed, q, nx.heir[q], 0)
    nx.heir[q] = -1
    nx.friend[q] = friend ? r : -1
    if (friend && !nx.log.some((l) => l.kind === NetLog.BackedCrown && l.year === year && l.polity === q)) netLog(s, nx, NetLog.Friend, q, r, kin !== undefined ? 2 : 1)
    if (kin !== undefined) losePerson(s, nx, kin.id, TieEnd.Crowned)
    const here = housesIn(s, nx, q).length + ours(nx, q).length, t = temperOf(s, nx, q)
    const hunted = !friend && here > 0 && nx.exile[q] < 0 && (nx.stage[q] >= NetStage.Watched || t === NetTemper.Avenger || (R.rAbility[r] >= NET.hunterAble && nx.exp[q] >= NET.hunterSeen))
    nx.hunter[q] = hunted ? r : -1
    sweep.set(q, friend ? 0.02 : hunted ? NET.hunterSweep : NET.tieSweep)
    if (hunted) { netLog(s, nx, NetLog.Hunter, q, r); matter(s, nx, DecisionKind.NetTarget, q, r) }
    if (nx.ear[q] >= 0) { nx.cheap[q] = year + NET.cheapYears; if (!hunted) word(s, nx, q, NetWordKind.NewReign) }
    for (let o = 0; o < 5; o++) { const h = holderOf(nx, q, o); if (h >= 0 && nx.people[h].from < 0 && nx.people[h].owes === undefined && nx.people[h].paper === undefined && nx.rng.next() < 0.3) nx.holder[q * 5 + o] = -1 }
  }
  // an heir we named who died before the throne came
  if (R !== null) for (let q = 0; q < nx.heir.length && q < R.pcap; q++) if (nx.heir[q] >= 0 && R.cur[q] >= 0 && livePolity(ps, q)) {
    let alive = false
    for (let k = 0; k < R.hN[q]; k++) { const i = q * RULERS.heirs + k; if (R.hBorn[i] === nx.heir[q] && R.hDeath[i] > year) alive = true }
    if (!alive) { netLog(s, nx, NetLog.HeirPassed, q, nx.heir[q], 1); nx.heir[q] = -1 }
  }
  // people lost: to the world, to age, or to a new court (the more they are ours, the better they keep their place)
  for (const x of ours(nx)) {
    const q = x.polity, u = nx.rng.next(), gone = goneFromRecord(s, x)
    if (gone > 0) { losePerson(s, nx, x.id, gone === 2 ? TieEnd.Crowned : x.source === 1 ? TieEnd.Slain : TieEnd.Died); if (x.role !== EAR) matter(s, nx, DecisionKind.NetOffice, q, x.role); continue }
    if (x.role === EAR || x.mood === NetMood.Taken) continue
    const sw = sweep.get(q)
    if (u >= (NET.tieGone + (sw ?? 0) * (1.3 - 0.6 * x.loyal) * (x.kin ? DUKE.kinKeep : 1)) * (officesIn(nx, q, true) & (1 << NetOffice.Chancellor) ? NET.chancellorMul : 1)) continue
    losePerson(s, nx, x.id, sw !== undefined ? TieEnd.NewCourt : TieEnd.Died)
    matter(s, nx, DecisionKind.NetOffice, q, x.role)
  }
  // officials who are not ours give way in time
  for (let i = 0; i < nx.holder.length; i++) { const h = nx.holder[i]; const x = h >= 0 ? nx.people[h] : null; if (x !== null && (x.from < 0 || x.to >= 0) && (nx.until[h] < year || goneFromRecord(s, x) > 0)) { nx.holder[i] = -1; if (x.owes !== undefined || x.paper !== undefined) netLog(s, nx, NetLog.Approach, x.polity, x.id, 2) } }
  // what people do: they want more, they are afraid while a hunt is on, they come back, they act when nobody answers
  for (const x of ours(nx)) {
    const q = x.polity, u = nx.rng.next()
    if (x.mood === NetMood.Away) { if (year - x.moodAt >= NET.awayYears) { x.mood = NetMood.Calm; x.moodAt = year }; continue }
    if (x.mood === NetMood.Taken) {
      if (year - x.moodAt < 2) continue
      // (nobody answered for them)
      if (u < talks(x)) { nx.exp[q] += NET.xTalk; losePerson(s, nx, x.id, TieEnd.Taken); netLog(s, nx, NetLog.Informer, q, x.id, 2) } else losePerson(s, nx, x.id, TieEnd.Taken)
      continue
    }
    if (x.mood !== NetMood.Calm) {
      if (year - x.moodAt < NET.answerYears) continue
      if (u < NET.runs * (1.4 - x.loyal)) { nx.exp[q] += NET.xBetray; netLog(s, nx, NetLog.Informer, q, x.id, 2); losePerson(s, nx, x.id, TieEnd.Betrayed) } else { x.mood = NetMood.Calm; x.moodAt = year; x.loyal = Math.max(0, x.loyal - 0.1); netLog(s, nx, NetLog.Mood, q, x.id, NetMood.Calm) }
      continue
    }
    if (year - x.from < 4 || year - x.moodAt < NET.restYears) continue
    const fear = nx.stage[q] >= NetStage.Watched || (hunts(s, nx, q) && nx.stage[q] > 0) ? NET.afraid * (x.weak === NetWeakKind.Nerves || x.want === NetWantKind.Safety ? 3 : 1) : 0
    const cold = nx.open !== null && x.loyal < 0.45 ? OPEN.coldMood : 1 // lane z3: those who were leaned on
    const more = cold * NET.wants * (x.want === NetWantKind.Coin || x.want === NetWantKind.Rank ? 1.8 : 1)
    if (u >= fear * cold + more) continue
    x.mood = u < fear * cold ? NetMood.Afraid : NetMood.Wants
    x.moodAt = year
    netLog(s, nx, NetLog.Mood, q, x.id, x.mood)
    matter(s, nx, DecisionKind.NetInformer, q, x.id, 2)
  }
  for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q)) hunt(s, nx, q)
  // the realms held from behind the throne
  for (let q = 0; q < nx.exp.length; q++) {
    const h = nx.held.find((x) => x.polity === q && x.to < 0), c = livePolity(ps, q) && controls(nx, q)
    if (c && !h) { nx.held.push({ polity: q, from: year, to: -1, ruled: -1 }); netLog(s, nx, NetLog.Control, q); matter(s, nx, DecisionKind.NetAftermath, q, NetDeed.HoldWon, 2) }
    else if (!c && h) {
      if (nx.slip[q] < 0) nx.slip[q] = year // (an empty chair: the others hold the realm while it is filled)
      if (!livePolity(ps, q) || year - nx.slip[q] >= NET.slipYears) {
        // (the hold ended when the chair fell empty: the years it stood empty were not ruled)
        h.to = nx.slip[q]; nx.slip[q] = -1; netLog(s, nx, NetLog.ControlLost, q)
        if (livePolity(ps, q) && nx.exile[q] < 0) matter(s, nx, DecisionKind.NetAftermath, q, NetDeed.HoldLost)
      }
      continue
    }
    nx.slip[q] = -1
    if (c && h && h.ruled < 0 && year - h.from >= NET.ruleYears) { h.ruled = year; netLog(s, nx, NetLog.Ruled, q) }
  }
  wars(s, nx, ps)
  // the road home: the ruler who shut us out is gone, or it is long ago
  if (R !== null) for (let q = 0; q < nx.exile.length; q++) if (nx.exile[q] >= 0 && nx.road[q] !== -2 && livePolity(ps, q) && housesIn(s, nx).length > 0
    && ((year - nx.exile[q] >= NET.roadMin && R.cur[q] !== nx.road[q]) || year - nx.exile[q] >= NET.roadMax)) { nx.road[q] = -2; matter(s, nx, DecisionKind.NetExile, q, 1) }
  words(s, nx)
  // (the realms we are in, and their officials, are known by name)
  for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q) && (housesIn(s, nx, q).length > 0 || nx.ear[q] >= 0)) fillOffices(s, nx, q)
  // (someone we were getting to know has left the office)
  nx.matters = nx.matters.filter((m) => {
    if (m.kind !== DecisionKind.NetApproach || !livePolity(ps, m.polity)) return true
    const x = nx.people[m.info]
    if (nx.exile[m.polity] >= 0) return false
    if (holderOf(nx, m.polity, x.role) === x.id && (x.from < 0 || x.to >= 0)) return true
    netLog(s, nx, NetLog.Approach, m.polity, x.id, 0)
    return false
  })
  nx.matters = nx.matters.filter((m) => m.until >= year && livePolity(ps, m.polity))
  if (nx.open !== null) { // lane z3
    // (a season that waits its turn keeps the price it was promised at)
    for (const m of nx.matters) if (m.kind === DecisionKind.NetPick && nx.cheap[m.polity] === year) nx.cheap[m.polity] = year + 1
    // a realm of another size: everything there costs otherwise, and it is said
    for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q)) {
      const size = sizeOf(ps, q), was = nx.open.size[q]
      if (was >= 0 && was !== size && payIn(s, nx, q) > 0) netLog(s, nx, NetLog.Grown, q, size, Math.round(payIn(s, nx, q) * (1 - NET.tier[was] / NET.tier[size])))
      nx.open.size[q] = size
    }
    // the season comes round where we have an informer and houses, until every office is ours
    for (let q = 0; q < nx.exp.length; q++) if (livePolity(ps, q) && knows(s, nx, q) && nx.exile[q] < 0 && (housesIn(s, nx, q).length > 0 || homeOf(s, nx) === q) && !controls(nx, q) && !nx.matters.some((m) => m.kind === DecisionKind.NetPick && m.polity === q)) {
      const last = nx.open.seasonAt[q] ?? -1
      if (last >= 0 && year - last >= (homeOf(s, nx) === q ? DUKE.seasonYears : OPEN.seasonYears)) matter(s, nx, DecisionKind.NetPick, q, -1, 5)
    }
    if (nx.open.deep !== null) houseYear(s, nx) // lane v10house
    doorYear(s, nx, people, lastCard)
  }
}

/**
 * The hunt in realm q: exposure moves; the hunt steps closer (one step a year) or falls back; at Watched one house is watched and may be
 * raided; at Missing someone of ours is taken; at Known the crackdown comes the year after, whatever exposure does then: only an answer that
 * changes the hunt itself (silence at the crown's price, a master given up, the realm left, the ruler gone) stops it.
 */
function hunt(s: HistoryState, nx: NetworkState, q: number): void {
  const year = s.year, here = housesIn(s, nx, q)
  nx.bribes[q] *= NET.bribeKeep
  if (nx.known[q] >= 0 && year > nx.known[q]) {
    if (landed(nx) !== null && homeOf(s, nx) === q && nx.rng.next() < peersOdds(nx, q)) { // lane v10house: a duke is judged by its peers
      nx.coin -= DUKE.fine * Math.max(0, nx.coin)
      nx.exp[q] = DUKE.sparedAt; nx.owed[q] = 0; nx.open!.deep!.plea = 0
      setStage(s, nx, q, NetStage.Questions); nobleLog(s, nx, NobleLog.Spared, q)
      return
    }
    shut(s, nx, q, here, NET.crackCoin, NetLog.Crackdown)
    if (landed(nx) !== null && homeOf(s, nx) === q) loseLand(s, nx, NobleLog.Attainted) // lane v10house: struck from the roll
    for (const x of ours(nx, q)) losePerson(s, nx, x.id, TieEnd.Purged)
    nx.exp[q] = NET.crackLeft; nx.owed[q] = 0
    setStage(s, nx, q, NetStage.Quiet)
    exiled(s, nx, q)
    return
  }
  nx.exp[q] = exposureNext(s, nx, q, nx.exp[q])
  const back = NET.backShare * nx.owed[q]
  nx.owed[q] = nx.owed[q] - back < 0.5 ? 0 : nx.owed[q] - back
  if (nx.exp[q] < 0.05) nx.exp[q] = 0
  const x = nx.exp[q], people = ours(nx, q)
  if (here.length === 0 && people.length === 0) { setStage(s, nx, q, NetStage.Quiet); return }
  let want = 0
  while (want < 4 && x >= NET.steps[want]) want++
  const now = nx.stage[q]
  if (want > now) setStage(s, nx, q, now + 1)
  else if (now > 0 && now < NetStage.Known && x < NET.steps[now - 1] - NET.stepDown && year - nx.stageAt[q] >= 2) setStage(s, nx, q, now - 1)
  const st = nx.stage[q]
  if (st !== now && st > now) matter(s, nx, DecisionKind.NetCrackdown, q, st, 1)
  // a house is watched: the one that draws the most eyes, until it is closed, emptied or raided
  // (two years after one is shut, another)
  if (st >= NetStage.Watched && nx.watched[q] < 0 && year - (nx.raidAt[q] ?? -1000) >= 2) {
    let v = -1
    for (const w of here) if (nx.vQuiet[w] <= year && (v < 0 || NET.drip[nx.vKind[w]] >= NET.drip[nx.vKind[v]])) v = w
    nx.watched[q] = v
  } else if (nx.watched[q] >= 0) {
    if (realmOf(s, nx.vTown[nx.watched[q]]) !== q) nx.watched[q] = -1
    else if (nx.rng.next() < raidChance(s, nx, q)) { shut(s, nx, q, [nx.watched[q]], NET.raidCoin, NetLog.Raid); nx.exp[q] *= NET.raidKeep; nx.raidAt[q] = year; lampBy(nx, LAMP.raid); matter(s, nx, DecisionKind.NetExposed, q, 1, 1) }
  }
  // someone is missing
  if (st >= NetStage.Missing && people.length > 0 && year - nx.takenAt[q] >= NET.takenEvery) {
    const w = people.filter(serves)
    if (w.length > 0) {
      const y = w[Math.min(w.length - 1, Math.floor(nx.rng.next() * w.length))]
      y.mood = NetMood.Taken; y.moodAt = year; nx.takenAt[q] = year
      netLog(s, nx, NetLog.Taken, q, y.id)
      matter(s, nx, DecisionKind.NetTaken, q, y.id, 1)
    }
  }
}

/** The wars we led a realm into: found when they begin, reported when they end. */
function wars(s: HistoryState, nx: NetworkState, ps: PolityState): void {
  for (const w of nx.wars) {
    if (w.done) continue
    if (w.war < 0) {
      for (const k of ps.activeWars) if ((ps.wAtt[k] === w.polity && ps.wDef[k] === w.foe) || (ps.wAtt[k] === w.foe && ps.wDef[k] === w.polity)) w.war = k
      if (w.war < 0) { if (s.year - w.year >= 8 || !livePolity(ps, w.polity) || !livePolity(ps, w.foe)) { w.done = true; netLog(s, nx, NetLog.WarEnded, w.polity, -1, -2) } continue }
    }
    if (ps.wEnd[w.war] < 0) continue
    w.done = true
    const o = ps.wOutcome[w.war], att = ps.wAtt[w.war] === w.polity
    const taker = o === WarOutcome.DefenderGains ? 0 : o === WarOutcome.AttackerGains || o === WarOutcome.Conquest || o === WarOutcome.Tribute || o === WarOutcome.Vassalage ? 1 : -1
    const won = taker < 0 ? 0 : (taker === 1) === att ? 1 : -1
    netLog(s, nx, NetLog.WarEnded, w.polity, w.war, won)
    if (livePolity(ps, w.polity) && ours(nx, w.polity).length > 0) matter(s, nx, DecisionKind.NetAftermath, w.polity, NetDeed.War + w.war)
  }
}

/** The crown of q is in want, and its strongroom shows it. */
export const broke = (s: HistoryState, ps: PolityState, q: number): boolean => s.fin !== null && finNeed(s, ps, q) >= NET.need && !(s.fin.treas[q] >= 0.5 * s.fin.revOrd[q])

function word(s: HistoryState, nx: NetworkState, q: number, info: number): void {
  if (nx.ear[q] >= 0 && s.year - nx.wordAt[q] >= NET.wordEvery) matter(s, nx, DecisionKind.NetSuccession, q, info)
}

/** What the informers hear this year. */
function words(s: HistoryState, nx: NetworkState): void {
  const ps = s.pol!, R = s.rul
  const from = nx.evSeen
  nx.evSeen = s.events.length
  for (let e = from; e < nx.evSeen; e++) {
    const x = s.events[e]
    if (x.type === EventType.WarDeclared) { for (const q of [ps.wAtt[x.value], ps.wDef[x.value]]) if (q >= 0 && q < nx.ear.length && nx.ear[q] >= 0) word(s, nx, q, NetWordKind.War) }
    else if (x.type === EventType.SuccessionCrisis || x.type === EventType.Regency) {
      const q = x.type === EventType.SuccessionCrisis ? x.value : realmOf(s, x.settlement)
      if (q >= 0 && q < nx.ear.length && nx.ear[q] >= 0) word(s, nx, q, NetWordKind.Crisis)
    }
  }
  for (let q = 0; q < nx.ear.length; q++) {
    if (nx.ear[q] < 0 || !livePolity(ps, q)) continue
    if (broke(s, ps, q)) word(s, nx, q, NetWordKind.Treasury)
    else if (R !== null && q < R.pcap && R.cur[q] >= 0 && R.rDyn[R.cur[q]] >= 0 && s.year - R.rBorn[R.cur[q]] >= NET.oldAge) word(s, nx, q, NetWordKind.OldRuler)
  }
}

/** The seat's year for a Network seat (seat/system.ts seatYear, after the year's choices). */
export function networkYear(s: HistoryState, st: SeatState): void {
  const nx = st.net
  if (s.year < st.opts.from) return
  const at = (p: number): void => { st.polityAt.push(-1); st.peopleAt.push(p) }
  if (st.lostYear >= 0) { at(-1); return }
  const lose = (): void => {
    if (nx !== null) for (const h of nx.held) if (h.to < 0) h.to = nx.slip[h.polity] >= 0 ? nx.slip[h.polity] : s.year
    const last = nx !== null && nx.vTown.length > 0 ? nx.vTown[nx.vTown.length - 1] : st.opts.id
    if (!st.taken) push(s, EventType.SeatTaken, last, -1, st.opts.id, SeatKind.Network)
    const q = realmOf(s, last)
    push(s, EventType.SeatLost, last, q >= 0 ? s.pol!.pCapital[q] : -1, st.opts.id, SeatEnd.Broken)
    st.taken = true; st.lostYear = s.year; st.people = -1
    at(-1)
  }
  // (an older link, or a town that is not there: no network)
  if (nx === null || s.pol === null || (!st.taken && !liveTown(s, st.opts.id))) { lose(); return }
  ensureNet(nx, s.pol.P)
  if (!st.taken) {
    found(s, nx)
    push(s, EventType.SeatTaken, st.opts.id, -1, st.opts.id, SeatKind.Network)
    st.taken = true
  } else yearOf(s, nx, st.people, st.lastCard)
  const open = housesIn(s, nx)
  // (lane v10house: a duke needs no tavern to go on, while there is land; one struck from the roll has nowhere to go)
  if ((open.length === 0 && landed(nx) === null) || (nx.open?.deep?.noble?.attainted ?? -1) >= 0 || (nx.open?.deep?.noble?.retired ?? -1) >= 0) { lose(); return }
  // (the seat's people, the fog's knower: the founding town's while a house stands there, else the first open house's)
  const home = open.length === 0 ? landed(nx)!.town : open.some((v) => nx.vTown[v] === nx.town) ? nx.town : nx.vTown[open[0]]
  st.people = s.people[home]
  at(st.people)
}
