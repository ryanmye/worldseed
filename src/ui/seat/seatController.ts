// seat: the main-thread side of seat mode (seat-mode §5). It asks the worker for the next pause (worker.ts `seat`,
// `seatChoose`, `seatStop`), swaps each pause's History in (played on from the last pause), waits until the timeline reaches
// the pause year, then shows that year's decision cards one after the other. The choices' orders (decisionOrders: a Choice
// record plus the option's orders, for the next year) go to the URL's o= with the seat in seat= (both with replaceState, as
// nudges are), so a reload replays the same reign.
import { decisionOrders, encodeSeat } from '../../contract.ts'
import type { History, Order, SeatOptions } from '../../contract.ts'
import type { DecisionCard } from './decisionCard.ts'
import { seatEndWords, seatWords } from './seatFormat.ts'
import { storyEndings } from './stories.ts' // merge r5
import { lastWar } from './throne/warEnd.ts' // lane W3
import type { Watched } from './throne/since.ts' // merge r6d
import { sceneAt, type WarScene } from './throne/scenes.ts' // lane Y1
import { ambitionWon } from './throne/ambitionWon.ts' // merge v6
import { reactionLine } from './throne/reaction.ts' // lane Y3
import { reignSummary } from './throne/summary.ts' // lane N3: the reign's end told
import { reignNode } from './throne/reignCard.ts' // lane Y4
import { netEpilogue, netRuled } from './network/words.ts' // lane sn0
import { SeatKind } from '../../contract.ts'

export type SeatRequest =
  | { type: 'seat'; seat: SeatOptions; orders: Order[]; cradles?: number[] }
  | { type: 'seatChoose'; orders: Order[] }
  | { type: 'seatStop'; years: number }

export interface SeatControllerDeps {
  /** The decision screen (decisionCard.ts createDecisionCard; the bot harness, src/bots, gives its own reader of the same card model). */
  card: DecisionCard
  /** Post a seat request to the worker (main gives it a new request id). */
  post(req: SeatRequest): void
  /** Swap a pause's History in, played on from `keepYear`. */
  replaceHistory(h: History, ms: number, keepYear: number): void
  /** The year the timeline shows. */
  year(): number
  getOrders(): Order[]
  /** The orders now (written to o=). */
  setOrders(orders: Order[]): void
  setUrlParam(name: string, value: string | null): void
  /** Fly to a settlement (Show me). */
  flyTo(id: number): void
  /** The length to extend to when the player leaves the throne. */
  watchYears(years: number): number
  progress(label: string | null): void
  /** lane N3: each pause's History (the seat dashboard), null when the seat ends. */
  onUpdate?(h: History | null): void
  /** lane W6: bring the past reigns (the dashboard's list) into view. */
  pastReigns?(): void
  /** lane Y1: play a scene of the seat's own war (throne/sceneView.ts), then `done`; false: none is shown (scenes off, or this one
   * seen already). Absent: no scenes (the bots give a counter). */
  playScene?(h: History, s: WarScene, /** `watched`: to its result (merge r6d: the card then folds that war's report). */ done: (watched?: boolean) => void): boolean
  /** lane Y1: a scene still open goes (the seat left). */
  closeScene?(): void
  /** lane N3: a reign's share link (the page's address with its year; absent: no link). */
  shareLink?(year: number): string
}

export interface SeatController {
  readonly active: boolean
  /** Take a seat (the Take this throne button, or seat= on load). */
  /** lane N3b: `viewFrom`, a share link's year=: the view and the reign summaries start there (the reign ended in it is told). */
  start(seat: SeatOptions, cradles?: number[], viewFrom?: number): void
  /** A seatPause from the worker. */
  onPause(h: History, ms: number, cards: number[], lost: boolean): void
  /** Leave seat mode, watching history go on. */
  stop(): void
}

/** lane W6: how a seat link opens. `live`: at its live card, no summaries; else the view starts at `from`, and only the reigns
 * ended by `tellUntil` are told (a reign's share link: that reign). */
export interface ReplayStart {
  from: number
  live: boolean
  tellUntil: number
}
/**
 * A fresh seat (no choices yet) plays on from its first year. A link with choices goes straight to the live card, unless it is
 * a reign's share link: a year= with no choice made after the year following it (summary.ts shareLink cuts them), which opens
 * there and tells the reign that ended in it.
 */
export function replayStart(from: number, orders: readonly Order[], viewFrom?: number): ReplayStart {
  const view = viewFrom !== undefined && Number.isFinite(viewFrom) && viewFrom > from ? Math.floor(viewFrom) : -1
  let last = -1
  for (const o of orders) if (o.year > from) last = Math.max(last, o.year)
  if (last < 0) return { from: view > 0 ? view - 1 : from, live: false, tellUntil: Infinity }
  if (view > 0 && last <= view + 1) return { from: view - 1, live: false, tellUntil: view }
  return { from, live: true, tellUntil: -1 }
}

/** lane Y3: the time a line after a choice stays, at least: a second, a little for every letter, never more than three and a half (ms). */
const READ_MS = [1000, 3500, 18] as const

