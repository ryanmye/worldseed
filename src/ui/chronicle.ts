// Chronicle: the most recent notable events up to the current year, newest first.
// A fixed pool of rows is reused; a row's text is only rewritten when what it shows
// changes. Aggregated entries (famine bursts, a decade of foundings) count only their
// members up to the current year. What is shown is a pure function of the year
// (binary searches into the index), so scrubbing backwards is exact.

import { EventType } from '../contract.ts'
import { describeEvent, describeFamineBurst, describeFoundings, describeLandfall, describeLandfallBurst, describeMigrations, describeNaming, describePeoplesBurst, describePeoplesEvent, describeTradeBurst, eventKind, PeoplesEvent } from './format.ts'
import { countUpTo, EntryKind, FOUNDING_BUCKET_YEARS, ISLAND_BUCKET_YEARS, RAID_MEMBER_BASE, REPATH_MEMBER_BASE, type HistoryIndex } from './historyIndex.ts'
import { attachWidthHandle, loadFlag, loadPref, saveFlag, savePref } from './panels.ts'
import { describeAlliances, describeBlockades, describeBonds, describeDisputes, describeForts, describeGains, describeRaids, describeRevolts, describeSmallRaids, describeWalls, isDisputeHeadline, isPolityHeadline } from './polityFormat.ts'
import { entryCategory, CHRONICLE_FILTERS, CHRONICLE_FILTER_ORDER, isOptionalFilter } from './chronicleFilter.ts'
import { describeGoodsGroup, isGoodsHeadline } from './goodsFormat.ts'
import { describeDiseaseGroup, isDiseaseGroupHeadline, isDiseaseHeadline } from './diseaseFormat.ts'
import { describeTourismGroup, FASHION_BUCKET_YEARS, isSightGroup, isTourismHeadline } from './tourismFormat.ts'
import { describeRulersGroup, isRulersEntryHeadline, isRulersOrFaithEvent, rulersGroupKey, rulersHiddenInAll } from './rulersFormat.ts'
import { addShortcut } from './shortcuts.ts'
import { withEventNames } from './renamingData.ts'
import { isRenamingHeadline } from './renamingFormat.ts'
import { isLandmarkHeadline } from './landmarksFormat.ts'
import { isFamilyHeadline } from './familiesFormat.ts' // families:
import { describeTradeDangerGroup } from './tradeDangerFormat.ts'
import { describeRepathGroup, repathTarget } from './tradeRepath.ts'

import { describeIdeasGroup, ideasHiddenInChronicle, isIdeasGroupHeadline, isIdeasHeadline, isIdeasNotable } from './ideasFormat.ts'
import { isOrderEvent, isOrderHeadline } from './nudgeFormat.ts'
import { isBattleEvent, isBattleHeadline } from './battleFormat.ts' // battles:
import { isCradleEvent } from './cradlesFormat.ts'

const ROWS = 40

export interface ChronicleCallbacks {
  onSelect(id: number): void
  /** Name and kind of the landmass settlement `id` stands on, if named by `year` ("continent of Roneka"), else null (for landfalls). */
  landName?(id: number, year: number): string | null
  /** Whether settlement `id` lies south of the equator (for expeditions reaching a pole). */
  southern?(id: number): boolean
  /** causes: "Why?" on a row: the entry's representative event (its first member) and how many events the entry stands for. */
  onWhy?(event: number, members: number): void
  /** battles: "replay" on a battle's row (its History.battles row). */
  onReplay?(battle: number): void
}

export interface Chronicle {
  /**
   * `keep`: the new index extends the current one (a longer run of the same history, whose
   * entries begin the same): the rows stay as they are (no flash, same scroll position) and
   * are only rewritten where what they show differs.
   */
  setIndex(index: HistoryIndex | null, keep?: boolean): void
  update(year: number): void
  /**
   * Entry `entry` worded as its chronicle row would be at `year` (its members up to then, at least the first): the
   * year text, the line, and the settlement a click selects. For the story director's captions and notices (one
   * wording source). Null without an index.
   */
  describe(entry: number, year: number): { year: string; text: string; target: number } | null
  /**
   * lane N4d: following one realm, the chronicle lists only its entries (`entries`, ascending ids) by default, with a toggle
   * "Only <label>" to show all; null: no realm (every entry). `reset`: a new realm (the toggle goes back on); else the same
   * realm's story rebuilt (a longer history, a new focus) and the player's choice stands (lane R3, play-test 3: the toggle
   * could not be unticked while the history kept extending).
   */
  setScope(entries: Int32Array | null, label: string, reset?: boolean): void
}

