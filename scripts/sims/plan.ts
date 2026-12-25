// The plan of a "Simulations" run on GitHub (.github/workflows/sims.yml): the form's texts checked, and cut into jobs. Pure; see docs/SIMULATIONS.md.
// An arm is one git ref played at one link version. The seeds of an arm are cut into chunks; one chunk is one job of the matrix.

export interface PlanInput { refs: string; versions: string; seed: string; seeds: string; years: string; preset: string; players: string }
export interface Arm { ref: string; version: number }
export interface Job { name: string; file: string; sha: string; version: number; first: number; count: number; years: number; presets: string; players: string }

/** At most this many jobs run at once (max-parallel in sims.yml); GitHub allows 256 jobs in one matrix. */
export const AT_ONCE = 10, MOST_JOBS = 256
/** What one reign of 300 years is planned at, in seconds (18 to 32 measured), and how long a job is planned to take at most; its timeout is far above. */
const REIGN_SECONDS = 45, JOB_SECONDS = 3600
export const PRESETS = ['realistic', 'dramatic', 'off'] as const
const PLAYER = /^(cautious|aggressive|random|always-defer|greedy(:\d{1,2})?)$/
const REF = /^[A-Za-z0-9_][A-Za-z0-9._/-]*$/

const list = (what: string, text: string, ok: (x: string) => boolean): string[] => {
  const xs = text.split(/[\s,]+/).filter(Boolean)
  if (!xs.length) throw new Error(`${what}: nothing given`)
  for (const x of xs) if (!ok(x)) throw new Error(`${what}: ${JSON.stringify(x)} is not allowed`)
  return xs
}
const whole = (what: string, text: string, min: number, max: number): number => {
  const n = /^\d+$/.test(text.trim()) ? Number(text) : NaN
  if (!(n >= min && n <= max)) throw new Error(`${what}: ${JSON.stringify(text)} is not a whole number from ${min} to ${max}`)
  return n
}

/** Refs and versions side by side; a single one of either goes with each of the other. */
export function armsOf(refs: string, versions: string): Arm[] {
  const R = list('refs', refs, (x) => REF.test(x) && !x.includes('..')), V = list('versions', versions, (x) => /^\d{1,3}$/.test(x)).map(Number)
  if (R.length !== V.length && R.length > 1 && V.length > 1) throw new Error(`refs and versions: ${R.length} refs and ${V.length} versions; give as many of each, or one of either`)
  return Array.from({ length: Math.max(R.length, V.length) }, (_, i) => ({ ref: R.length > 1 ? R[i] : R[0], version: V.length > 1 ? V[i] : V[0] }))
}

/** The jobs of a run; `shaOf` names a ref's commit, so that every job of an arm plays the same code. */
export function planJobs(input: PlanInput, shaOf: (ref: string) => string): Job[] {
  const arms = armsOf(input.refs, input.versions)
  const first = whole('first seed', input.seed, 0, 2 ** 31), seeds = whole('number of seeds', input.seeds, 1, 5000), years = whole('years', input.years, 1, 2000)
  const presets = list('preset', input.preset, (x) => (PRESETS as readonly string[]).includes(x)), players = list('players', input.players, (x) => PLAYER.test(x))
  const seconds = seeds * presets.length * players.length * REIGN_SECONDS * Math.max(years / 300, 0.2)
  const chunks = Math.min(seeds, Math.max(Math.floor(AT_ONCE / arms.length), Math.ceil(seconds / JOB_SECONDS), 1))
  if (chunks * arms.length > MOST_JOBS) throw new Error(`${chunks * arms.length} jobs: more than ${MOST_JOBS}; ask for fewer seeds`)
  const jobs: Job[] = []
  for (const { ref, version } of arms) {
    const sha = shaOf(ref), file = `v${version}-${sha.slice(0, 7)}`
    for (let c = 0; c < chunks; c++) {
      const from = Math.floor((c * seeds) / chunks), to = Math.floor(((c + 1) * seeds) / chunks)
      jobs.push({ name: `${file}-${first + from}`, file, sha, version, first: first + from, count: to - from, years, presets: presets.join(','), players: players.join(',') })
    }
  }
  if (new Set(jobs.map((j) => j.name)).size !== jobs.length) throw new Error('refs and versions: the same commit and version twice')
  return jobs
}
