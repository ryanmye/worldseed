// The start page's games (lane sv): the rows of Game modes with their sheets (the day's throne, the thrones in trouble), the kept
// games' page, and Continue under Start. ui/landing.ts keeps the places and ui/landingPages.ts the addresses. Every throne leaves
// for a link of its own; Follow one realm and Explore freely start Home's world.
import { createSaves, deviceStore, type SavedGame } from '../../save/saves.ts'
import { dailyPick, dayKey, dayResults, dayWords, isPlayable, nextDay, streak } from '../../scenario/daily.ts'
import { EDITIONS, SIX } from '../../scenario/picks.ts'
import { difficulty, goalWords, hook, pickLink, TITLE, type Pick } from '../../scenario/scenarios.ts'
import type { Landing } from '../landing.ts'
import { PLAY_PATHS, PlayPath } from '../onboardPolicy.ts'
import { button, el, shareOut } from './el.ts'

const href = (link: string) => window.location.pathname + link
const go = (link: string) => window.location.assign(href(link))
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
/** A start to read before it is taken: the sheet's words. */
interface Start { title: string; line: string; hook: string; goal: string; level: string; start(): void }

/** `day`: the date of a shared daily link (else today). */
export function mountStart(page: Landing, day: string | null): void {
  const { places, pages } = page
  const store = deviceStore(), saves = createSaves(store), today = dayKey(new Date())
  let shared = day && EDITIONS.length && isPlayable(day, today) ? day : null

  // ---------- rows ----------
  const words = (into: HTMLElement, title: string, line: string) => {
    into.append(el('span', 'landing-row-name', title), el('span', 'landing-row-line', line))
    return into
  }
  const list = (...rows: HTMLElement[]) => {
    const ul = el('ul', 'landing-rows')
    ul.append(...rows.map((r) => { const li = el('li'); li.append(r); return li }))
    return ul
  }
  const opens = (hash: string, title: string, line: string) => words(pages.link('landing-row', hash), title, line)
  const way = (path: string) => {
    const p = PLAY_PATHS.find((x) => x.path === path)!
    return words(button('landing-row', '', () => page.go(path)), p.label, p.hint)
  }
  function sheet(box: HTMLElement, s: { title: string; when?: string; lines: string[]; dim: string[]; button: string; start(): void }) {
    const h = el('h2', 'landing-h2', s.title)
    h.id = 'landing-sheet-title'
    box.parentElement?.setAttribute('aria-labelledby', h.id)
    box.append(h, ...(s.when ? [el('p', 'landing-small', s.when)] : []), ...s.lines.map((x) => el('p', 'landing-p', x)), ...s.dim.map((x) => el('p', 'landing-small', x)), button('landing-pill', s.button, s.start))
  }

  // ---------- the day's throne ----------
  pages.sheet('modes/today', (box) => {
    const key = shared ?? today
    shared = null // (opened again from its row: today's)
    const p = dailyPick(key, EDITIONS), done = dayResults(store), r = done[key], run = streak(done, today), d = difficulty(p.tests)
    const going = saves.list().find((g) => g.scn?.startsWith(`${key}.`) && !g.over && !g.result)
    sheet(box, {
      title: TITLE[p.theme], when: key === today ? `Today’s throne, ${dayWords(key)}` : `The throne of ${dayWords(key)}`,
      lines: [hook(p), goalWords(p.theme, p.span, p.goal)],
      dim: [
        `${d.word}: ${d.won} of ${d.of} test reigns won`,
        ...(r ? [`Your result: ${r.line}${key === today ? ` Tomorrow: ${TITLE[dailyPick(nextDay(today), EDITIONS).theme]}.` : ''}`] : []),
        ...(run > 1 ? [`${run} days in a row`] : []),
      ],
      button: going ? 'Go on' : r ? 'Try it again' : p.theme === 'strings' ? 'Open the back door' : 'Take the throne', start: () => go(going ? going.link : pickLink(p, key)),
    })
  })

  // ---------- the thrones in trouble ----------
  const best = (p: Pick): string => {
    // (this very start under these rules: the six change with a release)
    const mine = new URLSearchParams(pickLink(p)), same = (l: string) => { const q = new URLSearchParams(l); return ['seed', 'seat', 'v'].every((k) => q.get(k) === mine.get(k)) }
    const g = saves.list().filter((x) => x.scn?.startsWith(`${p.theme}.`) && x.result && same(x.link))
    return g.some((x) => x.result === 'won') ? '. You won this' : g.length ? `. You tried ${g.length === 1 ? 'once' : `${g.length} times`}` : ''
  }
  const old = PLAY_PATHS.find((x) => x.path === PlayPath.Old)!
  const starts: [string, () => Start][] = [
    ...SIX.map((p): [string, () => Start] => [p.theme, () => {
      const d = difficulty(p.tests)
      return { title: TITLE[p.theme], line: tileLine(p), hook: hook(p), goal: goalWords(p.theme, p.span, p.goal), level: `${d.word}: ${d.won} of ${d.of} test reigns won${best(p)}`, start: () => go(pickLink(p)) }
    }]),
    [old.path, () => ({
      title: old.label, line: old.hint, hook: 'Uhulaun has stood for five centuries. Glakul, its overlord, is ready to swallow it whole.', goal: 'Keep it standing as long as you can.',
      level: 'No end date: you rule on until the realm falls', start: () => page.go(old.path),
    })],
  ]
  const trouble = page.addPage('modes/trouble', 'modes', 'Thrones in trouble')
  trouble.append(list(...starts.map(([id, of]) => {
    const hash = `modes/trouble/${id}`, s = of()
    pages.sheet(hash, (box) => { const t = of(); sheet(box, { title: t.title, lines: [t.hook, t.goal], dim: [t.level], button: id === 'strings' ? 'Open the back door' : 'Take the throne', start: t.start }) })
    return opens(hash, s.title, s.line)
  })))

  // ---------- the kept games ----------
  const mine = page.addPage('modes/games', 'modes', 'Your games')
  const games = el('div'), back = el('div')
  mine.append(games)
  places.about.append(el('h2', 'landing-h2', 'Kept games'), back)
  let all = false, undo: { g: SavedGame; timer: number } | null = null, note = ''

  function game(g: SavedGame): HTMLElement {
    const row = el('div', 'landing-game'), name = `${g.realm}, ${g.year}`
    const a = el('a', 'landing-row')
    a.href = href(g.link)
    const tag = g.result === 'won' ? 'Won' : g.result === 'lost' ? 'Lost' : g.over ? 'Ended' : ''
    words(a, name, [tag && `${tag}.`, g.ruler && `${g.ruler}.`, g.line, g.drifted && 'Kept as it was before the world changed.'].filter(Boolean).join(' '))
    const del = button('landing-link', 'Delete', () => {
      note = ''
      const gone = saves.remove(g.id)
      if (!gone) return draw()
      if (undo) window.clearTimeout(undo.timer)
      undo = { g: gone, timer: window.setTimeout(() => { undo = null; draw() }, 8000) }
      draw()
      games.querySelector<HTMLElement>('.landing-undo button')?.focus()
    })
    del.setAttribute('aria-label', `Delete ${name}`)
    const share = button('landing-link', 'Share', () => void shareOut(share, `worldseed: ${name}`, window.location.origin + href(g.link)))
    share.setAttribute('aria-label', `Share ${name}`)
    const acts = el('div', 'landing-game-acts')
    acts.append(share, del)
    row.append(a, acts)
    return row
  }
  const said = () => { const p = el('p', 'landing-small', note); p.setAttribute('role', 'status'); return p }
  const bring = () => button('landing-link', 'Bring back a kept game', () => void (async () => {
    const { platform } = await import('../../platform/index.ts')
    const f = await platform.files.importFile(['json', 'worldseed'])
    if (!f) return
    const n = saves.bring(f.text)
    note = n < 0 ? 'That file holds no worldseed games.' : n === 0 ? 'Nothing new in that copy.' : `${n} ${n === 1 ? 'game' : 'games'} brought back, under Game modes, Your games.`
    draw()
  })())
  const keepCopy = (n: number) => button('landing-link', 'Keep a copy', () => void (async () => {
    const { platform } = await import('../../platform/index.ts')
    const r = await platform.files.exportFile({ name: `worldseed-games-${today}.json`, text: saves.copy(), mime: 'application/json' })
    note = r === 'failed' ? 'That did not work. Share a game by its link instead.' : r === 'saved' ? `A copy of ${n === 1 ? 'your game' : `all ${n} games`} went out.` : ''
    draw()
  })())

  function draw() {
    const kept = saves.list(), last = saves.latest()
    // Continue, under Start
    places.now.replaceChildren()
    if (last) {
      const a = el('a', 'landing-link landing-continue', `Continue ${last.realm}, ${last.year}`)
      a.href = href(last.link)
      places.now.append(a)
    }
    // the rows of Game modes
    rows.replaceChildren(list(
      ...(EDITIONS.length ? [opens('modes/today', 'Today’s throne', 'One reign a day, the same for everyone')] : []),
      way(PlayPath.Rule), way(PlayPath.Network), opens('modes/trouble', 'Thrones in trouble', 'Realms in danger, each with a goal'), way(PlayPath.Realm), way(PlayPath.Explore),
      ...(kept.length || undo ? [opens('modes/games', 'Your games', 'Go on, share or delete')] : []),
    ))
    // their page
    const parts: HTMLElement[] = []
    if (undo) {
      const u = el('p', 'landing-small landing-undo', `${undo.g.realm}, ${undo.g.year} deleted`)
      u.setAttribute('role', 'status')
      u.append(button('landing-link', 'Undo', () => { if (undo) { window.clearTimeout(undo.timer); saves.put(undo.g); undo = null } draw() }))
      parts.push(u)
    }
    if (kept.length) {
      parts.push(list(...(all ? kept : kept.slice(0, SHOWN)).map(game)))
      if (!all && kept.length > SHOWN) parts.push(button('landing-link', `Show all ${kept.length}`, () => { all = true; draw() }))
    } else parts.push(el('p', 'landing-p', 'No kept games.'))
    const ways = el('div', 'landing-ways')
    ways.append(...(kept.length ? [keepCopy(kept.length)] : []), bring())
    const where = saves.working ? KEEP : 'This browser keeps nothing between visits (a private window?). A game’s own link still opens it.'
    parts.push(ways, ...(note ? [said()] : []), el('p', 'landing-small', where))
    games.replaceChildren(...parts)
    back.replaceChildren(el('p', 'landing-p', 'A copy of your games, kept as a file, comes back here.'), bring(), ...(note ? [said()] : []), ...(saves.working ? [] : [el('p', 'landing-small', where)]))
  }
  const rows = el('div')
  places.modes.append(rows)
  draw()
  pages.start(shared ? 'modes/today' : undefined)
  // (a game played in another tab, or a page the phone brought back from sleep)
  window.addEventListener('pageshow', (e) => { if (e.persisted) draw() })
}

/** What the browser may do to the games, said once and plainly. */
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
const KEEP = apple && !standalone()
  ? 'Games are kept on this phone. Safari may clear them if you stay away for a week or so: keep a copy, or add worldseed to your Home Screen and bring the copy back there.'
  : 'Games are kept on this device. A copy is safe from a cleared browser, and moves them to another one.'
