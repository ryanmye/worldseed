// Lane Y1: a throne scene, played between two cards (scenes.ts picks it and words it): the camera flies to the field, the
// existing battle replay (battleMap.ts, `scene`) plays the decisive minutes, then the result: who won, what it cost, who fell,
// what changed on the map and the player's choice behind it, over the place itself. Until the turning point nothing on the
// screen tells the winner. About 15 seconds to the result.
//
// One tap on Skip (or Esc) ends all of it and the card comes at once; a tap on the field goes to the result; the result waits
// for Continue. "Reduce motion": the camera cuts, the battle is two stills. Off for good: "Don't show scenes" on the result, or
// the switch in Your throne.
import type { History } from '../../../contract.ts'
import type { BattleOpenOptions } from '../../battleMap.ts'
import { holdFreeViewport } from '../../overlay.ts'
import { isCompact, isCompactLandscape } from '../../compact.ts'
import { loadFlag, saveFlag } from '../../panels.ts'
import { sceneFall, sceneWords, type WarScene } from './scenes.ts'
import './scenes.css'

const KEY = 'worldseed.scenes'
let urlOff = typeof location !== 'undefined' && new URLSearchParams(location.search).get('scenes') === '0'
/** Whether scenes are shown (remembered on this device; scenes=0 in the address turns them off for the visit). */
export const scenesOn = (): boolean => !urlOff && loadFlag(KEY, true)
export function setScenesOn(on: boolean): void { urlOff = false; saveFlag(KEY, on) }

export interface SceneStage {
  /** Fly to settlement `id` (0 seconds: cut there), brought into daylight. */
  fly(id: number, dist: number, seconds: number): void
  pause(): void
  /** The year the map shows. */
  setYear(y: number): void
  /** Ring the place. */
  pulse(id: number): void
  openBattle(b: number, o: BattleOpenOptions): void
  closeBattle(): void
}
export interface SceneView {
  readonly open: boolean
  /** Play scene s of h; `done(skipped)` once, when the player goes on. */
  play(h: History, s: WarScene, done: (skipped: boolean) => void): void
  /** Away with it, without `done` (the seat left, another world). */
  close(): void
}

/** How long the flight and its caption stand before the field opens, and the place alone when no battle is on record (ms). */
const FLY_S = 1.5, FLY_MS = 2600, PLACE_MS = 3200
const FLY_DIST = 1.75
/** The field never stands longer than this (ms), however slowly a device draws it. */
const FIELD_MAX_MS = 16000
/** A tap this soon after the scene, or its result, comes up was meant for what was there before (ms). */
const GUARD_MS = 400
/** Years before the event that the map shows until the result. */
export const BEFORE_YEARS = 0.5

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const button = (cls: string, text: string, run: () => void) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); run() }); return b }
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function createSceneView(parent: HTMLElement, stage: SceneStage): SceneView {
  const root = el('section', 'war-scene hidden')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.tabIndex = -1
  parent.append(root)
  let timers: number[] = []
  let live = false
  let onKey: ((e: KeyboardEvent) => void) | null = null
  const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)) }
  const clear = () => { for (const t of timers) window.clearTimeout(t); timers = [] }

  function close() {
    if (!live) return
    live = false
    clear()
    if (onKey) window.removeEventListener('keydown', onKey, true)
    onKey = null
    stage.closeBattle()
    root.classList.add('hidden')
    root.replaceChildren()
    document.documentElement.classList.remove('scene-on')
    holdFreeViewport(null)
  }

  function play(h: History, s: WarScene, done: (skipped: boolean) => void) {
    close()
    live = true
    const w = sceneWords(h, s, h.years)
    const still = reduced()
    let at: 'fly' | 'field' | 'result' = 'fly', since = performance.now()
    const guarded = () => performance.now() - since < GUARD_MS
    const end = (skipped: boolean) => { if (!live) return; close(); done(skipped) }
    const to = (x: typeof at) => { at = x; since = performance.now(); root.dataset.stage = x }
    // the place in the middle of what the panel leaves free
    const frame = () => {
      const H = window.innerHeight, W = window.innerWidth, side = isCompactLandscape() || (!isCompact() && W > H)
      holdFreeViewport(at !== 'result' ? { left: 0, right: 0, top: 0, bottom: Math.round(0.25 * H) } : side ? { left: 0, right: Math.round((isCompactLandscape() ? 0.6 : 0.5) * W), top: 0, bottom: 0 } : { left: 0, right: 0, top: 0, bottom: Math.round(0.6 * H) })
    }

    root.replaceChildren()
    root.setAttribute('aria-label', w.title)
    const head = el('header', 'ws-head')
    head.setAttribute('aria-live', 'polite')
    head.append(el('div', 'ws-eyebrow', w.eyebrow), el('h2', 'ws-title', w.title), el('p', 'ws-before', w.before))
    const field = el('div', 'ws-field')
    root.append(head, field, button('ws-skip', 'Skip', () => end(true)))
    root.classList.remove('hidden')
    document.documentElement.classList.add('scene-on')
    to('fly')
    frame()
    stage.pause()
    stage.setYear(Math.max(0, s.year - BEFORE_YEARS))
    stage.fly(s.place, FLY_DIST, still ? 0 : FLY_S)
    root.focus({ preventScroll: true })

    const result = () => {
      if (!live || at === 'result') return
      clear()
      stage.closeBattle()
      to('result')
      // (the map as it stands after it: the year's end, or the pause's own year)
      stage.setYear(Math.min(h.years, s.year + 1))
      frame()
      stage.pulse(s.place)
      const box = el('div', `ws-result ws-${w.result}`)
      const dl = el('dl', 'ws-rows')
      for (const r of w.rows) dl.append(el('dt', '', r.label), el('dd', r.label === 'Your choice' ? 'ws-choice' : '', r.text))
      const go = button('ws-continue', 'Continue', () => { if (!guarded()) end(false) })
      const foot = el('div', 'ws-foot')
      if (s.battle >= 0) foot.append(button('ws-again', 'Watch again', () => { if (!guarded()) play(h, s, done) }))
      foot.append(go)
      const off = button('ws-off', 'Don’t show scenes', () => {
        const on = !scenesOn()
        setScenesOn(on)
        off.textContent = on ? 'Don’t show scenes' : 'Scenes are off. Turn them on again'
        off.title = 'Also in Your throne'
      })
      box.append(el('div', 'ws-eyebrow', w.eyebrow), el('h2', 'ws-headline', w.headline), dl, foot, off)
      root.replaceChildren(box)
      root.setAttribute('aria-label', w.headline)
      go.focus({ preventScroll: true })
    }
    const battle = () => {
      if (!live || at !== 'fly') return
      if (s.battle < 0) { result(); return }
      to('field')
      later(FIELD_MAX_MS, result)
      stage.openBattle(s.battle, { scene: { host: field, us: s.p, fall: sceneFall(h, s), onEnd: () => later(700, result) } })
    }
    later(s.battle >= 0 ? FLY_MS : PLACE_MS, battle)
    root.onclick = () => { if (at !== 'result' && !guarded()) result() }
    onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return
      const onButton = (e.target as HTMLElement | null)?.closest?.('.war-scene button')
      e.stopImmediatePropagation() // (the scene is all there is: the app's own keys wait)
      if (e.key === 'Escape') { e.preventDefault(); end(at !== 'result') }
      else if ((e.key === 'Enter' || e.key === ' ') && !onButton) { e.preventDefault(); if (at === 'result') end(false); else result() }
    }
    window.addEventListener('keydown', onKey, true)
  }

  return { get open() { return live }, play, close }
}
