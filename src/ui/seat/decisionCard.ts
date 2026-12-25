// seat: the decision card beside the map (seat-mode §6.3; lane split). The globe stays: on a desktop, and on a phone on its side, the card is a
// panel at the right, on a phone a sheet under the map (three heights: its handle, or a tap on the map). Top to bottom: the title, the situation, what
// happened since, the crown's means, then the options one under the other, each one labelled button, and at the foot the court's own course.
// cardMap.ts flies to what the card is about and draws what an option means while it is pointed at, focused, or opened by a tap.
// With a mouse one click decides. By touch the first tap opens an option (and shows it on the map) and its Choose decides, so nobody decides by
// accident. Keys: 1-4 decide, the arrows go from option to option, Enter decides, Esc leaves it to the court. Plain messages (reaching the reign, the
// seat lost) are a small panel of their own, so the timeline can be watched.
import type { History } from '../../contract.ts'
import { isCompact, isCompactLandscape } from '../compact.ts'
import type { ViewportInset } from '../overlay.ts'
import type { CardMap } from './cardMap.ts'
import { decisionCardModel, type CardModel } from './cardModel.ts'
import type { Brief, Cut } from './throne/brief.ts' // lane Z2
import { sinceOf, type SinceItem, type Watched } from './throne/since.ts' // merge r6d
import { portrait } from './throne/heraldry.ts' // lane sn0
import { networkPanel } from './network/panel.ts' // lane sn0
import { goalShortly, movedShortly, oddsShortly, smallMove } from './throne/short.ts' // lane v8c
import { STILL_IS, UNSHAKEN_IS } from './throne/hudModel.ts' // lane hud9
import './seat.css'

