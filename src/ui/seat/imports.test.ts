// The seat's word modules import each other (seatFormat.ts and the throne's files). That is harmless as long as none of them uses the other's
// export while it loads; one that did made the page, or a test, depend on which file came first (link version 6: a table of labels; link
// version 7: an alias in stakes.ts, and a test file that hung). Read from the sources: a value used at a file's top level, outside any function,
// must not come from a file that leads back to it.
import { describe, expect, it } from 'vitest'

const raw = import.meta.glob(['./*.ts', './throne/*.ts', './network/*.ts', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const at = (from: string, to: string): string => { const p = [...from.split('/').slice(0, -1), ...to.split('/')], out: string[] = []; for (const x of p) if (x === '..') out.pop(); else if (x !== '.') out.push(x); return `./${out.join('/')}` }
/** The values each file imports from the seat's other files: name here -> file. */
const imports = (f: string, text: string): Map<string, string> => {
  const m = new Map<string, string>()
  for (const x of text.matchAll(/^import \{([^}]*)\} from '(\.[^']*)'/gm)) { const to = at(f, x[2]); if (to in raw) for (const n of x[1].split(',')) if (!/^\s*type /.test(n) && n.trim()) m.set(n.trim().split(' as ').pop()!.trim(), to) }
  return m
}
function reaches(from: string, to: string, all: Record<string, string>, seen = new Set<string>()): boolean {
  if (from === to) return true
  if (seen.has(from)) return false
  seen.add(from)
  return [...new Set(imports(from, all[from] ?? '').values())].some((x) => reaches(x, to, all, seen))
}
/** Top-level lines of f that use, outside a function, a value of a file that leads back to f. */
function early(f: string, all: Record<string, string>): string[] {
  const out: string[] = []
  let table = false
  const names = [...imports(f, all[f])].filter(([, to]) => reaches(to, f, all)).map(([n]) => n)
  for (const line of all[f].split('\n')) {
    if (/^\S/.test(line)) table = /^(?:export )?(?:const|let) /.test(line) && !/^(?:export )?const \w+(?::[^=]*)? = (?:async )?(?:<[^>]*>)?\([^)]*\)[^=]*=>/.test(line)
    if (!table) continue
    const now = line.replace(/\/\/.*$/, '').split('=>')[0].replace(/'[^']*'|`[^`]*`/g, '')
    for (const n of names) if (new RegExp(`(?:^|[^.\\w]|\\.{3})${n}(?![\\w:])`).test(now.replace(/^(?:export )?(?:const|let) \w+(?::[^=]*)?=/, ''))) out.push(`${f}: ${line.trim().slice(0, 90)}`)
  }
  return out
}

describe('the seat’s modules', () => {
  it('use nothing of each other while they load', () => {
    expect(Object.keys(raw).length).toBeGreaterThan(30)
    expect(Object.keys(raw).flatMap((f) => early(f, raw))).toEqual([])
  })
  it('(the check finds the two that did)', () => {
    const two = { ...raw, './throne/stakes.ts': raw['./throne/stakes.ts'].replace(/^const pct = .*$/m, 'const pct = oddsPct'), './seatFormat.ts': raw['./seatFormat.ts'].replace("import { NET_OPTION_LABEL } from './network/optionLabels.ts'", "import { NET_OPTION_LABEL } from './network/words.ts'") }
    expect(early('./throne/stakes.ts', two)).toHaveLength(1)
    expect(early('./seatFormat.ts', two).length).toBeGreaterThan(0)
  })
})
