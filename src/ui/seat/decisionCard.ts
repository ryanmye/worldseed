// seat: the decision screen (seat-mode §6.3). A dimmed backdrop over the globe; a title banner with the situation and its
// header illustration (procedural, art/scenes.ts); 2-4 portrait option cards in a row (on a phone, lane W7: full-width rows, one under
// the other, the whole screen scrolling and the court's button pinned at its foot); below them "Let the court decide" (the court's own course: Esc) and a small
// "Show me" that lifts the screen to look at the place, with a pill to come back. Each card is one labelled button: a
// corner badge (what it costs or risks), the option's name, a framed illustration (its glyph over a small landscape in the
// card's tint), a type tag and a line of consequence. Keys 1-4 pick the cards in order. The art is decorative (aria-hidden).
// Reduced motion: no lift or scroll animation (seat.css). Plain messages (reaching the reign, the seat lost) are a small
// panel without the backdrop, so the timeline can be watched.
import type { History } from '../../contract.ts'
import { isCompact } from '../compact.ts'
import { decisionCardModel, type CardModel } from './cardModel.ts'
import { glyphInner, optionGlyph } from './art/glyphs.ts'
import { decisionScene, optionArt } from './art/scenes.ts'
import { wordsOf } from './throne/brief.ts'
import type { Brief, Cut } from './throne/brief.ts' // lane Z2
import { sinceOf, type SinceItem, type Watched } from './throne/since.ts' // merge r6d
import { portrait } from './throne/heraldry.ts' // lane sn0
import { networkPanel } from './network/panel.ts' // lane sn0
import { goalShortly, movedShortly, oddsShortly, smallMove } from './throne/short.ts' // lane v8c
import { STILL_IS, UNSHAKEN_IS } from './throne/hudModel.ts' // lane hud9
import './seat.css'

