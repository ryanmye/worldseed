// network (lane sn0): the network's panel as DOM: on the decision screen in place of the Authority meter, and in the dashboard.
import type { NetPanel } from './words.ts'

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
export function networkPanel(p: NetPanel): HTMLElement {
  const box = el('div', 'net-panel')
  const row = (label: string, ...rest: (HTMLElement | string)[]): void => { const r = el('div', 'net-row'); const v = el('span', 'net-value'); v.append(...rest); r.append(el('span', 'net-label', label), v); box.append(r) }
  row('Purse', el('strong', '', p.coin), el('span', p.losing ? 'net-bad' : 'net-dim', ` ${p.flow}`))
  const bar = el('span', 'net-bar')
  bar.setAttribute('role', 'meter')
  bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.round(p.exposure)))
  bar.setAttribute('aria-label', `Exposure ${p.exposureText}`)
  const fill = el('span', `net-fill${p.exposure >= 50 ? ' net-hot' : ''}`)
  fill.style.width = `${p.exposure.toFixed(0)}%`
  bar.append(fill, el('span', 'net-mark'))
  row(p.realm ? `Exposure in ${p.realm}` : 'Exposure', bar, el('span', p.exposure >= 50 ? 'net-bad' : 'net-dim', p.exposureText))
  if (p.realm) {
    const off = el('span', 'net-offices')
    for (const o of p.offices) off.append(el('span', `net-office${o.ours ? ' ours' : ''}`, `${o.ours ? '● ' : '○ '}${o.name}`))
    row('Offices', off, el('span', 'net-dim', p.officesText))
  }
  row('There', p.houses, ...(p.low ? [el('span', 'net-dim', ` ${p.low}`)] : []))
  for (const o of p.others) row('Elsewhere', o)
  return box
}
