# Lane W1 (war honesty): progress
- [x] metrics first: src/bots/strikes.ts (struck wars, lost seats), shown by funHarness.
- Baseline (old game, personas v11): /home/claude/runs/w1/base-{realistic,dramatic}.jsonl (+ -json per run). Runner: /home/claude/runs/w1/run.sh <tag> [opts]
- Design: rules that change which cards come or what an order does are gated on link version 4 (presets.ts linkVersionOf >= 4, `presetVersion: 4`); words and the recorded foes are not gated.
- Causes found: (1) 1234: protectedBy compared people (Slozios 0.7) not armies (1.5); (2) 61343 Dramatic: Tidu borders no realm (the world has 2), only great free towns; war exists only between realms -> OrderKind.March 155, DecisionKind.FreeTown 125, SeatOptionKey.MarchOn 190.
- Doom rule calibrated on 1,085 wars: runs/w1/tools/doom2.ts + doom2.py (doom2.jsonl).
- Built: seat/foes.ts, orders/allyCall.ts, orders/march.ts, levers.ts (v4 branch, freeTownCard), throne/warWords.ts, w1.test.ts.
- Next: runs/w1/tools/b2.sh (base, tests, new runs), personas v12, primer v17, REGISTRY, merge main, gates.
- Base numbers done (runs/w1/base-*.jsonl); first new run (new-*) showed the doom rule at 1.0 missed 1234 (Slozios 0.89) -> 0.8, and capital-adjacent peers are told (foeNear).
- Running: runs/w1/tools/b4.sh -> t2.log, new2-*.jsonl, rep-base.txt vs rep-new.txt (v=3 replays), b4.done. Then gates.
