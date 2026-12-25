// network (lane sn0): the network's panel as DOM: on the decision screen in place of the Authority meter, and in the dashboard.
import type { NetPanel } from './words.ts'

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const STAGES = [38, 56, 74]
/** What of the houses' line can wait (lane v8c). */
export const QUIET = /^our people cost |listens at court$/
/** The panel. On a phone it is four short lines (seat.css .seat-compact .net-panel): purse and houses, the hunt, the offices, elsewhere. */
export function networkPanel(p: NetPanel): HTMLElement {
  const box = el('div', 'net-panel')
  const row = (cls: string, label: string, ...rest: (HTMLElement | string)[]): void => { const r = el('div', `net-row ${cls}`); const v = el('span', 'net-value'); v.append(...rest); r.append(el('span', 'net-label', label), v); box.append(r) }
  // (lane v8c: what our people cost is in the flow already, and an ear at court that is well: under Details on the decision screen; the dashboard shows all)
  const houses = el('span', 'net-dim net-houses', ' · ')
  p.houses.split('; ').forEach((x, i) => houses.append(QUIET.test(x) ? el('span', 'seat-detail', `; ${x}`) : `${i ? '; ' : ''}${x}`))
  row('net-purse', 'Purse', el('strong', '', p.coin), el('span', p.losing ? 'net-bad' : 'net-dim', ` ${p.flow}`), houses)
  if (p.own) row('net-own', p.own.label, el('strong', p.own.bad ? 'net-bad' : '', p.own.value), el('span', 'net-dim', ` ${p.own.text}`)) // lane v10house
  const bar = el('span', 'net-bar')
  bar.setAttribute('role', 'meter')
  bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.round(p.exposure)))
  bar.setAttribute('aria-label', `Exposure ${p.exposureText}`)
  const fill = el('span', `net-fill net-stage-${p.stage}`)
  fill.style.width = `${p.exposure.toFixed(0)}%`
  bar.append(fill)
  for (const m of STAGES) { const t = el('span', 'net-mark'); t.style.left = `${m}%`; bar.append(t) }
  row('net-hunt', p.realm ? `Exposure in ${p.realm}` : 'Exposure', el('strong', p.stage > 0 ? 'net-bad' : '', p.stageText), bar, el('span', 'net-dim', `${p.exposureText}${p.low ? ` ${p.low}` : ''}`))
  if (p.realm) {
    const off = el('span', 'net-offices')
    for (const o of p.offices) { const e = el('span', `net-office${o.ours ? ' ours' : ''}`, `${o.ours ? '●' : '○'} ${o.name}${o.who ? ` ${o.who}` : ''}`); if (o.mood) e.append(el('em', 'net-bad', ` ${o.mood}`)); off.append(e) }
    row(`net-off${p.offices.some((o) => o.ours) ? '' : ' seat-detail'}`, `Offices, ${p.officesText}`, off)
  }
  const calm = (t: string): boolean => /: exposure \d+; no houses, 0 of 5 offices$/.test(t) // (lane v8c: a realm where nothing of ours is, and nobody looks for us)
  if (p.others.length) row(`net-else${p.others.every(calm) ? ' seat-detail' : ''}`, 'Elsewhere', p.others.join('. '))
  return box
}