export function createChronicle(container: HTMLElement, callbacks: ChronicleCallbacks): Chronicle {
  const root = document.createElement('div')
  root.className = 'panel chronicle'
  const head = document.createElement('button')
  head.type = 'button'
  head.className = 'chr-head'
  head.title = 'Show or hide the chronicle (C)'
  const title = document.createElement('span')
  title.className = 'chr-title'
  title.textContent = 'Chronicle'
  const count = document.createElement('span')
  count.className = 'chr-count'
  const caret = document.createElement('span')
  caret.className = 'chr-caret'
  caret.textContent = '▾'
  head.append(title, count, caret)
  const list = document.createElement('ol')
  list.className = 'chr-list'
  list.id = 'chronicle-list'
  head.setAttribute('aria-controls', list.id)
  const empty = document.createElement('div')
  empty.className = 'chr-empty'
  empty.textContent = 'Nothing has happened yet.'
  // a filter by kind of event (shown once the history has political events; remembered)
  const filterRow = document.createElement('label')
  filterRow.className = 'chr-filter hidden'
  const filterLabel = document.createElement('span')
  filterLabel.textContent = 'Show'
  const filterSelect = document.createElement('select')
  filterSelect.className = 'chr-filter-select'
  filterSelect.title = 'Which events the chronicle lists'
  // (listed in CHRONICLE_FILTER_ORDER; the value, and the remembered choice, is the index in CHRONICLE_FILTERS)
  const filterOption: HTMLOptionElement[] = []
  for (const i of CHRONICLE_FILTER_ORDER) {
    const o = document.createElement('option')
    o.value = String(i)
    o.textContent = CHRONICLE_FILTERS[i]
    filterSelect.appendChild(o)
    filterOption[i] = o
  }
  let filter = Math.max(0, Math.min(CHRONICLE_FILTERS.length - 1, Number(loadPref('worldseed.chronicle.filter')) || 0))
  filterSelect.value = String(filter)
  filterRow.append(filterLabel, filterSelect)
  /** Per filter, the entries of that category and their years (All: every entry but the chiefdoms' routine successions); built per index. */
  let catEntries: Int32Array[] = []
  let catYears: Float64Array[] = []
  // lane N4d: the realm followed (story/realmFollow.ts): only its entries, unless "Only <realm>" is unticked
  const scopeRow = document.createElement('label')
  scopeRow.className = 'chr-realm hidden'
  const scopeBox = document.createElement('input')
  scopeBox.type = 'checkbox'
  scopeBox.checked = true
  const scopeText = document.createElement('span')
  scopeRow.append(scopeBox, scopeText)
  scopeRow.title = 'While following one realm, the chronicle lists its events; untick to list the whole world'
  let scope: Int32Array | null = null
  /** Per filter (-1 every entry), the scope's entries of that filter and their years. */
  const scoped = new Map<number, { entries: Int32Array; years: Float64Array }>()
  scopeBox.addEventListener('change', () => {
    for (const r of rows) r.entry = -1
    shownMembers = -1
    api.update(lastYear)
  })
  /** The list filter `f` shows with the realm's scope on (null: no scope). */
  function scopedList(f: number): { entries: Int32Array; years: Float64Array } | null {
    if (!scope || !scopeBox.checked || !index) return null
    let L = scoped.get(f)
    if (!L) {
      const ix = index
      const all = f >= 0 ? catEntries[f] : null
      const out: number[] = []
      if (all) {
        // (both ascending: a merge)
        let j = 0
        for (let i = 0; i < all.length && j < scope.length; i++) {
          while (j < scope.length && scope[j] < all[i]) j++
          if (j < scope.length && scope[j] === all[i]) out.push(all[i])
        }
      } else for (const k of scope) if (k < ix.notableKind.length) out.push(k)
      L = { entries: Int32Array.from(out), years: Float64Array.from(out, (k) => ix.notableYear[k]) }
      scoped.set(f, L)
    }
    return L
  }
  root.append(head, filterRow, scopeRow, list, empty)
  container.appendChild(root)

  /** `entry` and `shown` (members counted) identify what the row displays; `target` is the settlement a click selects. */
  interface Row { li: HTMLLIElement; year: HTMLSpanElement; text: HTMLSpanElement; entry: number; shown: number; target: number }
  const rows: Row[] = []
  for (let i = 0; i < ROWS; i++) {
    const li = document.createElement('li')
    const year = document.createElement('span')
    year.className = 'ev-year'
    const text = document.createElement('span')
    text.className = 'ev-text'
    li.append(year, text)
    if (callbacks.onReplay) { const rp = document.createElement('button'); rp.type = 'button'; rp.className = 'ev-replay'; rp.textContent = '▶'; rp.tabIndex = -1; rp.hidden = true; rp.setAttribute('aria-label', 'Replay the battle'); li.append(rp) } // battles:
    if (callbacks.onWhy) { const why = document.createElement('button'); why.type = 'button'; why.className = 'ev-why'; why.textContent = '?'; why.tabIndex = -1; why.setAttribute('aria-label', 'Why?'); li.append(why) } // causes:
    li.hidden = true
    li.tabIndex = 0
    li.setAttribute('role', 'button')
    list.appendChild(li)
    rows.push({ li, year, text, entry: -1, shown: 0, target: -1 })
  }

  let index: HistoryIndex | null = null
  let collapsed = false
  let shownMembers = -1
  let lastYear = 0

  collapsed = loadFlag('worldseed.chronicle.collapsed', false)
  root.classList.toggle('collapsed', collapsed)
  head.setAttribute('aria-expanded', String(!collapsed))

  filterSelect.addEventListener('change', () => {
    filter = Number(filterSelect.value) || 0
    savePref('worldseed.chronicle.filter', String(filter))
    for (const r of rows) r.entry = -1
    shownMembers = -1
    api.update(lastYear)
  })

  const toggle = () => {
    collapsed = !collapsed
    root.classList.toggle('collapsed', collapsed)
    head.setAttribute('aria-expanded', String(!collapsed))
    saveFlag('worldseed.chronicle.collapsed', collapsed)
    shownMembers = -1
    api.update(lastYear)
  }
  head.addEventListener('click', toggle)
  addShortcut({ keys: ['c', 'C'], label: 'C', description: 'Show or hide the chronicle', group: 'Panels', run: () => toggle() })
  // the right column's width (the map panel follows it)
  if (container.parentElement) {
    attachWidthHandle(root, { side: 'left', target: container.parentElement, cssVar: '--right-w', key: 'worldseed.rightWidth', min: 240, max: 460, initial: 292, label: 'Resize the right panels' })
  }
  /** causes: the row's representative event (its first member that is an event) and the entry's member count. */
  const whyOf = (row: Row): { event: number; members: number } | null => {
    if (!index || row.entry < 0) return null
    const lo = index.notableOffsets[row.entry], hi = index.notableOffsets[row.entry + 1]
    for (let q = lo; q < hi; q++) if (index.notableMembers[q] >= 0) return { event: index.notableMembers[q], members: hi - lo }
    return null
  }
  /** battles: the History.battles row of a BattleFought row (its first event), or -1. */
  const battleOf = (row: Row): number => {
    const w = whyOf(row)
    if (!w || !index) return -1
    const e = index.history.events[w.event]
    return e && e.type === EventType.BattleFought ? e.value : -1
  }
  const activate = (e: Event) => {
    const li = (e.target as HTMLElement).closest('li')
    if (!li || !index) return
    const row = rows.find((r) => r.li === li)
    const w = row && (e.target as HTMLElement).closest('.ev-why') ? whyOf(row) : null // causes: the "?" button
    if (w && callbacks.onWhy) { callbacks.onWhy(w.event, w.members); return }
    if (row && callbacks.onReplay && (e.target as HTMLElement).closest('.ev-replay')) { const b = battleOf(row); if (b >= 0) { callbacks.onReplay(b); return } } // battles:
    if (row && row.entry >= 0 && row.target >= 0) callbacks.onSelect(row.target)
  }
  list.addEventListener('click', activate)
  // n4b: while the pointer is over the list (a mouse or pen) or a row has the focus, the rows hold still, so a click
  // lands on the line that was aimed at; the year's rows come in when the pointer leaves or the focus goes
  let hover = false
  let focused = false
  const held = () => hover || focused
  const release = () => { if (!held()) { shownMembers = -1; api.update(lastYear) } }
  list.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hover = true; root.classList.add('chr-held') } })
  list.addEventListener('pointerleave', () => { hover = false; root.classList.toggle('chr-held', focused); release() })
  list.addEventListener('focusin', () => { focused = true; root.classList.add('chr-held') })
  list.addEventListener('focusout', (e) => { if (list.contains(e.relatedTarget as Node | null)) return; focused = false; root.classList.toggle('chr-held', hover); release() })
  list.addEventListener('keydown', (e) => {
    if (e.key === '?' && callbacks.onWhy) { const li = (e.target as HTMLElement).closest('li'); const row = rows.find((r) => r.li === li); const w = row ? whyOf(row) : null; if (w) { e.preventDefault(); e.stopPropagation(); callbacks.onWhy(w.event, w.members) } return } // causes:
    // (lane R3, play-test 3: after a replay opened from a row, Space selected the row instead of playing: Space is always
    // play / pause (shortcuts.ts); Enter opens the row)
    if (e.key !== 'Enter') return
    e.preventDefault()
    activate(e)
  })

  /** Writes entry k, with its first m members, into row r. */
  function render(ix: HistoryIndex, r: Row, k: number, m: number) {
    const h = ix.history
    const lo = ix.notableOffsets[k]
    const kind = ix.notableKind[k]
    if (kind === EntryKind.SmallRaids) {
      // small raids of one decade (History.raids rows)
      const R = h.raids
      let raids = 0
      const places = new Set<number>()
      for (let q = lo; q < lo + m; q++) {
        const row = -ix.notableMembers[q] - RAID_MEMBER_BASE
        raids += R.raids[row]
        places.add(R.settlement[row])
      }
      const row0 = -ix.notableMembers[lo] - RAID_MEMBER_BASE
      const line = describeSmallRaids(raids, places.size)
      r.target = R.settlement[row0]
      r.li.hidden = false
      r.li.className = 'ev-raid ev-faint'
      r.year.textContent = `${R.decade[row0] * 10}s`
      r.text.textContent = line
      r.li.title = `The ${R.decade[row0] * 10}s: ${line}`
      return
    }
    if (kind === EntryKind.Repaths) {
      // trade routes going round danger (or back to their old way) in one decade (History.trade's re-path rows)
      const ks: number[] = []
      for (let q = lo; q < lo + m; q++) ks.push(-ix.notableMembers[q] - REPATH_MEMBER_BASE)
      const line = describeRepathGroup(h, ks)
      const decade = `${Math.floor(h.trade.repathYear[ks[0]] / 10) * 10}s`
      r.target = repathTarget(h, ks[ks.length - 1])
      r.li.hidden = false
      r.li.className = 'ev-trade ev-faint'
      r.year.textContent = ks.length > 1 ? decade : String(h.trade.repathYear[ks[0]])
      r.text.textContent = line
      r.li.title = `${ks.length > 1 ? `The ${decade}` : `Year ${h.trade.repathYear[ks[0]]}`}: ${line}`
      return
    }
    if (kind === EntryKind.Named) {
      // named geography: members are -(feature id + 1), all named in one year by one settlement
      const ids: number[] = []
      for (let q = lo; q < lo + m; q++) ids.push(-ix.notableMembers[q] - 1)
      const f = h.features[ids[0]]
      const line = describeNaming(h, ids)
      r.target = f.namedBy
      r.li.hidden = false
      r.li.className = 'ev-named notable'
      r.year.textContent = String(f.namedYear)
      r.text.textContent = line
      r.li.title = `Year ${f.namedYear}: ${line}`
      return
    }
    let ev = ix.notableMembers[lo]
    let text: string
    let yearText: string
    if (kind === EntryKind.FamineBurst) {
      for (let q = lo + 1; q < lo + m; q++) if (h.events[ix.notableMembers[q]].value > h.events[ev].value) ev = ix.notableMembers[q]
      text = describeFamineBurst(h, h.events[ev], m)
      yearText = String(h.events[ev].year)
      r.target = h.events[ev].settlement
    } else if (kind === EntryKind.Foundings && m > 1) {
      let sameParent = true
      for (let q = lo + 1; q < lo + m; q++) {
        const e = h.events[ix.notableMembers[q]]
        if (e.value > h.events[ev].value) ev = ix.notableMembers[q]
        if (e.other !== h.events[ix.notableMembers[lo]].other) sameParent = false
      }
      text = describeFoundings(h, h.events[ev], m, sameParent)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ev].other
    } else if (kind === EntryKind.Migrations && m > 1) {
      let people = 0
      for (let q = lo; q < lo + m; q++) {
        const e = h.events[ix.notableMembers[q]]
        people += e.value
        if (e.value > h.events[ev].value) ev = ix.notableMembers[q]
      }
      text = describeMigrations(h, h.events[ev], m, people)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ev].other
    } else if ((kind === EntryKind.TradeOpenings || kind === EntryKind.TradeClosings) && m > 1) {
      // name the route between the largest pair of settlements
      const N = ix.count
      const weight = (i: number) => {
        const e = h.events[i]
        const s = Math.min(h.snapshotCount - 1, Math.max(0, Math.round(e.year / h.snapshotInterval)))
        return (h.population[s * N + e.settlement] ?? 0) + (e.other >= 0 ? h.population[s * N + e.other] ?? 0 : 0)
      }
      let best = weight(ev)
      for (let q = lo + 1; q < lo + m; q++) {
        const w = weight(ix.notableMembers[q])
        if (w > best) {
          best = w
          ev = ix.notableMembers[q]
        }
      }
      text = describeTradeBurst(h, h.events[ev], m, h.events[ev].type === EventType.TradeOpened)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ev].settlement
    } else if (kind === EntryKind.TradeDanger && m > 1) {
      // routes forsaken (or trodden again) in one decade: name the one between the largest pair of settlements
      const N = ix.count
      const weight = (i: number) => {
        const e = h.events[i]
        const s = Math.min(h.snapshotCount - 1, Math.max(0, Math.round(e.year / h.snapshotInterval)))
        return (h.population[s * N + e.settlement] ?? 0) + (e.other >= 0 ? h.population[s * N + e.other] ?? 0 : 0)
      }
      let best = weight(ev)
      for (let q = lo + 1; q < lo + m; q++) {
        const w = weight(ix.notableMembers[q])
        if (w > best) {
          best = w
          ev = ix.notableMembers[q]
        }
      }
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeTradeDangerGroup(h, h.events[ev], members)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ev].settlement
    } else if (kind === EntryKind.Burst && m > 1) {
      // voyages lost, expeditions, technology advances in one decade: name the largest
      let people = 0
      for (let q = lo; q < lo + m; q++) {
        const e = h.events[ix.notableMembers[q]]
        people += Math.max(0, e.value)
        if (e.value > h.events[ev].value) ev = ix.notableMembers[q]
      }
      if ((h.events[ev].type as number) === PeoplesEvent.TechAdvance) ev = ix.notableMembers[lo + m - 1] // the latest, not the highest field number
      text = describePeoplesBurst(h, h.events[ev], m, people, Array.from({ length: m }, (_, i) => h.events[ix.notableMembers[lo + i]].settlement))
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ev].settlement
    } else if (kind === EntryKind.Landfalls && m > 1) {
      // landfalls on small islands in one century: name the sender (or the first of them)
      let oneSender = true
      for (let q = lo + 1; q < lo + m; q++) if (h.events[ix.notableMembers[q]].other !== h.events[ev].other) oneSender = false
      text = describeLandfallBurst(h, h.events[ev], m, oneSender)
      yearText = `${Math.floor(h.events[ev].year / ISLAND_BUCKET_YEARS) * ISLAND_BUCKET_YEARS}s`
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if ((kind === EntryKind.PolityGains || kind === EntryKind.Raids || kind === EntryKind.Revolts || kind === EntryKind.Bonds || kind === EntryKind.Alliances || kind === EntryKind.Blockades || kind === EntryKind.Forts || kind === EntryKind.Walls) && m > 1) {
      // a polity's minor gains, or raids on towns, in one decade (second version: vassal bonds per overlord, alliances per rival, blockades per blockader; walls: per polity)
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = kind === EntryKind.PolityGains ? describeGains(h, members) : kind === EntryKind.Raids ? describeRaids(h, members) : kind === EntryKind.Revolts ? describeRevolts(h, members)
        : kind === EntryKind.Bonds ? describeBonds(h, members) : kind === EntryKind.Alliances ? describeAlliances(h, members) : kind === EntryKind.Forts ? describeForts(h, members)
        : kind === EntryKind.Walls ? describeWalls(h, members) : describeBlockades(h, members)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if (kind === EntryKind.BorderDisputes && m > 1) {
      // claims: one pair's border disputes within half a century of the first (dated by the first, the later ones named)
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeDisputes(h, members)
      yearText = String(h.events[ix.notableMembers[lo]].year)
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if (kind === EntryKind.Goods && m > 1) {
      // goods: deposit finds in a decade, towns bypassed or fleets lost on one lane, one owner's posts
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeGoodsGroup(h, members)
      yearText = `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if ((kind === EntryKind.Rulers || kind === EntryKind.Faiths) && m > 1) {
      // rulers, religion: a succession's events, one state's successions, a conversion, a faith reaching peoples, a war with its declaration
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeRulersGroup(h, members, rulersGroupKey(h, ix.notableMembers[lo]))
      for (let q = lo; q < lo + m; q++) if (isRulersOrFaithEvent(h.events[ix.notableMembers[q]].type as number)) { ev = ix.notableMembers[q]; break }
      yearText = String(h.events[ix.notableMembers[lo]].year)
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if (kind === EntryKind.Disease && m > 1) {
      // disease: an epidemic's cities, a war's armies, a decade's quarantined ports or endemic sicknesses
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeDiseaseGroup(h, members)
      const t = h.events[ev].type as number
      // (an epidemic's cities and a war's armies are dated by their first; the others by decade)
      yearText = t === EventType.CityStricken || t === EventType.ArmyStricken ? String(h.events[ev].year) : `${Math.floor(h.events[ev].year / FOUNDING_BUCKET_YEARS) * FOUNDING_BUCKET_YEARS}s`
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if (kind === EntryKind.Tourism && m > 1) {
      // tourism: the comings into and goings out of fashion of a century, the sights of a decade
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeTourismGroup(h, members)
      const bucket = isSightGroup(h.events[ev]) ? FOUNDING_BUCKET_YEARS : FASHION_BUCKET_YEARS
      yearText = `${Math.floor(h.events[ev].year / bucket) * bucket}s`
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if (kind === EntryKind.Ideas && m > 1) {
      // ideas: an idea spreading in a half-century, a network's first arrivals, an idea's refusals (dated by the first)
      const members = []
      for (let q = lo; q < lo + m; q++) members.push(h.events[ix.notableMembers[q]])
      text = describeIdeasGroup(h, members)
      yearText = String(h.events[ix.notableMembers[lo]].year)
      r.target = h.events[ix.notableMembers[lo + m - 1]].settlement
    } else if ((h.events[ev].type as number) >= PeoplesEvent.VoyageLost && (h.events[ev].type as number) < 20) {
      const e = h.events[ev]
      text = (e.type as number) === PeoplesEvent.Landfall
        ? describeLandfall(h, e, callbacks.landName?.(e.settlement, e.year) ?? null)
        : describePeoplesEvent(h, e, callbacks.southern?.(e.settlement) ?? false) ?? describeEvent(h, e)
      yearText = String(e.year)
      r.target = e.settlement
    } else {
      text = describeEvent(h, h.events[ev])
      yearText = String(h.events[ev].year)
      r.target = h.events[ev].settlement
    }
    r.li.hidden = false
    const ek = eventKind(h.events[ev])
    r.li.className = ek === 'town' || ek === 'city' || ek === 'contact' || ek === 'landfall' || ek === 'discovery' ? `ev-${ek} notable` : `ev-${ek}`
    // polities: states founded and fallen, wars and peace, capitals taken, cities sacked, secessions
    if (kind === EntryKind.Single && isPolityHeadline(h, h.events[ev])) r.li.className = `ev-${ek} notable headline`
    // claims: a pair's border disputes, when war between the two follows one of them
    else if (kind === EntryKind.BorderDisputes && [...ix.notableMembers.subarray(lo, lo + m)].some((i) => isDisputeHeadline(h, h.events[i]))) r.li.className = `ev-${ek} notable headline`
    // renaming: a capital or a city renamed
    else if (kind === EntryKind.Single && isRenamingHeadline(h, h.events[ev])) r.li.className = `ev-${ek} notable headline`
    // landmarks: a castle, palace or great temple finished, or a great work finished in a city or a capital
    else if (kind === EntryKind.Single && isLandmarkHeadline(h, h.events[ev])) r.li.className = `ev-${ek} notable headline`
    // families: a house founded on a venture, married into a ruling house, or bankrupt
    else if (kind === EntryKind.Single && isFamilyHeadline(h, h.events[ev])) r.li.className = `ev-${ek} notable`
    // goods: lanes opened, first posts, secrets leaking, bypassed marts, rushes (and a group of bypassed towns)
    else if ((kind === EntryKind.Single || kind === EntryKind.Goods) && isGoodsHeadline(h, h.events[ev])) r.li.className = `ev-${ek} notable`
    // rulers, religion: contested and dynastic successions, unions, wars of succession, faiths founded, schisms, holy wars, holy cities fallen
    else if ((kind === EntryKind.Single || kind === EntryKind.Rulers || kind === EntryKind.Faiths) && isRulersEntryHeadline(h, ix.notableMembers, lo, m)) r.li.className = `ev-${ek} notable headline`
    // disease: great epidemics beginning and passing, big cities struck (and an epidemic's cities together)
    else if ((kind === EntryKind.Single && isDiseaseHeadline(h, h.events[ev])) || (kind === EntryKind.Disease && m > 1 && isDiseaseGroupHeadline(h.events[ev]))) r.li.className = `ev-${ek} notable headline`
    // tourism: a people's first leisure travel, a resort town founded
    else if (kind === EntryKind.Single && isTourismHeadline(h.events[ev])) r.li.className = `ev-${ek} notable`
    // ideas: an idea first conceived anywhere, an idea's first arrival in a world cut off from it (a network's together); independent origins and losses notable
    else if ((kind === EntryKind.Single && isIdeasHeadline(h, h.events[ev])) || (kind === EntryKind.Ideas && m > 1 && isIdeasGroupHeadline(h, [...ix.notableMembers.subarray(lo, lo + m)].map((i) => h.events[i])))) r.li.className = `ev-${ek} notable headline`
    else if (kind === EntryKind.Single && isIdeasNotable(h.events[ev])) r.li.className = `ev-${ek} notable`
    // orders: a nudge fulfilled is a headline, the others notable
    else if (kind === EntryKind.Single && isOrderEvent(h.events[ev].type as number)) r.li.className = `ev-${ek} notable${isOrderHeadline(h.events[ev]) ? ' headline' : ''}`
    // battles: a great battle, a ruler in the field, a commander's renown (headlines); every battle notable
    else if (kind === EntryKind.Single && isBattleEvent(h.events[ev].type as number)) r.li.className = `ev-${ek} notable${isBattleHeadline(h, h.events[ev]) ? ' headline' : ''}`
    // the first hearths the player planted (year 0)
    else if (kind === EntryKind.Single && isCradleEvent(h.events[ev].type as number)) r.li.className = `ev-${ek} notable`
    r.year.textContent = yearText
    r.text.textContent = text
    r.li.title = `${kind !== EntryKind.Single && kind !== EntryKind.FamineBurst && m > 1 ? `The ${yearText}` : `Year ${yearText}`}: ${text}`
  }

  /** Entry lists per filter category; the filter shows only when there are political events. */
  function buildCategories(ix: HistoryIndex | null) {
    catEntries = []
    catYears = []
    let politics = 0
    if (ix) {
      const E = ix.notableKind.length
      const cat = new Uint8Array(E)
      const counts = new Uint32Array(CHRONICLE_FILTERS.length)
      for (let k = 0; k < E; k++) {
        const kind = ix.notableKind[k]
        const m0 = ix.notableMembers[ix.notableOffsets[k]]
        cat[k] = entryCategory(ix.history, kind, m0 >= 0 ? ix.history.events[m0] : null)
        counts[cat[k]]++
      }
      politics = counts[1]
      // rulers, religion: their filters only with entries of their kind (a remembered one left empty falls back to All)
      filterOption.forEach((o, i) => (o.hidden = isOptionalFilter(i) && counts[i] === 0))
      if (filterOption[filter]?.hidden) filterSelect.value = String((filter = 0))
      // All: the chiefdoms' routine successions are left to the Rulers filter (one line a quarter-century of minor realms' chiefs)
      const inAll = new Uint8Array(E)
      const rulers = CHRONICLE_FILTERS.indexOf('Rulers')
      for (let k = 0; k < E; k++) {
        const m0 = ix.notableMembers[ix.notableOffsets[k]]
        // (and a farming technique's ideas, which the species lines say there: under the Ideas filter only)
        inAll[k] = m0 >= 0 && ((cat[k] === rulers && rulersHiddenInAll(ix.history, m0)) || ideasHiddenInChronicle(ix.history, ix.history.events[m0])) ? 0 : 1
        counts[0] += inAll[k]
      }
      for (let c = 0; c < CHRONICLE_FILTERS.length; c++) {
        const list = new Int32Array(counts[c])
        let j = 0
        for (let k = 0; k < E; k++) if (c === 0 ? inAll[k] === 1 : cat[k] === c) list[j++] = k
        catEntries.push(list)
        catYears.push(Float64Array.from(list, (k) => ix.notableYear[k]))
      }
    }
    filterRow.classList.toggle('hidden', politics === 0)
  }

  /** A row never attached, for describe(). */
  const scratchRow: Row = { li: document.createElement('li'), year: document.createElement('span'), text: document.createElement('span'), entry: -1, shown: 0, target: -1 }
  const api: Chronicle = {
    describe(entry: number, year: number) {
      const ix = index
      if (!ix || entry < 0 || entry >= ix.notableKind.length) return null
      const lo = ix.notableOffsets[entry], hi = ix.notableOffsets[entry + 1]
      const m = Math.max(1, countUpTo(ix.notableMemberYear, year, lo, hi))
      withEventNames(ix.notableMemberYear[lo + m - 1], () => render(ix, scratchRow, entry, m))
      return { year: scratchRow.year.textContent ?? '', text: scratchRow.text.textContent ?? '', target: scratchRow.target }
    },
    setScope(entries, label, reset = true) {
      scope = entries
      scoped.clear()
      scopeRow.classList.toggle('hidden', !entries)
      scopeText.textContent = `Only ${label}`
      if (entries && reset) scopeBox.checked = true
      for (const r of rows) r.entry = -1
      shownMembers = -1
      api.update(lastYear)
    },
    setIndex(ix: HistoryIndex | null, keep = false) {
      index = ix
      scoped.clear()
      shownMembers = -1
      if (keep && ix) {
        // re-render each row in place on the next update (same entry ids, possibly new text)
        for (const r of rows) r.shown = -1
        buildCategories(ix)
        return
      }
      for (const r of rows) {
        r.entry = -1
        r.target = -1
        r.li.hidden = true
      }
      root.classList.toggle('hidden', ix === null)
      count.textContent = ''
      buildCategories(ix)
    },
    update(year: number) {
      lastYear = year
      if (!index) return
      // every new entry or new member of an aggregated entry reveals one more member year
      const members = countUpTo(index.memberYearsSorted, year)
      if (members === shownMembers) return
      if (held() && shownMembers >= 0 && !collapsed) return // n4b: held still under the pointer (release() catches up)
      shownMembers = members
      // (without the filter row, every entry: there is no Rulers filter to find the chiefdoms under)
      const f = filterRow.classList.contains('hidden') ? -1 : filter
      const sl = scopedList(f) // lane N4d
      const n = sl ? countUpTo(sl.years, year) : f >= 0 ? countUpTo(catYears[f], year) : countUpTo(index.notableYear, year)
      count.textContent = n > 0 ? String(n) : ''
      empty.hidden = n > 0 || collapsed
      if (collapsed) return
      for (let k = 0; k < ROWS; k++) {
        const r = rows[k]
        const entry = n - 1 - k < 0 ? -1 : sl ? sl.entries[n - 1 - k] : f >= 0 ? catEntries[f][n - 1 - k] : n - 1 - k
        if (entry < 0) {
          if (r.entry !== -1) {
            r.entry = -1
            r.target = -1
            r.li.hidden = true
          }
          continue
        }
        const lo = index.notableOffsets[entry]
        const m = countUpTo(index.notableMemberYear, year, lo, index.notableOffsets[entry + 1])
        if (entry === r.entry && m === r.shown) continue
        r.entry = entry
        r.shown = m
        // (renaming: towns named as during the year of the entry's latest member shown, so the text is a function of the entry)
        const ix = index
        withEventNames(ix.notableMemberYear[lo + m - 1], () => render(ix, r, entry, m))
        if (callbacks.onReplay) { const rp = r.li.querySelector('.ev-replay') as HTMLButtonElement | null; if (rp) rp.hidden = battleOf(r) < 0 } // battles:
      }
    },
  }
  api.setIndex(null)
  if (new URLSearchParams(location.search).get('perf') === '1') {
    // measurement (perf=1): every entry of filter f up to `year` as the chronicle would word it, oldest first, and the counts per filter
    const scratch: Row = { li: document.createElement('li'), year: document.createElement('span'), text: document.createElement('span'), entry: -1, shown: 0, target: -1 }
    ;(window as unknown as { __worldseedChronicle: unknown }).__worldseedChronicle = {
      filters: () => CHRONICLE_FILTERS.map((name, i) => ({ name, hidden: filterOption[i]?.hidden ?? false, count: index && catYears[i] ? countUpTo(catYears[i], lastYear) : 0 })),
      /** f: a filter's index, or -1 for every entry. */
      dump: (f: number, year = lastYear) => {
        const ix = index
        if (!ix) return []
        const n = f >= 0 ? countUpTo(catYears[f], year) : countUpTo(ix.notableYear, year)
        const out: string[] = []
        for (let j = 0; j < n; j++) {
          const entry = f >= 0 ? catEntries[f][j] : j
          const lo = ix.notableOffsets[entry]
          const m = countUpTo(ix.notableMemberYear, year, lo, ix.notableOffsets[entry + 1])
          withEventNames(ix.notableMemberYear[lo + m - 1], () => render(ix, scratch, entry, m))
          out.push(`${scratch.year.textContent}\t${scratch.text.textContent}\t[${scratch.li.className}]`)
        }
        return out
      },
    }
  }
  return api
}