export function createSeatController(deps: SeatControllerDeps): SeatController {
  const card = deps.card
  let seat: SeatOptions | null = null
  /** lane sn0: the cradles the seat was started with (the loss screen's Try again). */
  let seatCradles: number[] | undefined
  let lastPause = -1
  let prevPause = -1
  /** Merge r6d: the scene watched to its result since the last card. */
  let watched: Watched | null = null
  /** lane W6: a link's choices are being replayed: its first pause goes straight to the live card (see `replayStart`). */
  let replay: ReplayStart | null = null
  /** lane Y3: what was said at the last choice stays up while the years play, and the next card waits until it could be read. */
  let readBy = 0
  /** The seat realm's reigns that ended in (from, to] (lane N3). */
  function reignsEnded(h: History, from: number, to: number) {
    const S = h.seat
    if (!S || S.seat.kind !== SeatKind.Polity && S.seat.kind !== SeatKind.House) return []
    const mine = new Set(Array.from(S.polityAt).filter((p) => p >= 0))
    return (h.rulers ?? []).filter((r) => mine.has(r.polity) && r.ended > from && r.ended <= to && r.ended >= S.seat.from)
  }
  /** Merge v10: the ruler of the seat's first year died before a matter was put to the player (a daily start in a king's last year): no reign of theirs, so no screen of its end before their first card. */
  function neverHeld(h: History, r: { acceded: number; ended: number }): boolean {
    const S = h.seat!, D = S.decisions
    if (r.acceded > S.seat.from) return false
    for (let d = 0; d < D.count; d++) if (D.year[d] < r.ended && D.chosen[d] >= 0) return false
    return true
  }
  let wait: ReturnType<typeof setInterval> | null = null
  const clearWait = () => { if (wait !== null) clearInterval(wait); wait = null }

  /** Show cards[i...] of h; then send the orders chosen. */
  function ask(h: History, cards: number[], i: number, chosen: Order[], past: (() => void) | null = null, said: string[] = []) {
    if (i >= cards.length) {
      readBy = said.length ? Date.now() + Math.min(READ_MS[1], READ_MS[0] + said.join(' ').length * READ_MS[2]) : 0
      if (h.seat?.network) card.message('Word is sent', 'A door closes softly. The years go on…', null) // lane sn0
      else card.message(said.length ? `${h.years}` : 'The court acts', said.length ? said.join(' ') : 'Envoys ride and orders go out. The years go on…', null) // (lane Y3: what is seen and said the day of the choice)
      deps.post({ type: 'seatChoose', orders: chosen })
      return
    }
    const d = cards[i]
    const place = h.seat!.decisions.place[d]
    card.show(h, d, i + 1, cards.length, (option) => {
      // (each answer is kept as it is given: a year with two matters left after the first comes back to the second, worker.ts seatStart)
      const now = decisionOrders(h, d, option)
      deps.setOrders([...deps.getOrders(), ...now])
      ask(h, cards, i + 1, [...chosen, ...now], past, h.seat!.network ? said : [...said, reactionLine(h, d, option)])
    }, place >= 0 ? () => deps.flyTo(place) : null, past, i === 0 ? watched : null)
  }

  const api: SeatController = {
    get active() { return seat !== null },
    start(s, cradles, viewFrom) {
      seat = s
      seatCradles = cradles
      replay = replayStart(s.from, deps.getOrders(), viewFrom)
      lastPause = replay.from
      deps.setUrlParam('seat', encodeSeat(s))
      if (s.kind === SeatKind.Network) card.message(replay.live ? 'Returning to the back room…' : 'Reaching the first door…', replay.live ? 'Your choices are played again up to the last one.' : `The years up to ${s.from} are told first. Then an old merchant house opens a door behind its shop.`, null) // lane sn0
      else if (replay.live) card.message('Returning to your throne…', 'Your choices are played again up to the last one. The reigns already over are kept under Reigns in Your throne.', null)
      else card.message('Reaching your reign…', `The years up to ${s.from} are told first; the chroniclers sharpen their pens. ${s.kind === 2 ? 'The house' : 'The throne'} is yours from then on.`, null)
      deps.progress(`Reaching your reign (${s.from})…`)
      deps.post({ type: 'seat', seat: s, orders: deps.getOrders(), cradles })
    },
    onPause(h, ms, cards, lost) {
      if (!seat) return
      clearWait()
      deps.progress(null)
      if (readBy === 0) card.hide()
      // lane W6 (play-test 4: 6+ summaries, about 4 minutes, before the card): a replayed link opens at its live card, and the
      // reigns that ended on the way are read in the dashboard, not queued
      const first = replay
      replay = null
      if (first?.live) lastPause = h.years
      deps.replaceHistory(h, ms, Math.min(lastPause, h.years))
      prevPause = lastPause
      lastPause = h.years
      deps.onUpdate?.(h)
      // lane Y1: the great moment of the realm's own war since the last card comes first, as its year does
      watched = null
      let scene = deps.playScene && !h.seat?.network && (cards.length > 0 || lost) ? sceneAt(h, h.years) : null
      // (wait for the timeline to reach the pause, then ask)
      const watch = () => {
        const at = deps.year()
        if (Date.now() < readBy && at !== Number.POSITIVE_INFINITY) return // (lane Y3: the line after the choice is read first, then the scene; a bot's clock is always there)
        if (scene && at >= scene.year - 0.5) {
          const s = scene
          scene = null
          clearWait()
          if (readBy > 0) { readBy = 0; card.hide() }
          if (deps.playScene!(h, s, (whole) => { if (whole) watched = { war: s.war, year: s.year, reign: s.reign }; if (seat) wait = setInterval(watch, 200) })) return
          wait = setInterval(watch, 200)
        }
        if (deps.year() < h.years - 1e-6) return
        clearWait()
        if (readBy > 0) { readBy = 0; card.hide() }
        if (lost) {
          const end = h.events.filter((e) => e.type === 272).pop()
          if (h.seat?.network) { // lane sn0
            // (what undid it, told; and another go: from the first door, or from ten years before the end with the choices up to then)
            const again = (orders: Order[]) => { const s = seat!; deps.setOrders(orders); deps.setUrlParam('year', null); api.start(s, seatCradles) }
            const back = h.seat.lostYear - 10
            card.message('The network is broken', netEpilogue(h), [
              { label: 'Watch on', run: () => api.stop() },
              ...(back > h.seat.seat.from + 3 ? [{ label: `Go back to ${back}`, run: () => again(deps.getOrders().filter((o) => o.year <= back)) }] : []),
              { label: `Try again from ${h.seat.seat.from}`, run: () => again(deps.getOrders().filter((o) => o.year <= h.seat!.seat.from)) },
            ])
            return
          }
          card.message('The seat is lost', `In ${h.seat?.lostYear ?? h.years} ${seatEndWords(h, end?.extra ?? 0)}: so ends the story of ${seatWords(h)}.${lastWar(h)}${storyEndings(h, prevPause, h.years).map((x) => ` ${x.text}${x.since}`).join('')}`, [
            { label: 'Watch on', run: () => api.stop() },
          ])
          return
        }
        // lane N3: the reigns that ended since the last pause, told first (no ruler changes silently)
        const go = () => { if (cards.length === 0) deps.post({ type: 'seatChoose', orders: [] }); else ask(h, cards, 0, [], first?.live && deps.pastReigns && reignsEnded(h, h.seat!.seat.from, h.years).length > 0 ? deps.pastReigns : null) }
        const ended = reignsEnded(h, prevPause, h.years).filter((r) => (first === null || r.ended <= first.tellUntil) && (Number.isFinite(first?.tellUntil ?? Infinity) || !neverHeld(h, r))) // (a reign's own share link tells it all the same)
        // lane sn0: a realm held for years from behind the throne: the network's ending, told once; play on, or watch the world it made
        // (lane v10house: a game opened again in the year of its ending, by a link or by Continue, tells it too: whatever fell since the card before the live one)
        const D = h.seat?.decisions, before = D ? Math.max(h.seat!.seat.from, ...Array.from(D.year).filter((y) => y < h.years)) : prevPause
        const ruled = netRuled(h, first?.live ? before : prevPause, h.years)
        // merge v6: an ambition won: its own screen, before the year's cards (and before the next ambition is asked for)
        const won = ambitionWon(h, first?.live ? before : prevPause, h.years) // (lane v10house: the same for a throne's ambition)
        const tell = (i: number) => {
          if (i >= ended.length) {
            if (won) {
              const dom = typeof document !== 'undefined' && typeof document.createElement === 'function', page = dom ? document.createElement('div') : undefined
              if (page) { page.className = 'reign-sum'; won.lines.forEach((t, k) => { const x = document.createElement('p'); if (k === 0) x.className = 'reign-best'; x.textContent = t; page.append(x) }) }
              card.message(won.title, page ? '' : won.text, [{ label: 'Continue', run: go }], undefined, page)
            }
            else if (ruled) card.message(ruled.title, ruled.text, [{ label: 'End here, and watch on', run: () => api.stop() }, { label: 'Keep the strings in hand', run: go }])
            else go()
            return
          }
          const sum = reignSummary(h, ended[i], h.years)
          const link = deps.shareLink?.(sum.year)
          const dom = typeof document !== 'undefined' && typeof document.createElement === 'function'
          const extra = dom ? reignNode(sum) : undefined // (lane Y4: rows, not a paragraph)
          if (extra && link) extra.append((() => { const a = document.createElement('a'); a.className = 'seat-share'; a.href = link; a.textContent = 'Share this reign'; a.title = 'A link that replays this reign: the same seat and the same choices'; return a })())
          card.message(`The reign of ${sum.title} ends`, extra ? '' : sum.lines.join(' '), [{ label: 'Continue', run: () => tell(i + 1) }], sum.callbacks, extra)
        }
        tell(0)
      }
      wait = setInterval(watch, scene ? 50 : 200)
    },
    stop() {
      if (!seat) return
      clearWait()
      deps.closeScene?.()
      card.hide()
      seat = null
      readBy = 0
      deps.onUpdate?.(null)
      deps.post({ type: 'seatStop', years: deps.watchYears(lastPause) })
    },
  }
  return api
}
