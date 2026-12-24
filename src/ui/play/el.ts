export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}
export function button(cls: string, text: string, run: () => void): HTMLButtonElement {
  const b = el('button', cls, text)
  b.type = 'button'
  b.addEventListener('click', run)
  return b
}
let arts = 0
/** Our own generated SVG (heraldry.ts; it takes no text of the player's). Its ids are made this copy's own: a clip path shared with a hidden twin clips nothing. */
export function art(cls: string, svg: string): HTMLElement {
  const e = el('span', cls)
  e.setAttribute('aria-hidden', 'true')
  const k = ++arts
  e.innerHTML = svg.replace(/( id="|url\(#)(\w+)/g, `$1$2-${k}`)
  return e
}
/** Share a text (the share sheet), or copy it; says on the button what happened. */
export async function shareOut(b: HTMLButtonElement, text: string, url?: string): Promise<void> {
  const { platform } = await import('../../platform/index.ts')
  const was = b.textContent
  const say = (t: string) => { b.textContent = t; window.setTimeout(() => (b.textContent = was), 2000) }
  if (navigator.maxTouchPoints > 0 && (await platform.files.share(url ? { text, url } : { text }))) return
  try { await navigator.clipboard.writeText(url ? `${text}\n${url}` : text); say('Copied') } catch { window.prompt('Copy this:', url ? `${text} ${url}` : text) }
}
