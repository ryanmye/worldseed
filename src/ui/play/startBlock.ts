// The start page's games (lane sv): Continue, the day's throne, the thrones in trouble, and the kept games. They go into the places
// ui/landing.ts keeps for them; every button here leaves for a link, so the page's world and form are not touched.
import { createSaves, deviceStore, type SavedGame } from '../../save/saves.ts'
import { dailyPick, dayKey, dayResults, dayWords, isPlayable, nextDay, streak } from '../../scenario/daily.ts'
import { EDITIONS, SIX } from '../../scenario/picks.ts'
import { difficulty, goalWords, hook, pickLink, TITLE, type Pick } from '../../scenario/scenarios.ts'
import { realmArms } from '../seat/throne/heraldry.ts'
import { OLD_POWER_START } from '../onboardPolicy.ts'
import { art, button, el, shareOut } from './el.ts'
import './play.css'

const go = (link: string) => window.location.assign(window.location.pathname + link)
/** How many past reigns show before "All". */
const SHOWN = 6

/** A throne's tile in one line: the realm, and what is wrong there. */
function tileLine(p: Pick): string {
  const f = p.facts, N = p.names
  switch (p.theme) {
    case 'child': return `${N.realm}’s ruler is ${f.age}`
    case 'debt': return `${N.realm} owes ${Math.round(f.debt)} ${Math.round(f.debt) === 1 ? 'year’s' : 'years’'} income`
    case 'giant': return `${N.realm}, beside mighty ${N.foe}`
    case 'last': return `${N.realm}, ${f.towns} of ${f.peak} towns left`
    case 'yoke': return `${N.realm} kneels to ${N.foe}`
    case 'strings': return `${N.realm}, where you keep a few shops`
    case 'lion': return `${N.realm}’s ruler is ${f.age}`
    default: return N.foe ? `${N.realm}, against ${N.foe}` : N.realm // (the daily's own themes: no tile has one)
  }
}
interface Tile { title: string; line: string; hook: string; goal: string; level: string; levelLong: string; arms: string; start(): void }

