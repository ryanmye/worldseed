// Merge v6, after AI play-test #6: an ambition won has its own screen; a story's ending is true in the year it is told; a scene's cost says what it counts.
import { describe, expect, it } from 'vitest'
import { AmbitionKind, DecisionKind, decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { generateWorld, simulateHistory } from '../../../sim/index.ts'
import { pickSeat, runBot, type BotRun } from '../../../bots/headless.ts'
import { personaOf } from '../../../bots/personas.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { storyEndings } from '../stories.ts'
import { ambitionWon } from './ambitionWon.ts'
import { callbacksAt } from './callbacks.ts'
import { reignAt } from './heirs.ts'
import { rulerTitle } from './callbacks.ts'
import { sceneWords, scenesOf } from './scenes.ts'

const opts = resolveRun('realistic', { presetVersion: 6 }).historyOptions
const ULE = '902:choice:1:0;902:choice:1:9;902:fortify:302;906:choice:1:17;906:choice:1:24;906:ally:4:0;907:choice:1:32;907:levy:4;908:choice:1:40;908:ally:4:6;921:choice:1:48;921:war:4:1;925:choice:1:57;928:choice:1:64;928:placate:4;928:choice:1:73;936:choice:1:80;936:levy:4;941:choice:1:88;941:march:4:111;946:choice:1:96;946:choice:1:107;956:choice:1:112;956:commission:4:272;958:choice:1:120;958:war:4:1;959:choice:1:128;959:borrow:4;968:choice:1:136;968:commission:4:272;971:choice:1:146'
const runs = new Map<string, Promise<BotRun>>()
const bot = (seed: number, who: string, span: number): Promise<BotRun> => {
  const k = `${seed}|${who}`
  if (!runs.has(k)) runs.set(k, runBot({ seed, seat: pickSeat(seed, 700, opts), persona: personaOf(who).persona, span, historyOptions: opts }))
  return runs.get(k)!
}
const each: [number, string][] = [[1234, 'greedy:0'], [42, 'greedy:1'], [61343, 'always-defer']]

describe('merge v6: said as it is', () => {
  it('an ambition won is told once, on a screen of its own, before the next is asked for', async () => {
    let won = 0
    for (const [seed, who] of each) {
      const r = await bot(seed, who, 300), h = r.history, S = h.seat!, last = r.cards[r.cards.length - 1].model.year
      S.seat.ambitions!.forEach((kind, i) => {
        const y = S.ambitionYear![i]
        if (y < 0 || y > last) return
        won++
        const w = ambitionWon(h, y - 1, y)!, told = r.messages.filter((m) => m.title === w.title && m.text.includes(` in ${y}`))
        expect(told.length, `${seed} ${who} ${y}`).toBe(1)
        expect(w.text).not.toMatch(/undefined|NaN|\.\.|  /)
        const next = r.cards.find((c) => S.decisions.kind[c.model.d] === DecisionKind.Ambition && c.model.year > y)
        if (next) expect(told[0].t).toBeLessThanOrEqual(next.t)
        // (and no longer as one line among the news)
        for (const c of r.cards) expect(c.model.news.join(' ')).not.toMatch(/an ambition is achieved/)
        if (kind === AmbitionKind.Endure) expect(w.text).toMatch(/^One house has kept the throne for 100 years\./)
      })
    }
    expect(won).toBeGreaterThan(1)
  }, 900000)

  it('an ending that says who has the throne names the one who has it when it is told', async () => {
    let throned = 0, passed = 0
    // (the play-tester's own reign: Luma was crowned in 972 and died in 973, the year the card told that he had the throne)
    const ule = simulateHistory(generateWorld(7702, { subdivisions: 48 }), { ...opts, years: 1000, seat: decodeSeat('polity:4:900')!, orders: decodeOrders(ULE) })
    for (const h of [ule, ...(await Promise.all(each.map(([seed, who]) => bot(seed, who, 300)))).map((r): History => r.history)]) {
      for (const run of h.seat!.stories!) if (run.end >= 0) for (const to of [run.end, run.end + 3, run.end + 40]) {
        if (to > h.years) continue
        const e = storyEndings(h, run.end - 1, to).find((x) => x.d === run.cards[run.cards.length - 1]?.d)
        if (!e || !/(?:has|have) the throne|is on the throne|has it now|new court|sits beside it/.test(e.text)) continue
        throned++
        const now = reignAt(h, run.polity, to), changed = h.rulers!.some((x) => x.polity === run.polity && x.acceded > run.end && x.acceded <= to)
        if (changed) passed++
        expect(e.since !== '').toBe(changed)
        if (changed && now && now.acceded > run.end) expect(e.since).toMatch(new RegExp(`${rulerTitle(now)} has the throne now|others have come`))
        expect(callbacksAt(h, to, run.end - 1, 60, 99).some((c) => c.text === e.text + e.since)).toBe(true)
      }
    }
    expect(throned).toBeGreaterThan(1)
    expect(passed).toBeGreaterThan(0)
  }, 900000)

  it('a scene says what its cost counts', async () => {
    let n = 0
    for (const [seed, who] of each) { const h = (await bot(seed, who, 300)).history; for (const s of scenesOf(h, h.years)) { const c = sceneWords(h, s, h.years).rows.find((r) => r.label === 'The cost'); if (c) { n++; expect(c.text).toMatch(/^(Killed, wounded, taken or scattered|Sunk, taken or scattered): (none|fewer than 10|some [\d,]+) of our [\d,]+ (men|ships), (none|fewer than 10|some [\d,]+) of their [\d,]+\.$/) } } }
    expect(n).toBeGreaterThan(2)
  }, 900000)
})
