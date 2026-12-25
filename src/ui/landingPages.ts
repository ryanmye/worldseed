// The start page's pages and sheets, by the address's hash: Home (none), #modes, #modes/trouble, #modes/games, #about are pages;
// #modes/today and #modes/trouble/<start> are sheets over their page. Every step is an entry of the browser's history, so back,
// forward, reload and links work; closing a sheet (or Back) goes back when the player came from the page, else up to its parent.

export interface Pages {
  /** A page at `hash` ('' is Home), under the tab `tab`. */
  page(hash: string, tab: string, node: HTMLElement): void
  /** A sheet at `hash` over its parent page, filled each time it opens. */
  sheet(hash: string, fill: (box: HTMLElement) => void): void
  /** A real link to `hash`, followed without a load. */
  link(cls: string, hash: string, text?: string): HTMLAnchorElement
  /** Back to where the player came from, or up. */
  up(): void
  /** Show what the address asks for; `hash` puts another in its place first (a shared day's link). */
  start(hash?: string): void
  /** Home under the leaving page (the hand-over to the app), and the end of listening. */
  leave(): void
  /** The page shown ('' for Home). */
  readonly at: string
}

export function createPages(root: HTMLElement, onPage: (hash: string) => void): Pages {
  const pages = new Map<string, { tab: string; node: HTMLElement }>()
  const sheets = new Map<string, (box: HTMLElement) => void>()
  const links: HTMLAnchorElement[] = []
  const scrolls = new Map<string, number>()
  let at = '', open = '', started = false
  const restoration = window.history.scrollRestoration
  window.history.scrollRestoration = 'manual'

  const dialog = document.createElement('dialog')
  dialog.className = 'landing-sheet'
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'landing-link landing-sheet-close'
  close.textContent = 'Close'
  close.addEventListener('click', () => dialog.close())
  const box = document.createElement('div')
  box.className = 'landing-sheet-box'
  dialog.append(box, close)
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })
  // (Close, Esc, a press beside the sheet: the address follows; when the address closed it, `open` is empty already)
  dialog.addEventListener('close', () => { if (open) up() })
  root.append(dialog)

  const href = (hash: string) => window.location.pathname + window.location.search + (hash ? `#${hash}` : '')
  const parentOf = (hash: string) => (hash.includes('/') ? hash.slice(0, hash.lastIndexOf('/')) : '')
  function wanted(): string {
    let h = window.location.hash.slice(1)
    while (h && !pages.has(h) && !sheets.has(h)) h = parentOf(h)
    return h
  }
  function show(fresh: boolean) {
    const hash = wanted(), fill = sheets.get(hash), page = fill ? parentOf(hash) : hash
    if (page !== at || !started) {
      if (started) scrolls.set(at, window.scrollY)
      at = page
      for (const [h, p] of pages) p.node.hidden = h !== page
      const tab = pages.get(page)?.tab
      for (const a of links) if (a.dataset.tab !== undefined) { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') }
      window.scrollTo(0, fresh ? 0 : scrolls.get(page) ?? 0)
      onPage(page)
    }
    if (open !== hash || !fill) {
      open = ''
      if (dialog.open) dialog.close()
    }
    if (fill && !dialog.open) {
      open = hash
      box.replaceChildren()
      fill(box)
      dialog.showModal()
    }
  }
  function go(hash: string) {
    if (hash === window.location.hash.slice(1)) return
    window.history.pushState({ landing: 1 }, '', href(hash))
    show(true)
  }
  function up() {
    if ((window.history.state as { landing?: number } | null)?.landing) return window.history.back()
    window.history.replaceState(null, '', href(parentOf(wanted())))
    show(false)
  }
  const popped = () => show(false)
  return {
    page: (hash, tab, node) => { node.hidden = hash !== at; pages.set(hash, { tab, node }) },
    sheet: (hash, fill) => void sheets.set(hash, fill),
    link(cls, hash, text = '') {
      const a = document.createElement('a')
      a.className = cls
      a.href = href(hash)
      a.textContent = text
      a.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        go(hash)
        // (a page under a tab: its title is read out, and the keyboard goes on from there)
        if (a.dataset.tab === undefined && !dialog.open) pages.get(at)?.node.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
      })
      links.push(a)
      return a
    },
    up,
    start(hash) {
      if (hash !== undefined) window.history.replaceState(null, '', href(hash))
      show(true)
      started = true
      window.addEventListener('popstate', popped)
    },
    leave() {
      window.removeEventListener('popstate', popped)
      window.history.scrollRestoration = restoration
      open = ''
      if (dialog.open) dialog.close()
      for (const [h, p] of pages) p.node.hidden = h !== ''
      if (at !== '') window.scrollTo(0, 0)
      at = ''
    },
    get at() { return at },
  }
}