/** `day`: the date of a shared daily link (else today); `old`: starts "Keep an old great power alive" (main.ts knows its link). */
export function mountStart(places: { now: HTMLElement; thrones: HTMLElement; back: HTMLElement }, day: string | null, old: () => void): void {
  const store = deviceStore(), saves = createSaves(store), today = dayKey(new Date())

  // ---------- Continue, and the past reigns ----------
  const mine = el('section', 'play-mine')
  mine.setAttribute('aria-label', 'Your last game')
  let open = false, all = false, undo: { g: SavedGame; timer: number } | null = null, note = ''
  function row(g: SavedGame): HTMLElement {
    const li = el('li', 'play-game')
    const b = button('play-game-open', '', () => go(g.link))
    const words = el('span', 'play-words')
    const tag = g.result === 'won' ? 'Won' : g.result === 'lost' ? 'Lost' : g.over ? 'Ended' : ''
    words.append(el('strong', '', g.realm), el('span', 'play-dim', `${g.ruler ? `${g.ruler} · ` : ''}${g.year}${tag ? ` · ${tag}` : ''}${g.drifted ? ' · as it was before the world changed' : ''}`), el('span', 'play-line', g.line))
    b.append(art('play-arms', realmArms(g.seed, g.polity, g.realm, 40)), words)
    const del = button('play-x', '×', () => {
      const gone = saves.remove(g.id)
      if (!gone) return draw()
      if (undo) window.clearTimeout(undo.timer)
      undo = { g: gone, timer: window.setTimeout(() => { undo = null; draw() }, 8000) }
      draw()
      places.back.querySelector<HTMLElement>('.play-undo button')?.focus()
    })
    del.setAttribute('aria-label', `Delete the game of ${g.realm}, ${g.year}`)
    const share = button('play-x', '↗', () => void shareOut(share, `worldseed: ${g.realm}, ${g.year}`, window.location.origin + window.location.pathname + g.link))
    share.setAttribute('aria-label', `Share the game of ${g.realm}, ${g.year}`)
    li.append(b, share, del)
    return li
  }
  function draw() {
    const games = saves.list(), last = saves.latest()
    mine.replaceChildren()
    if (last) {
      const c = button('play-continue', '', () => go(last.link))
      const words = el('span', 'play-words')
      words.append(el('strong', 'play-continue-word', 'Continue'), el('span', '', `${last.realm}, ${last.year}${last.ruler ? ` · ${last.ruler}` : ''}`), el('span', 'play-line', last.line))
      c.append(art('play-arms', realmArms(last.seed, last.polity, last.realm, 52)), words)
      mine.append(c)
    }
    const fold = el('details', 'landing-fold play-past')
    fold.open = open
    fold.addEventListener('toggle', () => (open = fold.open))
    const line = el('summary')
    line.append(el('h2', '', games.length ? `Your reigns (${games.length})` : 'Bring back a kept game'))
    fold.append(line)
    if (undo) {
      const u = el('div', 'play-undo', `${undo.g.realm}, ${undo.g.year}: deleted. `)
      u.setAttribute('role', 'status')
      u.append(button('play-link', 'Undo', () => { if (undo) { window.clearTimeout(undo.timer); saves.put(undo.g); undo = null } draw() }))
      fold.append(u)
    }
    if (games.length) {
      const ul = el('ul', 'play-games')
      for (const g of all ? games : games.slice(0, SHOWN)) ul.append(row(g))
      fold.append(ul)
      if (!all && games.length > SHOWN) fold.append(button('play-link', `All ${games.length}`, () => { all = true; draw() }))
    }
    const ways = el('div', 'play-ways')
    if (games.length) ways.append(button('play-small', 'Keep a copy', () => void (async () => {
      const { platform } = await import('../../platform/index.ts')
      const r = await platform.files.exportFile({ name: `worldseed-games-${today}.json`, text: saves.copy(), mime: 'application/json' })
      note = r === 'failed' ? 'That did not work. Share a game by its link instead (↗).' : r === 'saved' ? `A copy of ${games.length === 1 ? 'your game' : `all ${games.length} games`} went out.` : ''
      draw()
    })()))
    ways.append(button('play-small', 'Bring a copy back', () => void (async () => {
      const { platform } = await import('../../platform/index.ts')
      const f = await platform.files.importFile(['json', 'worldseed'])
      if (!f) return
      const n = saves.bring(f.text)
      note = n < 0 ? 'That file holds no worldseed games.' : n === 0 ? 'Nothing new in that copy.' : `${n} ${n === 1 ? 'game' : 'games'} brought back.`
      open = true
      draw()
    })()))
    fold.append(ways)
    if (note) { const p = el('p', 'play-note', note); p.setAttribute('role', 'status'); fold.append(p) }
    fold.append(el('p', 'play-note play-dim', saves.working ? KEEP : 'This browser keeps nothing between visits (a private window?). A game’s own link still opens it.'))
    places.back.replaceChildren(fold)
    mine.hidden = !last
    // one filled button at the top: Continue, or without a game the day's throne
    daily.classList.toggle('play-second', last !== null)
  }

  // ---------- the day's challenge ----------
  const daily = el('section', 'play-daily'), todays = EDITIONS.length ? dailyPick(day && isPlayable(day, today) ? day : today, EDITIONS).theme : null
  daily.setAttribute('aria-label', 'Today’s throne')
  if (EDITIONS.length) {
    const key = day && isPlayable(day, today) ? day : today
    const p = dailyPick(key, EDITIONS), done = dayResults(store), r = done[key], run = streak(done, today)
    const going = saves.list().find((g) => g.scn?.startsWith(`${key}.`) && !g.over && !g.result)
    const head = el('div', 'play-daily-head')
    head.append(el('span', 'play-eyebrow', key === today ? `Today’s throne · ${dayWords(key)}` : `The throne of ${dayWords(key)}`), ...(run > 0 ? [el('span', 'play-streak', `${run} ${run === 1 ? 'day' : 'days in a row'}`)] : []))
    daily.append(head, el('h2', 'play-title', TITLE[p.theme]), el('p', 'play-hook', hook(p)), el('p', 'play-goal-words', goalWords(p.theme, p.span, p.goal)))
    if (r) daily.append(el('p', 'play-marks', r.marks), el('p', 'play-dim', `${r.line}${key === today ? ` Tomorrow: ${TITLE[dailyPick(nextDay(today), EDITIONS).theme]}.` : ''}`))
    const d = difficulty(p.tests), foot = el('div', 'play-foot')
    foot.append(button('play-go', going ? 'Go on' : r ? 'Try it again' : p.theme === 'strings' ? 'Open the back door' : 'Take the throne', () => go(going ? going.link : pickLink(p, key))), el('span', 'play-dim', `${d.word}: ${d.won} of ${d.of} test reigns won`))
    daily.append(foot)
  }

  // ---------- the thrones in trouble ----------
  const best = (p: Pick): string => {
    // (this very start under these rules: the six change with a release)
    const mine = new URLSearchParams(pickLink(p)), same = (l: string) => { const q = new URLSearchParams(l); return ['seed', 'seat', 'v'].every((k) => q.get(k) === mine.get(k)) }
    const g = saves.list().filter((x) => x.scn?.startsWith(`${p.theme}.`) && x.result && same(x.link))
    return g.some((x) => x.result === 'won') ? 'You won this' : g.length ? `${g.length} ${g.length === 1 ? 'try' : 'tries'}` : ''
  }
  const tile = (p: Pick): Tile => {
    const d = difficulty(p.tests), was = best(p)
    return { title: TITLE[p.theme], line: tileLine(p), hook: hook(p), goal: goalWords(p.theme, p.span, p.goal), level: was || d.word, levelLong: `${d.word}: ${d.won} of ${d.of} test reigns won${was ? ` · ${was}` : ''}`, arms: realmArms(p.seed, p.polity, p.names.realm, 36), start: () => go(pickLink(p)) }
  }
  // (the theme that is the day's throne comes last: the same title is not the first thing under it)
  const tiles: Tile[] = [...SIX.filter((p) => p.theme !== todays).map(tile), {
    title: 'Keep an old great power alive', line: 'Uhulaun, a vassal of Glakul', hook: 'Uhulaun has stood for five centuries. Glakul, its overlord, is ready to swallow it whole.', goal: 'Keep it standing as long as you can.',
    level: 'No end date', levelLong: 'No end date: you rule on until the realm falls', arms: realmArms(OLD_POWER_START.seed, 1, 'Uhulaun', 36), start: old,
  }, ...SIX.filter((p) => p.theme === todays).map(tile)]
  const strip = el('div', 'play-tiles'), sheet = el('div', 'play-tile-sheet')
  sheet.id = 'play-tile-sheet'
  sheet.hidden = true
  let opened = -1
  /** The sheet stands under the open tile's own row (in the grid), or under the whole row where it scrolls sideways. */
  const placeSheet = () => {
    if (opened < 0) return
    const grid = getComputedStyle(strip).display === 'grid'
    if (!grid) { if (strip.nextSibling !== sheet) strip.after(sheet); return }
    const top = buttons[opened].offsetTop
    const lastInRow = buttons.filter((b) => b.offsetTop === top).pop()!
    if (lastInRow.nextSibling !== sheet) lastInRow.after(sheet)
  }
  const openTile = (i: number) => {
    opened = opened === i ? -1 : i
    buttons.forEach((b, k) => b.setAttribute('aria-expanded', String(k === opened)))
    sheet.hidden = opened < 0
    if (opened < 0) return
    const t = tiles[opened], start = button('play-go', 'Start', t.start), foot = el('div', 'play-foot')
    start.setAttribute('aria-label', `Start: ${t.title}`)
    foot.append(start, el('span', 'play-dim', t.levelLong))
    sheet.replaceChildren(el('h4', 'play-title', t.title), el('p', 'play-hook', t.hook), el('p', 'play-goal-words', t.goal), foot)
    placeSheet()
    sheet.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const buttons = tiles.map((t, i) => {
    const b = button('play-tile', '', () => openTile(i)), words = el('span', 'play-words')
    b.setAttribute('aria-expanded', 'false')
    b.setAttribute('aria-controls', sheet.id)
    words.append(el('strong', '', t.title), el('span', 'play-line', t.line), el('span', t.start === old ? 'play-dim' : 'play-dim play-level', t.level))
    b.append(art('play-arms', t.arms), words)
    return b
  })
  strip.append(...buttons)
  places.thrones.append(el('h3', 'landing-h3', 'Thrones in trouble'), strip, sheet)
  window.addEventListener('resize', placeSheet)

  draw()
  places.now.append(mine, daily)
  daily.hidden = daily.childElementCount === 0
  // (a game played in another tab, or a page the phone brought back from sleep)
  window.addEventListener('pageshow', (e) => { if (e.persisted) draw() })
}

/** What the browser may do to the games, said once and plainly. */
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
const KEEP = apple && !standalone()
  ? 'Games are kept on this phone. Safari may clear them if you stay away for a week or so: keep a copy, or add worldseed to your Home Screen and bring the copy back there.'
  : 'Games are kept on this device. A copy is safe from a cleared browser, and moves them to another one.'
