// lane W7: the first minute on a phone. While the first history is told, a small card under the top bar says so, with the
// year reached and a bar (the timeline's own strip is 2 px high and its words are cut short there); once history plays, on a
// first visit, it says for a few seconds what to tap. Phone layout only (compact.ts): elsewhere nothing is made. No timers or
// frames of its own beyond the one that puts it away.

import { isCompact } from './compact.ts'
import './phoneGuide.css'

const TIPS: readonly (readonly [string, string])[] = [
  ['Caption', 'Tap one to read what happened, swipe left for the next'],
  ['Eye', 'Follows the story; drag the globe to look around yourself'],
  ['Factions', 'Pick a realm there to follow it, or to take its throne'],
]
const TIPS_MS = 14_000

export interface PhoneGuide {
  /** The first history is being simulated: `years` told of `target` (0: not known yet). */
  progress(years: number, target: number): void
  /** The first history is on screen: the tips (`tips`, a first visit), or nothing. */
  /** lane Y4: with `busy`, the tips wait while it says so (the prologue and the first war are not covered). */
  shown(tips: boolean, busy?: () => boolean): void
  hide(): void
}

export function createPhoneGuide(host: HTMLElement): PhoneGuide {
  let root: HTMLElement | null = null
  let timer = 0
  let over = false
  const make = (cls: string): HTMLElement => {
    root?.remove()
    root = document.createElement('div')
    root.className = `phone-guide ${cls}`
    root.setAttribute('role', 'status')
    host.appendChild(root)
    return root
  }
  let bar: HTMLElement | null = null, line: HTMLElement | null = null
  const api: PhoneGuide = {
    progress(years, target) {
      if (over || !isCompact()) return
      if (!bar || !line) {
        const r = make('pg-loading')
        const t = document.createElement('div')
        t.className = 'pg-title'
        t.textContent = 'Telling the first centuries'
        line = document.createElement('div')
        line.className = 'pg-line'
        line.setAttribute('aria-live', 'off')
        const track = document.createElement('div')
        track.className = 'pg-bar'
        bar = document.createElement('i')
        track.appendChild(bar)
        r.append(t, line, track)
      }
      line.textContent = target > 0 ? `Year ${Math.round(years)} of ${target} · the story starts by itself` : 'The story starts by itself'
      bar.style.transform = `scaleX(${target > 0 ? Math.min(1, years / target).toFixed(3) : 0})`
    },
    shown(tips, busy) {
      if (over) return
      over = true
      api.hide()
      if (!tips || !isCompact()) return
      if (busy) {
        const look = () => { if (busy()) timer = window.setTimeout(look, 1000); else showTips() }
        timer = window.setTimeout(look, 2000)
      } else showTips()
    },
    hide() {
      window.clearTimeout(timer)
      root?.remove()
      root = bar = line = null
    },
  }
  const showTips = () => {
    const r = make('pg-tips')
    const dl = document.createElement('dl')
    for (const [k, v] of TIPS) dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }))
    const ok = document.createElement('button')
    ok.type = 'button'
    ok.className = 'btn'
    ok.textContent = 'Got it'
    ok.addEventListener('click', () => api.hide())
    r.append(dl, ok)
    timer = window.setTimeout(() => api.hide(), TIPS_MS)
  }
  return api
}
