# Lane W1 (war honesty): progress
- [x] metrics first: src/bots/strikes.ts (struck wars, lost seats), shown by funHarness.
- Baseline (old game, personas v11): /home/claude/runs/w1/base-{realistic,dramatic}.jsonl (+ -json per run). Runner: /home/claude/runs/w1/run.sh <tag> [opts]
- Design: rules that change which cards come or what an order does are gated on link version 4 (presets.ts linkVersionOf >= 4, `presetVersion: 4`); words and the recorded foes are not gated.
