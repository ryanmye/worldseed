// Merge r5: T21's delay counts the orders due so far, so a link's replay (all its orders known from the start) begins it when live play did.
import { expect, it } from 'vitest'
import { story } from './t21.ts'
import { view } from './courtView.ts'

it('orders of later years do not move the reformer', () => {
  const at = (year: number, orders: number[]) => { const v = view({ year, born: 750, ability: 1.2 }); (v.s as unknown as { orders: object }).orders = { n: orders.length, year: orders, target: orders.map((_, i) => i * 3) }; return v }
  for (let y = 782; y < 800; y++) for (const past of [[], [781], [781, 781], [781, 782, 782]]) {
    const run = (o: number[]) => { try { return JSON.stringify(story.begin(at(y, o))) } catch (e) { return String((e as Error).message) } } // (past the gate the stand-in has no society: that, too, must agree)
    expect(run([...past, 805, 810, 811])).toBe(run(past))
  }
})