export interface DecisionCard {
  /** Show decision d of h (`n` of `total` this year); `pick(option)` once chosen; `showMe()` for the place. */
  /** `past` (lane W6): a replayed link's first card: a "Past reigns" button beside Show me, for the summaries not told on the way. */
  show(h: History, d: number, n: number, total: number, pick: (option: number) => void, showMe: (() => void) | null, past?: (() => void) | null, watched?: Watched | null): void
  /** `watched` (merge r6d): the scene the player has just watched to its result: the card does not tell it again. */
  /** A plain message (the seat lost, waiting) with buttons; null buttons: a status line only. */
  /** `callbacks`: decisions whose outcomes the message tells (lane N3: the bots' visible-consequence metric). `extra`: a DOM node shown under the text (the reign summary's share link). */
  message(title: string, text: string, buttons: { label: string; run: () => void }[] | null, callbacks?: number[], extra?: HTMLElement): void
  hide(): void
  readonly open: boolean
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
/** An option's line of consequence; lane Y3: what it can win and what it costs, one under the other (throne/bargain.ts). */
/** lane Z2: a text at its short length, and whole once Details is open. */
const cutText = (c: Cut | undefined, t: string): (HTMLElement | Text)[] => (c && c.more ? [el('span', 'seat-short', c.now), el('span', 'seat-detail', c.all)] : [document.createTextNode(t)])
function bargainNote(m: CardModel['options'][number], b: Brief['options'][number] | undefined): HTMLElement {
  // lane Z2: the first sentences at once, the rest under Details (throne/brief.ts)
  if (!m.stakes.win) { const n = el('span', 'seat-opt-note'); n.append(...cutText(b?.note, m.note)); return n }
  const box = el('span', 'seat-opt-note')
  for (const [side, head, text] of [['win', 'Gain', m.stakes.win], ['price', 'Price', m.stakes.price]] as const) {
    const c = b?.[side], e = el('span', `seat-opt-${side}${c && c.now === '' && c.more ? ' seat-detail' : ''}`) // (lane v8c: a price that the badge has said)
    e.append(el('strong', '', `${head}. `), ...cutText(b?.[side], text))
    box.append(e)
  }
  return box
}
/** An element holding trusted, generated SVG markup (our own art strings, no user text). */
function svgHost(cls: string, svg: string): HTMLElement {
  const e = el('span', cls)
  e.setAttribute('aria-hidden', 'true')
  e.innerHTML = svg
  return e
}

/**
 * The Authority meter: how far the seat's realm still waits on the ruler (1 - deference / SEAT.deferFull), and what leaving this
 * matter would cost (less for a divisive one). Hover or tap for the explanation. (Values: cardModel.ts authorityOf.)
 */
function authorityMeter(a: CardModel['authority']): HTMLElement {
  const auth = a.value, cost = a.cost, why = a.why
  const box = el('div', 'seat-authority')
  box.title = why
  box.tabIndex = 0
  box.setAttribute('role', 'meter')
  box.setAttribute('aria-valuemin', '0'); box.setAttribute('aria-valuemax', '100'); box.setAttribute('aria-valuenow', String(Math.round(auth * 100)))
  box.setAttribute('aria-label', `Authority ${Math.round(auth * 100)} of 100. ${why}`)
  const bar = el('span', 'seat-authority-bar')
  const fill = el('span', 'seat-authority-fill')
  fill.style.width = `${(auth * 100).toFixed(0)}%`
  const after = el('span', 'seat-authority-cost')
  after.style.left = `${(Math.max(0, auth - cost) * 100).toFixed(0)}%`
  after.style.width = `${(Math.min(auth, cost) * 100).toFixed(0)}%`
  bar.append(fill, after)
  // (lane N3: the number shown, and the cost said as it is: now, before it recovers with the decisions you take)
  box.append(el('span', 'seat-authority-label', `Authority ${Math.round(auth * 100)}`), bar, el('span', 'seat-authority-note', a.moved ? a.moved : a.cost <= 0 ? 'leaving it costs nothing' : `leaving it: −${Math.round(Math.min(auth, cost) * 100)} now`)) // (lane Z2: what moved it, where something did)
  if (!a.moved) box.querySelector('.seat-authority-note')!.classList.add('seat-detail') // (lane v8c: the court's button says it)
  box.addEventListener('click', () => box.classList.toggle('open'))
  box.append(el('span', 'seat-authority-why', why))
  return box
}

/** lane Z2: the chest beside it (link version 7): what the crown can buy with, as Authority is what it can command with. */
function chestMeter(c: NonNullable<CardModel['chest']>): HTMLElement {
  const box = el('div', 'seat-authority seat-chest')
  box.title = c.why
  box.tabIndex = 0
  box.setAttribute('role', 'meter')
  box.setAttribute('aria-valuemin', '0'); box.setAttribute('aria-valuemax', '100'); box.setAttribute('aria-valuenow', String(Math.round(c.share * 100)))
  box.setAttribute('aria-label', `Chest ${c.text}. ${c.why}`)
  const bar = el('span', 'seat-authority-bar'), fill = el('span', 'seat-authority-fill')
  fill.style.width = `${Math.round(c.share * 100)}%`
  bar.append(fill)
  box.append(el('span', 'seat-authority-label', `Chest ${c.text}`), bar, ...(movedShortly(c.moved) ? [el('span', 'seat-authority-note seat-short', movedShortly(c.moved))] : []), ...(c.moved ? [el('span', 'seat-authority-note seat-detail', c.moved)] : []), el('span', 'seat-authority-why', c.why))
  box.addEventListener('click', () => box.classList.toggle('open'))
  return box
}
function situationText(m: CardModel): HTMLElement {
  const p = el('p', 'seat-situation-text')
  p.append(...cutText(m.brief?.situation, m.situation))
  return p
}
/** Details open: kept from card to card while the page lives (a player who wants the long card wants it every time). */
let longCard = false

/** lane W7: on a phone, taps this soon (ms) after the decision screen comes up are not choices. */
const TAP_GUARD_MS = 450

export function createDecisionCard(parent: HTMLElement): DecisionCard {
  // the decision screen
  const screen = el('div', 'seat-screen hidden')
  screen.setAttribute('role', 'dialog')
  screen.setAttribute('aria-modal', 'true')
  screen.tabIndex = -1
  const peekPill = el('button', 'seat-peek-back hidden', 'Back to the decision')
  peekPill.type = 'button'
  // the message panel
  const msg = el('div', 'seat-msg hidden')
  msg.setAttribute('role', 'status')
  msg.setAttribute('aria-live', 'polite')
  parent.append(screen, peekPill, msg)
  let keys: ((e: KeyboardEvent) => void) | null = null
  const clearKeys = () => { if (keys) window.removeEventListener('keydown', keys, true); keys = null }
  const setPeek = (on: boolean) => { screen.classList.toggle('peek', on); peekPill.classList.toggle('hidden', !on) }
  peekPill.addEventListener('click', () => setPeek(false))

  const api: DecisionCard = {
    get open() { return !screen.classList.contains('hidden') || !msg.classList.contains('hidden') },
    show(h, d, n, total, pick, showMe, past, watched) {
      clearKeys()
      msg.classList.add('hidden')
      setPeek(false)
      screen.replaceChildren()
      screen.classList.remove('hidden')
      const compact = isCompact()
      screen.classList.toggle('seat-compact', compact)
      screen.classList.toggle('seat-net', h.seat!.network !== undefined) // lane sn0
      const D = h.seat!.decisions
      const model = decisionCardModel(h, d, n, total) // (the screen's content: cardModel.ts, the bots read the same)
      const title = model.title
      screen.setAttribute('aria-label', title)
      // banner and situation
      const banner = el('div', 'seat-banner')
      banner.append(el('h2', 'seat-banner-title', title), el('div', 'seat-banner-sub', model.sub))
      // lane Y2: the reign's ambition, its count always in sight
      if (model.goal) {
        const g = el('div', 'seat-goal')
        const bar = el('span', 'seat-goal-bar'), fill = el('span', 'seat-goal-fill')
        fill.style.width = `${Math.round(model.goal.share * 100)}%`
        bar.append(fill)
        // (merge v6: on a phone the count stands on the year's own line, and the ambition's name on the row above More: two more rows of banner pushed the first option out of sight)
        g.title = model.goal.name
        g.append(el('span', 'seat-goal-name', compact ? 'Ambition' : model.goal.name), bar, el('strong', 'seat-goal-count', model.goal.short), ...(model.goal.moved !== 0 ? [el('span', `seat-goal-moved trend-${model.goal.moved > 0 ? 1 : -1}`, `${model.goal.moved > 0 ? '▲ +' : '▼ −'}${Math.abs(model.goal.moved)}`)] : []))
        if (compact) banner.lastElementChild!.append(g)
        else banner.append(g)
      }
      const sit = el('div', `seat-situation${wordsOf(model.brief?.situation.now ?? model.situation) > 60 && !model.face ? ' seat-situation-long' : ''}`) // (lane v8c: a long story has no picture on a phone: its answers come up by two lines)
      sit.append(model.face ? svgHost('seat-scene-frame net-face', portrait(h.seat!.seat.id, model.face.key, model.face.female, model.face.age, model.face.crowned, 'var(--seat-line)', 84)) : svgHost('seat-scene-frame', decisionScene(D.kind[d], d)), situationText(model))
      // cards
      let court = -1
      let done = false
      // lane W7 (phone): the screen comes up by itself while the globe or the timeline is being touched: a tap that lands on it
      // in its first moments was meant for what was there before, and chooses nothing
      const shownAt = performance.now()
      const choose = (i: number, tap = false) => { if (done || (tap && compact && performance.now() - shownAt < TAP_GUARD_MS)) return; done = true; clearKeys(); pick(i) }
      const row = el('div', 'seat-cards')
      const order: number[] = []
      court = model.defer.option
      for (const m of model.options) {
        const i = m.option
        order.push(i)
        const b = el('button', `seat-opt seat-tint-${m.tint}`)
        b.type = 'button'
        b.setAttribute('aria-label', m.aria)
        b.dataset.key = String(m.key) // (the glyph's key and the option sent: read by the UI bots, scripts/bots-ui.mjs)
        b.dataset.option = String(i)
        if (m.court) b.dataset.court = '1'
        const badge = el('span', 'seat-opt-badge')
        badge.append(svgHost('seat-opt-badge-glyph', optionGlyph(m.key, 14)), el('span', '', m.badge))
        const head = el('span', 'seat-opt-head')
        head.append(el('span', 'seat-opt-num', String(order.length)), el('span', 'seat-opt-label', m.label))
        const risk = el('span', `seat-opt-risk risk-${m.stakes.risk}`, `Risk: ${m.stakes.risk}`)
        b.append(badge, head, m.face ? svgHost('seat-opt-frame net-face', portrait(h.seat!.seat.id, m.face.key, m.face.female, m.face.age, false, 'var(--seat-line)', compact ? 42 : 96)) : svgHost('seat-opt-frame', optionArt(glyphInner(m.key), d * 8 + i)), el('span', 'seat-opt-tag', m.tag), bargainNote(m, model.brief?.options[order.length - 1]), ...(m.goal ? [el('span', `seat-opt-goal${m.quiet?.goal ? ' seat-detail' : ''}`, goalShortly(m.goal))] : []), risk, ...(m.stakes.odds ? [el('span', `seat-opt-odds${m.quiet?.odds ? ' seat-detail' : ''}`, compact ? oddsShortly(m.stakes.odds) : m.stakes.odds)] : []))
        b.addEventListener('click', () => choose(i, true))
        row.append(b)
      }
      // lane sn0: what the purse cannot pay for now, or a door that is shut: shown greyed, with its price, and not a button
      for (const m of model.short ?? []) {
        const b = el('div', `seat-opt seat-opt-short seat-tint-${m.tint}`)
        b.setAttribute('role', 'note')
        b.setAttribute('aria-label', `Not now: ${m.label}. ${m.why}. ${m.note}`)
        const badge = el('span', 'seat-opt-badge')
        badge.append(svgHost('seat-opt-badge-glyph', optionGlyph(m.key, 14)), el('span', '', m.badge))
        const head = el('span', 'seat-opt-head')
        head.append(el('span', 'seat-opt-label', m.label))
        b.append(badge, head, svgHost('seat-opt-frame', optionArt(glyphInner(m.key), d * 8 + 6)), el('span', 'seat-opt-tag', m.tag), el('span', 'seat-opt-note seat-short', `${m.why}.`), el('span', 'seat-opt-note seat-detail', `${m.why}. ${m.note}`)) // (lane v8c: its price is on the badge, what there is to pay with stands above)
        row.append(b)
      }
      // lane N3: since the last card: the realm's news (who died, who reigns) and what came of earlier choices
      const since = el('div', 'seat-since')
      // merge r6d: the most important first and only so much of it, the rest under More (throne/since.ts)
      const told = sinceOf(model, watched ?? null)
      const draw = (x: SinceItem): HTMLElement => {
        if (x.kind !== 'war') return el('p', x.kind === 'callback' ? 'seat-callback' : 'seat-news', x.text)
        const b = el('div', `seat-war-end war-${x.result}`)
        b.append(el('strong', 'seat-war-end-title', x.title), ...(x.text ? [el('p', 'seat-war-end-text', x.text)] : []))
        return b
      }
      since.append(...told.now.map(draw))
      const rest = el('div', 'seat-since-rest')
      rest.hidden = true
      rest.append(...told.more.map(draw))
      if (model.rival) rest.append(el('p', 'seat-rival', model.rival)) // lane Y2
      if (model.goal && model.rivalShort) rest.append(el('p', 'seat-ambition', model.ambitionShort)) // (its name, where the row has the rival's)
      if (model.ambitionMore) rest.append(el('p', 'seat-ambition', model.ambitionMore))
      if (model.hud) {
        const o = el('p', 'seat-odds')
        o.append(el('span', 'seat-odds-label', '50 years: '), el('strong', '', model.hud.oddsText), el('span', '', ' unshaken'), el('span', `seat-odds-change trend-${model.hud.oddsTrend}${smallMove(model.hud) ? ' seat-detail' : ''}`, model.hud.oddsChange ? ` ${model.hud.oddsChange}` : ''), ...(model.hud.oddsChange && model.hud.oddsNote ? [el('span', `seat-odds-note${model.hud.oddsTrend > 0 && !model.hud.oddsNote.includes('in spite of') ? ' seat-detail' : ''}`, `: ${model.hud.oddsNote}`)] : []))
        o.title = 'If things stay as they are: the chance of 50 years with no overthrow, contested succession, default, lost town or lost war (the throne panel has the hazards).'
        // lane hud9: the second figure in the same line, and what the two mean under Details
        if (model.hud.stillText) o.append(el('span', '', model.hud.oddsChange && model.hud.oddsNote ? '; ' : ', '), el('strong', '', model.hud.stillText), el('span', '', ' still standing'))
        since.append(o)
        since.append(el('p', 'seat-odds-is seat-detail', model.hud.stillText ? `${UNSHAKEN_IS} ${STILL_IS}` : UNSHAKEN_IS))
      }
      // (merge v6: the ambition's count stands under the title (lane Y2): the row then says who the rival is and what they want)
      const lead = model.goal ? (model.rivalShort ? el('span', 'seat-rival', model.rivalShort) : compact ? el('span', 'seat-ambition', `Your ambition: ${model.goal.name}`) : null) : model.ambitionShort ? el('span', 'seat-ambition', model.ambitionShort) : null
      // one row: the ambition as it stands, and More, which opens what it asks and the lines held back
      if (rest.childElementCount) {
        const more = el('button', 'seat-since-more')
        more.type = 'button'
        const word = el('span', 'seat-since-word'), n = told.more.length
        const set = (open: boolean) => { rest.hidden = !open; more.setAttribute('aria-expanded', String(open)); word.textContent = open ? 'Less ▴' : n ? `More (${n}) ▾` : 'More ▾' }
        set(false)
        more.append(lead ?? el('span', ''), word)
        more.addEventListener('click', () => set(rest.hidden !== false))
        since.append(more, rest)
      } else if (lead) { lead.classList.add('seat-detail'); since.append(lead) } // (lane v8c: the ambition’s name alone: its count is under the title)
      // lane Z1: how the war stands, in a glance
      if (model.war) {
        const w = el('div', 'seat-war')
        w.setAttribute('role', 'table'); w.setAttribute('aria-label', model.war.title)
        const line = (cls: string, xs: string[]) => { const r = el('div', `seat-war-row${cls}`); r.setAttribute('role', 'row'); xs.forEach((x, i) => { const c = el('span', i === 0 ? 'seat-war-label' : 'seat-war-cell', x); c.setAttribute('role', 'cell'); r.append(c) }); return r }
        w.append(line(' seat-war-head', [model.war.title, model.war.us, model.war.them]), ...model.war.rows.map((x) => line(x.quiet || (x.label === 'Owe' && model.chest?.text.includes('owes')) ? ' seat-detail' : '', [x.label, x.us, x.them])))
        sit.append(w)
      }
      const meters = (m: CardModel): HTMLElement => { if (!m.chest) return authorityMeter(m.authority); const w = el('div', 'seat-meters'); w.append(chestMeter(m.chest), authorityMeter(m.authority)); return w }
      const details = (): HTMLElement => {
        const b = el('button', 'seat-details')
        b.type = 'button'
        const set = () => { screen.classList.toggle('seat-long', longCard); b.setAttribute('aria-expanded', String(longCard)); b.textContent = longCard ? 'Less ▴' : 'Details ▾' }
        set()
        b.addEventListener('click', () => { longCard = !longCard; set() })
        return b
      }
      const panel = model.network ? networkPanel(model.network) : meters(model), held = [sit, since, panel, row].some((x) => x.querySelector('.seat-detail') !== null) // (lane v8c: Details wherever something waits under it)
      screen.append(banner, sit, ...(since.childElementCount ? [since] : []), panel, ...(held ? [details()] : []), row)
      // the court's own course, Show me
      const actions = el('div', 'seat-actions')
      {
        // the matter left to the body that decides without the player: a cautious court's pick, at a cost in authority
        const { words, pickLabel: pickWords, hint } = model.defer
        const skip = el('button', 'seat-skip')
        skip.type = 'button'
        skip.append(el('span', 'seat-skip-label', words), el('span', 'seat-skip-note', model.defer.note))
        skip.title = `${words}: ${pickWords}. ${hint} (Esc)`
        skip.setAttribute('aria-label', `${words}. They would choose ${pickWords}. ${hint} (Escape)`)
        skip.addEventListener('click', () => choose(court, true))
        actions.append(skip)
      }
      if (showMe) {
        const m = el('button', 'seat-showme', 'Show me')
        m.type = 'button'
        m.addEventListener('click', () => { setPeek(true); showMe() })
        actions.append(m)
      }
      if (past) {
        const m = el('button', 'seat-showme', 'Past reigns')
        m.type = 'button'
        m.title = 'The reigns that ended before this decision (kept in Your throne). The decision waits.'
        m.addEventListener('click', () => { setPeek(true); past() })
        actions.append(m)
      }
      screen.append(actions)
      keys = (e: KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
        if (screen.classList.contains('peek')) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setPeek(false) } return }
        // (lane N3: the card's keys are its own while it is shown: 1-4 no longer also set the playback speed; capture phase)
        if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault(); e.stopImmediatePropagation()
          const k = Number(e.key)
          if (k >= 1 && k <= order.length) choose(order[k - 1])
        } else if (e.key === 'Escape' && court >= 0) { e.preventDefault(); e.stopImmediatePropagation(); choose(court) }
      }
      window.addEventListener('keydown', keys, true)
      // (phone: the screen itself takes the focus: a ring on the first option read as one already chosen)
      screen.scrollTop = 0
      ;(compact ? screen : (row.firstElementChild as HTMLElement | null))?.focus({ preventScroll: true })
    },
    message(title, text, buttons, _callbacks, extra) {
      clearKeys()
      screen.classList.add('hidden')
      setPeek(false)
      msg.replaceChildren()
      msg.classList.remove('hidden')
      msg.classList.toggle('seat-compact', isCompact())
      msg.classList.toggle('seat-status', !buttons) // (phone: a line above the timeline, not a sheet over it)
      msg.append(el('div', 'seat-msg-title', title), ...(text ? [el('p', 'seat-msg-text', text)] : []))
      msg.scrollTop = 0
      if (extra) msg.append(extra)
      if (buttons) {
        const opts = el('div', 'seat-msg-buttons')
        for (const x of buttons) {
          const b = el('button', 'seat-skip', x.label)
          b.type = 'button'
          b.addEventListener('click', x.run)
          opts.append(b)
        }
        msg.append(opts)
      }
    },
    hide() { clearKeys(); screen.classList.add('hidden'); msg.classList.add('hidden'); setPeek(false) },
  }
  return api
}
