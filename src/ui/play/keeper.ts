// In play (lane sv): keeps the game after every answered card, checks that a reopened one came back to its card, and for a start with a goal
// (scn=) shows how far it has come and how it ended. Hooks: seatController's onUpdate and setOrders, and the decision card (all in main.ts).
import type { History } from '../../contract.ts'
import { continues, createSaves, deviceStore, newId, runLink, type SavedGame } from '../../save/saves.ts'
import { dailyPick, dayKey, dayResults, dayWords, keepDay, marks, nextDay, resultLine, shareText, streak } from '../../scenario/daily.ts'
import { judge, type Verdict } from '../../scenario/goals.ts'
import { BEFORE, EDITIONS, SIX } from '../../scenario/picks.ts'
import { against, attemptOf, ending, progress, TITLE } from '../../scenario/scenarios.ts'
import type { DecisionCard } from '../seat/decisionCard.ts'
import { decisionTitle, optionLabel, polityWord, seatEndWords } from '../seat/seatFormat.ts'
import { realmNews, rulerTitle } from '../seat/throne/callbacks.ts'
import { reignAt } from '../seat/throne/heirs.ts'
import { houseWords, netBrokenWords, netCallbacks, netEpilogue, netNews } from '../seat/network/words.ts'
import { realmArms } from '../seat/throne/heraldry.ts'
import { art, button, el, shareOut } from './el.ts'
import './play.css'

export interface Keeper {
  /** The decision card with the goal's line on it. */
  card: DecisionCard
  /** Each pause (null: the throne is left). */
  update(h: History | null): void
  /** The orders were written to the address: a card was answered. */
  answered(): void
  /** The history could not be told. */
  failed(): void
}

/** What happened last, in a line: the news of the realm since the last card, else the last choice. */
export function lastLine(h: History, since: number): string {
  const S = h.seat!
  if (S.network) {
    if (S.lostYear >= 0) return `${S.lostYear}: ${netBrokenWords(h)}.`
    return netCallbacks(h, since, h.years).at(-1)?.text ?? netNews(h, since, h.years).at(-1) ?? ''
  }
  const p = S.polityAt[S.polityAt.length - 1]
  if (S.lostYear >= 0) { const e = h.events.filter((x) => x.type === 272).pop(); return `${S.lostYear}: ${seatEndWords(h, e?.extra ?? 0)}.` }
  const news = realmNews(h, p, since, h.years)
  const weight: Record<string, number> = { loss: 4, war: 3, succession: 2, ambition: 5, milestone: 3, reign: 1 }
  const best = [...news].sort((a, b) => (weight[b.kind] ?? 0) - (weight[a.kind] ?? 0) || b.year - a.year)[0]
  // (a war's end is told whole: its first sentence is the line)
  if (best) return /^.*?[.!?](?= [A-Z]|$)/.exec(best.text)?.[0] ?? best.text
  const D = S.decisions
  for (let d = D.count - 1; d >= 0; d--) if (D.chosen[d] >= 0) return `${D.year[d]}, ${decisionTitle(h, d)}: ${optionLabel(h, d, D.chosen[d])}.`
  return ''
}

