// lane W7: cheap checks of the phone layout (no browser, no simulation): the first run's length, the sizes the stylesheets
// promise a finger, the faults the phone pass found, and a touch equivalent for every keyboard shortcut. The layout itself is
// measured in Chrome by scripts/phone-layout.mjs.
import { describe, expect, it } from 'vitest'
import { firstRunYears, PHONE_FIRST_YEARS } from './onboardPolicy.ts'

// (read from the disk: vitest gives an empty string for a stylesheet, ?raw too; the module's name in a variable since the
// app's tsconfig has no Node types)
const FS = 'node:fs'
const { readFileSync } = (await import(/* @vite-ignore */ FS)) as { readFileSync(p: URL, enc: 'utf8'): string }
const css = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const compact = css('./compact.css'), seat = css('./seat/seat.css'), story = css('./story/story.css'), realm = css('./story/realmFollow.css')

const SOURCES = import.meta.glob(['../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** The declarations of every rule whose selector list has exactly `sel`, joined (comments stripped). */
function rules(css: string, sel: string): string {
  const out: string[] = []
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].trim().replace(/\s+/g, ' ') === sel) out.push(m[2])
  expect(out.length, `no rule for ${sel}`).toBeGreaterThan(0)
  return out.join(';')
}
const px = (decl: string, prop: string) => Math.max(0, ...[...decl.matchAll(new RegExp(`(?:^|[;\\s])${prop}:\\s*(\\d+(?:\\.\\d+)?)px`, 'g'))].map((m) => Number(m[1])))

describe('phone: the first history', () => {
  const o = { years: 2000, phone: true, startYear: 0, whole: false }
  it('a phone shows the first 500 years first; a desktop as before', () => {
    expect(firstRunYears(o)).toBe(PHONE_FIRST_YEARS)
    expect(firstRunYears({ ...o, phone: false })).toBeUndefined()
    expect(firstRunYears({ ...o, phone: false, years: 6000 })).toBe(2000)
  })
  it('a link that names a later year, a realm or a town waits for the history it needs', () => {
    expect(firstRunYears({ ...o, startYear: 900 })).toBeUndefined()
    expect(firstRunYears({ ...o, whole: true })).toBeUndefined()
    expect(firstRunYears({ ...o, whole: true, years: 6000 })).toBe(2000)
    expect(firstRunYears({ ...o, years: 500 })).toBeUndefined()
  })
})

describe('phone: sizes', () => {
  it('the controls are at least 44 px', () => {
    const tall: [string, string, 'height' | 'min-height'][] = [
      [compact, 'html.compact .top-bar .btn', 'min-height'],
      [compact, 'html.compact .sheet-tab', 'height'],
      [compact, 'html.compact .tl-play', 'height'],
      [compact, 'html.compact .tl-step', 'height'],
      [compact, 'html.compact .tl-speed .tl-speed-cycle', 'height'],
      [compact, 'html.compact .city-card .cc-ctl button', 'height'],
      [compact, 'html.compact .menu-pop .layer-toggle', 'min-height'],
      [story, 'html.compact .tl-follow', 'height'],
      [story, '.story-root.compact .story-go', 'min-height'],
      [realm, 'html.compact .tl-realm-x', 'min-height'],
      [seat, '.seat-compact .seat-skip', 'min-height'],
      [seat, '.seat-compact .seat-showme', 'min-height'],
    ]
    for (const [css, sel, prop] of tall) expect(px(rules(css, sel), prop), sel).toBeGreaterThanOrEqual(44)
  })
  it("the panels' controls are 44 px at the sheet's zoom, upright and on its side", () => {
    const zoom = (sel: string) => Number(/--sheet-zoom:\s*([\d.]+)/.exec(rules(compact, sel))![1])
    const min = (sel: string) => px(rules(compact, sel), 'min-height')
    expect(min('html.compact .side-column.right > .panel.sheet-active :is(button, select)') * zoom('html.compact .overlay')).toBeGreaterThanOrEqual(44)
    expect(min('html.compact-landscape .side-column.right > .panel.sheet-active :is(button, select), html.compact-landscape .side-column.right > .panel.sheet-active .chr-realm') * zoom('html.compact-landscape .overlay')).toBeGreaterThanOrEqual(44)
  })
  it("the decision screen's parts keep their height: only the screen scrolls (the options were squeezed and cut)", () => {
    expect(rules(seat, '.seat-compact .seat-scroll > *')).toMatch(/flex:\s*none/)
    expect(rules(seat, '.seat-compact .seat-cards')).toMatch(/flex-direction:\s*column/)
    expect(rules(seat, '.seat-screen.seat-compact .seat-since')).not.toMatch(/max-height/)
  })
})

describe('phone: a touch equivalent for every shortcut', () => {
  // the shortcut's label (ui/shortcuts.ts) and where a finger finds the same thing
  const TOUCH: Record<string, string> = {
    'M': 'Globe / Map in the top bar', 'Esc': "each panel's, popup's and replay's ×, Back to the globe", 'Q / E': "the city card's buttons", 'Z / X': "the city card's buttons",
    '+ / −': "pinch, the city card's buttons", 'Y': "double tap a town, Fly in on its tab", 'Space': 'the play button', '← / →': '‹ › on the timeline', 'Shift+← / Shift+→': 'the slider',
    'Home / End': 'the slider', '1 – 4': "the speed button; a decision's options are tapped", 'C': 'the Chronicle tab', 'P': 'the Peoples tab', 'K': 'the unexplored world on the Peoples tab',
    'A': 'the Sagas tab', 'N': 'the Species tab', 'R': 'the Factions tab', '.': "▶ on a battle's chronicle line, Watch the battle on its caption", 'I': 'the Ideas tab', 'L': 'Layers in the menu',
    'S': 'the sun in the menu', 'J': 'Credits in the menu', '?': '? in the menu', 'V / Shift+V': 'View in the menu', 'G': 'the Goods tab', 'F': 'the Faiths tab', 'O': 'the Nudge tab', 'U': 'the Cities tab',
    'D': 'the Sickness tab', 'W': 'the What if tab', 'T': 'the travel tab', 'B': 'Open the library on the Sagas tab', 'H': 'the eye on the timeline', '[ / ]': "drag the What if divider",
  }
  it('is listed here (add the touch control with the key)', () => {
    const labels = new Set<string>()
    for (const src of Object.values(SOURCES)) for (const m of src.matchAll(/keys:\s*\[[^\]]*\],(?:\s*shift:\s*\w+,)?\s*label: '([^']*)'/g)) labels.add(m[1])
    expect(labels.size).toBeGreaterThan(25)
    expect([...labels].filter((l) => !(l in TOUCH))).toEqual([])
  })
})
