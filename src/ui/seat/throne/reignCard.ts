// lane Y4: a reign's summary on screen (summary.ts has the words): the best moment first, then the reign in a line, what else it
// saw, and its choices one to a row, the few that moved most at once and the rest a tap away.
import type { ReignRow, ReignSummary } from './summary.ts'

/** The choices shown at once. */
export const ROWS_SHOWN = 5

/** The rows shown at once (the weightiest, in order of year) and the rest. */
export function splitRows(rows: readonly ReignRow[], max = ROWS_SHOWN): { first: ReignRow[]; rest: ReignRow[] } {
  if (rows.length <= max + 1) return { first: [...rows], rest: [] }
  const keep = new Set([...rows].sort((a, b) => b.weight - a.weight || a.years[0] - b.years[0]).slice(0, max))
  return { first: rows.filter((x) => keep.has(x)), rest: rows.filter((x) => !keep.has(x)) }
}

export function reignNode(s: ReignSummary): HTMLElement {
  const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e }
  const box = el('div', 'reign-sum')
  if (s.best) box.append(el('p', 'reign-best', s.best))
  box.append(el('p', 'reign-span', s.reign))
  for (const t of s.also) box.append(el('p', 'reign-also', t))
  const list = (rows: readonly ReignRow[]) => {
    const ul = el('ul', 'reign-rows')
    for (const x of rows) {
      const li = el('li', '')
      const what = el('span', 'reign-what')
      what.append(el('strong', '', x.what), ...(x.came ? [el('span', 'reign-came', x.came)] : []))
      const yr = el('span', 'reign-year', x.years.length > 1 ? `${x.years[0]} ×${x.years.length}` : String(x.years[0]))
      if (x.years.length > 1) yr.title = x.years.join(', ')
      li.append(yr, what)
      ul.append(li)
    }
    return ul
  }
  if (s.rows.length) {
    const { first, rest } = splitRows(s.rows)
    box.append(el('div', 'reign-head', 'What you chose'), list(first))
    if (rest.length) {
      const more = el('details', 'reign-more')
      more.append(el('summary', '', `${rest.length} smaller choices`), list(rest))
      box.append(more)
    }
  } else if (!s.best && !s.callbacks.length) box.append(el('p', 'reign-also', 'No matter of this reign came to you.'))
  return box
}
