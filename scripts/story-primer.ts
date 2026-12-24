// Throne stories: writes the primer's and the personas' entries of the stories in play into docs/PLAYER_PRIMER.md and
// docs/bots/PERSONAS.md, between their markers, from each story's own file (sim/history/seat/stories/tNN.ts), so that story lanes
// never edit a shared document. The merge agent runs it once the lanes are in.
//   node --experimental-strip-types scripts/story-primer.ts [--write]     (without --write: exits 1 when a document is out of date)
import { readFileSync, writeFileSync } from 'node:fs'
import { STORIES } from '../src/sim/history/seat/stories/index.ts'

const ready = STORIES.filter((x) => x.ready)
const wrap = (t: string): string => {
  const out: string[] = []
  let line = '-'
  for (const w of t.split(/\s+/)) { if (line.length + w.length + 1 > 118) { out.push(line); line = ' ' } line += ' ' + w }
  return [...out, line].join('\n')
}
let stale = false
for (const [file, of] of [['docs/PLAYER_PRIMER.md', (x: (typeof ready)[number]) => x.primer], ['docs/bots/PERSONAS.md', (x: (typeof ready)[number]) => `**T${x.id} (${x.key}).** ${x.persona}`]] as const) {
  const path = new URL(`../${file}`, import.meta.url), text = readFileSync(path, 'utf8')
  const next = text.replace(/<!-- stories:begin -->[\s\S]*?<!-- stories:end -->/, () => `<!-- stories:begin -->\n${ready.map((x) => wrap(of(x))).join('\n')}\n<!-- stories:end -->`)
  if (next === text) continue
  stale = true
  if (process.argv.includes('--write')) { writeFileSync(path, next); console.log('wrote', file) } else console.log('out of date:', file)
}
if (stale && !process.argv.includes('--write')) process.exit(1)
