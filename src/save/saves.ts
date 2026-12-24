// Saves: a game is its link (the world, the rules' version, the seat) and its orders, so a save is that link and the few words its row needs.
// One localStorage key a game (no index to break, two tabs do not overwrite each other's games). Pure but for the Storage it is given.
import { PRESET_URL_KEYS } from '../sim/history/presets.ts'

export const SAVE_PREFIX = 'worldseed.game.'
export interface SavedGame {
  v: 1
  id: string
  /** The run's address: '?seed=…&seat=…&o=…' (RUN_KEYS only). */
  link: string
  created: number
  updated: number
  /** The year reached. */
  year: number
  seed: number
  /** The realm (its id draws its arms) and who rules it. */
  polity: number
  realm: string
  ruler: string
  /** One line of what happened. */
  line: string
  over: boolean
  /** The scenario or daily it is an attempt at (scn=), and how that ended. */
  scn?: string
  result?: 'won' | 'lost'
  /** The card waiting when it was last seen: a reopened game must come back to it. */
  next?: { year: number; cards: number }
  /** A replay came out otherwise once (the world's rules changed under it): this is the game as it was kept. */
  drifted?: true
}
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

/** The address keys that make the run; the rest only steer the page. */
export const RUN_KEYS: readonly string[] = ['seed', 'sub', 'seat', 'c', 'lang', ...PRESET_URL_KEYS, 'scn', 'o']

/** The run part of an address, its keys in one order (the same run is the same text). */
export function runLink(search: string): string {
  const p = new URLSearchParams(search), out = new URLSearchParams()
  for (const k of RUN_KEYS) { const x = p.get(k); if (x !== null && x !== '') out.set(k, x) }
  return `?${out}`
}
const ordersOf = (link: string): string[] => (new URLSearchParams(link).get('o') ?? '').split(';').filter(Boolean)
const baseOf = (link: string): string => { const p = new URLSearchParams(link); p.delete('o'); return `${p}` }
/** b is a, played on (or a itself). */
export function continues(a: string, b: string): boolean {
  if (baseOf(a) !== baseOf(b)) return false
  const x = ordersOf(a), y = ordersOf(b)
  return x.length <= y.length && x.every((o, i) => o === y[i])
}

const text = (x: unknown): x is string => typeof x === 'string'
/** A stored or imported game, or null when it is not one (a broken entry is left out, never an error). */
export function readGame(x: unknown): SavedGame | null {
  const g = x as SavedGame
  if (typeof g !== 'object' || g === null || g.v !== 1 || !text(g.id) || !/^[\w-]{1,64}$/.test(g.id) || !text(g.link) || !g.link.startsWith('?')) return null
  if (!new URLSearchParams(g.link).get('seat')) return null
  const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  return {
    v: 1, id: g.id, link: runLink(g.link), created: n(g.created), updated: n(g.updated), year: n(g.year), seed: n(g.seed), polity: n(g.polity),
    realm: text(g.realm) ? g.realm : 'A realm', ruler: text(g.ruler) ? g.ruler : '', line: text(g.line) ? g.line : '', over: g.over === true,
    ...(text(g.scn) ? { scn: g.scn } : {}), ...(g.result === 'won' || g.result === 'lost' ? { result: g.result } : {}),
    ...(g.next && typeof g.next === 'object' ? { next: { year: n(g.next.year), cards: n(g.next.cards) } } : {}), ...(g.drifted ? { drifted: true as const } : {}),
  }
}

export interface Saves {
  /** False once the device refused to keep a game (storage blocked or full). */
  readonly working: boolean
  /** Newest first. */
  list(): SavedGame[]
  get(id: string): SavedGame | null
  put(g: SavedGame): boolean
  remove(id: string): SavedGame | null
  /** The kept game this link plays on, the longest of them (null: a new game). */
  match(link: string): SavedGame | null
  /** The one Continue opens: the last played that is not over. */
  latest(): SavedGame | null
  /** Every game in one text, and back: how many came in (known ones only when the copy is newer). */
  copy(): string
  bring(text: string): number
}

export function createSaves(store: Store | null): Saves {
  let working = store !== null
  const read = (key: string): SavedGame | null => {
    try { const t = store!.getItem(key); return t === null ? null : readGame(JSON.parse(t)) } catch { return null }
  }
  const api: Saves = {
    get working() { return working },
    list() {
      const out: SavedGame[] = []
      if (store) try {
        for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k?.startsWith(SAVE_PREFIX)) { const g = read(k); if (g) out.push(g) } }
      } catch { working = false }
      return out.sort((a, b) => b.updated - a.updated || (a.id < b.id ? -1 : 1))
    },
    get: (id) => (store ? read(SAVE_PREFIX + id) : null),
    put(g) {
      if (!store) return false
      try { store.setItem(SAVE_PREFIX + g.id, JSON.stringify(g)); working = true; return true } catch { working = false; return false }
    },
    remove(id) {
      const g = api.get(id)
      try { store?.removeItem(SAVE_PREFIX + id) } catch { /* gone with the storage */ }
      return g
    },
    match(link) {
      let best: SavedGame | null = null, n = -1
      for (const g of api.list()) { const k = ordersOf(g.link).length; if (k > n && !g.drifted && continues(g.link, link)) { best = g; n = k } }
      return best
    },
    latest: () => api.list().find((g) => !g.over && !g.drifted) ?? null,
    copy: () => JSON.stringify({ worldseed: 1, games: api.list() }),
    bring(t) {
      let data: unknown
      try { data = JSON.parse(t) } catch { return -1 }
      const d = data as { worldseed?: number; games?: unknown[] }
      if (typeof d !== 'object' || d === null || d.worldseed !== 1 || !Array.isArray(d.games)) return -1
      let n = 0
      for (const x of d.games) { const g = readGame(x); if (!g) continue; const was = api.get(g.id); if ((!was || was.updated < g.updated) && api.put(g)) n++ }
      return n
    },
  }
  return api
}

export const newId = (): string => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`

/** The device's own store, null where the browser gives none. */
export function deviceStore(): Storage | null {
  try { const s = window.localStorage; s.getItem('x'); return s } catch { return null }
}
