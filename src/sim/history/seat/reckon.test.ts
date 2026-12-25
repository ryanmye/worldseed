// lane v10b: one reckoning over all the realm's wars (seat/reckon.ts). It reads and never touches: with it the run is the run it was.
import { describe, expect, it } from 'vitest'
import { decodeOrders, decodeSeat } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { resolveRun } from '../../../bots/presets.ts'
import { generateWorld, simulateHistory } from '../../index.ts'
import { RECKON_V } from '../presets.ts'
import { COUNTED, nextStep, odds } from './reckon.ts'

/** All fronts alike but for one figure of the row (reckon.ts facts). */
const row = (o: Partial<Record<number, number>>): number[] => Array.from({ length: COUNTED }, (_, i) => o[i] ?? (i === 0 ? 1 : 0))

describe('the odds of all our wars', () => {
  it('rise with our strikes and fall with theirs, and leave room for a war that settles nothing', () => {
    const even = odds(row({})), ours = odds(row({ 1: 0.7, 3: 1 })), theirs = odds(row({ 2: 0.7, 4: 0.9 }))
    expect(ours.win).toBeGreaterThan(even.win)
    expect(ours.cost).toBeLessThan(even.cost)
    expect(theirs.win).toBeLessThan(even.win)
    expect(theirs.cost).toBeGreaterThan(even.cost)
    for (const x of [even, ours, theirs]) { expect(x.win + x.cost).toBeLessThanOrEqual(0.97 + 1e-9); expect(Math.min(x.win, x.cost)).toBeGreaterThan(0) }
  })
  it('realms declare wars of their own in years that divide by ten', () => {
    expect([nextStep(730), nextStep(731), nextStep(739)]).toEqual([730, 740, 740])
  })
  it('link version 10 fights the same wars as version 9, and tells more of them', () => {
    const world = generateWorld(6002, { subdivisions: 48 }), seat = decodeSeat('polity:1:700:amb=1')!, orders = decodeOrders('702:choice:7:0;702:cede:1:39;702:choice:7:10;708:choice:7:17;715:choice:7:24;715:march:1:138;721:choice:7:33;721:war:1:3;723:choice:7:42;723:hire:1:3;725:choice:7:48;725:recall:1;728:choice:7:57;728:choice:7:66;728:purge:1;729:choice:7:74;735:choice:7:80;735:commission:1:23;736:choice:7:88;736:cede:1:14;740:choice:7:97;740:designate:1:704;743:choice:7:106;747:choice:7:112;747:march:1:101;751:choice:7:120;751:choice:7:128;751:war:1:0;752:choice:7:137;752:terms:1:4;753:choice:7:147;754:choice:7:153;754:levy:1;758:choice:7:160;758:buypeace:1:138;765:choice:7:168;765:commission:1:23;771:choice:7:177;771:commission:1:23;771:levy:1;772:choice:7:184;772:march:1:30;780:choice:7:192;780:placate:1;784:choice:7:200;784:designate:1:777;788:choice:7:208;788:war:1:0;789:choice:7:216;790:choice:7:227')
    const run = (presetVersion: number): History => simulateHistory(world, { ...resolveRun('realistic').historyOptions, presetVersion, years: 791, seat, orders })
    const a = run(RECKON_V - 1), b = run(RECKON_V)
    expect(a.seat!.outlooks).toBeUndefined()
    const X = b.seat!.outlooks!
    expect(X.length).toBeGreaterThan(0)
    expect(X.some((x) => x.target < 0)).toBe(true)
    for (const x of X) {
      expect(x.foes.length).toBeGreaterThan(0)
      if (x.joined) { expect(x.joined.win).toBeLessThanOrEqual(x.as.win); expect(x.joined.cost).toBeGreaterThanOrEqual(x.as.cost); expect(x.friends.length).toBeGreaterThan(0) }
    }
    // (what the cards tell apart: the rows of the reckoning, the two chances of a target, and the version's own number)
    const same = (h: History) => { const { outlooks: _o, rules: _r, decisions, ...seat } = h.seat!, { foeCost: _c, foeWin: _w, ...D } = decisions; return { seat, D, wars: h.wars, events: h.events, polity: h.polity, population: h.population } }
    expect(same(b)).toEqual(same(a))
  }, 900_000)
})