export function createKeeper(deps: { host: HTMLElement; card: DecisionCard; year(): number }): Keeper {
  const store = deviceStore(), saves = createSaves(store)
  const link = () => runLink(window.location.search)
  const attempt = attemptOf(window.location.search)
  let game: SavedGame | null = saves.match(link())
  // (the very same run reopened: its card is known, and the replay must come back to it)
  let expect = game && game.link === link() ? game.next ?? null : null
  let last: History | null = null, asked = false, told = game?.result !== undefined, warned = false
  // (one goal at a time: lane Y2's own ambition line steps back, play.css, until this one is decided: who rules on has the reign's ambitions again)
  const lead = () => document.body.classList.toggle('play-scn', attempt !== null && !told)
  lead()

  function toast(text: string) {
    const t = el('div', 'play-toast')
    t.setAttribute('role', 'status')
    t.append(el('span', '', text), button('play-link', 'OK', () => t.remove()))
    deps.host.append(t)
    window.setTimeout(() => t.remove(), 14000)
  }

  function keep(h: History, done: boolean) {
    const S = h.seat, here = link()
    if (!S) return
    // (gone back some years, in the page itself: the game as it was stays, and this is another)
    if (game && !continues(game.link, here)) { game = saves.match(here); told = game?.result !== undefined; lead() }
    const p = S.network ? S.seat.id : [...S.polityAt].reverse().find((x) => x >= 0) ?? S.seat.id, r = reignAt(h, p, Math.max(S.seat.from, S.lostYear >= 0 ? S.lostYear - 1 : h.years))
    const g = game ?? { v: 1 as const, id: newId(), created: Date.now() }
    game = {
      ...g, v: 1, link: here, updated: Date.now(), year: S.lostYear >= 0 ? S.lostYear : h.years, seed: Number(new URLSearchParams(here).get('seed')) || 0, polity: p,
      realm: S.network ? cap(houseWords(h)) : polityWord(h, p), ruler: r && !S.network ? rulerTitle(r) : '', line: lastLine(h, Math.max(S.seat.from, h.years - 25)), over: S.lostYear >= 0,
      ...(attempt ? { scn: new URLSearchParams(here).get('scn') ?? '' } : {}),
    } as SavedGame
    if (done) game.next = { year: h.years, cards: S.decisions.count }
    else delete game.next
    write()
  }
  function write() {
    if (game && !saves.put(game) && !warned) { warned = true; toast('This browser would not keep the game. Its link still opens it: copy the address to come back.') }
  }

  // ---------- the goal's line, between cards and on them ----------
  const chip = el('div', 'play-chip')
  chip.hidden = true
  if (attempt) deps.host.append(chip)
  let shown = ''
  const line = (y: number): string => (last && attempt && !told ? progress(attempt.theme, attempt, judge(last, attempt, y)) : '')
  if (attempt) window.setInterval(() => {
    if (!last) return
    const y = Math.floor(deps.year() + 1e-6), v = final()
    const now = y >= attempt.from ? line(Math.min(y, last.years)) : ''
    if (now !== shown) { shown = now; chip.textContent = now; chip.hidden = !now }
    // (a scene of the realm's own war is played to its end first: lane Y1)
    if (v && !told && !document.documentElement.classList.contains('scene-on') && deps.year() >= v.year - 1e-6) { told = true; lead(); finish(last, v) }
  }, 250)
  let judged: { h: History; v: Verdict } | null = null
  function final(): Verdict | null {
    if (!last || !attempt) return null
    if (judged?.h !== last) judged = { h: last, v: judge(last, attempt) }
    return judged.v.state === 'open' ? null : judged.v
  }

  // ---------- how it ended ----------
  function finish(h: History, v: Verdict) {
    const a = attempt!, title = TITLE[a.theme], words = ending(a.theme, a, v)
    const pick = (a.daily ? EDITIONS.flatMap((e) => e.pool) : [...SIX, ...BEFORE].filter((p) => String(p.v) === new URLSearchParams(link()).get('v'))).find((p) => p.seed === a.seed && p.polity === a.polity && p.from === a.from && p.theme === a.theme)
    const m = marks(h, a, v), res = { won: v.state === 'won', score: v.score, marks: m, line: resultLine(a, v) }
    if (game) { game.result = v.state === 'won' ? 'won' : 'lost'; write() }
    const today = dayKey(new Date()), kept = a.daily ? keepDay(store, a.id, res) : null, days = a.daily ? streak(dayResults(store), today) : 0
    const box = el('div', `play-end play-${v.state}`)
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-modal', 'true')
    box.setAttribute('aria-label', words.head)
    box.tabIndex = -1
    const S = h.seat!, p = S.polityAt[Math.max(0, Math.min(S.polityAt.length - 1, v.year - S.seat.from - (v.why === 'seat' ? 1 : 0)))] ?? a.polity
    const how = S.network ? (v.state === 'lost' && v.why === 'seat' ? netEpilogue(h) : '') : v.state === 'lost' && v.why === 'seat' ? lastLine(h, v.year - 1) : realmNews(h, p, v.year - 1, v.year)[0]?.text ?? ''
    const sheet = el('div', 'play-end-sheet')
    sheet.append(
      art('play-arms', realmArms(a.seed, p, S.network ? cap(houseWords(h)) : h.polities[p]?.name ?? '', 72)), el('div', 'play-eyebrow', a.daily ? `${dayWords(a.id)} · ${title}` : title), el('h2', 'play-end-head', words.head), el('p', 'play-end-text', words.text),
      ...(how ? [el('p', 'play-end-how', how)] : []), el('p', 'play-marks', m), el('p', 'play-dim', S.network ? '🟩 quiet 🟨 questions 🟥 a raid' : '🟩 peace 🟥 war 🟨 a rising'),
      el('p', 'play-end-against', pick ? against(v, pick.tests) : ''),
    )
    if (kept && kept.tries > 1) sheet.append(el('p', 'play-dim', `Try ${kept.tries}. The day’s result is the first: ${kept.line}`))
    if (a.daily && EDITIONS.length) sheet.append(el('p', 'play-tomorrow', `${days > 1 ? `${days} days in a row. ` : ''}Tomorrow: ${TITLE[dailyPick(nextDay(today), EDITIONS).theme]}.`))
    const close = () => { window.removeEventListener('keydown', keys, true); box.remove() }
    const row = el('div', 'play-end-row'), first = kept ?? res
    const url = a.daily ? `${window.location.origin}${window.location.pathname}?daily=${a.id}` : (() => { const q = new URLSearchParams(link()); q.delete('o'); return `${window.location.origin}${window.location.pathname}?${q}` })()
    const share = button('play-go', 'Share the result', () => void shareOut(share, shareText(title, a.daily ? a.id : null, first, days, url)))
    row.append(share, button('play-small', 'Try again', () => { const q = new URLSearchParams(link()); q.delete('o'); window.location.assign(`${window.location.pathname}?${q}`) }))
    row.append(button('play-small', S.lostYear >= 0 ? 'Look around' : 'Rule on', close), button('play-small', 'Start page', () => window.location.assign(window.location.pathname)))
    sheet.append(row)
    box.append(sheet)
    // (the card waiting under it keeps its keys for later; Esc goes on)
    const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close() } if (!(e.key === 'Tab' || e.key === 'Enter' || (e.key === ' ' && document.activeElement instanceof HTMLButtonElement))) e.stopImmediatePropagation() }
    window.addEventListener('keydown', keys, true)
    deps.host.append(box)
    box.focus({ preventScroll: true })
  }

  const base = deps.card
  return {
    card: {
      get open() { return base.open },
      show(h, ...rest) {
        base.show(h, ...rest)
        const t = line(h.years)
        if (t) deps.host.querySelector('.seat-screen .seat-banner')?.append(el('div', 'play-goal-line', t))
      },
      message: (...x) => base.message(...x),
      hide: () => base.hide(),
    },
    update(h) {
      last = h
      if (!h?.seat) { chip.hidden = true; return }
      const D = h.seat.decisions
      if (expect && (expect.year !== h.years || expect.cards !== D.count) && game) {
        // the world's rules changed under this game: the old one stays as it was, and the new telling is a game of its own
        saves.put({ ...game, drifted: true })
        game = null
        told = false
        lead()
        toast('Worldseed has changed since you last played this. Your choices were played again, and the story took another turn. The old game stays on the start page.')
      }
      expect = null
      if (window.location.search.includes('o=') && link().includes('&o=')) keep(h, true)
    },
    answered() {
      if (last) keep(last, false)
      // (asked at the first choice: the browser grants it sooner to a page in use)
      if (!asked) { asked = true; void import('../../platform/index.ts').then(({ platform }) => platform.storage.persist()) }
    },
    failed() {
      const box = el('div', 'play-end play-lost')
      box.setAttribute('role', 'alertdialog')
      const sheet = el('div', 'play-end-sheet'), row = el('div', 'play-end-row')
      sheet.append(el('h2', 'play-end-head', 'This story would not open'), el('p', 'play-end-text', game ? 'Nothing is lost: the game is still kept. Try once more, or share its link so it can be looked at.' : 'Try once more, or go back to the start page.'))
      row.append(button('play-go', 'Try once more', () => window.location.reload()), button('play-small', 'Start page', () => window.location.assign(window.location.pathname)))
      const share = button('play-small', 'Share its link', () => void shareOut(share, 'worldseed', window.location.href))
      row.append(share)
      sheet.append(row)
      box.append(sheet)
      deps.host.append(box)
    },
  }
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
