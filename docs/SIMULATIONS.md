# Simulations on GitHub's machines

The workflow `Simulations` (`.github/workflows/sims.yml`) plays bots' reigns on GitHub's runners. It starts by hand only. The repository is public, so its minutes are free.

## Start

```sh
gh workflow run sims.yml --ref main -f refs=main -f versions=8 -f seed=6001 -f seeds=16
```

| input | meaning | default |
|---|---|---|
| `refs` | branches, tags or commits that play, split by commas | `main` |
| `versions` | link versions: one for each ref, one for all refs, or several for one ref | none |
| `seed`, `seeds` | the first seed and how many | none, 16 |
| `years` | years of a reign; the seat is taken in the year 700 | 300 |
| `preset` | `realistic`, `dramatic`, `off`, or several | `realistic` |
| `players` | `cautious`, `greedy:N` (N = the ambition), `aggressive`, `random`, `always-defer` | `cautious,greedy:0,greedy:1,greedy:5` |

Two versions against each other on the same seeds:

```sh
gh workflow run sims.yml --ref main -f refs=main,lane/new -f versions=8,9 -f seed=6001 -f seeds=16 -f preset=realistic,dramatic
```

Each ref must be pushed, must know its link version, and must have the bots' interface that `scripts/sims/run.ts` uses. The run script is the one of the branch the workflow
is started on (`--ref`). The seeds are cut into jobs, ten at once; a job is stopped after three hours and keeps the reigns it has finished.

## Fetch and join

```sh
gh run list --workflow sims.yml -L 5
gh run watch <run id>
gh run download <run id> -D sims-out            # one directory a job; kept for 14 days
cat sims-out/*/v8-*.jsonl > v8.jsonl            # one file for each version and commit: v<version>-<commit>.jsonl
cat sims-out/*/v8-*.jsonl.skipped 2>/dev/null   # seeds with no realm in the year 700
```

A line is one reign: `seed`, `preset`, `persona`, `v`, `years`, `lost`, `cards` (year, kind, subject, info, words shown), `wars`, `steers`, and `seat` and `o`, which replay it as a link.
The texts of the cards are in `.jsonl.cards`. Before comparing, check that every job is green and that both files have the same seeds: a job that failed leaves fewer lines.

The download comes from `*.blob.core.windows.net`; a workspace whose network settings do not allow that host gets the logs only.

## The same here

```sh
node --import ./scripts/css-register.mjs --experimental-strip-types --no-warnings scripts/sims/run.ts "$PWD" 8 realistic 6001 2 out.jsonl cautious,greedy:1 300
```

The same code, version, preset, seed, player and years give the same line on any machine, `ms` (the time it took) apart. The log ends each reign with
`row <digest>`, a hash of the line without `ms`: compare it with `gh run view <run id> --log | grep ' row '`.
