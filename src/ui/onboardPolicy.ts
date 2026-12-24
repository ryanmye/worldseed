// Onboarding policies without the DOM (ui/onboard.ts re-exports them; onboard.test.ts tests them in Node).

/** Whether Follow the story starts on, from the address (`follow=`) and whether this is a first visit. */
export function followByDefault(params: URLSearchParams, firstVisit: boolean): boolean {
  const f = params.get('follow')
  if (f === '1' || f?.startsWith('realm:')) return true // (lane N4d: follow=realm:<id> follows one realm)
  if (f === '0') return false
  // links that open somewhere particular keep their own camera and pace
  for (const k of ['seat', 'cmp', 'fly', 'select', 'polity', 'year', 'lon', 'lat']) if (params.has(k)) return false
  return firstVisit
}

/** lane W7: on a phone the first history shows once this much of it is told. */
export const PHONE_FIRST_YEARS = 500

/**
 * The years of the first history to simulate and show before the rest (the worker's firstYears; the longer run of the same
 * world is then swapped in while the first plays), undefined to wait for all of it. Everywhere a run past 2000 years shows
 * its first 2000. On a phone any run shows its first 500: the sim is the wait there, and its early centuries take a small
 * part of it. `whole`: the address names something the early years may not have (a comparison, a realm, a town).
 */
export function firstRunYears(o: { years: number; phone: boolean; startYear: number; whole: boolean }): number | undefined {
  if (o.phone && !o.whole && o.startYear < PHONE_FIRST_YEARS && o.years > PHONE_FIRST_YEARS) return PHONE_FIRST_YEARS
  return o.years > 2000 ? 2000 : undefined
}

// ---------- the start page's play paths ----------

export const PlayPath = { Watch: 'watch', Explore: 'explore', Rule: 'rule', /** lane N3: the second curated throne */ Old: 'old', /** lane N4d: Watch, following one realm */ Realm: 'realm', /** merge v6: the shadow network */ Network: 'network' } as const
export type PlayPath = (typeof PlayPath)[keyof typeof PlayPath]

export interface PlayPathSpec {
  path: PlayPath
  label: string
  hint: string
  /** The page's main button (submitted by Enter in a field). */
  primary?: boolean
  /** lane N4d: a smaller second choice under the button ("or follow one realm"). */
  alt?: { path: PlayPath; label: string; hint: string }
}

export const PLAY_PATHS: readonly PlayPathSpec[] = [
  { path: PlayPath.Watch, label: 'Watch history unfold', hint: 'The camera follows the great events: some seven minutes for 2,000 years', primary: true, alt: { path: PlayPath.Realm, label: 'or follow one realm', hint: 'The camera stays with one realm, the greatest of this world: its rulers, towns, battles and troubles, the small events too' } },
  { path: PlayPath.Rule, label: 'Rule a kingdom', hint: 'Take a throne and decide: heirs, wars, revolts' },
  { path: PlayPath.Old, label: 'Keep an old great power alive', hint: 'A realm of five centuries, its overlord ready to swallow it whole: can you save it?' },
  { path: PlayPath.Network, label: 'Run a secret network', hint: 'An old merchant house, and a door behind its shop: win a court’s officials one by one, and stay unseen' },
  { path: PlayPath.Explore, label: 'Explore freely', hint: 'Turn the globe yourself; history plays in the background' },
]

/**
 * Rule a kingdom: the seat link it opens. Merge v6 (AI play-test #6: seed 61343's Tidu, the throne until then, has only free towns for
 * rivals and saw no war with a realm in 100 years): seed 3's Seimilas from 700, 41 towns under a king of thirteen, whose neighbour wants
 * back the town taken in 681. Six bots over 150 years, both presets: no throne lost in 12 reigns, a war within 20 years in 10 and an
 * ambition met in 11 (runs/merge-v6/ab4). Links made before keep their own throne (seed= and seat= name it).
 */
export const THRONE_START = { seed: 3, seat: 'polity:1:700' }
/**
 * lane N3: "Keep an old great power alive" (ui-additions, owner-approved). lane N3b: seed 1's Uhulaun (Dramatic),
 * founded in 510, a vassal of Glakul whose overlord could take it whole within a few years (the looming Overlord card is its
 * first card). Lane W3: from 1094, was 1080: since the battles merge (R5) Glakul stands near enough to take it only from 1095, so
 * the seat from 1080 met the plain Overlord card first and the warning 15 years in (AI play-test #4). Links made before keep
 * their own year (seat= names it). Seed 7's Thotakor from 995 (lane N3) was lost to the N5 battles merge: in the Dramatic history it is conquered
 * in 981, so that seat was dead at its year (0 cards). The bots (runs/n3b/oldcand): cautious and greedy survive 300 years 4
 * of 7, random 2 of 4, a court left to decide (always-defer) falls in 85 years. n3b.test.ts checks the seat is alive at its
 * year with its first card, so a merge that changes the Dramatic history fails there first.
 * Merge v6: the start names its own ambition (Endure: "can you save it?"), so no card asks for one before the warning.
 */
export const OLD_POWER_START = { seed: 1, seat: 'polity:1:1094:amb=0' }

/**
 * Merge v6: "Run a secret network" (link version 6, Realistic): the shadow network's curated start, a town and a year. Seed 2024's Luta from 1000
 * was AI play-test #6's (won in 1045).
 */
export const NETWORK_START = { seed: 2024, seat: 'network:8:1000' }

/** The address of the Rule a kingdom path (keeps `keep` parameters of the page, e.g. preset=). */
export function throneUrl(from: URL, keep: readonly string[] = ['preset', 'lang']): URL {
  const url = new URL(from.href)
  url.search = ''
  url.searchParams.set('seed', String(THRONE_START.seed))
  url.searchParams.set('seat', THRONE_START.seat)
  for (const k of keep) {
    const v = from.searchParams.get(k)
    if (v !== null) url.searchParams.set(k, v)
  }
  return url
}

