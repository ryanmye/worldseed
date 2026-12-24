# Throne stories, setup lane (lane/ts0)
Base: lane/w3 43e8938, then fast-forwarded to integration/r4 64d1a93 (all seven round-4 lanes; not yet LINK_VERSION 4).
- [x] measured the triggers: runs/ts0/tools/trace.ts (replays W1's cached new2 bot runs, hashes equal) -> runs/ts0/trace/*.json; tools/triggers.py prints the table
- [x] registry and director: src/sim/history/seat/stories/ (types, director, choices, params, index, t02..t24; t04 built, the rest `unbuilt`)
- [x] UI: src/ui/seat/stories.ts, hooks in seatFormat, stakes, callbacks, summary, scenes, glyphs
- [x] bots (personas v13, primer v18, metrics `stories`), tests, REGISTRY, gates (runs/ts0/g5), /home/claude/plans/THRONE_STORIES_SPLIT.md
- [x] A/B, stories off (v=4) and on (v=5): runs/ts0/b4-*, b5-*: 17.4 / 17.8 cards a century Realistic, 17.5 / 17.4 Dramatic
Open: T4's "Keep the palace guard" always ends in a quiet handover (greedy bots take it every time); warEnd.test "A common enemy" fails on integration/r4 too.
The stories are link version 5 (presets.ts STORIES_V; coordinator: round 4 ships as v=4 without them). LINK_VERSION stays 4 here: run them with `--opts '{"presetVersion":5}'` or `v=5` in the address. The merge raises LINK_VERSION to 5 and re-points the tests that name it.
Shared links: `scripts/seat-replays.ts` on this tree and on integration/r4 must print the same lines (v=3 and v=4).
