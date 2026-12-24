# Throne stories, setup lane (lane/ts0)
Base: lane/w3 43e8938, then fast-forwarded to integration/r4 64d1a93 (all seven round-4 lanes; not yet LINK_VERSION 4).
- [x] measured the triggers: runs/ts0/tools/trace.ts (replays W1's cached new2 bot runs, hashes equal) -> runs/ts0/trace/*.json; tools/triggers.py prints the table
- [x] registry and director: src/sim/history/seat/stories/ (types, director, choices, params, index, t02..t24; t04 built, the rest `unbuilt`)
- [x] UI: src/ui/seat/stories.ts, hooks in seatFormat, stakes, callbacks, summary, scenes, glyphs
- [ ] bots (personas v13, primer v18, metrics), tests, play check with the harness, REGISTRY, gates, /home/claude/plans/THRONE_STORIES_SPLIT.md
Run stories before the version bump with `--opts '{"presetVersion":4}'`. Not touched on purpose: presets.ts, hashBase.ts, scripts/g0.ts, seat/params.ts (the merge agent's).
