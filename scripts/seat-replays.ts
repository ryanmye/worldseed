// Seated replays of kept links (docs/bots/seat-links.json: bot reigns of 160 to 305 years, v=3 to v=7; at v=6 also three shadow networks, at v=7 two), one hash a line, to show that a change
// leaves shared throne links alone: run it on this tree and on the tree before the change, and compare.
// The lines of the last release are in docs/bots/seat-links.hashes.txt.
//   node --import ./scripts/css-register.mjs --experimental-strip-types --no-warnings scripts/seat-replays.ts [--src <other tree>] [--v 4]
import { readFileSync } from 'node:fs'

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : undefined }
const src = arg('src') ?? new URL('..', import.meta.url).pathname, only = arg('v')
const { decodeSeat, decodeOrders } = await import(`${src}/src/contract.ts`)
const { generateWorld, simulateHistory } = await import(`${src}/src/sim/index.ts`)
const { hashAll } = await import(`${src}/src/sim/history/seat/hashing.ts`)
const { resolveRun } = await import(`${src}/src/bots/presets.ts`)
const links = JSON.parse(readFileSync(new URL('../docs/bots/seat-links.json', import.meta.url), 'utf8')) as { v: number; preset: string; seed: number; years: number; seat: string; o: string }[]
for (const l of links) {
  if (only && l.v !== Number(only)) continue
  const h = simulateHistory(generateWorld(l.seed, { subdivisions: 48 }), { ...resolveRun(l.preset, { presetVersion: l.v }).historyOptions, years: l.years, seat: decodeSeat(l.seat)!, orders: decodeOrders(l.o) })
  console.log(`v=${l.v} ${l.preset} ${l.seed} to ${l.years}: ${hashAll(h)} cards ${h.seat!.decisions.count}${h.seat!.stories ? ` STORIES ${h.seat!.stories.length}` : ''}`)
}
