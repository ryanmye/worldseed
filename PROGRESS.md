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

## Follow-up r5b (coordinator, 2026-12-07)
- merged origin/main b55fce1 (primer v16, personas v11)
- subsets: /home/claude/r5-tools/subsets.sh, subsets2.sh, sweep.sh -> /home/claude/runs/r5b/measure.jsonl; table: node --experimental-strip-types /home/claude/r5-tools/subtab.ts
- chosen Realistic subset {relief, defect, recall}: 4-seed 0.340 noise OK; 22-seed 0.358 vs 0.355. rainCap Dramatic-only.
- G0 realistic bc1be4071318f058 / 80170a463cb742a0 / 4630f85fd7197d60
- n3b old-power test: first card info 4 is correct (ratio 0.51 at 1081); the warning margin absorbNear 0.8 -> 0.7 (realm sat at 0.78-0.80, absorbed 1110 unwarned)
- next: gates (/home/claude/r5-tools/gates3.sh -> runs/r5b/gates.log), commit, push
