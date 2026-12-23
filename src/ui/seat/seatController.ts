// seat: the main-thread side of seat mode (seat-mode §5). It asks the worker for the next pause (worker.ts `seat`,
// `seatChoose`, `seatStop`), swaps each pause's History in (played on from the last pause), waits until the timeline reaches
// the pause year, then shows that year's decision cards one after the other. The choices' orders (decisionOrders: a Choice
// record plus the option's orders, for the next year) go to the URL's o= with the seat in seat= (both with replaceState, as
// nudges are), so a reload replays the same reign.
import { decisionOrders, encodeSeat } from '../../contract.ts'
import type { History, Order, SeatOptions } from '../../contract.ts'
import type { DecisionCard } from './decisionCard.ts'
import { seatEndWords, seatWords } from './seatFormat.ts'
import { warsEnded } from './throne/warEnd.ts' // lane W3
import { reignSummary } from './throne/summary.ts' // lane N3: the reign's end told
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

/** lane W3: the war that took the realm, told on "The seat is lost" ('' when no war ended it). */
function lastWar(h: History): string {
  const S = h.seat
  if (!S || S.lostYear < 0) return ''
  let p = -1
  for (let i = 0; i < S.polityAt.length; i++) if (S.polityAt[i] >= 0) p = S.polityAt[i]
  const r = p >= 0 ? warsEnded(h, p, S.lostYear - 1, S.lostYear).filter((x) => x.result === 'lost').pop() : undefined
  return r ? ` ${r.title}. ${r.text.replace(' The realm did not outlive it.', '')}` : ''
}

export function createSeatController(deps: SeatControllerDeps): SeatController {
  const card = deps.card
  let seat: SeatOptions | null = null
  let lastPause = -1
  let prevPause = -1
  /** The seat realm's reigns that ended in (from, to] (lane N3). */
  function reignsEnded(h: History, from: number, to: number) {
    const S = h.seat
    if (!S || S.seat.kind !== SeatKind.Polity && S.seat.kind !== SeatKind.House) return []
    const mine = new Set(Array.from(S.polityAt).filter((p) => p >= 0))
    return (h.rulers ?? []).filter((r) => mine.has(r.polity) && r.ended > from && r.ended <= to && r.ended >= S.seat.from)
  }
  let wait: ReturnType<typeof setInterval> | null = null
  const clearWait = () => { if (wait !== null) clearInterval(wait); wait = null }

  /** Show cards[i...] of h; then send the orders chosen. */
  function ask(h: History, cards: number[], i: number, chosen: Order[]) {
    if (i >= cards.length) {
      card.message('The court acts', 'Envoys ride and orders go out. The years go on…', null)
      deps.setOrders([...deps.getOrders(), ...chosen])
      deps.post({ type: 'seatChoose', orders: chosen })
      return
    }
    const d = cards[i]
    const place = h.seat!.decisions.place[d]
    card.show(h, d, i + 1, cards.length, (option) => ask(h, cards, i + 1, [...chosen, ...decisionOrders(h, d, option)]), place >= 0 ? () => deps.flyTo(place) : null)
  }

  const api: SeatController = {
    get active() { return seat !== null },
    start(s, cradles, viewFrom) {
      seat = s
      lastPause = viewFrom !== undefined && Number.isFinite(viewFrom) && viewFrom > s.from ? Math.floor(viewFrom) - 1 : s.from
      deps.setUrlParam('seat', encodeSeat(s))
      card.message('Reaching your reign…', `The years up to ${s.from} are told first; the chroniclers sharpen their pens. ${s.kind === 2 ? 'The house' : 'The throne'} is yours from then on.`, null)
      deps.progress(`Reaching your reign (${s.from})…`)
      deps.post({ type: 'seat', seat: s, orders: deps.getOrders(), cradles })
    },
    onPause(h, ms, cards, lost) {
      if (!seat) return
      clearWait()
      deps.progress(null)
      card.hide()
      deps.replaceHistory(h, ms, Math.min(lastPause, h.years))
      prevPause = lastPause
      lastPause = h.years
      deps.onUpdate?.(h)
      // (wait for the timeline to reach the pause, then ask)
      wait = setInterval(() => {
        if (deps.year() < h.years - 1e-6) return
        clearWait()
        if (lost) {
          const end = h.events.filter((e) => e.type === 272).pop()
          card.message('The seat is lost', `In ${h.seat?.lostYear ?? h.years} ${seatEndWords(h, end?.extra ?? 0)}: so ends the story of ${seatWords(h)}.${lastWar(h)}`, [
            { label: 'Watch on', run: () => api.stop() },
          ])
          return
        }
        // lane N3: the reigns that ended since the last pause, told first (no ruler changes silently)
        const go = () => { if (cards.length === 0) deps.post({ type: 'seatChoose', orders: [] }); else ask(h, cards, 0, []) }
        const ended = reignsEnded(h, prevPause, h.years)
        const tell = (i: number) => {
          if (i >= ended.length) { go(); return }
          const sum = reignSummary(h, ended[i], h.years)
          const link = deps.shareLink?.(sum.year)
          const extra = typeof document !== 'undefined' && link ? (() => { const a = document.createElement('a'); a.className = 'seat-share'; a.href = link; a.textContent = 'Share this reign'; a.title = 'A link that replays this reign: the same seat and the same choices'; return a })() : undefined
          card.message(`The reign of ${sum.title} ends`, sum.lines.join(' '), [{ label: 'Continue', run: () => tell(i + 1) }], sum.callbacks, extra)
        }
        tell(0)
      }, 200)
    },
    stop() {
      if (!seat) return
      clearWait()
      card.hide()
      seat = null
      deps.onUpdate?.(null)
      deps.post({ type: 'seatStop', years: deps.watchYears(lastPause) })
    },
  }
  return api
}