export interface DecisionCard {
  /** Show decision d of h (`n` of `total` this year); `pick(option)` once chosen. */
  /** `past` (lane W6): a replayed link's first card: a "Past reigns" button at the foot, for the summaries not told on the way. */
  show(h: History, d: number, n: number, total: number, pick: (option: number) => void, past?: (() => void) | null, watched?: Watched | null): void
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

/** The phone's sheet: the least of it, half, and nearly all (its height). */
type Sheet = 'low' | 'mid' | 'high'
const sheetHeight = (x: Sheet): number => { const H = window.innerHeight; return Math.round(x === 'low' ? Math.min(236, 0.4 * H) : x === 'high' ? 0.92 * H : Math.max(0.6 * H, Math.min(506, 0.72 * H))) }
/** An option just opened: a second tap this soon (ms) was still the first. */
const OPEN_GUARD_MS = 350

export function createDecisionCard(parent: HTMLElement, map: CardMap | null = null): DecisionCard {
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
  /** The card's map, begun again when the card comes back from a look at the past reigns. */
  let begin: (() => void) | null = null
  /** The words are drawn first, then the map sets out: its first frames cost more than the card. */
  let turn = 0
  const stand = (on: boolean) => {
    document.documentElement.classList.toggle('card-on', on)
    const mine = ++turn
    if (on) requestAnimationFrame(() => window.setTimeout(() => { if (mine === turn) begin?.() }, 0))
    else map?.hide()
  }
  const setPeek = (on: boolean) => { screen.classList.toggle('peek', on); peekPill.classList.toggle('hidden', !on) }
  peekPill.addEventListener('click', () => { setPeek(false); stand(true) })

  // ---------- the panel, or the sheet ----------
  let panel = el('div', 'seat-panel'), sheet: Sheet = 'mid', grip: HTMLButtonElement | null = null
  const beside = () => !isCompact() || isCompactLandscape()
  const free = (): ViewportInset => (beside() ? { left: 0, right: panel.offsetWidth, top: 0, bottom: 0 } : { left: 0, right: 0, top: 56, bottom: sheetHeight(sheet === 'low' ? 'low' : 'mid') }) // (56: the buttons over the map)
  function layout() {
    screen.classList.toggle('seat-compact', isCompact())
    screen.classList.toggle('seat-side', beside())
    panel.style.height = beside() ? '' : `${sheetHeight(sheet)}px`
    if (grip) { grip.setAttribute('aria-expanded', String(sheet === 'high')); grip.setAttribute('aria-label', sheet === 'high' ? 'Show more of the map' : 'Show more of the card') }
  }
  function setSheet(x: Sheet) {
    const was = sheet
    sheet = x
    layout()
    if (was !== x && !beside()) map?.setFree(free())
  }
  window.addEventListener('resize', () => { if (screen.classList.contains('hidden') || screen.classList.contains('peek')) return; layout(); map?.setFree(free(), true) })
  if (map) map.onTap = () => { if (!beside()) setSheet(sheet === 'low' ? 'mid' : 'low') }
  /** The handle and the title pull the sheet; a tap on the handle goes on to the next height. */
  function pull(on: HTMLElement) {
    let y0 = 0, h0 = 0, t0 = 0, moved = false, id = -1
    on.addEventListener('pointerdown', (e) => { if (beside() || (e.target as HTMLElement).closest('button:not(.seat-grip)')) return; id = e.pointerId; y0 = e.clientY; h0 = panel.offsetHeight; t0 = performance.now(); moved = false })
    on.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return
      if (!moved && Math.abs(e.clientY - y0) < 6) return
      if (!moved) { moved = true; on.setPointerCapture(id); panel.classList.add('pulled') }
      panel.style.height = `${Math.max(sheetHeight('low') - 40, Math.min(sheetHeight('high'), h0 + y0 - e.clientY))}px`
    })
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = -1
      if (!moved) return
      panel.classList.remove('pulled')
      const up = y0 - e.clientY, fast = Math.abs(up) / Math.max(1, performance.now() - t0) > 0.5, all: Sheet[] = ['low', 'mid', 'high'], now = h0 + up
      const next = fast ? all[Math.max(0, Math.min(2, all.indexOf(sheet) + (up > 0 ? 1 : -1)))] : all.reduce((a, b) => (Math.abs(sheetHeight(b) - now) < Math.abs(sheetHeight(a) - now) ? b : a))
      setSheet(next)
    }
    on.addEventListener('pointerup', end)
    on.addEventListener('pointercancel', end)
    on.addEventListener('click', (e) => { if (moved) { moved = false; e.stopPropagation(); return } if ((e.target as HTMLElement).closest('.seat-grip')) setSheet(sheet === 'high' ? 'mid' : 'high') })
  }

  const api: DecisionCard = {
    get open() { return !screen.classList.contains('hidden') || !msg.classList.contains('hidden') },
    show(h, d, n, total, pick, past, watched) {
      clearKeys()
      msg.classList.add('hidden')
      setPeek(false)
      screen.replaceChildren()
      screen.classList.remove('hidden')
      const compact = isCompact()
      /** The first tap shows, Choose decides. */
      const twice = compact || (typeof matchMedia === 'function' && matchMedia('(hover: none)').matches)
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
        banner.lastElementChild!.append(g)
      }
      const sit = el('div', 'seat-situation')
      if (model.face) sit.append(svgHost('seat-scene-frame net-face', portrait(h.seat!.seat.id, model.face.key, model.face.female, model.face.age, model.face.crowned, 'var(--seat-line)', 56)))
      sit.append(situationText(model))
      // cards
      let court = -1
      let done = false
      // lane W7 (phone): the screen comes up by itself while the globe or the timeline is being touched: a tap that lands on it
      // in its first moments was meant for what was there before, and chooses nothing
      const shownAt = performance.now()
      const choose = (i: number, tap = false) => { if (done || (tap && compact && performance.now() - shownAt < TAP_GUARD_MS)) return; done = true; clearKeys(); pick(i) }
      const row = el('div', 'seat-cards')
      // what is looked at: the option under the mouse, else the one opened or focused
      let opened = -1, openedAt = 0
      const look = (i: number) => map?.option(i)
      const chooser = el('button', 'seat-choose', 'Choose')
      chooser.type = 'button'
      const foot = el('div', 'seat-opt-foot')
      foot.append(chooser)
      chooser.addEventListener('click', () => { if (opened >= 0 && performance.now() - openedAt > OPEN_GUARD_MS) choose(opened) })
      const buttonOf = (i: number) => row.querySelector<HTMLElement>(`button.seat-opt[data-option="${i}"]`)
      let armed = false
      const setArmed = (on: boolean) => { armed = on; const b = panel.querySelector('.seat-skip'); b?.classList.toggle('armed', on); const w = b?.querySelector('.seat-skip-label'); if (w) w.textContent = on ? 'Tap again to leave it to them' : model.defer.words }
      const openOption = (i: number) => {
        setArmed(false)
        if (opened === i) return
        if (opened >= 0) buttonOf(opened)?.setAttribute('aria-expanded', 'false')
        opened = i
        openedAt = performance.now()
        const b = buttonOf(i)
        if (!b) { foot.remove(); look(i); return }
        b.setAttribute('aria-expanded', 'true')
        chooser.setAttribute('aria-label', `Choose: ${model.options.find((o) => o.option === i)!.label}`)
        b.after(foot)
        if (sheet !== 'mid') setSheet('mid')
        look(i)
        const box = panel.querySelector('.seat-scroll')!, r = foot.getBoundingClientRect(), q = box.getBoundingClientRect(), top = b.getBoundingClientRect().top - q.top
        if (r.bottom > q.bottom - 8) box.scrollBy({ top: Math.min(top - 4, r.bottom - q.bottom + 8), behavior: 'smooth' })
      }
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
        if (twice) b.setAttribute('aria-expanded', 'false')
        const badge = el('span', 'seat-opt-badge')
        badge.append(el('span', '', m.badge))
        const head = el('span', 'seat-opt-head')
        head.append(el('span', 'seat-opt-num', String(order.length)), el('span', 'seat-opt-label', m.label))
        const meta = el('span', 'seat-opt-meta')
        const risk = el('span', `seat-opt-risk risk-${m.stakes.risk}`, `Risk: ${m.stakes.risk}`)
        meta.append(...(m.badge ? [badge] : []), risk)
        if (m.face) { b.classList.add('has-face'); b.append(svgHost('seat-opt-frame net-face', portrait(h.seat!.seat.id, m.face.key, m.face.female, m.face.age, false, 'var(--seat-line)', 42))) }
        b.append(head, meta, el('span', 'seat-opt-tag', m.tag), bargainNote(m, model.brief?.options[order.length - 1]), ...(m.goal ? [el('span', `seat-opt-goal${m.quiet?.goal ? ' seat-detail' : ''}`, goalShortly(m.goal))] : []), ...(m.stakes.odds ? [el('span', `seat-opt-odds${m.quiet?.odds ? ' seat-detail' : ''}`, oddsShortly(m.stakes.odds))] : []))
        if (twice) b.addEventListener('click', () => { if (performance.now() - shownAt >= TAP_GUARD_MS) openOption(i) })
        else b.addEventListener('click', () => choose(i, true))
        b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(i) })
        b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { const f = document.activeElement as HTMLElement | null; look(f?.classList.contains('seat-opt') ? Number(f.dataset.option) : opened) } })
        b.addEventListener('focus', () => { if (!twice || b.matches(':focus-visible')) look(i) })
        b.addEventListener('blur', () => look(opened))
        row.append(b)
      }
      // lane sn0: what the purse cannot pay for now, or a door that is shut: shown greyed, with its price, and not a button
      for (const m of model.short ?? []) {
        const b = el('div', `seat-opt seat-opt-short seat-tint-${m.tint}`)
        b.setAttribute('role', 'note')
        b.setAttribute('aria-label', `Not now: ${m.label}. ${m.why}. ${m.note}`)
        const head = el('span', 'seat-opt-head'), meta = el('span', 'seat-opt-meta')
        head.append(el('span', 'seat-opt-label', m.label))
        meta.append(el('span', 'seat-opt-badge', m.badge))
        b.append(head, meta, el('span', 'seat-opt-note seat-short', `${m.why}.`), el('span', 'seat-opt-note seat-detail', `${m.why}. ${m.note}`)) // (lane v8c: its price is on the badge, what there is to pay with stands above)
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
      // lane split: what was borrowed waits with the rest under the quiet line, which tells the chest and the debt
      // (on a phone the table of a war takes the room of the news)
      const owed = (x: SinceItem) => x.text.startsWith('The court borrowed ') || (compact && model.war !== null && x.kind === 'news')
      since.append(...told.now.filter((x) => !owed(x)).map(draw))
      const rest = el('div', 'seat-since-rest seat-detail')
      rest.append(...told.now.filter(owed).map(draw), ...told.more.map(draw))
      if (model.rival) rest.append(el('p', 'seat-rival', model.rival)) // lane Y2
      if (model.goal && model.rivalShort) rest.append(el('p', 'seat-ambition', model.ambitionShort)) // (its name, where the row has the rival's)
      if (model.ambitionMore) rest.append(el('p', 'seat-ambition', model.ambitionMore))
      if (model.hud) {
        const o = el('p', 'seat-odds')
        o.append(el('span', 'seat-odds-label', '50 years: '), el('strong', '', model.hud.oddsText), el('span', '', ' unshaken'), el('span', `seat-odds-change trend-${model.hud.oddsTrend}${smallMove(model.hud) ? ' seat-detail' : ''}`, model.hud.oddsChange ? ` ${model.hud.oddsChange}` : ''), ...(model.hud.oddsChange && model.hud.oddsNote ? [el('span', `seat-odds-note${model.hud.oddsTrend > 0 && !model.hud.oddsNote.includes('in spite of') ? ' seat-detail' : ''}`, `: ${model.hud.oddsNote}`)] : []))
        o.title = 'If things stay as they are: the chance of 50 years with no overthrow, contested succession, default, lost town or lost war (the throne panel has the hazards).'
        // lane hud9: the second figure in the same line, and what the two mean under Details
        if (model.hud.stillText) o.append(el('span', '', model.hud.oddsChange && model.hud.oddsNote ? '; ' : ', '), el('strong', '', model.hud.stillText), el('span', '', ' still standing'))
        rest.append(o)
        rest.append(el('p', 'seat-odds-is', model.hud.stillText ? `${UNSHAKEN_IS} ${STILL_IS}` : UNSHAKEN_IS))
      }
      // (merge v6: the ambition's count stands under the title (lane Y2): the row then says who the rival is and what they want)
      const lead = model.goal ? (model.rivalShort ? el('span', 'seat-rival', model.rivalShort) : compact ? el('span', 'seat-ambition', `Your ambition: ${model.goal.name}`) : null) : model.ambitionShort ? el('span', 'seat-ambition', model.ambitionShort) : null
      if (lead) rest.prepend(lead.classList.contains('seat-rival') ? el('p', 'seat-rival', model.rivalShort) : lead)
      // lane Z1: how the war stands, in a glance
      if (model.war) {
        const w = el('div', 'seat-war')
        w.setAttribute('role', 'table'); w.setAttribute('aria-label', model.war.title)
        const line = (cls: string, xs: string[]) => { const r = el('div', `seat-war-row${cls}`); r.setAttribute('role', 'row'); xs.forEach((x, i) => { const c = el('span', i === 0 ? 'seat-war-label' : 'seat-war-cell', x); c.setAttribute('role', 'cell'); r.append(c) }); return r }
        w.append(line(' seat-war-head', [model.war.title, model.war.us, model.war.them]), ...model.war.rows.map((x) => line(x.quiet || (x.label === 'Owe' && model.chest?.text.includes('owes')) ? ' seat-detail' : '', [x.label, x.us, x.them])))
        sit.append(w)
      }
      const meters = (m: CardModel): HTMLElement => { if (!m.chest) return authorityMeter(m.authority); const w = el('div', 'seat-meters'); w.append(chestMeter(m.chest), authorityMeter(m.authority)); return w }
      // lane split: what the crown stands on, in one quiet line; it opens Details (the meters, the odds, the news held back, the long texts)
      const details = (): HTMLElement => {
        const b = el('button', 'seat-details'), n = told.more.length + told.now.filter(owed).length, word = el('span', 'seat-details-word'), t = model.hud && Number(model.hud.oddsTrend), P = model.network
        b.type = 'button'
        const bit = (text: string, bad = false) => el('span', `seat-means${bad ? ' bad' : ''}`, text)
        if (P) b.append(bit(`Purse ${P.coin}`, P.losing), bit(`Exposure ${Math.round(P.exposure)}${P.stage > 0 ? `, ${P.stageText}` : ''}`, P.stage > 0), ...(P.own?.bad ? [bit(`${P.own.label} ${P.own.value}`, true)] : []))
        else {
          if (model.chest) b.append(bit(`Chest ${model.chest.text}`))
          b.append(bit(`Authority ${Math.round(model.authority.value * 100)}`))
          if (model.hud) b.append(bit(`50 years ${model.hud.oddsText}${t ? (t > 0 ? ' ▲' : ' ▼') : ''}`))
        }
        b.append(word)
        const set = () => { screen.classList.toggle('seat-long', longCard); b.setAttribute('aria-expanded', String(longCard)); word.textContent = longCard ? 'Less ▴' : n ? `More (${n}) ▾` : 'Details ▾' }
        set()
        b.addEventListener('click', () => { longCard = !longCard; set() })
        return b
      }
      const means = model.network ? networkPanel(model.network) : meters(model)
      means.classList.add('seat-detail')
      const scroll = el('div', 'seat-scroll')
      scroll.append(sit, ...(since.childElementCount ? [since] : []), details(), rest, means, row)
      scroll.addEventListener('scroll', () => panel.classList.toggle('scrolled', scroll.scrollTop > 2), { passive: true })
      // the court's own course
      const actions = el('div', 'seat-actions')
      {
        // the matter left to the body that decides without the player: a cautious court's pick, at a cost in authority
        const { words, pickLabel: pickWords, hint } = model.defer
        const skip = el('button', 'seat-skip')
        skip.type = 'button'
        skip.append(el('span', 'seat-skip-label', words), el('span', 'seat-skip-note', model.defer.note))
        skip.title = `${words}: ${pickWords}. ${hint} (Esc)`
        skip.setAttribute('aria-label', `${words}. They would choose ${pickWords}. ${hint} (Escape)`)
        skip.addEventListener('click', () => {
          if (!twice) { choose(court, true); return }
          if (performance.now() - shownAt < TAP_GUARD_MS) return
          if (armed) { if (performance.now() - openedAt > OPEN_GUARD_MS) choose(court); return }
          // (the first tap shows what they would do)
          openOption(D.courtPick[d])
          openedAt = performance.now()
          setArmed(true)
        })
        skip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(D.courtPick[d]) })
        skip.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') look(opened) })
        actions.append(skip)
      }
      if (past) {
        const m = el('button', 'seat-showme', 'Past reigns')
        m.type = 'button'
        m.title = 'The reigns that ended before this decision (kept in Your throne). The decision waits.'
        m.addEventListener('click', () => { setPeek(true); stand(false); past() })
        actions.append(m)
      }
      panel = el('div', 'seat-panel')
      sheet = 'mid'
      grip = el('button', 'seat-grip')
      grip.type = 'button'
      const top = el('div', 'seat-top')
      top.append(grip, banner)
      pull(top)
      panel.append(top, scroll, actions)
      screen.append(...(map ? [map.root] : []), panel)
      layout()
      begin = () => { map?.show(h, d, model, free()); look(opened) }
      stand(true)
      keys = (e: KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
        if (screen.classList.contains('peek')) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setPeek(false); stand(true) } return }
        // (lane N3: the card's keys are its own while it is shown: 1-4 no longer also set the playback speed; capture phase)
        if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault(); e.stopImmediatePropagation()
          const k = Number(e.key)
          if (k >= 1 && k <= order.length) choose(order[k - 1])
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); e.stopImmediatePropagation()
          const all = [...row.querySelectorAll<HTMLElement>('button.seat-opt')], at = all.indexOf(document.activeElement as HTMLElement), to = e.key === 'ArrowDown' ? at + 1 : at < 0 ? all.length - 1 : at - 1
          all[Math.max(0, Math.min(all.length - 1, to))]?.focus()
        } else if (e.key === 'Enter' && (document.activeElement as HTMLElement | null)?.matches('.seat-screen button.seat-opt')) {
          e.preventDefault(); e.stopImmediatePropagation()
          if (!e.repeat) choose(Number((document.activeElement as HTMLElement).dataset.option))
        } else if (e.key === 'Escape' && court >= 0) { e.preventDefault(); e.stopImmediatePropagation(); choose(court) }
      }
      window.addEventListener('keydown', keys, true)
      // (the screen itself takes the focus: a ring on the first option read as one already chosen, and the map shows the matter before an answer)
      screen.focus({ preventScroll: true })
    },
    message(title, text, buttons, _callbacks, extra) {
      clearKeys()
      screen.classList.add('hidden')
      setPeek(false)
      stand(false)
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
    hide() { clearKeys(); screen.classList.add('hidden'); msg.classList.add('hidden'); setPeek(false); stand(false) },
  }
  return api
}
