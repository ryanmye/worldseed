// The start page: shown at the bare URL (and with intro=1; main.ts decides), before the app. A calm dark page with three
// tabs (landingPages.ts keeps them in the address): Home, the title, one field, Start and the planet's top rising into the
// first screen, whole on scrolling down; Game modes, a list of rows; About. The rows' games, sheets and kept games are
// play/startBlock.ts's; the words are in landingCopy.ts and onboardPolicy.ts PLAY_PATHS.
//
// The planet is the app's own: the same WebGL canvas and scene (main.ts), here lying in the page in its
// slot (the canvas, window-sized, is placed in the document so that it scrolls with the page for free, no
// redraw on scroll), drawn on the app's own dark with the camera set back so the disc fills the slot reserved for
// it (main.ts reads discRho()).
//
// The sky (fainter here, and none behind the words: landing.css): the app's starfield as the app will show it once started (main.ts draws it, takeSky(), with the app's
// camera) onto a window-sized canvas fixed to the window, so the stars stay put while the page (and the planet
// with it) scrolls; it lies over the planet's canvas, which draws no stars meanwhile, screened onto it (stars add
// light, as in the app), with a hole where the disc is (a mask in page coordinates, so it scrolls with the disc
// while the stars it holds stay fixed). During the hand-over the hole follows the planet (setDisc) and the stars do
// not move; at the end the canvas's own stars, the same ones in the same places, take over. A new seed in the field asks main.ts for that world (debounced; a shimmer over
// the slot meanwhile); the world is generated in the worker without its history.
//
// Planting (in Options, "Choose where peoples begin"): the page scrolls the planet into full view and hands
// the globe to main.ts's hearth picker (ui/hearthPicker.ts, its bar placed over the disc): the canvas takes the pointer
// (a drag turns the globe, a click plants or takes away a numbered hearth), the slow turn stops. Done (or Esc, or the
// button again) leaves it; the button then says how many hearths are planted. Start passes them on (main.ts: the
// history's cradles, c= in the address).
//
// Starting (Start, Enter in a field, or a watching row of Game modes: the hand-over then begins from Home's planet, faded in): main.ts starts the history at once, and the page hands over to the app in about
// 1.2 s (frame(), driven by the render loop so the canvas, the camera and the colours move in the same frame):
// the canvas is fixed to the window at its current place on screen and slides into the window's own, while main.ts moves the
// camera from the landing distance to the app's and the view's centre to the app's free rect; the stars stay; the
// fields and text fade out; the app's bars fade in. With prefers-reduced-motion it is a short fade instead. Then the page is removed and the document is the
// app's again (no scrolling).

import type { PresetName } from '../contract.ts'
import type { PlayPathSpec } from './onboardPolicy.ts'
import { LANDING_COPY as C } from './landingCopy.ts'
import { createPages, type Pages } from './landingPages.ts'
import './landing.css'

/** The controls' own words (the page's text is in landingCopy.ts). */
const UI = {
  siteText: 'ryanmye.github.io',
  siteUrl: 'https://ryanmye.github.io',
  tabs: { '': 'Home', modes: 'Game modes', about: 'About' },
  start: 'Start',
  options: 'Options',
  seedLabel: 'World',
  randomButton: 'Roll a new world number',
  yearsLabel: 'Years',
  yearsHint: 'How many years of history to simulate (200 to 6000)',
  plant: 'Choose where peoples begin',
  plantDone: 'Done planting',
  planted: (n: number) => `Change the ${n === 1 ? 'hearth' : `${n} hearths`} you planted`,
  plantTitle: 'Plant the first hearths: click places on the globe where the first peoples begin',
  presetLabel: 'History',
  presets: [
    { value: 'realistic', label: 'Realistic', hint: 'Tuned against real history' },
    { value: 'dramatic', label: 'Dramatic', hint: 'Merchant houses, cold wars and city-states too' },
  ] as const,
}

/** The years field's range (the timeline extends further later, to the app's MAX_YEARS). */
export const YEARS_MIN = 200
export const YEARS_MAX = 6000
const YEARS_STEP = 100
const DURATION_MS = 1200
const REDUCED_MS = 500
const SEED_DEBOUNCE_MS = 450

