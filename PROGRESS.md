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
- [ ] 6 measurement: /home/claude/r5-tools/measure-all.sh -> /home/claude/runs/r5/measure.jsonl (resumable; configs base, all, each switch, dramatic dbase/dall)
- [ ] 7 tests (lanchester twoPhase, timeline blocks, recall card), screenshots
- [ ] 8 presets (+ LINK_VERSION 3 if realistic/dramatic change), merge origin/main, push

## Current
step 6 running (nohup measure-all.sh; log /home/claude/runs/r5/measure-all.log). Resume: rerun the script (skips done rows).
