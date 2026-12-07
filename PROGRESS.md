# Lane R5 progress (battle mechanics from battles-fiction §2/§3)

Worktree /home/claude/wsx-r5, branch lane/r5 from origin/main 30e3fe5. Runs: /home/claude/runs/r5/. Screens: /home/claude/eval/r5/.
Tools (outside the repo): /home/claude/r5-tools/ (probe.ts, measure.ts, measure-all.sh, mohu.ts).

## Steps
- [x] 0 setup (worktree, npm ci)
- [x] 1 Mohu: seed 22137 dramatic (lang=1) 2001, battle 1272: r 9.03, x 82 -> rain x^(3/4) 27.3, U 0.972: fortune, rain tripled the upset chance. rainCap switch; Battles.pWin; "Decided by: fortune"; proportional blocks
- [x] 2 course stream + Commanders.trait (traits switch)
- [x] 3 relief two-phase join (relief switch) + third block group + captions/Why
- [x] 4 mid-battle defection (defect switch)
- [x] 5 recall in victory (recall switch) + Recall card (DecisionKind 114, OrderKind 136, SeatOptionKey 128/129), primer v12, personas v8
- [x] 6 measurement: /home/claude/r5-tools/measure-all.sh -> /home/claude/runs/r5/measure.jsonl (configs base, all, each switch, r4, dbase/dall); analyse: node --experimental-strip-types /home/claude/r5-tools/analyse.ts. Realism noise check: every switch passes alone except traits (gibrat1000.beta); r4 (no traits) 0.400 ok; all 0.359 ok. Dramatic sanity ok.
- [x] 7 tests (r5.test.ts, battleTimeline blockCounts, registry, presets v=2 hash, touched files' suites: all pass), screenshots in /home/claude/eval/r5 (before-mohu-*, after-mohu-*, after-relief-*, after-defect-*)
- [x] 8a presets v3: realistic + rainCap/relief/defect/recall, dramatic + all five; LINK_VERSION 3; G0 realistic e76448dfc96f793e / d9da44130b1c832e / 15c9f7f9874da91a (pending coordinator); v2 = old goldens (g0.ts --preset v2)
- [x] 8b origin/main unchanged since 30e3fe5 (nothing to merge); gates: typecheck, build, G0 (v3 realistic, off, v2), realism:check:noise on the default OK (0.350 -> 0.400, tol 0.079), preset:sanity OK; pushed

## Current
Done. Open for the coordinator: G0 realistic re-record (approval), realism baseline/noise re-record for the new default, traits in Realistic (alone it fails gibrat1000.beta; all five together pass at 0.359).