export interface LandingFrame {
  /** Geometry from the landing (0) to the app (1): camera distance, view centre, the canvas's place. */
  geom: number
  /** The page has been handed over: main.ts finishes (controls, keys) and drops the landing. */
  done: boolean
}

export interface LandingDeps {
  canvas: HTMLCanvasElement
  seed: number
  years: number
  /** A new seed in the field (debounced): show that planet. */
  onSeed(seed: number): void
  /** Start: begin the history of `seed`, `years` long (the hand-over then runs through frame()); `path` the play path chosen (onboarding). */
  onStart(seed: number, years: number, path?: string): void
  /** The ways to start (ui/onboardPolicy.ts PLAY_PATHS): the primary one is Start's; the others are rows of Game modes (startBlock.ts). */
  paths: readonly PlayPathSpec[]
  /** onboarding: a path that does not start this world here (true: handled, the page stays until the browser leaves it). */
  onPath?(path: string, seed: number, years: number): boolean
  /** The planet's slot scrolled into or out of view (the slow turn pauses while it is out). */
  onVisible(visible: boolean): void
  /** Something on the page changed what the canvas shows (its place, the colours): draw. */
  wake(): void
  /** Planting the first hearths begins (true; the page has scrolled the planet into view) or ends (false: Start, or the button again). */
  onPlant?(on: boolean): void
  /** The preset the toggle starts on (preset= in the address; realistic without one). */
  preset?: PresetName
  /** The Realistic / Dramatic toggle changed (main.ts keeps it for Start; the address gets it at Start). */
  onPreset?(p: PresetName): void
}

