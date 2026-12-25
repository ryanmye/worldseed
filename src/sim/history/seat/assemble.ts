// seat: History.seat from the seat state, up to the year assembled (copies: the run goes on).
import { DEFER_OPTIONS, OrderKind, SeatOptionKey } from '../../../contract.ts'
import type { Order, SeatHistory } from '../../../contract.ts'
import type { SeatState } from './state.ts'
import { copySeat } from './state.ts'
import { assembleNetwork } from '../network/assemble.ts' // lane sn0
import { copyStories } from './stories/director.ts' // lane ts0
import { copyTidings } from './quiet.ts' // lane v8a
import { copyRivals } from './rival.ts' // lane Y2
import { copySteers, type SteerState } from './steer.ts' // lane Z1
import { copyBinds, type BindState } from './bind.ts' // lane Z2
import { QUIET_V } from '../presets.ts' // merge v8

/** History.seat at `years`; `orders` the run's orders so far (the Choice records give `chosen`). */
export function assembleSeat(st: SeatState, orders: readonly Order[], years: number, steer: SteerState | null = null, bind: BindState | null = null): SeatHistory {
  const n = st.dYear.length
  const nY = Math.max(0, years - st.opts.from + 1)
  const chosen = new Int8Array(n).fill(-1)
  const deferred = new Uint8Array(n)
  for (const o of orders) {
    if (o.kind !== OrderKind.Choice || o.target === undefined || o.target < 0 || o.year > years) continue
    const d = Math.floor(o.target / 8)
    if (d >= n || st.dYear[d] + 1 !== o.year) continue
    let x = o.target % 8
    if (x === DEFER_OPTIONS.defer) { x = st.dCourt[d]; deferred[d] = 1 } // (a deferral: the cautious court's pick)
    else if (x === DEFER_OPTIONS.reclaim) {
      x = -1
      for (let k = st.optStart[d]; k < st.optStart[d + 1]; k++) if (st.optKey[k] === SeatOptionKey.Reclaim) { x = k - st.optStart[d]; break }
    }
    chosen[d] = x
  }
  return {
    seat: copySeat(st.opts),
    polityAt: Int32Array.from(st.polityAt.slice(0, nY)),
    peopleAt: Int32Array.from(st.peopleAt.slice(0, nY)),
    decisions: {
      count: n,
      year: Int32Array.from(st.dYear), kind: Uint8Array.from(st.dKind), polity: Int32Array.from(st.dPolity), subject: Int32Array.from(st.dSubject), place: Int32Array.from(st.dPlace),
      optStart: Uint32Array.from(st.optStart), optKey: Uint8Array.from(st.optKey),
      orderStart: Uint32Array.from(st.orderStart), orderKind: Uint8Array.from(st.orderKind), orderActor: Int32Array.from(st.orderActor), orderTarget: Int32Array.from(st.orderTarget),
      chosen, divisive: Float32Array.from(st.dDiv), courtPick: Int8Array.from(st.dCourt), deferred,
      info: Int32Array.from(st.dInfo), hud: Float32Array.from(st.hud), heirStart: Uint32Array.from(st.heirStart), heirBorn: Int32Array.from(st.heirBorn), heirFlags: Uint8Array.from(st.heirFlags),
      foeStart: Uint32Array.from(st.foeStart), foePolity: Int32Array.from(st.foePolity), foeRole: Uint8Array.from(st.foeRole), foeStrength: Float32Array.from(st.foeStrength), foeJoin: Float32Array.from(st.foeJoin), foeNear: Uint8Array.from(st.foeNear),
      ...(steer !== null ? { foeCost: Float32Array.from(st.foeCost), foeWin: Float32Array.from(st.foeWin) } : {}), // lane Z1
    },
    ambitionYear: Int32Array.from(st.ambitionYear),
    lostYear: st.lostYear,
    ...(st.net !== null ? { network: assembleNetwork(st.net) } : {}), // lane sn0
    ...(st.ambitionAt !== null ? { ambitionAt: Int32Array.from({ length: nY }, (_, i) => st.ambitionAt![i] ?? 0) } : {}), // merge r5 (absent before link version 5)
    ...(st.stories !== null ? { stories: copyStories(st.stories) } : {}), // lane ts0 (absent before link version 5)
    ...(st.goals !== null ? { goals: st.goals.map((g) => ({ ...g })) } : {}), // lane Y2 (absent before link version 6)
    ...(st.rival !== null ? { rivals: copyRivals(st.rival) } : {}), // lane Y2
    ...(steer !== null ? { steers: copySteers(steer) } : {}), // lane Z1 (absent before link version 7)
    ...(st.outlooks !== null ? { outlooks: st.outlooks.map((x) => ({ ...x, foes: x.foes.slice(), friends: x.friends.slice(), as: { ...x.as }, joined: x.joined && { ...x.joined }, third: x.third && { ...x.third }, ways: x.ways.map((y) => ({ ...y })) })) } : {}), // lane v10b (absent before link version 10)
    ...(st.warWhys.length > 0 ? { warWhys: st.warWhys.map((x) => ({ ...x, causes: x.causes.map((y) => ({ ...y })), ...(x.march ? { march: x.march.map((y) => ({ ...y })) } : {}), ...(x.ally ? { ally: { ...x.ally } } : {}), ...(x.hold ? { hold: x.hold.map((y) => ({ ...y })) } : {}) })) } : {}), // lane words10 (in no hash: hashing.ts UNHASHED)
    ...(st.rules >= QUIET_V ? { rules: st.rules } : {}), // merge v8 (absent before link version 8)
    ...(st.quiet !== null ? { tidings: copyTidings(st.quiet) } : {}), // lane v8a (absent before link version 8)
    ...(bind !== null ? { binds: copyBinds(bind) } : {}), // lane Z2 (absent before link version 7)
  }
}
