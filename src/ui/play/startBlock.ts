// The start page's reasons to come back (lane sv): Continue and the past reigns, the day's challenge, and six thrones in trouble. It is put into
// the page (ui/landing.ts) beside its own controls; every button here leaves for a link, so the page's world and form are not touched.
import { createSaves, deviceStore, type SavedGame } from '../../save/saves.ts'
import { dailyPick, dayKey, dayResults, dayWords, isPlayable, nextDay, streak } from '../../scenario/daily.ts'
import { EDITIONS, SIX } from '../../scenario/picks.ts'
import { difficulty, goalWords, hook, pickLink, TITLE, type Pick } from '../../scenario/scenarios.ts'
import { realmArms } from '../seat/throne/heraldry.ts'
import { art, button, el, shareOut } from './el.ts'
import './play.css'

const go = (link: string) => window.location.assign(window.location.pathname + link)
/** How many past reigns show before "All". */
const SHOWN = 6

/** `day`: the date of a shared daily link (else today). */
export function mountStart(hero: HTMLElement, form: HTMLElement, day: string | null): void {
  const store = deviceStore(), saves = createSaves(store), today = dayKey(new Date())

  // ---------- Continue, and the past reigns ----------
  const mine = el('section', 'play-mine')
  mine.setAttribute('aria-label', 'Your games')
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
    if (undo) {
      const u = el('div', 'play-undo', `${undo.g.realm}, ${undo.g.year}: deleted. `)
      u.setAttribute('role', 'status')
      u.append(button('play-link', 'Undo', () => { if (undo) { window.clearTimeout(undo.timer); saves.put(undo.g); undo = null } draw() }))
      mine.append(u)
    }
    const fold = el('details', 'play-past')
    fold.open = open
    fold.addEventListener('toggle', () => (open = fold.open))
    fold.append(el('summary', '', games.length ? `Your reigns (${games.length})` : 'Bring back a kept game'))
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
    // (nothing kept yet: no empty box at the top; the way back in waits at the foot of the six)
    if (games.length || undo || note) mine.append(fold)
    else foot.replaceChildren(fold)
    mine.hidden = mine.childElementCount === 0
    if (mine.contains(fold)) foot.replaceChildren()
  }

  // ---------- the day's challenge ----------
  const daily = el('section', 'play-daily')
  if (EDITIONS.length) {
    const key = day && isPlayable(day, today) ? day : today
    const p = dailyPick(key, EDITIONS), done = dayResults(store), r = done[key], run = streak(done, today)
    const going = saves.list().find((g) => g.scn?.startsWith(`${key}.`) && !g.over && !g.result)
    const head = el('div', 'play-daily-head')
    head.append(el('span', 'play-eyebrow', key === today ? `Today’s throne · ${dayWords(key)}` : `The throne of ${dayWords(key)}`), ...(run > 0 ? [el('span', 'play-streak', `${run} ${run === 1 ? 'day' : 'days in a row'}`)] : []))
    daily.append(head, el('strong', 'play-title', TITLE[p.theme]), el('p', 'play-hook', hook(p)), el('p', 'play-goal-words', goalWords(p.theme, p.span, p.goal)))
    if (r) daily.append(el('p', 'play-marks', r.marks), el('p', 'play-dim', `${r.line}${key === today ? ` Tomorrow: ${TITLE[dailyPick(nextDay(today), EDITIONS).theme]}.` : ''}`))
    const d = difficulty(p.tests), foot = el('div', 'play-foot')
    foot.append(button(r ? 'play-small' : 'play-go', going ? 'Go on' : r ? 'Try it again' : 'Take the throne', () => go(going ? going.link : pickLink(p, key))), el('span', 'play-dim', `${d.word}: ${d.won} of ${d.of} test reigns won`))
    daily.append(foot)
  }

  // ---------- six thrones ----------
  const six = el('section', 'play-six'), foot = el('div', 'play-back')
  if (SIX.length) six.append(el('h2', 'landing-label', 'Thrones in trouble'))
  const list = el('ul', 'play-cards')
  const best = (p: Pick): string => {
    // (this very start under these rules: the six change with a release)
    const mine = new URLSearchParams(pickLink(p)), same = (l: string) => { const q = new URLSearchParams(l); return ['seed', 'seat', 'v'].every((k) => q.get(k) === mine.get(k)) }
    const g = saves.list().filter((x) => x.scn?.startsWith(`${p.theme}.`) && x.result && same(x.link))
    return g.some((x) => x.result === 'won') ? 'You won this' : g.length ? `${g.length} ${g.length === 1 ? 'try' : 'tries'}` : ''
  }
  for (const p of SIX) {
    const li = el('li'), d = difficulty(p.tests), b = button('play-card', '', () => go(pickLink(p)))
    const words = el('span', 'play-words'), was = best(p)
    words.append(el('strong', '', TITLE[p.theme]), el('span', 'play-hook', hook(p)), el('span', 'play-goal-words', goalWords(p.theme, p.span, p.goal)), el('span', 'play-dim', `${d.word}: ${d.won} of ${d.of} test reigns won${was ? ` · ${was}` : ''}`))
    b.append(art('play-arms', realmArms(p.seed, p.polity, p.names.realm, 40)), words)
    li.append(b)
    list.append(li)
  }
  six.append(list, foot)

  draw()
  hero.insertBefore(mine, form)
  hero.insertBefore(daily, form)
  form.insertBefore(six, form.querySelector('.landing-paths')?.nextSibling ?? null)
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