export interface Landing {
  /** Where startBlock.ts puts its parts: Continue under Start, the rows of Game modes, the kept games' part of About. */
  readonly places: { now: HTMLElement; modes: HTMLElement; about: HTMLElement }
  readonly pages: Pages
  /** A page of its own under a tab: its title, and Back when it lies below another page. */
  addPage(hash: string, tab: string, title: string): HTMLElement
  /** Go a way of PLAY_PATHS, with the world and the options of Home. */
  go(path: string): void
  /** The landing disc's radius as a fraction of the canvas half-height (camera distance, main.ts). */
  discRho(): number
  /** The world for the field's seed is on its way (true) or shown (false). */
  setLoading(on: boolean): void
  /** The sky canvas, when its stars need drawing (first, after a resize, at Start); null otherwise. */
  takeSky(): HTMLCanvasElement | null
  /** During the hand-over: the planet's place on its canvas (centre offset from the canvas's, radius; CSS px). */
  setDisc(dx: number, dy: number, r: number): void
  /** The hand-over is running: the render loop must draw every frame. */
  readonly leaving: boolean
  /** The state of the hand-over at time `ts` (also places the canvas and colours the page). */
  frame(ts: number): LandingFrame
  /** The hearth picker's bar, placed over the planet's disc. */
  mountPlantBar(bar: HTMLElement): void
  /** Planting is over (Done in the bar, Esc): the page is a page again; `planted` hearths are kept. */
  endPlanting(planted: number): void
  readonly planting: boolean
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const DICE_SVG =
  '<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="7" cy="7" r="1.4" fill="currentColor"/><circle cx="13" cy="13" r="1.4" fill="currentColor"/><circle cx="13" cy="7" r="1.4" fill="currentColor"/><circle cx="7" cy="13" r="1.4" fill="currentColor"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/></svg>'

export const randomSeed = () => Math.floor(Math.random() * 1_000_000)

export function createLanding(deps: LandingDeps): Landing {
  const doc = document.documentElement
  doc.classList.add('landing-mode', 'ui-veiled')
  const root = el('div', 'landing')
  root.id = 'landing'

  // ---------- the bar and the pages ----------
  const pages = createPages(root, (hash) => {
    doc.classList.toggle('landing-away', hash !== '')
    if (hash !== '' && planting) setPlanting(false)
    placeCanvas()
  })
  const header = el('header', 'landing-header')
  const tabs = el('nav', 'landing-tabs')
  tabs.setAttribute('aria-label', 'Pages')
  for (const [hash, text] of Object.entries(UI.tabs)) {
    const a = pages.link('landing-tab', hash, text)
    a.dataset.tab = hash
    tabs.append(a)
  }
  header.append(pages.link('landing-name', '', C.title), tabs) // (the way home; out of sight on Home, whose title says it)
  const main = el('main', 'landing-main')
  function addPage(hash: string, tab: string, titleText: string): HTMLElement {
    const node = el('div', 'landing-page')
    if (hash.includes('/')) {
      const back = el('button', 'landing-link landing-up', 'Back')
      back.type = 'button'
      back.addEventListener('click', () => pages.up())
      node.append(back)
    }
    const h = el('h1', 'landing-h1', titleText)
    h.tabIndex = -1
    node.append(h)
    pages.page(hash, tab, node)
    main.append(node)
    return node
  }

  // ---------- Home: title, field, Start ----------
  const page = el('div', 'landing-home')
  const hero = el('div', 'landing-hero')
  const title = el('h1', 'landing-title', C.title)
  const subtitle = el('p', 'landing-subtitle', C.subtitle)

  const form = el('form', 'landing-form')
  form.noValidate = true
  form.setAttribute('aria-label', 'Start a world')

  const seedField = el('div', 'landing-seed')
  const seedLabel = el('label', 'landing-seed-label', UI.seedLabel)
  seedLabel.htmlFor = 'landing-seed'
  const seedInput = el('input', 'landing-seed-input')
  seedInput.id = 'landing-seed'
  seedInput.type = 'text'
  seedInput.inputMode = 'numeric'
  seedInput.setAttribute('aria-label', 'World number')
  seedInput.autocomplete = 'off'
  seedInput.spellcheck = false
  seedInput.value = String(deps.seed)
  const dice = el('button', 'landing-dice')
  dice.type = 'button'
  dice.innerHTML = DICE_SVG
  dice.title = UI.randomButton
  dice.setAttribute('aria-label', UI.randomButton)
  seedField.append(seedLabel, seedInput, dice)

  const yearsField = el('div', 'landing-option')
  const yearsLabel = el('label', 'landing-label', UI.yearsLabel)
  yearsLabel.htmlFor = 'landing-years'
  const yearsInput = el('input', 'landing-input')
  yearsInput.id = 'landing-years'
  yearsInput.type = 'number'
  yearsInput.min = String(YEARS_MIN)
  yearsInput.max = String(YEARS_MAX)
  yearsInput.step = String(YEARS_STEP)
  yearsInput.value = String(deps.years)
  yearsInput.title = UI.yearsHint
  yearsInput.setAttribute('aria-describedby', 'landing-years-hint')
  const yearsHint = el('span', 'landing-sr', UI.yearsHint)
  yearsHint.id = 'landing-years-hint'
  yearsField.append(yearsLabel, yearsInput, yearsHint)

  const plantBtn = el('button', 'landing-link landing-plant', UI.plant)
  plantBtn.type = 'button'
  plantBtn.title = UI.plantTitle
  plantBtn.setAttribute('aria-pressed', 'false')
  // the preset toggle (presets.ts): two radio pills
  const presetField = el('div', 'landing-option')
  presetField.setAttribute('role', 'radiogroup')
  presetField.setAttribute('aria-label', UI.presetLabel)
  const pills = el('div', 'landing-preset-pills')
  const presetHint = el('p', 'landing-preset-hint')
  let preset: PresetName = deps.preset ?? 'realistic'
  const setPresetUi = () => (presetHint.textContent = UI.presets.find((x) => x.value === preset)?.hint ?? '')
  for (const pr of UI.presets) {
    const lab = el('label', 'landing-preset-pill')
    const input = el('input', 'landing-preset-input')
    input.type = 'radio'
    input.name = 'landing-preset'
    input.value = pr.value
    input.checked = pr.value === preset
    const pick = () => {
      if (!input.checked) return
      preset = pr.value
      setPresetUi()
      syncOptions()
      deps.onPreset?.(preset)
    }
    input.addEventListener('change', pick)
    input.addEventListener('click', pick) // (the one already on, pressed: picked too)
    lab.append(input, el('span', 'landing-preset-text', pr.label))
    pills.appendChild(lab)
  }
  presetField.append(el('span', 'landing-label', UI.presetLabel), pills)
  setPresetUi()

  // Options: one text link, opening to the years, the kind of history and the planting
  const optionsBtn = el('button', 'landing-link landing-options-link', UI.options)
  optionsBtn.type = 'button'
  const options = el('div', 'landing-options')
  options.id = 'landing-options'
  options.append(yearsField, presetField, presetHint, plantBtn)
  const openOptions = (on: boolean) => {
    if (on === !options.hidden) return
    // (they open downward: what stands above them stays where it is)
    hero.style.paddingTop = on ? `${title.offsetTop - hero.offsetTop}px` : ''
    hero.style.justifyContent = on ? 'flex-start' : ''
    options.hidden = !on
    optionsBtn.setAttribute('aria-expanded', String(on))
  }
  optionsBtn.setAttribute('aria-controls', options.id)
  optionsBtn.addEventListener('click', () => openOptions(options.hidden !== false))
  options.hidden = true
  optionsBtn.setAttribute('aria-expanded', 'false')

  const startBtn = el('button', 'landing-pill landing-start', UI.start)
  startBtn.type = 'submit'
  const now = el('div', 'landing-now')
  form.append(seedField, startBtn, now, optionsBtn, options)
  hero.append(title, subtitle, form)

  // ---------- the planet's slot ----------
  const slot = el('section', 'landing-globe')
  slot.setAttribute('aria-label', 'The planet of this seed')
  const disc = el('div', 'landing-disc')
  const shimmer = el('div', 'landing-shimmer')
  disc.appendChild(shimmer)
  slot.appendChild(disc)

  const foot = el('footer', 'landing-foot')
  const site = el('a', 'landing-link', UI.siteText)
  site.href = UI.siteUrl
  site.target = '_blank'
  site.rel = 'noopener'
  foot.append(site, pages.link('landing-link', 'about', UI.tabs.about))
  page.append(hero, slot, foot)
  main.append(page)
  pages.page('', '', page)

  // ---------- Game modes, About ----------
  const modes = addPage('modes', 'modes', UI.tabs.modes)
  const about = addPage('about', 'about', UI.tabs.about)
  for (const part of C.about) {
    about.append(el('h2', 'landing-h2', part.heading))
    for (const p of part.paragraphs) about.append(el('p', 'landing-p', p))
  }

  // (the disc's size, also while another page than Home shows)
  const probe = el('div', 'landing-probe')
  root.append(header, main, probe)
  document.body.insertBefore(root, document.body.firstChild)

  // ---------- the sky ----------
  // (outside the page's own layer, which is isolated by its fade: the screen blend reaches the planet's canvas)
  const sky = el('div', 'landing-sky')
  sky.setAttribute('aria-hidden', 'true')
  const skyCanvas = el('canvas', 'landing-sky-canvas')
  sky.appendChild(skyCanvas)
  document.body.appendChild(sky)
  let skyDirty = true

  // ---------- the canvas in the page ----------
  // (the hand-over's state, see frame)
  let leaving = false
  let t0 = -1
  let x0 = 0
  let y0 = 0
  let reduced = false
  let geomNow = 0
  let uiShown = false
  const canvas = deps.canvas
  let fromTab = false
  /** Centre the window-sized canvas on the disc, in document coordinates (it then scrolls with the page). */
  function placeCanvas() {
    if (leaving) return
    // (no stars behind words: Home's hero and foot)
    if (pages.at === '') {
      const y = window.scrollY
      sky.style.setProperty('--clear-from', `${Math.round(hero.getBoundingClientRect().bottom + y)}px`)
      sky.style.setProperty('--clear-to', `${Math.round(foot.getBoundingClientRect().top + y)}px`)
    } else {
      setHole(-1, -1, 0)
      return
    }
    const r = disc.getBoundingClientRect()
    const top = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2
    canvas.style.top = `${Math.round(top)}px`
    canvas.style.left = `${Math.round(r.left + window.scrollX + r.width / 2 - window.innerWidth / 2)}px`
    // the sky's hole over the disc (page coordinates)
    const cx = r.left + window.scrollX + r.width / 2
    const cy = r.top + window.scrollY + r.height / 2
    setHole(cx, cy, r.height / 2)
    deps.wake()
  }
  function setHole(cx: number, cy: number, rad: number) {
    sky.style.setProperty('--hole', `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, transparent ${Math.max(0, rad - 0.5).toFixed(1)}px, #000 ${(rad + 0.5).toFixed(1)}px)`)
  }
  function resized() {
    skyDirty = true
    placeCanvas()
  }
  placeCanvas()
  window.addEventListener('resize', resized)
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(placeCanvas) : null
  ro?.observe(root)
  // the slow turn only while the planet is on screen
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => deps.onVisible(es[es.length - 1].isIntersecting)) : null
  io?.observe(disc)

