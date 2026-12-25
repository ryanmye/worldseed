// The first job of sims.yml: reads the form from the environment, names each ref's commit and writes the matrix to GITHUB_OUTPUT (or prints it).
//   REFS=main VERSIONS=8 SEED=1 SEEDS=2 YEARS=300 PRESET=realistic PLAYERS=cautious node --experimental-strip-types scripts/sims/matrix.ts
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { planJobs } from './plan.ts'

const env = (k: string) => process.env[k] ?? ''
/** The commit of a branch, a tag or a hash of this repository. */
function shaOf(ref: string): string {
  for (const r of [`refs/remotes/origin/${ref}`, `refs/tags/${ref}`, ref]) {
    try { return execFileSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${r}^{commit}`], { encoding: 'utf8' }).trim() } catch { /* the next form */ }
  }
  throw new Error(`refs: no branch, tag or commit ${JSON.stringify(ref)}`)
}
try {
  const jobs = planJobs({ refs: env('REFS'), versions: env('VERSIONS'), seed: env('SEED'), seeds: env('SEEDS'), years: env('YEARS'), preset: env('PRESET'), players: env('PLAYERS') }, shaOf)
  for (const j of jobs) console.log(`${j.name}: ${j.count} seeds`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `jobs=${JSON.stringify(jobs)}\n`)
} catch (e) {
  console.error((e as Error).message)
  process.exit(1)
}