  // ---------- seed and years ----------
  let shownSeed = deps.seed
  let seedTimer = 0
  const parseSeed = () => {
    const v = Number.parseInt(seedInput.value.trim(), 10)
    return Number.isFinite(v) ? v : null
  }
  function seedChanged(delay: number) {
    window.clearTimeout(seedTimer)
    const s = parseSeed()
    seedInput.setAttribute('aria-invalid', String(s === null))
    if (s === null || s === shownSeed) return
    seedTimer = window.setTimeout(() => {
      seedTimer = 0
      shownSeed = s
      deps.onSeed(s)
    }, delay)
  }
  seedInput.addEventListener('input', () => seedChanged(SEED_DEBOUNCE_MS))
  dice.addEventListener('click', () => {
    seedInput.value = String(randomSeed())
    seedChanged(150)
  })
  const years = () => {
    const v = Number.parseInt(yearsInput.value, 10)
    const y = Number.isFinite(v) ? v : 2000
    return Math.min(YEARS_MAX, Math.max(YEARS_MIN, Math.round(y / YEARS_STEP) * YEARS_STEP))
  }
  yearsInput.addEventListener('change', () => {
    yearsInput.value = String(years())
    syncOptions()
  })
  /** What was changed in Options is told on its link, so that it is seen while closed. */
  function syncOptions() {
    const parts = [...(years() === 2000 ? [] : [`${years().toLocaleString('en-US')} years`]), ...(preset === 'realistic' ? [] : ['Dramatic']), ...(planted > 0 ? [`${planted} ${planted === 1 ? 'hearth' : 'hearths'}`] : [])]
    optionsBtn.textContent = parts.length ? `${UI.options}: ${parts.join(', ')}` : UI.options
  }
  // Enter in a field watches 
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    form.requestSubmit()
  })

  // ---------- planting the first hearths ----------
  let planting = false
  let planted = 0
  const syncPlant = () => {
    plantBtn.textContent = planting ? UI.plantDone : planted > 0 ? UI.planted(planted) : UI.plant
    plantBtn.setAttribute('aria-pressed', String(planting))
    doc.classList.toggle('landing-planting', planting)
    syncOptions()
  }
  syncOptions()
  function setPlanting(on: boolean) {
    if (on === planting || leaving) return
    planting = on
    syncPlant()
    if (on) {
      const r = disc.getBoundingClientRect()
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2), behavior: reduce ? 'auto' : 'smooth' })
    }
    deps.onPlant?.(on)
  }
  plantBtn.addEventListener('click', () => setPlanting(!planting))

  // ---------- Start and the hand-over ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    start(deps.paths.find((p) => p.primary)?.path)
  })
  function start(path?: string) {
    if (leaving) return
    if (planting) setPlanting(false)
    fromTab = pages.at !== ''
    // (from another tab the field is out of sight: the world last shown stands in for what is no number)
    const s = parseSeed() ?? (fromTab ? shownSeed : null)
    // (a way with a world of its own: whatever the field says)
    if (path && deps.onPath?.(path, s ?? shownSeed, years())) return
    if (s === null) {
      seedInput.focus()
      return
    }
    window.clearTimeout(seedTimer)
    const y = years()
    yearsInput.value = String(y)
    pages.leave()
    doc.classList.toggle('landing-from-tab', fromTab)
    doc.classList.remove('landing-away')
    placeCanvas()
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // the canvas leaves the page for the window, where it is now on screen
    const from = canvas.getBoundingClientRect()
    x0 = from.left
    y0 = from.top
    leaving = true
    io?.disconnect()
    ro?.disconnect()
    window.removeEventListener('resize', resized)
    canvas.style.top = '0px'
    canvas.style.left = '0px'
    canvas.style.transform = `translate(${x0}px, ${y0}px)`
    // (the sky, fixed to the window now, keeps its hole over the disc: in window coordinates)
    const r = disc.getBoundingClientRect()
    setHole(r.left + r.width / 2, r.top + r.height / 2, r.height / 2)
    doc.classList.add('landing-leaving')
    // (a scrolled page: the window goes to its top at once, where the app's bars belong; the fading page stays where it was)
    root.style.transform = `translateY(${-window.scrollY}px)`
    window.scrollTo(0, 0)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    root.setAttribute('aria-hidden', 'true')
    shownSeed = s
    deps.onStart(s, y, path)
    // the app's bars have their places now: the stars as the app will show them
    skyDirty = true
    deps.wake()
  }

  function finish() {
    root.remove()
    sky.remove()
    doc.classList.remove('landing-mode', 'landing-leaving', 'landing-from-tab', 'landing-away', 'ui-veiled')
    canvas.style.top = canvas.style.left = canvas.style.transform = canvas.style.opacity = ''
    window.scrollTo(0, 0)
  }

  return {
    places: { now, modes, about },
    pages,
    addPage,
    go: start,
    discRho: () => probe.getBoundingClientRect().height / Math.max(1, window.innerHeight),
    setLoading(on) {
      slot.classList.toggle('landing-loading', on)
      plantBtn.disabled = on && !planting
    },
    mountPlantBar(bar) {
      bar.classList.remove('in-app')
      bar.classList.add('in-landing')
      disc.appendChild(bar)
    },
    endPlanting(n) {
      planted = n
      if (planting) {
        planting = false
        syncPlant()
        // (Done, or Esc: back to where the planting began, the way to watch beside it)
        openOptions(true)
        plantBtn.scrollIntoView({ block: 'center' })
        plantBtn.focus({ preventScroll: true })
      } else syncPlant()
    },
    get planting() {
      return planting
    },
    takeSky() {
      if (!skyDirty) return null
      skyDirty = false
      return skyCanvas
    },
    setDisc(dx, dy, r) {
      if (!leaving) return
      const ty = geomNow >= 1 ? 0 : y0 * (1 - geomNow)
      const tx = geomNow >= 1 ? 0 : x0 * (1 - geomNow)
      setHole(tx + window.innerWidth / 2 + dx, ty + window.innerHeight / 2 + dy, r)
    },
    get leaving() {
      return leaving
    },
    frame(ts) {
      if (!leaving) return { geom: 0, done: false }
      if (t0 < 0) t0 = ts
      const dur = reduced ? REDUCED_MS : DURATION_MS
      const p = Math.min(1, (ts - t0) / dur)
      let geom: number
      if (reduced) {
        // a fade: out at the landing's place, in at the app's (the stars stay)
        geom = p < 0.5 ? 0 : 1
        canvas.style.opacity = String(p < 0.5 ? 1 - 2 * p : 2 * p - 1)
      } else {
        geom = ease(p)
        // (begun on another tab: Home's planet comes in as it sets off)
        if (fromTab) canvas.style.opacity = String(Math.min(1, p * 4))
      }
      geomNow = geom
      canvas.style.transform = geom >= 1 ? '' : `translate(${(x0 * (1 - geom)).toFixed(2)}px, ${(y0 * (1 - geom)).toFixed(2)}px)`
      if (!uiShown && p >= (reduced ? 0.5 : 0.55)) {
        uiShown = true
        doc.classList.remove('ui-veiled')
      }
      const done = p >= 1
      if (done) finish()
      return { geom, done }
    },
  }
}
